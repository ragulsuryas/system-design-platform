import { useRef, useState } from 'react'
import { C, Slider, Stat, useTicker } from './ui'

interface Event {
  id: number
  x: number
  accepted: boolean
  y: number
}

export default function RateLimiterSim() {
  const [capacity, setCapacity] = useState(10)
  const [refill, setRefill] = useState(5)
  const [trafficRate, setTrafficRate] = useState(8)
  const [burst, setBurst] = useState(0) // trigger burst
  const [tokens, setTokens] = useState(10)
  const [events, setEvents] = useState<Event[]>([])
  const [stats, setStats] = useState({ ok: 0, rejected: 0 })
  const acc = useRef(0)
  const eid = useRef(0)
  const burstLeft = useRef(0)

  useTicker(true, (dt) => {
    setTokens((t) => Math.min(capacity, t + refill * dt))
    acc.current += dt * trafficRate
    if (burstLeft.current > 0) {
      acc.current += dt * 40
    }
    const newEvents: Event[] = []
    while (acc.current >= 1) {
      acc.current -= 1
      if (burstLeft.current > 0) burstLeft.current--
      setTokens((t) => {
        const ok = t >= 1
        newEvents.push({ id: eid.current++, x: 0, accepted: ok, y: 20 + Math.random() * 60 })
        setStats((s) => ({ ok: s.ok + (ok ? 1 : 0), rejected: s.rejected + (ok ? 0 : 1) }))
        return ok ? t - 1 : t
      })
    }
    if (newEvents.length) setEvents((e) => [...e, ...newEvents])
    setEvents((prev) => prev.map((e) => ({ ...e, x: e.x + dt * 260 })).filter((e) => e.x < 640))
  })

  const fireBurst = () => {
    burstLeft.current = 25
    setBurst((b) => b + 1)
  }

  return (
    <div>
      <div className="sim-controls">
        <Slider label="Bucket capacity" value={capacity} min={2} max={30} onChange={setCapacity} format={(v) => `${v} tokens`} />
        <Slider label="Refill rate" value={refill} min={1} max={20} onChange={setRefill} format={(v) => `${v}/s`} />
        <Slider label="Traffic" value={trafficRate} min={1} max={25} onChange={setTrafficRate} format={(v) => `${v} req/s`} />
        <button className="btn btn-sm" onClick={fireBurst}>⚡ Send burst of 25</button>
      </div>

      <svg className="sim-svg" viewBox="0 0 700 180">
        {/* request stream */}
        {events.map((e) => (
          <circle key={e.id} cx={20 + e.x} cy={e.y} r={4.5}
            fill={e.x < 240 ? C.cyan : e.accepted ? C.green : C.red}
            opacity={e.x > 240 && !e.accepted ? Math.max(0, 1 - (e.x - 240) / 150) : 0.9}
          />
        ))}
        {/* bucket */}
        <g>
          <rect x={255} y={15} width={90} height={75} rx={10} fill="#171b26" stroke={C.accent} strokeWidth={1.5} />
          <rect
            x={259} y={19 + 67 * (1 - tokens / capacity)}
            width={82} height={67 * (tokens / capacity)}
            rx={5} fill="rgba(124,140,255,0.35)"
          />
          <text x={300} y={108} textAnchor="middle" fill={C.dim} fontSize={11} fontWeight={600}>Token bucket</text>
          <text x={300} y={124} textAnchor="middle" fill={C.accent} fontSize={12} className="mono" fontWeight={700}>
            {tokens.toFixed(1)} / {capacity}
          </text>
          <text x={300} y={140} textAnchor="middle" fill={C.faint} fontSize={10}>+{refill} tokens/s</text>
        </g>
        <text x={480} y={148} textAnchor="middle" fill={C.faint} fontSize={11}>
          ● accepted (has token)   ● rejected 429 (bucket empty)
        </text>
        <circle cx={388} cy={144} r={4.5} fill={C.green} />
        <circle cx={520} cy={144} r={4.5} fill={C.red} />
      </svg>

      <div className="sim-stats">
        <Stat k="Accepted" v={stats.ok} color={C.green} />
        <Stat k="Rejected (429)" v={stats.rejected} color={stats.rejected ? C.red : undefined} />
        <Stat k="Sustained limit" v={`${refill} req/s`} />
        <Stat k="Max burst" v={`${capacity} req`} />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        The token bucket allows short bursts up to <b>capacity</b> while enforcing a long-term average
        of <b>refill rate</b>. Hit “Send burst” — the bucket absorbs the first {capacity} requests, then
        rejects the rest. Set traffic above the refill rate and watch steady-state rejections begin.
      </p>
    </div>
  )
}
