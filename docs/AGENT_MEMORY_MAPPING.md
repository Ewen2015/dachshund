# Agent Memory Mapping Matrix

This document records how each supported local adapter maps its native memory
model into dachshund's fixed taxonomy. The implementation is the source of
truth; this matrix describes what the current importers actually do.

## Fixed target model

| Order | Category | Kinds | Role |
| --- | --- | --- | --- |
| 1 | **Identity** | `profile` | Stable user and long-lived personal context |
| 2 | **Guidance** | `preference`, `rule`, `procedure` | Defaults, explicit instructions, and repeatable methods |
| 3 | **Knowledge** | `fact`, `reference`, `insight` | Durable information and conclusions |
| 4 | **Current work** | `goal`, `constraint`, `decision` | Active project or workspace state |
| Aux | **Evidence** | `session_summary`, `task_rollout`, `compaction`, `workspace_log`, `feedback_event` | Chronological source material |

The right-hand category order never changes between agents. A native category
can map many-to-one into one target category. A target category with no native
equivalent stays visible and empty. Untyped content is still assigned to one of
the four durable categories by content.

## Mapping matrix

`Not imported` means the native concept exists or is known but is outside the
current local adapter. `-` means no mapping is needed for that row.

| Agent | Identity | Guidance | Knowledge | Current work | Evidence |
| --- | --- | --- | --- | --- | --- |
| **Codex** | `memory_summary.md` as one `profile` note | No split; guidance text stays inside its file | No split; knowledge stays inside the whole `MEMORY.md` note | No split; task-group text stays inside the whole `MEMORY.md` note, and `cwd:` is scope only | `MEMORY.md` and `raw_memories.md` as whole `task_rollout` notes; one note per SQLite rollout |
| **Claude** | Typed `user` topics | Typed `feedback` -> preference/rule; `CLAUDE.md` and rules -> rule | Typed `reference`; `MEMORY.md` index -> reference; feedback outcome -> insight; untyped memory by content | Typed `project` | Session transcripts: not imported; ground truth for checking notes |
| **WorkBuddy** | `USER.md`, typed `user` | Typed `feedback`; `IDENTITY.md` -> rule | Typed `reference`; feedback outcome -> insight; untyped workspace Markdown by content | Typed `project` | Dated workspace logs |
| **TRAE** | `user_profile.md` | Rules: not imported | Project memory resolved by content | `project_memory.md` | `topics.md`, `session_memory_*.jsonl` |
| **Doubao** | Account memory: not imported | - | Agent Mode workspace/session files resolved by content | - | - |
| **Hermes** | `USER.md` | - | `MEMORY.md` split by heading and resolved per section | - | Session history: not imported |
| **Pi** | - | Explicit durable preference/rule | - | - | Compaction and branch summaries |
| **ZCode** | Typed `user`; explicit preference | Typed `feedback`; explicit correction | Typed `reference`; feedback outcome -> insight; untyped text by content | Typed `project` | Session/debug logs: not imported |
| **DeepSeek Harness** | - | Durable preference/rule; `AGENTS.md` -> rule | - | `cwd` is scope only | Compaction summaries; raw sessions stay outside the import |
| **Gemini CLI** | - | `GEMINI.md` -> rule | Added memories -> fact | - | Session history: not imported |
| **Cursor** | - | Rules and agent definitions -> rule | - | - | Repository `AGENTS.md`, automation memory: not imported |
| **GitHub Copilot** | - | Local instructions -> rule | Untyped local memory Markdown resolved by content | - | CLI sessions: not imported |
| **OpenCode** | - | Global `AGENTS.md` -> rule | Observed memory Markdown resolved by content | - | Sessions: not imported |

## Session context

Category answers where a note belongs; it does not say whether the agent reads
it by itself. dachshund derives a second, source-based label for that with four
states: **always** (loaded without asking), **conditional** (loaded when a
documented condition matches), **on demand** (read through a tool, search, or
explicit request), and **not loaded** (evidence that is not reachable as memory).
Only the always set is tagged **In new session**.

| Agent | Always in context | Conditional | On demand |
| --- | --- | --- | --- |
| Claude | `CLAUDE.md`, `MEMORY.md` index (first 200 lines or 25 KB) | `.claude/rules/` files with `paths` | memory topic notes |
| Codex | `memory_summary.md` | - | `MEMORY.md`, `raw_memories.md` |
| Gemini CLI | global/workspace `GEMINI.md` | nested JIT `GEMINI.md` | - |
| Cursor | `alwaysApply: true` rules | rules with `globs` or a description | manual rules, agent definitions |
| GitHub Copilot | personal `instructions/` | - | `memories/` after relevance and citation checks |
| OpenCode | global `AGENTS.md` | - | observed memory Markdown |
| WorkBuddy | `IDENTITY.md`, `USER.md`, user memory (observed) | - | workspace logs |
| Doubao | Agent Mode workspace `MEMORY.md` (observed) | - | per-session notes |
| TRAE | `user_profile.md`, `project_memory.md` (inferred) | - | topics, session JSONL |
| Hermes | `MEMORY.md`, `USER.md` | - | - |
| DeepSeek Harness | `AGENTS.md` (observed) | - | session and compaction evidence |
| Pi, ZCode | None imported | - | Pi compaction evidence; ZCode fact files, with its injected index not imported |

Each rule carries a basis in [`src/shared/session-context.ts`](../src/shared/session-context.ts):
`official` when vendor docs or vendor source define the behavior, `observed`
when the file mapping comes from local files, and `inferred` when loading is
reasoned from documented scope. Cursor and Claude use frontmatter to narrow a
file to `always` or `conditional`. WorkBuddy, Doubao, and DeepSeek Harness are
observed; TRAE is inferred.

Every memory also carries an approximate word count (CJK characters plus Latin
word sequences), and each agent page totals the notes and words it loads at
session start. The count covers the whole note, so it can exceed what an agent
actually injects under its own cap. Pulse sums those figures across installed
agents, so the size of the injected context is visible without opening each
agent. The counter lives in [`src/shared/text-stats.ts`](../src/shared/text-stats.ts).


## Native source details

| Agent | Native source | Imported | Target |
| --- | --- | --- | --- |
| **Codex** | `~/.codex/memories/memory_summary.md` | Yes, as one whole note | `profile`; tagged **In new session** because Codex recalls it into a later chat |
| **Codex** | `~/.codex/memories/MEMORY.md` | Yes, as one whole note | `task_rollout`; not split by task group, thread, or heading |
| **Codex** | `~/.codex/memories/raw_memories.md` | Yes, as one whole note | `task_rollout`; not split by `## Thread` |
| **Codex** | `Reusable knowledge` sections | No separate record | Stays inside the file that contains it |
| **Codex** | `stage1_outputs` in `memories_1.sqlite` | When schema matches | One `task_rollout` per rollout row |
| **Codex** | `cwd:` / `cwd=` | Metadata | Project scope only |
| **Claude** | Claude Code project `memory/*.md`, including the `MEMORY.md` index | Yes | Typed notes normalized by type and content; the injected index becomes `reference` tagged `memory-index` and `project-index` |
| **Claude** | Claude Code `CLAUDE.md`, `rules/*.md`, global `memory/MEMORY.md` and topics | Yes | Rules and typed/global memory; the global index becomes `reference` tagged `memory-index` and `global-index` |
| **Claude** | Desktop Cowork Space, account, and agent topic files | Yes | Typed topics normalized; untyped local topics stay classified conservatively |
| **Claude** | Desktop account, agent, and Space `MEMORY.md` indexes | Yes | `reference` tagged `memory-index` plus `account-index`, `agent-index`, or `space-index` |
| **Claude** | Desktop ordinary Chat and cloud Project memory | No | Not present in the local topic store |
| **Claude** | Session transcripts | No | Remain the native ground truth used to check notes; not imported as memory records |
| **WorkBuddy** | `IDENTITY.md`, `USER.md`, `user-*/USER.md` | Yes | Assistant rule and user profile |
| **WorkBuddy** | `memory/*.md` with `user`, `feedback`, `project`, `reference` | Yes | Normalized by native type and body |
| **WorkBuddy** | Workspace `.workbuddy/memory/YYYY-MM-DD.md` | Yes | `workspace_log`; workspace label becomes scope |
| **TRAE** | `memory/user_profile.md` | Yes | `profile` |
| **TRAE** | `project_memory.md` | Yes | Goal, constraint, decision, reference, or fact |
| **TRAE** | `topics.md`, `session_memory_*.jsonl` | Yes | `session_summary` |
| **Doubao** | Agent Mode global and session Markdown | Yes | Durable kind resolved from body content |
| **Doubao** | account and per-assistant memory | No | Account-scoped; not exposed as stable local files |
| **Hermes** | `USER.md` | Yes, split on `§` | `profile` |
| **Hermes** | `MEMORY.md` | Yes, split on `§` and `##` headings | Each section resolved to `profile`, `rule`, `preference`, `procedure`, `reference`, `fact`, or project kinds |
| **Pi** | `compaction.summary` | Yes | `compaction` |
| **Pi** | `branch_summary.summary` | Yes | `session_summary` |
| **Pi** | User messages with an explicit durable cue | Yes | `preference` or `rule` |
| **ZCode** | Project `memory/*.md` except `MEMORY.md` | Yes | Normalized by typed metadata or body |
| **ZCode** | `cli/db/db.sqlite` user text | Yes | Explicit durable preference/rule only |
| **DeepSeek Harness** | Human user events with durable cues | Yes | `preference`, `rule`, or `insight` |
| **DeepSeek Harness** | `compaction/summary` | Yes | `compaction` |
| **DeepSeek Harness** | `~/.dsh/AGENTS.md` | Yes | `rule`; managed dachshund block stripped |
| **DeepSeek Harness** | Raw session events, snapshots, skills, tool output | No | Evidence remains in the native log |
| **Gemini CLI** | `GEMINI.md` instructions | Yes | `rule` |
| **Gemini CLI** | `## Gemini Added Memories` | Yes | `fact` |
| **Cursor** | `rules/`, `agents/` Markdown and MDC | Yes | `rule` |
| **GitHub Copilot** | `instructions/` | Yes | `rule` |
| **GitHub Copilot** | `memories/` | Yes | Durable kind resolved from body content |
| **OpenCode** | Global `AGENTS.md` | Yes | `rule` |
| **OpenCode** | Local memory Markdown | Yes | Durable kind resolved from body content |

## Type resolution

For Markdown-based agents, dachshund resolves kind in this order:

1. frontmatter `kind`;
2. frontmatter `type`;
3. nested `metadata.type`;
4. the adapter's file-role default;
5. deterministic content signals, with `fact` as the generic fallback.

Legacy values are not copied forward blindly:

- `feedback` / `correction` are classified from explicit rule, preference, and
  insight signals.
- `project` / `task_group` / `project_memory` are classified from goal,
  constraint, decision, and reference signals.
- `episode` becomes `session_summary`.
- `lesson` becomes `insight`.
- `workflow` becomes `procedure`.
- Legacy `unknown` and `unclassified` values are re-resolved from content.

## Important boundaries

- **Native does not mean universal.** The same word can mean different things
  across agents; body content and source structure disambiguate it.
- **Scope is not category.** A record can have project scope and belong to
  Evidence, Guidance, or Knowledge.
- **History is not silently promoted.** Compaction and rollout text must be
  reviewed or explicitly rewritten before becoming durable knowledge.
- **Every durable record has a shelf.** Untyped content is assigned the closest
  durable kind instead of creating a review-only category; generic observations
  become `fact` and source locators become `reference`.
- **Not imported is explicit.** Account-only memory, server-side memory, raw
  transcripts, reasoning, and tool output are not presented as available local
  memory.
- **Agent pages show the relationship.** Native rows appear on the left, fixed
  dachshund categories on the right, and the selected category remains active
  when moving between the library and an agent.

## Implementation references

- Shared categories, aliases, and agent models:
  [`src/shared/memory-taxonomy.ts`](../src/shared/memory-taxonomy.ts)
- Agent readers and fallback rules:
  [`src/main/agents/importers.ts`](../src/main/agents/importers.ts)
- Native paths and formats:
  [`docs/AGENTS.md`](AGENTS.md)
- Product taxonomy contract:
  [`docs/MEMORY.md`](MEMORY.md)
