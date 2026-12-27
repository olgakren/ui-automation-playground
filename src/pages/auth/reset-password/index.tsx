import { Anchor, Stack, Text, Title } from '@mantine/core'
import { Link, useSearchParams } from 'react-router'

import { ignoreHeldKeys } from './ignoreHeldKeys'
import classes from './reset-password.module.css'
import { ResetPassword } from './ResetPassword'

export default function ResetPasswordPage() {
  // Read on every render: "Reset Password" in the menu leads from the expired link to the form.
  const [searchParams] = useSearchParams()
  const isExpired = searchParams.get('link') === 'expired'

  return (
    <Stack gap="lg" maw={400} className={classes.page} onKeyDownCapture={ignoreHeldKeys}>
      <Title order={1}>Reset Password</Title>
      {isExpired ? (
        // PLAYGROUND-CHALLENGE: only the URL opens this state, with ?link=expired: trains page.goto
        // with a query.
        // Page design: such links come by email, and this site sends none.
        <Stack gap="md" align="flex-start">
          <Title order={2} size="h4">
            This link has expired
          </Title>
          <Text>Links for a new password work only for a short time.</Text>
          <Anchor component={Link} to="/auth/request-password">
            Ask for a new link
          </Anchor>
        </Stack>
      ) : (
        // Everything typed, the request and the result live in here and not above: switching to the
        // expired link leaves the form, so Back and Forward must not bring any of them back.
        <ResetPassword />
      )}
    </Stack>
  )
}
