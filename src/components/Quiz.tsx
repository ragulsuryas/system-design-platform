import { useState } from 'react'
import type { QuizQuestion } from '../data/types'

export function Quiz({
  questions,
  onComplete,
}: {
  questions: QuizQuestion[]
  onComplete?: (score: number) => void
}) {
  const [answers, setAnswers] = useState<(number | null)[]>(questions.map(() => null))
  const answeredCount = answers.filter((a) => a !== null).length
  const correct = answers.filter((a, i) => a === questions[i].answer).length
  const done = answeredCount === questions.length

  const pick = (qi: number, oi: number) => {
    if (answers[qi] !== null) return
    const next = [...answers]
    next[qi] = oi
    setAnswers(next)
    if (next.every((a) => a !== null)) {
      const score = next.filter((a, i) => a === questions[i].answer).length / questions.length
      onComplete?.(score)
    }
  }

  return (
    <div className="quiz-frame">
      {questions.map((q, qi) => {
        const picked = answers[qi]
        return (
          <div className="quiz-q" key={qi}>
            <div className="quiz-q-text">
              <span className="quiz-q-num">Q{qi + 1}</span>
              {q.q}
            </div>
            {q.options.map((opt, oi) => {
              let cls = 'quiz-opt'
              if (picked !== null) {
                if (oi === q.answer) cls += ' correct'
                else if (oi === picked) cls += ' wrong'
              }
              return (
                <button key={oi} className={cls} disabled={picked !== null} onClick={() => pick(qi, oi)}>
                  <span className="letter">{'ABCD'[oi]}</span>
                  <span>{opt}</span>
                </button>
              )
            })}
            {picked !== null && (
              <div className={`quiz-explain ${picked === q.answer ? 'right' : 'wrong'}`}>
                {picked === q.answer ? '✅ Correct. ' : '❌ Not quite. '}
                {q.explain}
              </div>
            )}
          </div>
        )
      })}
      <div className="quiz-footer">
        <span style={{ fontSize: 13, color: 'var(--text-dim)' }}>
          {done ? (
            <>
              Score: <b style={{ color: correct === questions.length ? 'var(--green)' : 'var(--amber)' }}>
                {correct}/{questions.length}
              </b>
              {correct === questions.length ? ' — perfect! 🎉' : ' — review the explanations above.'}
            </>
          ) : (
            `${answeredCount}/${questions.length} answered`
          )}
        </span>
        <div className="progress-track" style={{ flex: 1 }}>
          <div className="progress-fill" style={{ width: `${(answeredCount / questions.length) * 100}%` }} />
        </div>
      </div>
    </div>
  )
}
