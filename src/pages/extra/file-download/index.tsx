import { Alert, Button, Card, Group, Stack, Text, TextInput, Title } from '@mantine/core'
import { useRef, useState, type FormEvent } from 'react'

import { loadPdfGenerator, saveDeliveryNote } from './deliveryNote'

const MAX_LENGTH = 40

/** Returns the error for a trimmed recipient, or null if it can be printed. */
function validateRecipient(recipient: string): string | null {
  if (recipient === '') return 'Enter a recipient'
  // Checked here and not with `maxLength`: that would cut the text, and this error could never show.
  // Counted by code point, so an emoji is one character.
  if ([...recipient].length > MAX_LENGTH) return `Use ${MAX_LENGTH} characters or fewer`
  // Printable ASCII only: jsPDF's built-in fonts can't draw other alphabets or emoji.
  if (!/^[ -~]+$/.test(recipient)) return 'Use only Latin letters, digits and common symbols'
  return null
}

export default function FileDownloadPage() {
  const [recipient, setRecipient] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  // A ref, not the `loading` state: it blocks a second submit at once, before the next render.
  const busy = useRef(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy.current) return

    // Every new submit removes the alert, also one that then fails validation.
    setLoadFailed(false)

    // The value from the moment of the submit: the field stays editable while jsPDF loads.
    const submitted = recipient.trim()
    const validationError = validateRecipient(submitted)
    // On an error, focus stays where it was: in the field after Enter, on the button after a click.
    setError(validationError)
    if (validationError) return

    busy.current = true
    setLoading(true)
    try {
      // Not cancelled when the user leaves the page: the file still arrives.
      const PdfDocument = await loadPdfGenerator().catch(() => null)
      if (PdfDocument) saveDeliveryNote(PdfDocument, submitted)
      else setLoadFailed(true)
    } finally {
      busy.current = false
      setLoading(false)
    }
  }

  return (
    <Stack gap="lg" maw={560}>
      <Stack gap="xs">
        <Title order={1}>File Download</Title>
        <Text c="dimmed">
          Download a delivery note as a PDF. The file is made in your browser. The first download
          also loads the PDF generator, so it takes longer than the next ones.
        </Text>
      </Stack>
      <Card withBorder radius="md" padding="lg">
        <form onSubmit={handleSubmit} noValidate>
          <Stack gap="md">
            <TextInput
              label="Recipient"
              description={`Up to ${MAX_LENGTH} characters, plain English text: no other alphabets, accents or emoji`}
              value={recipient}
              error={error}
              onChange={(e) => {
                setRecipient(e.currentTarget.value)
                setError(null)
              }}
            />
            {/* PLAYGROUND-CHALLENGE: the file is made in the browser, so there is no response to
                intercept: trains page.waitForEvent('download') and reading the saved file.
                Page design: many real apps build exports on the client, and this site has no
                backend.
                PLAYGROUND-CHALLENGE: the first download loads a separate script, so it takes
                longer than the next ones: trains waiting for the event, not for a time.
                Page design: loading a heavy library on demand is common.
                PLAYGROUND-CHALLENGE: while loading, the button is aria-disabled, not disabled:
                Playwright's click() waits for it to be enabled, so a second click needs
                click({ force: true }). Trains the difference between the two.
                Page design: a natively disabled button would lose keyboard focus. For the same
                reason Mantine's `loading` prop is not used: it sets `disabled`. */}
            <Group>
              <Button type="submit" aria-disabled={loading || undefined} data-disabled={loading}>
                {loading ? 'Preparing PDF…' : 'Download PDF'}
              </Button>
            </Group>
            {loadFailed && (
              <Alert role="alert" color="red" variant="light">
                Could not load the PDF generator. Try again, or reload the page.
              </Alert>
            )}
          </Stack>
        </form>
      </Card>
    </Stack>
  )
}
