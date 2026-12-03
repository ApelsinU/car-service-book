import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import gsap from 'gsap'
import { useAuthStore } from '../auth/authStore'
import { assetUrl } from '../lib/assetUrl'
import { getPreset, presetHeroPhoto } from '../lib/carPresets'
import { useGarageStore } from '../store/useGarageStore'
import { useMyGarage } from '../store/useMyGarage'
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
  const { cars } = useMyGarage()
  const activeCarId = useGarageStore((state) => state.activeCarId)
  const ensureUserGarage = useGarageStore((state) => state.ensureUserGarage)

  const activeCar = cars.find((car) => car.id === activeCarId) ?? cars[0] ?? null
  const activePreset = activeCar ? getPreset(activeCar) : null
  const activeCarPhoto = activeCar
    ? activeCar.photos?.main ||
      (activePreset ? presetHeroPhoto(activePreset, true) : null) ||
      (activePreset ? presetHeroPhoto(activePreset) : null)
    : null

  useEffect(() => {
    if (currentUser) ensureUserGarage(currentUser.id)
  }, [currentUser, ensureUserGarage])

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
          <div className={`brand${activeCar ? ' brand--car' : ''}`}>
            {activeCar ? (
              <>
                {activeCarPhoto && (
                  <img
                    className="brand-mark brand-mark--car"
                    src={activeCarPhoto}
                    alt=""
                    aria-hidden="true"
                    width={150}
                    height={48}
                  />
                )}
                <span className="brand-text">
                  <strong>
                    {activeCar.make} {activeCar.model}
                  </strong>
                  <small>
                    {[activeCar.year, activeCar.plate && `ГОС ${activeCar.plate}`]
                      .filter(Boolean)
                      .join(' · ') || 'ВЫБРАННОЕ АВТО'}
                  </small>
                </span>
              </>
            ) : (
              <>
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
              </>
            )}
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
