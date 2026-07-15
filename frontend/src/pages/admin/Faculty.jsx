import { useState, useEffect, useCallback } from 'react'
import { getFaculty, createFaculty, updateFaculty, deleteFaculty, getDepartments } from '../../api'
import { Search, Plus, Edit3, Trash2, Users, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react'

const PAGE_SIZE = 10

const designations = [
  { value: 'assistant_professor', label: 'Assistant Professor' },
  { value: 'professor', label: 'Professor' },
  { value: 'hod', label: 'Head of Department' },
]

export default function AdminFaculty() {
  const [faculty, setFaculty] = useState([])
  const [deps, setDeps] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ full_name: '', email: '', employee_id: '', department_id: '', designation: 'assistant_professor', password: 'password123' })
  const [editId, setEditId] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    Promise.all([getFaculty(), getDepartments()])
      .then(([f, d]) => { setFaculty(Array.isArray(f) ? f : []); setDeps(d) }).catch(() => {}).finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = faculty.filter(f => !search || f.full_name?.toLowerCase().includes(search.toLowerCase()) || f.email?.toLowerCase().includes(search.toLowerCase()) || f.employee_id?.toLowerCase().includes(search.toLowerCase()))
  const pages = Math.ceil(filtered.length / PAGE_SIZE)
  const paginated = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  const openAdd = () => { setModal('add'); setForm({ full_name: '', email: '', employee_id: '', department_id: '', designation: 'assistant_professor', password: 'password123' }); setEditId(null) }
  const openEdit = f => { setModal('add'); setEditId(f.id || f.user_id); setForm({ full_name: f.full_name, email: f.email || '', employee_id: f.employee_id, department_id: f.department_id || '', designation: f.designation || 'assistant_professor', password: '' }) }

  const handleSave = async () => {
    setSaving(true)
    try {
      if (editId) {
        const data = { full_name: form.full_name, email: form.email, employee_id: form.employee_id, department_id: form.department_id, designation: form.designation }
        await updateFaculty(editId, data)
      } else {
        await createFaculty(form)
      }
      setModal(null); load()
    } catch (e) { alert(e.message) }
    setSaving(false)
  }

  const handleDelete = async id => {
    if (!confirm('Delete this faculty member? This will deactivate their account.')) return
    try { await deleteFaculty(id); load() } catch (e) { alert(e.message) }
  }

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="section-title">Faculty</h1><p className="section-desc mt-1">Manage faculty accounts</p></div>
        <button className="btn-primary" onClick={openAdd}><Plus size={15} /> Add Faculty</button>
      </div>

      <div className="card">
        <div className="card-header flex-col sm:flex-row gap-3">
          <h3 className="card-title">All Faculty ({filtered.length})</h3>
          <div className="relative w-full sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <input className="input pl-9" placeholder="Search by name, email, employee ID..." value={search} onChange={e => { setSearch(e.target.value); setPage(0) }} />
          </div>
        </div>
        <div className="card-body p-0">
          {loading ? <div className="space-y-3 p-6">{[1,2,3].map(i => <div key={i} className="skeleton h-12 w-full" />)}</div>
          : filtered.length === 0 ? (
            <div className="empty-state p-8">
              <Users size={48} className="empty-state-icon" />
              <p className="empty-state-text">No faculty found.</p>
              <button onClick={openAdd} className="btn-primary btn-sm mt-4">Add First Faculty</button>
            </div>
          ) : (
            <div className="table-wrap border-0 rounded-none">
              <table>
                <thead><tr><th className="table-header">Name</th><th className="table-header">Employee ID</th><th className="table-header">Email</th><th className="table-header">Department</th><th className="table-header">Designation</th><th className="table-header text-right">Actions</th></tr></thead>
                <tbody>
                  {paginated.map(f => (
                    <tr key={f.id || f.user_id}>
                      <td className="table-cell font-medium text-[#111827]">{f.full_name}</td>
                      <td className="table-cell font-mono text-xs">{f.employee_id}</td>
                      <td className="table-cell text-[#9CA3AF]">{f.email || '-'}</td>
                      <td className="table-cell text-[#4B5563]">{f.department_name || '-'}</td>
                      <td className="table-cell text-xs capitalize">{f.designation?.replace('_', ' ') || '-'}</td>
                      <td className="table-cell text-right">
                        <div className="flex gap-1.5 justify-end">
                          <button onClick={() => openEdit(f)} className="btn-ghost btn-sm"><Edit3 size={14} /></button>
                          <button onClick={() => handleDelete(f.id || f.user_id)} className="btn-ghost btn-sm text-[#D32F2F] hover:bg-[#FDECEC]"><Trash2 size={14} /></button>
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

      {/* Modal */}
      {modal === 'add' && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="modal-title">{editId ? 'Edit Faculty' : 'Add Faculty'}</h3>
                <p className="text-sm text-[#9CA3AF]">{editId ? 'Update faculty information' : 'Add a new faculty member'}</p>
              </div>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg text-[#9CA3AF] hover:bg-[#F9FAFB]"><X size={18} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Full Name *</label>
                <input className="input" value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))} placeholder="Enter full name" />
              </div>
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="email@institution.edu" />
              </div>
              <div>
                <label className="label">Employee ID *</label>
                <input className="input" value={form.employee_id} onChange={e => setForm(p => ({ ...p, employee_id: e.target.value }))} disabled={!!editId} placeholder="e.g. EMP2026001" />
              </div>
              <div>
                <label className="label">Department *</label>
                <select className="select" value={form.department_id} onChange={e => setForm(p => ({ ...p, department_id: e.target.value }))}>
                  <option value="">Select department</option>
                  {deps.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Designation</label>
                <select className="select" value={form.designation} onChange={e => setForm(p => ({ ...p, designation: e.target.value }))}>
                  {designations.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
                </select>
              </div>
              {!editId && (
                <div>
                  <label className="label">Password</label>
                  <input className="input" type="password" value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} placeholder="Default: password123" />
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button onClick={handleSave} disabled={saving || !form.full_name || !form.employee_id || !form.department_id} className="btn-primary flex-1">
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  {saving ? 'Saving...' : editId ? 'Update Faculty' : 'Add Faculty'}
                </button>
                <button onClick={() => setModal(null)} className="btn-secondary">Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
