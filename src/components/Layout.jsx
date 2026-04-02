import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Factory, FileText, HelpCircle, Home, Search, Settings2, Users, MessageSquareText } from 'lucide-react'
import BrandWordmark from './BrandWordmark'
import { useAuth } from '../context/AuthContext'

const links = [
  { to: '/', label: 'Dashboard', icon: Home },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/manufacturers', label: 'Manufacturers', icon: Factory },
  { to: '/ledgers', label: 'Ledgers', icon: FileText },
  { to: '/whatsapp-logs', label: 'WhatsApp Logs', icon: MessageSquareText },
]

const titleMap = {
  '/': 'Dashboard Overview',
  '/customers': 'Customers',
  '/manufacturers': 'Manufacturers',
  '/ledgers': 'Ledgers',
  '/whatsapp-logs': 'WhatsApp Logs',
  '/settings': 'Settings',
}

export default function Layout() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const pageTitle = titleMap[location.pathname] || 'AL-BURHAN Industrial Drives'

  async function handleLogout() {
    await logout()
    navigate('/login')
  }

  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <BrandWordmark compact />
        </div>

        <nav className="sidebar-nav">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`
              }
            >
              <link.icon className="sidebar-icon" aria-hidden="true" />
              <span>{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="owner-card">
            <div className="owner-avatar">Z</div>
            <div>
              <p className="owner-name">Zohair</p>
              <p className="owner-role">Business Owner</p>
            </div>
          </div>
          <NavLink to="/settings" className="sidebar-link settings-link">
            <Settings2 className="sidebar-icon" aria-hidden="true" />
            <span>Settings</span>
          </NavLink>
          <button className="btn btn-outline sidebar-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </aside>

      <div className="main-layout">
        <header className="utility-bar">
          <h1 className="utility-title">{pageTitle}</h1>
          <div className="utility-actions">
            <label className="top-search-wrap" aria-label="Search invoices, clients">
              <Search className="utility-icon" aria-hidden="true" />
              <input className="top-search" placeholder="Search invoices, clients..." />
            </label>
            <button className="icon-btn" type="button" aria-label="Notifications">
              <Bell className="utility-icon" aria-hidden="true" />
            </button>
            <button className="icon-btn" type="button" aria-label="Help">
              <HelpCircle className="utility-icon" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="page-wrapper">
          <Outlet />
        </main>

        <footer className="footer">
          Internal Business System - Owner: Zohair
        </footer>
      </div>
    </div>
  )
}
