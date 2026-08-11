import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { register, getDepartments } from '../api'
import { GraduationCap, Loader2, ArrowLeft, User, Mail, Lock, Building2, IdCard } from 'lucide-react'

export default function Register() {
  const [form, setForm] = useState({ role: 'student', full_name: '', email: '', password: '', enrollment_number: '', employee_id: '', department_id: '' })
  const [deps, setDeps] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  useEffect(() => { getDepartments().then(setDeps).catch(() => {}) }, [])

  const set = f => setForm(p => ({ ...p, ...f }))

  const handleSubmit = async e => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const data = { ...form }
      if (data.role === 'student') { delete data.employee_id; delete data.department_id }
      else { delete data.enrollment_number }
      if (data.role === 'faculty' && data.employee_id) {
        data.role = 'assistant_professor'
      }
      await register(data)
      navigate('/login')
    } catch (err) { setError(err.message) }
    setLoading(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl mb-4" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
            <GraduationCap size={24} className="text-white" />
          </div>
          <h2 className="text-2xl font-heading font-bold text-white">Create Account</h2>
          <p className="text-sm text-white/50 mt-1">Join the Academicia Document Authentication System</p>
        </div>

        <div className="bg-white rounded-card border border-[#E5E7EB] shadow-sm p-7">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="alert-error font-medium">{error}</div>}

            <div className="flex gap-2 p-1 bg-[#F3F4F6] rounded-lg">
              {['student', 'faculty'].map(r => (
                <button key={r} type="button" onClick={() => set({ role: r })}
                  className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${form.role === r ? 'bg-white text-[#667eea] shadow-sm' : 'text-[#9CA3AF] hover:text-[#4B5563]'}`}>
                  {r === 'student' ? <><User size={14} className="inline mr-1.5" />Student</> : <><IdCard size={14} className="inline mr-1.5" />Faculty</>}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="label"><User size={14} className="inline mr-1 text-[#9CA3AF]" /> Full Name</label>
                <input className="input" value={form.full_name} onChange={e => set({ full_name: e.target.value })} required placeholder="Enter your full name" />
              </div>
              <div className="sm:col-span-2">
                <label className="label"><Mail size={14} className="inline mr-1 text-[#9CA3AF]" /> Email</label>
                <input className="input" type="email" value={form.email} onChange={e => set({ email: e.target.value })} required placeholder="you@example.com" />
              </div>
              {form.role === 'student' && (
                <div className="sm:col-span-2">
                  <label className="label"><IdCard size={14} className="inline mr-1 text-[#9CA3AF]" /> Enrollment Number</label>
                  <input className="input" value={form.enrollment_number} onChange={e => set({ enrollment_number: e.target.value })} required placeholder="e.g. ENR2025001" />
                </div>
              )}
              {form.role === 'faculty' && (
                <div className="sm:col-span-2">
                  <label className="label"><IdCard size={14} className="inline mr-1 text-[#9CA3AF]" /> Employee ID</label>
                  <input className="input" value={form.employee_id} onChange={e => set({ employee_id: e.target.value })} required placeholder="e.g. FAC001" />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="label"><Lock size={14} className="inline mr-1 text-[#9CA3AF]" /> Password</label>
                <input className="input" type="password" value={form.password} onChange={e => set({ password: e.target.value })} required minLength={6} placeholder="Min. 6 characters" />
              </div>
              {form.role === 'faculty' && (
                <div className="sm:col-span-2">
                  <label className="label"><Building2 size={14} className="inline mr-1 text-[#9CA3AF]" /> Department</label>
                  <select className="select" value={form.department_id} onChange={e => set({ department_id: e.target.value })} required>
                    <option value="">Select your department</option>
                    {deps.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
              )}
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5 mt-2">
              {loading ? <Loader2 size={16} className="animate-spin" /> : null}
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <p className="text-center text-sm text-[#9CA3AF] mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-[#667eea] hover:text-[#764ba2] font-medium hover:underline">Sign In</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
