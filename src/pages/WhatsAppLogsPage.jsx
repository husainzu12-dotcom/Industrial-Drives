import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import {
  deleteAllWhatsAppLogs,
  deleteWhatsAppLog,
  subscribeWhatsAppLogs,
} from '../services/companyService'

export default function WhatsAppLogsPage() {
  const [logs, setLogs] = useState([])
  const [deletingId, setDeletingId] = useState('')
  const [deletingAll, setDeletingAll] = useState(false)

  useEffect(() => {
    const unsub = subscribeWhatsAppLogs(setLogs)
    return () => unsub()
  }, [])

  async function handleDeleteOne(logId) {
    const ok = window.confirm('Delete this WhatsApp log entry?')
    if (!ok) {
      return
    }

    setDeletingId(logId)
    try {
      await deleteWhatsAppLog(logId)
    } finally {
      setDeletingId('')
    }
  }

  async function handleDeleteAll() {
    const ok = window.confirm('Delete ALL WhatsApp logs? This action cannot be undone.')
    if (!ok) {
      return
    }

    setDeletingAll(true)
    try {
      const deletedCount = await deleteAllWhatsAppLogs()
      window.alert(`${deletedCount} log(s) deleted successfully.`)
    } finally {
      setDeletingAll(false)
    }
  }

  return (
    <section className="panel">
      <div className="panel-title-row">
        <h2>WhatsApp Logs</h2>
        <div className="row-actions">
          <p className="muted">Reminder and confirmation history.</p>
          <button
            type="button"
            className="btn btn-small btn-ghost"
            onClick={handleDeleteAll}
            disabled={deletingAll || logs.length === 0}
          >
            {deletingAll ? 'Deleting All...' : 'Delete All'}
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table mobile-card-table logs-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Company</th>
              <th>POC</th>
              <th>Bill</th>
              <th>Message</th>
              <th>Date</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.id}>
                <td data-label="Type">{log.type || '-'}</td>
                <td data-label="Company">{log.companyName || '-'}</td>
                <td data-label="POC">{log.pocName || '-'}</td>
                <td data-label="Bill">{log.billNumber || '-'}</td>
                <td data-label="Message">{log.messagePreview || '-'}</td>
                <td data-label="Date">{log.createdAt?.toDate ? format(log.createdAt.toDate(), 'dd MMM yyyy, hh:mm a') : '-'}</td>
                <td data-label="Action">
                  <button
                    type="button"
                    className="btn btn-small btn-ghost"
                    onClick={() => handleDeleteOne(log.id)}
                    disabled={deletingAll || deletingId === log.id}
                  >
                    {deletingId === log.id ? 'Deleting...' : 'Delete'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
