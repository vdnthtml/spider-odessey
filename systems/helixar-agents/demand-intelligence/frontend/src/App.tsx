import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { FixtureProvider } from './FixtureContext'
import { Layout } from './components/Layout'
import { Approvals } from './pages/Approvals'
import { BetDetail } from './pages/BetDetail'
import { Overlap } from './pages/Overlap'
import { Overview } from './pages/Overview'
import { PainExplorer } from './pages/PainExplorer'
import { Radar } from './pages/Radar'
import { RunDetail } from './pages/RunDetail'
import { SignalTopic } from './pages/SignalTopic'
import { Sources } from './pages/Sources'

export function App() {
  return <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <FixtureProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/radar" element={<Radar />} />
          <Route path="/pain" element={<PainExplorer />} />
          <Route path="/pain/:clusterId" element={<PainExplorer />} />
          <Route path="/overlap" element={<Overlap />} />
          <Route path="/approvals" element={<Approvals />} />
          <Route path="/sources" element={<Sources />} />
          <Route path="/bets/:betId" element={<BetDetail />} />
          <Route path="/topics/:topicId" element={<SignalTopic />} />
          <Route path="/signals/:topicId" element={<SignalTopic />} />
          <Route path="/runs/:runId" element={<RunDetail />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Layout>
    </FixtureProvider>
  </BrowserRouter>
}

function NotFound() {
  return <div className="page"><div className="state-card empty"><strong>Page not found.</strong><p>The requested operator route does not exist.</p><Link className="button primary" to="/">Return to overview</Link></div></div>
}
