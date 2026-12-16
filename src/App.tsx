import { BrowserRouter, Route, Routes } from 'react-router'

import { AppLayout } from './layout/AppLayout'
import NotFoundPage from './pages/NotFoundPage'
import { allPages } from './routes'

export function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route element={<AppLayout />}>
          {allPages.map((page) =>
            page.path === '' ? (
              <Route key="index" index element={page.element} />
            ) : (
              <Route key={page.path} path={page.path} element={page.element} />
            ),
          )}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
