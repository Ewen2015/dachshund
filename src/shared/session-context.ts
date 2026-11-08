export const SESSION_CONTEXT_LABEL = 'In new session'

function fileName(sourcePath: string): string {
  return sourcePath.replace(/\\/g, '/').split('/').pop()?.toLowerCase() ?? ''
}

function normalizedPath(sourcePath: string): string {
  return sourcePath.replace(/\\/g, '/').toLowerCase()
}

/**
 * Whether a source file is loaded into a new agent session without the agent
 * asking for it. This is about the native store, not dachshund's MCP library:
 * a memory retrieved through `memory_context` is not listed here.
 *
 * The rules follow each agent's documented recall path and are intentionally
 * conservative. On-demand notes and raw session evidence stay untagged.
 */
export function sourceLoadsIntoSession(agentId: string, sourcePath: string): boolean {
  const file = fileName(sourcePath)
  const full = normalizedPath(sourcePath)

  switch (agentId) {
    case 'claude':
      // CLAUDE.md is always loaded; MEMORY.md is the injected auto-memory index.
      return file === 'claude.md' || file === 'memory.md'
    case 'codex':
      // The bounded summary artifact is recalled as background context.
      return file === 'memory_summary.md'
    case 'gemini-cli':
      return file === 'gemini.md'
    case 'cursor':
      return full.includes('/rules/')
    case 'copilot':
      return full.includes('/instructions/') || full.includes('/memories/')
    case 'opencode':
      return file === 'agents.md'
    case 'workbuddy':
      return file === 'identity.md' || file === 'user.md' || full.includes('/.workbuddy/memory/')
    case 'doubao':
      // Agent Mode's workspace MEMORY.md; per-session notes stay in that session.
      return file === 'memory.md' && !full.includes('/.sessions/')
    case 'trae':
      return file === 'user_profile.md' || file === 'project_memory.md'
    case 'hermes':
      return file === 'memory.md' || file === 'user.md'
    case 'deepseek-harness':
      return file === 'agents.md'
    default:
      // Pi and ZCode keep their reachable context in compaction or an index
      // dachshund does not import, so no imported note is auto-injected.
      return false
  }
}

export function sessionContextExplanation(agentNames: string[]): string {
  const names = agentNames.filter(Boolean)
  if (!names.length) return ''
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
  return `This source is loaded automatically at the start of a new ${who} session. Its agent's own size limits still apply.`
}
