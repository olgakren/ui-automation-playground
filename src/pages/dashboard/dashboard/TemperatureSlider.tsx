import { Slider, Stack, Text } from '@mantine/core'
import { useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react'

const START = 21

/** The keys that move the slider. */
const SLIDER_KEYS = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
  'Home',
  'End',
]

const format = (value: number) => `${value} °C`

/** Calls `onSet` once for each finished change, and only if the value is not the last one. */
export function TemperatureSlider({ onSet }: { onSet: (temperature: string) => void }) {
  const [value, setValue] = useState(START)
  const latestValueRef = useRef(START)
  const loggedValueRef = useRef(START)
  const isKeyDownRef = useRef(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  function handleChange(newValue: number) {
    latestValueRef.current = newValue
    setValue(newValue)
  }

  function logChange() {
    if (latestValueRef.current === loggedValueRef.current) return
    loggedValueRef.current = latestValueRef.current
    onSet(format(latestValueRef.current))
  }

  // Mantine calls `onChangeEnd` for every repeat of a held key, also when the value stays the same,
  // and after a click on the track it can still give the old value. So this only tells that the
  // mouse button or the finger is up. Keys are handled below.
  function handleChangeEnd() {
    if (isKeyDownRef.current) return
    // Mantine moves the slider in an animation frame of its own, which may still be waiting.
    requestAnimationFrame(() => {
      // Mantine leaves focus on an outer element without a role.
      wrapperRef.current
        ?.querySelector<HTMLElement>('[role="slider"]')
        ?.focus({ preventScroll: true })
      logChange()
    })
  }

  // Any other key, such as Shift, can be pressed in the middle of a drag.
  function handleKeyDown(event: KeyboardEvent) {
    if (SLIDER_KEYS.includes(event.key)) isKeyDownRef.current = true
  }

  function finishKey() {
    if (!isKeyDownRef.current) return
    isKeyDownRef.current = false
    logChange()
  }

  function handleKeyUp(event: KeyboardEvent) {
    // Not Shift: it can be released while the arrow key is still held. But with Cmd held, macOS
    // reports only the release of Cmd.
    if (SLIDER_KEYS.includes(event.key) || event.key === 'Meta') finishKey()
  }

  function handleBlur(event: FocusEvent) {
    // On a key press Mantine can move focus from its outer element to the thumb.
    if (!event.currentTarget.contains(event.relatedTarget)) finishKey()
  }

  // Mantine moves the slider with any mouse button. On a Mac, Ctrl+click is a right-click.
  function handleMouseDown(event: MouseEvent) {
    if (event.button !== 0 || event.ctrlKey) event.stopPropagation()
  }

  return (
    <Stack gap="xs">
      <Text size="xl" fw={600}>
        {format(value)}
      </Text>
      <div
        ref={wrapperRef}
        onMouseDownCapture={handleMouseDown}
        onKeyDownCapture={handleKeyDown}
        onKeyUp={handleKeyUp}
        onBlur={handleBlur}
      >
        {/* PLAYGROUND-CHALLENGE: the slider is not an <input>, so fill() throws: trains arrow keys
            and dragging with page.mouse.
            Page design: Mantine's slider is built this way, and it follows the ARIA slider
            pattern. */}
        <Slider
          // Not an `aria-label` in `thumbProps`: Mantine overwrites it.
          thumbLabel="Temperature"
          thumbValueText={format}
          // No bubble: the value is already visible.
          label={null}
          min={16}
          max={28}
          largeStep={3}
          value={value}
          onChange={handleChange}
          onChangeEnd={handleChangeEnd}
        />
      </div>
    </Stack>
  )
}
