import { useState } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { cn } from '../lib/utils'
import { 
  LayoutDashboard, Upload, FileText, User, Users, BookOpen, 
  Building2, ScrollText, Activity, LogOut, Bell, Menu,
  ChevronRight, Home, GraduationCap, ClipboardCheck
} from 'lucide-react'

const roleConfig = {
  student: {
    label: 'Student Portal',
    links: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/student/upload', label: 'Upload Document', icon: Upload },
      { to: '/student/documents', label: 'My Documents', icon: FileText },
      { to: '/student/profile', label: 'Profile', icon: User },
    ]
  },
  faculty: {
    label: 'Faculty Portal',
    links: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/faculty/upload', label: 'Upload for Review', icon: Upload },
      { to: '/faculty/my-uploads', label: 'My Uploads', icon: FileText },
      { to: '/faculty/documents', label: 'Document Reviews', icon: ClipboardCheck },
      { to: '/faculty/profile', label: 'Profile', icon: User },
    ]
  },
  admin: {
    label: 'Admin Portal',
    links: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/admin/students', label: 'Students', icon: GraduationCap },
      { to: '/admin/faculty', label: 'Faculty', icon: Users },
      { to: '/admin/departments', label: 'Departments', icon: Building2 },
      { to: '/admin/courses', label: 'Courses', icon: BookOpen },
      { to: '/admin/documents', label: 'Documents', icon: FileText },
      { to: '/admin/document-types', label: 'Doc Types', icon: ScrollText },
      { to: '/admin/logs', label: 'Activity Logs', icon: Activity },
    ]
  }
}

function Breadcrumbs() {
  const { pathname } = useLocation()
  const parts = pathname.split('/').filter(Boolean)
  if (parts.length === 0) return null
  const labels = { dashboard: 'Dashboard', student: 'Student', faculty: 'Faculty', admin: 'Admin',
    upload: 'Upload', documents: 'Documents', profile: 'Profile', 'document-types': 'Document Types',
    departments: 'Departments', courses: 'Courses', logs: 'Activity Logs', students: 'Students',
    'my-uploads': 'My Uploads' }
  return (
    <nav className="breadcrumb">
      <NavLink to="/dashboard" className="hover:text-[#667eea] transition-colors"><Home size={14} /></NavLink>
      {parts.map((p, i) => (
        <span key={i} className="flex items-center gap-1.5">
          <ChevronRight size={12} className="text-[#D1D5DB]" />
          <span className={i === parts.length - 1 ? 'text-[#111827] font-medium' : ''}>
            {labels[p] || p.charAt(0).toUpperCase() + p.slice(1)}
          </span>
        </span>
      ))}
    </nav>
  )
}

export function DashboardLayout({ children }) {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  if (!user) return null

  const config = roleConfig[user.role] || roleConfig.student
  const displayName = user.full_name || user.email || ''
  const initials = displayName.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
  const roleLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1)
  const displayId = user.role === 'student' ? user.enrollment_number : user.role === 'faculty' ? user.employee_id : ''

  const handleLogout = () => {
    localStorage.removeItem('token')
    setUser(null)
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className={cn(
        'fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-[#E5E7EB] flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:inset-auto',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        {/* Logo */}
        <div className="h-16 flex items-center gap-3 px-5 border-b border-[#E5E7EB]">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
            <GraduationCap size={20} className="text-white" />
          </div>
          <div>
            <p className="font-heading font-semibold text-[#111827] text-sm leading-tight">Academicia</p>
            <p className="text-[10px] text-[#9CA3AF] leading-tight">Document Authentication</p>
          </div>
        </div>

        {/* User Info */}
        <div className="px-4 py-4 border-b border-[#E5E7EB]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold text-sm font-heading" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
              {initials || 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#111827] truncate font-heading">{displayName}</p>
              <p className="text-xs text-[#9CA3AF]">{displayId || roleLabel}</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          <p className="px-4 pb-2 text-[10px] font-semibold text-[#9CA3AF] uppercase tracking-widest">{config.label}</p>
          {config.links.map(l => {
            const Icon = l.icon
            return (
              <NavLink key={l.to} to={l.to} end={l.to === '/dashboard'} onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => cn('sidebar-link', isActive && 'active')}>
                <Icon size={18} className="shrink-0" />
                <span>{l.label}</span>
              </NavLink>
            )
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-[#E5E7EB]">
          <button onClick={handleLogout}
            className="sidebar-link w-full text-[#D32F2F] hover:bg-[#FDECEC]">
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/20 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-[#E5E7EB]">
          <div className="h-16 px-4 lg:px-6 flex items-center gap-4">
            <button className="lg:hidden p-2 rounded-lg text-[#9CA3AF] hover:bg-[#F3F4F6] transition-colors" onClick={() => setSidebarOpen(true)}>
              <Menu size={20} />
            </button>
            <div className="flex-1" />
            <div className="flex items-center gap-2">
              <button className="relative p-2 rounded-lg text-[#9CA3AF] hover:text-[#667eea] hover:bg-[#F3F4F6] transition-colors">
                <Bell size={19} />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#D32F2F] rounded-full" />
              </button>
              <div className="w-px h-6 bg-[#E5E7EB]" />
              <div className="flex items-center gap-2.5 pl-1">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-semibold text-xs font-heading" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                  {initials || 'A'}
                </div>
                <div className="hidden sm:block">
                  <p className="text-sm font-medium text-[#111827] leading-tight">{displayName.split(' ')[0]}</p>
                  <p className="text-[11px] text-[#9CA3AF] leading-tight">{roleLabel}</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-4 lg:p-6 xl:p-8 max-w-7xl w-full mx-auto">
          <Breadcrumbs />
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-[#E5E7EB] bg-white py-3 px-6">
          <p className="text-xs text-[#9CA3AF] text-center">&copy; {new Date().getFullYear()} Academicia. All rights reserved.</p>
        </footer>
      </div>
    </div>
  )
}
