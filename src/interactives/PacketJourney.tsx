import { useState } from 'react'
import { C } from './ui'

const STEPS = [
  {
    title: 'You type a URL and hit Enter',
    detail:
      'The browser needs an IP address. It checks its own DNS cache, then the OS cache, then asks the configured DNS resolver. Say it gets back 93.184.216.34.',
    highlight: 'client',
  },
  {
    title: 'Application layer builds the request',
    detail:
      'The browser constructs an HTTP request: method, path, headers, body. This is just structured text (or binary frames in HTTP/2) — it means nothing to the network yet.',
    highlight: 'client',
  },
  {
    title: 'Transport layer (TCP) chops it into segments',
    detail:
      'TCP splits the byte stream into segments, stamping each with source port (e.g. 51744) and destination port (443), plus sequence numbers so the receiver can reassemble in order and detect loss.',
    highlight: 'client',
  },
  {
    title: 'Network layer (IP) wraps segments in packets',
    detail:
      'Each segment gets an IP header: source IP and destination IP. Routers only ever look at this layer — they neither know nor care that HTTP is inside.',
    highlight: 'client',
  },
  {
    title: 'Link layer sends frames to your router',
    detail:
      'The packet is wrapped in an Ethernet/Wi-Fi frame addressed to your home router’s MAC address, and pushed onto the physical medium as electrical signals or radio waves.',
    highlight: 'hop1',
  },
  {
    title: 'Routers forward hop by hop',
    detail:
      'Each router unwraps the frame, reads the destination IP, looks it up in its routing table, decrements the TTL, and forwards it to the next hop. Your packet may cross 10–20 routers, undersea cables, and multiple ISPs.',
    highlight: 'hop2',
  },
  {
    title: 'The server’s OS reassembles the stream',
    detail:
      'The destination NIC accepts the frame, IP hands the segment to TCP, TCP acknowledges receipt and reassembles segments into the original ordered byte stream, and delivers it to the process listening on port 443.',
    highlight: 'server',
  },
  {
    title: 'The response makes the same journey back',
    detail:
      'The server processes the request and sends the HTTP response the same way — chopped, wrapped, routed, reassembled. Total round trip: ~1–300ms depending on distance. Physics is the floor.',
    highlight: 'back',
  },
]

const NODES = [
  { id: 'client', x: 50, label: '💻 Your device', color: C.accent },
  { id: 'hop1', x: 215, label: '📡 Home router', color: C.cyan },
  { id: 'hop2', x: 385, label: '🌐 ISP / backbone', color: C.violet },
  { id: 'server', x: 555, label: '🖥️ Server', color: C.green },
]

export default function PacketJourney() {
  const [step, setStep] = useState(0)
  const s = STEPS[step]
  const activeIdx = s.highlight === 'back' ? -1 : NODES.findIndex((n) => n.id === s.highlight)

  return (
    <div>
      <svg className="sim-svg" viewBox="0 0 700 130">
        {/* links */}
        {NODES.slice(0, -1).map((n, i) => (
          <line
            key={i}
            x1={n.x + 55}
            y1={55}
            x2={NODES[i + 1].x - 5}
            y2={55}
            stroke={C.border}
            strokeWidth={2}
            className={step >= 4 ? 'flow-line' : ''}
          />
        ))}
        {NODES.map((n, i) => (
          <g key={n.id}>
            <rect
              x={n.x - 10}
              y={30}
              width={110}
              height={50}
              rx={12}
              fill={i === activeIdx || s.highlight === 'back' ? 'rgba(124,140,255,0.15)' : '#171b26'}
              stroke={i === activeIdx ? n.color : '#333b52'}
              strokeWidth={i === activeIdx ? 2 : 1.5}
            />
            <text x={n.x + 45} y={60} textAnchor="middle" fill="#e8ebf4" fontSize={12.5} fontWeight={600}>
              {n.label}
            </text>
          </g>
        ))}
        {/* packet */}
        {step >= 4 && s.highlight !== 'back' && (
          <circle cy={55} r={7} fill={C.amber}>
            <animate
              attributeName="cx"
              values={step === 4 ? '105;210' : step === 5 ? '270;380' : '440;550'}
              dur="1s"
              repeatCount="indefinite"
            />
          </circle>
        )}
        {s.highlight === 'back' && (
          <circle cy={55} r={7} fill={C.green}>
            <animate attributeName="cx" values="550;105" dur="1.6s" repeatCount="indefinite" />
          </circle>
        )}
        {/* layer stack shown for encapsulation steps */}
        {step >= 1 && step <= 3 && (
          <g>
            {['HTTP', 'TCP', 'IP'].slice(0, step).map((layer, i) => (
              <g key={layer}>
                <rect x={60 - i * 14} y={95 + 0} width={90 + i * 28} height={22} rx={6}
                  fill="none" stroke={[C.green, C.cyan, C.violet][i]} strokeWidth={1.5} />
              </g>
            ))}
            <text x={105} y={110} textAnchor="middle" fill={C.dim} fontSize={10.5} className="mono">
              {['', 'HTTP data', 'TCP [ HTTP ]', 'IP [ TCP [ HTTP ] ]'][step]}
            </text>
          </g>
        )}
      </svg>

      <div className="cs-detail">
        <b>
          Step {step + 1}/{STEPS.length}: {s.title}.
        </b>{' '}
        {s.detail}
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        <button className="btn btn-ghost btn-sm" disabled={step === 0} onClick={() => setStep(step - 1)}>
          ← Back
        </button>
        <button
          className="btn btn-sm"
          onClick={() => setStep(step === STEPS.length - 1 ? 0 : step + 1)}
        >
          {step === STEPS.length - 1 ? '↺ Restart' : 'Next step →'}
        </button>
      </div>
    </div>
  )
}
