import { useState, useEffect } from 'react'
import { getCourses, createCourse, updateCourse, deleteCourse, getDepartments } from '../../api'
import { BookOpen, Plus, Edit3, Trash2, X, Loader2 } from 'lucide-react'

export default function AdminCourses() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ name: '', code: '', department_ids: [], duration_years: '4' })
  const [editId, setEditId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [deps, setDeps] = useState([])

  const load = () => {
    setLoading(true)
    Promise.all([getCourses(), getDepartments()])
      .then(([c, d]) => { setCourses(c); setDeps(d) }).catch(() => {}).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  const openAdd = () => {
    setModal('add')
    setForm({ name: '', code: '', department_ids: [], duration_years: '4' })
    setEditId(null)
  }
  const openEdit = c => {
    setModal('add')
    setEditId(c.id)
    setForm({
      name: c.name,
      code: c.code || '',
      department_ids: (c.departments || []).map(d => d.id),
      duration_years: String(c.duration_years || 4)
    })
  }

  const toggleDept = (deptId) => {
    setForm(p => ({
      ...p,
      department_ids: p.department_ids.includes(deptId)
        ? p.department_ids.filter(id => id !== deptId)
        : [...p.department_ids, deptId]
    }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const payload = {
        name: form.name,
        code: form.code,
        department_ids: form.department_ids.join(','),
        duration_years: form.duration_years
      }
      if (editId) {
        await updateCourse(editId, payload)
      } else {
        await createCourse(payload)
      }
      setModal(null); load()
    } catch (e) { alert(e.message) }
    setSaving(false)
  }

  const handleDelete = async id => {
    if (!confirm('Delete this course?')) return
    try { await deleteCourse(id); load() } catch (e) { alert(e.message) }
  }

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="section-title">Courses</h1><p className="section-desc mt-1">Manage courses and department associations</p></div>
        <button className="btn-primary" onClick={openAdd}><Plus size={15} /> Add Course</button>
      </div>
      <div className="card">
        <div className="card-header"><h3 className="card-title">All Courses ({courses.length})</h3></div>
        <div className="card-body p-0">
          {loading ? <div className="space-y-3 p-6">{[1,2,3].map(i => <div key={i} className="skeleton h-12 w-full" />)}</div>
          : courses.length === 0 ? <div className="empty-state p-8"><BookOpen size={48} className="empty-state-icon" /><p className="empty-state-text">No courses.</p></div>
          : (
            <div className="table-wrap border-0 rounded-none">
              <table>
                <thead><tr><th className="table-header">Code</th><th className="table-header">Name</th><th className="table-header">Departments</th><th className="table-header">Duration</th><th className="table-header text-right">Actions</th></tr></thead>
                <tbody>
                  {courses.map(c => (
                    <tr key={c.id}>
                      <td className="table-cell font-mono text-xs font-medium">{c.code}</td>
                      <td className="table-cell font-medium">{c.name}</td>
                      <td className="table-cell text-[#4B5563]">{(c.departments || []).map(d => d.name).join(', ') || '-'}</td>
                      <td className="table-cell text-[#4B5563]">{c.duration_years || '-'} yrs</td>
                      <td className="table-cell text-right">
                        <div className="flex gap-1.5 justify-end">
                          <button onClick={() => openEdit(c)} className="btn-ghost btn-sm" title="Edit"><Edit3 size={14} /></button>
                          <button onClick={() => handleDelete(c.id)} className="btn-ghost btn-sm text-[#D32F2F] hover:bg-[#FDECEC]" title="Delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {modal === 'add' && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-content max-w-lg" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="modal-title">{editId ? 'Edit Course' : 'Add Course'}</h3>
                <p className="text-sm text-[#9CA3AF] mt-0.5">{editId ? 'Update course information' : 'Create a new course'}</p>
              </div>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg text-[#9CA3AF] hover:bg-[#F9FAFB] transition-colors"><X size={18} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Name *</label>
                <input className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. B.Tech" autoFocus />
              </div>
              <div>
                <label className="label">Code</label>
                <input className="input" value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} placeholder="e.g. BTECH" />
              </div>
              <div>
                <label className="label">Duration (years)</label>
                <input className="input" type="number" min="1" max="6" value={form.duration_years} onChange={e => setForm(p => ({ ...p, duration_years: e.target.value }))} />
              </div>
              <div>
                <label className="label">Departments * <span className="text-xs font-normal text-[#9CA3AF]">(select one or more)</span></label>
                <div className="border border-[#E5E7EB] rounded-card max-h-48 overflow-y-auto p-1 space-y-0.5">
                  {deps.length === 0 && <p className="text-sm text-[#9CA3AF] p-2">No departments available</p>}
                  {deps.map(d => (
                    <label key={d.id} className={`flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer transition-colors ${form.department_ids.includes(d.id) ? 'bg-[#F3F4F6]' : 'hover:bg-[#F9FAFB]'}`}>
                      <input type="checkbox" checked={form.department_ids.includes(d.id)} onChange={() => toggleDept(d.id)} className="accent-[#667eea] w-4 h-4 rounded" />
                      <span className="text-sm text-[#111827]">{d.name}</span>
                      <span className="text-xs text-[#9CA3AF] ml-auto">{d.code}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={handleSave} disabled={saving || !form.name || form.department_ids.length === 0} className="btn-primary flex-1">
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  {saving ? 'Saving...' : editId ? 'Update Course' : 'Add Course'}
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
