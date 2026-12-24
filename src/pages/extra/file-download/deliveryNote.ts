const FILE_NAME = 'delivery-note.pdf'

const LEFT_MARGIN_MM = 20
const HEADING_SIZE_PT = 20
// jsPDF's default is 16 pt, at which 40 wide letters ("W") run off an A4 page.
const TEXT_SIZE_PT = 12

const FIXED_LINES = [
  'Contents: 3 boxes of paper cups, 1 box of napkins',
  'Deliver to: Reception desk, 12 Example Street',
  'Please check the boxes before you sign for them.',
]

/**
 * Loads jsPDF on demand: it is large, and most visitors never need it. After a failure the next
 * call requests it again.
 */
export async function loadPdfGenerator() {
  const { jsPDF } = await import('jspdf')
  return jsPDF
}

type PdfGenerator = Awaited<ReturnType<typeof loadPdfGenerator>>

/** Builds the delivery note in the browser and saves it as a file. */
export function saveDeliveryNote(PdfDocument: PdfGenerator, recipient: string) {
  // Keep `compress` off (jsPDF's default): tests read the text straight from the file.
  const doc = new PdfDocument()

  doc.setFontSize(HEADING_SIZE_PT)
  doc.text('Delivery note', LEFT_MARGIN_MM, 25)

  doc.setFontSize(TEXT_SIZE_PT)
  // One call for the whole line, so it is one piece of text in the file.
  doc.text(`Recipient: ${recipient}`, LEFT_MARGIN_MM, 40)
  FIXED_LINES.forEach((line, index) => {
    doc.text(line, LEFT_MARGIN_MM, 52 + index * 8)
  })

  doc.save(FILE_NAME)
}
