export default function StatusBadge({ status }) {
  const normalized = String(status || '').toLowerCase()

  const labelMap = {
    pending: 'Pending',
    partial: 'Partial',
    paid: 'Paid',
    overdue: 'Overdue',
  }

  return (
    <span className={`status-badge status-${normalized}`}>
      {labelMap[normalized] ?? status}
    </span>
  )
}
