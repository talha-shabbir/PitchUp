import React from 'react'
import './DetailDrawer.css'

interface DetailDrawerProps {
  isOpen: boolean
  title: string
  subtitle?: string
  children: React.ReactNode
  onClose: () => void
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  isOpen,
  title,
  subtitle,
  children,
  onClose,
}) => {
  if (!isOpen) return null

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="drawer-header">
          <div>
            <h2 id="drawer-title" className="drawer-title">
              {title}
            </h2>
            {subtitle && <p className="drawer-subtitle">{subtitle}</p>}
          </div>
          <button
            type="button"
            className="drawer-close"
            onClick={onClose}
            aria-label="Close details"
          >
            ✕
          </button>
        </header>
        <div className="drawer-content">{children}</div>
      </aside>
    </div>
  )
}
