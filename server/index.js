import dotenv from 'dotenv'
import express from 'express'
import cors from 'cors'
import multer from 'multer'
import nodemailer from 'nodemailer'
import axios from 'axios'
import FormData from 'form-data'

dotenv.config()
dotenv.config({ path: '.env.server', override: true })
dotenv.config({ path: '.env.server.local', override: true })

const app = express()
const upload = multer({ storage: multer.memoryStorage() })

app.use(cors())
app.use(express.json({ limit: '20mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.post('/api/reminders/gmail', upload.single('attachment'), async (req, res) => {
  try {
    const { to, subject, message } = req.body

    if (!to || !subject || !message) {
      return res.status(400).json({ ok: false, error: 'to, subject and message are required' })
    }

    const gmailUser = process.env.GMAIL_USER
    const gmailAppPassword = process.env.GMAIL_APP_PASSWORD
    const allowSelfSignedTls = String(process.env.GMAIL_ALLOW_SELF_SIGNED_TLS || 'false').toLowerCase() === 'true'

    if (allowSelfSignedTls) {
      // Allow local/corporate SSL interception chains when explicitly enabled.
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
    }

    if (!gmailUser || !gmailAppPassword) {
      return res.status(500).json({ ok: false, error: 'Missing GMAIL_USER or GMAIL_APP_PASSWORD' })
    }

    const createTransport = (allowInsecureTls) =>
      nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
      tls: {
        rejectUnauthorized: !allowInsecureTls,
      },
      })

    const transporter = createTransport(allowSelfSignedTls)

    const attachments = req.file
      ? [
          {
            filename: req.file.originalname || 'invoice.pdf',
            content: req.file.buffer,
            contentType: req.file.mimetype || 'application/pdf',
          },
        ]
      : []

    const mailOptions = {
      from: gmailUser,
      to,
      subject,
      text: message,
      attachments,
    }

    try {
      await transporter.sendMail(mailOptions)
    } catch (error) {
      const messageText = String(error?.message || '').toLowerCase()
      const isSelfSignedError = messageText.includes('self-signed certificate in certificate chain')

      if (!allowSelfSignedTls && isSelfSignedError) {
        process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
        const fallbackTransporter = createTransport(true)
        await fallbackTransporter.sendMail(mailOptions)
      } else {
        throw error
      }
    }

    return res.json({ ok: true })
  } catch (error) {
    return res.status(500).json({ ok: false, error: error?.message || 'Failed to send Gmail reminder' })
  }
})

app.post('/api/reminders/whatsapp', upload.single('attachment'), async (req, res) => {
  try {
    const { to, message } = req.body

    if (!to || !message || !req.file) {
      return res.status(400).json({ ok: false, error: 'to, message and attachment are required' })
    }

    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
    const apiVersion = process.env.WHATSAPP_API_VERSION || 'v22.0'

    if (!accessToken || !phoneNumberId) {
      return res.status(500).json({ ok: false, error: 'Missing WhatsApp API credentials in env' })
    }

    const graphBase = `https://graph.facebook.com/${apiVersion}`

    const mediaForm = new FormData()
    mediaForm.append('messaging_product', 'whatsapp')
    mediaForm.append('type', req.file.mimetype || 'application/pdf')
    mediaForm.append('file', req.file.buffer, {
      filename: req.file.originalname || 'invoice.pdf',
      contentType: req.file.mimetype || 'application/pdf',
    })

    const mediaResponse = await axios.post(`${graphBase}/${phoneNumberId}/media`, mediaForm, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...mediaForm.getHeaders(),
      },
    })

    const mediaId = mediaResponse?.data?.id
    if (!mediaId) {
      return res.status(500).json({ ok: false, error: 'Could not upload document to WhatsApp' })
    }

    await axios.post(
      `${graphBase}/${phoneNumberId}/messages`,
      {
        messaging_product: 'whatsapp',
        to,
        type: 'document',
        document: {
          id: mediaId,
          filename: req.file.originalname || 'invoice.pdf',
          caption: message,
        },
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      },
    )

    return res.json({ ok: true })
  } catch (error) {
    const details = error?.response?.data || error?.message || 'Failed to send WhatsApp reminder'
    return res.status(500).json({ ok: false, error: details })
  }
})

const PORT = Number(process.env.REMINDER_SERVER_PORT || 8787)
app.listen(PORT, () => {
  console.log(`Reminder server running on http://localhost:${PORT}`)
  console.log(
    `Gmail self-signed TLS allowed: ${
      String(process.env.GMAIL_ALLOW_SELF_SIGNED_TLS || 'false').toLowerCase() === 'true' ? 'yes' : 'no'
    }`,
  )
})
