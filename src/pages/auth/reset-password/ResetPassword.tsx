import { Anchor, Stack, Text, Title } from '@mantine/core'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link } from 'react-router'

import { focusInPage } from './focusInPage'
import { ResetPasswordForm } from './ResetPasswordForm'

/** The form, and the result that replaces it. */
export function ResetPassword() {
  const [isChanged, setIsChanged] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const submitRef = useRef<HTMLButtonElement>(null)
  const isSubmitPressed = useRef(false)

  useEffect(() => {
    if (isChanged) focusInPage(contentRef.current, headingRef.current)
  }, [isChanged])

  // Quick clicks in a row on "Save password" count once: every press and click after the first is
  // ignored. After an error the button moves down, and the next press would land beside it and take
  // focus from the invalid field. After the answer a link can take the button's place, and the next
  // click would open it.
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
      ref={contentRef}
      gap="md"
      onMouseDownCapture={notePress}
      onClickCapture={ignoreSecondClick}
    >
      {isChanged ? (
        <Stack gap="md" align="flex-start">
          {/* Focus goes here and not to the link: a user who presses Enter again would open it. */}
          <Title ref={headingRef} order={2} size="h4" tabIndex={-1}>
            Password changed
          </Title>
          <Text>This is a demo: nothing was saved. The demo account keeps its password.</Text>
          <Anchor component={Link} to="/auth/login">
            Back to sign in
          </Anchor>
        </Stack>
      ) : (
        <ResetPasswordForm
          contentRef={contentRef}
          submitRef={submitRef}
          onSave={() => setIsChanged(true)}
        />
      )}
    </Stack>
  )
}
