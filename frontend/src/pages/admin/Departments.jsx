import { useState, useEffect } from 'react'
import { getDepartments, createDepartment, updateDepartment, deleteDepartment } from '../../api'
import { Building2, Plus, Edit3, Trash2, X, Loader2 } from 'lucide-react'

export default function AdminDepartments() {
  const [deps, setDeps] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ name: '', code: '' })
  const [editId, setEditId] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    getDepartments().then(setDeps).catch(() => {}).finally(() => setLoading(false))
  }
  useEffect(() => { load() }, [])

  const openAdd = () => { setModal('add'); setForm({ name: '', code: '' }); setEditId(null) }
  const openEdit = d => { setModal('add'); setEditId(d.id); setForm({ name: d.name, code: d.code || '' }) }

  const handleSave = async () => {
    setSaving(true)
    try {
      if (editId) {
        await updateDepartment(editId, form)
      } else {
        await createDepartment(form)
      }
      setModal(null); load()
    } catch (e) { alert(e.message) }
    setSaving(false)
  }

  const handleDelete = async id => {
    if (!confirm('Delete this department?')) return
    try { await deleteDepartment(id); load() } catch (e) { alert(e.message) }
  }

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="section-title">Departments</h1><p className="section-desc mt-1">Academic departments</p></div>
        <button className="btn-primary" onClick={openAdd}><Plus size={15} /> Add Department</button>
      </div>
      <div className="card">
        <div className="card-header"><h3 className="card-title">All Departments ({deps.length})</h3></div>
        <div className="card-body p-0">
          {loading ? <div className="space-y-3 p-6">{[1,2,3].map(i => <div key={i} className="skeleton h-12 w-full" />)}</div>
          : deps.length === 0 ? <div className="empty-state p-8"><Building2 size={48} className="empty-state-icon" /><p className="empty-state-text">No departments.</p></div>
          : (
            <div className="table-wrap border-0 rounded-none">
              <table>
                <thead><tr><th className="table-header">Code</th><th className="table-header">Name</th><th className="table-header text-right">Actions</th></tr></thead>
                <tbody>
                  {deps.map(d => (
                    <tr key={d.id}>
                      <td className="table-cell font-mono text-xs font-medium">{d.code}</td>
                      <td className="table-cell font-medium">{d.name}</td>
                      <td className="table-cell text-right">
                        <div className="flex gap-1.5 justify-end">
                          <button onClick={() => openEdit(d)} className="btn-ghost btn-sm" title="Edit"><Edit3 size={14} /></button>
                          <button onClick={() => handleDelete(d.id)} className="btn-ghost btn-sm text-[#D32F2F] hover:bg-[#FDECEC]" title="Delete"><Trash2 size={14} /></button>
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
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="modal-title">{editId ? 'Edit Department' : 'Add Department'}</h3>
                <p className="text-sm text-[#9CA3AF] mt-0.5">{editId ? 'Update department information' : 'Create a new department'}</p>
              </div>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg text-[#9CA3AF] hover:bg-[#F9FAFB] transition-colors"><X size={18} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Name *</label>
                <input className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Computer Science" autoFocus />
              </div>
              <div>
                <label className="label">Code</label>
                <input className="input" value={form.code} onChange={e => setForm(p => ({ ...p, code: e.target.value }))} placeholder="e.g. CS" />
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={handleSave} disabled={saving || !form.name} className="btn-primary flex-1">
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  {saving ? 'Saving...' : editId ? 'Update Department' : 'Add Department'}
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
