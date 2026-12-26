import {
  Alert,
  Anchor,
  Button,
  Checkbox,
  PasswordInput,
  Stack,
  Text,
  TextInput,
} from '@mantine/core'
import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Link } from 'react-router'

import { emailError, isDemoAccount, passwordError } from './account'
import { focusInPage } from './focusInPage'

const REQUEST_MS = 800

type Field = 'email' | 'password'

type SignInFormProps = {
  pageRef: RefObject<HTMLDivElement | null>
  emailRef: RefObject<HTMLInputElement | null>
  submitRef: RefObject<HTMLButtonElement | null>
  onSignIn: (isRemembered: boolean) => void
}

export function SignInForm({ pageRef, emailRef, submitRef, onSignIn }: SignInFormProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isRemembered, setIsRemembered] = useState(false)
  // The fields that show an error. Only a submit adds one; it leaves once its field is valid.
  const [invalid, setInvalid] = useState<Field[]>([])
  const [isRefused, setIsRefused] = useState(false)
  const [isSending, setIsSending] = useState(false)
  // An object, so that the same field can get focus twice in a row.
  const [focusRequest, setFocusRequest] = useState<{ field: Field } | null>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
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
    if (!focusRequest) return
    const target = focusRequest.field === 'email' ? emailRef : passwordRef
    focusInPage(pageRef.current, target.current)
  }, [focusRequest, pageRef, emailRef])

  function changeEmail(value: string) {
    setEmail(value)
    setIsRefused(false)
    if (!emailError(value)) setInvalid((all) => all.filter((field) => field !== 'email'))
  }

  function changePassword(value: string) {
    setPassword(value)
    setIsRefused(false)
    if (!passwordError(value)) setInvalid((all) => all.filter((field) => field !== 'password'))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    // `aria-disabled` stops nothing by itself.
    if (timer.current !== undefined) return

    const nextInvalid: Field[] = []
    if (emailError(email)) nextInvalid.push('email')
    if (passwordError(password)) nextInvalid.push('password')
    setInvalid(nextInvalid)
    if (nextInvalid.length > 0) {
      setFocusRequest({ field: nextInvalid[0] })
      return
    }

    setIsRefused(false)
    setIsSending(true)
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      setIsSending(false)
      if (isDemoAccount(email, password)) {
        onSignIn(isRemembered)
      } else {
        setIsRefused(true)
        setPassword('')
        setFocusRequest({ field: 'password' })
      }
    }, REQUEST_MS)
  }

  return (
    <Stack gap="md">
      {/* `noValidate`: otherwise the browser stops an invalid submit and shows its own messages. */}
      <form aria-label="Sign in" noValidate onSubmit={submit}>
        <Stack gap="md">
          {isRefused && (
            <Alert role="alert" color="red" variant="light">
              The email or the password is wrong.
            </Alert>
          )}
          <TextInput
            ref={emailRef}
            label="Email"
            type="email"
            autoComplete="username"
            required
            withAsterisk={false}
            readOnly={isSending}
            value={email}
            onChange={(event) => changeEmail(event.currentTarget.value)}
            error={invalid.includes('email') && emailError(email)}
          />
          {/* PLAYGROUND-CHALLENGE: getByLabel('Password') matches by substring, ignoring case, so it
              also hits the "Toggle password visibility" button: trains exact: true or
              getByRole('textbox', { name: 'Password' }) for the input, and getByRole('button')
              for the toggle.
              Page design: the name is Mantine's default, kept on purpose. Real sites name such
              toggles "Show password" or similar, and any clear name contains "password"; a name
              without it would only remove the challenge and be less clear to screen-reader users. */}
          <PasswordInput
            ref={passwordRef}
            visibilityToggleFocusable
            label="Password"
            autoComplete="current-password"
            required
            withAsterisk={false}
            readOnly={isSending}
            value={password}
            onChange={(event) => changePassword(event.currentTarget.value)}
            error={invalid.includes('password') && passwordError(password)}
            // Mantine sets it on TextInput, but not here.
            aria-invalid={invalid.includes('password') || undefined}
          />
          <Checkbox
            label="Remember me"
            aria-disabled={isSending || undefined}
            checked={isRemembered}
            onChange={(event) => {
              if (!isSending) setIsRemembered(event.currentTarget.checked)
            }}
          />
          {/* PLAYGROUND-CHALLENGE: the answer takes 800 ms, and meanwhile the button is only
              `aria-disabled`: trains waiting for the result and not for a time.
              Page design: a real sign-in asks a server, and a disabled button would lose focus. */}
          <Button ref={submitRef} type="submit" aria-disabled={isSending || undefined}>
            Sign in
          </Button>
          {/* Always in the DOM: screen readers announce only a change inside a known status. */}
          <Text role="status" size="sm" ta="center" h={22}>
            {isSending && 'Signing in…'}
          </Text>
        </Stack>
      </form>
      <Stack gap="xs" align="flex-start">
        <Anchor component={Link} to="/auth/request-password" size="sm">
          Forgot your password?
        </Anchor>
        <Anchor component={Link} to="/auth/register" size="sm">
          Create an account
        </Anchor>
      </Stack>
    </Stack>
  )
}
