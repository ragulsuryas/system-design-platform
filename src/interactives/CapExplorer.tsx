import { useState } from 'react'
import { C, Seg } from './ui'

type Choice = 'cp' | 'ap'

export default function CapExplorer() {
  const [partitioned, setPartitioned] = useState(false)
  const [choice, setChoice] = useState<Choice>('cp')
  const [dataA, setDataA] = useState('v1')
  const [dataB, setDataB] = useState('v1')
  const [log, setLog] = useState<string[]>(['Two replicas, both holding value “v1”. Try writing and reading.'])

  const push = (m: string) => setLog((l) => [m, ...l].slice(0, 4))

  const write = (v: string) => {
    if (!partitioned) {
      setDataA(v); setDataB(v)
      push(`✍️ Write "${v}" → replicated to both nodes instantly. Consistent AND available (no partition, no dilemma).`)
    } else if (choice === 'cp') {
      push(`✍️ Write "${v}" → ❌ REJECTED. Node A can't reach Node B to replicate, so a CP system refuses the write rather than risk divergence. You chose Consistency — you gave up Availability.`)
    } else {
      setDataA(v)
      push(`✍️ Write "${v}" → ✅ accepted by Node A alone. But Node B still has "${dataB}". The system stayed available — and is now INCONSISTENT until the partition heals.`)
    }
  }

  const read = (node: 'A' | 'B') => {
    const v = node === 'A' ? dataA : dataB
    if (!partitioned) {
      push(`📖 Read from Node ${node} → "${v}". Both nodes agree.`)
    } else if (choice === 'cp' && node === 'B') {
      push(`📖 Read from Node B → ❌ REFUSED. B can't confirm it has the latest value, so a CP system errors instead of possibly lying. (Some CP systems serve reads from the majority side only.)`)
    } else {
      const stale = v !== dataA && node === 'B'
      push(`📖 Read from Node ${node} → "${v}"${stale ? ' — STALE! Node A has a newer value this node never received.' : '.'}`)
    }
  }

  const heal = () => {
    setPartitioned(false)
    if (dataA !== dataB) {
      push(`🔗 Partition healed. Nodes compare notes: A="${dataA}", B="${dataB}" — conflict! The system must reconcile (last-write-wins, vector clocks, or CRDTs). Converging on "${dataA}".`)
      setDataB(dataA)
    } else {
      push('🔗 Partition healed. Nodes were already in agreement.')
    }
  }

  const nextV = 'v' + (parseInt(dataA.slice(1)) + 1)

  return (
    <div>
      <div className="sim-controls">
        <Seg
          options={[
            { id: 'cp', label: 'CP — choose Consistency' },
            { id: 'ap', label: 'AP — choose Availability' },
          ]}
          value={choice}
          onChange={setChoice}
        />
        {!partitioned ? (
          <button className="btn btn-sm btn-red" onClick={() => { setPartitioned(true); push('✂️ NETWORK PARTITION! Nodes A and B can no longer talk. Now the CAP choice actually matters.') }}>
            ✂️ Cut the network
          </button>
        ) : (
          <button className="btn btn-sm btn-green" onClick={heal}>🔗 Heal partition</button>
        )}
      </div>

      <svg className="sim-svg" viewBox="0 0 700 170">
        {/* nodes */}
        {(['A', 'B'] as const).map((n, i) => {
          const x = i === 0 ? 90 : 450
          const v = n === 'A' ? dataA : dataB
          const diverged = partitioned && dataA !== dataB && n === 'B'
          return (
            <g key={n}>
              <rect x={x} y={40} width={160} height={90} rx={13}
                fill="#171b26"
                stroke={diverged ? C.amber : C.accent} strokeWidth={1.5} />
              <text x={x + 80} y={68} textAnchor="middle" fill="#e8ebf4" fontSize={13} fontWeight={700}>
                🗄️ Node {n} <tspan fill={C.faint} fontSize={10}>({i === 0 ? 'US-East' : 'EU-West'})</tspan>
              </text>
              <text x={x + 80} y={100} textAnchor="middle" fill={diverged ? C.amber : C.green} fontSize={20} className="mono" fontWeight={700}>
                "{v}"
              </text>
            </g>
          )
        })}
        {/* link */}
        {partitioned ? (
          <g>
            <line x1={250} y1={85} x2={330} y2={85} stroke={C.red} strokeWidth={2} strokeDasharray="4 4" />
            <line x1={370} y1={85} x2={450} y2={85} stroke={C.red} strokeWidth={2} strokeDasharray="4 4" />
            <text x={350} y={91} textAnchor="middle" fontSize={20}>⚡</text>
            <text x={350} y={115} textAnchor="middle" fill={C.red} fontSize={11} fontWeight={700}>PARTITION</text>
          </g>
        ) : (
          <line x1={250} y1={85} x2={450} y2={85} stroke={C.green} strokeWidth={2} className="flow-line" />
        )}
        <text x={350} y={155} textAnchor="middle" fill={C.faint} fontSize={11}>
          {partitioned
            ? choice === 'cp'
              ? 'CP mode: operations that can’t be safely coordinated get rejected'
              : 'AP mode: both sides keep serving — divergence allowed'
            : 'Network healthy: replication keeps both nodes identical'}
        </text>
      </svg>

      <div className="sim-controls" style={{ marginTop: 4 }}>
        <button className="btn btn-sm" onClick={() => write(nextV)}>✍️ Write "{nextV}" to Node A</button>
        <button className="btn btn-ghost btn-sm" onClick={() => read('A')}>📖 Read Node A</button>
        <button className="btn btn-ghost btn-sm" onClick={() => read('B')}>📖 Read Node B</button>
      </div>

      <div style={{ marginTop: 8 }}>
        {log.map((m, i) => (
          <div key={log.length - i} className="cs-detail" style={{ marginTop: 8, opacity: 1 - i * 0.22, borderColor: i === 0 ? C.accent : '#262c3d' }}>
            {m}
          </div>
        ))}
      </div>
    </div>
  )
}
