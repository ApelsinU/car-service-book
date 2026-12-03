import { createBrowserRouter, Navigate, RouterProvider, useLocation } from 'react-router-dom'
import { useAuthStore } from '../auth/authStore'
import Layout from './Layout'
import AccountPage from '../pages/AccountPage'
import CarsPage from '../pages/CarsPage'
import FamilyGaragePage from '../pages/FamilyGaragePage'
import JournalPage from '../pages/JournalPage'
import LoginPage from '../pages/LoginPage'
import NewCarPage from '../pages/NewCarPage'
import NewEntryPage from '../pages/NewEntryPage'
import StatsPage from '../pages/StatsPage'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const currentUserId = useAuthStore((state) => state.currentUserId)
  const location = useLocation()

  if (!currentUserId) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <>{children}</>
}

function RedirectIfAuthed() {
  const currentUserId = useAuthStore((state) => state.currentUserId)

  if (currentUserId) return <Navigate to="/" replace />

  return <LoginPage />
}

const router = createBrowserRouter(
  [
    { path: '/login', element: <RedirectIfAuthed /> },
    {
      element: (
        <RequireAuth>
          <Layout />
        </RequireAuth>
      ),
      children: [
        { path: '/', element: <CarsPage /> },
        { path: '/account', element: <AccountPage /> },
        { path: '/cars/new', element: <NewCarPage /> },
        { path: '/family', element: <FamilyGaragePage /> },
        { path: '/journal', element: <JournalPage /> },
        { path: '/stats', element: <StatsPage /> },
        { path: '/new', element: <NewEntryPage /> },
      ],
    },
    { path: '*', element: <Navigate to="/" replace /> },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/+$/, '') },
)

export default function App() {
  return <RouterProvider router={router} />
}
