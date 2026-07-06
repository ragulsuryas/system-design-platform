import { useRef, useState } from 'react'
import { C, Seg, Slider, Stat, useTicker } from './ui'

type Algo = 'rr' | 'least' | 'weighted'

interface Server {
  id: number
  weight: number
  alive: boolean
  active: number // in-flight requests
  served: number
}

interface Dot {
  id: number
  target: number
  t: number // 0..1 along path
  done: boolean
}

export default function LoadBalancerSim() {
  const [algo, setAlgo] = useState<Algo>('rr')
  const [rps, setRps] = useState(12)
  const [running, setRunning] = useState(true)
  const [servers, setServers] = useState<Server[]>(
    [1, 2, 3, 4].map((id) => ({ id, weight: id === 1 ? 3 : 1, alive: true, active: 0, served: 0 })),
  )
  const [dots, setDots] = useState<Dot[]>([])
  const [dropped, setDropped] = useState(0)
  const acc = useRef(0)
  const rrIdx = useRef(0)
  const dotId = useRef(0)

  useTicker(running, (dt) => {
    acc.current += dt * rps
    setServers((prev) => {
      const srv = prev.map((s) => ({ ...s }))
      const newDots: Dot[] = []
      while (acc.current >= 1) {
        acc.current -= 1
        const alive = srv.filter((s) => s.alive)
        if (alive.length === 0) {
          setDropped((d) => d + 1)
          continue
        }
        let pick: Server
        if (algo === 'least') {
          pick = alive.reduce((a, b) => (b.active < a.active ? b : a))
        } else if (algo === 'weighted') {
          const total = alive.reduce((s, x) => s + x.weight, 0)
          let r = Math.random() * total
          pick = alive[0]
          for (const s of alive) {
            r -= s.weight
            if (r <= 0) { pick = s; break }
          }
        } else {
          rrIdx.current = (rrIdx.current + 1) % alive.length
          pick = alive[rrIdx.current]
        }
        pick.active += 1
        pick.served += 1
        newDots.push({ id: dotId.current++, target: pick.id, t: 0, done: false })
      }
      // decay active counts (requests complete) — slower servers hold longer
      srv.forEach((s) => {
        const serviceRate = s.id === 1 ? 3 : 6 // server 1 is slow (big weight demo)
        s.active = Math.max(0, s.active - serviceRate * dt * Math.max(1, s.active * 0.5))
      })
      if (newDots.length) setDots((d) => [...d, ...newDots])
      return srv
    })
    setDots((prev) =>
      prev.map((d) => ({ ...d, t: d.t + dt * 1.6 })).filter((d) => d.t < 1.05),
    )
  })

  const toggleServer = (id: number) =>
    setServers((prev) => prev.map((s) => (s.id === id ? { ...s, alive: !s.alive } : s)))

  const totalServed = servers.reduce((s, x) => s + x.served, 0)
  const serverY = (i: number) => 30 + i * 52

  return (
    <div>
      <div className="sim-controls">
        <Seg
          options={[
            { id: 'rr', label: 'Round Robin' },
            { id: 'least', label: 'Least Connections' },
            { id: 'weighted', label: 'Weighted' },
          ]}
          value={algo}
          onChange={setAlgo}
        />
        <Slider label="Traffic" value={rps} min={2} max={40} onChange={setRps} format={(v) => `${v} req/s`} />
        <button className="btn btn-ghost btn-sm" onClick={() => setRunning(!running)}>
          {running ? '⏸ Pause' : '▶ Resume'}
        </button>
      </div>

      <svg className="sim-svg" viewBox="0 0 700 245">
        {/* clients */}
        <rect x={10} y={95} width={100} height={50} rx={11} fill="#171b26" stroke="#333b52" strokeWidth={1.5} />
        <text x={60} y={116} textAnchor="middle" fill="#e8ebf4" fontSize={12} fontWeight={600}>👥 Clients</text>
        <text x={60} y={132} textAnchor="middle" fill={C.faint} fontSize={10} className="mono">{rps} req/s</text>
        {/* LB */}
        <rect x={220} y={90} width={110} height={60} rx={11} fill="rgba(124,140,255,0.12)" stroke={C.accent} strokeWidth={1.5} />
        <text x={275} y={116} textAnchor="middle" fill="#e8ebf4" fontSize={12} fontWeight={600}>⚖️ Load</text>
        <text x={275} y={132} textAnchor="middle" fill="#e8ebf4" fontSize={12} fontWeight={600}>Balancer</text>
        <line x1={110} y1={120} x2={220} y2={120} stroke={C.border} strokeWidth={2} className="flow-line" />
        {/* servers */}
        {servers.map((s, i) => {
          const y = serverY(i)
          const load = Math.min(1, s.active / 10)
          return (
            <g key={s.id} onClick={() => toggleServer(s.id)} style={{ cursor: 'pointer' }}>
              <line x1={330} y1={120} x2={480} y2={y + 22} stroke={s.alive ? C.border : '#3a2230'} strokeWidth={1.5} />
              <rect
                x={480} y={y} width={170} height={44} rx={10}
                fill={s.alive ? '#171b26' : 'rgba(248,113,113,0.08)'}
                stroke={s.alive ? (load > 0.7 ? C.amber : '#333b52') : C.red}
                strokeWidth={1.5}
              />
              <text x={494} y={y + 19} fill={s.alive ? '#e8ebf4' : C.red} fontSize={11.5} fontWeight={600}>
                {s.alive ? '🖥️' : '💀'} Server {s.id}
                {algo === 'weighted' ? ` (w=${s.weight})` : ''}
                {s.id === 1 ? ' · slow' : ''}
              </text>
              <rect x={494} y={y + 27} width={100} height={6} rx={3} fill="#1d2230" />
              <rect x={494} y={y + 27} width={100 * load} height={6} rx={3}
                fill={load > 0.7 ? C.amber : C.green} />
              <text x={640} y={y + 20} textAnchor="end" fill={C.faint} fontSize={10} className="mono">
                {s.served}
              </text>
              <text x={640} y={y + 35} textAnchor="end" fill={C.faint} fontSize={9} className="mono">
                {totalServed ? Math.round((s.served / totalServed) * 100) : 0}%
              </text>
            </g>
          )
        })}
        {/* animated request dots */}
        {dots.map((d) => {
          const i = servers.findIndex((s) => s.id === d.target)
          const y = serverY(i) + 22
          const x = 330 + (480 - 330) * d.t
          const yy = 120 + (y - 120) * d.t
          return <circle key={d.id} cx={x} cy={yy} r={4} fill={C.cyan} opacity={0.9} />
        })}
      </svg>

      <div className="sim-stats">
        <Stat k="Requests served" v={totalServed} />
        <Stat k="Dropped (no server)" v={dropped} color={dropped > 0 ? C.red : C.green} />
        <Stat k="Healthy servers" v={`${servers.filter((s) => s.alive).length}/4`} />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        💡 <b>Click a server to kill or revive it</b> — watch the balancer route around the failure.
        Server 1 is intentionally slow: notice how <b>Least Connections</b> adapts to it while Round
        Robin keeps overloading it, and how <b>Weighted</b> does the opposite (it sends <i>more</i> there —
        weights must reflect real capacity or they hurt).
      </p>
    </div>
  )
}
