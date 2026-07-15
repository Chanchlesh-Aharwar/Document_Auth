import { useAuth } from '../../context/AuthContext'
import { User, Mail, IdCard, Building2, BookOpen, Calendar } from 'lucide-react'

export default function StudentProfile() {
  const { user } = useAuth()
  if (!user) return null

  const fields = [
    { icon: User, label: 'Full Name', value: user.full_name },
    { icon: Mail, label: 'Email', value: user.email },
    { icon: IdCard, label: 'Enrollment Number', value: user.enrollment_number },
    { icon: Building2, label: 'Department', value: user.department || '-' },
    { icon: BookOpen, label: 'Course', value: user.course || '-' },
    { icon: Calendar, label: 'Joined', value: user.created_at ? new Date(user.created_at).toLocaleDateString() : '-' },
  ]

  return (
    <div className="max-w-2xl mx-auto page-wrap">
      <div><h1 className="section-title">My Profile</h1><p className="section-desc mt-1">Your account information</p></div>
      <div className="card">
        <div className="card-header"><h3 className="card-title">Personal Information</h3></div>
        <div className="card-body">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {fields.map(f => {
              const Icon = f.icon
              return (
                <div key={f.label} className="flex items-start gap-3">
                  <div className="w-9 h-9 bg-[#E8F5E9] rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                    <Icon size={16} className="text-[#111827]" />
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#9CA3AF] uppercase tracking-wider">{f.label}</p>
                    <p className="text-sm font-medium text-[#111827] mt-0.5">{f.value || '-'}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
