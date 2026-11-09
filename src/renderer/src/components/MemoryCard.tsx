import type { MemorySummary } from '../../../shared/types'
import type { CSSProperties } from 'react'
import {
  categoryDefinition,
  categoryForKind,
  scopeLabel,
  statusLabel
} from '../../../shared/memory-taxonomy'
import { accentFor, kindLabel, relativeTime, uniqueSources } from '../lib/format'
import {
  CONTEXT_LOAD_LABELS,
  SESSION_CONTEXT_LABEL,
  sessionContextExplanation
} from '../../../shared/session-context'
import { formatWordCount } from '../../../shared/text-stats'
import { AgentLogo } from './AgentLogo'
import { AgentStack } from './AgentStack'

export function MemoryCard({
  memory,
  selected,
  onSelect
}: {
  memory: MemorySummary
  selected: boolean
  onSelect: () => void
}) {
  const sources = uniqueSources(memory.sources)
  const accent = accentFor(sources[0]?.agentId ?? 'dachshund')
  const category = categoryDefinition(categoryForKind(memory.kind))
  const injectedNames = memory.injectedBy.map(
    (agentId) => sources.find((source) => source.agentId === agentId)?.agentName ?? agentId
  )
  const conditionalLoad =
    injectedNames.length === 0
      ? memory.contextLoads.find((load) => load.mode === 'conditional')
      : undefined
  return (
    <article
      className={`memory-card ${selected ? 'selected' : ''}`}
      style={
        {
          '--card-accent': accent,
          '--category-color': category.color
        } as CSSProperties
      }
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="card-rail" aria-hidden="true">
        <span className="rail-dot" />
        <span className="rail-line" />
      </div>
      <div className="card-main">
        <div className="card-kicker">
          <AgentStack sources={sources} size={19} />
          <span className="kicker-sep" />
          <span className="category-tag">
            <span className="meta-key">Type</span>
            {category.label}
          </span>
          <span className="kicker-sep" />
          <span>{kindLabel(memory.kind)}</span>
          {memory.status !== 'active' && (
            <>
              <span className="kicker-sep" />
              <span>{statusLabel(memory.status)}</span>
            </>
          )}
          <span className="kicker-sep" />
          <span>{relativeTime(memory.updatedAt)}</span>
        </div>
        <h3>{memory.title}</h3>
        <p>{memory.excerpt}</p>
        <div className="card-foot">
          <div className="card-tags">
            {injectedNames.length > 0 && (
              <span className="tag session-tag" title={sessionContextExplanation(injectedNames)}>
                {SESSION_CONTEXT_LABEL}
              </span>
            )}
            {conditionalLoad && (
              <span className="tag session-tag is-conditional" title={conditionalLoad.note}>
                {CONTEXT_LOAD_LABELS.conditional}
              </span>
            )}
            <span className="tag word-tag" title="Approximate reading size">
              {formatWordCount(memory.wordCount)}
            </span>
            <span className="tag project-tag">
              <span className="meta-key">Scope</span>
              {scopeLabel(memory.scope)}
              {memory.project ? ` · ${memory.project}` : ''}
            </span>
            {memory.tags.slice(0, 2).map((tag) => (
              <span className="tag" key={tag}>
                {tag}
              </span>
            ))}
          </div>
          {memory.echoCount > 1 ? (
            <span className="echo-pill">
              <span className="echo-dots">
                {sources.slice(0, 3).map((source) => (
                  <AgentLogo
                    key={source.agentId}
                    agentId={source.agentId}
                    agentName={source.agentName}
                    size={11}
                    shape="circle"
                    decorative
                  />
                ))}
              </span>
              {memory.echoCount} agents
            </span>
          ) : (
            <span className="single-agent">{sources[0]?.agentName ?? 'dachshund'}</span>
          )}
        </div>
      </div>
    </article>
  )
}
