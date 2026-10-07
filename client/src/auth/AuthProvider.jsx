import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthContext } from './AuthContext'
import { api } from '../api'
import { onUnauthorized } from '../api/client'
import { clearSession, loadSession, saveSession } from './tokenStore'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => loadSession()?.user ?? null)

  const logout = useCallback(() => {
    clearSession()
    setUser(null)
  }, [])

  // Any 401 on a protected request logs the user out
  useEffect(() => {
    onUnauthorized(logout)
  }, [logout])

  const startSession = useCallback((data) => {
    saveSession({ token: data.token, user: data.user })
    setUser(data.user)
    return data.user
  }, [])

  const login = useCallback(
    async (email, password) => startSession(await api.login({ email, password })),
    [startSession],
  )

  // The API returns a token on register, so the user is logged in straight away
  const register = useCallback(
    async (payload) => startSession(await api.register(payload)),
    [startSession],
  )

  const value = useMemo(
    () => ({ user, isAuthenticated: Boolean(user), login, logout, register }),
    [user, login, logout, register],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}