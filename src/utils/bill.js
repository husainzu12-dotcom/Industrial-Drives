import { format } from 'date-fns'

function inr(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`
}

function sanitize(value) {
  return String(value || '-')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function safeFileName(value) {
  return String(value || '')
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

function sanitizeMultiline(value, fallback = '-') {
  return sanitize(value || fallback).replace(/\n/g, '<br/>')
}

export function buildBillHtml({ company, bill, type, owner }) {
  const title = type === 'manufacturer' ? 'PAYMENT INVOICE' : 'INVOICE'
  const invoiceNo = bill.billNumber || `AB-${Date.now().toString().slice(-6)}`
  const issueDate = bill.billDate ? format(new Date(bill.billDate), 'dd/MM/yyyy') : format(new Date(), 'dd/MM/yyyy')
  const dueText = type === 'manufacturer' ? 'Immediate' : 'As per agreement'
  const catalog = {
    pulleys: 200,
    sprockets: 120,
    coupling: 250,
    'rubber tyre': 80,
  }
  const items = Array.isArray(bill.items) && bill.items.length
    ? bill.items
    : [{ productName: bill.productName || 'pulleys', qty: bill.qty || 1 }]
  const normalizedItems = items.map((item) => {
    const productName = String(item.productName || 'pulleys').toLowerCase()
    const unitPrice = Number(catalog[productName] || 0)
    const qty = Number(item.qty || 1)
    return {
      productName,
      qty,
      unitPrice,
      amount: qty * unitPrice,
    }
  })
  const subtotal = normalizedItems.reduce((sum, item) => sum + item.amount, 0)
  const applyGst = String(bill.includeGst ?? 'no') === 'yes'
  const gstRate = 0.18
  const gstAmount = applyGst ? subtotal * gstRate : 0
  const totalAmount = subtotal + gstAmount
  const lineDescription =
    type === 'manufacturer'
      ? `Payment for manufacturer bill ${sanitize(bill.billNumber || '-')}`
      : `Collection against customer bill ${sanitize(bill.billNumber || '-')}`
  const lineRows = normalizedItems
    .map(
      (item) => `<tr>
          <td>${sanitize(lineDescription)}<br/>Product: ${sanitize(item.productName)}<br/>Bill date: ${sanitize(issueDate)}<br/>Status: ${sanitize(bill.status || '-')}<br/>Method: ${sanitize(bill.paymentMethod || '-')}</td>
          <td class="qty">${sanitize(item.qty)}</td>
          <td class="unit">${inr(item.unitPrice)}</td>
          <td class="amt">${inr(item.amount)}</td>
        </tr>`,
    )
    .join('')
  const billingAddress = sanitizeMultiline(company.billingAddress || company.notes || 'Business Address')
  const shippingAddress = sanitizeMultiline(
    company.useSeparateShippingAddress
      ? company.shippingAddress || company.billingAddress || company.notes || 'Business Address'
      : company.billingAddress || company.notes || 'Business Address',
  )

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${sanitize(company.companyName)} - ${invoiceNo}</title>
  <style>
    body { margin: 0; font-family: Arial, sans-serif; background: #efefef; color: #222; }
    .sheet { width: 900px; margin: 20px auto; background: #fff; border: 1px solid #b8b8b8; padding: 20px; }
    .top { display: grid; grid-template-columns: 1fr 360px; gap: 22px; align-items: start; }
    .company { font-size: 13px; line-height: 1.45; }
    .company h1 { margin: 0 0 6px; font-size: 30px; letter-spacing: 0.03em; color: #7f8a94; text-align: right; }
    .meta { width: 100%; border-collapse: collapse; font-size: 12px; }
    .meta td { border: 1px solid #9b9b9b; padding: 5px 7px; }
    .meta td.label { background: #e8e8e8; font-weight: 700; text-transform: uppercase; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; margin-top: 18px; }
    .box-title { border: 1px solid #9b9b9b; background: #e8e8e8; font-weight: 700; font-size: 12px; text-transform: uppercase; padding: 3px 7px; }
    .box-body { border: 1px solid #9b9b9b; border-top: 0; padding: 7px; min-height: 100px; font-size: 12px; line-height: 1.45; }
    .items { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 12px; }
    .items th, .items td { border: 1px solid #9b9b9b; padding: 6px 7px; vertical-align: top; }
    .items th { background: #e8e8e8; text-transform: uppercase; text-align: left; }
    .items th.qty, .items th.unit, .items th.amt,
    .items td.qty, .items td.unit, .items td.amt { width: 110px; text-align: right; }
    .items .spacer td { height: 180px; border-top: 0; border-bottom: 0; }
    .total-row td { border-top: 1px solid #9b9b9b; font-weight: 700; }
    .thanks { text-align: center; font-style: italic; color: #333; }
    .bottom { margin-top: 24px; text-align: center; font-size: 11px; color: #444; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div class="company">
        <div><strong>AL-BURHAN Industrial Drives</strong></div>
        <div>${sanitize(company.companyName)}</div>
        <div>${sanitize(owner?.email || company.email || 'Business Contact')}</div>
        ${
          applyGst
            ? `<div>GSTIN: ${sanitize(owner?.gstin || '-')}</div><div>PAN: ${sanitize(owner?.pan || '-')}</div>`
            : ''
        }
      </div>
      <div class="company">
        <h1>${title}</h1>
        <table class="meta" aria-label="Invoice summary">
          <tr><td class="label">Invoice #</td><td>${sanitize(invoiceNo)}</td></tr>
          <tr><td class="label">Date</td><td>${sanitize(issueDate)}</td></tr>
          <tr><td class="label">Customer ID</td><td>${sanitize(company.id || company.companyName || 'AB-CUST')}</td></tr>
          <tr><td class="label">Terms</td><td>${sanitize(dueText)}</td></tr>
          <tr><td class="label">Payment Method</td><td>${sanitize(bill.paymentMethod || '-')}</td></tr>
          <tr><td class="label">Include GST</td><td>${applyGst ? 'Yes (18%)' : 'No'}</td></tr>
        </table>
      </div>
    </div>

    <div class="row">
      <div>
        <div class="box-title">Bill To</div>
        <div class="box-body">
          <div>${sanitize(company.companyName)}</div>
          <div>${billingAddress}</div>
          <div>${sanitize(company.email || '-')}</div>
        </div>
      </div>
      <div>
        <div class="box-title">Ship To</div>
        <div class="box-body">
          <div>${sanitize(company.companyName)}</div>
          <div>${shippingAddress}</div>
          <div>${sanitize(company.email || '-')}</div>
        </div>
      </div>
    </div>

    <table class="items" aria-label="Invoice line items">
      <thead>
        <tr>
          <th>Description</th>
          <th class="qty">Qty</th>
          <th class="unit">Unit Price</th>
          <th class="amt">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${lineRows}
        <tr class="spacer"><td></td><td class="qty"></td><td class="unit"></td><td class="amt"></td></tr>
        <tr>
          <td></td>
          <td></td>
          <td>Sub Total</td>
          <td class="amt">${inr(subtotal)}</td>
        </tr>
        <tr>
          <td></td>
          <td></td>
          <td>GST (${applyGst ? '18%' : '0%'})</td>
          <td class="amt">${inr(gstAmount)}</td>
        </tr>
        <tr class="total-row">
          <td class="thanks">Thank you for your business!</td>
          <td></td>
          <td>TOTAL</td>
          <td class="amt">${inr(totalAmount)}</td>
        </tr>
      </tbody>
    </table>

    <div class="bottom">
      If you have any questions about this invoice, contact AL-BURHAN Industrial Drives.<br/>
      Generated on ${format(new Date(), 'dd MMM yyyy, hh:mm a')}
    </div>
  </div>
</body>
</html>`
}

export function openPrintableBill(payload) {
  const html = buildBillHtml(payload)
  const baseName = `${safeFileName(payload.company?.companyName || 'company')}-${safeFileName(payload.bill?.billNumber || 'bill')}`

  return import('html2pdf.js')
    .then((html2pdfModule) => {
      const html2pdf = html2pdfModule.default || html2pdfModule
      const wrapper = document.createElement('div')
      wrapper.innerHTML = html

      return html2pdf()
        .from(wrapper)
        .set({
          margin: 8,
          filename: `${baseName}.pdf`,
          html2canvas: { scale: 2 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        })
        .save()
        .then(() => true)
    })
    .catch(() => {
      const blob = new Blob([html], { type: 'text/html' })
      const blobUrl = URL.createObjectURL(blob)
      const download = document.createElement('a')
      download.href = blobUrl
      download.download = `${baseName}.html`
      download.click()
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
      return true
    })
}

export async function buildBillAttachmentFile(payload) {
  const html = buildBillHtml(payload)
  const baseName = `${payload.bill.billNumber || 'bill'}-invoice`

  try {
    const html2pdfModule = await import('html2pdf.js')
    const html2pdf = html2pdfModule.default || html2pdfModule
    const wrapper = document.createElement('div')
    wrapper.innerHTML = html

    const worker = html2pdf()
      .from(wrapper)
      .set({
        margin: 8,
        filename: `${baseName}.pdf`,
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      })
      .toPdf()

    const pdf = await worker.get('pdf')
    const blob = pdf.output('blob')
    return new File([blob], `${baseName}.pdf`, { type: 'application/pdf' })
  } catch {
    return new File([html], `${baseName}.html`, { type: 'text/html' })
  }
}

export async function downloadBillAttachment(payload) {
  const file = await buildBillAttachmentFile(payload)
  const blobUrl = URL.createObjectURL(file)
  const fileName = file.name
    const download = document.createElement('a')
    download.href = blobUrl
    download.download = fileName
    download.click()
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
    return fileName
}
