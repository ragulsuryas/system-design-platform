import { useState } from 'react'
import { C, Stat } from './ui'

interface KNode {
  id: number
  capacity: number
  alive: boolean
}

interface Pod {
  id: number
  node: number | null // null = pending
}

export default function K8sScheduler() {
  const [nodesArr, setNodesArr] = useState<KNode[]>([
    { id: 1, capacity: 4, alive: true },
    { id: 2, capacity: 4, alive: true },
    { id: 3, capacity: 4, alive: true },
  ])
  const [desired, setDesired] = useState(5)
  const [pods, setPods] = useState<Pod[]>(() => schedule(5, [
    { id: 1, capacity: 4, alive: true },
    { id: 2, capacity: 4, alive: true },
    { id: 3, capacity: 4, alive: true },
  ], []))
  const [log, setLog] = useState('Deployment created: replicas=5. The scheduler spread pods across nodes.')

  function schedule(want: number, nodes: KNode[], existing: Pod[]): Pod[] {
    // keep existing pods on alive nodes
    let result = existing.filter((p) => {
      const n = nodes.find((x) => x.id === p.node)
      return n?.alive
    }).slice(0, want)
    let nextId = Math.max(0, ...existing.map((p) => p.id)) + 1
    // place remaining
    while (result.length < want) {
      const counts = new Map<number, number>()
      nodes.forEach((n) => counts.set(n.id, 0))
      result.forEach((p) => p.node !== null && counts.set(p.node, (counts.get(p.node) ?? 0) + 1))
      const candidates = nodes.filter((n) => n.alive && (counts.get(n.id) ?? 0) < n.capacity)
      if (!candidates.length) {
        result.push({ id: nextId++, node: null }) // Pending
        continue
      }
      const best = candidates.reduce((a, b) =>
        (counts.get(b.id)! / b.capacity) < (counts.get(a.id)! / a.capacity) ? b : a)
      result.push({ id: nextId++, node: best.id })
    }
    return result
  }

  const setReplicas = (n: number) => {
    const want = Math.max(0, Math.min(14, n))
    setDesired(want)
    setPods((prev) => {
      const next = schedule(want, nodesArr, prev)
      const pending = next.filter((p) => p.node === null).length
      setLog(
        want > prev.length
          ? `Scaled up to ${want} replicas. Scheduler placed new pods on the least-loaded nodes.${pending ? ` ${pending} pod(s) PENDING — not enough cluster capacity!` : ''}`
          : `Scaled down to ${want} replicas. Excess pods terminated.`,
      )
      return next
    })
  }

  const toggleNode = (id: number) => {
    setNodesArr((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, alive: !n.alive } : n))
      const node = prev.find((n) => n.id === id)!
      setPods((prevPods) => {
        if (node.alive) {
          const displaced = prevPods.filter((p) => p.node === id).length
          const rescheduled = schedule(desired, next, prevPods.filter((p) => p.node !== id))
          const pending = rescheduled.filter((p) => p.node === null).length
          setLog(
            `💥 Node ${id} failed! ${displaced} pod(s) lost. The controller notices actual(${desired - displaced}) ≠ desired(${desired}) and reschedules onto healthy nodes.${pending ? ` ${pending} stuck PENDING — add capacity.` : ' Self-healing complete.'}`,
          )
          return rescheduled
        } else {
          const rescheduled = schedule(desired, next, prevPods)
          setLog(`🔄 Node ${id} rejoined the cluster. Pending pods (if any) get scheduled onto it.`)
          return rescheduled
        }
      })
      return next
    })
  }

  const running = pods.filter((p) => p.node !== null).length
  const pending = pods.length - running

  return (
    <div>
      <div className="sim-controls">
        <div className="sim-control">
          <label>Desired replicas <span className="value">{desired}</span></label>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn btn-ghost btn-sm" onClick={() => setReplicas(desired - 1)}>−</button>
            <button className="btn btn-ghost btn-sm" onClick={() => setReplicas(desired + 1)}>+</button>
            <button className="btn btn-sm" onClick={() => setReplicas(12)}>Scale to 12</button>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        {nodesArr.map((n) => {
          const nodePods = pods.filter((p) => p.node === n.id)
          return (
            <div key={n.id} style={{
              background: n.alive ? '#171b26' : 'rgba(248,113,113,0.06)',
              border: `1.5px solid ${n.alive ? '#333b52' : C.red}`,
              borderRadius: 13, padding: 13, minHeight: 150,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>
                  {n.alive ? '🖥️' : '💀'} node-{n.id}
                </span>
                <button className="btn btn-ghost btn-sm" style={{ fontSize: 10.5, padding: '3px 8px' }} onClick={() => toggleNode(n.id)}>
                  {n.alive ? 'kill' : 'revive'}
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {Array.from({ length: n.capacity }, (_, slot) => {
                  const pod = nodePods[slot]
                  return (
                    <div key={slot} style={{
                      height: 38, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 10.5, fontFamily: 'var(--mono)',
                      background: pod ? 'rgba(124,140,255,0.15)' : '#12151d',
                      border: `1.5px ${pod ? 'solid rgba(124,140,255,0.5)' : 'dashed #262c3d'}`,
                      color: pod ? C.accent : C.faint,
                      transition: 'all 0.3s',
                    }}>
                      {pod ? `📦 pod-${pod.id}` : '·'}
                    </div>
                  )
                })}
              </div>
              <div style={{ marginTop: 8, fontSize: 10, color: C.faint, fontFamily: 'var(--mono)' }}>
                {nodePods.length}/{n.capacity} pods
              </div>
            </div>
          )
        })}
      </div>

      {pending > 0 && (
        <div style={{ marginTop: 12, padding: '10px 14px', borderRadius: 10, background: 'rgba(251,191,36,0.1)', border: `1px solid ${C.amber}`, fontSize: 13 }}>
          ⏳ {pending} pod(s) <b>Pending</b> — no node has free capacity. In a real cluster the
          autoscaler would now provision a new node.
        </div>
      )}

      <div className="cs-detail">{log}</div>

      <div className="sim-stats">
        <Stat k="Desired" v={desired} />
        <Stat k="Running" v={running} color={running === desired ? C.green : C.amber} />
        <Stat k="Pending" v={pending} color={pending ? C.amber : undefined} />
        <Stat k="Reconciled" v={running === desired ? '✓ yes' : '✗ converging…'} color={running === desired ? C.green : C.amber} />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        This is Kubernetes' core idea: you declare <b>desired state</b> (“5 replicas”), controllers
        constantly reconcile <b>actual state</b> toward it. Kill a node — pods reschedule automatically.
        Scale to 12 — watch pods go Pending when capacity runs out. Nobody imperatively places anything.
      </p>
    </div>
  )
}
