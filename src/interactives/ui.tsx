import React from 'react'

export function Control({
  label,
  value,
  children,
}: {
  label: string
  value?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="sim-control">
      <label>
        {label} {value !== undefined && <span className="value">{value}</span>}
      </label>
      {children}
    </div>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
}) {
  return (
    <Control label={label} value={format ? format(value) : value}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Control>
  )
}

export function Seg<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.id} className={value === o.id ? 'on' : ''} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Stat({
  k,
  v,
  color,
}: {
  k: string
  v: React.ReactNode
  color?: string
}) {
  return (
    <div className="sim-stat">
      <div className="k">{k}</div>
      <div className="v" style={color ? { color } : undefined}>
        {v}
      </div>
    </div>
  )
}

export const C = {
  accent: '#7c8cff',
  green: '#4ade80',
  amber: '#fbbf24',
  red: '#f87171',
  cyan: '#22d3ee',
  pink: '#f472b6',
  violet: '#a78bfa',
  orange: '#fb923c',
  dim: '#9aa3b8',
  faint: '#667089',
  panel: '#171b26',
  hover: '#1d2230',
  border: '#333b52',
}

/** rAF ticker hook: calls cb(dtSeconds) every frame while running */
export function useTicker(running: boolean, cb: (dt: number) => void) {
  const cbRef = React.useRef(cb)
  cbRef.current = cb
  React.useEffect(() => {
    if (!running) return
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      cbRef.current(dt)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [running])
}
