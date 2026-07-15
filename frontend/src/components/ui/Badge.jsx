import { cn } from '../../lib/utils'

const statusStyles = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-blue-100 text-blue-800',
  signed: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
}

export function Badge({ className, variant, children }) {
  return (
    <span className={cn(
      'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
      statusStyles[variant] || 'bg-gray-100 text-gray-800',
      className
    )}>
      {children}
    </span>
  )
}
