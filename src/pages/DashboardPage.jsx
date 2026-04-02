import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { subscribeCompanies, subscribeSettings } from '../services/companyService'
import {
  getCompanyPendingAmount,
  getCompanyPrimaryPoc,
  isBillOverdue,
  PAYMENT_STATUS,
} from '../utils/payment'
import {
  buildCustomerBillReminder,
  buildCustomerCashReminder,
  buildCustomerPaidThankYou,
  sendWhatsAppMessage,
} from '../utils/messages'

function formatAmount(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}

export default function DashboardPage() {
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

  const summary = useMemo(() => {
    const customerPending = customers.reduce(
      (sum, company) => sum + getCompanyPendingAmount(company),
      0,
    )

    const manufacturerPending = manufacturers.reduce(
      (sum, company) => sum + getCompanyPendingAmount(company),
      0,
    )

    const overdueBills = [...customers, ...manufacturers].flatMap((company) =>
      (company.bills || [])
        .filter((bill) => isBillOverdue(bill, settings))
        .map((bill) => ({
          companyId: company.id,
          type: customers.some((item) => item.id === company.id) ? 'customer' : 'manufacturer',
          company,
          companyName: company.companyName,
          bill,
          primaryPoc: getCompanyPrimaryPoc(company),
        })),
    )

    return {
      customerPending,
      manufacturerPending,
      overdueCount: overdueBills.length,
      overdueBills,
    }
  }, [customers, manufacturers, settings])

  const activity = useMemo(() => {
    const items = []

    const paidBill = customers
      .flatMap((company) =>
        (company.bills || [])
          .filter((bill) => bill.status === PAYMENT_STATUS.PAID)
          .map((bill) => ({ companyName: company.companyName, bill })),
      )
      .sort((a, b) => String(b.bill.paymentDate || '').localeCompare(String(a.bill.paymentDate || '')))[0]

    if (paidBill) {
      items.push({
        type: 'success',
        title: `Payment Received - ${paidBill.companyName}`,
        meta: `Bill #${paidBill.bill.billNumber || '-'} • ${paidBill.bill.paymentDate || 'recent'}`,
        value: `+ ${formatAmount(paidBill.bill.amount)}`,
      })
    }

    const reminderSent = customers
      .flatMap((company) =>
        (company.bills || [])
          .filter((bill) => bill.lastReminderAt)
          .map((bill) => ({ companyName: company.companyName, bill })),
      )
      .sort((a, b) => String(b.bill.lastReminderAt || '').localeCompare(String(a.bill.lastReminderAt || '')))[0]

    if (reminderSent) {
      items.push({
        type: 'info',
        title: 'WhatsApp Reminder Sent',
        meta: `To: ${reminderSent.companyName} • ${format(new Date(reminderSent.bill.lastReminderAt), 'dd MMM, hh:mm a')}`,
        value: 'Delivered',
      })
    }

    const overdueBill = summary.overdueBills[0]
    if (overdueBill) {
      items.push({
        type: 'warn',
        title: `New Overdue Bill - ${overdueBill.companyName}`,
        meta: `Bill #${overdueBill.bill.billNumber || '-'} • ${overdueBill.bill.billDate || 'old due'}`,
        value: formatAmount(overdueBill.bill.amount),
      })
    }

    const latestManufacturer = manufacturers[manufacturers.length - 1]
    if (latestManufacturer) {
      items.push({
        type: 'neutral',
        title: 'New Manufacturer Added',
        meta: latestManufacturer.companyName,
        value: 'New',
      })
    }

    return items.slice(0, 4)
  }, [customers, manufacturers, summary.overdueBills])

  async function handleSendReminder(item) {
    if (item.type !== 'customer' || !item.primaryPoc) {
      return
    }

    const method = String(item.bill.paymentMethod || '').trim().toLowerCase()
    const isPaid = item.bill.status === PAYMENT_STATUS.PAID
    const messageCore = isPaid
      ? buildCustomerPaidThankYou({
          pocName: item.primaryPoc.name,
          companyName: item.companyName,
          bill: item.bill,
        })
      : method === 'cash'
        ? buildCustomerCashReminder({
            pocName: item.primaryPoc.name,
            bill: item.bill,
          })
        : buildCustomerBillReminder({
            pocName: item.primaryPoc.name,
            companyName: item.companyName,
            bill: item.bill,
          })

    sendWhatsAppMessage(item.primaryPoc.whatsapp, messageCore)
  }

  return (
    <div className="stack-lg">
      <section className="welcome-strip">
        <h2>Welcome back, Zohair</h2>
        <p className="muted">Here is the current financial status of AL-BURHAN Industrial Drives today.</p>
      </section>

      <section className="dashboard-metrics">
        <article className="hero-card hero-card-red">
          <p>Total Pending Customers</p>
          <h3>{formatAmount(summary.customerPending)}</h3>
          <span>Track collections in real time</span>
        </article>

        <article className="hero-card hero-card-blue">
          <p>Total Pending Manufacturers</p>
          <h3>{formatAmount(summary.manufacturerPending)}</h3>
          <span>{manufacturers.length} Active Manufacturers</span>
        </article>

        <article className="hero-card hero-card-orange">
          <p>Overdue Bills</p>
          <h3>{formatAmount(summary.overdueBills.reduce((sum, row) => sum + Number(row.bill.amount || 0), 0))}</h3>
          <span>{summary.overdueCount} Customer Bills Overdue</span>
        </article>
      </section>

      <section className="dashboard-grid-two">
        <article className="panel quick-panel">
          <h3>Quick Actions</h3>
          <div className="stack-md" style={{ marginTop: '0.8rem' }}>
            <Link to="/customers" className="btn btn-primary">Add New Customer</Link>
            <Link to="/manufacturers" className="btn btn-outline">Add New Manufacturer</Link>
            <button className="btn btn-ghost" onClick={() => summary.overdueBills[0] && handleSendReminder(summary.overdueBills[0])}>
              Send Bulk WhatsApp Reminders
            </button>
            <button className="btn btn-ghost" type="button">Generate Monthly Report</button>
          </div>
        </article>

        <article className="panel activity-panel">
          <div className="panel-title-row">
            <h3>Recent Activity</h3>
            <Link to="/whatsapp-logs" className="panel-link">View All</Link>
          </div>

          <div className="activity-list">
            {activity.length === 0 ? (
              <p className="muted">No recent activity yet.</p>
            ) : (
              activity.map((item, index) => (
                <div className="activity-row" key={`${item.title}_${index}`}>
                  <div>
                    <p className="activity-title">{item.title}</p>
                    <p className="muted activity-meta">{item.meta}</p>
                  </div>
                  <strong className={`activity-value activity-${item.type}`}>{item.value}</strong>
                </div>
              ))
            )}
          </div>
        </article>
      </section>

      <section className="bottom-stats">
        <article>
          <p>Total Ledgers</p>
          <strong>{customers.length + manufacturers.length}</strong>
        </article>
        <article>
          <p>WhatsApp Automation</p>
          <strong>98% Success</strong>
        </article>
        <article>
          <p>Pending Requests</p>
          <strong>{summary.overdueCount}</strong>
        </article>
      </section>
    </div>
  )
}
