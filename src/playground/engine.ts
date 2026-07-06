// Traffic-flow simulation over a user-built architecture graph.

export type NodeType =
  | 'client'
  | 'cdn'
  | 'lb'
  | 'service'
  | 'cache'
  | 'db'
  | 'replica'
  | 'queue'
  | 'worker'

export interface PgNode {
  id: string
  type: NodeType
  x: number
  y: number
  instances: number
  failed: boolean
}

export interface PgEdge {
  id: string
  from: string
  to: string
}

export interface NodeSpec {
  label: string
  icon: string
  color: string
  capacity: number // RPS per instance
  latency: number // ms per hop
  absorb?: number // fraction of traffic absorbed (cache hit / cdn hit)
  desc: string
}

export const NODE_SPECS: Record<NodeType, NodeSpec> = {
  client: { label: 'Clients', icon: '👥', color: '#9aa3b8', capacity: Infinity, latency: 0, desc: 'Traffic source. Configure RPS in the toolbar.' },
  cdn: { label: 'CDN', icon: '🌍', color: '#f472b6', capacity: 50000, latency: 10, absorb: 0.6, desc: 'Serves 60% of traffic from edge cache; forwards the rest.' },
  lb: { label: 'Load Balancer', icon: '⚖️', color: '#7c8cff', capacity: 20000, latency: 2, desc: 'Splits traffic evenly across healthy downstream nodes.' },
  service: { label: 'App Server', icon: '🖥️', color: '#22d3ee', capacity: 1000, latency: 20, desc: 'Stateless compute. 1,000 RPS per instance. Forwards to all downstream.' },
  cache: { label: 'Cache', icon: '⚡', color: '#fbbf24', capacity: 8000, latency: 2, absorb: 0.8, desc: 'Absorbs 80% (hit ratio); misses forward downstream.' },
  db: { label: 'Database', icon: '🗄️', color: '#4ade80', capacity: 800, latency: 15, desc: 'Primary database. 800 RPS per instance. The classic bottleneck.' },
  replica: { label: 'Read Replica', icon: '📄', color: '#4ade80', capacity: 800, latency: 15, desc: 'Scales reads. Receives its share of traffic from upstream.' },
  queue: { label: 'Queue', icon: '📬', color: '#fb923c', capacity: 30000, latency: 5, absorb: 1, desc: 'Absorbs writes instantly; workers process async (off the critical path).' },
  worker: { label: 'Worker', icon: '⚙️', color: '#a78bfa', capacity: 500, latency: 0, desc: 'Consumes queue jobs async — does not add user-facing latency.' },
}

export interface NodeMetrics {
  incoming: number
  utilization: number // 0..∞ (>1 = overloaded)
  errors: number // rps dropped here
}

export interface SimResult {
  nodeMetrics: Record<string, NodeMetrics>
  totalErrors: number
  successRps: number
  latency: number // critical path ms
  edgeFlow: Record<string, number> // rps per edge
  spof: string[] // node ids whose single failure drops >50% traffic
}

export function simulate(nodes: PgNode[], edges: PgEdge[], rps: number): SimResult {
  const metrics: Record<string, NodeMetrics> = {}
  const edgeFlow: Record<string, number> = {}
  nodes.forEach((n) => (metrics[n.id] = { incoming: 0, utilization: 0, errors: 0 }))

  const byId = new Map(nodes.map((n) => [n.id, n]))
  const out = (id: string) => edges.filter((e) => e.from === id)

  let totalErrors = 0
  let maxLatency = 0

  // BFS-style flow propagation with cycle guard
  const propagate = (nodeId: string, inRps: number, pathLatency: number, depth: number) => {
    if (inRps <= 0.01 || depth > 12) return
    const node = byId.get(nodeId)
    if (!node) return
    const spec = NODE_SPECS[node.type]
    const m = metrics[nodeId]

    if (node.failed || node.instances === 0) {
      m.errors += inRps
      totalErrors += inRps
      return
    }

    m.incoming += inRps
    const cap = spec.capacity * node.instances
    const util = cap === Infinity ? 0 : m.incoming / cap
    m.utilization = util

    // overloaded: excess is dropped
    let passRps = inRps
    if (util > 1) {
      const acceptRatio = Math.min(1, cap / m.incoming)
      const dropped = inRps * (1 - acceptRatio)
      m.errors += dropped
      totalErrors += dropped
      passRps = inRps * acceptRatio
    }

    // latency grows near saturation
    const congestion = util > 0.7 ? 1 + Math.min(4, (util - 0.7) * 5) : 1
    const hopLatency = node.type === 'worker' ? 0 : spec.latency * congestion
    const newLatency = pathLatency + hopLatency
    maxLatency = Math.max(maxLatency, newLatency)

    // absorb (cache hits, cdn hits, queue full-absorb)
    let forwardRps = passRps
    if (spec.absorb) forwardRps = passRps * (1 - spec.absorb)

    const children = out(nodeId).filter((e) => byId.has(e.to))
    if (!children.length) return

    if (node.type === 'lb' || node.type === 'client' || node.type === 'cdn') {
      // split across healthy children
      const healthy = children.filter((e) => {
        const c = byId.get(e.to)!
        return !c.failed && c.instances > 0
      })
      const targets = healthy.length ? healthy : children
      const share = forwardRps / targets.length
      targets.forEach((e) => {
        edgeFlow[e.id] = (edgeFlow[e.id] ?? 0) + share
        propagate(e.to, share, newLatency, depth + 1)
      })
    } else if (node.type === 'queue') {
      // workers consume asynchronously — traffic flows but latency doesn't count
      children.forEach((e) => {
        const share = passRps / children.length
        edgeFlow[e.id] = (edgeFlow[e.id] ?? 0) + share
        propagate(e.to, share, 0, depth + 1)
      })
    } else {
      // service/cache/etc: forward full stream to each downstream (fan-out to deps)
      children.forEach((e) => {
        edgeFlow[e.id] = (edgeFlow[e.id] ?? 0) + forwardRps
        propagate(e.to, forwardRps, newLatency, depth + 1)
      })
    }
  }

  const clients = nodes.filter((n) => n.type === 'client')
  clients.forEach((c) => propagate(c.id, rps / clients.length, 0, 0))

  // SPOF analysis: single node failure dropping >50% of success
  const baseSuccess = Math.max(0, rps - totalErrors)
  const spof: string[] = []
  for (const n of nodes) {
    if (n.type === 'client' || n.failed) continue
    const testNodes = nodes.map((x) => (x.id === n.id ? { ...x, failed: true } : x))
    const r = simulateOnce(testNodes, edges, rps)
    if (baseSuccess > 0 && r.successRps < baseSuccess * 0.5) spof.push(n.id)
  }

  return { nodeMetrics: metrics, totalErrors, successRps: baseSuccess, latency: Math.round(maxLatency), edgeFlow, spof }
}

// lightweight version without SPOF recursion
function simulateOnce(nodes: PgNode[], edges: PgEdge[], rps: number): { successRps: number } {
  const metrics: Record<string, { incoming: number }> = {}
  nodes.forEach((n) => (metrics[n.id] = { incoming: 0 }))
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const out = (id: string) => edges.filter((e) => e.from === id)
  let totalErrors = 0

  const propagate = (nodeId: string, inRps: number, depth: number) => {
    if (inRps <= 0.01 || depth > 12) return
    const node = byId.get(nodeId)
    if (!node) return
    const spec = NODE_SPECS[node.type]
    const m = metrics[nodeId]
    if (node.failed || node.instances === 0) {
      totalErrors += inRps
      return
    }
    m.incoming += inRps
    const cap = spec.capacity * node.instances
    let passRps = inRps
    if (cap !== Infinity && m.incoming > cap) {
      const acceptRatio = Math.min(1, cap / m.incoming)
      totalErrors += inRps * (1 - acceptRatio)
      passRps = inRps * acceptRatio
    }
    let forwardRps = passRps
    if (spec.absorb) forwardRps = passRps * (1 - spec.absorb)
    const children = out(nodeId).filter((e) => byId.has(e.to))
    if (!children.length) return
    if (node.type === 'lb' || node.type === 'client' || node.type === 'cdn') {
      const healthy = children.filter((e) => {
        const c = byId.get(e.to)!
        return !c.failed && c.instances > 0
      })
      const targets = healthy.length ? healthy : children
      targets.forEach((e) => propagate(e.to, forwardRps / targets.length, depth + 1))
    } else if (node.type === 'queue') {
      children.forEach((e) => propagate(e.to, passRps / children.length, depth + 1))
    } else {
      children.forEach((e) => propagate(e.to, forwardRps, depth + 1))
    }
  }

  const clients = nodes.filter((n) => n.type === 'client')
  clients.forEach((c) => propagate(c.id, rps / clients.length, 0))
  return { successRps: Math.max(0, rps - totalErrors) }
}

export interface Challenge {
  id: string
  title: string
  desc: string
  check: (nodes: PgNode[], edges: PgEdge[], result: SimResult, rps: number) => boolean
}

export const CHALLENGES: Challenge[] = [
  {
    id: 'basic',
    title: '1. Hello, traffic',
    desc: 'Serve 500 RPS with zero errors (client → something → database).',
    check: (_n, _e, r, rps) => rps >= 500 && r.totalErrors < 1,
  },
  {
    id: 'scale',
    title: '2. Scale out',
    desc: 'Serve 3,000 RPS with zero errors. One app server won’t cut it — add a load balancer and scale instances.',
    check: (_n, _e, r, rps) => rps >= 3000 && r.totalErrors < 1,
  },
  {
    id: 'cache',
    title: '3. Shield the database',
    desc: 'Serve 5,000 RPS with zero errors using at most 2 database instances total. Hint: a cache absorbs 80% of reads.',
    check: (n, _e, r, rps) => {
      const dbInstances = n.filter((x) => x.type === 'db' || x.type === 'replica').reduce((s, x) => s + x.instances, 0)
      return rps >= 5000 && r.totalErrors < 1 && dbInstances <= 2
    },
  },
  {
    id: 'ha',
    title: '4. Kill-proof it',
    desc: 'Serve 2,000 RPS with zero errors AND no single point of failure among app servers (the SPOF detector must show none for services).',
    check: (n, _e, r, rps) => {
      const serviceSpofs = r.spof.filter((id) => n.find((x) => x.id === id)?.type === 'service')
      return rps >= 2000 && r.totalErrors < 1 && serviceSpofs.length === 0 && n.some((x) => x.type === 'service')
    },
  },
  {
    id: 'fast',
    title: '5. The speed run',
    desc: 'Serve 8,000 RPS, zero errors, with critical-path latency under 60ms. CDN + cache layering is your friend.',
    check: (_n, _e, r, rps) => rps >= 8000 && r.totalErrors < 1 && r.latency < 60,
  },
]
