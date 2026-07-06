export interface QuizQuestion {
  q: string
  options: string[]
  answer: number
  explain: string
}

export type Section =
  | { kind: 'theory'; title?: string; body: string }
  | { kind: 'interactive'; component: string; title: string; caption?: string }
  | { kind: 'quiz'; title?: string; questions: QuizQuestion[] }
  | { kind: 'takeaway'; points: string[] }

export interface Lesson {
  id: string
  title: string
  minutes: number
  summary: string
  sections: Section[]
}

export interface Module {
  id: string
  num: number
  title: string
  icon: string
  color: string
  tagline: string
  lessons: Lesson[]
}
