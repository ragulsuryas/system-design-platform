import { useMemo, useRef, useState } from 'react'
import { C, Seg, Slider, Stat, useTicker } from './ui'

type Policy = 'lru' | 'fifo' | 'lfu'

// zipf-ish popularity: key k has weight 1/(k+1)^s
function pickKey(nKeys: number, skew: number): number {
  const s = skew
  // rejection-free: precompute cdf lazily is overkill; sample via power transform
  const u = Math.random()
  const k = Math.floor(nKeys * Math.pow(u, s * 2 + 1))
  return Math.min(nKeys - 1, k)
}

interface Entry {
  key: number
  freq: number
  addedAt: number
  usedAt: number
}

export default function CacheSim() {
  const [policy, setPolicy] = useState<Policy>('lru')
  const [capacity, setCapacity] = useState(8)
  const [skew, setSkew] = useState(1)
  const [running, setRunning] = useState(true)
  const [cache, setCache] = useState<Entry[]>([])
  const [stats, setStats] = useState({ hits: 0, misses: 0 })
  const [history, setHistory] = useState<number[]>([]) // rolling hit ratio samples
  const [lastAccess, setLastAccess] = useState<{ key: number; hit: boolean } | null>(null)
  const clock = useRef(0)
  const recent = useRef<boolean[]>([])

  const NKEYS = 40

  useTicker(running, (dt) => {
    // ~8 accesses per second
    if (Math.random() > dt * 8) return
    clock.current++
    const key = pickKey(NKEYS, skew)
    setCache((prev) => {
      let next = prev.map((e) => ({ ...e }))
      const found = next.find((e) => e.key === key)
      const hit = !!found
      if (found) {
        found.freq++
        found.usedAt = clock.current
      } else {
        if (next.length >= capacity) {
          let evictIdx = 0
          if (policy === 'lru') {
            evictIdx = next.reduce((mi, e, i) => (e.usedAt < next[mi].usedAt ? i : mi), 0)
          } else if (policy === 'fifo') {
            evictIdx = next.reduce((mi, e, i) => (e.addedAt < next[mi].addedAt ? i : mi), 0)
          } else {
            evictIdx = next.reduce((mi, e, i) => (e.freq < next[mi].freq ? i : mi), 0)
          }
          next.splice(evictIdx, 1)
        }
        next.push({ key, freq: 1, addedAt: clock.current, usedAt: clock.current })
      }
      setStats((s) => ({ hits: s.hits + (hit ? 1 : 0), misses: s.misses + (hit ? 0 : 1) }))
      setLastAccess({ key, hit })
      recent.current.push(hit)
      if (recent.current.length > 40) recent.current.shift()
      const ratio = recent.current.filter(Boolean).length / recent.current.length
      setHistory((h) => [...h.slice(-59), ratio])
      return next
    })
  })

  const reset = () => {
    setCache([])
    setStats({ hits: 0, misses: 0 })
    setHistory([])
    recent.current = []
    setLastAccess(null)
  }

  const total = stats.hits + stats.misses
  const hitRatio = total ? stats.hits / total : 0
  const sorted = useMemo(() => [...cache].sort((a, b) => a.key - b.key), [cache])

  return (
    <div>
      <div className="sim-controls">
        <Seg
          options={[
            { id: 'lru', label: 'LRU' },
            { id: 'lfu', label: 'LFU' },
            { id: 'fifo', label: 'FIFO' },
          ]}
          value={policy}
          onChange={(p) => { setPolicy(p); reset() }}
        />
        <Slider label="Cache size" value={capacity} min={2} max={20} onChange={(v) => { setCapacity(v); reset() }} format={(v) => `${v} / ${NKEYS} keys`} />
        <Slider label="Popularity skew" value={skew} min={0} max={2} step={0.25} onChange={setSkew}
          format={(v) => (v === 0 ? 'uniform' : v < 1 ? 'mild' : v < 2 ? 'zipf-like' : 'extreme')} />
        <button className="btn btn-ghost btn-sm" onClick={() => setRunning(!running)}>{running ? '⏸' : '▶'}</button>
      </div>

      {/* key universe */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 14 }}>
        {Array.from({ length: NKEYS }, (_, k) => {
          const inCache = cache.some((e) => e.key === k)
          const isLast = lastAccess?.key === k
          return (
            <div
              key={k}
              style={{
                width: 30, height: 26, borderRadius: 6,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontFamily: 'var(--mono)',
                background: inCache ? 'rgba(74,222,128,0.15)' : '#171b26',
                border: `1.5px solid ${isLast ? (lastAccess!.hit ? C.green : C.red) : inCache ? 'rgba(74,222,128,0.5)' : '#262c3d'}`,
                color: inCache ? C.green : C.faint,
                transition: 'all 0.15s',
              }}
            >
              k{k}
            </div>
          )
        })}
      </div>
      <p style={{ fontSize: 12, color: C.faint, margin: '0 0 14px' }}>
        Green = currently cached. Keys toward k0 are more popular (Zipf distribution — like real traffic,
        a few keys get most requests). Red flash = miss, green flash = hit.
      </p>

      {/* hit ratio chart */}
      <svg className="sim-svg" viewBox="0 0 700 90" style={{ background: '#12151d', borderRadius: 10 }}>
        <text x={10} y={18} fill={C.faint} fontSize={10.5}>rolling hit ratio</text>
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={0} x2={700} y1={85 - g * 75} y2={85 - g * 75} stroke="#1d2230" strokeWidth={1} />
        ))}
        {history.length > 1 && (
          <polyline
            points={history.map((v, i) => `${(i / 59) * 700},${85 - v * 75}`).join(' ')}
            fill="none" stroke={C.green} strokeWidth={2}
          />
        )}
      </svg>

      <div className="sim-stats">
        <Stat k="Hit ratio" v={`${(hitRatio * 100).toFixed(1)}%`} color={hitRatio > 0.7 ? C.green : hitRatio > 0.4 ? C.amber : C.red} />
        <Stat k="Hits" v={stats.hits} color={C.green} />
        <Stat k="Misses → DB" v={stats.misses} color={C.red} />
        <Stat
          k="Effective latency"
          v={`${(1 * hitRatio + 10 * (1 - hitRatio)).toFixed(1)} ms`}
        />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        Effective latency assumes 1ms cache hits and 10ms DB reads. Try this: set skew to{' '}
        <b>uniform</b> and watch the hit ratio collapse — caching only works when access patterns are
        skewed. Then compare LRU vs LFU at small cache sizes.
      </p>
    </div>
  )
}
