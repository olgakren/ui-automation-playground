import {
  Anchor,
  Box,
  Button,
  Card,
  HoverCard,
  Popover,
  Stack,
  Text,
  TextInput,
  Title,
  type FloatingPosition,
} from '@mantine/core'
import { useWindowEvent } from '@mantine/hooks'
import { useId, useState, type FormEvent, type ReactNode } from 'react'

const INITIAL_NICKNAME = 'quiet_heron'

/** Each placement button sits in its own cell of a 3 x 3 grid, so each has room on its side. */
const PLACEMENTS: { label: string; position: FloatingPosition; text: string; area: string }[] = [
  { label: 'Top', position: 'top', text: 'I open above the button.', area: '1 / 2' },
  { label: 'Left', position: 'left', text: 'I open to the left of the button.', area: '2 / 1' },
  { label: 'Right', position: 'right', text: 'I open to the right of the button.', area: '2 / 3' },
  { label: 'Bottom', position: 'bottom', text: 'I open below the button.', area: '3 / 2' },
]

/**
 * Mantine closes a Popover on Escape only when the key is pressed inside its dropdown.
 * After a click on the trigger, focus stays on the trigger, so Escape would do nothing.
 * This closes the open popover on Escape wherever focus is.
 */
function useCloseOnEscape(opened: boolean, close: () => void) {
  useWindowEvent('keydown', (event) => {
    if (opened && event.key === 'Escape') close()
  })
}

function Section({
  title,
  description,
  status,
  children,
}: {
  title: string
  description: string
  /** Optional result line; its accessible name is the section heading. */
  status?: string
  children: ReactNode
}) {
  const headingId = useId()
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
        {status !== undefined && (
          <Text role="status" aria-labelledby={headingId} size="sm">
            {status}
          </Text>
        )}
      </Stack>
    </Card>
  )
}

function PlacementPopover({
  label,
  position,
  text,
}: {
  label: string
  position: FloatingPosition
  text: string
}) {
  const [opened, setOpened] = useState(false)
  useCloseOnEscape(opened, () => setOpened(false))

  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      position={position}
      width={180}
      withArrow
      shadow="md"
    >
      <Popover.Target>
        <Button variant="default" w={90} onClick={() => setOpened((value) => !value)}>
          {label}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <Text size="sm">{text}</Text>
      </Popover.Dropdown>
    </Popover>
  )
}

function NicknamePopover({
  nickname,
  onSave,
}: {
  nickname: string
  onSave: (value: string) => void
}) {
  const [opened, setOpened] = useState(false)
  const [draft, setDraft] = useState(nickname)

  // Every open starts from the saved value, so a discarded draft never comes back.
  const changeOpened = (next: boolean) => {
    if (next) setDraft(nickname)
    setOpened(next)
  }
  useCloseOnEscape(opened, () => changeOpened(false))

  const save = (event: FormEvent) => {
    event.preventDefault()
    onSave(draft)
    setOpened(false)
  }

  return (
    // PLAYGROUND-CHALLENGE: closing this popover by an outside click or Escape discards the
    // draft: the page keeps the old nickname, and reopening shows the saved value. Trains
    // asserting that nothing was saved. Page design: real inline editors work this way.
    <Popover
      opened={opened}
      onChange={changeOpened}
      position="bottom-start"
      width={260}
      trapFocus
      returnFocus
      withArrow
      shadow="md"
    >
      <Popover.Target>
        <Button onClick={() => changeOpened(!opened)}>Edit nickname</Button>
      </Popover.Target>
      <Popover.Dropdown>
        <form onSubmit={save}>
          <Stack gap="xs">
            <TextInput
              label="Nickname"
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              data-autofocus
            />
            <Button type="submit" size="xs" style={{ alignSelf: 'flex-end' }}>
              Save
            </Button>
          </Stack>
        </form>
      </Popover.Dropdown>
    </Popover>
  )
}

export default function PopoverPage() {
  const [opened, setOpened] = useState<string | null>(null)
  const [nickname, setNickname] = useState(INITIAL_NICKNAME)

  return (
    <Stack gap="lg" maw={720}>
      <Title order={1}>Popover</Title>
      <Text>
        Popovers that open on click or on hover, on each side of their trigger, and one with a small
        form inside.
      </Text>

      {/* PLAYGROUND-CHALLENGE: every popover below renders in a portal at the end of the page,
          not next to its trigger. Each one is a dialog named by its trigger (for example,
          dialog "Top"): trains locating overlays by role and name from the page, not by DOM
          nesting or inside the section. Page design: Mantine's default, kept because real
          apps render overlays the same way. */}
      <Section
        title="Placement"
        description="Click a button to open a popover on that side of it. Click it again, click outside or press Escape to close it."
      >
        <Box
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gridTemplateRows: 'repeat(3, auto)',
            gap: 'var(--mantine-spacing-md)',
            justifyItems: 'center',
            width: '100%',
            maxWidth: 640,
            margin: '0 auto',
            paddingBlock: 'var(--mantine-spacing-xl)',
          }}
        >
          {PLACEMENTS.map(({ label, position, text, area }) => (
            <Box key={label} style={{ gridArea: area }}>
              <PlacementPopover label={label} position={position} text={text} />
            </Box>
          ))}
        </Box>
      </Section>

      <Section
        title="On hover"
        description="Point at the link to open a card. It opens after 300 ms and closes 200 ms after the pointer leaves both the link and the card."
        status={opened ? `Opened: ${opened}` : 'Nothing opened yet'}
      >
        {/* PLAYGROUND-CHALLENGE: the hover card opens after a 300 ms delay and stays open
            while the pointer moves from the link into the card, so its button can be clicked.
            Trains hover() with web-first assertions instead of fixed waits, and clicking
            inside an overlay that exists only while hovered. Page design: delayed hover cards
            are common in real apps, and both delays are shown above. */}
        <div>
          <HoverCard openDelay={300} closeDelay={200} position="bottom-start" withArrow shadow="md">
            <HoverCard.Target>
              <Anchor component="button" type="button">
                Shipping info
              </Anchor>
            </HoverCard.Target>
            <HoverCard.Dropdown>
              <Stack gap="xs">
                <Text size="sm">Orders ship within 2 business days from the Northfield depot.</Text>
                <Button size="xs" variant="light" onClick={() => setOpened('Delivery terms')}>
                  Delivery terms
                </Button>
              </Stack>
            </HoverCard.Dropdown>
          </HoverCard>
        </div>
      </Section>

      <Section
        title="With a form"
        description="Edit the nickname in a popover. Save keeps it; an outside click or Escape closes the popover without saving."
        status={`Nickname: ${nickname}`}
      >
        <div>
          <NicknamePopover nickname={nickname} onSave={setNickname} />
        </div>
      </Section>
    </Stack>
  )
}
