import { Navigate, Route, Routes } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import ComingSoon from './pages/ComingSoon'

export default function App() {
  return (
    <main className="container">
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Temporary landing pages after login */}
        <Route path="/gigs" element={<ComingSoon title="Browse gigs" />} />
        <Route path="/my-gigs" element={<ComingSoon title="My gigs" />} />

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </main>
  )
}