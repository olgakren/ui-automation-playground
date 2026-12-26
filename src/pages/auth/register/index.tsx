import { Anchor, Stack, Text, Title } from '@mantine/core'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link } from 'react-router'

import { focusInPage } from './focusInPage'
import { ignoreHeldKeys } from './ignoreHeldKeys'
import classes from './register.module.css'
import { RegisterForm } from './RegisterForm'

export default function RegisterPage() {
  const [isRegistered, setIsRegistered] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const isSubmitPressed = useRef(false)

  useEffect(() => {
    if (isRegistered) focusInPage(pageRef.current, headingRef.current)
  }, [isRegistered])

  // A double-click on "Create account" counts once, because the errors of its first click push the
  // button down. The second click then lands on something else: its press would take focus from the
  // field that has just got it, and its click could accept the terms.
  // `detail` counts the clicks. Other double-clicks start with a press elsewhere and work as usual,
  // such as selecting a word.
  function notePress(event: MouseEvent) {
    if (event.detail === 1) {
      isSubmitPressed.current = submitRef.current?.contains(event.target as Node) ?? false
    }
    ignoreSecondClick(event)
  }

  function ignoreSecondClick(event: MouseEvent) {
    if (event.detail > 1 && isSubmitPressed.current) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  return (
    <Stack
      ref={pageRef}
      gap="lg"
      maw={400}
      className={classes.page}
      onKeyDownCapture={ignoreHeldKeys}
      onMouseDownCapture={notePress}
      onClickCapture={ignoreSecondClick}
    >
      <Title order={1}>Register</Title>
      {isRegistered ? (
        <Stack gap="md" align="flex-start">
          {/* Focus goes here and not to the link: a user who still holds Enter would open it. */}
          <Title ref={headingRef} order={2} size="h4" tabIndex={-1}>
            Registration complete
          </Title>
          <Text>This is a demo: nothing was saved, so you can’t sign in with this account.</Text>
          <Anchor component={Link} to="/auth/login">
            Sign in with the demo account
          </Anchor>
        </Stack>
      ) : (
        <RegisterForm
          pageRef={pageRef}
          submitRef={submitRef}
          onRegister={() => setIsRegistered(true)}
        />
      )}
    </Stack>
  )
}
