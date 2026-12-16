import { ActionIcon, Menu, NavLink, ScrollArea, Stack, Tooltip } from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'

import { routeGroups, type RouteGroup } from '../routes'

const toUrl = (path: string) => `/${path}`

function useActivePath() {
  const { pathname } = useLocation()
  return pathname.replace(/^\/+|\/+$/g, '')
}

/** Full sidebar: group titles expand to show their pages. */
function ExpandedMenu() {
  const active = useActivePath()
  const groupOf = (group: RouteGroup) => group.pages.some((p) => p.path === active)
  // Only the group with the current page starts open.
  const [openGroups, setOpenGroups] = useState<Set<string>>(
    () => new Set(routeGroups.filter(groupOf).flatMap((g) => (g.title ? [g.title] : []))),
  )

  const toggle = (title: string) =>
    setOpenGroups((prev) => {
      const next = new Set(prev)
      if (next.has(title)) next.delete(title)
      else next.add(title)
      return next
    })

  return routeGroups.map((group) => {
    const Icon = group.icon
    if (!group.title) {
      const page = group.pages[0]
      return (
        <NavLink
          key={page.path}
          component={Link}
          to={toUrl(page.path)}
          label={page.title}
          leftSection={<Icon size={18} />}
          active={active === page.path}
        />
      )
    }
    const opened = openGroups.has(group.title)
    return (
      <NavLink
        key={group.title}
        component="button"
        label={group.title}
        leftSection={<Icon size={18} />}
        rightSection={<IconChevronRight size={14} />}
        opened={opened}
        onChange={() => toggle(group.title!)}
        aria-expanded={opened}
        childrenOffset={28}
      >
        {group.pages.map((page) => (
          <NavLink
            key={page.path}
            component={Link}
            to={toUrl(page.path)}
            label={page.title}
            active={active === page.path}
          />
        ))}
      </NavLink>
    )
  })
}

/** Icon-only sidebar: groups open a dropdown menu with their pages. */
function CollapsedMenu() {
  const active = useActivePath()

  return routeGroups.map((group) => {
    const Icon = group.icon
    const isActive = group.pages.some((p) => p.path === active)
    if (!group.title) {
      const page = group.pages[0]
      return (
        <Tooltip key={page.path} label={page.title} position="right">
          <ActionIcon
            component={Link}
            to={toUrl(page.path)}
            size="xl"
            variant={isActive ? 'light' : 'subtle'}
            aria-label={page.title}
          >
            <Icon size={20} />
          </ActionIcon>
        </Tooltip>
      )
    }
    return (
      <Menu key={group.title} position="right-start" offset={12}>
        <Menu.Target>
          <ActionIcon size="xl" variant={isActive ? 'light' : 'subtle'} aria-label={group.title}>
            <Icon size={20} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Label>{group.title}</Menu.Label>
          {group.pages.map((page) => (
            <Menu.Item key={page.path} component={Link} to={toUrl(page.path)}>
              {page.title}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    )
  })
}

type SidebarProps = { collapsed: boolean }

export function Sidebar({ collapsed }: SidebarProps) {
  return (
    <ScrollArea type="auto" style={{ flex: 1 }}>
      {collapsed ? (
        <Stack align="center" gap="xs" py="md">
          <CollapsedMenu />
        </Stack>
      ) : (
        <Stack gap={0} p="xs">
          <ExpandedMenu />
        </Stack>
      )}
    </ScrollArea>
  )
}
