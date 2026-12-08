/**
 * dsh-pbt: LLM-assisted property-based test generation with execution feedback.
 * Registers the `run_pbt` tool into ctx.tools.
 * @module dsh-pbt
 */
import type { Context } from '@deepseek-ai/cordis'
import { pbtTool } from './tool.ts'

export const name = 'dsh-pbt'

export const inject = ['tools']

export function apply(ctx: Context): void {
  ctx.tools.register(pbtTool)
}
