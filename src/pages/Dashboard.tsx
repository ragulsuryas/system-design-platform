import { Link } from 'react-router-dom'
import { MODULES, lessonKey, totalLessons, flatLessons } from '../data/curriculum'
import { useProgress } from '../state/progress'

export function Dashboard() {
  const { isComplete, quizScores, lessons } = useProgress()
  const total = totalLessons()
  const done = flatLessons().filter(({ mod, lesson }) => isComplete(lessonKey(mod.id, lesson.id))).length
  const pct = Math.round((done / total) * 100)
  const quizCount = Object.keys(quizScores).length
  const avgScore = quizCount
    ? Math.round((Object.values(quizScores).reduce((a, b) => a + b, 0) / quizCount) * 100)
    : 0

  // find next lesson (first incomplete)
  const next = flatLessons().find(({ mod, lesson }) => !isComplete(lessonKey(mod.id, lesson.id)))
  const minutesTotal = flatLessons().reduce((s, { lesson }) => s + lesson.minutes, 0)
  const interactiveCount = flatLessons().reduce(
    (s, { lesson }) => s + lesson.sections.filter((x) => x.kind === 'interactive').length,
    0,
  )

  return (
    <div className="page-wide">
      <div className="hero">
        <div className="hero-grid-bg" />
        <div style={{ position: 'relative' }}>
          <span className="chip accent" style={{ marginBottom: 16 }}>
            ⬡ {MODULES.length} modules · {total} lessons · {interactiveCount} interactive labs
          </span>
          <h1>Master System Design by actually seeing it work.</h1>
          <p className="lead">
            From CPU caches to planet-scale architectures — deep theory paired with live
            simulations you can break, quizzes that explain, and a playground where you design
            systems and stress-test them against traffic spikes and failures.
          </p>
          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            {next ? (
              <Link to={`/learn/${next.mod.id}/${next.lesson.id}`} className="btn">
                {done === 0 ? '▶ Start learning' : '▶ Continue'} — {next.lesson.title}
              </Link>
            ) : (
              <span className="chip green">🎓 Curriculum complete!</span>
            )}
            <Link to="/playground" className="btn btn-ghost">
              🎛️ Open the Playground
            </Link>
          </div>
        </div>
      </div>

      <div className="stat-row">
        <div className="card stat-card">
          <div className="stat-value" style={{ color: 'var(--accent-strong)' }}>{pct}%</div>
          <div className="stat-label">Path complete</div>
          <div className="progress-track" style={{ marginTop: 10 }}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-value">{done}<span style={{ color: 'var(--text-faint)', fontSize: 18 }}>/{total}</span></div>
          <div className="stat-label">Lessons finished</div>
        </div>
        <div className="card stat-card">
          <div className="stat-value" style={{ color: avgScore >= 80 ? 'var(--green)' : 'var(--amber)' }}>
            {quizCount ? `${avgScore}%` : '—'}
          </div>
          <div className="stat-label">Avg quiz score</div>
        </div>
        <div className="card stat-card">
          <div className="stat-value">{Math.round(minutesTotal / 60)}h</div>
          <div className="stat-label">Total content</div>
        </div>
      </div>

      <h2 style={{ marginTop: 8 }}>The Learning Path</h2>
      <p className="lead" style={{ fontSize: 15 }}>
        Designed as a progression — each module builds on the last, from machine fundamentals to
        full case studies.
      </p>
      <div className="module-grid">
        {MODULES.map((m) => {
          const mDone = m.lessons.filter((l) => isComplete(lessonKey(m.id, l.id))).length
          const mPct = Math.round((mDone / m.lessons.length) * 100)
          return (
            <Link key={m.id} to={`/module/${m.id}`} className="module-card">
              <span className="module-num">MODULE {String(m.num).padStart(2, '0')}</span>
              <div className="icon-badge" style={{ background: `${m.color}22`, border: `1px solid ${m.color}55` }}>
                {m.icon}
              </div>
              <h3>{m.title}</h3>
              <p>{m.tagline}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="progress-track" style={{ flex: 1 }}>
                  <div className="progress-fill" style={{ width: `${mPct}%`, background: m.color }} />
                </div>
                <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: mPct === 100 ? 'var(--green)' : 'var(--text-faint)' }}>
                  {mPct === 100 ? '✓ done' : `${mDone}/${m.lessons.length}`}
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
