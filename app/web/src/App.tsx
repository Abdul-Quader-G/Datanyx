import { Suspense, lazy, useEffect } from 'react'
import { Skeleton } from './components/ui'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/AppShell'
import { roleForPath } from './lib/roles'
import { useStore } from './lib/store'
import AdminHealth from './pages/admin/AdminHealth'
import AdminUsers from './pages/admin/AdminUsers'
import AlertsPage from './pages/AlertsPage'
import BoardPriorities from './pages/board/BoardPriorities'
import BoardTankers from './pages/board/BoardTankers'
import HowItWorks from './pages/HowItWorks'
import Login from './pages/Login'
import MapPage from './pages/MapPage'
import Overview from './pages/Overview'
import ResearchData from './pages/research/ResearchData'
import ResearchInsights from './pages/research/ResearchInsights'
import ResearchModel from './pages/research/ResearchModel'
import RwaBorewells from './pages/rwa/RwaBorewells'
import RwaHome from './pages/rwa/RwaHome'
import RwaWhatIf from './pages/rwa/RwaWhatIf'
import SettingsPage from './pages/SettingsPage'
import TankerDemand from './pages/tanker/TankerDemand'

// Three.js is large, so the 3D page loads only when opened.
const Simulation = lazy(() => import('./pages/Simulation'))
const SimFallback = () => <div className="space-y-4"><Skeleton className="h-10 w-80" /><Skeleton className="h-[640px] w-full rounded-card" /></div>

/** Signed-in layout. Role pages (/rwa, /board…) also sign in to that role, so demo deep links work. */
function Shell() {
  const loc = useLocation()
  const { role, setRole } = useStore()
  const urlRole = roleForPath(loc.pathname)
  useEffect(() => { if (urlRole && urlRole !== role) setRole(urlRole) }, [urlRole, role, setRole])
  const effective = urlRole ?? role
  if (!effective) return <Navigate to="/" replace />
  return <AppShell role={effective} />
}

function HowRoute() {
  const { role } = useStore()
  return role ? <Shell /> : <HowItWorks standalone />
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/how" element={<HowRoute />}>
          <Route index element={<HowItWorks />} />
        </Route>
        <Route element={<Shell />}>
          <Route path="/overview" element={<Overview />} />
          <Route path="/map" element={<MapPage />} />
          <Route path="/simulation" element={<Suspense fallback={<SimFallback />}><Simulation /></Suspense>} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/rwa" element={<RwaHome />} />
          <Route path="/rwa/borewells" element={<RwaBorewells />} />
          <Route path="/rwa/what-if" element={<RwaWhatIf />} />
          <Route path="/rwa/log" element={<Navigate to="/rwa/borewells" replace />} />
          <Route path="/board" element={<BoardPriorities />} />
          <Route path="/board/tankers" element={<BoardTankers />} />
          <Route path="/board/alerts" element={<Navigate to="/alerts" replace />} />
          <Route path="/tanker" element={<TankerDemand />} />
          <Route path="/research" element={<ResearchInsights />} />
          <Route path="/research/model" element={<ResearchModel />} />
          <Route path="/research/data" element={<ResearchData />} />
          <Route path="/admin" element={<AdminHealth />} />
          <Route path="/admin/users" element={<AdminUsers />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
