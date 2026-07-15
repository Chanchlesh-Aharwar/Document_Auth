import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getDepartments, getFaculty, getDocumentTypes, facultyUpload } from '../../api'
import { Upload, Loader2, CheckCircle2 } from 'lucide-react'

export default function FacultyUpload() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ title: '', department_id: '', faculty_id: '', document_type_id: '', description: '' })
  const [file, setFile] = useState(null)
  const [deps, setDeps] = useState([])
  const [faculty, setFaculty] = useState([])
  const [docTypes, setDocTypes] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    getDepartments().then(setDeps).catch(() => {})
    getDocumentTypes().then(setDocTypes).catch(() => {})
  }, [])

  useEffect(() => {
    if (form.department_id) getFaculty(form.department_id).then(setFaculty).catch(() => setFaculty([]))
    else setFaculty([])
  }, [form.department_id])

  const set = f => setForm(p => ({ ...p, ...f }))

  const handleSubmit = async e => {
    e.preventDefault()
    if (!file) { setError('Please select a PDF file'); return }
    setError(''); setSuccess(''); setLoading(true)
    try {
      const data = { document_type_id: form.document_type_id, department_id: form.department_id, assigned_to: form.faculty_id, title: form.title, description: form.description }
      await facultyUpload(file, data)
      setSuccess('Document uploaded for review!')
      setForm({ title: '', department_id: '', faculty_id: '', document_type_id: '', description: '' })
      setFile(null)
      setTimeout(() => navigate('/faculty/my-uploads'), 1500)
    } catch (err) { setError(err.message || 'Upload failed') }
    setLoading(false)
  }

  return (
    <div className="max-w-2xl mx-auto page-wrap">
      <div>
        <h1 className="section-title">Upload Document for Review</h1>
        <p className="section-desc mt-1">Submit a document to a senior faculty member for verification</p>
      </div>

      <div className="card">
        <div className="card-header"><h3 className="card-title">Document Details</h3></div>
        <div className="card-body">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="alert-error font-medium">{error}</div>}
            {success && (
              <div className="alert-success flex items-center gap-2.5">
                <CheckCircle2 size={16} />
                <span className="font-medium">{success}</span>
              </div>
            )}

            <div>
              <label className="label">Document Title *</label>
              <input className="input" value={form.title} onChange={e => set({ title: e.target.value })} required placeholder="e.g. Department Report" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Document Type *</label>
                <select className="select" value={form.document_type_id} onChange={e => set({ document_type_id: e.target.value })} required>
                  <option value="">Select type</option>
                  {docTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Department *</label>
                <select className="select" value={form.department_id} onChange={e => { set({ department_id: e.target.value, faculty_id: '' }) }} required>
                  <option value="">Select department</option>
                  {deps.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="label">Reviewer (Senior Faculty) *</label>
              <select className="select" value={form.faculty_id} onChange={e => set({ faculty_id: e.target.value })} required disabled={!form.department_id}>
                <option value="">{form.department_id ? 'Select reviewer' : 'Select department first'}</option>
                {faculty.map(f => <option key={f.id} value={f.id}>{f.full_name} ({f.designation?.replace('_', ' ')})</option>)}
              </select>
            </div>

            <div>
              <label className="label">Remarks (optional)</label>
              <textarea className="input min-h-[80px]" value={form.description} onChange={e => set({ description: e.target.value })} placeholder="Any additional notes for the reviewer..." />
            </div>

            <div>
              <label className="label">Upload PDF *</label>
              <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-dashed border-[#D1D5DB] rounded-card hover:border-[#667eea] transition-colors cursor-pointer bg-[#F9FAFB]" onClick={() => document.getElementById('file-upload')?.click()}>
                <div className="text-center">
                  <Upload size={32} className="mx-auto text-[#9CA3AF]" />
                  <p className="mt-2 text-sm text-[#4B5563]">
                    <span className="text-[#111827] font-medium hover:underline">Click to upload</span> or drag and drop
                  </p>
                  <p className="text-xs text-[#9CA3AF] mt-1">PDF only, up to 10MB</p>
                  <input type="file" accept=".pdf" onChange={e => setFile(e.target.files[0])} required className="hidden" id="file-upload" />
                </div>
              </div>
              {file && <p className="text-xs text-[#111827] mt-1.5 font-medium">{file.name} ({(file.size / 1024 / 1024).toFixed(1)} MB)</p>}
            </div>

            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={loading} className="btn-primary">
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {loading ? 'Uploading...' : 'Submit for Review'}
              </button>
              <button type="button" onClick={() => navigate(-1)} className="btn-secondary">Cancel</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
