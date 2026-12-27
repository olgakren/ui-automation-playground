import { Anchor, Button, Stack, Text, TextInput } from '@mantine/core'
import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Link } from 'react-router'

import { focusInPage } from './focusInPage'

const REQUEST_MS = 800

type RequestPasswordFormProps = {
  pageRef: RefObject<HTMLDivElement | null>
  submitRef: RefObject<HTMLButtonElement | null>
  onAnswer: () => void
}

export function RequestPasswordForm({ pageRef, submitRef, onAnswer }: RequestPasswordFormProps) {
  const [email, setEmail] = useState('')
  // Only a submit shows the error; it leaves once the email is valid.
  const [isErrorShown, setIsErrorShown] = useState(false)
  // A count, so that "Email" can get focus twice in a row.
  const [failedSubmits, setFailedSubmits] = useState(0)
  const [isSending, setIsSending] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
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
    if (failedSubmits > 0) focusInPage(pageRef.current, emailRef.current)
  }, [failedSubmits, pageRef])

  function changeEmail(next: string) {
    setEmail(next)
    if (!findError(next)) setIsErrorShown(false)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    // `aria-disabled` stops nothing by itself.
    if (timer.current !== undefined) return

    if (findError(email)) {
      setIsErrorShown(true)
      setFailedSubmits((count) => count + 1)
      return
    }

    setIsSending(true)
    timer.current = window.setTimeout(onAnswer, REQUEST_MS)
  }

  return (
    <Stack gap="md">
      <Text>Enter your email to get a link for a new password.</Text>
      {/* `noValidate`: otherwise the browser stops an invalid submit and shows its own messages. */}
      <form aria-label="Get a link" noValidate onSubmit={submit}>
        <Stack gap="md">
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
            error={isErrorShown && findError(email)}
          />
          {/* PLAYGROUND-CHALLENGE: the answer takes 800 ms, and meanwhile the button is only
              `aria-disabled`: trains waiting for the result and not for a time.
              Page design: a real site asks a server, and a disabled button would lose focus. */}
          <Button ref={submitRef} type="submit" aria-disabled={isSending || undefined}>
            Send link
          </Button>
          {/* Always in the DOM: screen readers announce only a change inside a known status. */}
          <Text role="status" size="sm" ta="center" h={22}>
            {isSending && 'Sending the request…'}
          </Text>
        </Stack>
      </form>
      <Anchor component={Link} to="/auth/login" size="sm">
        Back to sign in
      </Anchor>
    </Stack>
  )
}

function findError(email: string) {
  if (email === '') return 'Enter your email.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return 'Enter a valid email, like name@example.com.'
  return null
}
