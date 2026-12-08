/**
 * run_pbt tool definition: generate → execute → fix loop.
 *
 * Flow:
 *   1. Call LLM to generate a Hypothesis test script from func_code + requirements.
 *   2. Run the script via python/runner.py.
 *   3. If status is passed/property_failed, return the report immediately.
 *   4. If status is run_error, ask the LLM to fix the script and retry (max MAX_FIX_ROUNDS times).
 */
import { defineTool } from '@deepseek-ai/dsh-tools'
import { runScript } from './subprocess.ts'
import { generateScript, fixScript } from './llm.ts'
import type { RunnerResult } from './subprocess.ts'

const MAX_FIX_ROUNDS = 3

interface VersionSnapshot {
  round: number
  script: string
  result: RunnerResult
}

export const pbtTool = defineTool({
  name: 'run_pbt',
  description:
    'Generate and run property-based tests for a Python function. ' +
    'Calls an LLM to write a Hypothesis script, executes it, and auto-repairs ' +
    'run errors up to 3 times. Returns a JSON report with status, counterexample, and version history.',
  parameters: {
    func_code: {
      type: 'string',
      required: true,
      description: 'Complete Python source code of the function under test.',
    },
    requirements: {
      type: 'string',
      required: true,
      description: 'Natural-language description of what the function should do.',
    },
  },
  output: {
    schema: { type: 'string' },
    render: (_args, value) => [{ type: 'text', text: String(value) }],
  },
  async execute(args) {
    const { func_code, requirements } = args as { func_code: string; requirements: string }
    const versions: VersionSnapshot[] = []

    let script = await generateScript(func_code, requirements)

    for (let round = 0; round <= MAX_FIX_ROUNDS; round++) {
      const result = await runScript(script)
      versions.push({ round, script, result })

      if (result.status !== 'run_error') {
        return JSON.stringify({
          status: result.status,
          summary: result.summary,
          counterexample: result.counterexample,
          fix_rounds: round,
          versions,
        }, null, 2)
      }

      if (round === MAX_FIX_ROUNDS) break
      script = await fixScript(script, result)
    }

    return JSON.stringify({
      status: 'run_error',
      summary: `Script still failing after ${MAX_FIX_ROUNDS} fix rounds`,
      counterexample: null,
      fix_rounds: MAX_FIX_ROUNDS,
      versions,
    }, null, 2)
  },
})
