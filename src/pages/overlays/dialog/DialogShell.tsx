import { Group, Modal } from '@mantine/core'
import type { ReactNode } from 'react'

/**
 * The one modal shell every dialog on the page uses: a title (which Mantine wires to the
 * dialog's aria-labelledby, so the dialog's accessible name equals its title), a body passed
 * in as children, and a row of footer buttons.
 */
export function DialogShell({
  title,
  opened,
  onClose,
  footer,
  children,
  locked = false,
}: {
  title: string
  opened: boolean
  /** Called when the dialog is dismissed: Escape, a click on the backdrop or the × button. */
  onClose: () => void
  footer?: ReactNode
  children: ReactNode
  /** A locked dialog has no × and ignores Escape and backdrop clicks. */
  locked?: boolean
}) {
  return (
    // PLAYGROUND-CHALLENGE: the dialog renders in a portal at the end of body, outside
    // main: trains getByRole('dialog', { name }) from page instead of scoping to the page
    // section that opened it. Page design: Mantine's default, kept because real apps do the
    // same.
    // PLAYGROUND-CHALLENGE: opening and closing animate (Mantine's default 200 ms
    // transition): trains web-first toBeVisible / toBeHidden instead of instant checks.
    // Page design: kept because real modals animate.
    // PLAYGROUND-CHALLENGE: the backdrop covers the whole page, so a click on a page button
    // while a dialog is open is intercepted, and closing by backdrop needs a click outside
    // the dialog box (for example a viewport corner). Page design: that is what a modal is.
    // The dialog is centered and at most 440 px wide, so the corners are always backdrop.
    <Modal
      opened={opened}
      onClose={onClose}
      title={title}
      centered
      size="md"
      withCloseButton={!locked}
      closeOnEscape={!locked}
      closeOnClickOutside={!locked}
      // Mantine's × has no accessible name. "Close dialog" never collides with a footer
      // button named "Close".
      closeButtonProps={{ 'aria-label': 'Close dialog' }}
    >
      {children}
      {footer && (
        <Group justify="flex-end" mt="lg">
          {footer}
        </Group>
      )}
    </Modal>
  )
}
