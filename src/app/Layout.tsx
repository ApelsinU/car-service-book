import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import gsap from 'gsap'
import { useAuthStore } from '../auth/authStore'
import { assetUrl } from '../lib/assetUrl'
import { useGarageStore } from '../store/useGarageStore'
import './Layout.scss'

const LINKS = [
  { to: '/', label: 'Мои авто', end: true },
  { to: '/journal', label: 'Журнал', end: false },
  { to: '/stats', label: 'Статистика', end: false },
  { to: '/new', label: 'Новая запись', end: false },
]

export default function Layout() {
  const root = useRef<HTMLDivElement>(null)
  const location = useLocation()

  const currentUser = useAuthStore((state) =>
    state.users.find((user) => user.id === state.currentUserId),
  )
  const logout = useAuthStore((state) => state.logout)
  const ensurePresets = useGarageStore((state) => state.ensurePresets)
  const hasHydrated = useGarageStore((state) => state.hasHydrated)

  useEffect(() => {
    if (hasHydrated) ensurePresets()
  }, [hasHydrated, ensurePresets])

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.nav-link', { y: -10, opacity: 0, duration: 0.35, stagger: 0.05, ease: 'power2.out' })
    }, root)

    return () => ctx.revert()
  }, [])

  return (
    <div className="shell" ref={root}>
      <header className="shell-header">
        <div className="shell-header-inner">
          <div className="brand">
            <img
              className="brand-mark"
              src={assetUrl('/brand-logo.png')}
              alt="КСБ — книга обслуживания"
              width={96}
              height={31}
            />
            <span className="brand-text">
              <strong>КНИГА ОБСЛУЖИВАНИЯ</strong>
              <small>ТЕХНИЧЕСКОЕ ДОСЬЕ / ГАРАЖ</small>
            </span>
          </div>

          <nav className="nav">
            {LINKS.map((link, index) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => (isActive ? 'nav-link is-active' : 'nav-link')}
              >
                <span className="nav-index">0{index + 1}</span>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="shell-user">
            <span className="user">ПОЛЬЗОВАТЕЛЬ / {currentUser?.login ?? '—'}</span>
            <button className="btn btn-sm" type="button" onClick={logout}>
              Выйти
            </button>
          </div>
        </div>
      </header>

      <main className="shell-main" key={location.pathname}>
        <Outlet />
      </main>
    </div>
  )
}
