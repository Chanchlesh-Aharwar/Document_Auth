import { useState, useEffect } from 'react'
import { getDocumentTypes, createDocType, updateDocType, deleteDocType } from '../../api'
import { Plus, Edit3, Trash2, ScrollText, Loader2, X } from 'lucide-react'

export default function AdminDocTypes() {
  const [types, setTypes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(null)
  const [form, setForm] = useState({ name: '', description: '' })
  const [editId, setEditId] = useState(null)
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    getDocumentTypes().then(setTypes).catch(() => {}).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const openAdd = () => { setModal('add'); setForm({ name: '', description: '' }); setEditId(null) }
  const openEdit = t => { setModal('add'); setEditId(t.id); setForm({ name: t.name, description: t.description || '' }) }

  const handleSave = async () => {
    setSaving(true)
    try {
      if (editId) await updateDocType(editId, form)
      else await createDocType(form)
      setModal(null); load()
    } catch (e) { alert(e.message) }
    setSaving(false)
  }

  const handleDelete = async id => {
    if (!confirm('Delete this document type?')) return
    try { await deleteDocType(id); load() } catch (e) { alert(e.message) }
  }

  return (
    <div className="page-wrap">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h1 className="section-title">Document Types</h1><p className="section-desc mt-1">Manage supported document categories</p></div>
        <button className="btn-primary" onClick={openAdd}><Plus size={15} /> Add Type</button>
      </div>

      <div className="card">
        <div className="card-header"><h3 className="card-title">All Types ({types.length})</h3></div>
        <div className="card-body p-0">
          {loading ? <div className="space-y-3 p-6">{[1,2,3].map(i => <div key={i} className="skeleton h-12 w-full" />)}</div>
          : types.length === 0 ? (
            <div className="empty-state p-8">
              <ScrollText size={48} className="empty-state-icon" />
              <p className="empty-state-text">No document types.</p>
              <button onClick={openAdd} className="btn-primary btn-sm mt-4">Add First Type</button>
            </div>
          ) : (
            <div className="table-wrap border-0 rounded-none">
              <table>
                <thead><tr><th className="table-header">Name</th><th className="table-header">Description</th><th className="table-header text-right w-24">Actions</th></tr></thead>
                <tbody>
                  {types.map(t => (
                    <tr key={t.id}>
                      <td className="table-cell font-medium">{t.name}</td>
                      <td className="table-cell text-[#4B5563]">{t.description || '-'}</td>
                      <td className="table-cell text-right">
                        <div className="flex gap-1.5 justify-end">
                          <button onClick={() => openEdit(t)} className="btn-ghost btn-sm"><Edit3 size={14} /></button>
                          <button onClick={() => handleDelete(t.id)} className="btn-ghost btn-sm text-[#D32F2F] hover:bg-[#FDECEC]"><Trash2 size={14} /></button>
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

      {/* Modal */}
      {modal === 'add' && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="modal-title">{editId ? 'Edit Document Type' : 'Add Document Type'}</h3>
                <p className="text-sm text-[#9CA3AF]">{editId ? 'Update document type' : 'Add a new document category'}</p>
              </div>
              <button onClick={() => setModal(null)} className="p-1.5 rounded-lg text-[#9CA3AF] hover:bg-[#F9FAFB]"><X size={18} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label">Name *</label>
                <input className="input" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Bonafide" />
              </div>
              <div>
                <label className="label">Description</label>
                <textarea className="input min-h-[80px]" value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Optional description..." />
              </div>
              <div className="flex gap-3 pt-2">
                <button onClick={handleSave} disabled={saving || !form.name} className="btn-primary flex-1">
                  {saving ? <Loader2 size={15} className="animate-spin" /> : null}
                  {saving ? 'Saving...' : editId ? 'Update Type' : 'Add Type'}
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
