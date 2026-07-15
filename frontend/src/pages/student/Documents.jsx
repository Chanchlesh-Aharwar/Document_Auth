import { useState, useEffect } from 'react'
import { getStudentDocuments, downloadSignedPdf } from '../../api'
import { FileText, Search, Download } from 'lucide-react'

const filters = ['all', 'pending', 'approved', 'signed', 'rejected']

export default function StudentDocuments() {
  const [docs, setDocs] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    getStudentDocuments().then(setDocs).catch(() => {}).finally(() => setLoading(false))
  }, [])

  const filtered = docs.filter(d => (filter === 'all' || d.status?.toLowerCase() === filter) && (!search || d.document_name?.toLowerCase().includes(search.toLowerCase()) || d.document_type?.toLowerCase().includes(search.toLowerCase())))

  return (
    <div className="page-wrap">
      <div><h1 className="section-title">My Documents</h1><p className="text-sm text-[#4B5563] mt-1">Track all your submitted documents</p></div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">All Documents <span className="text-sm font-normal text-[#9CA3AF]">({filtered.length})</span></h3>
          <div className="flex gap-2 items-center">
            <div className="flex gap-1.5 flex-wrap">
              {filters.map(s => (
                <button key={s} onClick={() => setFilter(s)}
                  className={`filter-btn ${filter === s ? 'active' : ''}`}>
                  {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
            <div className="relative w-48">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
              <input className="input pl-9" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="card-body p-0">
          {loading ? (
            <div className="space-y-3 p-6">{[1,2,3,4].map(i => <div key={i} className="skeleton h-12 w-full rounded" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="empty-state p-8">
              <FileText size={48} className="empty-state-icon" />
              <p className="empty-state-text">{docs.length === 0 ? 'No documents uploaded yet.' : 'No documents match your search.'}</p>
            </div>
          ) : (
            <div className="table-wrap border-0 rounded-none">
              <table>
                <thead>
                  <tr>
                    {['Title', 'Type', 'Faculty', 'Status', 'Submitted', 'Signed PDF'].map(h => (
                      <th key={h} className="table-header">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(doc => (
                    <tr key={doc.id}>
                      <td className="table-cell font-medium text-[#111827]">{doc.document_name}</td>
                      <td className="table-cell text-[#4B5563]">{doc.document_type || '-'}</td>
                      <td className="table-cell text-[#4B5563]">{doc.assigned_to || 'Unassigned'}</td>
                      <td className="table-cell">
                        <span className={`badge ${doc.status?.toLowerCase() === 'pending' ? 'badge-pending' : doc.status?.toLowerCase() === 'approved' ? 'badge-approved' : doc.status?.toLowerCase() === 'signed' ? 'badge-signed' : 'badge-rejected'}`}>
                          {doc.status}
                        </span>
                      </td>
                      <td className="table-cell text-[#9CA3AF] text-sm">{new Date(doc.created_at).toLocaleDateString()}</td>
                      <td className="table-cell">
                        {doc.status?.toLowerCase() === 'signed' && doc.signed_pdf ? (
                          <button onClick={() => downloadSignedPdf(doc.id).then(blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `signed_${doc.document_name || doc.id}.pdf`; a.click() })} className="btn-ghost btn-sm text-[#111827]">
                            <Download size={14} /> Download
                          </button>
                        ) : <span className="text-xs text-[#9CA3AF]">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
