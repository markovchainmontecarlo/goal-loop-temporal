// Live provider: one fresh `claude -p` session per turn in the goal directory, with structured output.
import { schemas } from '../contract.ts';
import type { ProviderTurn } from '../activities.ts';
import { run } from '../process.ts';

export async function runTurn({ req, prompt, signal }: ProviderTurn): Promise<unknown> {
  if (req.provider.kind !== 'claude') throw new Error('claude provider selected without claude settings');
  const args = [
    '-p',
    '--output-format', 'json',
    '--json-schema', JSON.stringify(schemas[req.role]),
    '--permission-mode', req.provider.permissionMode,
  ];
  const { code, stdout } = await run('claude', args, {
    cwd: req.goalDir,
    evidenceDir: req.evidenceDir,
    name: 'claude',
    signal,
    input: prompt,
  });
  if (code !== 0) throw new Error(`claude exited with code ${code}; see ${req.evidenceDir}/claude.stderr`);
  const result = JSON.parse(stdout);
  if (result.is_error) throw new Error(`claude reported an error: ${String(result.result).slice(0, 500)}`);
  return result.structured_output ?? JSON.parse(result.result);
}
