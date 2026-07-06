import { useMemo, useState } from 'react'
import { C, Seg, Stat } from './ui'

interface Proc {
  id: string
  arrival: number
  burst: number
  color: string
}

const PROCS: Proc[] = [
  { id: 'P1', arrival: 0, burst: 7, color: C.accent },
  { id: 'P2', arrival: 1, burst: 3, color: C.green },
  { id: 'P3', arrival: 2, burst: 9, color: C.pink },
  { id: 'P4', arrival: 4, burst: 2, color: C.amber },
  { id: 'P5', arrival: 5, burst: 4, color: C.cyan },
]

type Algo = 'fcfs' | 'sjf' | 'rr'

interface Slice {
  id: string
  start: number
  end: number
  color: string
}

function simulate(algo: Algo, quantum: number): { slices: Slice[]; waits: Record<string, number>; turnaround: Record<string, number> } {
  const remaining: Record<string, number> = {}
  const firstRun: Record<string, number | null> = {}
  const done: Record<string, number> = {}
  PROCS.forEach((p) => {
    remaining[p.id] = p.burst
    firstRun[p.id] = null
  })
  const slices: Slice[] = []
  let t = 0
  const queue: string[] = []
  const arrived = new Set<string>()

  const admit = (time: number) => {
    PROCS.filter((p) => p.arrival <= time && !arrived.has(p.id)).forEach((p) => {
      arrived.add(p.id)
      queue.push(p.id)
    })
  }

  admit(0)
  let guard = 0
  while (Object.values(done).length < PROCS.length && guard++ < 500) {
    if (queue.length === 0) {
      t++
      admit(t)
      continue
    }
    let pick: string
    if (algo === 'sjf') {
      queue.sort((a, b) => remaining[a] - remaining[b])
      pick = queue.shift()!
    } else {
      pick = queue.shift()!
    }
    const proc = PROCS.find((p) => p.id === pick)!
    if (firstRun[pick] === null) firstRun[pick] = t
    const run = algo === 'rr' ? Math.min(quantum, remaining[pick]) : remaining[pick]
    slices.push({ id: pick, start: t, end: t + run, color: proc.color })
    for (let i = 1; i <= run; i++) admit(t + i)
    t += run
    remaining[pick] -= run
    if (remaining[pick] <= 0) done[pick] = t
    else queue.push(pick)
  }

  const waits: Record<string, number> = {}
  const turnaround: Record<string, number> = {}
  PROCS.forEach((p) => {
    turnaround[p.id] = done[p.id] - p.arrival
    waits[p.id] = turnaround[p.id] - p.burst
  })
  return { slices, waits, turnaround }
}

export default function SchedulerSim() {
  const [algo, setAlgo] = useState<Algo>('fcfs')
  const [quantum, setQuantum] = useState(2)
  const { slices, waits, turnaround } = useMemo(() => simulate(algo, quantum), [algo, quantum])
  const totalTime = slices[slices.length - 1]?.end ?? 1
  const avgWait = PROCS.reduce((s, p) => s + waits[p.id], 0) / PROCS.length
  const avgTurn = PROCS.reduce((s, p) => s + turnaround[p.id], 0) / PROCS.length

  return (
    <div>
      <div className="sim-controls">
        <Seg
          options={[
            { id: 'fcfs', label: 'First-Come-First-Served' },
            { id: 'sjf', label: 'Shortest Job First' },
            { id: 'rr', label: 'Round Robin' },
          ]}
          value={algo}
          onChange={setAlgo}
        />
        {algo === 'rr' && (
          <div className="seg">
            {[1, 2, 4].map((q) => (
              <button key={q} className={quantum === q ? 'on' : ''} onClick={() => setQuantum(q)}>
                quantum={q}
              </button>
            ))}
          </div>
        )}
      </div>

      <svg className="sim-svg" viewBox={`0 0 720 ${40 + PROCS.length * 34 + 60}`}>
        {PROCS.map((p, row) => {
          const y = 20 + row * 34
          return (
            <g key={p.id}>
              <text x={0} y={y + 15} fill={C.dim} fontSize={12} fontWeight={600}>
                {p.id}
              </text>
              <text x={30} y={y + 15} fill={C.faint} fontSize={10} className="mono">
                arr {p.arrival} / cpu {p.burst}
              </text>
              <rect x={110} y={y} width={590} height={22} fill="#141826" rx={5} />
              {/* arrival marker */}
              <line
                x1={110 + (p.arrival / totalTime) * 590}
                y1={y - 3}
                x2={110 + (p.arrival / totalTime) * 590}
                y2={y + 25}
                stroke={C.faint}
                strokeWidth={1.5}
                strokeDasharray="2 2"
              />
              {slices
                .filter((s) => s.id === p.id)
                .map((s, i) => (
                  <rect
                    key={i}
                    x={110 + (s.start / totalTime) * 590}
                    y={y + 2}
                    width={((s.end - s.start) / totalTime) * 590 - 1}
                    height={18}
                    fill={s.color}
                    rx={4}
                  >
                    <animate attributeName="opacity" from="0" to="1" dur="0.3s" fill="freeze" />
                  </rect>
                ))}
            </g>
          )
        })}
        {/* time axis */}
        {Array.from({ length: totalTime + 1 }, (_, i) => i)
          .filter((i) => i % 2 === 0)
          .map((i) => (
            <g key={i}>
              <text
                x={110 + (i / totalTime) * 590}
                y={20 + PROCS.length * 34 + 16}
                fill={C.faint}
                fontSize={10}
                textAnchor="middle"
                className="mono"
              >
                {i}
              </text>
            </g>
          ))}
        <text x={110} y={20 + PROCS.length * 34 + 40} fill={C.faint} fontSize={11}>
          time (ms) — dashed line = process arrives; colored block = process on CPU
        </text>
      </svg>

      <div className="sim-stats">
        <Stat k="Avg wait time" v={`${avgWait.toFixed(1)} ms`} color={avgWait > 8 ? C.amber : C.green} />
        <Stat k="Avg turnaround" v={`${avgTurn.toFixed(1)} ms`} />
        <Stat k="Context switches" v={slices.length - 1} color={slices.length > 8 ? C.amber : undefined} />
        <Stat k="Total time" v={`${totalTime} ms`} />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        {algo === 'fcfs' && 'FCFS is simple but suffers the convoy effect: short jobs (P4, 2ms) wait behind long ones (P3, 9ms).'}
        {algo === 'sjf' && 'SJF minimizes average wait time (provably optimal) — but long jobs can starve, and the OS can’t actually know burst lengths in advance.'}
        {algo === 'rr' && 'Round Robin gives every process fair, responsive slices — the price is more context switches. Smaller quantum = more responsive, more overhead.'}
      </p>
    </div>
  )
}
