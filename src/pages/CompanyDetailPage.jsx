import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { addDays, format as formatDate } from 'date-fns'
import {
  deleteCompany,
  addWhatsAppLog,
  subscribeCompany,
  subscribeSettings,
  updateCompany,
} from '../services/companyService'
import {
  PAYMENT_STATUS,
  uid,
} from '../utils/payment'
import {
  buildCustomerBillReminder,
  buildCustomerCashReminder,
  buildCustomerPaidThankYou,
  sendGmailMessage,
  sendWhatsAppMessage,
} from '../utils/messages'
import { openPrintableBill } from '../utils/bill'
import StatusBadge from '../components/StatusBadge'

const roles = ['Accounts', 'Owner', 'Manager']
const PRODUCT_CATALOG = {
  pulleys: 200,
  sprockets: 120,
  coupling: 250,
  'rubber tyre': 80,
}
const PRODUCT_OPTIONS = Object.keys(PRODUCT_CATALOG)

function sanitizeItemProduct(productName) {
  const normalized = String(productName || '').toLowerCase()
  return PRODUCT_OPTIONS.includes(normalized) ? normalized : 'pulleys'
}

function createEmptyBillItem() {
  return {
    id: uid('item'),
    productName: 'pulleys',
    qty: 1,
  }
}

function normalizeBillItems(items = []) {
  if (!Array.isArray(items) || items.length === 0) {
    return [createEmptyBillItem()]
  }

  return items.map((item) => ({
    id: item.id || uid('item'),
    productName: sanitizeItemProduct(item.productName),
    qty: Number(item.qty || 1),
  }))
}

function getItemsTotalAmount(items = []) {
  return normalizeBillItems(items).reduce(
    (total, item) => total + Number(item.qty || 0) * Number(PRODUCT_CATALOG[item.productName] || 0),
    0,
  )
}

function getTypeLabel(type) {
  return type === 'manufacturer' ? 'Manufacturer' : 'Customer'
}

function emptyBill() {
  const items = [createEmptyBillItem()]
  return {
    id: uid('bill'),
    billNumber: '',
    billDate: '',
    items,
    amount: getItemsTotalAmount(items),
    includeGst: 'no',
    dueDate: '',
    status: PAYMENT_STATUS.PENDING,
    paymentMethod: '',
    paymentDate: '',
  }
}

function normalizeBill(bill = {}) {
  const legacyProduct = sanitizeItemProduct(bill.productName)
  const legacyQty = Number(bill.qty || 1)
  const items =
    Array.isArray(bill.items) && bill.items.length
      ? normalizeBillItems(bill.items)
      : normalizeBillItems([{ productName: legacyProduct, qty: legacyQty }])

  return {
    ...emptyBill(),
    ...bill,
    dueDate: bill.dueDate || bill.billDate || '',
    items,
    amount: getItemsTotalAmount(items),
  }
}

function isValidEmail(value) {
  return !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

function isValidWhatsApp(value) {
  const digits = String(value || '').replace(/[^\d]/g, '')
  return digits.length >= 10
}

function validateCompanyDetails(company) {
  if (!company.companyName?.trim()) {
    return 'Company name is required.'
  }

  if (company.email && !isValidEmail(company.email)) {
    return 'Company email format is invalid.'
  }

  return ''
}

function validatePocs(company) {
  if (!company.pocs?.length) {
    return 'At least one POC is required.'
  }

  const primaryPoc = company.pocs.find((poc) => poc.isPrimary) || company.pocs[0]
  if (!primaryPoc?.name?.trim()) {
    return 'Primary POC name is required.'
  }

  if (!isValidWhatsApp(primaryPoc?.whatsapp)) {
    return 'Primary POC WhatsApp number must contain at least 10 digits.'
  }

  const invalidPoc = company.pocs.find(
    (poc) => !poc.name?.trim() || !isValidWhatsApp(poc.whatsapp) || !isValidEmail(poc.email),
  )
  if (invalidPoc) {
    return 'Every POC must have a valid name and WhatsApp number.'
  }

  return ''
}

function validateBill(bill) {
  if (!bill.billNumber?.trim()) {
    return 'Bill number is required.'
  }

  if (!bill.billDate) {
    return 'Bill date is required.'
  }

  if (!bill.dueDate) {
    return 'Due date is required.'
  }

  if (!Array.isArray(bill.items) || bill.items.length === 0) {
    return 'Add at least one product item.'
  }

  const invalidItem = bill.items.find(
    (item) => !PRODUCT_OPTIONS.includes(String(item.productName || '').toLowerCase()) || Number(item.qty) <= 0,
  )
  if (invalidItem) {
    return 'Each product item must have a valid product and qty greater than zero.'
  }

  if (Number(bill.amount) <= 0) {
    return 'Amount must be greater than zero.'
  }

  if (!['yes', 'no'].includes(String(bill.includeGst ?? 'no'))) {
    return 'Include GST must be Yes or No.'
  }

  if (!['pending', 'partial', 'paid'].includes(bill.status)) {
    return 'Bill status is invalid.'
  }

  if (bill.status === 'paid') {
    if (!bill.paymentDate) {
      return 'Payment date is required when status is Paid.'
    }
    if (!bill.paymentMethod?.trim()) {
      return 'Payment method is required when status is Paid.'
    }
  }

  return ''
}

export default function CompanyDetailPage({ type }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [company, setCompany] = useState(null)
  const [settings, setSettings] = useState({ billReminderDays: 22, cashReminderDays: 12 })
  const [newBill, setNewBill] = useState(emptyBill)
  const [reminderChannelByBill, setReminderChannelByBill] = useState({})

  useEffect(() => {
    const unsubCompany = subscribeCompany(type, id, (nextCompany) => {
      if (!nextCompany) {
        setCompany(nextCompany)
        return
      }

      setCompany({
        ...nextCompany,
        bills: (nextCompany.bills || []).map(normalizeBill),
      })
    })
    const unsubSettings = subscribeSettings(setSettings)

    return () => {
      unsubCompany()
      unsubSettings()
    }
  }, [type, id])

  if (company === null) {
    return (
      <section className="panel">
        <p className="muted">Loading company details...</p>
      </section>
    )
  }

  async function savePatch(patch) {
    try {
      await updateCompany(type, id, patch)
      return true
    } catch (error) {
      window.alert(`Update failed: ${error.message || 'Unable to save changes.'}`)
      return false
    }
  }

  async function handleDeleteCompany() {
    const ok = window.confirm('Delete this company and its full payment history?')
    if (!ok) {
      return
    }

    await deleteCompany(type, id)
    navigate(`/${type}s`)
  }

  function updateCompanyField(field, value) {
    setCompany((current) => ({ ...current, [field]: value }))
  }

  function updatePoc(pocId, key, value) {
    setCompany((current) => ({
      ...current,
      pocs: current.pocs.map((poc) =>
        poc.id === pocId
          ? {
              ...poc,
              [key]: value,
            }
          : poc,
      ),
    }))
  }

  function setPrimaryPoc(pocId) {
    setCompany((current) => ({
      ...current,
      pocs: current.pocs.map((poc) => ({
        ...poc,
        isPrimary: poc.id === pocId,
      })),
    }))
  }

  function addPoc() {
    setCompany((current) => ({
      ...current,
      pocs: [
        ...current.pocs,
        {
          id: uid('poc'),
          name: '',
          role: 'Accounts',
          whatsapp: '',
          email: '',
          isPrimary: false,
        },
      ],
    }))
  }

  function deletePoc(pocId) {
    setCompany((current) => {
      if (current.pocs.length === 1) {
        return current
      }

      const remaining = current.pocs.filter((poc) => poc.id !== pocId)
      if (!remaining.some((poc) => poc.isPrimary)) {
        remaining[0].isPrimary = true
      }

      return {
        ...current,
        pocs: remaining,
      }
    })
  }

  async function savePocs() {
    const detailsError = validateCompanyDetails(company)
    if (detailsError) {
      window.alert(detailsError)
      return
    }

    const pocError = validatePocs(company)
    if (pocError) {
      window.alert(pocError)
      return
    }

    const ok = await savePatch({ pocs: company.pocs })
    if (!ok) {
      return
    }

    window.alert('POC details updated successfully.')
  }

  function updateBill(billId, key, value) {
    setCompany((current) => ({
      ...current,
      bills: current.bills.map((bill) =>
        bill.id === billId
          ? {
              ...bill,
              [key]: value,
            }
          : bill,
      ),
    }))
  }

  function addNewBillItem() {
    setNewBill((current) => {
      const items = [...normalizeBillItems(current.items), createEmptyBillItem()]
      return {
        ...current,
        items,
        amount: getItemsTotalAmount(items),
      }
    })
  }

  function removeNewBillItem(itemId) {
    setNewBill((current) => {
      const filtered = normalizeBillItems(current.items).filter((item) => item.id !== itemId)
      const items = filtered.length ? filtered : [createEmptyBillItem()]
      return {
        ...current,
        items,
        amount: getItemsTotalAmount(items),
      }
    })
  }

  function updateNewBillItem(itemId, key, value) {
    setNewBill((current) => {
      const items = normalizeBillItems(current.items).map((item) =>
        item.id === itemId
          ? {
              ...item,
              [key]: key === 'productName' ? sanitizeItemProduct(value) : Number(value),
            }
          : item,
      )
      return {
        ...current,
        items,
        amount: getItemsTotalAmount(items),
      }
    })
  }

  function addBillItem(billId) {
    setCompany((current) => ({
      ...current,
      bills: current.bills.map((bill) => {
        if (bill.id !== billId) {
          return bill
        }
        const items = [...normalizeBillItems(bill.items), createEmptyBillItem()]
        return {
          ...bill,
          items,
          amount: getItemsTotalAmount(items),
        }
      }),
    }))
  }

  function removeBillItem(billId, itemId) {
    setCompany((current) => ({
      ...current,
      bills: current.bills.map((bill) => {
        if (bill.id !== billId) {
          return bill
        }
        const filtered = normalizeBillItems(bill.items).filter((item) => item.id !== itemId)
        const items = filtered.length ? filtered : [createEmptyBillItem()]
        return {
          ...bill,
          items,
          amount: getItemsTotalAmount(items),
        }
      }),
    }))
  }

  function updateBillItem(billId, itemId, key, value) {
    setCompany((current) => ({
      ...current,
      bills: current.bills.map((bill) => {
        if (bill.id !== billId) {
          return bill
        }
        const items = normalizeBillItems(bill.items).map((item) =>
          item.id === itemId
            ? {
                ...item,
                [key]: key === 'productName' ? sanitizeItemProduct(value) : Number(value),
              }
            : item,
        )
        return {
          ...bill,
          items,
          amount: getItemsTotalAmount(items),
        }
      }),
    }))
  }

  async function saveBill(billId) {
    const bill = company.bills.find((item) => item.id === billId)
    if (!bill) {
      return
    }

    const billError = validateBill(bill)
    if (billError) {
      window.alert(billError)
      return
    }

    const saved = await savePatch({ bills: company.bills })
    if (!saved) {
      return
    }
  }

  function handleGenerateBill(bill) {
    const billError = validateBill(bill)
    if (billError) {
      window.alert(`Fix bill before generating: ${billError}`)
      return
    }

    if (!bill.paymentMethod?.trim()) {
      window.alert('Select payment method before generating bill.')
      return
    }

    if (String(bill.includeGst ?? 'no') === 'yes') {
      if (!settings.ownerGstin?.trim() || !settings.ownerPan?.trim()) {
        window.alert('Owner GSTIN and PAN are required in Settings when Include GST is Yes.')
        return
      }
    }

    openPrintableBill({
      company,
      bill,
      type,
      owner: {
        name: settings.ownerName,
        email: settings.ownerEmail,
        gstin: settings.ownerGstin,
        pan: settings.ownerPan,
      },
    })
  }

  async function addBill(event) {
    event.preventDefault()

    if (!newBill.billNumber && !newBill.amount) {
      return
    }

    const billWithDefaults = {
      ...newBill,
      items: normalizeBillItems(newBill.items),
      amount: getItemsTotalAmount(newBill.items),
    }

    const billError = validateBill(billWithDefaults)
    if (billError) {
      window.alert(billError)
      return
    }

    const bills = [...(company.bills || []), billWithDefaults]
    const saved = await savePatch({ bills })
    if (!saved) {
      return
    }

    setCompany((current) => ({ ...current, bills }))
    setNewBill(emptyBill())
  }

  async function deleteBill(billId) {
    const ok = window.confirm('Delete this bill entry?')
    if (!ok) {
      return
    }

    const bills = company.bills.filter((bill) => bill.id !== billId)
    const saved = await savePatch({ bills })
    if (!saved) {
      return
    }

    setCompany((current) => ({ ...current, bills }))
  }

  function formatCalendarDateRange(dueDate) {
    const start = new Date(dueDate)
    const end = addDays(start, 1)
    return {
      start: formatDate(start, 'yyyyMMdd'),
      end: formatDate(end, 'yyyyMMdd'),
    }
  }

  function setReminder(bill) {
    const reminderDate = bill?.paymentDate || bill?.dueDate || bill?.billDate
    if (!reminderDate) {
      window.alert('Set payment date (or due date) before adding a reminder.')
      return
    }

    const { start, end } = formatCalendarDateRange(reminderDate)
    const products = normalizeBillItems(bill.items)
      .map((item) => `${item.productName} x ${item.qty}`)
      .join(', ')
    const title = `${company.companyName} - Bill ${bill.billNumber || '-'} Due`
    const dateLabel = bill?.paymentDate ? 'Payment Date' : bill?.dueDate ? 'Due Date' : 'Bill Date'
    const details = `Bill No: ${bill.billNumber || '-'}\n${dateLabel}: ${reminderDate}\nAmount: INR ${Number(
      bill.amount || 0,
    ).toLocaleString('en-IN')}\nProducts: ${products}`
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${start}/${end}&details=${encodeURIComponent(details)}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function sendReminder(bill, channel = 'whatsapp') {
    const targetPoc = (company.pocs || []).find((poc) => poc.isPrimary) || company.pocs?.[0]
    if (!targetPoc) {
      window.alert('Primary POC not found.')
      return
    }

    const method = String(bill.paymentMethod || '').trim().toLowerCase()
    const isPaid = bill.status === PAYMENT_STATUS.PAID
    const message = isPaid
      ? buildCustomerPaidThankYou({
          pocName: targetPoc.name,
          companyName: company.companyName,
          bill,
        })
      : method === 'cash'
        ? buildCustomerCashReminder({
            pocName: targetPoc.name,
            bill,
          })
        : buildCustomerBillReminder({
            pocName: targetPoc.name,
            companyName: company.companyName,
            bill,
          })

    const isGmail = channel === 'gmail'
    let sent = false

    if (isGmail) {
      const targetEmail = String(company.email || targetPoc.email || '').trim()
      if (!targetEmail) {
        window.alert('No email found. Add company email before sending Gmail reminder.')
        return
      }

      sent = sendGmailMessage(
        targetEmail,
        `Payment Reminder - ${company.companyName} - Bill ${bill.billNumber || '-'}`,
        message,
      )
    } else {
      if (!targetPoc.whatsapp) {
        window.alert('No WhatsApp number found for primary contact.')
        return
      }

      sent = sendWhatsAppMessage(targetPoc.whatsapp, message)
    }

    if (!sent) {
      window.alert('Unable to open reminder channel. Check popup settings and contact details.')
      return
    }

    addWhatsAppLog({
      type: isGmail ? 'reminder-gmail' : 'reminder',
      companyName: company.companyName,
      pocName: targetPoc.name || '-',
      billNumber: bill.billNumber,
      messagePreview: `${isPaid ? 'Thank-you' : 'Reminder'} opened via ${isGmail ? 'Gmail' : 'WhatsApp'}`,
    })
  }

  return (
    <div className="stack-lg">
      <section className="panel">
        <div className="panel-title-row">
          <h2>{getTypeLabel(type)} Details</h2>
          <div className="row-actions">
            <Link className="btn btn-outline" to={`/${type}s`}>
              Back to List
            </Link>
            <button className="btn btn-ghost" onClick={handleDeleteCompany}>
              Delete Company
            </button>
          </div>
        </div>

        <div className="form-grid two-col">
          <label>
            Company Name
            <input
              value={company.companyName || ''}
              onChange={(event) => updateCompanyField('companyName', event.target.value)}
              minLength={2}
              required
            />
          </label>

          <label>
            Company Email
            <input
              value={company.email || ''}
              onChange={(event) => updateCompanyField('email', event.target.value)}
              type="email"
              placeholder="optional@example.com"
            />
          </label>

          <label className="full-width">
            Billing Address
            <textarea
              rows={3}
              value={company.billingAddress || ''}
              onChange={(event) =>
                setCompany((current) => ({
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
              checked={Boolean(company.useSeparateShippingAddress)}
              onChange={(event) =>
                setCompany((current) => ({
                  ...current,
                  useSeparateShippingAddress: event.target.checked,
                  shippingAddress: event.target.checked
                    ? current.shippingAddress || ''
                    : current.billingAddress || '',
                }))
              }
            />
            Use different shipping address
          </label>

          {company.useSeparateShippingAddress ? (
            <label className="full-width">
              Shipping Address
              <textarea
                rows={3}
                value={company.shippingAddress || ''}
                onChange={(event) => updateCompanyField('shippingAddress', event.target.value)}
              />
            </label>
          ) : null}

          <label className="full-width">
            Notes
            <textarea
              rows={3}
              value={company.notes || ''}
              onChange={(event) => updateCompanyField('notes', event.target.value)}
            />
          </label>
        </div>

        <button
          className="btn btn-primary"
          type="button"
          onClick={async () => {
            const detailsError = validateCompanyDetails(company)
            if (detailsError) {
              window.alert(detailsError)
              return
            }

            const ok = await savePatch({
              companyName: String(company.companyName || '').trim(),
              email: String(company.email || '').trim(),
              billingAddress: String(company.billingAddress || '').trim(),
              shippingAddress: company.useSeparateShippingAddress
                ? String(company.shippingAddress || '').trim()
                : String(company.billingAddress || '').trim(),
              useSeparateShippingAddress: Boolean(company.useSeparateShippingAddress),
              notes: String(company.notes || '').trim(),
            })
            if (!ok) {
              return
            }

            window.alert(
              type === 'manufacturer'
                ? 'Manufacturer details updated successfully.'
                : 'Customer details updated successfully.',
            )
          }}
        >
          {type === 'manufacturer' ? 'Update Manufacturer Details' : 'Update Customer Details'}
        </button>
      </section>

      <section className="panel">
        <div className="panel-title-row">
          <h3>Points of Contact (POCs)</h3>
          <button className="btn btn-outline" onClick={addPoc}>
            Add POC
          </button>
        </div>

        <div className="stack-md">
          {(company.pocs || []).map((poc) => (
            <article className="soft-card" key={poc.id}>
              <div className="form-grid two-col">
                <label>
                  Name
                  <input
                    value={poc.name}
                    onChange={(event) => updatePoc(poc.id, 'name', event.target.value)}
                    minLength={2}
                    required
                  />
                </label>

                <label>
                  Role
                  <select
                    value={poc.role}
                    onChange={(event) => updatePoc(poc.id, 'role', event.target.value)}
                  >
                    {roles.map((role) => (
                      <option value={role} key={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  WhatsApp Number
                  <input
                    value={poc.whatsapp}
                    onChange={(event) => updatePoc(poc.id, 'whatsapp', event.target.value)}
                    pattern="[0-9+ -]{10,}"
                    required
                  />
                </label>

                <label>
                  Email
                  <input
                    value={poc.email || ''}
                    onChange={(event) => updatePoc(poc.id, 'email', event.target.value)}
                    type="email"
                  />
                </label>
              </div>

              <div className="row-actions">
                <label className="inline-check">
                  <input
                    type="radio"
                    name="primary-poc"
                    checked={poc.isPrimary}
                    onChange={() => setPrimaryPoc(poc.id)}
                  />
                  Primary POC
                </label>

                <button
                  className="btn btn-small btn-ghost"
                  type="button"
                  onClick={() => deletePoc(poc.id)}
                  disabled={(company.pocs || []).length === 1}
                >
                  Delete POC
                </button>
              </div>
            </article>
          ))}
        </div>

        <button className="btn btn-primary" type="button" onClick={savePocs}>
          Update POC Details
        </button>
      </section>

      <section className="panel">
        <h3>Add Bill / Payment Entry</h3>

        <form className="form-grid three-col" onSubmit={addBill}>
          <label>
            Bill Number
            <input
              value={newBill.billNumber}
              onChange={(event) => setNewBill((current) => ({ ...current, billNumber: event.target.value }))}
              minLength={1}
              required
            />
          </label>

          <label>
            Bill Date
            <input
              type="date"
              value={newBill.billDate}
              onChange={(event) => setNewBill((current) => ({ ...current, billDate: event.target.value }))}
              required
            />
          </label>

          <label>
            Due Date
            <input
              type="date"
              value={newBill.dueDate}
              onChange={(event) => setNewBill((current) => ({ ...current, dueDate: event.target.value }))}
              required
            />
          </label>

          <label>
            Amount
            <input
              type="number"
              value={newBill.amount}
              readOnly
            />
          </label>

          <div className="full-width stack-sm">
            <div className="panel-title-row">
              <h4>Products</h4>
              <button className="btn btn-small btn-outline" type="button" onClick={addNewBillItem}>
                Add Product
              </button>
            </div>
            {normalizeBillItems(newBill.items).map((item) => (
              <div key={item.id} className="form-grid three-col">
                <label>
                  Product Name
                  <select
                    value={item.productName}
                    onChange={(event) => updateNewBillItem(item.id, 'productName', event.target.value)}
                  >
                    {PRODUCT_OPTIONS.map((product) => (
                      <option key={product} value={product}>
                        {product}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Qty
                  <input
                    type="number"
                    min="1"
                    value={item.qty}
                    onChange={(event) => updateNewBillItem(item.id, 'qty', event.target.value)}
                  />
                </label>

                <div className="row-actions">
                  <button
                    className="btn btn-small btn-ghost"
                    type="button"
                    onClick={() => removeNewBillItem(item.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <label>
            Include GST
            <select
              value={newBill.includeGst}
              onChange={(event) => setNewBill((current) => ({ ...current, includeGst: event.target.value }))}
              required
            >
              <option value="no">No</option>
              <option value="yes">Yes</option>
            </select>
          </label>

          <label>
            Status
            <select
              value={newBill.status}
              onChange={(event) => setNewBill((current) => ({ ...current, status: event.target.value }))}
            >
              <option value={PAYMENT_STATUS.PENDING}>Pending</option>
              <option value={PAYMENT_STATUS.PARTIAL}>Partial</option>
              <option value={PAYMENT_STATUS.PAID}>Paid</option>
            </select>
          </label>

          <label>
            Payment Method
            <input
              value={newBill.paymentMethod}
              onChange={(event) => setNewBill((current) => ({ ...current, paymentMethod: event.target.value }))}
              required={newBill.status === PAYMENT_STATUS.PAID}
            />
          </label>

          <label>
            Payment Date
            <input
              type="date"
              value={newBill.paymentDate}
              onChange={(event) => setNewBill((current) => ({ ...current, paymentDate: event.target.value }))}
              required={newBill.status === PAYMENT_STATUS.PAID}
            />
          </label>

          <button type="submit" className="btn btn-primary">
            Add Entry
          </button>
        </form>
      </section>

      <section className="panel">
        <h3>Bills & Payment History</h3>
        <div className="table-wrap">
          <table className="data-table bill-history-table mobile-card-table">
            <thead>
              <tr>
                <th>Bill</th>
                <th>Date</th>
                <th>Due Date</th>
                <th>Amount</th>
                <th>Product</th>
                <th>Qty</th>
                <th>Include GST</th>
                <th>Status</th>
                <th>Method</th>
                <th>Payment Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {(company.bills || []).map((bill) => (
                <tr key={bill.id}>
                  <td data-label="Bill">
                    <input
                      value={bill.billNumber || ''}
                      onChange={(event) => updateBill(bill.id, 'billNumber', event.target.value)}
                        minLength={1}
                        required
                    />
                  </td>
                  <td data-label="Date">
                    <input
                      type="date"
                      value={bill.billDate || ''}
                      onChange={(event) => updateBill(bill.id, 'billDate', event.target.value)}
                        required
                    />
                  </td>
                  <td data-label="Due Date">
                    <input
                      type="date"
                      value={bill.dueDate || ''}
                      onChange={(event) => updateBill(bill.id, 'dueDate', event.target.value)}
                      required
                    />
                  </td>
                  <td data-label="Amount">
                    <input
                      type="number"
                      value={bill.amount || ''}
                      readOnly
                    />
                  </td>
                  <td data-label="Product">
                    <div className="stack-sm">
                      {normalizeBillItems(bill.items).map((item) => (
                        <select
                          key={item.id}
                          value={item.productName}
                          onChange={(event) => updateBillItem(bill.id, item.id, 'productName', event.target.value)}
                        >
                          {PRODUCT_OPTIONS.map((product) => (
                            <option key={product} value={product}>
                              {product}
                            </option>
                          ))}
                        </select>
                      ))}
                    </div>
                  </td>
                  <td data-label="Qty">
                    <div className="stack-sm">
                      {normalizeBillItems(bill.items).map((item) => (
                        <div key={item.id} className="row-actions">
                          <input
                            type="number"
                            min="1"
                            value={item.qty}
                            onChange={(event) => updateBillItem(bill.id, item.id, 'qty', event.target.value)}
                            required
                          />
                          <button
                            type="button"
                            className="btn btn-small btn-ghost"
                            onClick={() => removeBillItem(bill.id, item.id)}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        className="btn btn-small btn-outline"
                        onClick={() => addBillItem(bill.id)}
                      >
                        Add Product
                      </button>
                    </div>
                  </td>
                  <td data-label="Include GST">
                    <select
                      value={bill.includeGst ?? 'no'}
                      onChange={(event) => updateBill(bill.id, 'includeGst', event.target.value)}
                    >
                      <option value="no">No</option>
                      <option value="yes">Yes</option>
                    </select>
                  </td>
                  <td data-label="Status">
                    <select
                      value={bill.status}
                      onChange={(event) => updateBill(bill.id, 'status', event.target.value)}
                    >
                      <option value={PAYMENT_STATUS.PENDING}>Pending</option>
                      <option value={PAYMENT_STATUS.PARTIAL}>Partial</option>
                      <option value={PAYMENT_STATUS.PAID}>Paid</option>
                    </select>
                    <StatusBadge status={bill.status} />
                  </td>
                  <td data-label="Method">
                    <input
                      value={bill.paymentMethod || ''}
                      onChange={(event) => updateBill(bill.id, 'paymentMethod', event.target.value)}
                    />
                  </td>
                  <td data-label="Payment Date">
                    <input
                      type="date"
                      value={bill.paymentDate || ''}
                      onChange={(event) => updateBill(bill.id, 'paymentDate', event.target.value)}
                    />
                  </td>
                  <td data-label="Actions">
                    <div className="bill-actions">
                      {type === 'customer' ? (
                        <select
                          value={reminderChannelByBill[bill.id] || 'whatsapp'}
                          onChange={(event) =>
                            setReminderChannelByBill((current) => ({
                              ...current,
                              [bill.id]: event.target.value,
                            }))
                          }
                        >
                          <option value="whatsapp">WhatsApp</option>
                          <option value="gmail">Gmail</option>
                        </select>
                      ) : null}
                      <button type="button" className="btn btn-small btn-outline" onClick={() => saveBill(bill.id)}>
                        Save
                      </button>
                      {type === 'customer' ? (
                        <button
                          type="button"
                          className="btn btn-small btn-primary"
                          onClick={() => sendReminder(bill, reminderChannelByBill[bill.id] || 'whatsapp')}
                        >
                          Send Reminder
                        </button>
                      ) : null}
                      {type === 'manufacturer' ? (
                        <button
                          type="button"
                          className="btn btn-small btn-primary"
                          onClick={() => setReminder(bill)}
                        >
                          Set Reminder
                        </button>
                      ) : null}
                      <button type="button" className="btn btn-small btn-outline" onClick={() => handleGenerateBill(bill)}>
                        Generate Bill
                      </button>
                      <button type="button" className="btn btn-small btn-ghost" onClick={() => deleteBill(bill.id)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel muted-note">
        <p>
          {type === 'manufacturer'
            ? 'Use Set Reminder to create a Google Calendar due-date reminder for each manufacturer bill.'
            : 'Use Send Reminder for customer bills via WhatsApp or Gmail.'}
        </p>
      </section>
    </div>
  )
}
