import { useRef, useState } from 'react'
import { C, Seg, Stat, Slider, useTicker } from './ui'

type Mode = 'async' | 'sync'

interface Node {
  id: string
  role: 'leader' | 'follower'
  log: number // highest applied write id
  alive: boolean
}

export default function ReplicationSim() {
  const [mode, setMode] = useState<Mode>('async')
  const [lagMs, setLagMs] = useState(800)
  const [nodes, setNodes] = useState<Node[]>([
    { id: 'A', role: 'leader', log: 0, alive: true },
    { id: 'B', role: 'follower', log: 0, alive: true },
    { id: 'C', role: 'follower', log: 0, alive: true },
  ])
  const [writeCount, setWriteCount] = useState(0)
  const [message, setMessage] = useState<string>('Click “Write” to send a write to the leader.')
  const [lostWrites, setLostWrites] = useState(0)
  const pending = useRef<{ target: string; writeId: number; at: number }[]>([])

  useTicker(true, () => {
    const now = performance.now()
    const ready = pending.current.filter((p) => p.at <= now)
    if (ready.length) {
      pending.current = pending.current.filter((p) => p.at > now)
      setNodes((prev) =>
        prev.map((n) => {
          const ups = ready.filter((r) => r.target === n.id && n.alive)
          if (!ups.length) return n
          return { ...n, log: Math.max(n.log, ...ups.map((u) => u.writeId)) }
        }),
      )
    }
  })

  const leader = nodes.find((n) => n.role === 'leader' && n.alive)

  const doWrite = () => {
    if (!leader) {
      setMessage('❌ No leader — writes are unavailable until failover promotes a follower.')
      return
    }
    const id = writeCount + 1
    setWriteCount(id)
    const followers = nodes.filter((n) => n.role === 'follower' && n.alive)
    if (mode === 'sync') {
      setNodes((prev) => prev.map((n) => (n.alive ? { ...n, log: id } : n)))
      setMessage(`✅ Write #${id} committed on leader AND ${followers.length} follower(s) before acking. Slower (waits for network), but nothing can be lost.`)
    } else {
      setNodes((prev) => prev.map((n) => (n.id === leader.id ? { ...n, log: id } : n)))
      followers.forEach((f) => pending.current.push({ target: f.id, writeId: id, at: performance.now() + lagMs }))
      setMessage(`✅ Write #${id} acked immediately from the leader. Followers will catch up in ~${lagMs}ms — read from one now and you'll see stale data.`)
    }
  }

  const readFrom = (n: Node) => {
    if (!n.alive) { setMessage(`❌ ${n.id} is down — read fails, retry against another replica.`); return }
    const stale = n.log < writeCount
    setMessage(
      stale
        ? `📖 Read from ${n.id}: sees write #${n.log} but the latest is #${writeCount} — a STALE read. This is replication lag in action (read-your-writes violated).`
        : `📖 Read from ${n.id}: sees write #${n.log} — fully up to date.`,
    )
  }

  const killLeader = () => {
    if (!leader) return
    const leaderLog = leader.log
    setNodes((prev) => {
      let next = prev.map((n) => (n.id === leader.id ? { ...n, alive: false } : n))
      const candidates = next.filter((n) => n.role === 'follower' && n.alive)
      if (candidates.length) {
        const best = candidates.reduce((a, b) => (b.log > a.log ? b : a))
        next = next.map((n) => (n.id === best.id ? { ...n, role: 'leader' as const } : n))
        const lost = leaderLog - best.log
        if (lost > 0) {
          setLostWrites((l) => l + lost)
          setWriteCount(best.log)
          setMessage(`💥 Leader died. ${best.id} promoted — but it was ${lost} write(s) behind. Those acked writes are GONE. This is the async replication risk.`)
        } else {
          setMessage(`💥 Leader died. ${best.id} promoted with a fully caught-up log — no data lost.`)
        }
      } else {
        setMessage('💥 Leader died and no follower is available. System is down for writes.')
      }
      return next
    })
    pending.current = []
  }

  const reset = () => {
    setNodes([
      { id: 'A', role: 'leader', log: 0, alive: true },
      { id: 'B', role: 'follower', log: 0, alive: true },
      { id: 'C', role: 'follower', log: 0, alive: true },
    ])
    setWriteCount(0)
    setLostWrites(0)
    pending.current = []
    setMessage('Cluster reset. Click “Write” to begin.')
  }

  return (
    <div>
      <div className="sim-controls">
        <Seg
          options={[
            { id: 'async', label: 'Async replication' },
            { id: 'sync', label: 'Sync replication' },
          ]}
          value={mode}
          onChange={setMode}
        />
        {mode === 'async' && (
          <Slider label="Replication lag" value={lagMs} min={200} max={3000} step={100} onChange={setLagMs} format={(v) => `${v} ms`} />
        )}
        <button className="btn btn-sm" onClick={doWrite}>✍️ Write</button>
        <button className="btn btn-sm btn-red" onClick={killLeader} disabled={!leader}>💥 Kill leader</button>
        <button className="btn btn-ghost btn-sm" onClick={reset}>↺ Reset</button>
      </div>

      <svg className="sim-svg" viewBox="0 0 700 190">
        {nodes.map((n, i) => {
          const x = 60 + i * 220
          const isLeader = n.role === 'leader'
          const behind = n.alive && n.log < writeCount
          return (
            <g key={n.id} onClick={() => readFrom(n)} style={{ cursor: 'pointer' }}>
              <rect x={x} y={40} width={160} height={100} rx={13}
                fill={n.alive ? (isLeader ? 'rgba(124,140,255,0.1)' : '#171b26') : 'rgba(248,113,113,0.07)'}
                stroke={!n.alive ? C.red : isLeader ? C.accent : behind ? C.amber : '#333b52'}
                strokeWidth={isLeader ? 2 : 1.5}
              />
              <text x={x + 80} y={68} textAnchor="middle" fill={n.alive ? '#e8ebf4' : C.red} fontSize={13} fontWeight={700}>
                {n.alive ? (isLeader ? '👑' : '📄') : '💀'} Node {n.id}
              </text>
              <text x={x + 80} y={87} textAnchor="middle" fill={C.faint} fontSize={10.5}>
                {n.alive ? n.role.toUpperCase() : 'DEAD'}
              </text>
              <text x={x + 80} y={115} textAnchor="middle" fill={behind ? C.amber : C.green} fontSize={15} className="mono" fontWeight={700}>
                log: #{n.log}
              </text>
              <text x={x + 80} y={132} textAnchor="middle" fill={C.faint} fontSize={9.5}>
                click to read
              </text>
            </g>
          )
        })}
        {/* replication arrows from leader */}
        {leader && nodes.filter((n) => n.role === 'follower' && n.alive).map((f) => {
          const li = nodes.findIndex((n) => n.id === leader.id)
          const fi = nodes.findIndex((n) => n.id === f.id)
          const x1 = 60 + li * 220 + (fi > li ? 160 : 0)
          const x2 = 60 + fi * 220 + (fi > li ? 0 : 160)
          return (
            <g key={f.id}>
              <line x1={x1} y1={90} x2={x2} y2={90} stroke={C.violet} strokeWidth={1.5} className="flow-line" opacity={0.7} />
            </g>
          )
        })}
        <text x={350} y={175} textAnchor="middle" fill={C.faint} fontSize={11}>
          latest acked write: #{writeCount} — dashed lines = replication stream
        </text>
      </svg>

      <div className="cs-detail">{message}</div>

      <div className="sim-stats">
        <Stat k="Acked writes" v={writeCount} />
        <Stat k="Lost writes" v={lostWrites} color={lostWrites ? C.red : C.green} />
        <Stat k="Mode" v={mode === 'sync' ? 'SYNC' : 'ASYNC'} />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        Try this sequence in <b>async</b> mode with high lag: Write 3 times quickly, then kill the
        leader before followers catch up — acked writes vanish. Repeat in <b>sync</b> mode: nothing is
        ever lost, but every write pays the replication round trip. That’s the durability/latency trade-off.
      </p>
    </div>
  )
}
