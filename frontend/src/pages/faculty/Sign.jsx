import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { signDocument, downloadSignedPdf } from '../../api'
import { BASE } from '../../lib/utils'
import { ChevronLeft, FileText, User, Building2, ScrollText, CheckCircle2, Download, Loader2 } from 'lucide-react'
import EnhancedPdfViewer from '../../components/EnhancedPdfViewer'

export default function FacultySign() {
  const { docId } = useParams()
  const navigate = useNavigate()
  const [doc, setDoc] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [signing, setSigning] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    const token = localStorage.getItem('token')
    fetch(`${BASE}/api/faculty/documents`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(data => {
        const found = (data.items || []).find(d => d.id === docId)
        if (found) setDoc(found)
        else setError('Document not found')
      }).catch(() => setError('Could not load document info'))
      .finally(() => setLoading(false))
  }, [docId])

  const handleSign = async (qrData) => {
    setSigning(true)
    try {
      await signDocument(docId, qrData.qr_x, qrData.qr_y, qrData.qr_page, qrData.qr_size)
      setDone(true)
    } catch (e) { setError(e.message) }
    setSigning(false)
  }

  if (loading) return <div className="flex items-center justify-center min-h-[500px]"><Loader2 size={32} className="animate-spin text-[#9CA3AF]" /></div>
  if (error && !doc) return <div className="card p-6 text-center text-[#D32F2F]">{error}</div>

  if (done) {
    return (
      <div className="max-w-lg mx-auto mt-12">
        <div className="card p-10 text-center">
          <div className="w-20 h-20 bg-[#E8F5E9] rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 size={40} className="text-[#2E7D32]" />
          </div>
          <h2 className="text-2xl font-heading font-bold text-[#111827] mb-2">Document Signed!</h2>
          <p className="text-[#4B5563] mb-2">QR code has been placed on the document</p>
          <p className="text-xs text-[#9CA3AF] mb-6">Verification link has been embedded in the QR code</p>
          <div className="flex gap-3 justify-center">
            <button onClick={() => downloadSignedPdf(docId).then(blob => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `signed_${doc?.document_name || docId}.pdf`; a.click() })} className="btn-secondary"><Download size={15} /> Download PDF</button>
            <button onClick={() => navigate('/faculty/documents')} className="btn-primary">Back to Documents</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <div className="flex items-center gap-3 flex-wrap mb-4">
        <button onClick={() => navigate('/faculty/documents')} className="btn-ghost btn-sm"><ChevronLeft size={16} /> Back</button>
        <div className="flex-1 min-w-0">
          <h1 className="section-title mb-0">Document Signing</h1>
          <p className="section-desc text-sm truncate mt-1">{doc?.document_name || 'Loading...'}</p>
        </div>
        {doc && (
          <span className={`badge ${doc.status === 'approved' ? 'badge-approved' : doc.status === 'pending' ? 'badge-pending' : doc.status === 'signed' ? 'badge-signed' : 'badge-rejected'}`}>
            {doc.status}
          </span>
        )}
      </div>

      {doc && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="stat-card py-3 px-4">
            <div className="flex items-center gap-2 text-[#9CA3AF] text-xs mb-1"><FileText size={13} /> Document</div>
            <p className="font-semibold text-sm text-[#111827] truncate">{doc.document_name}</p>
          </div>
          <div className="stat-card py-3 px-4">
            <div className="flex items-center gap-2 text-[#9CA3AF] text-xs mb-1"><User size={13} /> Student</div>
            <p className="font-semibold text-sm text-[#111827]">{doc.student_name || 'Unknown'}</p>
          </div>
          <div className="stat-card py-3 px-4">
            <div className="flex items-center gap-2 text-[#9CA3AF] text-xs mb-1"><ScrollText size={13} /> Type</div>
            <p className="font-semibold text-sm text-[#111827]">{doc.document_type || '-'}</p>
          </div>
          <div className="stat-card py-3 px-4">
            <div className="flex items-center gap-2 text-[#9CA3AF] text-xs mb-1"><Building2 size={13} /> Department</div>
            <p className="font-semibold text-sm text-[#111827]">{doc.department || '-'}</p>
          </div>
        </div>
      )}

      {error && <div className="alert-error mb-4">{error}</div>}

      <EnhancedPdfViewer
        docId={docId}
        canSign={true}
        onSign={handleSign}
        signing={signing}
      />
    </div>
  )
}
