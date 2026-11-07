# Session transcript example

`session-transcript.jsonl` is a synthetic, sanitized example of a Claude Code
session transcript — the L4 layer in Anthropic's memory hierarchy. It is not a
real session: UUIDs, paths, and text are invented.

Each line is one JSON object. The core fields are:

- `type`: `user` or `assistant`. Real transcripts also contain
  `queue-operation`, `attachment`, `file-history-snapshot`, and other records.
- `uuid` / `parentUuid`: link each record to the previous event.
- `sessionId`, `timestamp`, `cwd`, `version`, `gitBranch`: session metadata.
- `message.content`: a string, or a list of blocks such as `text`, `tool_use`,
  `tool_result`, and `thinking`.
- `toolUseResult`: the structured result of a tool call, when present.

The example shows a user request, a `Read`, a `Write` that creates a memory
note, and the final reply. A memory note's `originSessionId` points back to this
`sessionId`; the transcript is the ground truth that dreaming replays.

Real Claude Code transcripts live under
`~/.claude/projects/<project-slug>/<session-id>.jsonl`.
