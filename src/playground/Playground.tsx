import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  CHALLENGES, NODE_SPECS, NodeType, PgEdge, PgNode, simulate,
} from './engine'

let idCounter = 1
const nid = () => `n${idCounter++}`
const eid = () => `e${idCounter++}`

const STORAGE = 'systemcraft-playground-v1'

const STARTER: { nodes: PgNode[]; edges: PgEdge[] } = {
  nodes: [
    { id: 'n_client', type: 'client', x: 40, y: 200, instances: 1, failed: false },
    { id: 'n_svc', type: 'service', x: 300, y: 200, instances: 1, failed: false },
    { id: 'n_db', type: 'db', x: 560, y: 200, instances: 1, failed: false },
  ],
  edges: [
    { id: 'e_1', from: 'n_client', to: 'n_svc' },
    { id: 'e_2', from: 'n_svc', to: 'n_db' },
  ],
}

export function Playground() {
  const [nodes, setNodes] = useState<PgNode[]>(() => load()?.nodes ?? STARTER.nodes)
  const [edges, setEdges] = useState<PgEdge[]>(() => load()?.edges ?? STARTER.edges)
  const [rps, setRps] = useState(500)
  const [selected, setSelected] = useState<string | null>(null)
  const [connectFrom, setConnectFrom] = useState<string | null>(null)
  const [dotTick, setDotTick] = useState(0)
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null)
  const canvasRef = useRef<HTMLDivElement>(null)

  function load(): { nodes: PgNode[]; edges: PgEdge[] } | null {
    try {
      const raw = localStorage.getItem(STORAGE)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      const maxId = Math.max(0, ...[...parsed.nodes, ...parsed.edges].map((x: { id: string }) => {
        const m = x.id.match(/\d+/)
        return m ? parseInt(m[0]) : 0
      }))
      idCounter = maxId + 1
      return parsed
    } catch { return null }
  }

  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify({ nodes, edges }))
  }, [nodes, edges])

  const result = useMemo(() => simulate(nodes, edges, rps), [nodes, edges, rps])

  // animate flow dots
  useEffect(() => {
    const t = setInterval(() => setDotTick((x) => (x + 1) % 1000), 50)
    return () => clearInterval(t)
  }, [])

  const addNode = (type: NodeType) => {
    const node: PgNode = {
      id: nid(), type,
      x: 120 + Math.random() * 300, y: 80 + Math.random() * 280,
      instances: 1, failed: false,
    }
    setNodes((n) => [...n, node])
    setSelected(node.id)
  }

  const deleteNode = (id: string) => {
    setNodes((n) => n.filter((x) => x.id !== id))
    setEdges((e) => e.filter((x) => x.from !== id && x.to !== id))
    if (selected === id) setSelected(null)
    if (connectFrom === id) setConnectFrom(null)
  }

  const onNodeMouseDown = (e: React.MouseEvent, node: PgNode) => {
    e.stopPropagation()
    if (connectFrom && connectFrom !== node.id) {
      // complete connection
      const exists = edges.some((x) => x.from === connectFrom && x.to === node.id)
      const isSelf = connectFrom === node.id
      if (!exists && !isSelf) {
        setEdges((ed) => [...ed, { id: eid(), from: connectFrom, to: node.id }])
      }
      setConnectFrom(null)
      return
    }
    setSelected(node.id)
    const rect = canvasRef.current!.getBoundingClientRect()
    dragRef.current = { id: node.id, dx: e.clientX - rect.left - node.x, dy: e.clientY - rect.top - node.y }
  }

  const onCanvasMouseMove = (e: React.MouseEvent) => {
    if (!dragRef.current) return
    const rect = canvasRef.current!.getBoundingClientRect()
    const { id, dx, dy } = dragRef.current
    const x = Math.max(0, Math.min(rect.width - 130, e.clientX - rect.left - dx))
    const y = Math.max(0, Math.min(rect.height - 70, e.clientY - rect.top - dy))
    setNodes((n) => n.map((x2) => (x2.id === id ? { ...x2, x, y } : x2)))
  }

  const selNode = nodes.find((n) => n.id === selected)
  const center = (n: PgNode) => ({ x: n.x + 64, y: n.y + 30 })

  const reset = () => {
    setNodes(STARTER.nodes)
    setEdges(STARTER.edges)
    setSelected(null)
    setConnectFrom(null)
    setRps(500)
  }

  const errRate = rps > 0 ? result.totalErrors / rps : 0

  return (
    <div>
      <div className="topbar">
        <span style={{ fontWeight: 800, fontSize: 15 }}>🎛️ Architecture Playground</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 18 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Traffic</span>
          <input
            type="range" min={100} max={20000} step={100} value={rps}
            onChange={(e) => setRps(Number(e.target.value))}
            style={{ width: 180 }}
          />
          <span style={{ fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--accent-strong)', minWidth: 90 }}>
            {rps.toLocaleString()} req/s
          </span>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 10, alignItems: 'center' }}>
          <span className={`chip ${errRate < 0.001 ? 'green' : errRate < 0.1 ? 'amber' : 'red'}`}>
            {errRate < 0.001 ? '✓ healthy' : `✗ ${Math.round(errRate * 100)}% errors`}
          </span>
          <span className="chip">⏱ {result.latency} ms path</span>
          <button className="btn btn-ghost btn-sm" onClick={reset}>↺ Reset</button>
        </div>
      </div>

      <div className="pg-layout">
        {/* palette */}
        <div className="pg-palette">
          <div className="nav-label" style={{ marginBottom: 10 }}>Components</div>
          {(Object.keys(NODE_SPECS) as NodeType[]).filter((t) => t !== 'client').map((t) => {
            const s = NODE_SPECS[t]
            return (
              <button key={t} className="pg-item" onClick={() => addNode(t)} title={s.desc}>
                <span style={{ fontSize: 16 }}>{s.icon}</span>
                <span>{s.label}</span>
                <span style={{ marginLeft: 'auto', color: 'var(--text-faint)', fontSize: 14 }}>+</span>
              </button>
            )
          })}
          <div className="nav-label" style={{ margin: '18px 0 8px' }}>How to use</div>
          <div style={{ fontSize: 11.5, color: 'var(--text-dim)', lineHeight: 1.6 }}>
            <b>Add</b> components, <b>drag</b> to arrange.<br />
            Select a node → <b>connect</b> to wire traffic flow.<br />
            <b>💥 Fail</b> nodes to test resilience.<br />
            Scale instances with <b>+/−</b>.<br />
            Push the traffic slider until things break.
          </div>
        </div>

        {/* canvas */}
        <div
          className="pg-canvas-wrap"
          ref={canvasRef}
          onMouseMove={onCanvasMouseMove}
          onMouseUp={() => (dragRef.current = null)}
          onMouseLeave={() => (dragRef.current = null)}
          onMouseDown={() => { setSelected(null); setConnectFrom(null) }}
        >
          <div className="pg-canvas-grid" />
          {/* edges */}
          <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
            {edges.map((e) => {
              const a = nodes.find((n) => n.id === e.from)
              const b = nodes.find((n) => n.id === e.to)
              if (!a || !b) return null
              const p1 = center(a), p2 = center(b)
              const flow = result.edgeFlow[e.id] ?? 0
              const active = flow > 0.5
              // moving dots along edge
              const dots = active ? Math.min(4, Math.ceil(flow / 1500)) : 0
              return (
                <g key={e.id}>
                  <line
                    x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                    stroke={active ? '#4a5578' : '#2a3145'} strokeWidth={2}
                  />
                  {Array.from({ length: dots }, (_, i) => {
                    const t = ((dotTick * 2 + i * (100 / dots)) % 100) / 100
                    return (
                      <circle
                        key={i}
                        cx={p1.x + (p2.x - p1.x) * t}
                        cy={p1.y + (p2.y - p1.y) * t}
                        r={3.5} fill="#22d3ee" opacity={0.85}
                      />
                    )
                  })}
                  {active && (
                    <text
                      x={(p1.x + p2.x) / 2} y={(p1.y + p2.y) / 2 - 7}
                      textAnchor="middle" fill="#7a86a3" fontSize={9.5}
                      style={{ fontFamily: 'var(--mono)' }}
                    >
                      {Math.round(flow).toLocaleString()}/s
                    </text>
                  )}
                </g>
              )
            })}
            {/* connect-mode preview line */}
          </svg>
          {/* nodes */}
          {nodes.map((n) => {
            const spec = NODE_SPECS[n.type]
            const m = result.nodeMetrics[n.id]
            const util = m?.utilization ?? 0
            const overloaded = util > 1
            const isSpof = result.spof.includes(n.id)
            return (
              <div
                key={n.id}
                className={`pg-node${selected === n.id ? ' selected' : ''}${n.failed ? ' failed' : ''}${overloaded && !n.failed ? ' overloaded' : ''}`}
                style={{ left: n.x, top: n.y, borderColor: connectFrom === n.id ? 'var(--cyan)' : undefined }}
                onMouseDown={(e) => onNodeMouseDown(e, n)}
              >
                <div className="t">
                  <span>{n.failed ? '💀' : spec.icon}</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{spec.label}</span>
                  {isSpof && !n.failed && <span title="Single point of failure: if this dies, >50% of traffic fails" style={{ marginLeft: 'auto', fontSize: 10 }}>⚠️</span>}
                </div>
                <div className="sub">
                  {n.type !== 'client'
                    ? `×${n.instances} · ${Math.round(m?.incoming ?? 0).toLocaleString()}/s`
                    : `${rps.toLocaleString()}/s out`}
                </div>
                {n.type !== 'client' && spec.capacity !== Infinity && (
                  <div className="util-track">
                    <div
                      className="util-fill"
                      style={{
                        width: `${Math.min(100, util * 100)}%`,
                        background: n.failed ? 'var(--red)' : util > 1 ? 'var(--red)' : util > 0.7 ? 'var(--amber)' : 'var(--green)',
                      }}
                    />
                  </div>
                )}
              </div>
            )
          })}
          {connectFrom && (
            <div style={{
              position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)',
              background: 'var(--bg-panel)', border: '1px solid var(--cyan)', borderRadius: 100,
              padding: '6px 16px', fontSize: 12.5, color: 'var(--cyan)', zIndex: 20,
            }}>
              🔗 Click a target node to connect — or click the canvas to cancel
            </div>
          )}
        </div>

        {/* inspector */}
        <div className="pg-inspector">
          {selNode ? (
            <NodeInspector
              node={selNode}
              onChange={(patch) => setNodes((ns) => ns.map((x) => (x.id === selNode.id ? { ...x, ...patch } : x)))}
              onDelete={() => deleteNode(selNode.id)}
              onConnect={() => setConnectFrom(selNode.id)}
              metrics={result.nodeMetrics[selNode.id]}
            />
          ) : (
            <>
              <div className="nav-label" style={{ marginBottom: 10 }}>System metrics</div>
              <div style={{ display: 'grid', gap: 8, marginBottom: 20 }}>
                <MetricRow k="Throughput" v={`${Math.round(result.successRps).toLocaleString()} / ${rps.toLocaleString()} rps`} good={errRate < 0.001} />
                <MetricRow k="Error rate" v={`${(errRate * 100).toFixed(1)}%`} good={errRate < 0.001} />
                <MetricRow k="Critical-path latency" v={`${result.latency} ms`} good={result.latency < 100} />
                <MetricRow k="Single points of failure" v={result.spof.length === 0 ? 'none ✓' : `${result.spof.length} ⚠️`} good={result.spof.length === 0} />
              </div>
              <div className="nav-label" style={{ marginBottom: 10 }}>Challenges</div>
              {CHALLENGES.map((c) => {
                const pass = c.check(nodes, edges, result, rps)
                return (
                  <div key={c.id} className={`pg-challenge${pass ? ' pass' : ''}`}>
                    <div style={{ fontWeight: 700, fontSize: 12.5, display: 'flex', gap: 8 }}>
                      <span>{pass ? '✅' : '⬜'}</span> {c.title}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 4 }}>{c.desc}</div>
                  </div>
                )
              })}
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function MetricRow({ k, v, good }: { k: string; v: string; good: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'var(--bg-panel)', borderRadius: 8, border: '1px solid var(--border)' }}>
      <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>{k}</span>
      <span style={{ fontSize: 12, fontFamily: 'var(--mono)', color: good ? 'var(--green)' : 'var(--amber)', fontWeight: 600 }}>{v}</span>
    </div>
  )
}

function NodeInspector({
  node, onChange, onDelete, onConnect, metrics,
}: {
  node: PgNode
  onChange: (patch: Partial<PgNode>) => void
  onDelete: () => void
  onConnect: () => void
  metrics?: { incoming: number; utilization: number; errors: number }
}) {
  const spec = NODE_SPECS[node.type]
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <span style={{ fontSize: 24 }}>{spec.icon}</span>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14 }}>{spec.label}</div>
          <div style={{ fontSize: 10.5, color: 'var(--text-faint)', fontFamily: 'var(--mono)' }}>{node.id}</div>
        </div>
      </div>
      <p style={{ fontSize: 12, color: 'var(--text-dim)', lineHeight: 1.55 }}>{spec.desc}</p>

      {node.type !== 'client' && (
        <>
          <div className="nav-label" style={{ margin: '14px 0 8px' }}>Live metrics</div>
          <div style={{ display: 'grid', gap: 6, marginBottom: 14 }}>
            <MetricRow k="Incoming" v={`${Math.round(metrics?.incoming ?? 0).toLocaleString()} rps`} good />
            <MetricRow
              k="Utilization"
              v={spec.capacity === Infinity ? '—' : `${Math.round((metrics?.utilization ?? 0) * 100)}%`}
              good={(metrics?.utilization ?? 0) <= 0.9}
            />
            <MetricRow k="Capacity" v={spec.capacity === Infinity ? '∞' : `${(spec.capacity * node.instances).toLocaleString()} rps`} good />
            {(metrics?.errors ?? 0) > 0.5 && (
              <MetricRow k="Dropping" v={`${Math.round(metrics!.errors).toLocaleString()} rps`} good={false} />
            )}
          </div>

          <div className="nav-label" style={{ marginBottom: 8 }}>Scale</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 14 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => onChange({ instances: Math.max(1, node.instances - 1) })}>−</button>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 14, fontWeight: 700, minWidth: 60, textAlign: 'center' }}>
              ×{node.instances}
            </span>
            <button className="btn btn-ghost btn-sm" onClick={() => onChange({ instances: node.instances + 1 })}>+</button>
            <span style={{ fontSize: 10.5, color: 'var(--text-faint)' }}>instances</span>
          </div>
        </>
      )}

      <div style={{ display: 'grid', gap: 8 }}>
        <button className="btn btn-sm" onClick={onConnect}>🔗 Connect to…</button>
        {node.type !== 'client' && (
          <button className={`btn btn-sm ${node.failed ? 'btn-green' : 'btn-red'}`} onClick={() => onChange({ failed: !node.failed })}>
            {node.failed ? '🩹 Revive' : '💥 Fail this node'}
          </button>
        )}
        {node.type !== 'client' && (
          <button className="btn btn-ghost btn-sm" onClick={onDelete}>🗑 Delete</button>
        )}
      </div>
    </>
  )
}
