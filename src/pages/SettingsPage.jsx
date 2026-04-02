import { useEffect, useState } from 'react'
import { saveSettings, subscribeSettings } from '../services/companyService'

export default function SettingsPage() {
  const [settings, setSettings] = useState({
    ownerName: 'Zohair',
    ownerEmail: '',
    ownerGstin: '',
    ownerPan: '',
    billReminderDays: 22,
    cashReminderDays: 12,
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    const unsub = subscribeSettings(setSettings)
    return () => unsub()
  }, [])

  async function handleSave(event) {
    event.preventDefault()

    setSaving(true)
    setSaved(false)

    await saveSettings({
      ...settings,
      billReminderDays: Number(settings.billReminderDays) || 22,
      cashReminderDays: Number(settings.cashReminderDays) || 12,
    })

    setSaving(false)
    setSaved(true)
  }

  return (
    <section className="panel">
      <h2>Settings</h2>
      <p className="muted">Basic owner settings and reminder cycle defaults.</p>

      <form onSubmit={handleSave} className="form-grid two-col">
        <label>
          Owner Name
          <input
            value={settings.ownerName || ''}
            onChange={(event) => setSettings((current) => ({ ...current, ownerName: event.target.value }))}
          />
        </label>

        <label>
          Owner Email
          <input
            type="text"
            value={settings.ownerEmail || ''}
            onChange={(event) =>
              setSettings((current) => ({ ...current, ownerEmail: event.target.value }))
            }
          />
        </label>

        <label>
          Owner GSTIN
          <input
            value={settings.ownerGstin || ''}
            onChange={(event) =>
              setSettings((current) => ({ ...current, ownerGstin: event.target.value.toUpperCase() }))
            }
            placeholder="29ABCDE1234F1Z5"
          />
        </label>

        <label>
          Owner PAN
          <input
            value={settings.ownerPan || ''}
            onChange={(event) =>
              setSettings((current) => ({ ...current, ownerPan: event.target.value.toUpperCase() }))
            }
            placeholder="ABCDE1234F"
          />
        </label>

        <label>
          Bill Reminder Days
          <input
            type="number"
            value={settings.billReminderDays || 22}
            onChange={(event) =>
              setSettings((current) => ({ ...current, billReminderDays: event.target.value }))
            }
          />
        </label>

        <label>
          Cash Reminder Days
          <input
            type="number"
            value={settings.cashReminderDays || 12}
            onChange={(event) =>
              setSettings((current) => ({ ...current, cashReminderDays: event.target.value }))
            }
          />
        </label>

        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>

      {saved ? <p className="success-text">Settings saved successfully.</p> : null}
    </section>
  )
}
