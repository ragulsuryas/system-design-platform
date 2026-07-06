import { useRef, useState } from 'react'
import { C, Slider, Stat, useTicker } from './ui'

export default function MessageQueueSim() {
  const [produceRate, setProduceRate] = useState(12)
  const [consumers, setConsumers] = useState(2)
  const [perConsumerRate] = useState(5)
  const [depth, setDepth] = useState(0)
  const [processed, setProcessed] = useState(0)
  const [history, setHistory] = useState<number[]>([])
  const [spikeActive, setSpikeActive] = useState(false)
  const spikeUntil = useRef(0)
  const frac = useRef(0)
  const histAcc = useRef(0)

  useTicker(true, (dt) => {
    const now = performance.now()
    const spiking = now < spikeUntil.current
    setSpikeActive(spiking)
    const inRate = produceRate + (spiking ? 40 : 0)
    const outRate = consumers * perConsumerRate
    setDepth((d) => {
      const nd = Math.max(0, d + (inRate - outRate) * dt)
      const consumed = Math.min(d + inRate * dt, outRate * dt)
      frac.current += consumed
      if (frac.current >= 1) {
        const whole = Math.floor(frac.current)
        frac.current -= whole
        setProcessed((p) => p + whole)
      }
      return Math.min(nd, 500)
    })
    histAcc.current += dt
    if (histAcc.current > 0.15) {
      histAcc.current = 0
      setDepth((d) => {
        setHistory((h) => [...h.slice(-79), d])
        return d
      })
    }
  })

  const outRate = consumers * perConsumerRate
  const inRate = produceRate + (spikeActive ? 40 : 0)
  const drainTime = outRate > inRate ? depth / (outRate - inRate) : Infinity
  const maxHist = Math.max(...history, 20)

  return (
    <div>
      <div className="sim-controls">
        <Slider label="Producer rate" value={produceRate} min={1} max={30} onChange={setProduceRate} format={(v) => `${v} msg/s`} />
        <Slider label="Consumers" value={consumers} min={1} max={8} onChange={setConsumers} format={(v) => `${v} × ${perConsumerRate} msg/s`} />
        <button className="btn btn-sm" onClick={() => (spikeUntil.current = performance.now() + 3000)}>
          ⚡ Traffic spike (+40/s for 3s)
        </button>
      </div>

      <svg className="sim-svg" viewBox="0 0 700 190">
        {/* producer */}
        <rect x={15} y={70} width={110} height={50} rx={11} fill="#171b26" stroke={spikeActive ? C.amber : '#333b52'} strokeWidth={1.5} />
        <text x={70} y={91} textAnchor="middle" fill="#e8ebf4" fontSize={12} fontWeight={600}>📤 Producers</text>
        <text x={70} y={107} textAnchor="middle" fill={spikeActive ? C.amber : C.faint} fontSize={10.5} className="mono">
          {inRate} msg/s
        </text>
        <line x1={125} y1={95} x2={185} y2={95} stroke={C.border} strokeWidth={2} className="flow-line" />
        {/* queue */}
        <rect x={185} y={62} width={260} height={66} rx={11} fill="#12151d" stroke={depth > 100 ? C.red : depth > 30 ? C.amber : C.accent} strokeWidth={1.5} />
        <text x={315} y={52} textAnchor="middle" fill={C.dim} fontSize={11} fontWeight={600}>Queue (buffer)</text>
        {Array.from({ length: Math.min(24, Math.ceil(depth / 4)) }, (_, i) => (
          <rect key={i} x={195 + (i % 12) * 20} y={i < 12 ? 70 : 99} width={16} height={24} rx={4}
            fill={depth > 100 ? 'rgba(248,113,113,0.5)' : 'rgba(124,140,255,0.5)'} />
        ))}
        <text x={315} y={148} textAnchor="middle" fill={depth > 100 ? C.red : C.dim} fontSize={12} className="mono" fontWeight={700}>
          depth: {Math.round(depth)} msgs
        </text>
        <line x1={445} y1={95} x2={505} y2={95} stroke={C.border} strokeWidth={2} className="flow-line" />
        {/* consumers */}
        {Array.from({ length: consumers }, (_, i) => {
          const y = 95 - (consumers - 1) * 12 + i * 24 - 9
          return (
            <g key={i}>
              <rect x={505} y={y} width={130} height={19} rx={6} fill="#171b26" stroke={C.green} strokeWidth={1} />
              <text x={570} y={y + 13.5} textAnchor="middle" fill={C.green} fontSize={9.5} className="mono">
                ⚙️ worker-{i + 1} · {perConsumerRate}/s
              </text>
            </g>
          )
        })}
      </svg>

      {/* depth history */}
      <svg className="sim-svg" viewBox="0 0 700 70" style={{ background: '#12151d', borderRadius: 10 }}>
        <text x={8} y={15} fill={C.faint} fontSize={10}>queue depth over time</text>
        {history.length > 1 && (
          <polyline
            points={history.map((v, i) => `${(i / 79) * 700},${65 - (v / maxHist) * 52}`).join(' ')}
            fill="none" stroke={C.accent} strokeWidth={2}
          />
        )}
      </svg>

      <div className="sim-stats">
        <Stat k="In / Out" v={`${inRate} / ${outRate} per s`} color={inRate > outRate ? C.red : C.green} />
        <Stat k="Backlog" v={Math.round(depth)} color={depth > 100 ? C.red : depth > 30 ? C.amber : C.green} />
        <Stat k="Est. queue delay" v={outRate > 0 ? `${(depth / outRate).toFixed(1)} s` : '∞'} />
        <Stat k="Drain time" v={drainTime === Infinity ? 'never (in > out)' : `${drainTime.toFixed(1)} s`} color={drainTime === Infinity ? C.red : C.green} />
        <Stat k="Processed" v={processed} />
      </div>
      <p style={{ fontSize: 13, color: C.dim, marginBottom: 0 }}>
        The core law of queues: if producers outpace consumers <b>for long enough, the backlog grows
        without bound</b> — the queue only smooths temporary spikes. Fire a spike with enough consumers
        and watch it absorb the burst gracefully; then drop to 1 consumer and watch the backlog (and
        the delay every message experiences) climb forever.
      </p>
    </div>
  )
}
