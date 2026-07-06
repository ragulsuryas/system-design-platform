import { useRef, useState } from 'react'
import { C, Stat, useTicker } from './ui'

type BState = 'closed' | 'open' | 'half'

export default function CircuitBreaker() {
  const [depHealthy, setDepHealthy] = useState(true)
  const [state, setState] = useState<BState>('closed')
  const [recentResults, setRecentResults] = useState<boolean[]>([])
  const [stats, setStats] = useState({ ok: 0, failed: 0, shortCircuited: 0 })
  const [lastEvent, setLastEvent] = useState('Circuit CLOSED — all requests flow through to the dependency.')
  const openUntil = useRef(0)
  const reqAcc = useRef(0)

  useTicker(true, (dt) => {
    const now = performance.now()
    if (state === 'open' && now >= openUntil.current) {
      setState('half')
      setLastEvent('⏱ Cooldown elapsed → HALF-OPEN. Letting one trial request through to probe the dependency.')
    }
    reqAcc.current += dt * 5 // 5 req/s
    while (reqAcc.current >= 1) {
      reqAcc.current -= 1
      fireRequest()
    }
  })

  function fireRequest() {
    setState((st) => {
      if (st === 'open') {
        setStats((s) => ({ ...s, shortCircuited: s.shortCircuited + 1 }))
        return st
      }
      const success = depHealthy ? Math.random() > 0.05 : Math.random() > 0.9
      setStats((s) => ({ ...s, ok: s.ok + (success ? 1 : 0), failed: s.failed + (success ? 0 : 1) }))
      if (st === 'half') {
        if (success) {
          setLastEvent('✅ Trial request succeeded → circuit CLOSED. Normal traffic resumes.')
          setRecentResults([])
          return 'closed'
        } else {
          setLastEvent('❌ Trial request failed → circuit re-OPENS for another cooldown.')
          openUntil.current = performance.now() + 4000
          return 'open'
        }
      }
      // closed: track failure rate over window
      setRecentResults((r) => {
        const nr = [...r, success].slice(-10)
        const failRate = nr.filter((x) => !x).length / nr.length
        if (nr.length >= 8 && failRate > 0.5) {
          setLastEvent('🚨 >50% of the last 10 requests failed → circuit OPENS. Requests now fail fast without touching the dependency, giving it room to recover.')
          openUntil.current = performance.now() + 4000
          setState('open')
          return []
        }
        return nr
      })
      return st
    })
  }

  const stateColor = state === 'closed' ? C.green : state === 'open' ? C.red : C.amber
  const total = stats.ok + stats.failed + stats.shortCircuited

  return (
    <div>
      <div className="sim-controls">
        <button
          className={`btn btn-sm ${depHealthy ? 'btn-red' : 'btn-green'}`}
          onClick={() => {
            setDepHealthy(!depHealthy)
            setLastEvent(depHealthy ? '💥 Dependency starts failing (90% error rate)…' : '🩹 Dependency recovered — next half-open probe should succeed.')
          }}
        >
          {depHealthy ? '💥 Break the dependency' : '🩹 Fix the dependency'}
        </button>
      </div>

      <svg className="sim-svg" viewBox="0 0 700 150">
        <rect x={20} y={50} width={130} height={54} rx={11} fill="#171b26" stroke="#333b52" strokeWidth={1.5} />
        <text x={85} y={73} textAnchor="middle" fill="#e8ebf4" fontSize={12} fontWeight={600}>🌐 Your service</text>
        <text x={85} y={90} textAnchor="middle" fill={C.faint} fontSize={10} className="mono">5 req/s</text>

        {/* breaker */}
        <g>
          <rect x={270} y={38} width={160} height={78} rx={13} fill={`${stateColor}18`} stroke={stateColor} strokeWidth={2} />
          <text x={350} y={65} textAnchor="middle" fill={stateColor} fontSize={14} fontWeight={800}>
            {state === 'closed' ? '🔌 CLOSED' : state === 'open' ? '⛔ OPEN' : '🧪 HALF-OPEN'}
          </text>
          <text x={350} y={85} textAnchor="middle" fill={C.dim} fontSize={10}>
            {state === 'closed' ? 'traffic flows normally' : state === 'open' ? 'fail fast, no calls out' : 'one probe allowed'}
          </text>
          {state === 'closed' && recentResults.length > 0 && (
            <text x={350} y={103} textAnchor="middle" fill={C.faint} fontSize={9.5} className="mono">
              window: {recentResults.map((r) => (r ? '·' : '×')).join('')}
            </text>
          )}
        </g>

        <rect x={545} y={50} width={135} height={54} rx={11} fill="#171b26" stroke={depHealthy ? C.green : C.red} strokeWidth={1.5} />
        <text x={612} y={73} textAnchor="middle" fill="#e8ebf4" fontSize={12} fontWeight={600}>
          {depHealthy ? '🟢' : '🔴'} Payment API
        </text>
        <text x={612} y={90} textAnchor="middle" fill={depHealthy ? C.green : C.red} fontSize={10} className="mono">
          {depHealthy ? '5% errors' : '90% errors'}
        </text>

        <line x1={150} y1={77} x2={270} y2={77} stroke={C.border} strokeWidth={2} className="flow-line" />
        <line x1={430} y1={77} x2={545} y2={77}
          stroke={state === 'open' ? C.red : C.border} strokeWidth={2}
          strokeDasharray={state === 'open' ? '3 6' : undefined}
          className={state !== 'open' ? 'flow-line' : ''} />
        {state === 'open' && <text x={487} y={70} textAnchor="middle" fill={C.red} fontSize={13}>✂️</text>}
      </svg>

      <div className="cs-detail">{lastEvent}</div>

      <div className="sim-stats">
        <Stat k="Succeeded" v={stats.ok} color={C.green} />
        <Stat k="Failed (real calls)" v={stats.failed} color={C.red} />
        <Stat k="Failed fast (no call)" v={stats.shortCircuited} color={C.amber} />
        <Stat k="Dependency load" v={total ? `${Math.round(((stats.ok + stats.failed) / total) * 100)}%` : '—'} />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        Break the dependency and watch: failures accumulate → breaker opens → your service fails fast
        (protecting its own threads AND easing load on the struggling dependency) → periodic half-open
        probes test recovery. Without a breaker, every request would hang for a full timeout, exhausting
        connection pools and cascading the failure upstream.
      </p>
    </div>
  )
}
