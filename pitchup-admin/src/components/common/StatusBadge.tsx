import React from 'react'
import './StatusBadge.css'

interface StatusBadgeProps {
  status: string | null | undefined
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  if (!status) return <span className="badge badge-default">N/A</span>

  const normalized = status.toUpperCase()
  let variant = 'default'

  switch (normalized) {
    case 'ACTIVE':
    case 'CONFIRMED':
    case 'ACCEPTED':
      variant = 'success'
      break
    case 'SUSPENDED':
    case 'CANCELLED':
    case 'REJECTED':
      variant = 'danger'
      break
    case 'OPEN':
    case 'IN_PROGRESS':
      variant = 'primary'
      break
    case 'CLOSED':
    case 'PENDING':
      variant = 'warning'
      break
    case 'COMPLETED':
      variant = 'purple'
      break
    default:
      variant = 'default'
  }

  const label = normalized.replace('_', ' ')

  return (
    <span className={`badge badge-${variant}`}>
      <span className="badge-dot" aria-hidden="true" />
      {label}
    </span>
  )
}
