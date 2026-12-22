import '@mantine/notifications/styles.css'

import {
  Button,
  Card,
  Checkbox,
  getDefaultZIndex,
  Group,
  NumberInput,
  Radio,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core'
import { randomId } from '@mantine/hooks'
import { Notifications, notifications, type NotificationData } from '@mantine/notifications'
import { IconAlertTriangle, IconCheck, IconInfoCircle, IconX, type Icon } from '@tabler/icons-react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'

type ToastPosition = NonNullable<NotificationData['position']>

const POSITIONS: { value: ToastPosition; label: string }[] = [
  { value: 'top-left', label: 'Top left' },
  { value: 'top-center', label: 'Top center' },
  { value: 'top-right', label: 'Top right' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'bottom-center', label: 'Bottom center' },
  { value: 'bottom-right', label: 'Bottom right' },
]

const TOAST_TYPES = {
  Info: { color: 'blue', icon: IconInfoCircle },
  Success: { color: 'green', icon: IconCheck },
  Warning: { color: 'orange', icon: IconAlertTriangle },
  Error: { color: 'red', icon: IconX },
} satisfies Record<string, { color: string; icon: Icon }>

type ToastType = keyof typeof TOAST_TYPES

const TYPE_NAMES = Object.keys(TOAST_TYPES) as ToastType[]

const MAX_DURATION = 60_000

/**
 * The duration a toast may use, or null when the field is empty. NumberInput limits the value
 * only on blur, and pressing Enter in the field submits the form without a blur, so the range
 * is applied here too. The field holds a string while the text is not a plain number ("007").
 */
function toDuration(value: number | string): number | null {
  if (value === '' || Number.isNaN(Number(value))) return null
  return Math.min(Math.max(Math.trunc(Number(value)), 0), MAX_DURATION)
}

export default function ToastrPage() {
  const headingId = useId()
  const showButtonRef = useRef<HTMLButtonElement>(null)
  const clearButtonRef = useRef<HTMLButtonElement>(null)

  const [position, setPosition] = useState<ToastPosition>('top-right')
  const [type, setType] = useState<ToastType>('Info')
  const [title, setTitle] = useState('Report ready')
  const [message, setMessage] = useState('You can download it now.')
  const [duration, setDuration] = useState<number | string>(3000)
  const [closeOnClick, setCloseOnClick] = useState(false)
  const [withCloseButton, setWithCloseButton] = useState(true)
  const [shownCount, setShownCount] = useState(0)

  const trimmedTitle = title.trim()
  const toastDuration = toDuration(duration)
  const canShow = trimmedTitle !== '' && toastDuration !== null

  // The notifications store is global: without this, open and queued toasts would come back
  // when the user returns to the page.
  useEffect(() => () => notifications.clean(), [])

  /**
   * Closing a toast removes the focused ×, so focus goes back to the form. The buttons are read
   * from the DOM when the × is clicked: the toast keeps this function from the moment it was
   * shown, and "Show toast" may have been disabled or enabled since then.
   */
  function focusFormButton() {
    const showButton = showButtonRef.current
    const target = showButton && !showButton.disabled ? showButton : clearButtonRef.current
    target?.focus()
  }

  function showToast(event: FormEvent) {
    event.preventDefault()
    if (!canShow) return
    // After Enter in the field, show the value that the toast really got.
    setDuration(toastDuration)

    const { color, icon: TypeIcon } = TOAST_TYPES[type]
    const id = randomId()
    // Everything is passed with the toast itself, so later changes in the form do not affect
    // toasts that are already shown or queued.
    notifications.show({
      id,
      position,
      color,
      icon: <TypeIcon size={18} role="img" aria-label={type} />,
      title: trimmedTitle,
      message,
      withBorder: true,
      autoClose: toastDuration === 0 ? false : toastDuration,
      withCloseButton,
      // Mantine's × has no accessible name, so it gets one here.
      closeButtonProps: { 'aria-label': 'Close toast', onClick: focusFormButton },
      // PLAYGROUND-CHALLENGE: with "Close on click" off, clicking a toast does nothing: trains
      // asserting a non-event. Page design: our own behaviour, Mantine has no click-to-close.
      // "Close on click" is only a pointer shortcut, so the toast is deliberately not a keyboard
      // control (no tabindex, no button role): keyboard users close toasts with "Close toast"
      // or "Clear all" (rule 16).
      onClick: closeOnClick ? () => notifications.hide(id) : undefined,
    })
    setShownCount((count) => count + 1)
  }

  return (
    <Stack gap="md" maw={960}>
      <Title order={1}>Toastr</Title>
      <Text>Configure a toast, show it in any corner or edge of the screen, and close it.</Text>

      <Card withBorder padding="md" radius="md" component="section" aria-labelledby={headingId}>
        <form onSubmit={showToast}>
          <Stack gap="md">
            <Title order={2} size="h3" id={headingId}>
              Toast settings
            </Title>

            {/* At 1280×720, "Position", "Title" and the buttons sit in the band between three
                top toasts and three bottom toasts, so toasts never cover them. Keep that in mind
                before adding rows. */}
            <SimpleGrid type="container" cols={{ base: 1, '480px': 2, '720px': 3 }} spacing="md">
              <Select
                label="Position"
                data={POSITIONS}
                value={position}
                onChange={(value) => value && setPosition(value)}
                allowDeselect={false}
                // Mantine's dropdowns open below toasts by default; this list opens above them.
                comboboxProps={{ zIndex: getDefaultZIndex('overlay') + 1 }}
              />
              <TextInput
                label="Title"
                value={title}
                onChange={(event) => setTitle(event.currentTarget.value)}
              />
              <TextInput
                label="Message"
                value={message}
                onChange={(event) => setMessage(event.currentTarget.value)}
              />
              <NumberInput
                label="Duration (ms)"
                description="Whole number, 0–60000. 0 keeps the toast open."
                value={duration}
                onChange={setDuration}
                min={0}
                max={MAX_DURATION}
                allowDecimal={false}
                allowNegative={false}
                inputMode="numeric"
                // Mantine's up/down buttons can't be reached by keyboard (rule 16). Typing and
                // the arrow keys still work.
                hideControls
              />
              <Radio.Group
                label="Type"
                value={type}
                onChange={(value) => setType(value as ToastType)}
              >
                <Group gap="xs" mt={4}>
                  {TYPE_NAMES.map((name) => (
                    <Radio key={name} value={name} label={name} />
                  ))}
                </Group>
              </Radio.Group>
              <Stack gap="xs" justify="center">
                <Checkbox
                  label="Close on click"
                  checked={closeOnClick}
                  onChange={(event) => setCloseOnClick(event.currentTarget.checked)}
                />
                <Checkbox
                  label="Show close button"
                  checked={withCloseButton}
                  onChange={(event) => setWithCloseButton(event.currentTarget.checked)}
                />
              </Stack>
            </SimpleGrid>

            <Group>
              <Button ref={showButtonRef} type="submit" disabled={!canShow}>
                Show toast
              </Button>
              {/* clean() removes the queued toasts too. */}
              <Button ref={clearButtonRef} variant="default" onClick={() => notifications.clean()}>
                Clear all
              </Button>
              <Text role="status" aria-labelledby={headingId} size="sm">
                Toasts shown: {shownCount}
              </Text>
            </Group>
          </Stack>
        </form>
      </Card>

      {/* PLAYGROUND-CHALLENGE: toasts close by themselves after their duration. Hovering any
          toast pauses all toasts in every position, and leaving restarts each timer at its full
          duration: trains a fake clock instead of waits, and that hover() changes more than the
          hovered element. Page design: Mantine's default pauseResetOnHover="all", kept because
          it is the library's standard behaviour and a less obvious one to test. Keyboard focus
          does not pause toasts: also Mantine's default for this layout, kept because the
          tester sets the duration, and 0 keeps a toast open.
          PLAYGROUND-CHALLENGE: at most 3 toasts are visible per position; the rest wait in a
          queue and appear as others in that position close: trains toHaveCount and queue
          behaviour. Page design: a common way to keep toasts from filling the screen.
          PLAYGROUND-CHALLENGE: toasts with the same text stack up: trains filter / nth on
          getByRole('alert'). Page design: real apps repeat messages too. */}
      <Notifications
        limit={3}
        // Narrower than Mantine's 440 px, so left, center and right toasts do not overlap each
        // other at 1280 px.
        containerWidth={360}
        // Nothing on the page tells the user that a drag or a sideways scroll closes a toast.
        allowDragDismiss={false}
        allowScrollDismiss={false}
      />
    </Stack>
  )
}
