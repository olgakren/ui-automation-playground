import { Stack, Text, Title } from '@mantine/core'

type ComingSoonProps = { title: string }

/** Temporary content for pages that are not built yet. Replace the whole page when building it. */
export function ComingSoon({ title }: ComingSoonProps) {
  return (
    <Stack gap="xs">
      <Title order={1}>{title}</Title>
      <Text c="dimmed">Coming soon — this page will be built in a later phase.</Text>
    </Stack>
  )
}
