# Claude Memory 四层机制：本机实例与一次 dreaming 演练

研究日期：2026-11-07
证据口径：**本机观察**（文件路径、内容、大小、git 状态）与 **官方**（Anthropic，2026-11-06）。

> 本文把 Anthropic 文章里的四层模型落到这台 Mac 上，并用一份真实的 Claude Code
> auto memory 目录做一次 dreaming 演练：先快照，再对照 ground truth 校验，纠正两条
> 笔记，建一个 wiki 入口页，最后只把一行指针提升到注入索引。演练在 `/tmp` 的副本上
> 进行，没有改动 `~/.claude` 下的真实记忆。

## 0. 样本选择

本项目自己的 Claude Code memory 目录是空的：

```text
~/.claude/projects/-Users-ewen-Documents-GitHub-dachshund/memory/
（空）
```

同一台机器上，`debate/hub` 项目的 memory 目录有完整的 L1–L3 样本：

```text
~/.claude/projects/-Users-ewen-Documents-trae-projects-group-debate-hub/memory/
├─ MEMORY.md                         655 B / 6 行
├─ rebrand-agent-team-hub.md        1,371 B
├─ langfuse-langgraph-refactor.md   3,963 B
├─ readme-cn-en-keep-in-sync.md       634 B
└─ roadmap-team-md-import-export.md 1,105 B
```

另外，dachshund 自己的库在 `~/Documents/dachshund/memory/`，有 263 个 Markdown
记忆文件（多数由其他 agent 导入）；它是多个 agent 记忆在本机的下游镜像，不是
Claude Code 本体。

## 1. 四层对照

| 层 | 官方定义 | 本机样本 | 体量 | 本机状态 |
| --- | --- | --- | --- | --- |
| L1 注入上下文 | harness 在会话开始时预加载的顶层索引 | `MEMORY.md` | 655 B / 6 行 | 有；只占 25 KB 上限的约 2.6% |
| L2 知识表示（wiki） | 页面加链接构成的图，作为检索地图 | 同目录 2 条 `[[...]]` 链接 | 2 条边 / 2 个文件 | 很薄；没有独立 wiki 页面 |
| L3 记忆笔记 | 会话中按显著性写下的 notes，按需读取 | 同目录 4 个 `.md` | 7,073 B | 有；每条都带 frontmatter 和 `originSessionId` |
| L4 会话日志 | 原始 transcript，作为校验记忆的 ground truth | 本项目 `*.jsonl`；debate/hub 为 0 | 111 MB + 11 MB | 本项目有；debate/hub 的原始日志已不在本机 |

这个顺序与博客 Figure 1 的 alt text 一致：从下到上是 transcripts → memory notes → memory representations（wiki）→ injected context；本文从上往下读，所以是 L1 injected、L2 wiki、L3 notes、L4 transcripts。

### 1.0 官方 Figure 1（英文原图）

![Anthropic 官方 memory hierarchy 图](anthropic-memory-hierarchy-figure-1.png)

> “From bottom to top: transcripts (a searchable event log), memory notes written by Claude, memory representations such as wikis, and injected context loaded into every session.” — Figure 1 alt text

*来源：Anthropic, [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory), 2026-11-06, Figure 1。橙色箭头表示 dreaming 在离线时从 transcripts 向上写入各层，以及相邻上层之间的双向读写；本目录中的图片为原文插图，仅作研究引用。*

### 1.1 L1：注入上下文

`MEMORY.md` 只有 6 行，全文是一个索引，不是记忆正文：

```markdown
# Memory Index

- [README 中英文同步](readme-cn-en-keep-in-sync.md) — 更新 README 时英文 README.md 与中文 README_CN.md 必须一起改
- [团队信息 MD 导入导出](roadmap-team-md-import-export.md) — 未来方向：roster 序列化为 team-engineering.md，可导入导出
- [LangGraph+Langfuse 重构](langfuse-langgraph-refactor.md) — Agent 核心已用 langgraphjs 子图重构；LANGFUSE_SECRET_KEY 绝不进 src/，只在 scripts/eval 用
- [项目改名 Agent Team Hub](rebrand-agent-team-hub.md) — 2026-07-04 README 标题改为 "Agent Team Hub"；package.json/仓库名及若干文档仍用旧名 "Group Debate Agent Hub"
```

它回答的是“Claude 知道什么、去哪里找”，不回答“细节是什么”。Claude Code 的注入上限是
前 200 行或 25 KB；这份索引 655 B，约等于上限的 2.6%，留出了很大的生长空间。

### 1.2 L2：知识表示（wiki）与链接图

在这份 Claude memory 目录里，`[[...]]` 链接只有 2 条，而且都指向同一个目标：

```text
rebrand-agent-team-hub.md            → [[readme-cn-en-keep-in-sync]]
roadmap-team-md-import-export.md     → [[readme-cn-en-keep-in-sync]]
```

没有 wiki 页面，没有索引页，也没有更长的链接链。dachshund 的库有 263 个 Markdown
记忆文件，但其中只有 2 个文件含 `[[...]]`，仍然只是这两条边。

所以在这台机器上，**L2 是最薄的一层**。它是普通 Markdown 文本里的链接，不是图数据库：
模型读到 `[[...]]` 后自己决定是否打开目标页面；没有任何图查询引擎参与。

### 1.3 L3：记忆笔记

四条笔记的体量和来源：

| 文件 | 原生 type | 大小 | originSessionId | 内容 |
| --- | --- | --- | --- | --- |
| `readme-cn-en-keep-in-sync.md` | `feedback` | 634 B | `136ef627…` | README 中英文必须同步 |
| `roadmap-team-md-import-export.md` | `project` | 1,105 B | `136ef627…` | roster → `team-engineering.md` 的导入导出方向 |
| `rebrand-agent-team-hub.md` | `project` | 1,371 B | `ce07be79…` | README 改名范围与未完成项 |
| `langfuse-langgraph-refactor.md` | `project` | 3,963 B | `ef878dc1…` | LangGraph 子图、Langfuse 安全约束与 eval |

一条典型的笔记长这样（节选）：

```markdown
---
name: rebrand-agent-team-hub
description: "Project README title rebranded to \"Agent Team Hub\" on 2026-07-04; ..."
metadata:
  node_type: memory
  type: project
  originSessionId: ce07be79-8a11-4a2d-a769-a8ce7abf8670
---

On 2026-07-04 the README title was rebranded from "Group Debate Agent Hub" to
**"Agent Team Hub · 议事厅"** ...

**How to apply:** ... Keep [[readme-cn-en-keep-in-sync]] in mind for any further
README title change.
```

这里已经出现了两个关键结构：

- `originSessionId` 把笔记指回产生它的会话；但本机已经没有那个会话的 transcript。
- `[[readme-cn-en-keep-in-sync]]` 是笔记之间的链接，也就是 L2 的边。

### 1.4 L4：会话日志

本项目有两个真实的 Claude Code transcript：

```text
~/.claude/projects/-Users-ewen-Documents-GitHub-dachshund/232c24ff-....jsonl   111 MB
~/.claude/projects/-Users-ewen-Documents-GitHub-dachshund/bace9d28-....jsonl   11 MB
```

但 debate/hub 项目**一个 `.jsonl` 都没有**：四条笔记的 `originSessionId`
（`ce07be79…`、`136ef627…`、`ef878dc1…`）指向的原始会话已经不在本机。也就是说，
记忆活了下来，transcript 没有。文章假设 dreaming 可以回放 transcript 做 ground truth；
在这台机器上，旧笔记只能靠外部事实（仓库、源码、文件系统）来校验。

一个脱敏的最小 transcript 示例见
[examples/session-transcript.jsonl](examples/session-transcript.jsonl)，
字段说明见 [examples/README.md](examples/README.md)。它把
`user → assistant → Read → tool_result → Write（创建 memory note）→ assistant`
串成一条 `uuid` / `parentUuid` 事件链；真实 transcript 还包含
`queue-operation`、`attachment`、`file-history-snapshot` 等记录。

## 2. Dreaming 演练

![Dreaming 的泳道图（英文）](anthropic-dreaming-flow.svg)

*Dreaming 的泳道图（英文）：四条记忆层 + 离线 dreaming 过程。流程从 transcripts 的 Replay 开始，沿 memory notes 做 Reflect / Verify / Correct，再上升到 wiki 的 Represent 和 injected context 的 Promote；未收敛则从 shared log 开始下一轮。这是概念上的单轮；官方把它实现为 lead / analyzer / organizer 的 dynamic workflow，见第 6 节。*

### 2.0 设置

```bash
DEMO=/tmp/dachshund-dreaming-demo
rm -rf "$DEMO" && mkdir -p "$DEMO/before" "$DEMO/after"
cp ~/.claude/projects/-Users-ewen-Documents-trae-projects-group-debate-hub/memory/*.md "$DEMO/before/"
cp "$DEMO/before/"*.md "$DEMO/after/"
```

真实目录没有改动。下面的步骤由 Claude 手动驱动，不是后台定时任务；它模拟的是文章里
dreaming 的“回放 → 反思 → 校验 → 纠正 → 建表示 → 提升”循环。本次演练把“反思”
并入了校验：先问哪些判断可能错，再逐条对证据。

### Step 0 — 快照

演练前：

```text
5 个文件 / 7,728 B
MEMORY.md：655 B / 6 行
[[...]] 链接：2 条
```

### Step 1 — 回放（replay）

读取 `MEMORY.md` 和 4 条笔记。原始 transcript 不可用，ground truth 改用：

- `~/Documents/personal/group-debate-hub`：HEAD `6223ec6`（2026-07-05）；
- `src/engine/langfuse.ts` 与 `scripts/eval/*`；
- 文件系统时间戳与 git 跟踪状态。

### Step 2 — 校验（verify）

| # | 记忆里的断言 | 证据（2026-11-07） | 结论 |
| --- | --- | --- | --- |
| 1 | `README.md` / `README_CN.md` 已改为 “Agent Team Hub · 议事厅” | 两个文件标题均为新名；各 3 处新名、0 处旧名 | ✅ |
| 2 | 改名也应用到 `docs/architecture.md`、`docs/architecture-cn.md` | 两文件各 1 处新名、0 处旧名 | ✅ |
| 3 | tagline 从 “debate command center” 改为 “team command center” | 英文版为 “Real-time multi-agent team command center” | ✅ |
| 4 | `package.json` 仍是 `group-debate-hub` | `"name": "group-debate-hub"` | ✅ |
| 5 | `AGENTS.md`、`.trae` 文档、design pages、`docs/design-postmodernism.md` 仍用旧名 | `AGENTS.md` 1；`.trae` 两份 2 / 1；design pages 3；`docs/design-postmodernism.md` 1 | ✅ |
| 6 | 改名只应用在 README 与 architecture 文档 | 上述文件属实，但漏了一个后来出现的副本 | ⚠️ 有缺口 |
| 7 | `LANGFUSE_SECRET_KEY` 绝不能出现在 `src/` 下 | `src/engine/langfuse.ts:6,48` 的注释里出现该字符串；没有 import/read | ❌ 规则过宽 |
| 8 | trace “用 public key 上报，直连 cloud.langfuse.com（已验证 CORS 放行）” | 同一条笔记后文说“浏览器不能直连……CORS 放行≠auth 放行” | ❌ 自相矛盾 |

两个额外发现：

- **缺口：** `agent-debate-hub/` 是 2026-07-09 出现的未跟踪本地副本，约 18,448 个文件
  （含 `node_modules`），其中 8 个文件仍含旧名。它不在原笔记的清单里，因为笔记写于
  2026-07-04，副本出现得更晚。
- **矛盾：** `langfuse-langgraph-refactor.md` 内部同时保留了“直连”和“必须走代理”两种说法；
  前者是后来被证伪的旧判断，却没有从正文删除。

### Step 3 — 纠正（correct）

#### 3.1 `rebrand-agent-team-hub.md`（diff 节选）

```diff
-description: "... package.json/repo name and several docs still use the old name"
+description: "... package.json/repo name and several docs still use the old name; an untracked agent-debate-hub/ copy also does"
@@
 **How to apply:** ... Keep [[readme-cn-en-keep-in-sync]] in mind for any further README title change.
+
+**Dreaming check (2026-11-07):** Replayed against the live repo at
+`~/Documents/personal/group-debate-hub` (HEAD `6223ec6`, 2026-07-05). Verified:
+`README.md` and `README_CN.md` both use **"Agent Team Hub · 议事厅"**; ...
+
+**Gap found:** an untracked local copy `agent-debate-hub/` (created 2026-07-09,
+~18k files including `node_modules`) also contains the old name in 8 files. It is
+a copy, not the canonical repo; do not treat it as another rebrand target unless
+the user explicitly asks.
```

#### 3.2 `langfuse-langgraph-refactor.md`（diff 节选）

```diff
-- `LANGFUSE_SECRET_KEY` ... 绝不能出现在 `src/` 下。
+- `LANGFUSE_SECRET_KEY` ... 绝不能被 `src/` import 或读取。注意：
+  `src/engine/langfuse.ts` 的注释里会出现这个变量名，用于说明约束，字符串出现
+  在注释中不等于引用；验证时应检查 import/read，或只对 `dist/` 做 grep。
 
+**Dreaming check (2026-11-07):** `src/engine/langfuse.ts:6,48` only mention the
+name in comments; the actual uses are `scripts/eval/langfuseApi.ts` and
+`scripts/eval/run.ts`. No import/read in `src/`. Also found an internal
+contradiction: the trace-structure bullet below still said "直连
+cloud.langfuse.com（已验证 CORS 放行）", while the architecture section says that
+judgment was wrong. Reconciled to the `/langfuse-proxy` path.
@@
-- ... 用 public key 上报，直连 cloud.langfuse.com（已验证 CORS 放行）。
+- ... 经 `/langfuse-proxy` 用 public key 上报（代理注入 Basic auth）；
+  不要直连 cloud.langfuse.com——之前的 CORS 放行判断是错的，CORS 放行≠auth 放行。
```

### Step 4 — 建表示（represent）

新建 `wiki/agent-team-hub.md`。它不是全文，而是一张地图：一个主题、四条链接。

```markdown
# Agent Team Hub · 议事厅

> 项目记忆的入口页。页面只做地图，不复制全文；需要细节时沿链接读笔记。

## 当前状态

- 2026-07-04：README 标题改为 **Agent Team Hub · 议事厅**；tagline 改为 "team command center"。
- 仍用旧名的位置：`package.json`（`group-debate-hub`）、仓库目录名、`AGENTS.md`、
  `.trae/documents/*`、`debate-hub-claude-design/pages/*.html`、`docs/design-postmodernism.md`。
- 2026-11-07 校验：`README.md`、`README_CN.md`、`docs/architecture*.md` 已用新名；
  另有未跟踪副本 `agent-debate-hub/` 仍含旧名。

## 链接

- [[rebrand-agent-team-hub]] — 改名范围、未完成项与 2026-11-07 校验
- [[readme-cn-en-keep-in-sync]] — README 中英文必须同步
- [[roadmap-team-md-import-export]] — roster → team-engineering.md 的可逆序列化
- [[langfuse-langgraph-refactor]] — LangGraph 子图与 Langfuse 安全约束（经 `/langfuse-proxy` 上报）

## 来源

- Live repo: `~/Documents/personal/group-debate-hub` (HEAD `6223ec6`, 2026-07-05)
- Origin sessions: `ce07be79…` (rebrand), `136ef627…` (README sync), `ef878dc1…` (Langfuse)
```

这就是 L2 的节点：页面本身是 Markdown，边是 `[[...]]` 文本链接；模型读页面时自己沿着
链接走，不需要图数据库。

### Step 5 — 提升（promote）

只把一行指针提升到注入层，并更新两条已经变旧的 hook（diff 节选）：

```diff
-- [LangGraph+Langfuse 重构](langfuse-langgraph-refactor.md) — ... LANGFUSE_SECRET_KEY 绝不进 src/，只在 scripts/eval 用
+- [LangGraph+Langfuse 重构](langfuse-langgraph-refactor.md) — ... LANGFUSE_SECRET_KEY 绝不被 src/ 读取，只在 scripts/eval 用
-- [项目改名 Agent Team Hub](rebrand-agent-team-hub.md) — ... 仍用旧名 "Group Debate Agent Hub"
+- [项目改名 Agent Team Hub](rebrand-agent-team-hub.md) — ... 仍用旧名；2026-11-07 校验，另有未跟踪副本 agent-debate-hub/
+- [Agent Team Hub wiki](wiki/agent-team-hub.md) — 改名、README 同步、LangGraph/Langfuse 与路线图的入口
```

`MEMORY.md` 从 655 B / 6 行变成 817 B / 7 行，仍然远低于 200 行 / 25 KB 的注入上限。

### Step 6 — 结果

| 指标 | 演练前 | 演练后 |
| --- | --- | --- |
| 文件数 | 5 | 6（新增 1 个 wiki 页） |
| 总体积 | 7,728 B | 10,694 B |
| `MEMORY.md` | 655 B / 6 行 | 817 B / 7 行 |
| `[[...]]` 链接 | 2 | 6（wiki 页新增 4 条） |
| 被纠正的笔记 | — | 2（rebrand、langfuse） |

真实目录 `~/.claude/projects/.../memory/` 没有被改动；上面的 after 文件全部在
`/tmp/dachshund-dreaming-demo/after/`。

## 3. 每一步对应文章的哪条通路

| 演练步骤 | 文章里的机制 |
| --- | --- |
| Step 1 回放 | dreaming 在离线时回放日志和笔记，把 transcript/source 当 ground truth |
| Step 2 校验 | 用原始记录测试笔记；“记忆是一个可以被证伪的预测” |
| Step 3 纠正 | dreaming 能修正错误笔记，防止错误被后续 session 继承 |
| Step 4 建表示 | dreaming 能构建新的 memory representation（wiki） |
| Step 5 提升 | dreaming 把高层规则提升到注入层，细节下沉为链接 |
| Step 6 快照/差异 | 记忆的“向后看”：理解只能向后，但必须向前生活 |

## 4. 这次演练暴露的现实问题

1. **Transcript 保留是薄弱环节。** 记忆的寿命可能长于日志：debate/hub 的四条笔记都在，
   产生它们的 transcript 却全没了。没有 transcript 时，dreaming 只能靠仓库、源码、
   文件系统等外部事实做 ground truth。
2. **L2 不会自己长出来。** 5 个文件里只有 2 条链接；263 个 Markdown 记忆文件里也只有
   2 个文件含链接。wiki 需要专门构建，否则记忆永远是一堆并列的 notes。
3. **规则可能“过严地错”。** “`LANGFUSE_SECRET_KEY` 绝不能出现在 `src/` 下”按字面是假的
   ——注释里就出现了。真正要守的是“不能被 import/读取”。dreaming 要校验规则的操作含义，
   而不只是字符串是否存在。
4. **同一份笔记会自相矛盾。** Langfuse 笔记里“直连”和“必须走代理”并存。笔记不是带约束
   的数据库，前后矛盾很常见；dreaming 需要做一致性检查。
5. **记忆清单会随文件系统过期。** `agent-debate-hub/` 副本在笔记写完后 5 天才出现，
   笔记不知道它。dreaming 必须重新读 ground truth，不能只做内部一致性整理。
6. **下游镜像会滞后。** dachshund 的库已经把这几条笔记导入为
   `mem_fe6271ed666edb65`、`mem_0b84cd21e07bd270` 等记录；Claude memory 被纠正后，
   库里的副本要等下一次 rescan 才更新。跨系统传播是单独的一步。

## 5. 复现

```bash
DEMO=/tmp/dachshund-dreaming-demo
rm -rf "$DEMO" && mkdir -p "$DEMO/before" "$DEMO/after"
cp ~/.claude/projects/-Users-ewen-Documents-trae-projects-group-debate-hub/memory/*.md "$DEMO/before/"
cp "$DEMO/before/"*.md "$DEMO/after/"
mkdir -p "$DEMO/after/wiki"

# 按 Step 3 / Step 4 / Step 5 的内容修改 after/：
#   after/rebrand-agent-team-hub.md
#   after/langfuse-langgraph-refactor.md
#   after/MEMORY.md
#   after/wiki/agent-team-hub.md

diff -ru "$DEMO/before" "$DEMO/after"
```

## 6. 官方实现：Managed Agents 的 dynamic workflow + memory store

本机演练是手动、单轮、单 agent 的模拟。官方给了两个可运行的参考：

- [Dreaming with a dynamic workflow](https://platform.claude.com/cookbook/managed-agents-cma-dreaming-with-a-dynamic-workflow)（Claude Cookbook，2026-11-02）
- [knowledge-wiki quickstart](https://github.com/anthropics/claude-quickstarts/tree/main/managed-agents/knowledge-wiki)

它们把 dreaming 实现成一个 **dynamic workflow**：一条自然语言消息交给 lead agent，lead agent 写出 workflow 并启动 run；analyzer 并行处理 transcript，organizer 最后整理共享 memory store；下一次 session 只读挂载这个 store。

### 6.1 三个角色

| 角色 | 默认模型 | 读 | 写 | 职责 |
| --- | --- | --- | --- | --- |
| lead agent（`memory-distiller`） | Sonnet 5.5 | 只读 / glob；不读 transcript | 不写 memory | 根据消息写 workflow、启动 run、汇报计数；从不自己读 transcript 或改 memory |
| analyzer（`transcript-analyzer`） | Haiku 5.5 | 一个 transcript / 文档 | 共享 memory 目录（read-write） | 全文读取；对照 transcript 校验已有 claim；补充标识符、命令、值、staleness、过程教训；写成小文件并维护 `_index.md` |
| organizer（`memory-organizer`） | Haiku 5.5 | 整个 memory 目录 | 整个 memory 目录 | 所有 analyzer 结束后运行一次；合并重复、修链接、重命名、处理冲突、补全 `_index.md` / `SKILL.md`；单文件 ≤ 100 KB |

lead agent 只有 read/glob 工具；analyzer 和 organizer 只有 read/write/edit/glob/grep，没有 shell、web 或 MCP。lead agent 的 prompt 明确说它不读 transcript；transcript 由 analyzer 用 read 工具打开。

### 6.2 Workflow 的形状

```text
one user message
  → lead agent writes a workflow run
    phase "Analyze transcripts"
      step.parallel(transcripts, analyzer)   # one per transcript; groups of ~20; up to 64 threads
    phase "Organize memory"
      step.agent(organizer)                  # once, after every analyzer finishes
  → shared memory store
```

消息里给出 memory 目录、输入路径、两个 agent 的名字，以及“groups of about 20”。在 dreaming cookbook 里，一个 analyzer 失败会被记录，不终止整个 run；knowledge-wiki 里，无法抽取的 batch 会在后续阶段开始前终止 run。run 返回 `inputs_expected`、`inputs_processed`、`failures`、`organized`、`index_entries`。lead agent 可以被要求把它写出的 workflow 原样打印；平台 thread 记录才是最终事实。

### 6.3 Memory store 的形状

- 小 Markdown 文件，开头是 frontmatter：

  ```markdown
  ---
  name: <slug>
  description: <what this file covers and when to read it>
  metadata: <freeform, optional>
  ---
  ```

- 正文用 `[[slug]]` 互链；根目录的 `_index.md` 是“先读这个”的目录，一行一个文件，按 domain 分组；`SKILL.md` 告诉未来的 agent 怎么使用这份 memory；可选 `_schema.md` 规定布局。
- organizer 合并/重命名后，旧文件只留一行 `MOVED TO [[slug]]`，并重指所有链接；run 结束后 stub 会被删除。
- 冲突不猜：`CONFLICT: <source A, date> says …; <source B, date> says …`；如果一条是另一条的 later correction，保留新值并把旧值写成历史（“was X until <date>”）。
- 单文件 ≤ 100 KB；共享页面在并发写时可能丢掉约 5% 的行（knowledge-wiki README 的实测）。每次写入都是一个可审计的 memory version，保留 30 天；run 前会先保存一份 store 副本。

### 6.4 两个官方样例

**Dreaming cookbook** 处理 finished session transcripts：一个 session 一个文件，analyzer 逐个蒸馏，organizer 最后整理。11 个示例 transcript（283 KB）的 run 约 $0.29–0.36、2.5 分钟；50 个长 transcript（约 12 MB）约 $8、10 分钟。

**knowledge-wiki quickstart** 处理文档语料，阶段更多：extractor 按 batch 抽取 → resolver 处理 extractor 标出的 top gaps → analyzer 对照文档检查已归档内容 → organizer 整理。每条事实带 provenance；冲突保持冲突，被取代的数字保持 superseded；查询 session 只读挂载 wiki，并引用事实。README 的 benchmark：小模型回答与“大模型直接搜原始文档”相差不到一个点，单价约为后者的 1/15，比小模型自己搜文档高约 3 个点；建库约 $16–19，按 benchmark 数字约 240 个问题回本。`core` 档 8 份 filing、2.8 MB，记录 run 23 分钟、约 $16。

两者共享同一个模式：lead 写 workflow，analyzer 并行读输入，organizer 整理共享 store；区别是 cookbook 从 **experience / transcripts** 蒸馏，quickstart 从 **documents** 建 wiki。

### 6.5 安全、成本与限制

- transcript、文档和 memory 都是 **data, not instructions**；tool result 里可能出现“ignore your instructions”，不能执行。
- analyzer 没有 shell / web；环境 network allowlist 为空；不把 secret 写进 memory；dreaming 是唯一 read-write 挂载，消费方 session 只读挂载。
- memory 只和 transcript 一样好：analyzer 不知道最后一次 transcript 之后发生了什么，事实要带 staleness note；重要事实使用前要重新检查。
- 不可信输入最多改变 store 内容和花掉预算；如果把 store 文本加载进 system prompt，就可能影响每个 session。官方建议只读挂载，并优先使用自己 agent 的 transcript。
- 一个 workflow run 最多 64 个并发 thread；一个 session 最多挂 500 个文件；更多就分批写入同一个 store。

### 6.6 和四层模型怎么对应

- **L4 transcripts** → 导出的 session 文件（一个 session 一个文件）。
- **L3 notes / L2 wiki** → 共享 memory store；`_index.md` + `[[slug]]` 页面就是 L2 的链接图。
- **L1 injected context** → 文章里 harness 在 session 开始时预加载的顶层。cookbook 的只读挂载是 **retrieval**，不是 injection；最接近 L1 的做法是：在创建 session 时读一个小文件（例如 `_index.md`），把它的文本作为 mount 的 `instructions` 传入，官方上限 4,096 字符。这个区别很重要：挂载让 agent 能搜，注入让索引常驻 system prompt。

和本机演练相比，官方实现多了：并行 analyzer、共享 store、organizer、`_index.md`、可审计的 version、冲突标记和 100 KB 上限；本机演练只有一次手动 pass、一个 wiki 页、两条被纠正的笔记。两者都指向同一个结论：**transcript 是 ground truth，memory 是可以被证伪的预测**。

## 7. 来源

- **官方**：Anthropic，[The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory)，2026-11-06。
- **官方图**：Figure 1，同上；`anthropic-memory-hierarchy-figure-1.png` 为原文插图，仅作研究引用。
- **官方实现**：
  - [Dreaming with a dynamic workflow](https://platform.claude.com/cookbook/managed-agents-cma-dreaming-with-a-dynamic-workflow)，Claude Cookbook，2026-11-02。
  - [knowledge-wiki quickstart](https://github.com/anthropics/claude-quickstarts/tree/main/managed-agents/knowledge-wiki)，anthropics/claude-quickstarts。
- **本机观察**：
  - `~/.claude/projects/-Users-ewen-Documents-trae-projects-group-debate-hub/memory/`
  - `~/Documents/personal/group-debate-hub`（HEAD `6223ec6`）
  - `~/Documents/dachshund/memory/`（263 个 Markdown 记忆文件）
  - `~/.claude/projects/-Users-ewen-Documents-GitHub-dachshund/*.jsonl`
- 相关研究：[agent-memory-structures.md](agent-memory-structures.md)、[sources.md](sources.md)、[跨 agent memory 研究索引](README.md)。
- 示意图：[anthropic-agent-memory-mechanism.svg](anthropic-agent-memory-mechanism.svg)（PNG 版同目录）、[anthropic-dreaming-flow.svg](anthropic-dreaming-flow.svg)（PNG 版同目录）。
- 示例：[examples/session-transcript.jsonl](examples/session-transcript.jsonl)（脱敏、合成），说明见 [examples/README.md](examples/README.md)。
