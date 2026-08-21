import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { activateAccount, validateActivation, requestResendActivation } from '../api'
import { GraduationCap, Loader2, Lock, CheckCircle2, AlertTriangle, Eye, EyeOff, Mail } from 'lucide-react'

export default function Activate() {
  const { token } = useParams()
  const navigate = useNavigate()

  const [phase, setPhase] = useState('validating') // validating | form | error | success
  const [role, setRole] = useState('')
  const [fullName, setFullName] = useState('')
  const [tokenError, setTokenError] = useState('')

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // "Request New Activation Link" sub-flow
  const [showResend, setShowResend] = useState(false)
  const [identifier, setIdentifier] = useState('')
  const [resendMsg, setResendMsg] = useState('')
  const [resendLoading, setResendLoading] = useState(false)

  useEffect(() => {
    setPhase('validating')
    validateActivation(token)
      .then(res => {
        setRole(res.role || '')
        setFullName(res.full_name || '')
        setPhase('form')
      })
      .catch(err => {
        setTokenError(err.message || 'This activation link is invalid.')
        setPhase('error')
      })
  }, [token])

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    if (password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match')
      return
    }
    setLoading(true)
    try {
      await activateAccount(token, password)
      setPhase('success')
    } catch (err) {
      const msg = err.message || 'Activation failed'
      // If the token became invalid (expired/used) during typing, switch to error view.
      if (/expired|already|invalid/i.test(msg)) {
        setTokenError(msg)
        setPhase('error')
      } else {
        setError(msg)
      }
    }
    setLoading(false)
  }

  const handleResend = async e => {
    e.preventDefault()
    setResendMsg('')
    if (!identifier.trim()) {
      setResendMsg('Please enter your email, enrollment number, or employee ID.')
      return
    }
    setResendLoading(true)
    try {
      const res = await requestResendActivation(identifier.trim())
      setResendMsg(res.message || 'A new activation link has been sent.')
    } catch (err) {
      setResendMsg(err.message || 'Could not send a new activation link.')
    }
    setResendLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl mb-4" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
            <GraduationCap size={24} className="text-white" />
          </div>
          <h2 className="text-2xl font-heading font-bold text-white">Account Activation</h2>
          <p className="text-sm text-white/50 mt-1">Set your password to complete registration</p>
        </div>

        <div className="bg-white rounded-card border border-[#E5E7EB] shadow-sm p-7">
          {phase === 'validating' && (
            <div className="text-center py-10">
              <div className="w-10 h-10 border-2 border-[#667eea] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-sm text-[#9CA3AF]">Validating your activation link…</p>
            </div>
          )}

          {phase === 'error' && !showResend && (
            <div className="text-center py-6">
              <AlertTriangle size={48} className="mx-auto mb-4 text-amber-400" />
              <h3 className="text-lg font-bold text-[#111827] mb-2">Activation link invalid</h3>
              <p className="text-sm text-[#6B7280] mb-6">{tokenError}</p>
              <button onClick={() => setShowResend(true)} className="btn-primary w-full py-2.5 mb-3">Request New Activation Link</button>
              <Link to="/login" className="text-sm text-[#667eea] hover:text-[#764ba2] font-medium hover:underline">Back to Sign In</Link>
            </div>
          )}

          {phase === 'error' && showResend && (
            <div>
              <h3 className="text-lg font-bold text-[#111827] mb-1">Request New Activation Link</h3>
              <p className="text-sm text-[#6B7280] mb-5">Enter the email, enrollment number, or employee ID associated with your account. We'll email you a fresh activation link.</p>
              <form onSubmit={handleResend} className="space-y-4">
                {resendMsg && <div className="alert-warning font-medium">{resendMsg}</div>}
                <div>
                  <label className="label"><Mail size={14} className="inline mr-1 text-[#9CA3AF]" /> Email / Enrollment / Employee ID</label>
                  <input className="input" value={identifier} onChange={e => setIdentifier(e.target.value)} placeholder="you@example.com" required />
                </div>
                <button type="submit" disabled={resendLoading} className="btn-primary w-full py-2.5">
                  {resendLoading ? <Loader2 size={16} className="animate-spin" /> : null}
                  {resendLoading ? 'Sending…' : 'Send New Link'}
                </button>
                <button type="button" onClick={() => setShowResend(false)} className="btn-secondary w-full">Cancel</button>
              </form>
            </div>
          )}

          {phase === 'form' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {fullName && (
                <p className="text-sm text-[#4B5563]">Welcome, <span className="font-semibold text-[#111827]">{fullName}</span>. Create a password for your {role} account.</p>
              )}
              {error && (
                <div className="alert-error flex items-start gap-2">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <p className="font-medium">{error}</p>
                </div>
              )}

              <div>
                <label className="label"><Lock size={14} className="inline mr-1 text-[#9CA3AF]" /> New Password</label>
                <div className="relative">
                  <input className="input pr-10" type={showPw ? 'text' : 'password'} value={password}
                    onChange={e => setPassword(e.target.value)} required minLength={6} placeholder="Min. 6 characters" />
                  <button type="button" onClick={() => setShowPw(!showPw)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9CA3AF] hover:text-[#4B5563]">
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="label"><Lock size={14} className="inline mr-1 text-[#9CA3AF]" /> Confirm Password</label>
                <input className="input" type={showPw ? 'text' : 'password'} value={confirm}
                  onChange={e => setConfirm(e.target.value)} required minLength={6} placeholder="Re-enter your password" />
              </div>

              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 mt-2">
                {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                {loading ? 'Activating...' : 'Activate Account'}
              </button>
            </form>
          )}

          {phase === 'success' && (
            <div className="text-center py-6">
              <CheckCircle2 size={48} className="mx-auto mb-4 text-emerald-500" />
              <h3 className="text-lg font-bold text-[#111827] mb-2">Account activated successfully.</h3>
              <p className="text-sm text-[#6B7280] mb-6">You can now login.</p>
              <button onClick={() => navigate('/login')} className="btn-primary w-full py-2.5">Login</button>
            </div>
          )}

          {(phase === 'form' || phase === 'success') && (
            <p className="text-center text-sm text-[#9CA3AF] mt-6">
              Already activated?{' '}
              <Link to="/login" className="text-[#667eea] hover:text-[#764ba2] font-medium hover:underline">Sign In</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  )
}