import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import gsap from 'gsap'
import { AUTH_ERRORS, useAuthStore } from '../auth/authStore'
import './LoginPage.scss'

type Mode = 'login' | 'register'

type LoginLocationState = { from?: { pathname: string } }

export default function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [login, setLogin] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const error = useAuthStore((state) => state.error)
  const pending = useAuthStore((state) => state.pending)
  const signIn = useAuthStore((state) => state.login)
  const signUp = useAuthStore((state) => state.register)
  const clearError = useAuthStore((state) => state.clearError)

  const root = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLFormElement>(null)
  const navigate = useNavigate()
  const location = useLocation()

  const redirectTo = (location.state as LoginLocationState | null)?.from?.pathname ?? '/'

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.auth-card > *', {
        y: 20,
        opacity: 0,
        duration: 0.45,
        stagger: 0.06,
        ease: 'power2.out',
      })
    }, root)

    return () => ctx.revert()
  }, [])

  useEffect(() => {
    if (!error) return
    gsap.fromTo(card.current, { x: -8 }, { x: 0, duration: 0.4, ease: 'elastic.out(1, 0.4)' })
  }, [error])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const success =
      mode === 'login' ? await signIn(login, password) : await signUp(login, email, password)

    if (success) {
      // Новый аккаунт всегда попадает на главную, а не на страницу, с которой
      // пользователя ранее перенаправили на форму входа.
      navigate(mode === 'register' ? '/' : redirectTo, { replace: true })
    }
  }

  const switchMode = (next: Mode) => {
    setMode(next)
    setPassword('')
    clearError()
  }

  return (
    <div className="auth-page" ref={root}>
      <div className="auth-frame" aria-hidden="true">
        <span>КСБ / КОНТРОЛЬ ДОСТУПА</span>
        <span>ДОК. № 001</span>
      </div>

      <form className="auth-card" ref={card} onSubmit={handleSubmit} noValidate>
        <header className="auth-card-head">
          <span className="auth-index">
            ДОСТУП / {mode === 'login' ? 'ВХОД' : 'РЕГИСТРАЦИЯ'}
          </span>
          <h1 className="auth-title">
            {mode === 'login' ? 'Вход' : 'Регистрация'}
          </h1>
          <p className="auth-subtitle">КНИГА ОБСЛУЖИВАНИЯ · ТЕХНИЧЕСКОЕ ДОСЬЕ</p>
        </header>

        <label className="field">
          <span className="field-label">Логин</span>
          <input
            className="field-input"
            type="text"
            name="login"
            autoComplete="username"
            autoFocus
            value={login}
            onChange={(event) => {
              setLogin(event.target.value)
              if (error) clearError()
            }}
          />
        </label>

        {mode === 'register' && (
          <label className="field">
            <span className="field-label">Email</span>
            <input
              className="field-input"
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (error) clearError()
              }}
              placeholder="name@example.com"
            />
            <span className="field-hint">
              По этому email вас смогут пригласить в семейный гараж.
            </span>
          </label>
        )}

        <label className="field">
          <span className="field-label">Пароль</span>
          <input
            className="field-input"
            type="password"
            name="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value)
              if (error) clearError()
            }}
          />
        </label>

        {error && (
          <p className="alert" role="alert">
            {AUTH_ERRORS[error]}
          </p>
        )}

        <button className="btn btn-primary auth-submit" type="submit" disabled={pending}>
          {pending ? 'ПРОВЕРКА...' : mode === 'login' ? 'ВОЙТИ' : 'СОЗДАТЬ АККАУНТ'}
        </button>

        <p className="switch">
          {mode === 'login' ? 'Нет аккаунта? ' : 'Уже есть аккаунт? '}
          <button
            className="link"
            type="button"
            onClick={() => switchMode(mode === 'login' ? 'register' : 'login')}
          >
            {mode === 'login' ? 'Зарегистрироваться' : 'Войти'}
          </button>
        </p>

        <footer className="auth-foot">
          <span>ДОСТУП ПОЛЬЗОВАТЕЛЯ</span>
          <span>РЕД. 01 / 2026</span>
        </footer>
      </form>
    </div>
  )
}
