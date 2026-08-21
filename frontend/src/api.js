import { BASE } from './lib/utils'
export { BASE }

async function request(url, options = {}) {
  const token = localStorage.getItem('token')
  const headers = { ...options.headers }
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(BASE + url, { ...options, headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Request failed' }))
    throw new Error(err.detail || `HTTP ${res.status}`)
  }
  return res.json()
}

function formRequest(url, data, method = 'POST') {
  const params = new URLSearchParams(data)
  const token = localStorage.getItem('token')
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded' }
  if (token) headers['Authorization'] = `Bearer ${token}`
  return fetch(BASE + url, {
    method,
    headers,
    body: params
  }).then(r => { if (!r.ok) return r.json().then(e => { throw new Error(e.detail) }); return r.json() })
}

function formPost(url, data) { return formRequest(url, data, 'POST') }
function formPut(url, data) { return formRequest(url, data, 'PUT') }

export function login(identifier, password) {
  return formPost('/api/auth/login', { identifier, password })
}

export function register(data) {
  return formPost('/api/auth/register', data)
}

export function activateAccount(token, password) {
  return formPost('/api/auth/activate', { token, password })
}

export function validateActivation(token) {
  return formPost('/api/auth/validate-activation', { token })
}

export function requestResendActivation(identifier) {
  return formPost('/api/auth/resend-activation', { identifier })
}

export function resendActivation(userId) {
  return formPost(`/api/admin/resend-activation/${userId}`, {})
}

export function getMe() {
  return request('/api/auth/me')
}

export function forgotSendOtp(email) {
  return formPost('/api/auth/forgot-password/send-otp', { email })
}

export function forgotVerifyOtp(email, otp) {
  return formPost('/api/auth/forgot-password/verify-otp', { email, otp })
}

export function forgotReset(email, newPassword, resetToken) {
  return formPost('/api/auth/forgot-password/reset', { email, new_password: newPassword, reset_token: resetToken })
}

export function getDepartments() {
  return request('/api/departments')
}

export function createDepartment(data) {
  return formPost('/api/departments', data)
}

export function updateDepartment(departmentId, data) {
  return formPut(`/api/departments/${departmentId}`, data)
}

export function deleteDepartment(departmentId) {
  return request(`/api/departments/${departmentId}`, { method: 'DELETE' })
}

export function getCourses(departmentId) {
  const q = departmentId ? `?department_id=${departmentId}` : ''
  return request('/api/courses' + q)
}

export function createCourse(data) {
  return formPost('/api/courses', data)
}

export function updateCourse(courseId, data) {
  return formPut(`/api/courses/${courseId}`, data)
}

export function deleteCourse(courseId) {
  return request(`/api/courses/${courseId}`, { method: 'DELETE' })
}

export function getFaculty(departmentId) {
  const q = departmentId ? `?department_id=${departmentId}` : ''
  return request('/api/faculty' + q)
}

export function getDocumentTypes() {
  return request('/api/document-types')
}

export function studentUpload(file, data) {
  const token = localStorage.getItem('token')
  const fd = new FormData()
  fd.append('file', file)
  Object.entries(data).forEach(([k, v]) => fd.append(k, v))
  return fetch(BASE + '/api/student/upload', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: fd
  }).then(r => { if (!r.ok) throw new Error('Upload failed'); return r.json() })
}

export function facultyUpload(file, data) {
  const token = localStorage.getItem('token')
  const fd = new FormData()
  fd.append('file', file)
  Object.entries(data).forEach(([k, v]) => fd.append(k, v))
  return fetch(BASE + '/api/faculty/upload', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: fd
  }).then(r => { if (!r.ok) throw new Error('Upload failed'); return r.json() })
}

export function getFacultyUploads() {
  return request('/api/faculty/my-uploads')
}

export function getStudentDocuments() {
  return request('/api/student/documents')
}

export function getFacultyDashboard() {
  return request('/api/faculty/dashboard')
}

export function getFacultyDocuments(params = {}) {
  const q = new URLSearchParams(params).toString()
  return request('/api/faculty/documents?' + q)
}

export function approveDocument(docId, comment = '') {
  return formPost(`/api/faculty/document/${docId}/approve`, { comment })
}

export function rejectDocument(docId, reason) {
  return formPost(`/api/faculty/document/${docId}/reject`, { reason })
}

export function signDocument(docId, qr_x, qr_y, qr_page = 0, qr_size = 150) {
  return formPost(`/api/faculty/document/${docId}/sign`, { qr_x, qr_y, qr_page, qr_size })
}

export function getAdminDashboard() {
  return request('/api/admin/dashboard')
}

export function getAdminDocuments(params = {}) {
  const q = new URLSearchParams(params).toString()
  return request('/api/admin/documents?' + q)
}

export function getAdminDocument(docId) {
  return request(`/api/admin/document/${docId}`)
}

export function deleteAdminDocument(docId) {
  return request(`/api/admin/document/${docId}`, { method: 'DELETE' })
}

export function bulkDeleteAdminDocuments(ids) {
  return request(`/api/admin/documents/bulk?ids=${encodeURIComponent(ids.join(','))}`, { method: 'DELETE' })
}

export function exportAdminDocuments(params = {}) {
  const q = new URLSearchParams(params).toString()
  const token = localStorage.getItem('token')
  return fetch(BASE + '/api/admin/documents/export?' + q, {
    headers: { 'Authorization': `Bearer ${token}` }
  }).then(r => { if (!r.ok) throw new Error('Export failed'); return r.blob() })
}

export function getStudents(params = {}) {
  const q = new URLSearchParams(params).toString()
  return request('/api/students?' + q)
}

export function updateStudent(userId, data) {
  return formPut(`/api/students/${userId}`, data)
}

export function deleteStudent(userId) {
  return request(`/api/students/${userId}`, { method: 'DELETE' })
}

export function createStudent(data) {
  return formPost('/api/admin/students', data)
}

export function bulkImportStudents(file) {
  const token = localStorage.getItem('token')
  const fd = new FormData()
  fd.append('file', file)
  return fetch(BASE + '/api/students/bulk-import', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: fd
  }).then(r => { if (!r.ok) return r.json().then(e => { throw new Error(e.detail || 'Import failed') }); return r.json() })
}

export function getNotifications() {
  return request('/api/notifications')
}

export function createFaculty(data) {
  return formPost('/api/admin/faculty', data)
}

export function updateFaculty(userId, data) {
  return formPut(`/api/admin/faculty/${userId}`, data)
}

export function deleteFaculty(userId) {
  return request(`/api/admin/faculty/${userId}`, { method: 'DELETE' })
}

export function createDocType(data) {
  return formPost('/api/admin/document-types', data)
}

export function updateDocType(typeId, data) {
  return formPut(`/api/admin/document-types/${typeId}`, data)
}

export function deleteDocType(typeId) {
  return request(`/api/admin/document-types/${typeId}`, { method: 'DELETE' })
}

export function markNotificationRead(id) {
  return request(`/api/notifications/${id}/read`, { method: 'POST' })
}

export function getActivityLogs(params = {}) {
  const q = new URLSearchParams(params).toString()
  return request('/api/activity-logs?' + q)
}

export function archiveExpired() {
  return request('/api/admin/archive-expired', { method: 'POST' })
}

export function getExpiringSoon(days = 30) {
  return request(`/api/admin/documents/expiring-soon?days=${days}`)
}

export function getDocumentUrl(docId) {
  const token = localStorage.getItem('token')
  return `${BASE}/api/document/${docId}?token=${token}`
}

export function viewDocument(docId) {
  const token = localStorage.getItem('token')
  return fetch(`${BASE}/api/document/${docId}`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(r => {
    if (!r.ok) throw new Error('Failed to load document')
    return r.blob()
  })
}

export function downloadSignedPdf(docId) {
  const token = localStorage.getItem('token')
  return fetch(`${BASE}/api/document/${docId}/download`, {
    headers: { Authorization: `Bearer ${token}` }
  }).then(r => {
    if (!r.ok) throw new Error('Download failed')
    return r.blob()
  })
}

export function verifyDocument(id) {
  return request('/api/verify/' + id)
}

export async function fetchWithRetry(url, retries = 10, delay = 3000) {
  const cacheBuster = url + (url.includes('?') ? '&' : '?') + '_t=' + Date.now()
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(cacheBuster, { cache: 'no-store' })
      if (res.ok) return res.json()
      if (res.status === 503 && i < retries - 1) { await new Promise(r => setTimeout(r, delay)); continue }
      return res.json()
    } catch {
      if (i < retries - 1) { await new Promise(r => setTimeout(r, delay)); continue }
      throw new Error('Service unavailable')
    }
  }
}
