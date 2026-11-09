import { useEffect, useRef, useState, type CSSProperties } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { MemoryDetail as MemoryDetailType } from '../../../shared/types'
import {
  authorityLabel,
  categoryDefinition,
  categoryForKind,
  scopeLabel,
  statusLabel
} from '../../../shared/memory-taxonomy'
import { formatDate, kindLabel, uniqueSources } from '../lib/format'
import {
  CONTEXT_LOAD_BASIS_LABELS,
  CONTEXT_LOAD_LABELS,
  SESSION_CONTEXT_LABEL,
  sessionContextExplanation
} from '../../../shared/session-context'
import { formatWordCount } from '../../../shared/text-stats'
import { AgentLogo } from './AgentLogo'
import {
  ArchiveIcon,
  ArrowUpRightIcon,
  CheckIcon,
  CollapseIcon,
  CloseIcon,
  CopyIcon,
  ExpandIcon,
  FolderIcon,
  OutlineCollapseIcon,
  OutlineExpandIcon
} from './Icons'

type OutlineItem = {
  id: string
  level: number
  text: string
}

const markdownComponents: Components = {
  a({ href, children }) {
    if (href && /^(https?:\/\/|mailto:)/i.test(href)) {
      return (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      )
    }
    return (
      <span className="prose-local-link" title={href}>
        {children}
      </span>
    )
  }
}

export function MemoryDetail({
  memory,
  expanded,
  onToggleExpanded,
  onClose,
  onShare,
  onArchive,
  onReveal,
  onToast
}: {
  memory: MemoryDetailType
  expanded: boolean
  onToggleExpanded: () => void
  onClose: () => void
  onShare: () => void
  onArchive: () => void
  onReveal: (path: string) => void
  onToast: (message: string) => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const proseRef = useRef<HTMLDivElement>(null)
  const outlineItemRefs = useRef(new Map<string, HTMLButtonElement>())
  const outlineJumpRef = useRef<string | null>(null)
  const outlineJumpTimer = useRef<number | null>(null)
  const [outline, setOutline] = useState<OutlineItem[]>([])
  const [activeOutlineId, setActiveOutlineId] = useState<string | null>(null)
  // The reading pane is narrow, so keep the text column wide by default.
  // Full view has room for the contents rail to stay open.
  const [outlineCollapsed, setOutlineCollapsed] = useState(!expanded)
  const sources = uniqueSources(memory.sources)
  const injectedNames = memory.injectedBy.map(
    (agentId) => sources.find((source) => source.agentId === agentId)?.agentName ?? agentId
  )
  const conditionalLoad =
    injectedNames.length === 0
      ? memory.contextLoads.find((load) => load.mode === 'conditional')
      : undefined
  const loadFor = (agentId: string, sourcePath: string) =>
    memory.contextLoads.find(
      (load) => load.agentId === agentId && load.path === sourcePath
    )
  const category = categoryDefinition(categoryForKind(memory.kind))
  const shared = sources.some(
    (source) => source.agentId === 'dachshund' || source.path.startsWith('mcp://')
  )

  useEffect(() => {
    setOutlineCollapsed(!expanded)
  }, [memory.id, expanded])

  useEffect(() => {
    if (!activeOutlineId || outlineCollapsed) return
    outlineItemRefs.current.get(activeOutlineId)?.scrollIntoView({ block: 'nearest' })
  }, [activeOutlineId, outlineCollapsed])

  useEffect(
    () => () => {
      if (outlineJumpTimer.current) window.clearTimeout(outlineJumpTimer.current)
    },
    []
  )

  useEffect(() => {
    const root = proseRef.current
    const scroller = scrollRef.current
    if (!root || !scroller) return

    const entries = Array.from(root.querySelectorAll<HTMLElement>('h1, h2, h3, h4')).map(
      (element, index) => {
        const id = `memory-section-${index + 1}`
        element.id = id
        return {
          element,
          item: {
            id,
            level: Number(element.tagName.slice(1)),
            text: element.textContent?.trim() || `Section ${index + 1}`
          }
        }
      }
    )

    setOutline(entries.map(({ item }) => item))
    setActiveOutlineId(entries[0]?.item.id ?? null)
    if (entries.length === 0) return

    const updateActiveHeading = () => {
      if (outlineJumpRef.current) return
      const scrollerTop = scroller.getBoundingClientRect().top
      let activeId = entries[0].item.id
      for (const { element, item } of entries) {
        if (element.getBoundingClientRect().top - scrollerTop <= 64) activeId = item.id
        else break
      }
      setActiveOutlineId(activeId)
    }

    updateActiveHeading()
    scroller.addEventListener('scroll', updateActiveHeading, { passive: true })
    return () => scroller.removeEventListener('scroll', updateActiveHeading)
  }, [memory.content, memory.id])

  const jumpToHeading = (id: string) => {
    const scroller = scrollRef.current
    const target = document.getElementById(id)
    if (!scroller || !target) return

    outlineJumpRef.current = id
    if (outlineJumpTimer.current) window.clearTimeout(outlineJumpTimer.current)
    outlineJumpTimer.current = window.setTimeout(() => {
      outlineJumpRef.current = null
      outlineJumpTimer.current = null
    }, 800)
    const top =
      target.getBoundingClientRect().top -
      scroller.getBoundingClientRect().top +
      scroller.scrollTop -
      24
    scroller.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' })
    setActiveOutlineId(id)
  }

  const copy = async () => {
    await navigator.clipboard.writeText(`# ${memory.title}\n\n${memory.content}`)
    onToast('Memory copied to clipboard')
  }

  return (
    <aside className={`detail ${expanded ? 'is-expanded' : ''}`} aria-label="Memory detail">
      <div className="detail-top">
        <div className="detail-kicker">
          <span
            className="detail-category"
            style={{ '--category-color': category.color } as CSSProperties}
          >
            <span className="meta-key">Type</span>
            {category.label}
          </span>
          <span className="kicker-sep" />
          <span className="detail-kind">{kindLabel(memory.kind)}</span>
          <span className="kicker-sep" />
          <span>Updated {formatDate(memory.updatedAt)}</span>
        </div>
        <div className="detail-top-actions">
          <button
            className="icon-button"
            type="button"
            onClick={onToggleExpanded}
            aria-label={expanded ? 'Collapse memory' : 'Expand memory'}
            aria-pressed={expanded}
            title={expanded ? 'Collapse memory' : 'Read in full view'}
          >
            {expanded ? <CollapseIcon size={15} /> : <ExpandIcon size={15} />}
          </button>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close detail">
            <CloseIcon size={16} />
          </button>
        </div>
      </div>

      <div className="detail-body">
        {outline.length > 0 && (
          <nav
            className={`memory-outline ${outlineCollapsed ? 'is-collapsed' : ''}`}
            aria-label="Memory contents"
          >
            <div className="memory-outline-head">
              {!outlineCollapsed && <span>Contents</span>}
              <button
                className="memory-outline-toggle"
                type="button"
                onClick={() => setOutlineCollapsed((current) => !current)}
                aria-label={outlineCollapsed ? 'Expand contents' : 'Collapse contents'}
                aria-expanded={!outlineCollapsed}
                title={outlineCollapsed ? 'Expand contents' : 'Collapse contents'}
              >
                {outlineCollapsed ? (
                  <OutlineExpandIcon size={15} />
                ) : (
                  <OutlineCollapseIcon size={15} />
                )}
              </button>
            </div>
            {!outlineCollapsed && (
              <div className="memory-outline-list">
                {outline.map((item) => {
                  const outlineDepth = Math.min(2, Math.max(0, item.level - 1))
                  return (
                    <button
                      ref={(node) => {
                        if (node) outlineItemRefs.current.set(item.id, node)
                        else outlineItemRefs.current.delete(item.id)
                      }}
                      className={`memory-outline-item ${
                        activeOutlineId === item.id ? 'is-active' : ''
                      }`}
                      style={{ '--outline-depth': outlineDepth } as CSSProperties}
                      data-outline-level={item.level}
                      data-outline-depth={outlineDepth}
                      type="button"
                      key={item.id}
                      onClick={() => jumpToHeading(item.id)}
                      aria-current={activeOutlineId === item.id ? 'location' : undefined}
                      aria-label={item.text}
                      title={item.text}
                    >
                      {item.text}
                    </button>
                  )
                })}
              </div>
            )}
          </nav>
        )}

        <div className="detail-scroll" ref={scrollRef}>
          <h2>{memory.title}</h2>
          {memory.summary && <p className="detail-summary">{memory.summary}</p>}
          <div className="detail-meta">
            <span className="tag project-tag">
              <FolderIcon size={12} />
              <span className="meta-key">Scope</span>
              {scopeLabel(memory.scope)}
              {memory.project ? ` · ${memory.project}` : ''}
            </span>
            <span className="tag">
              <span className="meta-key">Authority</span>
              {authorityLabel(memory.authority)}
            </span>
            <span className="tag">
              <span className="meta-key">Status</span>
              {statusLabel(memory.status)}
            </span>
            <span className="tag word-tag">
              <span className="meta-key">Size</span>
              {formatWordCount(memory.wordCount)}
            </span>
            {injectedNames.length > 0 && (
              <span
                className="tag session-tag"
                title={sessionContextExplanation(injectedNames)}
              >
                {SESSION_CONTEXT_LABEL}
              </span>
            )}
            {conditionalLoad && (
              <span className="tag session-tag is-conditional" title={conditionalLoad.note}>
                {CONTEXT_LOAD_LABELS.conditional}
              </span>
            )}
            {memory.supersededBy && <span className="tag tag-warning">Superseded</span>}
            {memory.sourceMissing && <span className="tag tag-warning">Source missing</span>}
            {memory.tags.map((tag) => (
              <span className="tag" key={tag}>
                {tag}
              </span>
            ))}
          </div>

          <div className="prose" ref={proseRef}>
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={markdownComponents}
            >
              {memory.content}
            </ReactMarkdown>
          </div>

          <section className="sources">
            <div className="section-label">
              <span>Remembered by</span>
              <span className="section-count">{sources.length}</span>
            </div>
            <div className="source-list">
              {sources.map((source) => (
                <div className="source-row" key={`${source.agentId}-${source.path}`}>
                  <AgentLogo
                    agentId={source.agentId}
                    agentName={source.agentName}
                    size={22}
                    className="source-avatar"
                  />
                  <div className="source-copy">
                    <strong>{source.agentName}</strong>
                    <span title={source.path}>
                      {source.path.startsWith('mcp://')
                        ? 'Written over MCP'
                        : source.path.replace(/^\/Users\/[^/]+/, '~')}
                    </span>
                    {(() => {
                      const load = loadFor(source.agentId, source.path)
                      if (!load) return null
                      return (
                        <span className="source-load" title={load.note}>
                          <span className={`load-badge is-${load.mode}`}>
                            {CONTEXT_LOAD_LABELS[load.mode]}
                          </span>
                          <span className="source-load-basis">
                            {CONTEXT_LOAD_BASIS_LABELS[load.basis]}
                          </span>
                        </span>
                      )
                    })()}
                  </div>
                  {!source.path.startsWith('mcp://') && (
                    <button
                      className="mini-button"
                      type="button"
                      onClick={() => onReveal(source.path)}
                      aria-label={`Reveal ${source.agentName} source`}
                    >
                      <ArrowUpRightIcon size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {memory.supersededBy && (
              <p className="echo-note">
                A newer memory ({memory.supersededBy}) covers this one. It stays in the library for
                provenance and is hidden from recall unless superseded records are requested.
              </p>
            )}
            {injectedNames.length > 0 && (
              <p className="echo-note session-note">
                {sessionContextExplanation(injectedNames)}
              </p>
            )}
            {conditionalLoad && (
              <p className="echo-note session-note">
                {CONTEXT_LOAD_LABELS.conditional} load: {conditionalLoad.note} (
                {CONTEXT_LOAD_BASIS_LABELS[conditionalLoad.basis]})
              </p>
            )}
            {memory.sourceMissing && (
              <p className="echo-note">
                The original agent file is no longer on disk. dachshund keeps this library copy so
                the knowledge is not lost.
              </p>
            )}
            {memory.echoCount > 1 && (
              <p className="echo-note">
                This memory appeared independently in {memory.echoCount} agents. dachshund keeps one
                copy and remembers where each came from.
              </p>
            )}
          </section>
        </div>
      </div>

      <div className="detail-actions">
        <button
          className={`ghost-button small ${shared ? 'is-shared' : ''}`}
          type="button"
          onClick={onShare}
          disabled={shared}
          title={
            shared
              ? 'This memory is already in the shared library'
              : 'Keep a shared copy available to every connected agent'
          }
        >
          {shared ? <CheckIcon size={14} /> : <ArrowUpRightIcon size={14} />}
          {shared ? 'Shared' : 'Share'}
        </button>
        <button className="ghost-button small" type="button" onClick={() => void copy()}>
          <CopyIcon size={14} />
          Copy
        </button>
        <button className="ghost-button small danger" type="button" onClick={onArchive}>
          <ArchiveIcon size={14} />
          Forget
        </button>
      </div>
    </aside>
  )
}
