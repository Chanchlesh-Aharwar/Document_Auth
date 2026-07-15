import { useState, useEffect } from 'react'
import { getActivityLogs } from '../../api'
import { Activity, Search, ChevronLeft, ChevronRight, Filter, RotateCcw } from 'lucide-react'

const ACTION_OPTIONS = ['', 'LOGIN', 'UPLOAD', 'APPROVE', 'REJECT', 'SIGN']
const PER_PAGE = 20

export default function AdminLogs() {
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [actionFilter, setActionFilter] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const load = () => {
    setLoading(true)
    getActivityLogs({ page, per_page: PER_PAGE, action: actionFilter, user_id: userSearch, date_from: dateFrom, date_to: dateTo })
      .then(data => { setLogs(data.items || []); setTotal(data.total || 0) })
      .catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [page, actionFilter, userSearch, dateFrom, dateTo])

  const pages = Math.ceil(total / PER_PAGE)

  const clearFilters = () => {
    setActionFilter(''); setUserSearch(''); setDateFrom(''); setDateTo(''); setPage(1)
  }

  const hasFilters = actionFilter || userSearch || dateFrom || dateTo

  return (
    <div className="page-wrap">
      <div>
        <h1 className="section-title">Activity Logs</h1>
        <p className="text-sm text-[#9CA3AF] mt-1">System activity audit trail</p>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title flex items-center gap-2"><Filter size={15} /> Filters</h3>
          {hasFilters && <button onClick={clearFilters} className="btn-ghost btn-sm text-xs"><RotateCcw size={12} /> Clear</button>}
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="label text-xs mb-1">Action</label>
              <select className="select" value={actionFilter} onChange={e => { setActionFilter(e.target.value); setPage(1) }}>
                <option value="">All Actions</option>
                {ACTION_OPTIONS.filter(Boolean).map(a => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="label text-xs mb-1">User ID</label>
              <input className="input" placeholder="Filter by user ID..." value={userSearch} onChange={e => { setUserSearch(e.target.value); setPage(1) }} />
            </div>
            <div>
              <label className="label text-xs mb-1">From</label>
              <input type="date" className="input" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1) }} />
            </div>
            <div>
              <label className="label text-xs mb-1">To</label>
              <input type="date" className="input" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1) }} />
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Activity Logs <span className="text-sm font-normal text-[#9CA3AF]">({total})</span></h3>
        </div>
        <div className="card-body p-0">
          {loading ? (
            <div className="space-y-3 p-6">{[1,2,3,4].map(i => <div key={i} className="skeleton h-10 w-full rounded" />)}</div>
          ) : logs.length === 0 ? (
            <div className="empty-state p-8">
              <Activity size={48} className="empty-state-icon" />
              <p className="empty-state-text">No activity logs found.</p>
              {hasFilters && <button onClick={clearFilters} className="btn-ghost btn-sm mt-3">Clear Filters</button>}
            </div>
          ) : (
            <div className="table-wrap border-0 rounded-none">
              <table>
                <thead>
                  <tr>
                    <th className="table-header">Action</th>
                    <th className="table-header">User</th>
                    <th className="table-header">User ID</th>
                    <th className="table-header">Details</th>
                    <th className="table-header">Document</th>
                    <th className="table-header">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => (
                    <tr key={log.id}>
                      <td className="table-cell">
                        <span className={`badge ${log.action === 'LOGIN' ? 'badge-pending' : log.action === 'UPLOAD' ? 'badge-approved' : log.action === 'SIGN' ? 'badge-signed' : 'badge-rejected'}`}>
                          {log.action}
                        </span>
                      </td>
                      <td className="table-cell font-medium text-[#111827]">{log.user_name || '-'}</td>
                      <td className="table-cell font-mono text-xs text-[#9CA3AF]">{log.user_id ? log.user_id.slice(0, 8) + '...' : '-'}</td>
                      <td className="table-cell text-[#4B5563] max-w-xs truncate">{log.description || '-'}</td>
                      <td className="table-cell font-mono text-xs text-[#9CA3AF]">{log.document_id ? log.document_id.slice(0, 8) + '...' : '-'}</td>
                      <td className="table-cell text-[#9CA3AF] text-xs whitespace-nowrap">{log.created_at ? new Date(log.created_at).toLocaleString() : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pages > 1 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-[#E5E7EB]">
              <p className="text-xs text-[#9CA3AF]">Page {page} of {pages} ({total} total)</p>
              <div className="flex gap-1">
                <button onClick={() => setPage(p => Math.max(1, p-1))} disabled={page <= 1} className="pagination-btn"><ChevronLeft size={15} /></button>
                {Array.from({ length: Math.min(pages, 5) }, (_, i) => {
                  const n = Math.max(1, Math.min(page - 2, pages - 4)) + i
                  if (n > pages) return null
                  return <button key={n} onClick={() => setPage(n)} className={`pagination-btn ${n === page ? 'active' : ''}`}>{n}</button>
                })}
                <button onClick={() => setPage(p => Math.min(pages, p+1))} disabled={page >= pages} className="pagination-btn"><ChevronRight size={15} /></button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
