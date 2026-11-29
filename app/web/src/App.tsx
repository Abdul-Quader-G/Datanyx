import { Suspense, lazy, useEffect } from 'react'
import { Skeleton } from './components/ui'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/AppShell'
import { roleForPath } from './lib/roles'
import { useStore } from './lib/store'
import AlertsPage from './pages/AlertsPage'
import BoardCommand from './pages/board/BoardCommand'
import BoardProcurement from './pages/board/BoardProcurement'
import HowItWorks from './pages/HowItWorks'
import Landing from './pages/Landing'
import RolePicker from './pages/RolePicker'
import MapPage from './pages/MapPage'
import Overview from './pages/Overview'
import ResearchInsights from './pages/research/ResearchInsights'
import ResearchModel from './pages/research/ResearchModel'
import RwaHome from './pages/rwa/RwaHome'
import SettingsPage from './pages/SettingsPage'

// Three.js is large, so the 3D page loads only when opened.
const Simulation = lazy(() => import('./pages/Simulation'))
const SimFallback = () => <div className="space-y-4"><Skeleton className="h-10 w-80" /><Skeleton className="h-[640px] w-full rounded-[20px]" /></div>

/** Signed-in layout. Role pages (/rwa, /board…) also sign in to that role, so shared deep links work. */
function Shell() {
  const loc = useLocation()
  const { role, setRole } = useStore()
  const urlRole = roleForPath(loc.pathname)
  useEffect(() => { if (urlRole && urlRole !== role) setRole(urlRole) }, [urlRole, role, setRole])
  const effective = urlRole ?? role
  if (!effective) return <Navigate to="/login" replace />
  return <AppShell role={effective} />
}

/** The Water Board's home is Command and the Urban Planners' is Insights; others keep the shared Overview. */
function OverviewRoute() {
  const { role } = useStore()
  if (role === 'board') return <Navigate to="/board" replace />
  if (role === 'research') return <Navigate to="/research" replace />
  return <Overview />
}

function HowRoute() {
  const { role } = useStore()
  return role ? <Shell /> : <HowItWorks standalone />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<RolePicker />} />
        {/* Removed workspaces: old links land on the home page. */}
        <Route path="/tanker/*" element={<Navigate to="/" replace />} />
        <Route path="/admin/*" element={<Navigate to="/" replace />} />
        <Route path="/how" element={<HowRoute />}>
          <Route index element={<HowItWorks />} />
        </Route>
        <Route element={<Shell />}>
          <Route path="/overview" element={<OverviewRoute />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/simulation" element={<Suspense fallback={<SimFallback />}><Simulation /></Suspense>} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/rwa" element={<RwaHome />} />
          {/* The resident home is one page now; the old sub-pages land on their section. */}
          <Route path="/rwa/borewells" element={<Navigate to="/rwa#borewells" replace />} />
          <Route path="/rwa/what-if" element={<Navigate to="/rwa#actions" replace />} />
          <Route path="/rwa/log" element={<Navigate to="/rwa#borewells" replace />} />
          {/* Water Board: Command + Procurement. Tanker intelligence now lives inside Command's Details. */}
          <Route path="/board" element={<BoardCommand />} />
          <Route path="/board/procurement" element={<BoardProcurement />} />
          <Route path="/board/tankers" element={<Navigate to="/board" replace />} />
          <Route path="/board/alerts" element={<Navigate to="/alerts" replace />} />
          <Route path="/research" element={<ResearchInsights />} />
          <Route path="/research/model" element={<ResearchModel />} />
          <Route path="/research/data" element={<Navigate to="/research/model" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
