import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import BrandWordmark from '../components/BrandWordmark'
import { useAuth } from '../context/AuthContext'

export default function LoginPage() {
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to="/" replace />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      await login(email, password)
    } catch {
      setError('Invalid email or password. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-layout">
        <aside className="login-brand-panel">
          <div className="login-brand-top">
            <BrandWordmark compact />
          </div>

          <p className="login-eyebrow">Private owner-only access</p>
          <h1>Payment tracking, reminders, and history in one place.</h1>
          <p className="login-copy">
            Fast access for Zohair to track customer receivables, manufacturer payments,
            and WhatsApp follow-ups without Excel or notebooks.
          </p>

          <div className="login-benefits">
            <div>
              <strong>Receivables</strong>
              <span>Keep customer balances visible at a glance</span>
            </div>
            <div>
              <strong>Payables</strong>
              <span>Track manufacturer dues and confirmations</span>
            </div>
            <div>
              <strong>WhatsApp</strong>
              <span>Open reminders and payment confirmations instantly</span>
            </div>
          </div>
        </aside>

        <section className="login-card login-card-large">
          <p className="login-card-kicker">Internal Business System</p>
          <h2>Owner Login</h2>
          <p className="muted">Enter the email and password linked to the owner account.</p>

          <form onSubmit={handleSubmit} className="form-grid login-form">
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                placeholder="owner@alburhan.com"
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                placeholder="Enter password"
              />
            </label>

            {error ? <p className="error-text">{error}</p> : null}

            <button type="submit" className="btn btn-primary login-submit" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Login to Dashboard'}
            </button>
          </form>

          <p className="login-note">Internal access only. No signup. No public accounts.</p>
        </section>
      </div>
    </div>
  )
}
