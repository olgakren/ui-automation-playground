import { Button, Group, Stack, TextInput, Textarea } from '@mantine/core'
import { useState, type FormEvent } from 'react'

// Mantine fades a field's border on focus (100 ms). "Subject" is focused as the window opens, so
// that would be the only animation in an otherwise instant opening.
const INSTANT_FIELD = { input: { transition: 'none' } }

/** The body of the feedback window. The typed text lives here, so closing discards it. */
export function FeedbackForm({ onSend }: { onSend: (subject: string) => void }) {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const trimmedSubject = subject.trim()

  function send(event: FormEvent) {
    event.preventDefault()
    if (!trimmedSubject) return
    onSend(trimmedSubject)
  }

  return (
    <form onSubmit={send}>
      <Stack gap="sm">
        <TextInput
          label="Subject"
          description="Required"
          autoComplete="off"
          styles={INSTANT_FIELD}
          value={subject}
          onChange={(event) => setSubject(event.currentTarget.value)}
          // The window opens on the user's request, so focus goes straight to its first field.
          autoFocus
        />
        <Textarea
          label="Message"
          description="Optional"
          rows={3}
          styles={INSTANT_FIELD}
          value={message}
          onChange={(event) => setMessage(event.currentTarget.value)}
        />
        <Group justify="flex-end">
          <Button type="submit" disabled={!trimmedSubject}>
            Send
          </Button>
        </Group>
      </Stack>
    </form>
  )
}
