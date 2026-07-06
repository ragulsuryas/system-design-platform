import React, { createContext, useContext, useEffect, useState } from 'react'

export interface LessonProgress {
  completedAt: string
  quizScore?: number // 0..1
}

interface ProgressState {
  lessons: Record<string, LessonProgress>
  markComplete: (key: string) => void
  markIncomplete: (key: string) => void
  recordQuiz: (key: string, score: number) => void
  isComplete: (key: string) => boolean
  quizScores: Record<string, number>
  resetAll: () => void
}

const STORAGE_KEY = 'systemcraft-progress-v1'
const QUIZ_KEY = 'systemcraft-quiz-v1'

const Ctx = createContext<ProgressState | null>(null)

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [lessons, setLessons] = useState<Record<string, LessonProgress>>(() =>
    load(STORAGE_KEY, {}),
  )
  const [quizScores, setQuizScores] = useState<Record<string, number>>(() =>
    load(QUIZ_KEY, {}),
  )

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lessons))
  }, [lessons])
  useEffect(() => {
    localStorage.setItem(QUIZ_KEY, JSON.stringify(quizScores))
  }, [quizScores])

  const value: ProgressState = {
    lessons,
    quizScores,
    markComplete: (key) =>
      setLessons((p) => ({ ...p, [key]: { ...p[key], completedAt: new Date().toISOString() } })),
    markIncomplete: (key) =>
      setLessons((p) => {
        const n = { ...p }
        delete n[key]
        return n
      }),
    recordQuiz: (key, score) =>
      setQuizScores((p) => ({ ...p, [key]: Math.max(score, p[key] ?? 0) })),
    isComplete: (key) => !!lessons[key],
    resetAll: () => {
      setLessons({})
      setQuizScores({})
    },
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useProgress(): ProgressState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useProgress outside provider')
  return ctx
}
