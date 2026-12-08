/**
 * LLM calls for test generation and error-based repair.
 * Uses the DeepSeek API (OpenAI-compatible) via native fetch.
 * Reads DEEPSEEK_API_KEY from the environment.
 */
import type { RunnerResult } from './subprocess.ts'

const API_URL = 'https://api.deepseek.com/v1/chat/completions'
const MODEL = 'deepseek-chat'

async function callLLM(prompt: string): Promise<string> {
  const apiKey = process.env['DEEPSEEK_API_KEY']
  if (!apiKey) throw new Error('DEEPSEEK_API_KEY is not set')

  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
    }),
  })

  if (!res.ok) {
    throw new Error(`DeepSeek API ${res.status}: ${await res.text()}`)
  }

  const data = await res.json() as { choices: Array<{ message: { content: string } }> }
  return data.choices[0]?.message.content ?? ''
}

/** Extract raw Python code from LLM response (strips ```python fences if present). */
function extractCode(text: string): string {
  const fenced = text.match(/```python\n([\s\S]*?)```/) ?? text.match(/```\n([\s\S]*?)```/)
  return fenced ? fenced[1].trim() : text.trim()
}

/**
 * Ask the LLM to generate a Hypothesis test script for the given function.
 * The returned script already includes the function code at the top.
 */
export async function generateScript(funcCode: string, requirements: string): Promise<string> {
  const prompt = `You are a property-based testing expert using the Python Hypothesis library.

Given the following Python function and its requirements, write a complete, runnable pytest+Hypothesis test script.

## Function code
\`\`\`python
${funcCode}
\`\`\`

## Requirements
${requirements}

## Rules
- Paste the function code verbatim at the top of the script so it can run standalone.
- Write one or more @given-decorated test functions that express properties the function must satisfy.
- Choose strategies from hypothesis.strategies that reflect the real input domain.
- Do NOT import anything beyond hypothesis, hypothesis.strategies, and pytest.

Return ONLY the Python script. No explanation, no markdown fences.`

  return extractCode(await callLLM(prompt))
}

/**
 * Ask the LLM to fix a script that produced a run_error.
 * Returns the repaired script (function code already embedded).
 */
export async function fixScript(script: string, result: RunnerResult): Promise<string> {
  const prompt = `You are a Python testing expert. The Hypothesis test script below failed to run. Fix it.

## Script
\`\`\`python
${script}
\`\`\`

## Error
Type: ${result.error?.type ?? 'Unknown'}
Message: ${result.error?.message ?? '(none)'}

## Full pytest output
\`\`\`
${result.raw_output}
\`\`\`

Return ONLY the fixed Python script. No explanation, no markdown fences.`

  return extractCode(await callLLM(prompt))
}
