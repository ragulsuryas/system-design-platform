import { useRef, useState } from 'react'
import { C, Stat, useTicker } from './ui'

type Role = 'leader' | 'follower' | 'candidate'

interface RNode {
  id: number
  role: Role
  term: number
  alive: boolean
  timeout: number // seconds until election if no heartbeat
}

const POS = [
  { x: 350, y: 45 },
  { x: 560, y: 145 },
  { x: 480, y: 265 },
  { x: 220, y: 265 },
  { x: 140, y: 145 },
]

export default function RaftElection() {
  const [nodes, setNodes] = useState<RNode[]>(
    Array.from({ length: 5 }, (_, i) => ({
      id: i,
      role: i === 0 ? 'leader' : 'follower',
      term: 1,
      alive: true,
      timeout: 2 + Math.random() * 2,
    })),
  )
  const [events, setEvents] = useState<string[]>(['Node 0 is the term-1 leader, sending heartbeats.'])
  const [beat, setBeat] = useState(0)
  const beatAcc = useRef(0)

  const push = (m: string) => setEvents((e) => [m, ...e].slice(0, 4))

  useTicker(true, (dt) => {
    beatAcc.current += dt
    if (beatAcc.current > 0.9) {
      beatAcc.current = 0
      setBeat((b) => b + 1)
    }
    setNodes((prev) => {
      const leader = prev.find((n) => n.role === 'leader' && n.alive)
      let next = prev.map((n) => ({ ...n }))
      if (leader) {
        // heartbeats reset follower timeouts
        next.forEach((n) => {
          if (n.alive && n.id !== leader.id) n.timeout = 2 + Math.random() * 2
          if (n.alive && n.role === 'candidate') n.role = 'follower'
        })
        return next
      }
      // no leader: countdown timeouts
      next.forEach((n) => {
        if (n.alive && n.role === 'follower') n.timeout -= dt
      })
      const expired = next.filter((n) => n.alive && n.role === 'follower' && n.timeout <= 0)
      if (expired.length) {
        const cand = expired[0]
        const newTerm = Math.max(...next.map((n) => n.term)) + 1
        cand.role = 'candidate'
        cand.term = newTerm
        const aliveCount = next.filter((n) => n.alive).length
        const votes = aliveCount // simplified: all alive nodes vote for first candidate
        push(`⏰ Node ${cand.id}'s election timer expired → becomes CANDIDATE for term ${newTerm}, requests votes…`)
        if (votes > 5 / 2) {
          setTimeout(() => {
            setNodes((p) =>
              p.map((n) =>
                n.id === cand.id
                  ? { ...n, role: 'leader' as const, term: newTerm }
                  : { ...n, term: n.alive ? newTerm : n.term, role: n.alive ? ('follower' as const) : n.role },
              ),
            )
            push(`👑 Node ${cand.id} won ${votes}/5 votes (majority) → LEADER for term ${newTerm}. Cluster recovered.`)
          }, 900)
        } else {
          push(`❌ Only ${votes}/5 nodes reachable — no majority possible. Cluster stays leaderless (unavailable for writes). Raft chooses consistency.`)
          cand.role = 'follower'
          cand.timeout = 3
        }
      }
      return next
    })
  })

  const toggle = (id: number) => {
    setNodes((prev) => {
      const n = prev.find((x) => x.id === id)!
      if (n.alive && n.role === 'leader') push(`💥 Leader node ${id} killed! Followers stop receiving heartbeats — election timers now counting down.`)
      else if (n.alive) push(`💥 Node ${id} killed. ${prev.filter((x) => x.alive).length - 1}/5 remain — majority ${prev.filter((x) => x.alive).length - 1 >= 3 ? 'still possible' : 'LOST: no new leader can be elected'}.`)
      else push(`🔄 Node ${id} rejoins as a follower and syncs the current term.`)
      return prev.map((x) => (x.id === id ? { ...x, alive: !x.alive, role: x.alive ? x.role : 'follower', timeout: 2 + Math.random() * 2 } : x))
    })
  }

  const leader = nodes.find((n) => n.role === 'leader' && n.alive)
  const term = Math.max(...nodes.map((n) => n.term))

  return (
    <div>
      <svg className="sim-svg" viewBox="0 0 700 330">
        {/* heartbeat lines */}
        {leader &&
          nodes.filter((n) => n.alive && n.id !== leader.id).map((n) => (
            <line
              key={`${beat}-${n.id}`}
              x1={POS[leader.id].x} y1={POS[leader.id].y}
              x2={POS[n.id].x} y2={POS[n.id].y}
              stroke={C.green} strokeWidth={1.5} opacity={0.6} className="flow-line"
            />
          ))}
        {nodes.map((n) => {
          const p = POS[n.id]
          const color = !n.alive ? C.red : n.role === 'leader' ? C.amber : n.role === 'candidate' ? C.cyan : C.accent
          return (
            <g key={n.id} onClick={() => toggle(n.id)} style={{ cursor: 'pointer' }}>
              <circle cx={p.x} cy={p.y} r={38} fill={n.alive ? '#171b26' : 'rgba(248,113,113,0.08)'} stroke={color} strokeWidth={n.role === 'leader' ? 3 : 1.5} />
              <text x={p.x} y={p.y - 6} textAnchor="middle" fontSize={17}>
                {!n.alive ? '💀' : n.role === 'leader' ? '👑' : n.role === 'candidate' ? '🗳️' : '🖥️'}
              </text>
              <text x={p.x} y={p.y + 12} textAnchor="middle" fill="#e8ebf4" fontSize={11} fontWeight={700}>N{n.id}</text>
              <text x={p.x} y={p.y + 26} textAnchor="middle" fill={C.faint} fontSize={9} className="mono">t{n.term}</text>
              {n.alive && n.role === 'follower' && !leader && (
                <text x={p.x} y={p.y - 48} textAnchor="middle" fill={C.cyan} fontSize={10} className="mono">
                  ⏱ {Math.max(0, n.timeout).toFixed(1)}s
                </text>
              )}
            </g>
          )
        })}
      </svg>

      <div className="sim-stats">
        <Stat k="Current term" v={term} />
        <Stat k="Leader" v={leader ? `Node ${leader.id}` : 'NONE'} color={leader ? C.green : C.red} />
        <Stat k="Alive" v={`${nodes.filter((n) => n.alive).length}/5`} />
        <Stat k="Majority needed" v="3 of 5" />
      </div>

      {events.map((m, i) => (
        <div key={events.length - i} className="cs-detail" style={{ marginTop: 8, opacity: 1 - i * 0.22 }}>{m}</div>
      ))}
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0, marginTop: 12 }}>
        💡 <b>Click nodes to kill/revive them.</b> Kill the leader and watch randomized election timers
        race — first to expire becomes candidate and wins with a majority. Then kill 3 nodes: with no
        majority possible, Raft deliberately stays leaderless rather than risk two leaders (split-brain).
      </p>
    </div>
  )
}
