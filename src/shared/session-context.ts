export const SESSION_CONTEXT_LABEL = 'In new session'

/**
 * How an agent treats a native source file when a new session starts.
 *
 * - `always`: loaded without the user or agent asking.
 * - `conditional`: loaded only when a documented condition matches, such as a
 *   path-scoped rule, a Cursor rule mode, or a JIT context file.
 * - `on-demand`: read through a tool, search, skill, or explicit request.
 * - `none`: the file is evidence only and is not reachable as memory.
 */
export type ContextLoadMode = 'always' | 'conditional' | 'on-demand' | 'none'

/**
 * A mapping can describe one native concept that spans several loading modes,
 * such as a rule file whose mode is chosen by frontmatter. Per-source loads
 * always resolve to a single ContextLoadMode.
 */
export type MappingLoadMode = ContextLoadMode | 'mixed'

/**
 * Where the loading claim comes from. `official` means the vendor documents
 * the behavior (or the vendor's own repository defines it); `observed` means
 * the file mapping comes from local files; `inferred` means the behavior is
 * reasoned from documented scope without an explicit loading statement.
 */
export type ContextLoadBasis = 'official' | 'observed' | 'inferred'

export interface SourceContextLoad {
  mode: ContextLoadMode
  basis: ContextLoadBasis
  note: string
}

export const CONTEXT_LOAD_LABELS: Record<ContextLoadMode, string> = {
  always: 'Always',
  conditional: 'Conditional',
  'on-demand': 'On demand',
  none: 'Not loaded'
}

export const MAPPING_LOAD_LABELS: Record<MappingLoadMode, string> = {
  ...CONTEXT_LOAD_LABELS,
  mixed: 'Varies'
}

export const CONTEXT_LOAD_BASIS_LABELS: Record<ContextLoadBasis, string> = {
  official: 'Official',
  observed: 'Observed',
  inferred: 'Inferred'
}

function fileName(sourcePath: string): string {
  return sourcePath.replace(/\\/g, '/').split('/').pop()?.toLowerCase() ?? ''
}

function normalizedPath(sourcePath: string): string {
  return sourcePath.replace(/\\/g, '/').toLowerCase()
}

function hasTag(tags: string[], tag: string): boolean {
  return tags.some((item) => item.toLowerCase() === tag)
}

function load(
  mode: ContextLoadMode,
  basis: ContextLoadBasis,
  note: string
): SourceContextLoad {
  return { mode, basis, note }
}

const ON_DEMAND = load('on-demand', 'inferred', 'Read only when the agent or user asks for it.')

/**
 * Whether, and on what basis, a native source file is loaded into a new agent
 * session without the agent asking for it. This is about the native store, not
 * dachshund's MCP library: a memory retrieved through `memory_context` is not
 * classified here.
 *
 * Rules follow each agent's documentation where one exists, and are narrowed
 * to the exact file or frontmatter condition. Files whose loading behavior is
 * not documented are marked `observed` or `inferred` instead of being treated
 * as official. On-demand notes and raw session evidence stay untagged.
 */
export function sourceContextLoad(
  agentId: string,
  sourcePath: string,
  tags: string[] = []
): SourceContextLoad {
  const file = fileName(sourcePath)
  const full = normalizedPath(sourcePath)
  const inRules = (prefix: string): boolean => full.includes(`/${prefix}/`)

  switch (agentId) {
    case 'claude': {
      if (file === 'memory.md') {
        return load(
          'always',
          'official',
          'Auto memory index; the first 200 lines or 25 KB are injected.'
        )
      }
      if (file === 'claude.md') {
        return load(
          'always',
          'official',
          'CLAUDE.md in the working tree is loaded at the start of every session.'
        )
      }
      if (full.includes('/memory/')) {
        return load(
          'on-demand',
          'official',
          'Topic note; the index is injected, but topics are read on demand.'
        )
      }
      if (inRules('rules')) {
        return hasTag(tags, 'rule:path-scoped')
          ? load(
              'conditional',
              'official',
              'Path-scoped rule; it loads only when a matching file is opened.'
            )
          : load(
              'always',
              'official',
              'Rule without paths; it is loaded at launch in every session.'
            )
      }
      return ON_DEMAND
    }
    case 'codex': {
      if (file === 'memory_summary.md') {
        return load(
          'always',
          'official',
          "Injected into the system prompt; Codex's own size cap still applies."
        )
      }
      if (file === 'memory.md') {
        return load('on-demand', 'official', 'Searchable registry; queried per task.')
      }
      if (file === 'raw_memories.md') {
        return load('on-demand', 'observed', 'Raw memory log; opened only when needed.')
      }
      return ON_DEMAND
    }
    case 'gemini-cli': {
      if (file === 'gemini.md') {
        return hasTag(tags, 'gemini-nested')
          ? load(
              'conditional',
              'official',
              'JIT context file; it loads when work reaches that directory.'
            )
          : load('always', 'official', 'Global or workspace GEMINI.md; loaded at launch.')
      }
      return ON_DEMAND
    }
    case 'cursor': {
      if (hasTag(tags, 'cursor:always-apply')) {
        return load('always', 'official', 'Rule mode Always; included in every chat.')
      }
      if (hasTag(tags, 'cursor:glob-scoped')) {
        return load(
          'conditional',
          'official',
          'Rule mode Apply to Specific Files; loads when a matching file is in context.'
        )
      }
      if (hasTag(tags, 'cursor:intelligent')) {
        return load(
          'conditional',
          'official',
          'Rule mode Apply Intelligently; the agent decides from the description.'
        )
      }
      if (hasTag(tags, 'cursor:manual')) {
        return load('on-demand', 'official', 'Rule mode Manual; only used when @-mentioned.')
      }
      if (inRules('rules')) {
        return load(
          'conditional',
          'inferred',
          'Rule mode was not readable; Cursor rules can be conditional or manual.'
        )
      }
      return load('on-demand', 'inferred', 'Cursor agent definition; not auto-loaded.')
    }
    case 'copilot': {
      if (hasTag(tags, 'instructions') || inRules('instructions')) {
        return load(
          'always',
          'official',
          'Personal instructions apply to every Copilot conversation.'
        )
      }
      if (hasTag(tags, 'local-memory') || inRules('memories')) {
        return load(
          'on-demand',
          'official',
          'Copilot sends only relevant memories after checking their citations.'
        )
      }
      return ON_DEMAND
    }
    case 'opencode': {
      if (file === 'agents.md') {
        return load(
          'always',
          'official',
          'Global AGENTS.md applies across all OpenCode sessions; project files are not imported.'
        )
      }
      return load('on-demand', 'inferred', 'Observed OpenCode memory file; not an instruction source.')
    }
    case 'workbuddy': {
      if (
        hasTag(tags, 'assistant-identity') ||
        hasTag(tags, 'user-profile') ||
        hasTag(tags, 'user-memory')
      ) {
        return load(
          'always',
          'observed',
          "WorkBuddy documents memory injection, but this local file is observed rather than documented."
        )
      }
      if (hasTag(tags, 'workspace-memory') || hasTag(tags, 'daily-log')) {
        return load(
          'on-demand',
          'observed',
          'Dated workspace evidence; it stays out of the injected memory summary.'
        )
      }
      return ON_DEMAND
    }
    case 'doubao': {
      if (file === 'memory.md' && !full.includes('/.sessions/')) {
        return load(
          'always',
          'observed',
          "Agent Mode workspace memory is observed on disk; ByteDance documents account memory, not this format."
        )
      }
      return load(
        'on-demand',
        'observed',
        'Per-session memory stays inside that session; it is not carried into a new one.'
      )
    }
    case 'trae': {
      if (hasTag(tags, 'user-profile') || hasTag(tags, 'project-memory')) {
        return load(
          'always',
          'inferred',
          'TRAE documents the scope; injection at task start is inferred from it.'
        )
      }
      return load('on-demand', 'official', 'Topic and session evidence; not the injected profile.')
    }
    case 'hermes': {
      if (file === 'memory.md' || file === 'user.md') {
        return load(
          'always',
          'official',
          'Injected into the system prompt as a frozen snapshot at session start.'
        )
      }
      return ON_DEMAND
    }
    case 'deepseek-harness': {
      if (hasTag(tags, 'user-global-instructions') || file === 'agents.md') {
        return load(
          'always',
          'observed',
          'AGENTS.md is read as the instruction layer; no public vendor memory documentation exists.'
        )
      }
      return load(
        'on-demand',
        'observed',
        'Session or compaction evidence; it is not durable memory loaded into a new session.'
      )
    }
    case 'zcode': {
      if (hasTag(tags, 'markdown-memory')) {
        return load(
          'on-demand',
          'official',
          "ZCode injects only its MEMORY.md index, which dachshund does not import; this fact file stays on demand."
        )
      }
      return load('on-demand', 'observed', 'Durable user text recovered from the local database.')
    }
    default:
      return agentId === 'pi'
        ? load(
            'none',
            'official',
            'Imported notes are session evidence, not durable memory loaded into a new session.'
          )
        : load('none', 'inferred', 'No documented auto-loading path.')
  }
}

/**
 * Backwards-compatible boolean for callers that only need the auto-injected
 * set. Conditional files are deliberately excluded: they are not in context
 * until their condition matches.
 */
export function sourceLoadsIntoSession(
  agentId: string,
  sourcePath: string,
  tags: string[] = []
): boolean {
  return sourceContextLoad(agentId, sourcePath, tags).mode === 'always'
}

export function sessionContextExplanation(agentNames: string[]): string {
  const names = agentNames.filter(Boolean)
  if (!names.length) return ''
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
  return `This source is loaded automatically at the start of a new ${who} session. Its agent's own size limits still apply.`
}
