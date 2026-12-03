/**
 * Native Git candidate retention and integration primitives.
 *
 *   - commitCheckout records a checkout's complete current files as a commit on its checked-out
 *     branch (or detached HEAD) with a compare-and-swap ref update, then aligns only the index.
 *
 * Every git/native exit status is checked; failures throw with the native detail.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';

const RUNTIME_IDENTITY = ['-c', 'user.name=OpenSpec Temporal', '-c', 'user.email=runtime@openspec-temporal.invalid'];

/** @returns {{stdout:any,status:number|null}}
 * @param {string} cwd @param {string[]} args @param {{env?:NodeJS.ProcessEnv,input?:string|Buffer,encoding?:string,allowExit?:number[]}} options */
export function git(cwd, args, { env, input, encoding = 'utf8', allowExit = [] } = {}) {
  const result = spawnSync('git', args, {
    cwd,
    env: env ? { ...process.env, ...env } : process.env,
    input,
    encoding,
    stdio: ['pipe', 'pipe', 'pipe'],
    maxBuffer: 512 * 1024 * 1024,
  });
  if (result.error) {
    throw new Error(`git ${args.join(' ')} could not start in ${cwd}: ${result.error.message}`);
  }
  if (result.status !== 0 && !allowExit.includes(result.status)) {
    const stderr = String(result.stderr ?? '').trim();
    const stdout = encoding === 'buffer' ? '' : String(result.stdout ?? '').trim();
    throw new Error(
      `git ${args.join(' ')} failed in ${cwd} (exit ${result.status ?? `signal ${result.signal}`}): ${stderr || stdout}`,
    );
  }
  return { stdout: result.stdout, status: result.status };
}

/** Resolves a ref or revision to a commit OID; throws when it does not exist. */
export function resolveCommit(cwd, revision) {
  return String(git(cwd, ['rev-parse', '--verify', '--end-of-options', `${revision}^{commit}`]).stdout).trim();
}

function treeOf(cwd, revision) {
  return String(git(cwd, ['rev-parse', '--verify', '--end-of-options', `${revision}^{tree}`]).stdout).trim();
}

/** Writes the complete current worktree content to a tree object without touching its index. */
function writeWorktreeTree(worktreePath, head) {
  const scratch = mkdtempSync(join(tmpdir(), 'atb-candidate-index-'));
  try {
    const env = { GIT_INDEX_FILE: join(scratch, 'index') };
    git(worktreePath, ['read-tree', head], { env });
    git(worktreePath, ['add', '-A', '--', '.'], { env });
    return String(git(worktreePath, ['write-tree'], { env }).stdout).trim();
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

/**
 * Identity of the complete current worktree content (tracked, untracked, binary, deletions;
 * ignored files excluded), computed without touching the worktree index. Check and review
 * receipts bind to this tree so receipts identify the exact candidate and its policy-qualified outcome.
 */
export function worktreeTree(worktreePath) {
  if (!existsSync(worktreePath)) throw new Error(`Candidate worktree ${worktreePath} does not exist`);
  return writeWorktreeTree(worktreePath, resolveCommit(worktreePath, 'HEAD'));
}

/** Canonical top-level path of the checkout or side worktree containing `path`. */
export function checkoutRoot(path) {
  return realpathSync(String(git(path, ['rev-parse', '--show-toplevel']).stdout).trim());
}

/** The one writer lock of a checkout or side worktree. Direct workers, development roles, checks,
 * environment commands, runtime commits and merges, and Supervisor repair all hold it. */
export function writerLock(path) {
  const root = checkoutRoot(path);
  const common = realpathSync(resolve(root, String(git(root, ['rev-parse', '--git-common-dir']).stdout).trim()));
  return join(common, 'pipeline-locks', 'writer-' + createHash('sha256').update(root).digest('hex').slice(0, 24));
}

/** Refreshes index stat data so unchanged files read as up to date for a later file-updating merge. */
function refreshIndex(checkout) {
  git(checkout, ['update-index', '-q', '--refresh'], { allowExit: [1] });
}

/**
 * Commits the checkout's complete current files (tracked, untracked, deletions; ignored excluded)
 * to its checked-out branch, or to HEAD when detached. Commit hooks do not run. The parent is the
 * current HEAD, so a writer's own commit is built on rather than replaced. The ref moves by
 * compare-and-swap and only the index is aligned; files are never touched. `parents` adds merge
 * parents (a resolved side merge). Without changes or extra parents, HEAD is returned unchanged.
 * Run under the checkout writer lock.
 */
export function commitCheckout(checkout, message, parents = []) {
  const head = resolveCommit(checkout, 'HEAD');
  const tree = writeWorktreeTree(checkout, head);
  if (!parents.length && tree === treeOf(checkout, head)) return { state: 'unchanged', commit: head, tree, parent: head };
  const commit = String(git(checkout, [...RUNTIME_IDENTITY, 'commit-tree', tree, '-p', head, ...parents.flatMap(parent => ['-p', resolveCommit(checkout, parent)]), '-m', message]).stdout).trim();
  git(checkout, ['update-ref', '-m', 'runtime commit', 'HEAD', commit, head]);
  git(checkout, ['read-tree', commit]);
  refreshIndex(checkout);
  return { state: 'committed', commit, tree, parent: head };
}
