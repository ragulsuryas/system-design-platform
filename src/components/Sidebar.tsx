import { NavLink, Link } from 'react-router-dom'
import { MODULES, lessonKey } from '../data/curriculum'
import { useProgress } from '../state/progress'

export function Sidebar() {
  const { isComplete } = useProgress()

  return (
    <aside className="sidebar">
      <Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>
        <div className="brand">
          <div className="brand-logo">⬡</div>
          <div>
            <div className="brand-name">SystemCraft</div>
            <div className="brand-sub">Interactive System Design</div>
          </div>
        </div>
      </Link>

      <nav className="nav-section">
        <NavLink to="/" end className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
          <span className="icon">🏠</span> Dashboard
        </NavLink>
        <NavLink to="/playground" className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
          <span className="icon">🎛️</span> Architecture Playground
          <span className="chip accent" style={{ marginLeft: 'auto', fontSize: 9 }}>SIM</span>
        </NavLink>
      </nav>

      <div className="nav-section">
        <div className="nav-label">Learning Path</div>
        {MODULES.map((m) => {
          const done = m.lessons.filter((l) => isComplete(lessonKey(m.id, l.id))).length
          const total = m.lessons.length
          return (
            <NavLink
              key={m.id}
              to={`/module/${m.id}`}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <span className="icon">{m.icon}</span>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {m.num}. {m.title}
              </span>
              <span className={`nav-progress${done === total ? ' done' : ''}`}>
                {done === total ? '✓' : `${done}/${total}`}
              </span>
            </NavLink>
          )
        })}
      </div>
    </aside>
  )
}
