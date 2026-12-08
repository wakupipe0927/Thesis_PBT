/**
 * Calls python/runner.py via stdin and returns parsed JSON result.
 */
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'

const RUNNER_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', 'python', 'runner.py')

export interface RunnerResult {
  status: 'passed' | 'property_failed' | 'run_error'
  summary: string
  counterexample: { raw: string; args: Record<string, unknown> } | null
  error: { type: string; message: string } | null
  raw_output: string
}

export function runScript(script: string): Promise<RunnerResult> {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [RUNNER_PATH, '--stdin'], {
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''

    proc.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString() })
    proc.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString() })

    proc.on('close', (code) => {
      if (stdout.trim()) {
        try {
          resolve(JSON.parse(stdout) as RunnerResult)
          return
        } catch {
          // fall through to error path
        }
      }
      reject(new Error(`runner.py exited with code ${code}:\n${stderr || stdout}`))
    })

    proc.on('error', (err) => { reject(err) })

    proc.stdin.write(script)
    proc.stdin.end()
  })
}
