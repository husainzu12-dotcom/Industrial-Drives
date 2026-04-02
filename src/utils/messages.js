import { format } from 'date-fns'

function inr(amount) {
  return Number(amount || 0).toLocaleString('en-IN')
}

const PRODUCT_CATALOG = {
  pulleys: 200,
  sprockets: 120,
  coupling: 250,
  'rubber tyre': 80,
}

function formatBillDate(dateString) {
  if (!dateString) {
    return '-'
  }

  return format(new Date(dateString), 'dd MMM yyyy')
}

function getBillItemsSummary(bill) {
  const fallbackItems = [{ productName: bill.productName || 'pulleys', qty: bill.qty || 1 }]
  const rawItems = Array.isArray(bill.items) && bill.items.length ? bill.items : fallbackItems
  const lines = rawItems.map((item) => {
    const productName = String(item.productName || 'pulleys').toLowerCase()
    const qty = Number(item.qty || 1)
    const unit = Number(PRODUCT_CATALOG[productName] || 0)
    const amount = qty * unit
    return `- ${productName}: ${qty} x INR ${inr(unit)} = INR ${inr(amount)}`
  })
  return lines.join('\n')
}

export function buildCustomerBillReminder({ pocName, companyName, bill }) {
  return `Hello ${pocName},\n\nThis is a reminder regarding payment for ${companyName}\nBill No: ${bill.billNumber || '-'}\nBill Date: ${formatBillDate(bill.billDate)}\nAmount: INR ${inr(bill.amount)}\nProducts:\n${getBillItemsSummary(bill)}\n\nPlease make the payment at the earliest.\n- AL-BURHAN Industrial Drives`
}

export function buildCustomerCashReminder({ pocName, bill }) {
  return `Hello ${pocName},\n\nYour cash payment of INR ${inr(bill.amount)} is pending.\nProducts:\n${getBillItemsSummary(bill)}\n\nPlease make the payment at the earliest.\n- AL-BURHAN Industrial Drives`
}

export function buildCustomerPaidThankYou({ pocName, companyName, bill }) {
  return `Hello ${pocName},\n\nThank you for doing business with us.\nCompany: ${companyName}\nBill No: ${bill.billNumber || '-'}\nReceived Amount: INR ${inr(bill.amount)}\nProducts:\n${getBillItemsSummary(bill)}\n\nWe appreciate your continued support.\n- AL-BURHAN Industrial Drives`
}

export function buildCustomerPaymentConfirmation({ pocName, bill }) {
  return `Hello ${pocName},\n\nThank you for making the payment.\nBill No: ${bill.billNumber || '-'}\nAmount: INR ${inr(bill.amount)}\nReceived on: ${formatBillDate(bill.paymentDate)}\n- AL-BURHAN Industrial Drives`
}

export function buildManufacturerPaymentConfirmation({ pocName, companyName, bill }) {
  return `Hello ${pocName},\n\nWe have made the payment for:\n${companyName}\nBill No: ${bill.billNumber || '-'}\nAmount: INR ${inr(bill.amount)}\n\nThank you for your cooperation.\n- AL-BURHAN Industrial Drives`
}

export function sendWhatsAppMessage(number, message, onLog) {
  const normalized = String(number || '').replace(/[^\d]/g, '')

  if (!normalized) {
    return false
  }

  const url = `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`
  window.open(url, '_blank', 'noopener,noreferrer')
  if (typeof onLog === 'function') {
    onLog()
  }
  return true
}

export function sendEmailMessage(email, subject, message, onLog) {
  const normalized = String(email || '').trim()
  if (!normalized) {
    return false
  }

  const url = `mailto:${encodeURIComponent(normalized)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
  window.open(url, '_blank', 'noopener,noreferrer')
  if (typeof onLog === 'function') {
    onLog()
  }
  return true
}

export function sendGmailMessage(email, subject, message, onLog) {
  const normalized = String(email || '').trim()
  if (!normalized) {
    return false
  }

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(normalized)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
  const popup = window.open(gmailUrl, '_blank', 'noopener,noreferrer')

  if (!popup) {
    return sendEmailMessage(email, subject, message, onLog)
  }

  if (typeof onLog === 'function') {
    onLog()
  }
  return true
}
