import { ActionIcon, Box, Group, Paper, Portal, Title, getDefaultZIndex } from '@mantine/core'
import {
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconMinus,
  IconWindowMaximize,
  IconX,
} from '@tabler/icons-react'
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'

const WINDOW_WIDTH = 340
/** Space between a window and the viewport edge, and between two docked windows. */
const GAP = 16

/** Docked windows sit in slots along the bottom edge, counted from the right. */
function dockedStyle(slot: number): CSSProperties {
  const offset = GAP + slot * (WINDOW_WIDTH + GAP)
  return {
    bottom: GAP,
    // On a narrow screen a window moves right as far as needed to stay inside the viewport.
    right: `max(${GAP}px, min(${offset}px, 100vw - ${WINDOW_WIDTH + GAP}px))`,
    width: `min(${WINDOW_WIDTH}px, 100vw - ${2 * GAP}px)`,
    maxHeight: `calc(100dvh - ${2 * GAP}px)`,
  }
}

const FULL_SCREEN_STYLE: CSSProperties = { inset: 0, borderRadius: 0 }

/**
 * A non-modal window: a title bar with "Minimize", "Full screen" and "Close", and a body
 * passed in as children. Its size is its own state, so a window that is closed and opened
 * again starts docked and with a fresh body. It opens, closes and changes size instantly.
 *
 * It takes focus when it opens, unless a field in its body has already taken it (autoFocus).
 */
export function PlaygroundWindow({
  title,
  slot,
  stackIndex,
  onActivate,
  onClose,
  children,
}: {
  title: string
  /** Docked place along the bottom edge: 0 is the bottom-right corner, 1 is left of it. */
  slot: number
  /** Position among the open windows; the highest is on top. */
  stackIndex: number
  /** Called when the window gets focus or is clicked anywhere, so that it can be raised. */
  onActivate: () => void
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Portal>
      <WindowFrame
        title={title}
        slot={slot}
        stackIndex={stackIndex}
        onActivate={onActivate}
        onClose={onClose}
      >
        {children}
      </WindowFrame>
    </Portal>
  )
}

/** Separate from the Portal, whose children mount late: the focus effect needs the real node. */
function WindowFrame({
  title,
  slot,
  stackIndex,
  onActivate,
  onClose,
  children,
}: Parameters<typeof PlaygroundWindow>[0]) {
  const titleId = useId()
  const frameRef = useRef<HTMLDivElement>(null)
  const [minimized, setMinimized] = useState(false)
  // Kept while minimized, so "Restore" brings a full-screen window back to full screen.
  const [fullScreen, setFullScreen] = useState(false)

  useEffect(() => {
    const frame = frameRef.current
    if (frame && !frame.contains(document.activeElement)) frame.focus()
  }, [])

  const showFullScreen = fullScreen && !minimized

  return (
    // PLAYGROUND-CHALLENGE: the window is non-modal, so the page stays clickable while it is
    // open, and two windows can be open at once, each with its own "Minimize" and "Close":
    // trains scoping to getByRole('dialog', { name: 'Send feedback' }). Page design: chat and
    // compose windows in real apps work like this.
    // PLAYGROUND-CHALLENGE: Escape does nothing; only "Close" (or "Send") closes the window:
    // trains asserting that something stays open. Page design: a non-modal window is not
    // something to dismiss, and a stray Escape must not throw away typed text.
    <Paper
      ref={frameRef}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      // Focusable from code and by a click on plain content, but not a Tab stop.
      tabIndex={-1}
      // Paper has no outline; this is Mantine's focus ring, shown for keyboard users only.
      className="mantine-focus-auto"
      onFocus={onActivate}
      // Also covers a click that moves no focus, such as one on the disabled "Send".
      onPointerDownCapture={onActivate}
      withBorder
      shadow="lg"
      radius="md"
      style={{
        position: 'fixed',
        // Above the app header and sidebar, below menus and tooltips.
        zIndex: getDefaultZIndex('modal') + stackIndex,
        display: 'flex',
        flexDirection: 'column',
        ...(showFullScreen ? FULL_SCREEN_STYLE : dockedStyle(slot)),
      }}
    >
      <Group justify="space-between" wrap="nowrap" px="md" py="xs">
        <Title order={2} size="h5" id={titleId}>
          {title}
        </Title>
        <Group gap={4} wrap="nowrap">
          {/* PLAYGROUND-CHALLENGE: title-bar buttons change their accessible name after a
              click ("Minimize" to "Restore", "Full screen" to "Exit full screen"): trains
              re-locating after a state change. Page design: the name says what the next click
              does, as in real window controls. */}
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={minimized ? 'Restore' : 'Minimize'}
            onClick={(event) => {
              // Safari doesn't focus a clicked button; without this, focus could stay in a
              // field that is about to be hidden, and be lost.
              event.currentTarget.focus()
              setMinimized(!minimized)
            }}
          >
            {minimized ? <IconWindowMaximize size={16} /> : <IconMinus size={16} />}
          </ActionIcon>
          {!minimized && (
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={fullScreen ? 'Exit full screen' : 'Full screen'}
              onClick={() => setFullScreen(!fullScreen)}
            >
              {fullScreen ? <IconArrowsMinimize size={16} /> : <IconArrowsMaximize size={16} />}
            </ActionIcon>
          )}
          <ActionIcon variant="subtle" color="gray" aria-label="Close" onClick={onClose}>
            <IconX size={16} />
          </ActionIcon>
        </Group>
      </Group>
      {/* PLAYGROUND-CHALLENGE: a minimized window keeps its body in the DOM, hidden, together
          with what was typed: trains toBeHidden vs not.toBeAttached, and checking input values
          after restore. Page design: minimizing is a pause, so the text must survive it. */}
      <Box hidden={minimized} px="md" pb="md" style={{ overflowY: 'auto' }}>
        {children}
      </Box>
    </Paper>
  )
}
