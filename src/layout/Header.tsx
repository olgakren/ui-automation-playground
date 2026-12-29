import { ActionIcon, Box, Button, Group, Title } from '@mantine/core'
import { IconListCheck, IconMenu2 } from '@tabler/icons-react'

import { ThemeToggle } from './ThemeToggle'

const EXERCISES_URL =
  'https://github.com/olgakren/ui-automation-playground/blob/main/docs/exercises.md'

type HeaderProps = {
  sidebarOpened: boolean
  onToggleSidebar: () => void
}

// "sm" is the breakpoint where AppLayout turns the menu into a drawer. Below it the site name is
// smaller and the exercises link shows only its icon, so that everything fits on a phone.
export function Header({ sidebarOpened, onToggleSidebar }: HeaderProps) {
  return (
    <Group h="100%" px="md" gap="xs" justify="space-between" wrap="nowrap">
      <Group gap="sm" wrap="nowrap" miw={0}>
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
        <Title order={2} size="h4" fz={{ base: '1rem', sm: 'h4' }}>
          UI Automation Playground
        </Title>
      </Group>
      <Group gap="xs" wrap="nowrap" flex="none">
        <Button
          component="a"
          href={EXERCISES_URL}
          target="_blank"
          rel="noopener"
          variant="subtle"
          color="gray"
          px="xs"
          aria-label="Exercises (opens in a new tab)"
        >
          <IconListCheck size={20} />
          <Box component="span" ml="xs" visibleFrom="sm">
            Exercises
          </Box>
        </Button>
        <ThemeToggle />
      </Group>
    </Group>
  )
}
