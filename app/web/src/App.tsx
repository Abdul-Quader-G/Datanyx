import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from './components/AppShell'
import type { Role } from './data/types'
import { useStore } from './lib/store'
import AdminHealth from './pages/admin/AdminHealth'
import BoardAlerts from './pages/board/BoardAlerts'
import BoardMap from './pages/board/BoardMap'
import BoardTankers from './pages/board/BoardTankers'
import HowItWorks from './pages/HowItWorks'
import Login from './pages/Login'
import ResearchData from './pages/research/ResearchData'
import ResearchGaps from './pages/research/ResearchGaps'
import ResearchModel from './pages/research/ResearchModel'
import RwaHome from './pages/rwa/RwaHome'
import RwaLog from './pages/rwa/RwaLog'
import RwaWhatIf from './pages/rwa/RwaWhatIf'
import TankerDemand from './pages/tanker/TankerDemand'

function Guard({ role }: { role: Role }) {
  const { role: current, setRole } = useStore()
  // Deep links (e.g. during a demo) sign in to that role directly.
  useEffect(() => {
    if (current !== role) setRole(role)
  }, [current, role, setRole])
  return <AppShell role={role} />
}

export default function App() {
  const { role } = useStore()
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/how" element={role ? <AppShell role={role} /> : <HowItWorks standalone />}>
          <Route index element={<HowItWorks />} />
        </Route>
        <Route path="/rwa" element={<Guard role="rwa" />}>
          <Route index element={<RwaHome />} />
          <Route path="what-if" element={<RwaWhatIf />} />
          <Route path="log" element={<RwaLog />} />
        </Route>
        <Route path="/board" element={<Guard role="board" />}>
          <Route index element={<BoardMap />} />
          <Route path="tankers" element={<BoardTankers />} />
          <Route path="alerts" element={<BoardAlerts />} />
        </Route>
        <Route path="/tanker" element={<Guard role="tanker" />}>
          <Route index element={<TankerDemand />} />
        </Route>
        <Route path="/research" element={<Guard role="research" />}>
          <Route index element={<ResearchGaps />} />
          <Route path="model" element={<ResearchModel />} />
          <Route path="data" element={<ResearchData />} />
        </Route>
        <Route path="/admin" element={<Guard role="admin" />}>
          <Route index element={<AdminHealth />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
