import { useState, useEffect } from 'react'
import { useAuth } from '../../context/AuthContext'
import { getAdminDashboard, archiveExpired } from '../../api'
import { useNavigate } from 'react-router-dom'
import { 
  GraduationCap, Users, Building2, FileText, Clock, ClipboardCheck,
  Activity, BarChart3, PieChart, Archive,
  AlertTriangle, Loader2
} from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RPieChart, Pie, Cell } from 'recharts'

const COLORS = ['#667eea', '#7c5cbf', '#9b6fc0', '#a78bfa', '#818cf8', '#764ba2']

export default function AdminDashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [archiving, setArchiving] = useState(false)

  useEffect(() => {
    if (!user) return
    if (user.role === 'admin') {
      getAdminDashboard().then(setData).catch(() => {}).finally(() => setLoading(false))
    } else setLoading(false)
  }, [user])

  const handleArchive = async () => {
    setArchiving(true)
    try { await archiveExpired(); getAdminDashboard().then(setData) } catch (e) { alert(e.message) }
    setArchiving(false)
  }

  if (!user) return null

  if (user.role !== 'admin') {
    return (
      <div className="page-wrap">
        <div className="card p-6">
          <h1 className="section-title">Welcome, {user.full_name || user.email}</h1>
          <p className="text-sm text-[#9CA3AF] mt-1">Use the sidebar to navigate to your role-specific pages.</p>
        </div>
      </div>
    )
  }

  if (loading) return (
    <div className="page-wrap">
      <div className="skeleton h-24 w-full rounded-card" />
      <div className="grid grid-cols-4 gap-4">{[1,2,3,4].map(i => <div key={i} className="skeleton h-24 rounded-card" />)}</div>
    </div>
  )

  const stats = [
    { label: 'Total Students', value: data?.total_students || 0, icon: GraduationCap, key: 'total_students', link: '/admin/students' },
    { label: 'Total Faculty', value: data?.total_faculty || 0, icon: Users, key: 'total_faculty', link: '/admin/faculty' },
    { label: 'Departments', value: data?.total_departments || 0, icon: Building2, key: 'total_departments', link: '/admin/departments' },
    { label: 'Total Documents', value: data?.total_documents || 0, icon: FileText, key: 'total_documents' },
    { label: 'Pending', value: data?.pending || 0, icon: Clock, key: 'pending' },
    { label: 'Signed', value: data?.signed || 0, icon: ClipboardCheck, key: 'signed' },
    { label: 'Expiring Soon', value: data?.expiring_soon || 0, icon: AlertTriangle, key: 'expiring_soon' },
    { label: 'Archived', value: data?.archived || 0, icon: Archive, key: 'archived' },
  ]

  const deptData = data?.department_docs?.map(d => ({ name: d.name, docs: d.count })) || []
  const statusData = [
    { name: 'Pending', value: data?.pending || 0 },
    { name: 'Approved', value: data?.approved || 0 },
    { name: 'Signed', value: data?.signed || 0 },
    { name: 'Rejected', value: data?.rejected || 0 },
  ].filter(d => d.value > 0)

  return (
    <div className="page-wrap">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="section-title">Admin Dashboard</h1>
          <p className="section-desc mt-1">System overview and management</p>
        </div>
        <BarChart3 size={24} className="text-[#9CA3AF]" />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {stats.map(s => {
          const Icon = s.icon
          return (
            <div key={s.label} className="stat-card cursor-pointer" onClick={() => s.link && navigate(s.link)}>
              <div className="flex items-center justify-between mb-3">
                <span className="stat-label">{s.label}</span>
                <div className="w-9 h-9 rounded-lg bg-[#E8F5E9] flex items-center justify-center">
                  <Icon size={18} className="text-[#111827]" />
                </div>
              </div>
              <p className="stat-value">{data?.[s.key] ?? 0}</p>
            </div>
          )
        })}
      </div>

      {/* Archive Warning */}
      {data?.expiring_soon > 0 && (
        <div className="alert-warning flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle size={20} />
            <div>
              <p className="font-medium">{data.expiring_soon} document(s) expiring within 30 days</p>
              <p className="text-xs mt-0.5">Signed documents are auto-archived after 365 days</p>
            </div>
          </div>
          <button onClick={handleArchive} disabled={archiving} className="btn-primary btn-sm">
            {archiving ? <Loader2 size={14} className="animate-spin" /> : <Archive size={14} />}
            {archiving ? 'Archiving...' : 'Archive Expired'}
          </button>
        </div>
      )}

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Department-wise Documents</h3>
          </div>
          <div className="card-body">
            {deptData.length === 0 ? (
              <div className="empty-state"><BarChart3 size={40} className="empty-state-icon" /><p className="empty-state-text">No data yet</p></div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={deptData} margin={{ top: 5, right: 5, bottom: 20, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.5)' }} angle={-20} textAnchor="end" />
                  <YAxis tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.5)' }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 16, border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 4px 12px rgba(0,0,0,0.06)' }} />
                  <Bar dataKey="docs" fill="#667eea" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">Document Status Distribution</h3>
          </div>
          <div className="card-body">
            {statusData.length === 0 ? (
              <div className="empty-state"><PieChart size={40} className="empty-state-icon" /><p className="empty-state-text">No data yet</p></div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <RPieChart>
                  <Pie data={statusData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={4} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {statusData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 16, border: '1px solid rgba(255,255,255,0.1)' }} />
                </RPieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Activity</h3>
          <Activity size={18} className="text-[#9CA3AF]" />
        </div>
        <div className="card-body p-0">
          {(!data?.recent_activities || data.recent_activities.length === 0) ? (
            <div className="empty-state p-6"><Activity size={32} className="empty-state-icon" /><p className="empty-state-text">No recent activity</p></div>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {data.recent_activities.slice(0, 8).map((log, i) => (
                <div key={i} className="flex items-center gap-3 px-6 py-3.5 hover:bg-[#F9FAFB] transition-colors">
                  <div className="w-2 h-2 rounded-full bg-[#667eea] shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-[#4B5563]">{log.description || log.action}</p>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">{log.time ? new Date(log.time).toLocaleString() : ''}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
