import { Link, Navigate, useParams } from 'react-router-dom'
import { useEffect } from 'react'
import { findLesson, flatLessons, lessonKey } from '../data/curriculum'
import { useProgress } from '../state/progress'
import { Markdown } from '../lib/markdown'
import { Quiz } from '../components/Quiz'
import { Interactive } from '../interactives/registry'

export function LessonPage() {
  const { moduleId, lessonId } = useParams()
  const found = findLesson(moduleId!, lessonId!)
  const { isComplete, markComplete, markIncomplete, recordQuiz } = useProgress()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [moduleId, lessonId])

  if (!found) return <Navigate to="/" replace />
  const { mod, lesson } = found
  const key = lessonKey(mod.id, lesson.id)
  const complete = isComplete(key)

  const flat = flatLessons()
  const flatIdx = flat.findIndex((f) => f.mod.id === mod.id && f.lesson.id === lesson.id)
  const prev = flatIdx > 0 ? flat[flatIdx - 1] : null
  const next = flatIdx < flat.length - 1 ? flat[flatIdx + 1] : null

  return (
    <div className="page fade-up" key={key}>
      <div className="lesson-header">
        <div className="breadcrumb">
          <Link to="/">Dashboard</Link> <span>›</span>{' '}
          <Link to={`/module/${mod.id}`}>{mod.icon} {mod.title}</Link>
        </div>
        <h1>{lesson.title}</h1>
        <p className="lead" style={{ marginBottom: 0 }}>{lesson.summary}</p>
        <div className="lesson-meta">
          <span className="chip">⏱ {lesson.minutes} min</span>
          {lesson.sections.some((s) => s.kind === 'interactive') && (
            <span className="chip accent">⚡ interactive lab inside</span>
          )}
          {complete && <span className="chip green">✓ completed</span>}
        </div>
      </div>

      {lesson.sections.map((section, i) => {
        if (section.kind === 'theory') {
          return (
            <div className="section-block" key={i}>
              {section.title && <h2>{section.title}</h2>}
              <Markdown>{section.body}</Markdown>
            </div>
          )
        }
        if (section.kind === 'interactive') {
          return (
            <div className="interactive-frame" key={i}>
              <div className="interactive-header">
                <span className="dot" />
                <h4>{section.title}</h4>
                <span className="tag">Live simulation</span>
              </div>
              <div className="interactive-body">
                <Interactive component={section.component} />
              </div>
              {section.caption && <div className="interactive-caption">💡 {section.caption}</div>}
            </div>
          )
        }
        if (section.kind === 'takeaway') {
          return (
            <div className="takeaway" key={i}>
              <div className="t-label">Key takeaways</div>
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {section.points.map((p, j) => (
                  <li key={j} style={{ marginBottom: 6, fontSize: 14 }}>{p}</li>
                ))}
              </ul>
            </div>
          )
        }
        if (section.kind === 'quiz') {
          return (
            <div key={i}>
              <h2>🧠 Check your understanding</h2>
              <Quiz questions={section.questions} onComplete={(score) => recordQuiz(key, score)} />
            </div>
          )
        }
        return null
      })}

      <div className="complete-bar">
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 600, fontSize: 14 }}>
            {complete ? 'Lesson completed 🎉' : 'Finished this lesson?'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-faint)' }}>
            Progress is saved locally in your browser.
          </div>
        </div>
        {complete ? (
          <button className="btn btn-ghost btn-sm" onClick={() => markIncomplete(key)}>
            Mark incomplete
          </button>
        ) : (
          <button className="btn btn-green" onClick={() => markComplete(key)}>
            ✓ Mark complete
          </button>
        )}
      </div>

      <div className="lesson-nav">
        {prev ? (
          <Link to={`/learn/${prev.mod.id}/${prev.lesson.id}`}>
            <div className="dir">← Previous</div>
            <div className="title">{prev.lesson.title}</div>
          </Link>
        ) : <div style={{ flex: 1 }} />}
        {next ? (
          <Link to={`/learn/${next.mod.id}/${next.lesson.id}`} className="next">
            <div className="dir">Next →</div>
            <div className="title">{next.lesson.title}</div>
          </Link>
        ) : <div style={{ flex: 1 }} />}
      </div>
    </div>
  )
}
