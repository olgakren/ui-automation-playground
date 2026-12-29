import { AppShell } from '@mantine/core'
import { useDisclosure, useMediaQuery } from '@mantine/hooks'
import { Outlet, useLocation, useNavigationType } from 'react-router'
import { useLayoutEffect, useRef } from 'react'

import { Header } from './Header'
import { Sidebar } from './Sidebar'
import './layout.css'

const SIDEBAR_WIDTH = 260
const SIDEBAR_COLLAPSED_WIDTH = 72
// The query AppShell itself uses to hide the closed navbar (its "sm" breakpoint minus 0.1px). With a
// plain 48em, a window exactly 768px wide would show the menu but count as mobile.
const MOBILE_QUERY = '(max-width: 47.99375em)'

export function AppLayout() {
  // Read during the first render, so the closed mobile menu is never reachable, not even at first.
  const isMobile = useMediaQuery(MOBILE_QUERY, undefined, { getInitialValueInEffect: false })
  // Desktop: the sidebar is open (wide) or collapsed (icons only).
  const [desktopOpened, { toggle: toggleDesktop }] = useDisclosure(true)
  // Mobile: the sidebar is a drawer, hidden by default.
  const [mobileOpened, { toggle: toggleMobile, close: closeMobile }] = useDisclosure(false)
  const { key } = useLocation()
  const navigationType = useNavigationType()
  const navbarRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLElement>(null)
  // Starts as the current key, so the first load, a reload and StrictMode's second run of the effect
  // don't count as navigations.
  const handledKey = useRef(key)

  // Runs on `key`, not the pathname: choosing the page that is already open is a navigation too.
  // A layout effect, so the new page is never painted at the old page's scroll position.
  useLayoutEffect(() => {
    if (handledKey.current === key) return
    handledKey.current = key
    closeMobile()

    // POP is Back or Forward: the browser restores the scroll position itself. Today it does so after
    // this effect, so the check is a safeguard, in case the effect ever runs after the restore.
    if (navigationType !== 'POP') window.scrollTo(0, 0)

    // Focus is lost when the focused element went away with the old page, or is in the mobile menu
    // that is closing. Focus on anything else, such as a desktop menu link, stays where it is.
    const focused = document.activeElement
    const isFocusLost =
      !focused || focused === document.body || (isMobile && navbarRef.current?.contains(focused))
    const heading = mainRef.current?.querySelector('h1')
    if (!isFocusLost || !heading) return
    heading.tabIndex = -1
    // preventScroll is the same safeguard: focus must not scroll away from a restored position.
    heading.focus({ preventScroll: true })
  }, [key, navigationType, isMobile, closeMobile])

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
      {/* The closed mobile menu is only moved off the screen: inert keeps Tab out of its links. */}
      <AppShell.Navbar ref={navbarRef} aria-label="Main menu" inert={isMobile && !mobileOpened}>
        <Sidebar collapsed={collapsed} />
      </AppShell.Navbar>
      <AppShell.Main ref={mainRef}>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  )
}
