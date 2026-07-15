import { useState, useEffect, useCallback } from 'react'
import {
  getAdminDocuments, getAdminDocument, deleteAdminDocument,
  bulkDeleteAdminDocuments, exportAdminDocuments,
  getDepartments, getCourses, getFaculty, getDocumentTypes,
  getDocumentUrl
} from '../../api'
import {
  FileText, Search, Download, Trash2, Eye, X, ChevronLeft, ChevronRight,
  Loader2, Filter, DownloadCloud, CheckSquare, Square, AlertTriangle,
  FileSpreadsheet, SlidersHorizontal
} from 'lucide-react'


const STATUSES = ['PENDING', 'APPROVED', 'REJECTED', 'SIGNED']
const PAGE_SIZES = [25, 50, 100]

const statusColor = (s) => {
  switch (s) {
    case 'PENDING': return 'bg-amber-100 text-amber-800'
    case 'APPROVED': return 'bg-blue-100 text-blue-800'
    case 'REJECTED': return 'bg-red-100 text-red-800'
    case 'SIGNED': return 'bg-green-100 text-green-800'
    default: return 'bg-gray-100 text-gray-800'
  }
}

function StatsCard({ label, value, icon: Icon, color }) {
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between mb-2">
        <span className="stat-label">{label}</span>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color || 'bg-[#F3F4F6]'}`}>
          <Icon size={18} className="text-[#111827]" />
        </div>
      </div>
      <p className="stat-value">{value ?? 0}</p>
    </div>
  )
}

export default function AdminDocuments() {
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [stats, setStats] = useState({})
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(25)
  const [sortBy, setSortBy] = useState('created_at')
  const [sortOrder, setSortOrder] = useState('desc')
  const [showFilters, setShowFilters] = useState(false)

  const [filterDept, setFilterDept] = useState('')
  const [filterCourse, setFilterCourse] = useState('')
  const [filterFaculty, setFilterFaculty] = useState('')
  const [filterDocType, setFilterDocType] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterDateFrom, setFilterDateFrom] = useState('')
  const [filterDateTo, setFilterDateTo] = useState('')
  const [filterExpiry, setFilterExpiry] = useState('')

  const [deps, setDeps] = useState([])
  const [courses, setCourses] = useState([])
  const [faculties, setFaculties] = useState([])
  const [docTypes, setDocTypes] = useState([])

  const [selected, setSelected] = useState(new Set())
  const [selectAll, setSelectAll] = useState(false)
  const [bulkDeleting, setBulkDeleting] = useState(false)

  const [viewModal, setViewModal] = useState(null)
  const [viewData, setViewData] = useState(null)
  const [viewLoading, setViewLoading] = useState(false)
  const [deleteId, setDeleteId] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const totalPages = Math.ceil(total / perPage)

  useEffect(() => {
    getDepartments().then(setDeps).catch(() => {})
    getCourses().then(setCourses).catch(() => {})
    getFaculty().then(setFaculties).catch(() => {})
    getDocumentTypes().then(setDocTypes).catch(() => {})
  }, [])

  const buildParams = useCallback(() => {
    const p = { page, per_page: perPage, sort_by: sortBy, sort_order: sortOrder }
    if (search) p.search = search
    if (filterDept) p.department_id = filterDept
    if (filterCourse) p.course_id = filterCourse
    if (filterFaculty) p.faculty_id = filterFaculty
    if (filterDocType) p.document_type_id = filterDocType
    if (filterStatus) p.status = filterStatus
    if (filterDateFrom) p.date_from = filterDateFrom
    if (filterDateTo) p.date_to = filterDateTo
    if (filterExpiry) p.expiry_status = filterExpiry
    return p
  }, [page, perPage, sortBy, sortOrder, search, filterDept, filterCourse,
      filterFaculty, filterDocType, filterStatus, filterDateFrom, filterDateTo, filterExpiry])

  const load = useCallback(() => {
    setLoading(true)
    getAdminDocuments(buildParams())
      .then(r => {
        setItems(r.items || [])
        setTotal(r.total || 0)
        setStats(r.stats || {})
        setSelected(new Set())
        setSelectAll(false)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [buildParams])

  useEffect(() => { load() }, [load])

  const handleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(o => o === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortOrder('desc')
    }
    setPage(1)
  }

  const SortIcon = ({ field }) => {
    if (sortBy !== field) return <span className="text-[#D1D5DB] ml-1">↕</span>
    return <span className="text-[#667eea] ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>
  }

  const toggleSelect = (id) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (selectAll) {
      setSelected(new Set())
      setSelectAll(false)
    } else {
      setSelected(new Set(items.map(i => i.id)))
      setSelectAll(true)
    }
  }

  const handleBulkDelete = async () => {
    if (selected.size === 0) return
    if (!confirm(`Delete ${selected.size} selected document(s)? This action cannot be undone.`)) return
    setBulkDeleting(true)
    try {
      await bulkDeleteAdminDocuments([...selected])
      setSelected(new Set())
      setSelectAll(false)
      load()
    } catch (e) { alert(e.message) }
    setBulkDeleting(false)
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this document? This action cannot be undone.')) return
    setDeleteId(id)
    setDeleting(true)
    try {
      await deleteAdminDocument(id)
      setDeleteId(null)
      load()
    } catch (e) { alert(e.message) }
    setDeleting(false)
  }

  const handleView = async (id) => {
    setViewModal(id)
    setViewData(null)
    setViewLoading(true)
    try {
      const data = await getAdminDocument(id)
      setViewData(data)
    } catch (e) { alert(e.message) }
    setViewLoading(false)
  }

  const handleExport = async (fmt) => {
    try {
      const blob = await exportAdminDocuments({ ...buildParams(), format: fmt })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `documents_export.${fmt}`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) { alert(e.message) }
  }

  const checkDocUrl = (docId) => {
    return getDocumentUrl(docId)
  }

  const clearFilters = () => {
    setFilterDept('')
    setFilterCourse('')
    setFilterFaculty('')
    setFilterDocType('')
    setFilterStatus('')
    setFilterDateFrom('')
    setFilterDateTo('')
    setFilterExpiry('')
    setSearch('')
    setPage(1)
  }

  const hasActiveFilters = filterDept || filterCourse || filterFaculty || filterDocType ||
    filterStatus || filterDateFrom || filterDateTo || filterExpiry || search

  const selectedDeptCourses = courses.filter(c =>
    c.departments?.some(d => d.id === filterDept) || !filterDept
  )

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="section-title">Document Management</h1>
          <p className="text-sm text-[#9CA3AF] mt-1">View and manage all uploaded documents</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`btn-secondary btn-sm ${showFilters ? 'ring-2 ring-[#667eea]' : ''}`}
            >
              <SlidersHorizontal size={14} />
              Filters
              {hasActiveFilters && <span className="ml-1 w-2 h-2 rounded-full bg-[#667eea]" />}
            </button>
          </div>
          <div className="relative group">
            <button className="btn-primary btn-sm">
              <DownloadCloud size={14} />
              Export
            </button>
            <div className="absolute right-0 top-full mt-1 w-36 bg-white rounded-card shadow-lg border border-[#E5E7EB] opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
              <button onClick={() => handleExport('csv')} className="w-full text-left px-4 py-2.5 text-sm text-[#4B5563] hover:bg-[#F9FAFB] flex items-center gap-2 rounded-t-card"><FileSpreadsheet size={14} /> Export CSV</button>
              <button onClick={() => handleExport('xlsx')} className="w-full text-left px-4 py-2.5 text-sm text-[#4B5563] hover:bg-[#F9FAFB] flex items-center gap-2"><FileSpreadsheet size={14} /> Export Excel</button>
            </div>
          </div>
        </div>
      </div>

      {showFilters && (
        <div className="card">
          <div className="card-header">
            <h3 className="card-title"><Filter size={15} className="text-[#667eea]" /> Filters</h3>
            <button onClick={clearFilters} className="btn-ghost btn-sm text-xs">Clear All</button>
          </div>
          <div className="card-body">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <div>
                <label className="label">Department</label>
                <select className="select" value={filterDept} onChange={e => { setFilterDept(e.target.value); setPage(1) }}>
                  <option value="">All Departments</option>
                  {deps.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Course</label>
                <select className="select" value={filterCourse} onChange={e => { setFilterCourse(e.target.value); setPage(1) }}>
                  <option value="">All Courses</option>
                  {selectedDeptCourses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Faculty</label>
                <select className="select" value={filterFaculty} onChange={e => { setFilterFaculty(e.target.value); setPage(1) }}>
                  <option value="">All Faculty</option>
                  {faculties.map(f => <option key={f.id || f.user_id} value={f.id || f.user_id}>{f.full_name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Document Type</label>
                <select className="select" value={filterDocType} onChange={e => { setFilterDocType(e.target.value); setPage(1) }}>
                  <option value="">All Types</option>
                  {docTypes.map(dt => <option key={dt.id} value={dt.id}>{dt.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Status</label>
                <select className="select" value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1) }}>
                  <option value="">All Statuses</option>
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Expiry Status</label>
                <select className="select" value={filterExpiry} onChange={e => { setFilterExpiry(e.target.value); setPage(1) }}>
                  <option value="">All</option>
                  <option value="active">Active</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
              <div>
                <label className="label">From Date</label>
                <input className="input" type="date" value={filterDateFrom} onChange={e => { setFilterDateFrom(e.target.value); setPage(1) }} />
              </div>
              <div>
                <label className="label">To Date</label>
                <input className="input" type="date" value={filterDateTo} onChange={e => { setFilterDateTo(e.target.value); setPage(1) }} />
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatsCard label="Total" value={stats.total} icon={FileText} color="bg-[#EDE9FE]" />
        <StatsCard label="Pending" value={stats.pending} icon={FileText} color="bg-[#FEF3C7]" />
        <StatsCard label="Approved" value={stats.approved} icon={FileText} color="bg-[#DBEAFE]" />
        <StatsCard label="Rejected" value={stats.rejected} icon={FileText} color="bg-[#FEE2E2]" />
        <StatsCard label="Signed" value={stats.signed} icon={FileText} color="bg-[#D1FAE5]" />
        <StatsCard label="Expired" value={stats.expired} icon={AlertTriangle} color="bg-[#FEE2E2]" />
      </div>

      <div className="card">
        <div className="card-header">
          <div className="flex items-center gap-3 flex-1">
            <h3 className="card-title text-sm">
              All Documents
              <span className="text-xs font-normal text-[#9CA3AF] ml-1.5">({total})</span>
            </h3>
            {selected.size > 0 && (
              <div className="flex items-center gap-2 ml-2 pl-3 border-l border-[#E5E7EB]">
                <span className="text-xs text-[#4B5563] font-medium">{selected.size} selected</span>
                <button onClick={handleBulkDelete} disabled={bulkDeleting}
                  className="btn-ghost btn-sm text-xs text-[#D32F2F] hover:bg-[#FDECEC] p-1.5">
                  {bulkDeleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                  Delete
                </button>
              </div>
            )}
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              className="input pl-9"
              placeholder="Search by name, enrollment, ID..."
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1) }}
            />
          </div>
        </div>
        <div className="card-body p-0">
          {loading ? (
            <div className="space-y-3 p-6">{[1,2,3,4,5].map(i => <div key={i} className="skeleton h-12 w-full rounded" />)}</div>
          ) : items.length === 0 ? (
            <div className="empty-state p-8">
              <FileText size={48} className="empty-state-icon" />
              <p className="empty-state-text">No documents found.</p>
              {hasActiveFilters && (
                <button onClick={clearFilters} className="btn-primary btn-sm mt-4">Clear Filters</button>
              )}
            </div>
          ) : (
            <div className="table-wrap border-0 rounded-none">
              <table>
                <thead>
                  <tr>
                    <th className="table-header w-10">
                      <button onClick={toggleSelectAll} className="p-0.5">
                        {selectAll ? <CheckSquare size={14} className="text-[#667eea]" /> : <Square size={14} className="text-[#9CA3AF]" />}
                      </button>
                    </th>
                    <th className="table-header">Doc ID</th>
                    <th className="table-header cursor-pointer select-none" onClick={() => handleSort('student_name')}>
                      Student <SortIcon field="student_name" />
                    </th>
                    <th className="table-header">Enrollment</th>
                    <th className="table-header cursor-pointer select-none" onClick={() => handleSort('department_name')}>
                      Dept <SortIcon field="department_name" />
                    </th>
                    <th className="table-header">Course</th>
                    <th className="table-header">Sem</th>
                    <th className="table-header">Faculty</th>
                    <th className="table-header">Type</th>
                    <th className="table-header cursor-pointer select-none" onClick={() => handleSort('created_at')}>
                      Upload Date <SortIcon field="created_at" />
                    </th>
                    <th className="table-header cursor-pointer select-none" onClick={() => handleSort('status')}>
                      Status <SortIcon field="status" />
                    </th>
                    <th className="table-header">Expiry</th>
                    <th className="table-header text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(doc => (
                    <tr key={doc.id} className={selected.has(doc.id) ? 'bg-[#F5F3FF]' : ''}>
                      <td className="table-cell">
                        <button onClick={() => toggleSelect(doc.id)} className="p-0.5">
                          {selected.has(doc.id)
                            ? <CheckSquare size={14} className="text-[#667eea]" />
                            : <Square size={14} className="text-[#9CA3AF]" />}
                        </button>
                      </td>
                      <td className="table-cell font-mono text-xs text-[#4B5563] max-w-[90px] truncate" title={doc.id}>{doc.id.slice(0, 8)}...</td>
                      <td className="table-cell font-medium text-[#111827]">{doc.student_name}</td>
                      <td className="table-cell font-mono text-xs text-[#4B5563]">{doc.enrollment_number || '-'}</td>
                      <td className="table-cell text-[#4B5563] text-xs">{doc.department_name || '-'}</td>
                      <td className="table-cell text-[#4B5563] text-xs">{doc.course_name || '-'}</td>
                      <td className="table-cell text-[#4B5563]">{doc.semester ? `Sem ${doc.semester}` : '-'}</td>
                      <td className="table-cell text-[#4B5563] text-xs">{doc.faculty_name || '-'}</td>
                      <td className="table-cell text-[#4B5563] text-xs">{doc.doc_type_name || '-'}</td>
                      <td className="table-cell text-xs text-[#9CA3AF]">{doc.created_at ? new Date(doc.created_at).toLocaleDateString() : '-'}</td>
                      <td className="table-cell">
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${statusColor(doc.status)}`}>
                          {doc.status}
                        </span>
                      </td>
                      <td className="table-cell text-xs text-[#9CA3AF]">
                        {doc.expiry_date ? (
                          <span className={new Date(doc.expiry_date) < new Date() ? 'text-[#D32F2F]' : ''}>
                            {new Date(doc.expiry_date).toLocaleDateString()}
                          </span>
                        ) : '-'}
                      </td>
                      <td className="table-cell text-right">
                        <div className="flex gap-1 justify-end">
                          <button onClick={() => handleView(doc.id)} className="btn-ghost btn-sm p-1.5" title="View">
                            <Eye size={14} />
                          </button>
                          <a
                            href={checkDocUrl(doc.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-ghost btn-sm p-1.5 inline-flex items-center"
                            title="Download"
                          >
                            <Download size={14} />
                          </a>
                          <button
                            onClick={() => handleDelete(doc.id)}
                            disabled={deleting && deleteId === doc.id}
                            className="btn-ghost btn-sm p-1.5 text-[#D32F2F] hover:bg-[#FDECEC]"
                            title="Delete"
                          >
                            {deleting && deleteId === doc.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-3 border-t border-[#E5E7EB] gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#9CA3AF]">Rows per page:</span>
              <select
                className="select text-xs py-1 w-20"
                value={perPage}
                onChange={e => { setPerPage(Number(e.target.value)); setPage(1) }}
              >
                {PAGE_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              <span className="text-xs text-[#9CA3AF] ml-2">
                {total > 0 ? `${(page - 1) * perPage + 1}-${Math.min(page * perPage, total)} of ${total}` : '0 documents'}
              </span>
            </div>
            {totalPages > 1 && (
              <div className="flex gap-1">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="pagination-btn">
                  <ChevronLeft size={15} />
                </button>
                {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => {
                  let pageNum
                  if (totalPages <= 10) {
                    pageNum = i + 1
                  } else if (page <= 5) {
                    pageNum = i + 1
                  } else if (page >= totalPages - 4) {
                    pageNum = totalPages - 9 + i
                  } else {
                    pageNum = page - 5 + i
                  }
                  return (
                    <button key={pageNum} onClick={() => setPage(pageNum)}
                      className={`pagination-btn ${pageNum === page ? 'active' : ''}`}>
                      {pageNum}
                    </button>
                  )
                })}
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="pagination-btn">
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {viewModal && (
        <div className="modal-overlay" onClick={() => { setViewModal(null); setViewData(null) }}>
          <div className="modal-content max-w-4xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5 sticky top-0 bg-white pt-0 pb-3 border-b border-[#E5E7EB] -mx-6 px-6">
              <div>
                <h3 className="modal-title">Document Details</h3>
                <p className="text-sm text-[#9CA3AF] mt-0.5">Document ID: {viewModal}</p>
              </div>
              <button onClick={() => { setViewModal(null); setViewData(null) }} className="p-1.5 rounded-lg text-[#9CA3AF] hover:bg-[#F9FAFB] transition-colors">
                <X size={18} />
              </button>
            </div>

            {viewLoading ? (
              <div className="space-y-4 p-4">
                {[1,2,3,4].map(i => <div key={i} className="skeleton h-16 w-full rounded" />)}
              </div>
            ) : viewData ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div className="card">
                      <div className="card-header"><h4 className="card-title text-sm">Document Info</h4></div>
                      <div className="card-body text-sm space-y-2">
                        <div className="flex justify-between"><span className="text-[#9CA3AF]">Name</span><span className="text-[#111827] font-medium">{viewData.document_name}</span></div>
                        <div className="flex justify-between"><span className="text-[#9CA3AF]">Type</span><span>{viewData.document_type}</span></div>
                        <div className="flex justify-between"><span className="text-[#9CA3AF]">Status</span><span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${statusColor(viewData.status)}`}>{viewData.status}</span></div>
                        <div className="flex justify-between"><span className="text-[#9CA3AF]">Department</span><span>{viewData.department || '-'}</span></div>
                        <div className="flex justify-between"><span className="text-[#9CA3AF]">Uploaded</span><span>{viewData.created_at ? new Date(viewData.created_at).toLocaleString() : '-'}</span></div>
                        <div className="flex justify-between"><span className="text-[#9CA3AF]">Expiry</span><span className={viewData.expiry_date && new Date(viewData.expiry_date) < new Date() ? 'text-[#D32F2F]' : ''}>
                          {viewData.expiry_date ? new Date(viewData.expiry_date).toLocaleDateString() : 'N/A'}
                        </span></div>
                        {viewData.rejection_reason && (
                          <div className="flex justify-between"><span className="text-[#9CA3AF]">Rejection Reason</span><span className="text-[#D32F2F] max-w-[200px] text-right">{viewData.rejection_reason}</span></div>
                        )}
                      </div>
                    </div>
                    <div className="card">
                      <div className="card-header"><h4 className="card-title text-sm">Student Details</h4></div>
                      <div className="card-body text-sm space-y-2">
                        {viewData.student ? (
                          <>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Name</span><span className="text-[#111827] font-medium">{viewData.student.name}</span></div>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Enrollment</span><span className="font-mono text-xs">{viewData.student.enrollment}</span></div>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Email</span><span>{viewData.student.email || '-'}</span></div>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Course</span><span>{viewData.student.course || '-'}</span></div>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Semester</span><span>{viewData.student.semester ? `Sem ${viewData.student.semester}` : '-'}</span></div>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Department</span><span>{viewData.student.department || '-'}</span></div>
                          </>
                        ) : <p className="text-[#9CA3AF] text-xs">No student data</p>}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div className="card">
                      <div className="card-header"><h4 className="card-title text-sm">Faculty Details</h4></div>
                      <div className="card-body text-sm space-y-2">
                        {viewData.faculty ? (
                          <>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Name</span><span className="text-[#111827] font-medium">{viewData.faculty.name}</span></div>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Employee ID</span><span className="font-mono text-xs">{viewData.faculty.employee_id || '-'}</span></div>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Designation</span><span>{viewData.faculty.designation || '-'}</span></div>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Department</span><span>{viewData.faculty.department || '-'}</span></div>
                          </>
                        ) : <p className="text-[#9CA3AF] text-xs">No faculty assigned</p>}
                      </div>
                    </div>
                    <div className="card">
                      <div className="card-header"><h4 className="card-title text-sm">QR / Verification</h4></div>
                      <div className="card-body text-sm space-y-2">
                        {viewData.verification_url ? (
                          <>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">Verification ID</span><span className="font-mono text-xs">{viewData.verification_id}</span></div>
                            <div className="flex justify-between"><span className="text-[#9CA3AF]">QR Position</span><span>{viewData.qr_position_x != null ? `X: ${viewData.qr_position_x}, Y: ${viewData.qr_position_y} (Page ${viewData.qr_page}, Size ${viewData.qr_size})` : 'Not placed'}</span></div>
                            <div>
                              <span className="text-[#9CA3AF] block mb-1">Verification URL</span>
                              <a href={viewData.verification_url} target="_blank" rel="noopener noreferrer"
                                className="text-xs text-[#667eea] hover:underline break-all block">
                                {viewData.verification_url}
                              </a>
                            </div>
                          </>
                        ) : <p className="text-[#9CA3AF] text-xs">Document not yet signed / QR not generated</p>}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="card">
                  <div className="card-header"><h4 className="card-title text-sm">Approval History</h4></div>
                  <div className="card-body p-0">
                    {(!viewData.approvals || viewData.approvals.length === 0) ? (
                      <div className="empty-state p-6"><p className="text-xs text-[#9CA3AF]">No approvals yet</p></div>
                    ) : (
                      <div className="divide-y divide-[#E5E7EB]">
                        {viewData.approvals.map((a, i) => (
                          <div key={a.id} className="flex items-start gap-3 px-6 py-3.5">
                            <div className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                              a.action === 'APPROVED' || a.action === 'SIGNED' ? 'bg-green-500' :
                              a.action === 'REJECTED' ? 'bg-red-500' : 'bg-amber-500'
                            }`} />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-[#4B5563]">
                                <span className="font-medium text-[#111827]">{a.by}</span>
                                {' '}{a.action === 'APPROVED' ? 'approved' : a.action === 'REJECTED' ? 'rejected' : a.action === 'SIGNED' ? 'signed' : a.action.toLowerCase()}
                              </p>
                              {a.comment && <p className="text-xs text-[#9CA3AF] mt-0.5">{a.comment}</p>}
                              <p className="text-xs text-[#9CA3AF] mt-0.5">{a.created_at ? new Date(a.created_at).toLocaleString() : ''}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {(viewData.file_path || viewData.signed_pdf_path) && (
                  <div className="card">
                    <div className="card-header">
                      <h4 className="card-title text-sm">Document Preview</h4>
                      <a href={checkDocUrl(viewModal)} target="_blank" rel="noopener noreferrer" className="btn-primary btn-sm">
                        <Download size={14} /> Open PDF
                      </a>
                    </div>
                    <div className="card-body p-0 h-[400px]">
                      <iframe
                        src={checkDocUrl(viewModal)}
                        className="w-full h-full border-0 rounded-b-card"
                        title="Document Preview"
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  )
}
