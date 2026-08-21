import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { DashboardLayout } from './components/Layout'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import VerificationPage from './pages/VerificationPage'
import Activate from './pages/Activate'
import StudentDashboard from './pages/student/Dashboard'
import StudentUpload from './pages/student/Upload'
import StudentDocuments from './pages/student/Documents'
import StudentProfile from './pages/student/Profile'
import FacultyDashboard from './pages/faculty/Dashboard'
import FacultyUpload from './pages/faculty/Upload'
import FacultyMyUploads from './pages/faculty/MyUploads'
import FacultyDocuments from './pages/faculty/Documents'
import FacultySign from './pages/faculty/Sign'
import FacultyProfile from './pages/faculty/Profile'
import AdminDashboard from './pages/admin/Dashboard'
import AdminStudents from './pages/admin/Students'
import AdminFaculty from './pages/admin/Faculty'
import AdminDepartments from './pages/admin/Departments'
import AdminCourses from './pages/admin/Courses'
import AdminDocTypes from './pages/admin/DocumentTypes'
import AdminDocuments from './pages/admin/Documents'
import AdminLogs from './pages/admin/Logs'

function Protected({ role, children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader /></div>
  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) return <Navigate to="/dashboard" replace />
  return <DashboardLayout>{children}</DashboardLayout>
}

function Public({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader /></div>
  if (user) return <Navigate to="/dashboard" replace />
  return children
}

function Loader() {
  return (
    <div className="flex items-center gap-3 text-gray-500">
      <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
      </svg>
      <span className="text-sm">Loading...</span>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Public><Login /></Public>} />
          <Route path="/register" element={<Public><Register /></Public>} />
          <Route path="/forgot-password" element={<Public><ForgotPassword /></Public>} />
          <Route path="/verify/:verificationId" element={<VerificationPage />} />
          <Route path="/activate/:token" element={<Activate />} />
          <Route path="/dashboard" element={<Protected><AdminDashboard /></Protected>} />
          <Route path="/student/upload" element={<Protected role="student"><StudentUpload /></Protected>} />
          <Route path="/student/documents" element={<Protected role="student"><StudentDocuments /></Protected>} />
          <Route path="/student/profile" element={<Protected role="student"><StudentProfile /></Protected>} />
          <Route path="/faculty/upload" element={<Protected role="faculty"><FacultyUpload /></Protected>} />
          <Route path="/faculty/my-uploads" element={<Protected role="faculty"><FacultyMyUploads /></Protected>} />
          <Route path="/faculty/documents" element={<Protected role="faculty"><FacultyDocuments /></Protected>} />
          <Route path="/faculty/sign/:docId" element={<Protected role="faculty"><FacultySign /></Protected>} />
          <Route path="/faculty/profile" element={<Protected role="faculty"><FacultyProfile /></Protected>} />
          <Route path="/admin/students" element={<Protected role="admin"><AdminStudents /></Protected>} />
          <Route path="/admin/faculty" element={<Protected role="admin"><AdminFaculty /></Protected>} />
          <Route path="/admin/departments" element={<Protected role="admin"><AdminDepartments /></Protected>} />
          <Route path="/admin/courses" element={<Protected role="admin"><AdminCourses /></Protected>} />
          <Route path="/admin/documents" element={<Protected role="admin"><AdminDocuments /></Protected>} />
          <Route path="/admin/document-types" element={<Protected role="admin"><AdminDocTypes /></Protected>} />
          <Route path="/admin/logs" element={<Protected role="admin"><AdminLogs /></Protected>} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
