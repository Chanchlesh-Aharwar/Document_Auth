import { useState, useRef, useCallback, useMemo } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { BASE } from '../lib/utils'
import { ZoomIn, ZoomOut, Maximize2, Minimize2, ChevronLeft, ChevronRight, Move, RotateCcw, CheckCircle2, PenSquare } from 'lucide-react'

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`

const PDF_LOADING = (
  <div className="flex items-center justify-center h-[500px] text-[#9CA3AF]">Loading PDF...</div>
)

export default function EnhancedPdfViewer({ docId, canSign, onSign, signing }) {
  const [numPages, setNumPages] = useState(0)
  const [pageNum, setPageNum] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [error, setError] = useState(null)
  const [pageHeight, setPageHeight] = useState(792)

  const [placingQr, setPlacingQr] = useState(false)
  const [qrX, setQrX] = useState(200)
  const [qrY, setQrY] = useState(200)
  const [qrDragging, setQrDragging] = useState(false)
  const [qrPage, setQrPage] = useState(1)
  const [qrSize, setQrSize] = useState(100)

  const containerRef = useRef(null)
  const pageWrapRef = useRef(null)
  const qrRef = useRef(null)
  const dragOffRef = useRef({ x: 0, y: 0 })

  const token = localStorage.getItem('token')

  const fileWithAuth = useMemo(() => ({
    url: `${BASE}/api/document/${docId}`,
    httpHeaders: token ? { Authorization: `Bearer ${token}` } : {},
  }), [docId, token])

  const onDocLoad = useCallback(({ numPages }) => setNumPages(numPages), [])
  const onPageLoad = useCallback((page) => {
    const vp = page.getViewport({ scale: 1 })
    setPageHeight(vp.height)
  }, [])

  const zoomIn = useCallback(() => setZoom(z => Math.min(z + 0.25, 3)), [])
  const zoomOut = useCallback(() => setZoom(z => Math.max(z - 0.25, 0.25)), [])
  const fitToWidth = useCallback(() => setZoom(1), [])

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen()
    } else {
      document.exitFullscreen()
    }
  }, [])

  const getClientXY = useCallback((e) => {
    if (e.touches && e.touches.length > 0) return { x: e.touches[0].clientX, y: e.touches[0].clientY }
    return { x: e.clientX, y: e.clientY }
  }, [])

  const startDrag = useCallback((e) => {
    if (!placingQr) return
    e.preventDefault()
    e.stopPropagation()
    const { x, y } = getClientXY(e)
    const rect = qrRef.current.getBoundingClientRect()
    dragOffRef.current = { x: x - rect.left, y: y - rect.top }
    setQrDragging(true)
  }, [placingQr, getClientXY])

  const moveDrag = useCallback((e) => {
    if (!qrDragging || !placingQr) return
    const wrapRect = pageWrapRef.current?.getBoundingClientRect()
    if (!wrapRect) return
    const { x, y } = getClientXY(e)
    const off = dragOffRef.current
    const newX = x - wrapRect.left - off.x
    const newY = y - wrapRect.top - off.y
    const sz = qrSize * zoom
    setQrX(Math.max(0, Math.min(newX, wrapRect.width - sz)))
    setQrY(Math.max(0, Math.min(newY, wrapRect.height - sz)))
  }, [qrDragging, placingQr, zoom, qrSize, getClientXY])

  const endDrag = useCallback(() => {
    setQrDragging(false)
  }, [])

  const resetQr = useCallback(() => {
    setQrX(200)
    setQrY(200)
  }, [])

  const confirmSign = useCallback(() => {
    if (signing) return
    const pdfX = Math.round(qrX / zoom)
    const pdfY = Math.round(pageHeight - (qrY / zoom) - qrSize)
    onSign({
      qr_x: Math.max(0, pdfX),
      qr_y: Math.max(0, pdfY),
      qr_page: qrPage - 1,
      qr_size: qrSize,
    })
  }, [signing, qrX, zoom, pageHeight, qrY, qrSize, qrPage, onSign])

  const qrScreenSize = qrSize * zoom

  const pdfViewer = useMemo(() => (
    <Document
      file={fileWithAuth}
      onLoadSuccess={onDocLoad}
      onLoadError={err => setError(err.message)}
      loading={PDF_LOADING}
    >
      <div className="relative inline-block shadow-soft bg-white">
        <Page
          pageNumber={pageNum}
          scale={zoom}
          onLoadSuccess={onPageLoad}
          renderTextLayer={false}
          renderAnnotationLayer={false}
        />
      </div>
    </Document>
  ), [fileWithAuth, pageNum, zoom, onDocLoad, onPageLoad])

  if (error) {
    return (
      <div className="flex items-center justify-center h-[600px] text-[#D32F2F] rounded-lg">
        Error: {error}
      </div>
    )
  }

  return (
    <div className="flex flex-col overflow-hidden bg-white rounded-card border border-[#E5E7EB] shadow-sm" ref={containerRef}>
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[#E5E7EB] flex-wrap">
        <button onClick={zoomOut} className="btn-ghost btn-sm p-1.5" title="Zoom Out"><ZoomOut size={15} /></button>
        <span className="text-xs text-[#4B5563] font-mono min-w-[48px] text-center">{Math.round(zoom * 100)}%</span>
        <button onClick={zoomIn} className="btn-ghost btn-sm p-1.5" title="Zoom In"><ZoomIn size={15} /></button>
        <button onClick={fitToWidth} className="btn-ghost btn-sm text-xs" title="Fit to Width">Fit</button>
        <button onClick={toggleFullscreen} className="btn-ghost btn-sm p-1.5" title="Fullscreen">
          {document.fullscreenElement ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>

        <div className="w-px h-5 bg-[#E5E7EB] mx-1" />

        <button onClick={() => setPageNum(p => Math.max(1, p - 1))} disabled={pageNum <= 1} className="btn-ghost btn-sm p-1.5"><ChevronLeft size={15} /></button>
        <span className="text-xs text-[#4B5563] flex items-center gap-1">
          Page
          <input type="number" value={pageNum} min={1} max={numPages || 1}
            onChange={e => { const v = parseInt(e.target.value); if (v >= 1 && v <= (numPages || 1)) setPageNum(v) }}
            className="input !w-12 !h-7 text-center text-xs !py-0" />
          / {numPages}
        </span>
        <button onClick={() => setPageNum(p => Math.min(numPages, p + 1))} disabled={pageNum >= numPages} className="btn-ghost btn-sm p-1.5"><ChevronRight size={15} /></button>
      </div>

      {/* PDF Canvas */}
      <div
        onMouseMove={moveDrag}
        onMouseUp={endDrag}
        onMouseLeave={endDrag}
        onTouchMove={moveDrag}
        onTouchEnd={endDrag}
        className="flex-1 overflow-auto relative flex justify-center p-3"
        style={{ cursor: placingQr ? 'crosshair' : 'default', touchAction: placingQr ? 'none' : 'auto' }}
      >
        <div ref={pageWrapRef} className="relative inline-block">
          {pdfViewer}
          {placingQr && (
            <div
              ref={qrRef}
              onMouseDown={startDrag}
              onTouchStart={startDrag}
              className="absolute flex items-center justify-center rounded cursor-move select-none z-10"
              style={{
                left: qrX, top: qrY,
                width: qrScreenSize, height: qrScreenSize,
                border: '2px dashed #667eea',
                background: 'rgba(102, 126, 234, 0.1)',
                pointerEvents: 'auto', userSelect: 'none',
                boxShadow: '0 0 20px rgba(102, 126, 234, 0.2)',
              }}
            >
              <span className="text-[10px] font-bold text-[#667eea] opacity-60">QR</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Sign Bar - always visible */}
      <div className="border-t border-[#E5E7EB] px-4 py-3">
        {placingQr ? (
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 mr-2">
              <Move size={14} className="text-[#667eea]" />
              <span className="text-xs font-medium text-[#111827]">Drag QR to position</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
              <span>Size</span>
              <input type="range" min={50} max={200} value={qrSize}
                onChange={e => setQrSize(Number(e.target.value))}
                className="w-20 accent-[#667eea]" />
              <span className="text-xs text-[#667eea] font-mono min-w-[30px]">{qrSize}px</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-xs text-[#9CA3AF]">Page</span>
              <input type="number" value={qrPage} min={1} max={numPages || 1}
                onChange={e => { const v = parseInt(e.target.value); if (v >= 1 && v <= (numPages || 1)) setQrPage(v) }}
                className="input !w-12 !h-7 text-center text-xs !py-0" />
            </div>
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF] ml-1">
              <span>X: {Math.round(qrX / zoom)}</span>
              <span>Y: {Math.round(pageHeight - qrY / zoom - qrSize)}</span>
            </div>
            <div className="flex-1" />
            <button onClick={resetQr} className="btn-secondary btn-sm">
              <PenSquare size={13} /> Place QR
            </button>
            <button onClick={confirmSign} disabled={signing} className="btn bg-gradient-to-r from-[#667eea] to-[#764ba2] text-white rounded-btn px-4 py-2 text-sm font-medium transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-white/30 disabled:opacity-50 disabled:pointer-events-none cursor-pointer">
              {signing ? <span className="spinner-border h-4 w-4 border-white" /> : <PenSquare size={15} />}
              {signing ? ' Signing...' : ' Sign Document'}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-3">
            <button onClick={() => { setPlacingQr(true); setQrX(200); setQrY(200) }} className="btn-secondary btn-sm">
              <PenSquare size={14} /> Place QR
            </button>
            <button onClick={confirmSign} disabled={signing} className="btn bg-gradient-to-r from-[#667eea] to-[#764ba2] text-white rounded-btn px-4 py-2 text-sm font-medium transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-white/30 disabled:opacity-50 disabled:pointer-events-none cursor-pointer">
              {signing ? <span className="spinner-border h-4 w-4 border-white" /> : <PenSquare size={15} />}
              {signing ? ' Signing...' : ' Sign Document'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
