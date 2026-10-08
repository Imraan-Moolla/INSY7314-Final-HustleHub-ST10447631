import { Navigate, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import GigListPage from './pages/GigListPage'
import GigDetailPage from './pages/GigDetailPage'
import ComingSoon from './pages/ComingSoon'
import ForbiddenPage from './pages/ForbiddenPage'
import NotFoundPage from './pages/NotFoundPage'
import { useAuth } from './auth/useAuth'
import { homePathFor } from './utils/routes'
import { ROLES } from './constants'
import MyGigsPage from './pages/MyGigsPage'

function HomeRedirect() {
  const { user } = useAuth()
  return <Navigate to={user ? homePathFor(user.role) : '/login'} replace />
}

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<HomeRedirect />} />

          {/* Only for logged-out users */}
          <Route element={<PublicOnlyRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Any logged-in user */}
          <Route element={<ProtectedRoute />}>
            <Route path="/gigs" element={<GigListPage />} />
            <Route path="/gigs/:id" element={<GigDetailPage />} />
          </Route>

          {/* Clients only */}
          <Route element={<ProtectedRoute roles={[ROLES.CLIENT]} />}>
            <Route path="/bookings" element={<ComingSoon title="My bookings" />} />
          </Route>

          {/* Freelancers only */}
          <Route element={<ProtectedRoute roles={[ROLES.FREELANCER]} />}>
            <Route path="/my-gigs" element={<MyGigsPage />} />
            <Route path="/received" element={<ComingSoon title="Bookings received" />} />
            <Route path="/income" element={<ComingSoon title="Income" />} />
          </Route>

          <Route path="/forbidden" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  )
}