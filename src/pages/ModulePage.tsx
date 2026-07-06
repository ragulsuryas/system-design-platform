import { Link, useParams, Navigate } from 'react-router-dom'
import { MODULES, lessonKey } from '../data/curriculum'
import { useProgress } from '../state/progress'

export function ModulePage() {
  const { moduleId } = useParams()
  const mod = MODULES.find((m) => m.id === moduleId)
  const { isComplete, quizScores } = useProgress()
  if (!mod) return <Navigate to="/" replace />

  return (
    <div className="page">
      <div className="breadcrumb">
        <Link to="/">Dashboard</Link> <span>›</span> <span>Module {mod.num}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 8 }}>
        <div className="icon-badge" style={{
          width: 54, height: 54, borderRadius: 14, fontSize: 28,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: `${mod.color}22`, border: `1px solid ${mod.color}55`,
        }}>
          {mod.icon}
        </div>
        <div>
          <h1 style={{ marginBottom: 2 }}>{mod.title}</h1>
          <p className="lead" style={{ margin: 0, fontSize: 15 }}>{mod.tagline}</p>
        </div>
      </div>

      <div style={{ marginTop: 30, display: 'flex', flexDirection: 'column', gap: 12 }}>
        {mod.lessons.map((l, i) => {
          const key = lessonKey(mod.id, l.id)
          const complete = isComplete(key)
          const score = quizScores[key]
          const hasInteractive = l.sections.some((s) => s.kind === 'interactive')
          return (
            <Link
              key={l.id}
              to={`/learn/${mod.id}/${l.id}`}
              className="card"
              style={{ display: 'flex', gap: 16, alignItems: 'center', textDecoration: 'none', color: 'inherit', transition: 'border-color 0.15s' }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = mod.color)}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--border)')}
            >
              <div style={{
                width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontFamily: 'var(--mono)', fontSize: 13, fontWeight: 700,
                background: complete ? 'var(--green-soft)' : 'var(--bg-hover)',
                color: complete ? 'var(--green)' : 'var(--text-faint)',
              }}>
                {complete ? '✓' : i + 1}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>{l.title}</div>
                <div style={{ fontSize: 13, color: 'var(--text-dim)', marginTop: 2 }}>{l.summary}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                {hasInteractive && <span className="chip accent">interactive</span>}
                {score !== undefined && (
                  <span className={`chip ${score >= 0.99 ? 'green' : 'amber'}`}>
                    quiz {Math.round(score * 100)}%
                  </span>
                )}
                <span className="chip">{l.minutes} min</span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
