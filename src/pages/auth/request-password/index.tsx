import { Anchor, Stack, Text, Title } from '@mantine/core'
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { Link } from 'react-router'

import { focusInPage } from './focusInPage'
import classes from './request-password.module.css'
import { RequestPasswordForm } from './RequestPasswordForm'

export default function RequestPasswordPage() {
  const [isAnswered, setIsAnswered] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const isSubmitPressed = useRef(false)

  useEffect(() => {
    if (isAnswered) focusInPage(pageRef.current, headingRef.current)
  }, [isAnswered])

  // Quick clicks in a row on "Send link" count once: every press and click after the first is
  // ignored. After an error the button moves down, and the next press would land beside it and take
  // focus from "Email". After the answer a link takes the button's place, and the next click would
  // open it.
  // `detail` counts the clicks. A series that starts elsewhere works as usual, such as a
  // double-click that selects a word.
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
      onKeyDownCapture={ignoreHeldEnter}
      onMouseDownCapture={notePress}
      onClickCapture={ignoreSecondClick}
    >
      <Title order={1}>Request Password</Title>
      {isAnswered ? (
        // Page design: the answer is the same for every email. A different one would tell anyone
        // who has an account.
        <Stack gap="md" align="flex-start">
          {/* Focus goes here and not to the link: a user who presses Enter again would open it. */}
          <Title ref={headingRef} order={2} size="h4" tabIndex={-1}>
            Request received
          </Title>
          <Text>
            If an account with this email exists, a real site would now send it a link. This is a
            demo: no email is sent.
          </Text>
          <Anchor component={Link} to="/auth/reset-password">
            Choose a new password
          </Anchor>
        </Stack>
      ) : (
        <RequestPasswordForm
          pageRef={pageRef}
          submitRef={submitRef}
          onAnswer={() => setIsAnswered(true)}
        />
      )}
    </Stack>
  )
}

/** A held Enter counts once. A held Space already does: a button reacts when the key goes up. */
function ignoreHeldEnter(event: KeyboardEvent) {
  if (event.repeat && event.key === 'Enter') {
    event.preventDefault()
    event.stopPropagation()
  }
}
