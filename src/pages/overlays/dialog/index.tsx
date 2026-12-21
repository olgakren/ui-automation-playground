import { Button, Card, Group, List, Stack, Text, TextInput, Title } from '@mantine/core'
import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { ContactCard, type Contact } from './ContactCard'
import { DialogShell } from './DialogShell'

const CONTACT: Contact = {
  name: 'Nora Whitfield',
  role: 'Customer support lead',
  email: 'nora.whitfield@example.com',
}

type NameResult = { kind: 'none' } | { kind: 'returned'; name: string } | { kind: 'cancelled' }

function nameResultText(result: NameResult): string {
  switch (result.kind) {
    case 'none':
      return 'No value returned yet'
    case 'returned':
      return `Returned: ${result.name}`
    case 'cancelled':
      return 'Dialog was cancelled'
  }
}

/** A card section with an h2; the section's accessible name is that h2. */
function SectionCard({
  title,
  description,
  headingId,
  children,
}: {
  title: string
  description: string
  headingId: string
  children: ReactNode
}) {
  return (
    <Card withBorder padding="lg" radius="md" component="section" aria-labelledby={headingId}>
      <Stack gap="sm">
        <Title order={2} size="h3" id={headingId}>
          {title}
        </Title>
        <Text size="sm" c="dimmed">
          {description}
        </Text>
        {children}
      </Stack>
    </Card>
  )
}

export default function DialogPage() {
  const componentHeadingId = useId()
  const templateHeadingId = useId()
  const valueHeadingId = useId()
  const rulesHeadingId = useId()

  const [contactOpen, setContactOpen] = useState(false)
  const [notesOpen, setNotesOpen] = useState(false)
  const [nameOpen, setNameOpen] = useState(false)
  const [dismissibleOpen, setDismissibleOpen] = useState(false)
  const [lockedOpen, setLockedOpen] = useState(false)

  const [nameDraft, setNameDraft] = useState('')
  const [nameResult, setNameResult] = useState<NameResult>({ kind: 'none' })
  const trimmedName = nameDraft.trim()

  function openNameDialog() {
    // Every time the dialog opens, the input starts empty.
    setNameDraft('')
    setNameOpen(true)
  }

  /** Cancel, Escape, a backdrop click and the × all end up here. */
  function cancelNameDialog() {
    setNameResult({ kind: 'cancelled' })
    setNameOpen(false)
  }

  function saveName(event: FormEvent) {
    event.preventDefault()
    if (!trimmedName) return
    setNameResult({ kind: 'returned', name: trimmedName })
    setNameOpen(false)
  }

  return (
    <Stack gap="lg" maw={560}>
      <Title order={1}>Dialog</Title>
      <Text>
        Open modal dialogs that show a component, show passed-in content, return a value to the
        page, and follow different closing rules.
      </Text>

      <SectionCard
        title="With a component"
        description="The dialog body is a separate contact card component."
        headingId={componentHeadingId}
      >
        <Group>
          <Button onClick={() => setContactOpen(true)}>Open contact card</Button>
        </Group>
      </SectionCard>

      <SectionCard
        title="With a template"
        description="The same dialog shell, with its content passed in as children."
        headingId={templateHeadingId}
      >
        <Group>
          <Button onClick={() => setNotesOpen(true)}>Open release notes</Button>
        </Group>
      </SectionCard>

      <SectionCard
        title="Returning a value"
        description="Type a name and save it, or cancel. Escape, a click outside the dialog and the × button also cancel."
        headingId={valueHeadingId}
      >
        <Group>
          <Button onClick={openNameDialog}>Enter your name</Button>
        </Group>
        <Text role="status" aria-labelledby={valueHeadingId} size="sm">
          {nameResultText(nameResult)}
        </Text>
      </SectionCard>

      <SectionCard
        title="Closing rules"
        description="A dismissible dialog closes with Escape, a click outside it or its × button. A locked dialog closes only with its own button."
        headingId={rulesHeadingId}
      >
        <Group>
          <Button onClick={() => setDismissibleOpen(true)}>Open dismissible dialog</Button>
          <Button variant="default" onClick={() => setLockedOpen(true)}>
            Open locked dialog
          </Button>
        </Group>
      </SectionCard>

      <DialogShell
        title="Contact card"
        opened={contactOpen}
        onClose={() => setContactOpen(false)}
        footer={
          <Button variant="default" onClick={() => setContactOpen(false)}>
            Close
          </Button>
        }
      >
        <ContactCard contact={CONTACT} />
      </DialogShell>

      <DialogShell
        title="Release notes"
        opened={notesOpen}
        onClose={() => setNotesOpen(false)}
        footer={<Button onClick={() => setNotesOpen(false)}>Got it</Button>}
      >
        <Title order={3} size="h4" mb="xs">
          Version 2.4.0
        </Title>
        <List size="sm" spacing={4}>
          <List.Item>Dark mode for the settings screen</List.Item>
          <List.Item>Faster search in the contact list</List.Item>
          <List.Item>Fixed: exported reports skipped the last row</List.Item>
        </List>
      </DialogShell>

      <DialogShell title="Your name" opened={nameOpen} onClose={cancelNameDialog}>
        <form onSubmit={saveName}>
          <TextInput
            label="Name"
            placeholder="e.g. Jordan Pell"
            value={nameDraft}
            onChange={(event) => setNameDraft(event.currentTarget.value)}
            // Mantine focuses the first tabbable element (the ×) unless one is marked.
            data-autofocus
          />
          <Group justify="flex-end" mt="lg">
            <Button variant="default" onClick={cancelNameDialog}>
              Cancel
            </Button>
            <Button type="submit" disabled={!trimmedName}>
              Save
            </Button>
          </Group>
        </form>
      </DialogShell>

      <DialogShell
        title="Dismissible dialog"
        opened={dismissibleOpen}
        onClose={() => setDismissibleOpen(false)}
      >
        <Text size="sm">Close this dialog with Escape, a click outside it or the × button.</Text>
      </DialogShell>

      {/* PLAYGROUND-CHALLENGE: the locked dialog ignores Escape and backdrop clicks and has
          no × button: trains asserting that something stays open (with a paused clock, past
          the 200 ms transition). Page design: a must-acknowledge dialog is a common real
          pattern. */}
      <DialogShell
        title="Locked dialog"
        opened={lockedOpen}
        onClose={() => setLockedOpen(false)}
        locked
        footer={<Button onClick={() => setLockedOpen(false)}>I understand</Button>}
      >
        <Text size="sm">
          This dialog ignores Escape and clicks outside it. Read the notice and confirm to close it.
        </Text>
      </DialogShell>
    </Stack>
  )
}
