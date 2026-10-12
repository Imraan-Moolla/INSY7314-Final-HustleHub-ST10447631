import { Navigate, Route, Routes } from 'react-router-dom'
import Navbar from './components/Navbar'
import { ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import GigListPage from './pages/gigs/GigListPage'
import GigDetailPage from './pages/gigs/GigDetailPage'
import MyBookingsPage from './pages/client/MyBookingsPage'
import MyGigsPage from './pages/freelancer/MyGigsPage'
import ReceivedBookingsPage from './pages/freelancer/ReceivedBookingsPage'
import IncomePage from './pages/freelancer/IncomePage'
import ProfilePage from './pages/account/ProfilePage'
import ForbiddenPage from './pages/errors/ForbiddenPage'
import NotFoundPage from './pages/errors/NotFoundPage'
import { useAuth } from './auth/useAuth'
import { homePathFor } from './utils/routes'
import { ROLES } from './constants'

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
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          {/* Clients only */}
          <Route element={<ProtectedRoute roles={[ROLES.CLIENT]} />}>
            <Route path="/bookings" element={<MyBookingsPage />} />
          </Route>

          {/* Freelancers only */}
          <Route element={<ProtectedRoute roles={[ROLES.FREELANCER]} />}>
            <Route path="/my-gigs" element={<MyGigsPage />} />
            <Route path="/received" element={<ReceivedBookingsPage />} />
            <Route path="/income" element={<IncomePage />} />
          </Route>

          <Route path="/forbidden" element={<ForbiddenPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  )
}