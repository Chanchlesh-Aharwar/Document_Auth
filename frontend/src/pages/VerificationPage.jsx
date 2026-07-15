import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { verifyDocument, BASE } from '../api'
import { ShieldCheck, AlertTriangle, ExternalLink, CheckCircle2, Clock } from 'lucide-react'

export default function VerificationPage() {
  const { verificationId } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!verificationId || verificationId === 'undefined') return
    setLoading(true)
    verifyDocument(verificationId)
      .then(setData)
      .catch(err => setError(err.message || 'Verification failed'))
      .finally(() => setLoading(false))
  }, [verificationId])

  const isSigned = data?.status === 'VALID' || data?.status === 'SIGNED'

  return (
    <div className="min-h-screen" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-lg">

          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 bg-white/20 backdrop-blur-lg rounded-xl mb-4">
              {isSigned ? <ShieldCheck size={28} className="text-white" /> : <AlertTriangle size={28} className="text-white" />}
            </div>
            <h1 className="text-2xl font-bold text-white">Document Verification</h1>
            <p className="text-sm text-white/60 mt-1">Academicia Document Authentication System</p>
          </div>

          {loading && (
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-10 text-center">
              <div className="w-10 h-10 border-2 border-[#667eea] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-sm text-[#9CA3AF]">Verifying document...</p>
            </div>
          )}

          {error && !loading && (
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm p-10 text-center">
              <AlertTriangle size={48} className="mx-auto mb-4 text-red-400" />
              <h2 className="text-lg font-bold text-[#111827] mb-2">Verification Error</h2>
              <p className="text-sm text-[#6B7280]">{error}</p>
              <Link to="/" className="inline-block mt-6 text-sm text-[#667eea] hover:text-[#764ba2] font-medium">Go to Home</Link>
            </div>
          )}

          {data && !loading && (
            <div className="bg-white rounded-xl border border-[#E5E7EB] shadow-sm overflow-hidden">
              {/* Status Banner */}
              <div className={`p-4 text-center ${isSigned ? 'bg-emerald-50' : 'bg-red-50'}`}>
                <div className="flex items-center justify-center gap-2 mb-1">
                  {isSigned ? <CheckCircle2 size={20} className="text-emerald-600" /> : <AlertTriangle size={20} className="text-red-500" />}
                  <span className={`font-bold text-sm tracking-wide uppercase ${isSigned ? 'text-emerald-600' : 'text-red-500'}`}>
                    {data.status}
                  </span>
                </div>
                <p className="text-xs text-[#6B7280]">
                  {isSigned ? 'This document is authentic and digitally signed.' : data?.message || 'Unknown status'}
                </p>
              </div>

              {/* Details */}
              <div className="p-6 space-y-4">
                <Row label="Document Name" value={data.document_name} />
                {data.document_type && <Row label="Document Type" value={data.document_type} />}
                <Row label="Student Name" value={data.uploader_name} />
                <Row label="Enrollment Number" value={data.enrollment_number} />
                <Row label="Department" value={data.department} />
                {data.signer_name && <Row label="Signed By" value={data.signer_name} />}
                <Row label="Uploaded Date" value={data.uploaded_at ? formatDate(data.uploaded_at) : '-'} />
                <Row label="Signed Date" value={data.signed_at ? formatDate(data.signed_at) : '-'} />
                {data.document_id && <Row label="Document ID" value={<code className="text-xs opacity-60">{data.document_id}</code>} />}
                {data.verification_id && <Row label="Verification ID" value={<code className="text-xs opacity-60">{data.verification_id}</code>} />}
              </div>

              {/* Approval History */}
              {data.approvals?.length > 0 && (
                <div className="border-t border-[#E5E7EB] px-6 py-4">
                  <h3 className="text-xs font-semibold text-[#9CA3AF] uppercase tracking-wide mb-3">Approval History</h3>
                  <div className="space-y-3">
                    {data.approvals.map((a, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className={`w-2.5 h-2.5 rounded-full mt-1.5 ${
                            a.action === 'APPROVED' || a.action === 'SIGNED' ? 'bg-emerald-500' :
                            a.action === 'REJECTED' ? 'bg-red-500' : 'bg-amber-400'
                          }`} />
                          {i < data.approvals.length - 1 && <div className="w-px flex-1 bg-[#E5E7EB] my-1" />}
                        </div>
                        <div className="flex-1 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-[#111827] capitalize">{a.action.toLowerCase()}</span>
                            <span className="text-xs text-[#9CA3AF]">{a.at ? formatDate(a.at) : ''}</span>
                          </div>
                          <p className="text-xs text-[#6B7280] mt-0.5">by {a.by}</p>
                          {a.comment && <p className="text-xs text-[#4B5563] mt-0.5 italic">"{a.comment}"</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data.signed_pdf_url && (
                <div className="px-6 pb-6">
                  <button
                    onClick={() => window.open(BASE + data.signed_pdf_url, '_blank')}
                    className="w-full py-2.5 rounded-lg text-sm font-semibold text-white flex items-center justify-center gap-2"
                    style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
                  >
                    <ExternalLink size={16} />
                    View Signed Document
                  </button>
                </div>
              )}
            </div>
          )}

          <p className="text-center text-xs text-white/40 mt-6">
            Verified via Academicia Document Authentication System
          </p>
        </div>
      </div>
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between items-start gap-4">
      <span className="text-xs font-medium text-[#9CA3AF] shrink-0 min-w-[120px]">{label}</span>
      <span className="text-sm text-[#111827] text-right break-all">{value ?? '-'}</span>
    </div>
  )
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}
