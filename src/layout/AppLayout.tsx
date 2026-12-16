import { AppShell } from '@mantine/core'
import { useDisclosure, useMediaQuery } from '@mantine/hooks'
import { Outlet, useLocation } from 'react-router'
import { useEffect } from 'react'

import { Header } from './Header'
import { Sidebar } from './Sidebar'

const SIDEBAR_WIDTH = 260
const SIDEBAR_COLLAPSED_WIDTH = 72

export function AppLayout() {
  const isMobile = useMediaQuery('(max-width: 48em)') ?? false
  // Desktop: the sidebar is open (wide) or collapsed (icons only).
  const [desktopOpened, { toggle: toggleDesktop }] = useDisclosure(true)
  // Mobile: the sidebar is a drawer, hidden by default.
  const [mobileOpened, { toggle: toggleMobile, close: closeMobile }] = useDisclosure(false)
  const { pathname } = useLocation()

  useEffect(() => closeMobile(), [pathname, closeMobile])

  const collapsed = !isMobile && !desktopOpened

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{
        width: collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH,
        breakpoint: 'sm',
        collapsed: { mobile: !mobileOpened },
      }}
      padding="lg"
    >
      <AppShell.Header>
        <Header
          sidebarOpened={isMobile ? mobileOpened : desktopOpened}
          onToggleSidebar={isMobile ? toggleMobile : toggleDesktop}
        />
      </AppShell.Header>
      <AppShell.Navbar aria-label="Main menu">
        <Sidebar collapsed={collapsed} />
      </AppShell.Navbar>
      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  )
}
