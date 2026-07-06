import { useMemo, useState } from 'react'
import { C, Stat } from './ui'

function hash32(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const KEYS = Array.from({ length: 24 }, (_, i) => `key-${i}`)
const NODE_COLORS: Record<string, string> = {
  A: C.accent, B: C.green, C: C.pink, D: C.amber, E: C.cyan,
}

export default function ConsistentHashRing() {
  const [nodeNames, setNodeNames] = useState<string[]>(['A', 'B', 'C'])
  const [vnodes, setVnodes] = useState(1)
  const [lastChange, setLastChange] = useState<{ moved: number; total: number; action: string } | null>(null)

  const ringPoints = useMemo(() => {
    const pts: { angle: number; node: string; label: string }[] = []
    nodeNames.forEach((n) => {
      for (let v = 0; v < vnodes; v++) {
        pts.push({ angle: (hash32(`node-${n}-v${v}`) / 0xffffffff) * 360, node: n, label: vnodes > 1 ? `${n}${v}` : n })
      }
    })
    return pts.sort((a, b) => a.angle - b.angle)
  }, [nodeNames, vnodes])

  const keyOwner = (key: string, pts: typeof ringPoints): string => {
    if (!pts.length) return '?'
    const a = (hash32(key) / 0xffffffff) * 360
    const owner = pts.find((p) => p.angle >= a) ?? pts[0]
    return owner.node
  }

  const assignment = useMemo(() => {
    const m = new Map<string, string>()
    KEYS.forEach((k) => m.set(k, keyOwner(k, ringPoints)))
    return m
  }, [ringPoints])

  const computeMoved = (before: Map<string, string>, after: Map<string, string>) => {
    let moved = 0
    KEYS.forEach((k) => { if (before.get(k) !== after.get(k)) moved++ })
    return moved
  }

  const changeNodes = (next: string[], action: string) => {
    const pts: { angle: number; node: string; label: string }[] = []
    next.forEach((n) => {
      for (let v = 0; v < vnodes; v++) {
        pts.push({ angle: (hash32(`node-${n}-v${v}`) / 0xffffffff) * 360, node: n, label: n })
      }
    })
    pts.sort((a, b) => a.angle - b.angle)
    const after = new Map<string, string>()
    KEYS.forEach((k) => after.set(k, keyOwner(k, pts)))
    setLastChange({ moved: computeMoved(assignment, after), total: KEYS.length, action })
    setNodeNames(next)
  }

  const addNode = () => {
    const candidates = ['A', 'B', 'C', 'D', 'E'].filter((n) => !nodeNames.includes(n))
    if (!candidates.length) return
    changeNodes([...nodeNames, candidates[0]], `added node ${candidates[0]}`)
  }
  const removeNode = () => {
    if (nodeNames.length <= 1) return
    const gone = nodeNames[nodeNames.length - 1]
    changeNodes(nodeNames.slice(0, -1), `removed node ${gone}`)
  }

  const counts: Record<string, number> = {}
  nodeNames.forEach((n) => (counts[n] = 0))
  assignment.forEach((n) => (counts[n] = (counts[n] ?? 0) + 1))
  const maxC = Math.max(...Object.values(counts), 1)
  const minC = Math.min(...Object.values(counts))

  const cx = 175, cy = 155, r = 118

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: 20, alignItems: 'start' }}>
      <svg viewBox="0 0 350 310" style={{ width: '100%' }}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#333b52" strokeWidth={2} />
        {/* keys */}
        {KEYS.map((k) => {
          const a = ((hash32(k) / 0xffffffff) * 360 - 90) * (Math.PI / 180)
          const owner = assignment.get(k)!
          return (
            <circle key={k}
              cx={cx + Math.cos(a) * (r - 14)}
              cy={cy + Math.sin(a) * (r - 14)}
              r={4} fill={NODE_COLORS[owner] ?? C.dim} opacity={0.85}
            >
              <title>{k} → node {owner}</title>
            </circle>
          )
        })}
        {/* node points */}
        {ringPoints.map((p, i) => {
          const a = (p.angle - 90) * (Math.PI / 180)
          return (
            <g key={i}>
              <circle cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} r={9}
                fill={NODE_COLORS[p.node]} stroke="#0b0d12" strokeWidth={2} />
              <text
                x={cx + Math.cos(a) * (r + 20)} y={cy + Math.sin(a) * (r + 20) + 4}
                textAnchor="middle" fill={NODE_COLORS[p.node]} fontSize={11} fontWeight={700}
              >
                {p.label}
              </text>
            </g>
          )
        })}
        <text x={cx} y={cy - 4} textAnchor="middle" fill={C.faint} fontSize={11}>hash ring</text>
        <text x={cx} y={cy + 12} textAnchor="middle" fill={C.faint} fontSize={9.5}>keys go clockwise to</text>
        <text x={cx} y={cy + 25} textAnchor="middle" fill={C.faint} fontSize={9.5}>the next node point</text>
      </svg>

      <div>
        <div className="sim-controls" style={{ marginBottom: 12 }}>
          <button className="btn btn-sm" onClick={addNode} disabled={nodeNames.length >= 5}>+ Add node</button>
          <button className="btn btn-ghost btn-sm" onClick={removeNode} disabled={nodeNames.length <= 1}>− Remove node</button>
          <div className="seg">
            {[1, 3, 8].map((v) => (
              <button key={v} className={vnodes === v ? 'on' : ''} onClick={() => { setVnodes(v); setLastChange(null) }}>
                {v} vnode{v > 1 ? 's' : ''}
              </button>
            ))}
          </div>
        </div>

        {Object.entries(counts).map(([n, c]) => (
          <div key={n} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span style={{ width: 55, fontSize: 12, fontWeight: 700, color: NODE_COLORS[n] }}>node {n}</span>
            <div style={{ flex: 1, height: 12, background: '#1d2230', borderRadius: 6 }}>
              <div style={{ width: `${(c / KEYS.length) * 100}%`, height: '100%', borderRadius: 6, background: NODE_COLORS[n], transition: 'width 0.4s' }} />
            </div>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: C.dim, width: 60 }}>{c} keys</span>
          </div>
        ))}

        <div className="sim-stats">
          {lastChange && (
            <Stat
              k={`Keys moved when ${lastChange.action}`}
              v={`${lastChange.moved}/${lastChange.total} (${Math.round((lastChange.moved / lastChange.total) * 100)}%)`}
              color={lastChange.moved / lastChange.total < 0.4 ? C.green : C.amber}
            />
          )}
          <Stat k="Balance (max/min)" v={minC === 0 ? '∞' : `${(maxC / Math.max(minC, 1)).toFixed(1)}×`} color={maxC / Math.max(minC, 1) > 2 ? C.amber : C.green} />
        </div>
        <p style={{ fontSize: 12.5, color: C.dim, marginBottom: 0 }}>
          Compare with naive <code>hash % N</code> where ~all keys move. Here, adding a node only steals
          keys from its clockwise neighbor. With 1 vnode the split is lumpy — switch to <b>8 vnodes</b>{' '}
          and watch balance improve. This is how DynamoDB, Cassandra, and most distributed caches place data.
        </p>
      </div>
    </div>
  )
}
