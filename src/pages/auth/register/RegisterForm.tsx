import { Anchor, Button, Checkbox, PasswordInput, Stack, Text, TextInput } from '@mantine/core'
import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Link } from 'react-router'

import { focusInPage } from './focusInPage'
import {
  EMPTY_REGISTRATION,
  FIELDS,
  findError,
  isTaken,
  type Field,
  type Registration,
} from './registration'

const REQUEST_MS = 800

type RegisterFormProps = {
  pageRef: RefObject<HTMLDivElement | null>
  submitRef: RefObject<HTMLButtonElement | null>
  onRegister: () => void
}

export function RegisterForm({ pageRef, submitRef, onRegister }: RegisterFormProps) {
  const [registration, setRegistration] = useState(EMPTY_REGISTRATION)
  // The fields that show an error. Only a submit or its answer adds one; it leaves once its field is
  // valid.
  const [invalid, setInvalid] = useState<Field[]>([])
  const [isSending, setIsSending] = useState(false)
  // An object, so that the same field can get focus twice in a row.
  const [focusRequest, setFocusRequest] = useState<{ field: Field } | null>(null)
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})
  const timer = useRef<number | undefined>(undefined)

  // Leaving the page cancels the request.
  useEffect(
    () => () => {
      window.clearTimeout(timer.current)
      timer.current = undefined
    },
    [],
  )

  // In an effect, so that the error is already in the field's description when focus arrives.
  useEffect(() => {
    if (focusRequest) focusInPage(pageRef.current, inputs.current[focusRequest.field] ?? null)
  }, [focusRequest, pageRef])

  function change(changes: Partial<Registration>) {
    const next = { ...registration, ...changes }
    setRegistration(next)
    // Every shown error is checked again, not only the changed field's: a corrected "Password" can
    // make "Repeat password" right.
    setInvalid((all) => all.filter((field) => findError(field, next)))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    // `aria-disabled` stops nothing by itself.
    if (timer.current !== undefined) return

    // An email known to be taken is an error like the others: no new request until it changes.
    const nextInvalid = FIELDS.filter((field) => findError(field, registration))
    setInvalid(nextInvalid)
    if (nextInvalid.length > 0) {
      setFocusRequest({ field: nextInvalid[0] })
      return
    }

    setIsSending(true)
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      setIsSending(false)
      // PLAYGROUND-CHALLENGE: "already taken" comes only after the request, unlike the other errors:
      // trains telling the page's own checks from the server's answer.
      // Page design: only a server can know which emails are taken.
      if (isTaken(registration.email)) {
        setRegistration({ ...registration, isEmailTaken: true })
        setInvalid(['email'])
        setFocusRequest({ field: 'email' })
      } else {
        onRegister()
      }
    }, REQUEST_MS)
  }

  function errorOf(field: Field) {
    return invalid.includes(field) && findError(field, registration)
  }

  return (
    <Stack gap="md">
      <Text size="sm">All fields are required.</Text>
      {/* `noValidate`: otherwise the browser stops an invalid submit and shows its own messages. */}
      <form aria-label="Create an account" noValidate onSubmit={submit}>
        <Stack gap="md">
          <TextInput
            ref={(input) => {
              inputs.current.name = input
            }}
            label="Full name"
            autoComplete="name"
            required
            withAsterisk={false}
            readOnly={isSending}
            value={registration.name}
            onChange={(event) => change({ name: event.currentTarget.value })}
            error={errorOf('name')}
          />
          <TextInput
            ref={(input) => {
              inputs.current.email = input
            }}
            label="Email"
            type="email"
            autoComplete="username"
            required
            withAsterisk={false}
            readOnly={isSending}
            value={registration.email}
            onChange={(event) => change({ email: event.currentTarget.value, isEmailTaken: false })}
            error={errorOf('email')}
          />
          {/* PLAYGROUND-CHALLENGE: getByRole('textbox', { name: 'Password' }) matches by substring,
              ignoring case, so it also hits "Repeat password", and getByLabel('Password') both
              visibility toggles as well: trains exact: true.
              Page design: these are the usual labels of such a form, and any clear name of a toggle
              contains "password". The second toggle has its own name: two buttons with the same one
              are harder for screen-reader users. */}
          <PasswordInput
            ref={(input) => {
              inputs.current.password = input
            }}
            visibilityToggleFocusable
            label="Password"
            description="At least 8 characters, with an uppercase letter, a lowercase letter and a number."
            autoComplete="new-password"
            required
            withAsterisk={false}
            readOnly={isSending}
            value={registration.password}
            onChange={(event) => change({ password: event.currentTarget.value })}
            error={errorOf('password')}
            // Mantine sets it on TextInput, but not here.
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
            value={registration.repeat}
            onChange={(event) => change({ repeat: event.currentTarget.value })}
            error={errorOf('repeat')}
            aria-invalid={invalid.includes('repeat') || undefined}
          />
          <Checkbox
            ref={(input) => {
              inputs.current.terms = input
            }}
            label="I accept the terms"
            required
            aria-disabled={isSending || undefined}
            checked={registration.isAccepted}
            onChange={(event) => {
              if (!isSending) change({ isAccepted: event.currentTarget.checked })
            }}
            error={errorOf('terms')}
            // Mantine doesn't set it here either.
            aria-invalid={invalid.includes('terms') || undefined}
          />
          {/* PLAYGROUND-CHALLENGE: the answer takes 800 ms, and meanwhile the button is only
              `aria-disabled`: trains waiting for the result and not for a time.
              Page design: a real registration asks a server, and a disabled button would lose
              focus. */}
          <Button ref={submitRef} type="submit" aria-disabled={isSending || undefined}>
            Create account
          </Button>
          {/* Always in the DOM: screen readers announce only a change inside a known status. */}
          <Text role="status" size="sm" ta="center" h={22}>
            {isSending && 'Creating the account…'}
          </Text>
        </Stack>
      </form>
      <Text size="sm">
        Already have an account?{' '}
        <Anchor component={Link} to="/auth/login" inherit underline="always">
          Sign in
        </Anchor>
      </Text>
    </Stack>
  )
}
