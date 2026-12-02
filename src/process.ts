// Run a provider child process with its output streamed to evidence files, so partial output survives an interruption.
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export type RunOptions = {
  cwd: string;
  evidenceDir: string;
  name: string; // file stem for <name>.stdout, <name>.stderr and <name>.pid
  signal: AbortSignal;
  input?: string;
};

/**
 * Resolves with exit code and stdout once the child exits. On abort it stops the child (SIGTERM, then SIGKILL),
 * waits for it to exit and flushes its output before rejecting, so nothing keeps running after the turn ends.
 */
export async function run(command: string, args: string[], opts: RunOptions): Promise<{ code: number | null; stdout: string }> {
  opts.signal.throwIfAborted();
  const out = createWriteStream(join(opts.evidenceDir, `${opts.name}.stdout`));
  const err = createWriteStream(join(opts.evidenceDir, `${opts.name}.stderr`));
  const child = spawn(command, args, { cwd: opts.cwd, stdio: ['pipe', 'pipe', 'pipe'] });
  await writeFile(join(opts.evidenceDir, `${opts.name}.pid`), `${child.pid}\n`);
  let stdout = '';
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
    out.write(chunk);
  });
  child.stderr.pipe(err);
  child.stdin.on('error', () => {}); // a child that exits early must not crash the Worker
  child.stdin.end(opts.input ?? '');

  let killTimer: NodeJS.Timeout | undefined;
  const stop = () => {
    child.kill('SIGTERM');
    killTimer = setTimeout(() => child.kill('SIGKILL'), 5000);
  };
  opts.signal.addEventListener('abort', stop, { once: true });
  const code = await new Promise<number | null>((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (c) => resolve(c));
  }).finally(() => {
    clearTimeout(killTimer);
    opts.signal.removeEventListener('abort', stop);
  });
  await Promise.all([new Promise((r) => out.end(r)), new Promise((r) => err.end(r))]);
  opts.signal.throwIfAborted();
  return { code, stdout };
}
