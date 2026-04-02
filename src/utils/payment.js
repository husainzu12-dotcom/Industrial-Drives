import { addDays, isAfter, parseISO } from 'date-fns'

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  PARTIAL: 'partial',
  PAID: 'paid',
}

export const FILTER_STATUS = {
  ALL: 'all',
  PENDING: PAYMENT_STATUS.PENDING,
  PARTIAL: PAYMENT_STATUS.PARTIAL,
  PAID: PAYMENT_STATUS.PAID,
  OVERDUE: 'overdue',
}

export function uid(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now()}`
}

export function amountToNumber(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : 0
}

export function getReminderCycleDays(bill, settings) {
  const paymentMethod = String(bill?.paymentMethod || '').trim().toLowerCase()
  const legacyType = String(bill?.paymentType || '').trim().toLowerCase()

  if (paymentMethod === 'cash' || legacyType === 'cash') {
    return Number(settings?.cashReminderDays ?? 12)
  }

  return Number(settings?.billReminderDays ?? 22)
}

export function isBillOverdue(bill, settings) {
  if (!bill?.billDate) {
    return false
  }

  if (bill.status === PAYMENT_STATUS.PAID) {
    return false
  }

  const dueDate = addDays(parseISO(bill.billDate), getReminderCycleDays(bill, settings))
  return isAfter(new Date(), dueDate)
}

export function getCompanyPrimaryPoc(company) {
  if (!company?.pocs?.length) {
    return null
  }

  return company.pocs.find((poc) => poc.isPrimary) ?? company.pocs[0]
}

export function getCompanyPendingAmount(company) {
  if (!company?.bills?.length) {
    return 0
  }

  return company.bills
    .filter((bill) => bill.status !== PAYMENT_STATUS.PAID)
    .reduce((sum, bill) => sum + amountToNumber(bill.amount), 0)
}

export function getCompanyStatus(company, settings) {
  if (!company?.bills?.length) {
    return PAYMENT_STATUS.PAID
  }

  const hasPending = company.bills.some((bill) => bill.status === PAYMENT_STATUS.PENDING)
  const hasPartial = company.bills.some((bill) => bill.status === PAYMENT_STATUS.PARTIAL)

  if (hasPending) {
    return PAYMENT_STATUS.PENDING
  }

  if (hasPartial) {
    return PAYMENT_STATUS.PARTIAL
  }

  const hasOverdue = company.bills.some((bill) => isBillOverdue(bill, settings))
  if (hasOverdue) {
    return FILTER_STATUS.OVERDUE
  }

  return PAYMENT_STATUS.PAID
}

export function normalizeWhatsapp(number) {
  return String(number || '').replace(/[^\d]/g, '')
}
