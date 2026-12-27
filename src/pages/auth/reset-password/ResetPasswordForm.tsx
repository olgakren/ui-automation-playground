import { Button, PasswordInput, Stack, Text } from '@mantine/core'
import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'

import { focusInPage } from './focusInPage'
import { EMPTY_PASSWORDS, FIELDS, findError, type Field, type Passwords } from './passwords'

const REQUEST_MS = 800

type ResetPasswordFormProps = {
  contentRef: RefObject<HTMLDivElement | null>
  submitRef: RefObject<HTMLButtonElement | null>
  onSave: () => void
}

export function ResetPasswordForm({ contentRef, submitRef, onSave }: ResetPasswordFormProps) {
  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS)
  // The fields that show an error. Only a submit adds one; it leaves once its field is valid.
  const [invalid, setInvalid] = useState<Field[]>([])
  const [isSending, setIsSending] = useState(false)
  // An object, so that the same field can get focus twice in a row.
  const [focusRequest, setFocusRequest] = useState<{ field: Field } | null>(null)
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})
  const timer = useRef<number | undefined>(undefined)

  // Leaving the form cancels the request.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      timer.current = undefined
    },
    [],
  )

  // In an effect, so that the error is already in the field's description when focus arrives.
  useEffect(() => {
    if (focusRequest) focusInPage(contentRef.current, inputs.current[focusRequest.field] ?? null)
  }, [focusRequest, contentRef])

  function change(changes: Partial<Passwords>) {
    const next = { ...passwords, ...changes }
    setPasswords(next)
    // Both fields are checked again, not only the changed one: a corrected "New password" can make
    // "Repeat password" right.
    setInvalid((all) => all.filter((field) => findError(field, next)))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    // `aria-disabled` stops nothing by itself.
    if (timer.current !== undefined) return

    const nextInvalid = FIELDS.filter((field) => findError(field, passwords))
    setInvalid(nextInvalid)
    if (nextInvalid.length > 0) {
      setFocusRequest({ field: nextInvalid[0] })
      return
    }

    setIsSending(true)
    timer.current = window.setTimeout(onSave, REQUEST_MS)
  }

  function errorOf(field: Field) {
    return invalid.includes(field) && findError(field, passwords)
  }

  return (
    <>
      <Text size="sm">All fields are required.</Text>
      {/* No "password" in the form's name: getByLabel('New password') would find the form too.
          `noValidate`: otherwise the browser stops an invalid submit and shows its own messages. */}
      <form aria-label="Account recovery" noValidate onSubmit={submit}>
        <Stack gap="md">
          {/* PLAYGROUND-CHALLENGE: getByRole('textbox', { name: 'Password' }) matches by substring,
              ignoring case, so it hits both fields, and getByLabel('Password') both visibility
              toggles as well: trains full names and exact: true.
              Page design: these are the usual labels of such a form, and any clear name of a toggle
              contains "password". The second toggle has its own name: two buttons with the same one
              are harder for screen-reader users. */}
          <PasswordInput
            ref={(input) => {
              inputs.current.password = input
            }}
            visibilityToggleFocusable
            label="New password"
            description="At least 8 characters, with an uppercase letter, a lowercase letter and a number."
            autoComplete="new-password"
            required
            withAsterisk={false}
            readOnly={isSending}
            value={passwords.password}
            onChange={(event) => change({ password: event.currentTarget.value })}
            error={errorOf('password')}
            // Mantine doesn't set it here.
            aria-invalid={invalid.includes('password') || undefined}
          />
          <PasswordInput
            ref={(input) => {
              inputs.current.repeat = input
            }}
            visibilityToggleFocusable
            visibilityToggleButtonProps={{ 'aria-label': 'Toggle repeat password visibility' }}
            label="Repeat password"
            autoComplete="new-password"
            required
            withAsterisk={false}
            readOnly={isSending}
            value={passwords.repeat}
            onChange={(event) => change({ repeat: event.currentTarget.value })}
            error={errorOf('repeat')}
            aria-invalid={invalid.includes('repeat') || undefined}
          />
          {/* PLAYGROUND-CHALLENGE: the answer takes 800 ms, and meanwhile the button is only
              `aria-disabled`: trains waiting for the result and not for a time.
              Page design: a real site asks a server, and a disabled button would lose focus. */}
          <Button ref={submitRef} type="submit" aria-disabled={isSending || undefined}>
            Save password
          </Button>
          {/* Always in the DOM: screen readers announce only a change inside a known status. */}
          <Text role="status" size="sm" ta="center" h={22}>
            {isSending && 'Saving the password…'}
          </Text>
        </Stack>
      </form>
    </>
  )
}
