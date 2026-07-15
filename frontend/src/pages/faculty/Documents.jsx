import { useState, useEffect, useCallback } from 'react'
import { getFacultyDocuments, approveDocument, rejectDocument, downloadSignedPdf, signDocument } from '../../api'
import { Eye, Search, CheckCircle2, XCircle, Loader2, FileText, MessageSquare, PenSquare, Download, X, ChevronLeft } from 'lucide-react'
import EnhancedPdfViewer from '../../components/EnhancedPdfViewer'

const filters = ['all', 'pending', 'approved', 'signed', 'rejected']

export default function FacultyDocuments() {
  const [docs, setDocs] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [actionDoc, setActionDoc] = useState(null)
  const [actionType, setActionType] = useState(null)
  const [comment, setComment] = useState('')
  const [reason, setReason] = useState('')
  const [actionLoading, setActionLoading] = useState(false)

  // Preview / Sign state
  const [previewDoc, setPreviewDoc] = useState(null)
  const [previewType, setPreviewType] = useState(null)
  const [signing, setSigning] = useState(false)
  const [signDone, setSignDone] = useState(false)
  const [signMode, setSignMode] = useState(false)

  const load = useCallback(() => {
    setLoading(true)
    getFacultyDocuments().then(data => setDocs(data.items || data || [])).catch(() => {}).finally(() => setLoading(false))
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = docs.filter(d => (filter === 'all' || d.status?.toLowerCase() === filter) && (!search || d.document_name?.toLowerCase().includes(search.toLowerCase()) || d.student_name?.toLowerCase().includes(search.toLowerCase())))

  const openAction = (doc, type) => { setActionDoc(doc); setActionType(type); setComment(''); setReason('') }
  const closeAction = () => { setActionDoc(null); setActionType(null); setComment(''); setReason('') }

  const handleApprove = async () => {
    setActionLoading(true)
    try { await approveDocument(actionDoc.id, comment); closeAction(); load() }
    catch (e) { alert(e.message) }
    setActionLoading(false)
  }

  const handleReject = async () => {
    if (!reason.trim()) { alert('Please provide a rejection reason'); return }
    setActionLoading(true)
    try { await rejectDocument(actionDoc.id, reason); closeAction(); load() }
    catch (e) { alert(e.message) }
    setActionLoading(false)
  }

  const openPreview = (doc, type) => {
    if (previewDoc?.id === doc.id && previewType === type) {
      closePreview()
      return
    }
    setPreviewDoc(doc)
    setPreviewType(type)
    setSignDone(false)
    setSignMode(type === 'sign' || doc.status?.toLowerCase() === 'approved')
  }

  const closePreview = () => {
    setPreviewDoc(null)
    setPreviewType(null)
    setSignDone(false)
    setSignMode(false)
  }

  const handleSign = async (qrData) => {
    if (!previewDoc) return
    setSigning(true)
    try {
      await signDocument(previewDoc.id, qrData.qr_x, qrData.qr_y, qrData.qr_page, qrData.qr_size)
      setSignDone(true)
      setSignMode(false)
      load()
    } catch (e) { alert(e.message) }
    setSigning(false)
  }

  const downloadPdf = (doc) => {
    downloadSignedPdf(doc.id).then(blob => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `signed_${doc.document_name || doc.id}.pdf`
      a.click()
    }).catch(() => {})
  }

  return (
    <div className="page-wrap">
      <div>
        <h1 className="section-title">Document Reviews</h1>
        <p className="section-desc mt-1">Review and process student document requests</p>
      </div>

      <div className="card">
        <div className="card-header flex-col sm:flex-row gap-3">
          <div className="flex gap-2 flex-wrap">
            {filters.map(s => (
              <button key={s} onClick={() => setFilter(s)}
                className={`filter-btn ${filter === s ? 'active' : ''}`}>
                {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)} {s === 'all' ? `(${docs.length})` : `(${docs.filter(d => d.status === s).length})`}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
            <input className="input pl-9" placeholder="Search student or title..." value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>

        <div className="card-body p-0">
          {loading ? (
            <div className="space-y-3 p-6">{[1,2,3,4].map(i => <div key={i} className="skeleton h-14 w-full" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="empty-state p-8">
              <FileText size={48} className="empty-state-icon" />
              <p className="empty-state-text">No documents found.</p>
            </div>
          ) : (
            <div className="table-wrap border-0 rounded-none">
              <table>
                <thead>
                  <tr><th className="table-header">Student</th><th className="table-header">Title</th><th className="table-header">Type</th><th className="table-header">Status</th><th className="table-header">Submitted</th><th className="table-header text-right">Action</th></tr>
                </thead>
                <tbody>
                  {filtered.map(doc => (
                    <tr key={doc.id} className={previewDoc?.id === doc.id ? 'bg-[#E8F5E9]' : ''}>
                      <td className="table-cell font-medium text-[#111827]">{doc.student_name || 'Unknown'}</td>
                      <td className="table-cell">{doc.document_name}</td>
                      <td className="table-cell text-[#4B5563]">{doc.document_type || '-'}</td>
                      <td className="table-cell"><span className={`badge ${doc.status?.toLowerCase() === 'pending' ? 'badge-pending' : doc.status?.toLowerCase() === 'approved' ? 'badge-approved' : doc.status?.toLowerCase() === 'signed' ? 'badge-signed' : 'badge-rejected'}`}>{doc.status}</span></td>
                      <td className="table-cell text-[#9CA3AF]">{new Date(doc.created_at).toLocaleDateString()}</td>
                      <td className="table-cell text-right">
                        <div className="flex gap-1.5 justify-end">
                          <button onClick={() => openPreview(doc, 'view')} className={`btn-ghost btn-sm ${previewDoc?.id === doc.id ? 'text-white bg-[#E8F5E9]' : ''}`} title="View Document"><Eye size={14} /></button>
                          {doc.status?.toLowerCase() === 'pending' ? (
                            <>
                              <button onClick={() => openAction(doc, 'approve')} className="btn-success btn-sm"><CheckCircle2 size={14} /> Approve</button>
                              <button onClick={() => openAction(doc, 'reject')} className="btn-danger btn-sm"><XCircle size={14} /> Reject</button>
                            </>
                          ) : doc.status?.toLowerCase() === 'approved' ? (
                            <button onClick={() => openPreview(doc, 'sign')} className="btn-primary btn-sm"><PenSquare size={14} /> Sign</button>
                          ) : doc.status?.toLowerCase() === 'signed' ? (
                            <button onClick={() => downloadPdf(doc)} className="btn-ghost btn-sm text-[#111827]">
                              <Download size={14} /> Download
                            </button>
                          ) : <span className="text-xs text-[#9CA3AF] italic">Processed</span>}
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

      {/* Preview Panel */}
      {previewDoc && (
        <div className="card overflow-hidden">
          <div className="card-header flex items-center gap-3">
            <button onClick={closePreview} className="btn-ghost btn-sm"><ChevronLeft size={16} /> Back</button>
            <div className="flex-1 min-w-0">
              <h3 className="card-title truncate">{previewDoc.document_name}</h3>
              <p className="text-xs text-[#9CA3AF]">{previewDoc.student_name} &middot; {previewDoc.document_type}</p>
            </div>
            <div className="flex items-center gap-2">
              {previewDoc.status?.toLowerCase() === 'approved' && !signDone && (
                <>
                  <button onClick={() => setSignMode(true)} className="btn-secondary btn-sm">
                    <PenSquare size={13} /> Place QR
                  </button>
                  <button onClick={() => setSignMode(true)} className="btn-primary btn-sm">
                    <PenSquare size={13} /> Sign Document
                  </button>
                  {signMode && (
                    <button onClick={() => setSignMode(false)} className="btn-ghost btn-sm text-xs">
                      Cancel
                    </button>
                  )}
                </>
              )}
              <span className={`badge ${previewDoc.status?.toLowerCase() === 'pending' ? 'badge-pending' : previewDoc.status?.toLowerCase() === 'approved' ? 'badge-approved' : previewDoc.status?.toLowerCase() === 'signed' ? 'badge-signed' : 'badge-rejected'}`}>{previewDoc.status}</span>
            </div>
          </div>
          
          {signDone ? (
            <div className="card-body p-10 text-center">
              <div className="w-20 h-20 bg-[#E8F5E9] rounded-full flex items-center justify-center mx-auto mb-5">
                <CheckCircle2 size={40} className="text-[#2E7D32]" />
              </div>
              <h2 className="text-2xl font-heading font-bold text-[#111827] mb-2">Document Signed!</h2>
              <p className="text-[#4B5563] mb-6">QR code has been placed on the document</p>
              <div className="flex gap-3 justify-center">
                <button onClick={() => downloadPdf(previewDoc)} className="btn-secondary"><Download size={15} /> Download Signed PDF</button>
                <button onClick={closePreview} className="btn-primary">Back to List</button>
              </div>
            </div>
          ) : (
            <div>
              <EnhancedPdfViewer
                docId={previewDoc.id}
                canSign={signMode}
                onSign={handleSign}
                signing={signing}
              />
            </div>
          )}
        </div>
      )}

      {/* Action Modal */}
      {actionDoc && (
        <div className="modal-overlay" onClick={closeAction}>
          <div className="modal-content max-w-md" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${actionType === 'approve' ? 'bg-[#E8F5E9]' : 'bg-[#FDECEC]'}`}>
                  {actionType === 'approve' ? <CheckCircle2 size={20} className="text-[#2E7D32]" /> : <XCircle size={20} className="text-[#D32F2F]" />}
                </div>
                <div>
                  <h3 className="modal-title">{actionType === 'approve' ? 'Approve Document' : 'Reject Document'}</h3>
                  <p className="text-sm text-[#9CA3AF]">{actionDoc.document_name}</p>
                </div>
              </div>
              <button onClick={closeAction} className="p-1.5 rounded-lg text-[#9CA3AF] hover:bg-[#F9FAFB]"><X size={18} /></button>
            </div>

            {actionType === 'approve' ? (
              <div className="space-y-4">
                <p className="text-sm text-[#4B5563]">Approve this document? You can add an optional comment.</p>
                <div>
                  <label className="label"><MessageSquare size={14} className="inline mr-1 text-[#9CA3AF]" /> Comment (optional)</label>
                  <textarea className="input min-h-[80px]" value={comment} onChange={e => setComment(e.target.value)} placeholder="Add a note..." />
                </div>
                <div className="flex gap-3">
                  <button onClick={handleApprove} disabled={actionLoading} className="btn-success flex-1">{actionLoading ? <Loader2 size={16} className="animate-spin" /> : null} {actionLoading ? 'Approving...' : 'Approve'}</button>
                  <button onClick={closeAction} className="btn-secondary">Cancel</button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-[#4B5563]">Provide a reason for rejecting this document.</p>
                <div>
                  <label className="label"><MessageSquare size={14} className="inline mr-1 text-[#9CA3AF]" /> Reason *</label>
                  <textarea className="input min-h-[100px]" value={reason} onChange={e => setReason(e.target.value)} placeholder="Explain why this document is being rejected..." />
                </div>
                <div className="flex gap-3">
                  <button onClick={handleReject} disabled={actionLoading || !reason.trim()} className="btn-danger flex-1">{actionLoading ? <Loader2 size={16} className="animate-spin" /> : null} {actionLoading ? 'Rejecting...' : 'Reject'}</button>
                  <button onClick={closeAction} className="btn-secondary">Cancel</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
