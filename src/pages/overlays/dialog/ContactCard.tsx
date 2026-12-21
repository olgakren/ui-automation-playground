import { Avatar, Group, Stack, Text } from '@mantine/core'

export type Contact = {
  name: string
  role: string
  email: string
}

/** A self-contained component that the "With a component" dialog renders as its body. */
export function ContactCard({ contact }: { contact: Contact }) {
  const initials = contact.name
    .split(' ')
    .map((part) => part[0])
    .join('')

  return (
    <Group wrap="nowrap" align="flex-start">
      {/* Decorative: the name is right next to it. */}
      <Avatar color="blue" radius="xl" aria-hidden>
        {initials}
      </Avatar>
      <Stack gap={4}>
        <Text fw={600}>{contact.name}</Text>
        <Text size="sm" c="dimmed">
          {contact.role}
        </Text>
        <Text size="sm">{contact.email}</Text>
      </Stack>
    </Group>
  )
}
