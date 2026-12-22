import { Button, Card, Group, List, Stack, Text, Title } from '@mantine/core'
import { useId, useRef, useState } from 'react'

import { FeedbackForm } from './FeedbackForm'
import { PlaygroundWindow } from './PlaygroundWindow'

type WindowId = 'feedback' | 'notes'

export default function WindowPage() {
  const headingId = useId()
  const feedbackOpenerRef = useRef<HTMLButtonElement>(null)
  const notesOpenerRef = useRef<HTMLButtonElement>(null)

  // Open windows from bottom to top: the one opened or focused last is at the end.
  const [openWindows, setOpenWindows] = useState<WindowId[]>([])
  const [sentSubject, setSentSubject] = useState<string | null>(null)

  /** Opening an already open window does nothing: it is not raised, restored or focused. */
  function openWindow(id: WindowId) {
    setOpenWindows((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  function raiseWindow(id: WindowId) {
    setOpenWindows((prev) =>
      prev.includes(id) && prev.at(-1) !== id
        ? [...prev.filter((other) => other !== id), id]
        : prev,
    )
  }

  /** "Close" and "Send" both end up here; focus goes back to the button that opened it. */
  function closeWindow(id: WindowId) {
    setOpenWindows((prev) => prev.filter((other) => other !== id))
    const openerRef = id === 'feedback' ? feedbackOpenerRef : notesOpenerRef
    openerRef.current?.focus()
  }

  return (
    <Stack gap="lg" maw={560}>
      <Title order={1}>Window</Title>
      <Text>
        Open windows that float over the page without blocking it, then minimize, restore, expand
        and close them.
      </Text>

      <Card withBorder padding="lg" radius="md" component="section" aria-labelledby={headingId}>
        <Stack gap="sm">
          <Title order={2} size="h3" id={headingId}>
            Non-modal windows
          </Title>
          <Text size="sm" c="dimmed">
            Both windows can be open at once. Escape does not close them: use their own buttons.
          </Text>
          <Group>
            <Button ref={feedbackOpenerRef} onClick={() => openWindow('feedback')}>
              Open feedback window
            </Button>
            <Button ref={notesOpenerRef} variant="default" onClick={() => openWindow('notes')}>
              Open notes window
            </Button>
          </Group>
          <Text role="status" aria-labelledby={headingId} size="sm">
            {sentSubject === null ? 'No feedback sent yet' : `Feedback sent: ${sentSubject}`}
          </Text>
        </Stack>
      </Card>

      {openWindows.includes('feedback') && (
        <PlaygroundWindow
          title="Send feedback"
          slot={0}
          stackIndex={openWindows.indexOf('feedback')}
          onActivate={() => raiseWindow('feedback')}
          onClose={() => closeWindow('feedback')}
        >
          <FeedbackForm
            onSend={(subject) => {
              setSentSubject(subject)
              closeWindow('feedback')
            }}
          />
        </PlaygroundWindow>
      )}

      {openWindows.includes('notes') && (
        <PlaygroundWindow
          title="Notes"
          slot={1}
          stackIndex={openWindows.indexOf('notes')}
          onActivate={() => raiseWindow('notes')}
          onClose={() => closeWindow('notes')}
        >
          <Text size="sm" mb="xs">
            Before the next release:
          </Text>
          <List size="sm" spacing={4}>
            <List.Item>Check the export with an empty table</List.Item>
            <List.Item>Update the screenshots in the user guide</List.Item>
            <List.Item>Ask the design team about the new icons</List.Item>
          </List>
        </PlaygroundWindow>
      )}
    </Stack>
  )
}
