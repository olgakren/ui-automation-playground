import {
  IconChartBar,
  IconForms,
  IconLayoutDashboard,
  IconLock,
  IconPuzzle,
  IconStack2,
  IconTable,
  type Icon,
} from '@tabler/icons-react'
import type { ReactNode } from 'react'

import DashboardPage from './pages/dashboard/dashboard'
import DatepickerPage from './pages/forms/datepicker'
import FormLayoutsPage from './pages/forms/form-layouts'
import DialogPage from './pages/overlays/dialog'
import PopoverPage from './pages/overlays/popover'
import ToastrPage from './pages/overlays/toastr'
import TooltipPage from './pages/overlays/tooltip'
import WindowPage from './pages/overlays/window'
import CalendarPage from './pages/extra/calendar'
import DragDropPage from './pages/extra/drag-drop'
import FileDownloadPage from './pages/extra/file-download'
import ChartsPage from './pages/charts/charts'
import SmartTablePage from './pages/tables/smart-table'
import TreeGridPage from './pages/tables/tree-grid'
import LoginPage from './pages/auth/login'
import RegisterPage from './pages/auth/register'
import RequestPasswordPage from './pages/auth/request-password'
import ResetPasswordPage from './pages/auth/reset-password'

export type PageRoute = {
  /** Path relative to the site root, without a leading slash. '' is the home page. */
  path: string
  /** Shown in the menu and used as the page's h1. */
  title: string
  element: ReactNode
}

export type RouteGroup = {
  /** null = top-level menu item without a group (only one page allowed). */
  title: string | null
  icon: Icon
  pages: PageRoute[]
}

/**
 * The single source of truth for pages. The router and the sidebar are both built from it,
 * so a page added here appears in the menu automatically.
 */
export const routeGroups: RouteGroup[] = [
  {
    title: null,
    icon: IconLayoutDashboard,
    pages: [{ path: '', title: 'Dashboard', element: <DashboardPage /> }],
  },
  {
    title: 'Forms',
    icon: IconForms,
    pages: [
      { path: 'forms/layouts', title: 'Form Layouts', element: <FormLayoutsPage /> },
      { path: 'forms/datepicker', title: 'Datepicker', element: <DatepickerPage /> },
    ],
  },
  {
    title: 'Overlays',
    icon: IconStack2,
    pages: [
      { path: 'overlays/dialog', title: 'Dialog', element: <DialogPage /> },
      { path: 'overlays/window', title: 'Window', element: <WindowPage /> },
      { path: 'overlays/popover', title: 'Popover', element: <PopoverPage /> },
      { path: 'overlays/toastr', title: 'Toastr', element: <ToastrPage /> },
      { path: 'overlays/tooltip', title: 'Tooltip', element: <TooltipPage /> },
    ],
  },
  {
    title: 'Extra',
    icon: IconPuzzle,
    pages: [
      { path: 'extra/calendar', title: 'Calendar', element: <CalendarPage /> },
      { path: 'extra/drag-drop', title: 'Drag & Drop', element: <DragDropPage /> },
      { path: 'extra/file-download', title: 'File Download', element: <FileDownloadPage /> },
    ],
  },
  {
    title: 'Charts',
    icon: IconChartBar,
    pages: [{ path: 'charts', title: 'Charts', element: <ChartsPage /> }],
  },
  {
    title: 'Tables',
    icon: IconTable,
    pages: [
      { path: 'tables/smart-table', title: 'Smart Table', element: <SmartTablePage /> },
      { path: 'tables/tree-grid', title: 'Tree Grid', element: <TreeGridPage /> },
    ],
  },
  {
    title: 'Auth',
    icon: IconLock,
    pages: [
      { path: 'auth/login', title: 'Login', element: <LoginPage /> },
      { path: 'auth/register', title: 'Register', element: <RegisterPage /> },
      {
        path: 'auth/request-password',
        title: 'Request Password',
        element: <RequestPasswordPage />,
      },
      { path: 'auth/reset-password', title: 'Reset Password', element: <ResetPasswordPage /> },
    ],
  },
]

export const allPages: PageRoute[] = routeGroups.flatMap((group) => group.pages)
