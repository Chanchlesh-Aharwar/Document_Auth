import { useState } from 'react'
import { Link } from 'react-router-dom'
import { forgotSendOtp, forgotVerifyOtp, forgotReset } from '../api'
import { GraduationCap, Loader2, Mail, Key, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react'

export default function ForgotPassword() {
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [loading, setLoading] = useState(false)

  const sendOtp = async e => {
    e.preventDefault(); setError(''); setLoading(true)
    try { await forgotSendOtp(email); setMsg('OTP sent successfully! Check your email.'); setStep(2) }
    catch (err) { setError(err.message) }
    setLoading(false)
  }

  const verifyOtp = async e => {
    e.preventDefault(); setError(''); setLoading(true)
    try { await forgotVerifyOtp(email, otp); setMsg('Email verified!'); setStep(3) }
    catch (err) { setError(err.message) }
    setLoading(false)
  }

  const resetPass = async e => {
    e.preventDefault(); setError('')
    if (newPass !== confirmPass) { setError("Passwords don't match"); return }
    setLoading(true)
    try {
      await forgotReset(email, newPass, otp)
      setMsg('Password reset successful! Redirecting...')
      setTimeout(() => window.location.href = '/login', 2000)
    } catch (err) { setError(err.message) }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl mb-4" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
            <GraduationCap size={24} className="text-white" />
          </div>
          <h2 className="text-2xl font-heading font-bold text-white">Forgot Password</h2>
          <p className="text-sm text-white/50 mt-1">Reset your account password</p>
        </div>

        <div className="bg-white rounded-card border border-[#E5E7EB] shadow-sm p-6">
          {msg && (
            <div className="alert-success flex items-center gap-2.5 mb-4">
              <CheckCircle2 size={16} className="shrink-0" />
              <span className="text-sm font-medium">{msg}</span>
            </div>
          )}
          {error && <div className="alert-error mb-4">{error}</div>}

          {step === 1 && (
            <form onSubmit={sendOtp} className="space-y-4">
              <p className="text-sm text-[#6B7280]">Enter your registered email address. We'll send you a one-time password.</p>
              <div>
                <label className="label"><Mail size={14} className="inline mr-1 text-[#9CA3AF]" /> Email Address</label>
                <input className="input" type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com" />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                {loading ? 'Sending...' : 'Send OTP'}
              </button>
            </form>
          )}

          {step === 2 && (
            <form onSubmit={verifyOtp} className="space-y-4">
              <p className="text-sm text-[#6B7280]">Enter the 6-digit OTP sent to <strong className="text-[#111827]">{email}</strong></p>
              <div>
                <label className="label"><Key size={14} className="inline mr-1 text-[#9CA3AF]" /> OTP</label>
                <input className="input text-center text-lg tracking-[0.5em] font-mono" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} required placeholder="000000" maxLength={6} />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                {loading ? 'Verifying...' : 'Verify OTP'}
              </button>
            </form>
          )}

          {step === 3 && (
            <form onSubmit={resetPass} className="space-y-4">
              <p className="text-sm text-[#6B7280]">Choose a new password for your account.</p>
              <div>
                <label className="label"><Lock size={14} className="inline mr-1 text-[#9CA3AF]" /> New Password</label>
                <input className="input" type="password" value={newPass} onChange={e => setNewPass(e.target.value)} required minLength={6} placeholder="Min. 6 characters" />
              </div>
              <div>
                <label className="label"><Lock size={14} className="inline mr-1 text-[#9CA3AF]" /> Confirm Password</label>
                <input className="input" type="password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} required placeholder="Re-enter password" />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>
          )}

          <div className="mt-5 text-center">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm text-[#667eea] hover:text-[#764ba2] font-medium hover:underline">
              <ArrowLeft size={14} /> Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
