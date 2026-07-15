import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { getMe } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchUser = useCallback(async () => {
    const token = localStorage.getItem('token')
    if (!token) { setUser(null); setLoading(false); return }
    try {
      const u = await getMe()
      if (u.profile) Object.assign(u, u.profile)
      setUser(u)
    } catch { setUser(null) }
    setLoading(false)
  }, [])

  useEffect(() => { fetchUser() }, [fetchUser])

  return (
    <AuthContext.Provider value={{ user, setUser, loading, fetchUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const c = useContext(AuthContext)
  if (!c) throw new Error('useAuth must be within AuthProvider')
  return c
}
