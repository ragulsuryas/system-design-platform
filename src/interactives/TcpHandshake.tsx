import { useState } from 'react'
import { C, Seg } from './ui'

type Mode = 'tcp' | 'tls' | 'quic'

interface Msg {
  from: 'c' | 's'
  label: string
  note: string
  rtt: number // which round trip this belongs to (for the counter)
}

const FLOWS: Record<Mode, { msgs: Msg[]; summary: string }> = {
  tcp: {
    msgs: [
      { from: 'c', label: 'SYN (seq=x)', note: 'Client asks to open a connection and announces its initial sequence number.', rtt: 1 },
      { from: 's', label: 'SYN-ACK (seq=y, ack=x+1)', note: 'Server agrees, announces its own sequence number, acknowledges the client’s.', rtt: 1 },
      { from: 'c', label: 'ACK (ack=y+1)', note: 'Client acknowledges. Connection established — both sides agree on sequence numbers.', rtt: 1 },
      { from: 'c', label: 'HTTP GET /index.html', note: 'Only now can application data flow. Handshake cost: 1 full round trip before any data.', rtt: 2 },
      { from: 's', label: 'HTTP 200 OK + data', note: 'Server responds. Every new TCP connection pays the handshake tax — this is why keep-alive and connection pooling matter.', rtt: 2 },
    ],
    summary: 'Plain TCP: 1 RTT of handshake before the first byte of data.',
  },
  tls: {
    msgs: [
      { from: 'c', label: 'SYN', note: 'TCP handshake begins.', rtt: 1 },
      { from: 's', label: 'SYN-ACK', note: '', rtt: 1 },
      { from: 'c', label: 'ACK + ClientHello', note: 'TLS 1.3 negotiation starts: client offers cipher suites and its key share.', rtt: 2 },
      { from: 's', label: 'ServerHello + cert + Finished', note: 'Server picks ciphers, proves identity with its certificate, sends its key share. Both sides can now derive the shared secret.', rtt: 2 },
      { from: 'c', label: 'Finished + HTTP GET (encrypted)', note: 'Client confirms and sends the request encrypted. TLS 1.3 costs 1 extra RTT (TLS 1.2 cost 2).', rtt: 3 },
      { from: 's', label: 'HTTP 200 OK (encrypted)', note: 'Total: ~2 RTTs before first data byte. On a 100ms link that is 200ms of pure setup.', rtt: 3 },
    ],
    summary: 'TCP + TLS 1.3: 2 RTTs of setup. This is what HTTPS costs on a cold connection.',
  },
  quic: {
    msgs: [
      { from: 'c', label: 'QUIC Initial (transport + TLS ClientHello)', note: 'QUIC runs over UDP and merges transport and crypto handshakes into one exchange.', rtt: 1 },
      { from: 's', label: 'QUIC Handshake (ServerHello + cert)', note: 'Server responds with everything needed to establish encrypted transport.', rtt: 1 },
      { from: 'c', label: 'HTTP/3 GET (encrypted)', note: '1 RTT to first data — and 0-RTT on reconnection using cached keys.', rtt: 2 },
      { from: 's', label: 'HTTP/3 200 OK', note: 'QUIC also eliminates head-of-line blocking between streams: one lost packet only stalls its own stream.', rtt: 2 },
    ],
    summary: 'QUIC / HTTP/3: 1 RTT cold, 0 RTT on resumption. Built for the modern web.',
  },
}

export default function TcpHandshake() {
  const [mode, setMode] = useState<Mode>('tcp')
  const [step, setStep] = useState(0)
  const flow = FLOWS[mode]
  const visible = flow.msgs.slice(0, step + 1)
  const current = flow.msgs[Math.min(step, flow.msgs.length - 1)]
  const h = 90 + flow.msgs.length * 46

  return (
    <div>
      <div className="sim-controls">
        <Seg
          options={[
            { id: 'tcp', label: 'TCP' },
            { id: 'tls', label: 'TCP + TLS 1.3' },
            { id: 'quic', label: 'QUIC (HTTP/3)' },
          ]}
          value={mode}
          onChange={(m) => {
            setMode(m)
            setStep(0)
          }}
        />
        <div style={{ marginLeft: 'auto' }}>
          <span className="chip accent">RTTs used so far: {current.rtt}</span>
        </div>
      </div>

      <svg className="sim-svg" viewBox={`0 0 700 ${h}`}>
        {/* lifelines */}
        <text x={120} y={24} textAnchor="middle" fill="#e8ebf4" fontSize={13} fontWeight={700}>💻 Client</text>
        <text x={580} y={24} textAnchor="middle" fill="#e8ebf4" fontSize={13} fontWeight={700}>🖥️ Server</text>
        <line x1={120} y1={36} x2={120} y2={h - 10} stroke={C.border} strokeWidth={2} />
        <line x1={580} y1={36} x2={580} y2={h - 10} stroke={C.border} strokeWidth={2} />
        {visible.map((m, i) => {
          const y = 60 + i * 46
          const fromX = m.from === 'c' ? 120 : 580
          const toX = m.from === 'c' ? 580 : 120
          const isData = m.label.includes('HTTP') || m.label.includes('GET') || m.label.includes('200')
          const color = isData ? C.green : C.accent
          return (
            <g key={i} className="fade-up">
              <line x1={fromX} y1={y} x2={toX} y2={y} stroke={color} strokeWidth={1.8} markerEnd={`url(#arr-${m.from})`} />
              <polygon
                points={
                  m.from === 'c'
                    ? `${toX},${y} ${toX - 10},${y - 5} ${toX - 10},${y + 5}`
                    : `${toX},${y} ${toX + 10},${y - 5} ${toX + 10},${y + 5}`
                }
                fill={color}
              />
              <text x={350} y={y - 7} textAnchor="middle" fill={i === step ? '#fff' : C.dim} fontSize={12} className="mono" fontWeight={i === step ? 700 : 400}>
                {m.label}
              </text>
            </g>
          )
        })}
      </svg>

      {current.note && (
        <div className="cs-detail">
          <b>{current.label}.</b> {current.note}
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, marginTop: 14, alignItems: 'center' }}>
        <button className="btn btn-ghost btn-sm" disabled={step === 0} onClick={() => setStep(step - 1)}>← Back</button>
        <button className="btn btn-sm" onClick={() => setStep(step === flow.msgs.length - 1 ? 0 : step + 1)}>
          {step === flow.msgs.length - 1 ? '↺ Restart' : 'Next →'}
        </button>
        <span style={{ fontSize: 12.5, color: C.faint }}>{flow.summary}</span>
      </div>
    </div>
  )
}
