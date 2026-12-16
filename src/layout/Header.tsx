import { ActionIcon, Group, Title } from '@mantine/core'
import { IconMenu2 } from '@tabler/icons-react'

import { ThemeToggle } from './ThemeToggle'

type HeaderProps = {
  sidebarOpened: boolean
  onToggleSidebar: () => void
}

export function Header({ sidebarOpened, onToggleSidebar }: HeaderProps) {
  return (
    <Group h="100%" px="md" justify="space-between" wrap="nowrap">
      <Group gap="sm" wrap="nowrap">
        <ActionIcon
          variant="subtle"
          color="gray"
          size="lg"
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
          aria-expanded={sidebarOpened}
        >
          <IconMenu2 size={20} />
        </ActionIcon>
        <Title order={2} size="h4">
          UI Automation Playground
        </Title>
      </Group>
      <ThemeToggle />
    </Group>
  )
}
