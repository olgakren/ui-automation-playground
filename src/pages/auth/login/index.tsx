import { Button, Stack, Text, Title } from '@mantine/core'
import { useEffect, useRef, useState, type MouseEvent } from 'react'

import { DEMO_EMAIL, DEMO_PASSWORD } from './account'
import { focusInPage } from './focusInPage'
import { ignoreHeldKeys } from './ignoreHeldKeys'
import classes from './login.module.css'
import { forget, isRemembered, remember } from './rememberedSignIn'
import { SignInForm } from './SignInForm'

export default function LoginPage() {
  // PLAYGROUND-CHALLENGE: the remembered sign-in is in localStorage: trains storageState, signing in
  // once and starting other tests signed in.
  // Page design: many sites keep a session this way.
  const [isSignedIn, setIsSignedIn] = useState(isRemembered)
  // Stays null on a page opened signed in: focus is not moved then.
  const [focusOn, setFocusOn] = useState<'heading' | 'email' | null>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const signOutRef = useRef<HTMLButtonElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const isMovingButtonPressed = useRef(false)

  useEffect(() => {
    if (!focusOn) return
    const target = focusOn === 'heading' ? headingRef : emailRef
    focusInPage(pageRef.current, target.current)
  }, [focusOn])

  function signIn(shouldRemember: boolean) {
    if (shouldRemember) remember()
    setIsSignedIn(true)
    setFocusOn('heading')
  }

  function signOut() {
    forget()
    setIsSignedIn(false)
    setFocusOn('email')
  }

  // A double-click on "Sign in" or "Sign out" counts once, because its first click can move the button
  // away: errors push "Sign in" down, and "Sign out" is replaced by the form. The second click then
  // lands on something else: its press would take focus from the field that has just got it, and its
  // click could switch something there, such as "Remember me".
  // `detail` counts the clicks. Other double-clicks start with a press elsewhere and work as usual,
  // such as selecting a word.
  function notePress(event: MouseEvent) {
    if (event.detail === 1) {
      const pressed = event.target as Node
      isMovingButtonPressed.current = [submitRef, signOutRef].some((button) =>
        button.current?.contains(pressed),
      )
    }
    ignoreSecondClick(event)
  }

  function ignoreSecondClick(event: MouseEvent) {
    if (event.detail > 1 && isMovingButtonPressed.current) {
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
      <Title order={1}>Login</Title>
      <div>
        <Text fw={500}>Demo account</Text>
        <Text size="sm">Email: {DEMO_EMAIL}</Text>
        <Text size="sm">Password: {DEMO_PASSWORD}</Text>
      </div>
      {isSignedIn ? (
        <Stack gap="lg" align="flex-start">
          {/* The 20 px gap keeps the middle of "Sign out" off the "Email" field that replaces it at
              1280 px: the e2e test of a double-click there depends on it. */}
          {/* Focus goes here and not to the button: a user who still holds Enter would press it. */}
          <Title ref={headingRef} order={2} size="h4" tabIndex={-1}>
            Signed in as {DEMO_EMAIL}
          </Title>
          <Button ref={signOutRef} onClick={signOut}>
            Sign out
          </Button>
        </Stack>
      ) : (
        <SignInForm pageRef={pageRef} emailRef={emailRef} submitRef={submitRef} onSignIn={signIn} />
      )}
    </Stack>
  )
}
