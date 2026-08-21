import { useState, useEffect, useCallback } from 'react'
import { getStudents, createStudent, updateStudent, deleteStudent, getDepartments, getCourses, bulkImportStudents, resendActivation } from '../../api'
import { Search, Plus, Upload, Edit3, Trash2, GraduationCap, ChevronLeft, ChevronRight, Loader2, X, Check, Copy, Mail, AlertTriangle } from 'lucide-react'

const PAGE_SIZE = 10

export default function AdminStudents() {
  const [students, setStudents] = useState([])
  const [deps, setDeps] = useState([])
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ full_name: '', email: '', enrollment_number: '', department_id: '', course_id: '', semester: '1', section: '', mobile: '', address: '', admission_year: new Date().getFullYear().toString() })
  const [editId, setEditId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [importFile, setImportFile] = useState(null)
  const [newToken, setNewToken] = useState(null)
  const [copied, setCopied] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    Promise.all([getStudents({ search }), getDepartments()])
      .then(([s, d]) => { setStudents(s.items || s); setDeps(d) }).catch(() => {}).finally(() => setLoading(false))
  }, [search])

  useEffect(() => { load() }, [load])

  useEffect(() => { getCourses().then(setCourses).catch(() => {}) }, [])

  const selectedCourse = courses.find(c => c.id === form.course_id)
  const courseDeptIds = (selectedCourse?.departments || []).map(d => d.id)
  const filteredDeps = form.course_id ? deps.filter(d => courseDeptIds.includes(d.id)) : deps
  const pages = Math.ceil(students.length / PAGE_SIZE)
  const paginated = students.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const openAdd = () => {
    setModal('add')
    setForm({ full_name: '', email: '', enrollment_number: '', department_id: '', course_id: '', semester: '1', section: '', mobile: '', address: '', admission_year: new Date().getFullYear().toString() })
    setEditId(null)
  }
  const openEdit = s => {
    setModal('add')
    setEditId(s.id || s.user_id)
    setForm({
      full_name: s.full_name,
      email: s.email || '',
      enrollment_number: s.enrollment_number,
      department_id: s.department_id || '',
      course_id: s.course_id || '',
      semester: String(s.semester || 1),
      section: s.section || '',
      mobile: s.mobile || '',
      address: s.address || '',
      admission_year: String(s.admission_year || new Date().getFullYear())
    })
  }

  const handleCourseChange = (courseId) => {
    const course = courses.find(c => c.id === courseId)
    const deptIds = (course?.departments || []).map(d => d.id)
    setForm(p => ({
      ...p,
      course_id: courseId,
      department_id: deptIds.length === 1 ? deptIds[0] : (deptIds.includes(p.department_id) ? p.department_id : '')
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      if (editId) {
        const data = {
          full_name: form.full_name, email: form.email, semester: form.semester,
          section: form.section, mobile: form.mobile, address: form.address,
          admission_year: form.admission_year, course_id: form.course_id,
          department_id: form.department_id
        }
        await updateStudent(editId, data)
      } else {
        const res = await createStudent(form)
        if (res.activation_token) { setNewToken(res); setCopied(false) }
      }
      setModal(null); load()
    } catch (e) { alert(e.message) }
    setSaving(false)
  }

  const handleDelete = async id => {
    if (!confirm('Delete this student? This will deactivate their account.')) return
    try { await deleteStudent(id); load() } catch (e) { alert(e.message) }
  }

  const handleImport = async () => {
    if (!importFile) return
    try { await bulkImportStudents(importFile); setShowImport(false); setImportFile(null); load() } catch (e) { alert(e.message) }
  }

  const handleResend = async id => {
    if (!confirm('Resend the activation email to this student?')) return
    try {
      const res = await resendActivation(id)
      alert(res.message || 'Activation email resent')
    } catch (e) { alert(e.message) }
  }

  const statusBadge = (status) => {
    const s = (status || 'PENDING').toUpperCase()
    const styles = s === 'ACTIVE' ? 'bg-[#E8F5E9] text-[#2E7D32]' : s === 'DISABLED' || s === 'INACTIVE' ? 'bg-[#FDECEC] text-[#D32F2F]' : 'bg-[#FFF8E1] text-[#F57F17]'
    return <span className={`px-2 py-0.5 rounded text-xs font-semibold ${styles}`}>{s.charAt(0) + s.slice(1).toLowerCase()}</span>
  }

  const activationBadge = (s) => {
    const activated = s?.activation_status === 'ACTIVATED'
    return <span className={`px-2 py-0.5 rounded text-xs font-semibold ${activated ? 'bg-[#E8F5E9] text-[#2E7D32]' : 'bg-[#FFF8E1] text-[#F57F17]'}`}>{activated ? 'Activated' : 'Pending'}</span>
  }

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="section-title">Students</h1><p className="text-sm text-[#9CA3AF] mt-1">Manage student accounts</p></div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => setShowImport(true)}><Upload size={15} /> Import CSV</button>
          <button className="btn-primary" onClick={openAdd}><Plus size={15} /> Add Student</button>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">All Students <span className="text-sm font-normal text-[#9CA3AF]">({students.length})</span></h3>
          <div className="relative w-full sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <input className="input pl-9" placeholder="Search by name, email, enrollment..." value={search} onChange={e => { setSearch(e.target.value); setPage(0) }} />
          </div>
        </div>
        <div className="card-body p-0">
          {loading ? <div className="space-y-3 p-6">{[1,2,3,4,5].map(i => <div key={i} className="skeleton h-12 w-full rounded" />)}</div>
          : students.length === 0 ? (
            <div className="empty-state p-8">
              <GraduationCap size={48} className="empty-state-icon" />
              <p className="empty-state-text">No students found.</p>
              <button onClick={openAdd} className="btn-primary btn-sm mt-4">Add First Student</button>
            </div>
          ) : (
            <div className="table-wrap border-0 rounded-none">
              <table>
                <thead><tr><th className="table-header">Name</th><th className="table-header">Enrollment</th><th className="table-header">Email</th><th className="table-header">Department</th><th className="table-header">Status</th><th className="table-header">Activation</th><th className="table-header text-right">Actions</th></tr></thead>
                <tbody>
                  {paginated.map(s => (
                    <tr key={s.id || s.user_id}>
                      <td className="table-cell font-medium text-[#111827]">{s.full_name}</td>
                      <td className="table-cell font-mono text-xs text-[#4B5563]">{s.enrollment_number}</td>
                      <td className="table-cell text-[#9CA3AF]">{s.email || '-'}</td>
                      <td className="table-cell text-[#4B5563]">{s.department_name || s.department || '-'}</td>
                      <td className="table-cell">{statusBadge(s.status)}</td>
                      <td className="table-cell">{activationBadge(s)}</td>
                      <td className="table-cell text-right">
                        <div className="flex gap-1.5 justify-end">
                          {s.status === 'PENDING' && (
                            <button onClick={() => handleResend(s.id || s.user_id)} className="btn-ghost btn-sm p-1.5 text-[#667eea] hover:bg-[#EEF2FF]" title="Resend activation email"><Mail size={14} /></button>
                          )}
                          <button onClick={() => openEdit(s)} className="btn-ghost btn-sm p-1.5" title="Edit"><Edit3 size={14} /></button>
                          <button onClick={() => handleDelete(s.id || s.user_id)} className="btn-ghost btn-sm p-1.5 text-[#D32F2F] hover:bg-[#FDECEC]" title="Delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pages > 1 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-[#E5E7EB]">
              <p className="text-xs text-[#9CA3AF]">Page {page + 1} of {pages}</p>
              <div className="flex gap-1">
                <button onClick={() => setPage(p => Math.max(0, p-1))} disabled={page === 0} className="pagination-btn"><ChevronLeft size={15} /></button>
                {Array.from({ length: pages }, (_, i) => <button key={i} onClick={() => setPage(i)} className={`pagination-btn ${i === page ? 'active' : ''}`}>{i+1}</button>)}
                <button onClick={() => setPage(p => Math.min(pages-1, p+1))} disabled={page >= pages-1} className="pagination-btn"><ChevronRight size={15} /></button>
              </div>
            </div>
          )}
        </div>
      </div>

      {modal === 'add' && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-content max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="modal-title">{editId ? 'Edit Student' : 'Add Student'}</h3>
                <p className="text-sm text-[#9CA3AF] mt-0.5">{editId ? 'Update student information' : 'Create a new student account'}</p>
              </div>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg text-[#9CA3AF] hover:bg-[#F9FAFB] transition-colors"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="label">Full Name *</label>
                <input className="input" value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} placeholder="Enter full name" />
              </div>
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="email@institution.edu" />
              </div>
              <div>
                <label className="label">Enrollment Number *</label>
                <input className="input" value={form.enrollment_number} onChange={e => setForm(p => ({ ...p, enrollment_number: e.target.value }))} disabled={!!editId} placeholder="e.g. ENR2026001" />
              </div>
              <div>
                <label className="label">Course *</label>
                <select className="select" value={form.course_id} onChange={e => handleCourseChange(e.target.value)}>
                  <option value="">Select course</option>
                  {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Department *</label>
                <select className="select" value={form.department_id} onChange={e => setForm(p => ({ ...p, department_id: e.target.value }))}>
                  <option value="">{form.course_id ? 'Select offering department' : 'Select department'}</option>
                  {filteredDeps.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
                {form.course_id && <p className="text-xs text-[#9CA3AF] mt-0.5">Filtered by selected course</p>}
              </div>
              <div>
                <label className="label">Semester</label>
                <input className="input" type="number" min="1" max="8" value={form.semester} onChange={e => setForm(p => ({ ...p, semester: e.target.value }))} />
              </div>
              <div>
                <label className="label">Section</label>
                <input className="input" value={form.section} onChange={e => setForm(p => ({ ...p, section: e.target.value }))} placeholder="e.g. A, B, C" />
              </div>
              <div>
                <label className="label">Mobile No.</label>
                <input className="input" type="tel" value={form.mobile} onChange={e => setForm(p => ({ ...p, mobile: e.target.value }))} placeholder="+1 234 567 8900" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Address</label>
                <textarea className="input" rows="2" value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} placeholder="Enter address" />
              </div>
              <div>
                <label className="label">Admission Year</label>
                <input className="input" type="number" min="2000" max="2099" value={form.admission_year} onChange={e => setForm(p => ({ ...p, admission_year: e.target.value }))} />
              </div>
            </div>
            <div className="flex gap-3 pt-5 mt-4 border-t border-[#E5E7EB]">
              <button onClick={handleSave} disabled={saving || !form.full_name || !form.enrollment_number} className="btn-primary flex-1">
                {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                {saving ? 'Saving...' : editId ? 'Update Student' : 'Add Student'}
              </button>
              <button onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {showImport && (
        <div className="modal-overlay" onClick={() => { setShowImport(false); setImportFile(null) }}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="modal-title">Import Students (CSV)</h3>
                <p className="text-sm text-[#9CA3AF] mt-0.5">Bulk upload student records</p>
              </div>
              <button onClick={() => { setShowImport(false); setImportFile(null) }} className="p-1.5 rounded-lg text-[#9CA3AF] hover:bg-[#F9FAFB] transition-colors"><X size={18} /></button>
            </div>
            <div className="space-y-4">
              <p className="text-sm text-[#4B5563]">Upload a CSV file with student data. Accepted columns:</p>
              <div className="bg-[#F9FAFB] rounded-card p-3.5 text-xs font-mono text-[#4B5563] space-y-1 border border-[#E5E7EB]">
                <div><span className="text-[#111827] font-semibold">name</span> (required), <span className="text-[#111827] font-semibold">department</span> (required — must match existing department name)</div>
                <div><span className="text-[#111827] font-semibold">course</span> (required — must match existing course name), <span className="text-[#9CA3AF]">enrollment number</span> (optional)</div>
                <div><span className="text-[#9CA3AF]">email</span>, <span className="text-[#9CA3AF]">semester</span> (default: 1)</div>
              </div>
              <div className="border border-[#E5E7EB] rounded-card p-3">
                <p className="text-xs text-[#9CA3AF] mb-2">Example CSV row:</p>
                <code className="text-xs bg-[#F9FAFB] p-2.5 block rounded border border-[#E5E7EB] leading-relaxed">name,department,course,enrollment number,email,semester<br />John Doe,Computer Science,B.Tech,ENR001,john@test.com,3</code>
              </div>
              <a href="data:text/csv;charset=utf-8,name,department,course,enrollment number,email,semester%0AJohn Doe,Computer Science,B.Tech,ENR001,john@test.com,1%0A" download="student_template.csv" className="btn-ghost btn-sm text-xs">Download Template CSV</a>
              <input type="file" accept=".csv" onChange={e => setImportFile(e.target.files[0])} className="block w-full text-sm text-[#4B5563] file:mr-4 file:py-2 file:px-4 file:rounded-btn file:border-0 file:text-sm file:font-medium file:bg-[#F3F4F6] file:text-[#667eea] hover:file:bg-[#E5E7EB] cursor-pointer" />
              <div className="flex gap-3"><button className="btn-primary flex-1" onClick={handleImport} disabled={!importFile}>Import</button><button className="btn-secondary" onClick={() => { setShowImport(false); setImportFile(null) }}>Cancel</button></div>
            </div>
          </div>
        </div>
      )}

      {newToken && (
        <div className="modal-overlay">
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="modal-title">Student Created — Pending Activation</h3>
              <button onClick={() => setNewToken(null)} className="p-1.5 rounded-lg text-[#9CA3AF] hover:bg-[#F9FAFB] transition-colors"><X size={18} /></button>
            </div>
            {newToken.email_sent ? (
              <p className="text-sm text-[#4B5563] mb-3">An activation email with a one-time activation link has been sent to the student's email address. The link expires in 7 days.</p>
            ) : (
              <div className="mb-4">
                <div className="alert-warning flex items-start gap-2">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <p className="font-medium">{newToken.message || 'Activation email could not be sent.'}</p>
                </div>
                <p className="text-sm text-[#4B5563] mt-3">You can manually share the one-time activation token below, or use the mail icon in the student list to resend it later.</p>
              </div>
            )}
            <div className="bg-[#F9FAFB] rounded-card p-3.5 border border-[#E5E7EB]">
              <p className="text-xs text-[#9CA3AF] uppercase tracking-wide mb-1.5">Activation Token</p>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs break-all bg-white border border-[#E5E7EB] rounded-btn px-3 py-2 font-mono text-[#111827]">{newToken.activation_token}</code>
                <button onClick={() => { navigator.clipboard?.writeText(newToken.activation_token); setCopied(true); setTimeout(() => setCopied(false), 1500) }} className="btn-ghost btn-sm p-2" title="Copy">
                  {copied ? <Check size={15} className="text-[#2E7D32]" /> : <Copy size={15} />}
                </button>
              </div>
            </div>
            <div className="flex gap-3 pt-5 mt-4 border-t border-[#E5E7EB]">
              <button className="btn-primary flex-1" onClick={() => setNewToken(null)}>Done</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
