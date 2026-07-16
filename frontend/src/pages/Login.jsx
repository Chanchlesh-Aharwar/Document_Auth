import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { login, getMe } from '../api'
import { useAuth } from '../context/AuthContext'
import { GraduationCap, Eye, EyeOff, Loader2, CheckCircle2 } from 'lucide-react'

const features = [
  'QR-based document verification',
  'Role-based access control',
  'Real-time status tracking',
  'Paperless approval workflow',
]

export default function Login() {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { setUser } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await login(identifier, password)
      localStorage.setItem('token', res.access_token)
      const u = await getMe()
      setUser(u)
      const role = u.role
      if (role === 'admin') navigate('/admin/students')
      else if (role === 'faculty') navigate('/faculty/documents')
      else navigate('/student/upload')
    } catch (err) {
      setError(err.message || 'Invalid User ID or Password.')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      {/* Left - Branding */}
      <div className="hidden lg:flex w-1/2 relative overflow-hidden">
        <div className="flex flex-col justify-center px-16">
          <div className="flex items-center gap-4 mb-10">
            <div className="w-14 h-14 bg-white/20 backdrop-blur-lg rounded-xl flex items-center justify-center">
              <GraduationCap size={28} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-heading font-bold text-white">Academicia</h1>
              <p className="text-white/70 text-sm">Document Authentication System</p>
            </div>
          </div>
          <h2 className="text-3xl font-heading font-bold text-white mb-4 leading-tight">Digital Document<br />Authentication & Approval</h2>
          <p className="text-white/60 text-sm max-w-md leading-relaxed mb-8">
            A secure, paperless platform for students to submit documents and faculty to review, approve, and digitally sign with QR verification.
          </p>
          <div className="space-y-3">
            {features.map((f, i) => (
              <div key={i} className="flex items-center gap-3 text-white/80 text-sm">
                <CheckCircle2 size={18} className="text-white/70 shrink-0" />
                {f}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right - Login Form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="lg:hidden inline-flex items-center justify-center w-14 h-14 bg-white/20 backdrop-blur-lg rounded-xl mb-4">
              <GraduationCap size={24} className="text-white" />
            </div>
            <h2 className="text-2xl font-heading font-bold text-white">Welcome Back</h2>
            <p className="text-sm text-white/50 mt-1">Sign in to your account to continue</p>
          </div>

          <div className="bg-white rounded-card border border-[#E5E7EB] shadow-sm overflow-hidden mb-4">
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {error && (
                <div className="alert-error">
                  <p className="font-medium">{error}</p>
                </div>
              )}

              <div>
                <label className="label">User ID</label>
                <input className="input" placeholder="Enter enrollment number, employee ID, or email"
                  value={identifier} onChange={e => setIdentifier(e.target.value)} required
                  autoFocus />
              </div>
              <div>
                <label className="label">Password</label>
                <div className="relative">
                  <input className="input pr-10" type={showPw ? 'text' : 'password'}
                    placeholder="Enter your password" value={password}
                    onChange={e => setPassword(e.target.value)} required />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#4B5563]">
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="rounded border-[#D1D5DB] text-[#667eea] focus:ring-[#667eea]/20" />
                  <span className="text-[#4B5563]">Remember me</span>
                </label>
                <Link to="/forgot-password" className="text-[#667eea] hover:text-[#764ba2] font-medium hover:underline">Forgot password?</Link>
              </div>

              <button type="submit" disabled={loading}
                className="btn-primary w-full py-2.5">
                {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                {loading ? 'Signing in...' : 'Sign In'}
              </button>

              <p className="text-center text-sm text-[#9CA3AF] pt-2">
                Don't have an account?{' '}
                <Link to="/register" className="text-[#667eea] hover:text-[#764ba2] font-medium hover:underline">Create one</Link>
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
