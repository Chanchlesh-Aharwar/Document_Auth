import { useState, useEffect } from 'react'
import { getStudentDocuments } from '../../api'
import { useNavigate } from 'react-router-dom'
import { FileText, Clock, CheckCircle2, XCircle, Upload, ArrowRight } from 'lucide-react'

export default function StudentDashboard() {
  const navigate = useNavigate()
  const [docs, setDocs] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getStudentDocuments().then(data => setDocs(data.items || data || [])).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const stats = [
    { label: 'Total Documents', value: docs.length, icon: FileText },
    { label: 'Pending', value: docs.filter(d => d.status?.toLowerCase() === 'pending').length, icon: Clock },
    { label: 'Approved', value: docs.filter(d => d.status?.toLowerCase() === 'approved').length, icon: CheckCircle2 },
    { label: 'Signed', value: docs.filter(d => d.status?.toLowerCase() === 'signed').length, icon: XCircle },
  ]

  const recent = docs.slice(0, 5)

  return (
    <div className="page-wrap">
      <div className="card p-6">
        <h1 className="section-title">Student Dashboard</h1>
        <p className="section-desc mt-1">Track your document requests and approvals</p>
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
                <div className="w-9 h-9 rounded-lg bg-[#E8F5E9] flex items-center justify-center">
                  <Icon size={18} className="text-[#111827]" />
                </div>
              </div>
              <p className="stat-value">{s.value}</p>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button onClick={() => navigate('/student/upload')} className="btn-primary btn-lg justify-start">
          <Upload size={20} />
          <span className="text-left"><span className="block">Upload New Document</span><span className="block text-xs font-normal opacity-80">Submit a document for review</span></span>
          <ArrowRight size={18} className="ml-auto" />
        </button>
        <button onClick={() => navigate('/student/documents')} className="btn-secondary btn-lg justify-start">
          <FileText size={20} />
          <span className="text-left"><span className="block">View My Documents</span><span className="block text-xs font-normal opacity-80">Track all your submissions</span></span>
          <ArrowRight size={18} className="ml-auto" />
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Recent Documents</h3>
          <button onClick={() => navigate('/student/documents')} className="btn-ghost btn-sm text-xs">View All</button>
        </div>
        <div className="card-body p-0">
          {loading ? (
            <div className="space-y-3 p-6">{[1,2,3].map(i => <div key={i} className="skeleton h-12 w-full" />)}</div>
          ) : recent.length === 0 ? (
            <div className="empty-state p-6">
              <FileText size={32} className="empty-state-icon" />
              <p className="empty-state-text">No documents yet.</p>
              <button onClick={() => navigate('/student/upload')} className="btn-primary btn-sm mt-3">Upload Your First Document</button>
            </div>
          ) : (
            <div className="divide-y divide-[#E5E7EB]">
              {recent.map(doc => (
                <div key={doc.id} className="flex items-center gap-4 px-6 py-3.5 hover:bg-[#F9FAFB] transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-[#F9FAFB] flex items-center justify-center shrink-0">
                    <FileText size={16} className="text-[#4B5563]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#111827] truncate">{doc.document_name}</p>
                    <p className="text-xs text-[#9CA3AF] mt-0.5">{doc.document_type || 'Document'} &middot; {new Date(doc.created_at).toLocaleDateString()}</p>
                  </div>
                  <span className={`badge ${doc.status === 'pending' ? 'badge-pending' : doc.status === 'approved' ? 'badge-approved' : doc.status === 'signed' ? 'badge-signed' : 'badge-rejected'}`}>
                    {doc.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
