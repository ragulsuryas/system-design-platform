import { useRef, useState } from 'react'
import { C, Slider, Stat, useTicker } from './ui'

export default function IndexRace() {
  const [rows, setRows] = useState(1_000_000)
  const [racing, setRacing] = useState(false)
  const [scanProgress, setScanProgress] = useState(0) // rows checked
  const [indexSteps, setIndexSteps] = useState(0)
  const [done, setDone] = useState(false)
  const target = useRef(0)

  const treeDepth = Math.max(1, Math.ceil(Math.log(rows) / Math.log(200))) // fanout ~200
  const scanRowsPerSec = rows / 4 // full scan takes ~4s animated

  useTicker(racing, (dt) => {
    setScanProgress((p) => {
      const np = Math.min(rows, p + scanRowsPerSec * dt)
      return np
    })
    setIndexSteps((s) => {
      if (s >= treeDepth + 1) return s
      return Math.min(treeDepth + 1, s + dt * 6) // index finishes in well under a second
    })
    setScanProgress((p) => {
      if (p >= rows) {
        setRacing(false)
        setDone(true)
      }
      return p
    })
  })

  const start = () => {
    target.current = Math.floor(Math.random() * rows)
    setScanProgress(0)
    setIndexSteps(0)
    setDone(false)
    setRacing(true)
  }

  const scanPct = scanProgress / rows
  const indexDone = indexSteps >= treeDepth + 1
  const scanFoundAt = 0.63 // pretend row found 63% through (average case ~50%, we fix for drama)
  const scanFound = scanPct >= scanFoundAt

  return (
    <div>
      <div className="sim-controls">
        <Slider
          label="Table size" value={Math.log10(rows)} min={4} max={9} step={1}
          onChange={(v) => { setRows(Math.pow(10, v)); setDone(false); setScanProgress(0); setIndexSteps(0) }}
          format={() => rows.toLocaleString() + ' rows'}
        />
        <button className="btn btn-sm" onClick={start}>🏁 Race: find one user by email</button>
      </div>

      {/* full scan lane */}
      <div style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: C.red }}>🐌 Full table scan — WHERE email = '…' (no index)</span>
          <span style={{ fontSize: 11.5, fontFamily: 'var(--mono)', color: C.faint }}>
            {Math.floor(scanProgress).toLocaleString()} rows checked
          </span>
        </div>
        <div style={{ height: 22, background: '#171b26', borderRadius: 8, overflow: 'hidden', border: '1px solid #262c3d', position: 'relative' }}>
          <div style={{ width: `${scanPct * 100}%`, height: '100%', background: scanFound ? 'rgba(74,222,128,0.3)' : 'rgba(248,113,113,0.35)', transition: 'width 0.05s linear' }} />
          <div style={{ position: 'absolute', left: `${scanFoundAt * 100}%`, top: 0, bottom: 0, width: 2, background: C.green }} />
          {scanFound && <span style={{ position: 'absolute', left: `${scanFoundAt * 100}%`, top: 2, marginLeft: 6, fontSize: 10, color: C.green }}>found! (but scan continues without LIMIT)</span>}
        </div>
      </div>

      {/* index lane */}
      <div style={{ marginBottom: 6 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: C.green }}>⚡ B-tree index lookup</span>
          <span style={{ fontSize: 11.5, fontFamily: 'var(--mono)', color: C.faint }}>
            {Math.min(Math.floor(indexSteps), treeDepth + 1)} of {treeDepth + 1} page reads
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {Array.from({ length: treeDepth + 1 }, (_, i) => {
            const active = indexSteps > i
            const labels = ['root', ...Array.from({ length: treeDepth - 1 }, (_, j) => `branch ${j + 1}`), 'leaf → row']
            return (
              <div key={i} style={{
                flex: 1, padding: '9px 6px', textAlign: 'center', borderRadius: 8,
                fontSize: 11, fontFamily: 'var(--mono)',
                background: active ? 'rgba(74,222,128,0.15)' : '#171b26',
                border: `1.5px solid ${active ? C.green : '#262c3d'}`,
                color: active ? C.green : C.faint,
                transition: 'all 0.2s',
              }}>
                {labels[i] ?? `level ${i}`}
              </div>
            )
          })}
        </div>
      </div>

      <div className="sim-stats">
        <Stat k="Scan cost" v={`${rows.toLocaleString()} rows`} color={C.red} />
        <Stat k="Index cost" v={`~${treeDepth + 1} page reads`} color={C.green} />
        <Stat k="Speedup" v={`~${Math.round(rows / ((treeDepth + 1) * 100)).toLocaleString()}×`} color={C.accent} />
        {indexDone && !done && racing && <Stat k="Index finished" v="✓ scan still running…" color={C.green} />}
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        A B-tree with ~200 children per node reaches <b>{rows.toLocaleString()}</b> rows in just{' '}
        <b>{treeDepth + 1}</b> page reads (log₂₀₀ n) — and the top levels are almost always cached in
        RAM. Crank the table to 10⁹ rows: the scan gets 1000× worse, the index needs maybe one more read.
        That’s O(n) vs O(log n) made visceral.
      </p>
    </div>
  )
}
