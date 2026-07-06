import { useState } from 'react'
import { C } from './ui'

interface Op {
  name: string
  ns: number
  color: string
  note: string
}

const OPS: Op[] = [
  { name: 'L1 cache reference', ns: 1, color: C.green, note: 'Data already sitting next to the CPU core.' },
  { name: 'L2 cache reference', ns: 4, color: C.green, note: 'Slightly further from the core, still blazing fast.' },
  { name: 'Mutex lock/unlock', ns: 17, color: C.cyan, note: 'Uncontended lock — contention makes this far worse.' },
  { name: 'Main memory (RAM) reference', ns: 100, color: C.cyan, note: '~100× slower than L1. This is why CPU caches exist.' },
  { name: 'Compress 1KB with Snappy', ns: 2000, color: C.accent, note: 'CPU work is cheap compared to I/O — compress before sending.' },
  { name: 'Send 1KB over 10 Gbps network', ns: 1000, color: C.accent, note: 'Serialization onto the wire. Propagation time comes on top.' },
  { name: 'SSD random read (4KB)', ns: 16000, color: C.violet, note: '~160× slower than RAM. Still ~1000× faster than spinning disk seeks.' },
  { name: 'Read 1MB sequentially from RAM', ns: 3000, color: C.cyan, note: 'Sequential access is the fastest access pattern everywhere.' },
  { name: 'Read 1MB sequentially from SSD', ns: 49000, color: C.violet, note: 'Sequential SSD reads are great — random ones are not.' },
  { name: 'Round trip in same datacenter', ns: 500000, color: C.amber, note: '0.5ms. Every microservice hop pays this at minimum.' },
  { name: 'Read 1MB sequentially from disk', ns: 825000, color: C.orange, note: 'Spinning disks: fine for sequential logs, terrible for random access.' },
  { name: 'Disk seek (HDD)', ns: 2000000, color: C.orange, note: 'A physical arm moves. 2ms per random read caps you at ~500 IOPS.' },
  { name: 'Round trip CA → Netherlands → CA', ns: 150000000, color: C.red, note: '150ms — the speed of light is a hard limit. This is why CDNs and regions exist.' },
]

function fmt(ns: number): string {
  if (ns < 1000) return `${ns} ns`
  if (ns < 1e6) return `${(ns / 1000).toFixed(ns < 10000 ? 1 : 0)} µs`
  if (ns < 1e9) return `${(ns / 1e6).toFixed(ns < 1e7 ? 1 : 0)} ms`
  return `${(ns / 1e9).toFixed(1)} s`
}

// scale where 1ns = 1 second, to build intuition
function humanize(ns: number): string {
  const s = ns // 1 ns -> 1 s
  if (s < 60) return `${s} second${s === 1 ? '' : 's'}`
  if (s < 3600) return `${Math.round(s / 60)} minutes`
  if (s < 86400) return `${Math.round(s / 3600)} hours`
  if (s < 86400 * 365) return `${Math.round(s / 86400)} days`
  return `${(s / (86400 * 365)).toFixed(1)} years`
}

export default function LatencyExplorer() {
  const [selected, setSelected] = useState<number>(3)
  const maxLog = Math.log10(OPS[OPS.length - 1].ns)
  const sel = OPS[selected]

  return (
    <div>
      <p style={{ color: C.dim, fontSize: 13, marginTop: 0 }}>
        Every bar is on a <b>logarithmic scale</b> — each gridline is 10× slower. Click an
        operation to compare it against everything else.
      </p>
      <div>
        {OPS.map((op, i) => {
          const w = Math.max(2, (Math.log10(op.ns) / maxLog) * 100)
          const ratio = op.ns / sel.ns
          return (
            <div
              key={op.name}
              onClick={() => setSelected(i)}
              style={{
                display: 'grid',
                gridTemplateColumns: '230px 1fr 90px',
                gap: 12,
                alignItems: 'center',
                padding: '5px 8px',
                borderRadius: 8,
                cursor: 'pointer',
                background: i === selected ? 'rgba(124,140,255,0.1)' : 'transparent',
              }}
            >
              <div style={{ fontSize: 12.5, color: i === selected ? '#fff' : C.dim, fontWeight: i === selected ? 600 : 400 }}>
                {op.name}
              </div>
              <div style={{ background: '#1d2230', borderRadius: 4, height: 14, position: 'relative' }}>
                <div
                  style={{
                    width: `${w}%`,
                    height: '100%',
                    borderRadius: 4,
                    background: op.color,
                    opacity: i === selected ? 1 : 0.55,
                    transition: 'opacity 0.15s',
                  }}
                />
              </div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 11.5, color: C.faint, textAlign: 'right' }}>
                {i === selected ? fmt(op.ns) : ratio >= 1 ? `${ratio >= 100 ? Math.round(ratio).toLocaleString() : ratio.toFixed(ratio < 10 ? 1 : 0)}×` : `1/${Math.round(1 / ratio).toLocaleString()}×`}
              </div>
            </div>
          )
        })}
      </div>
      <div className="cs-detail" style={{ marginTop: 18 }}>
        <b>{sel.name} — {fmt(sel.ns)}.</b> {sel.note}
        <div style={{ marginTop: 8, fontSize: 12.5 }}>
          🕐 Intuition: if an L1 cache hit took <b>1 second</b>, this operation would take{' '}
          <b>{humanize(sel.ns)}</b>.
        </div>
      </div>
    </div>
  )
}
