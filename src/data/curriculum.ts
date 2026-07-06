import type { Module } from './types'
import { m1 } from './modules/m1-foundations'
import { m2 } from './modules/m2-os'
import { m3 } from './modules/m3-networking'
import { m4 } from './modules/m4-databases'
import { m5 } from './modules/m5-backend'
import { m6 } from './modules/m6-caching'
import { m7 } from './modules/m7-messaging'
import { m8 } from './modules/m8-distributed'
import { m9 } from './modules/m9-cloud'
import { m10 } from './modules/m10-kubernetes'
import { m11 } from './modules/m11-patterns'
import { m12 } from './modules/m12-casestudies'

export const MODULES: Module[] = [m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11, m12]

export function lessonKey(moduleId: string, lessonId: string): string {
  return `${moduleId}/${lessonId}`
}

export function totalLessons(): number {
  return MODULES.reduce((s, m) => s + m.lessons.length, 0)
}

export function findLesson(moduleId: string, lessonId: string) {
  const mod = MODULES.find((m) => m.id === moduleId)
  if (!mod) return null
  const idx = mod.lessons.findIndex((l) => l.id === lessonId)
  if (idx === -1) return null
  return { mod, lesson: mod.lessons[idx], idx }
}

/** flat ordered list for prev/next navigation */
export function flatLessons() {
  return MODULES.flatMap((m) => m.lessons.map((l) => ({ mod: m, lesson: l })))
}
