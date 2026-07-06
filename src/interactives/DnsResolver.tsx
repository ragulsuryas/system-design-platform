import { useState } from 'react'
import { C } from './ui'

const STEPS = [
  { active: 'browser', label: 'Browser cache', text: 'You request app.example.com. The browser first checks its own DNS cache — a hit here costs ~0ms. Miss: ask the OS.', latency: '0 ms' },
  { active: 'os', label: 'OS cache / hosts file', text: 'The OS checks /etc/hosts and its resolver cache. Miss again: forward to the configured recursive resolver (your ISP, or 8.8.8.8 / 1.1.1.1).', latency: '~0 ms' },
  { active: 'resolver', label: 'Recursive resolver', text: 'The resolver does the real legwork. It checks its own cache first — because millions of users share it, popular domains are usually cached here. Assume a cold miss.', latency: '~5 ms' },
  { active: 'root', label: 'Root name server', text: 'The resolver asks a root server (13 logical servers, hundreds of anycast instances): “Who handles .com?” Root replies with the .com TLD servers.', latency: '~30 ms' },
  { active: 'tld', label: '.com TLD server', text: '“Who handles example.com?” The TLD server returns the authoritative name servers for example.com (e.g. ns1.example-dns.com).', latency: '~30 ms' },
  { active: 'auth', label: 'Authoritative name server', text: 'The authoritative server owns the actual records. It returns the A record: app.example.com → 93.184.216.34, with a TTL (e.g. 300s) controlling how long caches may keep it.', latency: '~30 ms' },
  { active: 'resolver', label: 'Answer flows back + caching', text: 'The resolver caches the record for its TTL and returns it. Browser and OS cache it too. The next lookup — from anyone using this resolver — is nearly free until the TTL expires.', latency: 'total ~100 ms' },
]

const BOXES = [
  { id: 'browser', x: 20, y: 20, label: '🌐 Browser', color: C.accent },
  { id: 'os', x: 20, y: 90, label: '⚙️ OS', color: C.accent },
  { id: 'resolver', x: 250, y: 55, label: '🔁 Recursive resolver', color: C.cyan },
  { id: 'root', x: 520, y: 10, label: '🌍 Root server', color: C.violet },
  { id: 'tld', x: 520, y: 80, label: '📗 .com TLD', color: C.violet },
  { id: 'auth', x: 520, y: 150, label: '🏠 Authoritative NS', color: C.green },
]

export default function DnsResolver() {
  const [step, setStep] = useState(0)
  const s = STEPS[step]
  return (
    <div>
      <svg className="sim-svg" viewBox="0 0 700 215">
        {/* edges */}
        <line x1={160} y1={45} x2={250} y2={75} stroke={C.border} strokeWidth={1.5} />
        <line x1={160} y1={112} x2={250} y2={85} stroke={C.border} strokeWidth={1.5} />
        {['root', 'tld', 'auth'].map((id) => {
          const b = BOXES.find((x) => x.id === id)!
          const on = s.active === id
          return (
            <line
              key={id}
              x1={430}
              y1={80}
              x2={b.x}
              y2={b.y + 22}
              stroke={on ? C.accent : C.border}
              strokeWidth={on ? 2 : 1.5}
              className={on ? 'flow-line' : ''}
            />
          )
        })}
        {BOXES.map((b) => {
          const on = s.active === b.id
          return (
            <g key={b.id}>
              <rect
                x={b.x}
                y={b.y}
                width={b.id === 'resolver' ? 180 : 140}
                height={44}
                rx={11}
                fill={on ? 'rgba(124,140,255,0.16)' : '#171b26'}
                stroke={on ? b.color : '#333b52'}
                strokeWidth={on ? 2 : 1.5}
              />
              <text
                x={b.x + (b.id === 'resolver' ? 90 : 70)}
                y={b.y + 27}
                textAnchor="middle"
                fill="#e8ebf4"
                fontSize={12.5}
                fontWeight={600}
              >
                {b.label}
              </text>
            </g>
          )
        })}
      </svg>
      <div className="cs-detail">
        <b>Step {step + 1}/{STEPS.length} — {s.label} <span style={{ color: C.faint, fontWeight: 400 }}>({s.latency})</span>.</b>{' '}
        {s.text}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
        <button className="btn btn-ghost btn-sm" disabled={step === 0} onClick={() => setStep(step - 1)}>← Back</button>
        <button className="btn btn-sm" onClick={() => setStep(step === STEPS.length - 1 ? 0 : step + 1)}>
          {step === STEPS.length - 1 ? '↺ Restart' : 'Next →'}
        </button>
      </div>
    </div>
  )
}
