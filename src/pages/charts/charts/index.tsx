import { Alert, Button, Group, Stack, Text, Title } from '@mantine/core'
import { useEffect, useRef, useState, type MouseEvent } from 'react'

import { CHARTS } from './charts'
import { ChartSection } from './ChartSection'
import { ignoreHeldEnter } from './ignoreHeldEnter'

type LoadState =
  | { status: 'loading' | 'failed' }
  | { status: 'loaded'; library: typeof import('./chartLibrary'); focusFirstHeading: boolean }

export default function ChartsPage() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(1)
  const retryRef = useRef<HTMLButtonElement>(null)

  // PLAYGROUND-CHALLENGE: the charts come in a separate file: trains waiting for the chart, not for
  // a time, and page.route for the failure.
  // Page design: loading a heavy library on demand is common.
  //
  // Not React.lazy: a failed load would take down the whole site, menu included. And the promise is
  // not kept anywhere, or "Try again" would get the old failure.
  useEffect(() => {
    let isCurrent = true
    import('./chartLibrary').then(
      (library) => {
        if (!isCurrent) return
        // Asked now: the button is about to disappear, and focus with it.
        const focusFirstHeading =
          retryRef.current !== null && retryRef.current === document.activeElement
        setLoad({ status: 'loaded', library, focusFirstHeading })
      },
      () => {
        if (isCurrent) setLoad({ status: 'failed' })
      },
    )
    return () => {
      isCurrent = false
    }
  }, [attempt])

  function handleRetry(event: MouseEvent<HTMLButtonElement>) {
    // Safari doesn't focus a button on click. Also for a click that is ignored: it would lose focus.
    event.currentTarget.focus({ preventScroll: true })
    if (load.status !== 'failed') return
    setLoad({ status: 'loading' })
    setAttempt(attempt + 1)
  }

  const isLoading = load.status === 'loading'

  return (
    <Stack gap="lg" maw={760}>
      <Title order={1}>Charts</Title>

      {load.status === 'loaded' ? (
        CHARTS.map((chart, i) => (
          <ChartSection
            key={chart.title}
            chart={chart}
            library={load.library}
            focusHeading={load.focusFirstHeading && i === 0}
          />
        ))
      ) : (
        <Stack gap="md">
          <Text role="status">{isLoading && 'Loading charts…'}</Text>
          {load.status === 'failed' && (
            <Alert role="alert" color="red" variant="light">
              Could not load the charts. Try again, or reload the page.
            </Alert>
          )}
          {/* Outside the alert, so that it is the same button, with its focus, while trying again.
              aria-disabled, because a natively disabled button would lose focus. */}
          {(load.status === 'failed' || attempt > 1) && (
            <Group>
              <Button
                ref={retryRef}
                aria-disabled={isLoading || undefined}
                data-disabled={isLoading || undefined}
                onClick={handleRetry}
                onKeyDown={ignoreHeldEnter}
              >
                Try again
              </Button>
            </Group>
          )}
        </Stack>
      )}
    </Stack>
  )
}
