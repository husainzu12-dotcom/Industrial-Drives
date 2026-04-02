import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { subscribeCompanies, subscribeSettings } from '../services/companyService'
import { getCompanyPendingAmount, getCompanyPrimaryPoc, isBillOverdue } from '../utils/payment'

export default function LedgersPage() {
  const [customers, setCustomers] = useState([])
  const [manufacturers, setManufacturers] = useState([])
  const [settings, setSettings] = useState({ billReminderDays: 22, cashReminderDays: 12 })

  useEffect(() => {
    const unsubCustomers = subscribeCompanies('customer', setCustomers)
    const unsubManufacturers = subscribeCompanies('manufacturer', setManufacturers)
    const unsubSettings = subscribeSettings(setSettings)

    return () => {
      unsubCustomers()
      unsubManufacturers()
      unsubSettings()
    }
  }, [])

  const rows = useMemo(() => {
    return [...customers, ...manufacturers]
      .map((company) => {
        const type = customers.some((item) => item.id === company.id) ? 'customer' : 'manufacturer'
        return {
          id: company.id,
          type,
          companyName: company.companyName,
          primaryPoc: getCompanyPrimaryPoc(company),
          pending: getCompanyPendingAmount(company),
          overdue: (company.bills || []).some((bill) => isBillOverdue(bill, settings)),
          billsCount: (company.bills || []).length,
        }
      })
      .sort((a, b) => b.pending - a.pending)
  }, [customers, manufacturers, settings])

  return (
    <section className="panel">
      <div className="panel-title-row">
        <h2>Ledgers</h2>
        <p className="muted">Combined working summary of customers and manufacturers.</p>
      </div>

      <div className="table-wrap">
        <table className="data-table mobile-card-table ledgers-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Type</th>
              <th>Primary POC</th>
              <th>Pending</th>
              <th>Bills</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td data-label="Company">{row.companyName}</td>
                <td data-label="Type">{row.type}</td>
                <td data-label="Primary POC">{row.primaryPoc?.name || '-'}</td>
                <td data-label="Pending">INR {row.pending.toLocaleString('en-IN')}</td>
                <td data-label="Bills">{row.billsCount}</td>
                <td data-label="Status">{row.overdue ? 'Overdue' : 'Active'}</td>
                <td data-label="Action">
                  <Link className="btn btn-small btn-outline" to={`/${row.type}s/${row.id}`}>
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
