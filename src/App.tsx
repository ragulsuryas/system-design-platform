import { HashRouter, Routes, Route } from 'react-router-dom'
import { ProgressProvider } from './state/progress'
import { Sidebar } from './components/Sidebar'
import { Dashboard } from './pages/Dashboard'
import { ModulePage } from './pages/ModulePage'
import { LessonPage } from './pages/LessonPage'
import { Playground } from './playground/Playground'

export default function App() {
  return (
    <ProgressProvider>
      <HashRouter>
        <div className="app-shell">
          <Sidebar />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/module/:moduleId" element={<ModulePage />} />
              <Route path="/learn/:moduleId/:lessonId" element={<LessonPage />} />
              <Route path="/playground" element={<Playground />} />
            </Routes>
          </main>
        </div>
      </HashRouter>
    </ProgressProvider>
  )
}
