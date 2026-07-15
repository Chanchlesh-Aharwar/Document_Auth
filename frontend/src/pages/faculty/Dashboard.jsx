import { useState, useEffect } from 'react'
import { getFacultyDashboard } from '../../api'
import { ClipboardCheck, Clock, CheckCircle2, XCircle, FileText } from 'lucide-react'

export default function FacultyDashboard() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getFacultyDashboard().then(setData).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const stats = [
    { label: 'Pending Review', value: data?.pending || 0, icon: Clock, color: 'text-[#F9A825]', bg: 'bg-[#FFF8E1]' },
    { label: 'Approved', value: data?.approved || 0, icon: CheckCircle2, color: 'text-[#2E7D32]', bg: 'bg-[#E8F5E9]' },
    { label: 'Signed', value: data?.signed || 0, icon: ClipboardCheck, color: 'text-[#1976D2]', bg: 'bg-[#E3F2FD]' },
    { label: 'Rejected', value: data?.rejected || 0, icon: XCircle, color: 'text-[#D32F2F]', bg: 'bg-[#FDECEC]' },
  ]

  return (
    <div className="page-wrap">
      <div className="card p-6">
        <h1 className="text-xl font-heading font-bold text-[#111827]">Faculty Dashboard</h1>
        <p className="text-sm text-[#9CA3AF] mt-1">Review and manage student document requests</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {loading ? [1,2,3,4].map(i => (
          <div key={i} className="stat-card"><div className="skeleton h-20 w-full" /></div>
        )) : stats.map(s => {
          const Icon = s.icon
          return (
            <div key={s.label} className="stat-card">
              <div className="flex items-center justify-between mb-3">
                <span className="stat-label">{s.label}</span>
                <div className={`w-9 h-9 rounded-lg ${s.bg} flex items-center justify-center`}>
                  <Icon size={18} className={s.color} />
                </div>
              </div>
              <p className="stat-value">{s.value}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
