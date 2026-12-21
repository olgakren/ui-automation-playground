import {
  ActionIcon,
  Box,
  Button,
  Card,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
  Tooltip,
} from '@mantine/core'
import { IconCloudCheck, IconHelp, IconTrash } from '@tabler/icons-react'
import { useId, type ReactNode } from 'react'

/*
 * Every tooltip opens on hover and on keyboard focus. Mantine's default is hover only;
 * focus is added for keyboard users. Mantine (through Floating UI) opens on focus only
 * when the focus is visible (keyboard, not a mouse click). Escape closes an open tooltip.
 * Each open tooltip has role="tooltip" and its trigger gets aria-describedby pointing at
 * it while it is open.
 * Timings: no close delay; a 100 ms fade in and out (Mantine's default), except the
 * delayed tooltip, which has no fade (see "With delay").
 */
const EVENTS = { hover: true, focus: true, touch: false }

/** A card with an h2; the section's accessible name is that h2. */
function SectionCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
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
      </Stack>
    </Card>
  )
}

/**
 * Placement buttons laid out as a cross, with empty space around each, so every tooltip
 * fits on its own side at 1280x720 and never flips. The section is first on the page, so
 * it is fully in view without scrolling.
 */
function PlacementGrid() {
  const button = (side: 'top' | 'right' | 'bottom' | 'left', name: string, label: string) => (
    <Tooltip label={label} position={side} withArrow events={EVENTS}>
      <Button variant="default" w={100}>
        {name}
      </Button>
    </Tooltip>
  )
  return (
    <SimpleGrid cols={3} spacing="xl" verticalSpacing={48} py="xl" px={160} maw={760}>
      <div />
      <Group justify="center">{button('top', 'Top', 'Tooltip on top')}</Group>
      <div />
      <Group justify="flex-start">{button('left', 'Left', 'Tooltip on the left')}</Group>
      <div />
      <Group justify="flex-end">{button('right', 'Right', 'Tooltip on the right')}</Group>
      <div />
      <Group justify="center">{button('bottom', 'Bottom', 'Tooltip at the bottom')}</Group>
      <div />
    </SimpleGrid>
  )
}

export default function TooltipPage() {
  return (
    <Stack gap="lg" maw={760}>
      <Title order={1}>Tooltip</Title>
      <Text>
        Hover a control or move keyboard focus to it to see its tooltip (the disabled button works
        on hover only). Press Escape or move away to hide it.
      </Text>

      <SectionCard
        title="Placement"
        description="Each button shows its tooltip on the side it names."
      >
        <PlacementGrid />
      </SectionCard>

      <SectionCard
        title="With icon"
        description="An icon-only button, and a tooltip with an icon inside it."
      >
        <Group gap="lg">
          {/* PLAYGROUND-CHALLENGE: an icon-only trigger with no visible text: trains locating
              it by its aria-label ("Help") and reading the tooltip with getByRole('tooltip').
              Page design: icon-only toolbar buttons are common and rely on tooltips. */}
          <Tooltip label="Opens the help center" withArrow events={EVENTS}>
            <ActionIcon variant="default" size="lg" aria-label="Help">
              <IconHelp size={20} aria-hidden />
            </ActionIcon>
          </Tooltip>

          <Tooltip
            label={
              <Group gap={6} wrap="nowrap">
                <IconCloudCheck size={16} aria-hidden />
                <span>Saved automatically</span>
              </Group>
            }
            withArrow
            events={EVENTS}
          >
            <Button variant="light">Autosave status</Button>
          </Tooltip>
        </Group>
      </SectionCard>

      <SectionCard
        title="With delay"
        description="This tooltip waits before it opens on hover. Keyboard focus opens it at once."
      >
        <Group gap="md">
          {/* PLAYGROUND-CHALLENGE: the tooltip opens 1 s after the pointer enters the button:
              trains web-first assertions (or a paused clock) instead of fixed waits.
              Page design: delayed tooltips avoid flicker when the pointer only passes over.
              The delay is shown next to the button (rule 8). The fade is turned off so the
              tooltip is fully shown exactly 1 s after hover, as the hint says. Focus opens it
              without the delay: Floating UI's focus handler takes no delay. */}
          <Tooltip
            label="Thanks for waiting"
            withArrow
            events={EVENTS}
            openDelay={1000}
            transitionProps={{ duration: 0 }}
          >
            <Button variant="default">Slow tooltip</Button>
          </Tooltip>
          <Text size="sm" c="dimmed">
            Opens after 1 s
          </Text>
        </Group>
      </SectionCard>

      <SectionCard
        title="Disabled"
        description="A disabled button can still explain why it is disabled. Hover only: a disabled button can't take keyboard focus."
      >
        <Group>
          {/* PLAYGROUND-CHALLENGE: the "Delete" button is disabled and ignores the pointer
              (pointer-events: none), so its tooltip lives on a wrapper around it: trains
              hovering the wrapper (or hover({ force: true }) on the button) and asserting
              toBeDisabled. A plain hover() on the button fails its actionability check
              because the wrapper receives the pointer.
              Page design: disabled buttons fire no reliable pointer events across browsers,
              and the wrapper is the usual way to keep their tooltip.
              The wrapper is not focusable: a tab stop with no role or name would only
              confuse keyboard and screen reader users, so this tooltip opens on hover only.
              The section description says so on the page ("Hover only: ..."). */}
          <Tooltip label="You need edit rights" withArrow events={EVENTS}>
            <Box component="span" display="inline-block" style={{ cursor: 'not-allowed' }}>
              <Button
                color="red"
                disabled
                leftSection={<IconTrash size={16} aria-hidden />}
                style={{ pointerEvents: 'none' }}
              >
                Delete
              </Button>
            </Box>
          </Tooltip>
        </Group>
      </SectionCard>
    </Stack>
  )
}
