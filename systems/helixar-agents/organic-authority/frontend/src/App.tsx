import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom'
import { Layout } from './components/Layout'
import Overview from './pages/Overview'
import Performance from './pages/Performance'
import Opportunities from './pages/Opportunities'
import OpportunityDetail from './pages/OpportunityDetail'
import PageDetail from './pages/PageDetail'
import EntityGraph from './pages/EntityGraph'
import Recommendation from './pages/Recommendation'
import Approvals from './pages/Approvals'
import RunHistory from './pages/RunHistory'
import Connectors from './pages/Connectors'
import { PageHeader, State } from './components/UI'

function NotFound(){return <><PageHeader eyebrow="ROUTE ERROR" title="Page not found" description="This operator-console route does not exist."/><State kind="error" title="Unknown route">Return to the <Link to="/">authority overview</Link>.</State></>}

export const router = createBrowserRouter([{element:<Layout/>,children:[
 {path:'/',element:<Overview/>},{path:'/performance',element:<Performance/>},{path:'/opportunities',element:<Opportunities/>},{path:'/opportunities/:id',element:<OpportunityDetail/>},{path:'/pages/:id',element:<PageDetail/>},{path:'/graph',element:<EntityGraph/>},{path:'/recommendation',element:<Recommendation/>},{path:'/approvals',element:<Approvals/>},{path:'/history',element:<RunHistory/>},{path:'/connectors',element:<Connectors/>},{path:'*',element:<NotFound/>},
]}])
export default function App(){return <RouterProvider router={router}/>}
