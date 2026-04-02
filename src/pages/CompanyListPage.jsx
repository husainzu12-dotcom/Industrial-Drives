import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { createCompany, deleteCompany, subscribeCompanies, subscribeSettings } from '../services/companyService'
import {
  FILTER_STATUS,
  getCompanyPendingAmount,
  getCompanyPrimaryPoc,
  getCompanyStatus,
  isBillOverdue,
  PAYMENT_STATUS,
  uid,
} from '../utils/payment'
import StatusBadge from '../components/StatusBadge'

function isValidEmail(value) {
  return !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function isValidWhatsApp(value) {
  const digits = String(value || '').replace(/[^\d]/g, '')
  return digits.length >= 10
}

function getTypeMeta(type) {
  if (type === 'manufacturer') {
    return { title: 'Manufacturers', singular: 'Manufacturer' }
  }

  return { title: 'Customers', singular: 'Customer' }
}

const defaultNewCompany = {
  companyName: '',
  email: '',
  notes: '',
  billingAddress: '',
  shippingAddress: '',
  useSeparateShippingAddress: false,
  pocs: [
    {
      id: uid('poc'),
      name: '',
      role: 'Accounts',
      whatsapp: '',
      email: '',
      isPrimary: true,
    },
  ],
  bills: [],
}

export default function CompanyListPage({ type }) {
  const meta = getTypeMeta(type)
  const [companies, setCompanies] = useState([])
  const [settings, setSettings] = useState({ billReminderDays: 22, cashReminderDays: 12 })
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(FILTER_STATUS.ALL)
  const [creating, setCreating] = useState(false)
  const [newCompany, setNewCompany] = useState(defaultNewCompany)

  useEffect(() => {
    const unsubCompanies = subscribeCompanies(type, setCompanies)
    const unsubSettings = subscribeSettings(setSettings)

    return () => {
      unsubCompanies()
      unsubSettings()
    }
  }, [type])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()

    return companies.filter((company) => {
      const primaryPoc = getCompanyPrimaryPoc(company)
      const hasMatch =
        !query ||
        company.companyName?.toLowerCase().includes(query) ||
        primaryPoc?.name?.toLowerCase().includes(query) ||
        primaryPoc?.whatsapp?.toLowerCase().includes(query) ||
        (company.bills || []).some((bill) => bill.billNumber?.toLowerCase().includes(query))

      if (!hasMatch) {
        return false
      }

      if (statusFilter === FILTER_STATUS.ALL) {
        return true
      }

      if (statusFilter === FILTER_STATUS.OVERDUE) {
        return (company.bills || []).some((bill) => isBillOverdue(bill, settings))
      }

      const status = getCompanyStatus(company, settings)
      return status === statusFilter
    })
  }, [companies, search, statusFilter, settings])

  async function handleCreateCompany(event) {
    event.preventDefault()
    if (!newCompany.companyName.trim()) {
      window.alert('Company name is required.')
      return
    }

    if (!newCompany.pocs[0].name.trim()) {
      window.alert('Primary POC name is required.')
      return
    }

    if (!isValidWhatsApp(newCompany.pocs[0].whatsapp)) {
      window.alert('Primary WhatsApp number must contain at least 10 digits.')
      return
    }

    if (type === 'customer' && !newCompany.email.trim()) {
      window.alert('Customer email is required.')
      return
    }

    if (!isValidEmail(newCompany.email)) {
      window.alert('Company email format is invalid.')
      return
    }

    await createCompany(type, {
      ...newCompany,
      companyName: newCompany.companyName.trim(),
      pocs: newCompany.pocs.map((poc, index) => ({
        ...poc,
        isPrimary: index === 0,
      })),
    })

    setNewCompany(defaultNewCompany)
    setCreating(false)
  }

  async function handleDeleteCompany(id) {
    const ok = window.confirm('Delete this company and all bills? This cannot be undone.')
    if (!ok) {
      return
    }

    await deleteCompany(type, id)
  }

  return (
    <div className="stack-lg">
      <div className="panel">
        <div className="panel-title-row">
          <h2>{meta.title}</h2>
          <button className="btn btn-primary" onClick={() => setCreating((current) => !current)}>
            {creating ? 'Close' : `Add ${meta.singular}`}
          </button>
        </div>

        {creating ? (
          <form className="form-grid two-col" onSubmit={handleCreateCompany}>
            <label>
              Company Name
              <input
                value={newCompany.companyName}
                onChange={(event) =>
                  setNewCompany((current) => ({ ...current, companyName: event.target.value }))
                }
                minLength={2}
                required
              />
            </label>

            <label>
              Company Email
              <input
                type="email"
                value={newCompany.email}
                onChange={(event) =>
                  setNewCompany((current) => ({ ...current, email: event.target.value }))
                }
                placeholder={type === 'customer' ? 'required@example.com' : 'optional@example.com'}
                required={type === 'customer'}
              />
            </label>

            <label>
              Primary POC Name
              <input
                value={newCompany.pocs[0].name}
                onChange={(event) =>
                  setNewCompany((current) => ({
                    ...current,
                    pocs: [{ ...current.pocs[0], name: event.target.value }],
                  }))
                }
                minLength={2}
                required
              />
            </label>

            <label>
              Primary WhatsApp
              <input
                value={newCompany.pocs[0].whatsapp}
                onChange={(event) =>
                  setNewCompany((current) => ({
                    ...current,
                    pocs: [{ ...current.pocs[0], whatsapp: event.target.value }],
                  }))
                }
                pattern="[0-9+ -]{10,}"
                required
              />
            </label>

            <label className="full-width">
              Billing Address
              <textarea
                rows={3}
                value={newCompany.billingAddress || ''}
                onChange={(event) =>
                  setNewCompany((current) => ({
                    ...current,
                    billingAddress: event.target.value,
                    shippingAddress: current.useSeparateShippingAddress
                      ? current.shippingAddress
                      : event.target.value,
                  }))
                }
              />
            </label>

            <label className="inline-check full-width">
              <input
                type="checkbox"
                checked={Boolean(newCompany.useSeparateShippingAddress)}
                onChange={(event) =>
                  setNewCompany((current) => ({
                    ...current,
                    useSeparateShippingAddress: event.target.checked,
                    shippingAddress: event.target.checked ? current.shippingAddress : current.billingAddress,
                  }))
                }
              />
              Use different shipping address
            </label>

            {newCompany.useSeparateShippingAddress ? (
              <label className="full-width">
                Shipping Address
                <textarea
                  rows={3}
                  value={newCompany.shippingAddress || ''}
                  onChange={(event) =>
                    setNewCompany((current) => ({ ...current, shippingAddress: event.target.value }))
                  }
                />
              </label>
            ) : null}

            <label className="full-width">
              Notes
              <textarea
                rows={3}
                value={newCompany.notes}
                onChange={(event) =>
                  setNewCompany((current) => ({ ...current, notes: event.target.value }))
                }
              />
            </label>

            <button type="submit" className="btn btn-primary">
              Save {meta.singular}
            </button>
          </form>
        ) : null}
      </div>

      <section className="panel">
        <div className="table-controls">
          <input
            placeholder="Search company, POC, bill number, WhatsApp"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            minLength={0}
          />

          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value={FILTER_STATUS.ALL}>All Status</option>
            <option value={PAYMENT_STATUS.PENDING}>Pending</option>
            <option value={PAYMENT_STATUS.PARTIAL}>Partial</option>
            <option value={PAYMENT_STATUS.PAID}>Paid</option>
            <option value={FILTER_STATUS.OVERDUE}>Overdue</option>
          </select>
        </div>

        <div className="table-wrap">
          <table className="data-table mobile-card-table company-list-table">
            <thead>
              <tr>
                <th>Company</th>
                <th>Primary POC</th>
                <th>WhatsApp</th>
                <th>Total Pending</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((company) => {
                const primaryPoc = getCompanyPrimaryPoc(company)
                const status = getCompanyStatus(company, settings)

                return (
                  <tr key={company.id}>
                    <td data-label="Company">{company.companyName}</td>
                    <td data-label="Primary POC">{primaryPoc?.name || '-'}</td>
                    <td data-label="WhatsApp">{primaryPoc?.whatsapp || '-'}</td>
                    <td data-label="Total Pending">INR {getCompanyPendingAmount(company).toLocaleString('en-IN')}</td>
                    <td data-label="Status">
                      <StatusBadge status={status} />
                    </td>
                    <td data-label="Actions">
                      <div className="row-actions">
                        <Link className="btn btn-small btn-outline" to={`/${type}s/${company.id}`}>
                          View Details
                        </Link>
                        <button
                          type="button"
                          className="btn btn-small btn-ghost"
                          onClick={() => handleDeleteCompany(company.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
