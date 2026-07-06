import { useState } from 'react'
import { C, Slider, Stat } from './ui'

function fmtNum(n: number): string {
  if (n >= 1e9) return (n / 1e9).toFixed(1) + 'B'
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M'
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K'
  return Math.round(n).toString()
}
function fmtBytes(b: number): string {
  if (b >= 1e15) return (b / 1e15).toFixed(1) + ' PB'
  if (b >= 1e12) return (b / 1e12).toFixed(1) + ' TB'
  if (b >= 1e9) return (b / 1e9).toFixed(1) + ' GB'
  if (b >= 1e6) return (b / 1e6).toFixed(1) + ' MB'
  return fmtNum(b) + ' B'
}

export default function CapacityCalculator() {
  const [dauM, setDauM] = useState(10) // millions
  const [actionsPerUser, setActionsPerUser] = useState(20)
  const [readRatio, setReadRatio] = useState(90) // % reads
  const [payloadKb, setPayloadKb] = useState(2)
  const [peakMult, setPeakMult] = useState(3)

  const dau = dauM * 1e6
  const totalReqDay = dau * actionsPerUser
  const avgQps = totalReqDay / 86400
  const peakQps = avgQps * peakMult
  const writeQps = peakQps * (1 - readRatio / 100)
  const readQps = peakQps * (readRatio / 100)
  const writesPerDay = totalReqDay * (1 - readRatio / 100)
  const storagePerDay = writesPerDay * payloadKb * 1024
  const storagePerYear = storagePerDay * 365
  const storage5y = storagePerYear * 5
  const bandwidth = peakQps * payloadKb * 1024 * 8 // bits/s
  const serverCapacity = 1000 // req/s per app server
  const servers = Math.ceil(peakQps / serverCapacity)

  return (
    <div>
      <div className="sim-controls" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        <Slider label="Daily active users" value={dauM} min={1} max={500} onChange={setDauM} format={(v) => `${v}M`} />
        <Slider label="Requests / user / day" value={actionsPerUser} min={1} max={200} onChange={setActionsPerUser} />
        <Slider label="Read ratio" value={readRatio} min={50} max={99} onChange={setReadRatio} format={(v) => `${v}% reads`} />
        <Slider label="Avg payload" value={payloadKb} min={1} max={500} onChange={setPayloadKb} format={(v) => `${v} KB`} />
        <Slider label="Peak multiplier" value={peakMult} min={2} max={10} onChange={setPeakMult} format={(v) => `${v}× avg`} />
      </div>

      <div style={{ background: '#12151d', borderRadius: 12, padding: '16px 20px', fontFamily: 'var(--mono)', fontSize: 12.5, lineHeight: 2, color: C.dim, border: '1px solid #262c3d' }}>
        <div><span style={{ color: C.faint }}># The napkin math, step by step:</span></div>
        <div>{fmtNum(dau)} users × {actionsPerUser} req/day = <b style={{ color: C.accent }}>{fmtNum(totalReqDay)}</b> requests/day</div>
        <div>{fmtNum(totalReqDay)} ÷ 86,400s <span style={{ color: C.faint }}>(≈ 10⁵ s/day)</span> = <b style={{ color: C.accent }}>{fmtNum(avgQps)}</b> avg QPS</div>
        <div>× {peakMult} peak factor = <b style={{ color: C.amber }}>{fmtNum(peakQps)} peak QPS</b> ({readRatio}% reads: {fmtNum(readQps)} R / {fmtNum(writeQps)} W)</div>
        <div>{fmtNum(writesPerDay)} writes/day × {payloadKb}KB = <b style={{ color: C.green }}>{fmtBytes(storagePerDay)}/day</b> → {fmtBytes(storagePerYear)}/year</div>
      </div>

      <div className="sim-stats">
        <Stat k="Peak QPS" v={fmtNum(peakQps)} color={C.amber} />
        <Stat k="App servers (@1K QPS)" v={`~${servers}`} color={C.accent} />
        <Stat k="Storage / 5 years" v={fmtBytes(storage5y)} color={C.green} />
        <Stat k="Peak bandwidth" v={bandwidth >= 1e9 ? `${(bandwidth / 1e9).toFixed(1)} Gbps` : `${(bandwidth / 1e6).toFixed(0)} Mbps`} />
        <Stat
          k="Single DB feasible?"
          v={writeQps < 5000 ? '✓ likely' : '✗ shard it'}
          color={writeQps < 5000 ? C.green : C.red}
        />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        Interview trick: memorize <b>1 day ≈ 10⁵ seconds</b>, so “X million per day” ≈ “X × 10 per
        second”. Nobody cares if you say 115 or 120 QPS — they care that you know whether the answer is
        100 or 100,000, because that changes the architecture. Watch the “single DB feasible” verdict
        flip as write QPS crosses a few thousand.
      </p>
    </div>
  )
}
