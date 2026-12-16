import { printAsync, printToFileAsync } from 'expo-print'
import { useState } from 'react'

import { Actions, Button, Group, Note, Panel, Row } from '../components'

// Local images must be inlined: the document is rendered without access to files
const LOGO = `data:image/svg+xml;base64,${btoa(
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" rx="9" fill="#2F6FEB"/><path d="M12 28V12h9a5 5 0 0 1 0 10h-9" stroke="#fff" stroke-width="3" fill="none"/></svg>',
)}`

const LINES = [
  ['Note sync, annual plan', 1, 48],
  ['Extra storage, 50 GB', 2, 12],
  ['Priority support', 1, 30],
] as const

const INVOICE = `<!DOCTYPE html>
<html>
  <head>
    <style>
      body { font: 13px -apple-system, "Segoe UI", sans-serif; color: #1d1d1f; margin: 0; }
      header { display: flex; align-items: center; gap: 12px; margin-bottom: 32px; }
      h1 { font-size: 20px; margin: 0; }
      table { border-collapse: collapse; width: 100%; }
      th, td { border-bottom: 1px solid #d2d2d7; padding: 8px 0; text-align: left; }
      td:last-child, th:last-child { text-align: right; }
      tfoot td { border: none; font-weight: 600; }
    </style>
  </head>
  <body>
    <header>
      <img src="${LOGO}" alt="" />
      <div><h1>Invoice 2026-0142</h1>Issued December 16, 2026</div>
    </header>
    <table>
      <thead><tr><th>Item</th><th>Quantity</th><th>Amount</th></tr></thead>
      <tbody>${LINES.map(
        ([item, quantity, price]) =>
          `<tr><td>${item}</td><td>${quantity}</td><td>$${quantity * price}.00</td></tr>`,
      ).join('')}</tbody>
      <tfoot><tr><td>Total</td><td></td><td>$${LINES.reduce(
        (total, [, quantity, price]) => total + quantity * price,
        0,
      )}.00</td></tr></tfoot>
    </table>
  </body>
</html>`

export function PrintPanel() {
  const [file, setFile] = useState<{ uri: string; numberOfPages: number } | null>(null)
  const [result, setResult] = useState<string | null>(null)

  const onError = (error: Error) => {
    setResult(`Couldn’t print: ${error.message}`)
  }

  return (
    <Panel
      description="Print this window or an invoice built from HTML, or save the invoice as a PDF."
      title="Print">
      <Group>
        <Row
          first
          label="Saved PDF"
          value={file == null ? 'No PDF saved yet' : decodeURI(file.uri)}
        />
        <Row label="Pages" value={file == null ? '–' : String(file.numberOfPages)} />
      </Group>
      <Actions>
        <Button
          label="Print invoice"
          onPress={() => {
            printAsync({ html: INVOICE }).then(() => setResult('Print dialog closed.'), onError)
          }}
          primary
        />
        <Button
          label="Save invoice as PDF"
          onPress={() => {
            printToFileAsync({ html: INVOICE }).then((saved) => {
              setFile(saved)
              setResult('Saved to the temporary folder.')
            }, onError)
          }}
        />
        <Button
          label="Print this window"
          onPress={() => {
            printAsync({}).then(() => setResult('Print dialog closed.'), onError)
          }}
        />
      </Actions>
      <Note text={result ?? 'Documents print with JavaScript off and no access to local files.'} />
    </Panel>
  )
}
