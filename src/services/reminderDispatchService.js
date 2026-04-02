const API_BASE = import.meta.env.VITE_REMINDER_API_BASE || 'http://localhost:8787'

function normalizePhone(number) {
  return String(number || '').replace(/[^\d]/g, '')
}

export async function sendReminderWithAttachment({
  channel,
  toEmail,
  toPhone,
  subject,
  message,
  attachmentFile,
}) {
  const form = new FormData()
  form.append('message', message)

  if (attachmentFile) {
    form.append('attachment', attachmentFile)
  }

  let endpoint = ''

  if (channel === 'gmail') {
    endpoint = `${API_BASE}/api/reminders/gmail`
    form.append('to', String(toEmail || '').trim())
    form.append('subject', subject)
  } else if (channel === 'whatsapp') {
    endpoint = `${API_BASE}/api/reminders/whatsapp`
    form.append('to', normalizePhone(toPhone))
  } else {
    throw new Error('Invalid reminder channel')
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    body: form,
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok || !data.ok) {
    throw new Error(data?.error ? JSON.stringify(data.error) : 'Reminder send failed')
  }

  return true
}
