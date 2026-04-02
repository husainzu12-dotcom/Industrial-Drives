Automatic attachment sending requires the backend reminder server.

1) Copy .env.server.example to .env
2) Fill these values in .env:
   - GMAIL_USER
   - GMAIL_APP_PASSWORD
   - WHATSAPP_PHONE_NUMBER_ID
   - WHATSAPP_ACCESS_TOKEN
3) Start server:
   npm run dev:server
4) Start web app:
   npm run dev

Optional frontend env:
- VITE_REMINDER_API_BASE=http://localhost:8787

Notes:
- Gmail uses SMTP app password.
- WhatsApp requires Meta WhatsApp Cloud API credentials.
- Attachment is sent automatically by backend API when reminder is sent.
