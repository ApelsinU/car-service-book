import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AUTH_ERRORS,
  DEMO_USER_ID,
  MIN_LOGIN_LENGTH,
  useAuthStore,
} from '../auth/authStore'
import Page from '../components/Page'
import { formatDate } from '../lib/format'
import { useGarageStore } from '../store/useGarageStore'
import './AccountPage.scss'

export default function AccountPage() {
  const user = useAuthStore((state) =>
    state.users.find((item) => item.id === state.currentUserId),
  )
  const updateLogin = useAuthStore((state) => state.updateLogin)
  const deleteAccount = useAuthStore((state) => state.deleteAccount)
  const clearError = useAuthStore((state) => state.clearError)
  const deleteUserData = useGarageStore((state) => state.deleteUserData)
  const navigate = useNavigate()

  const [login, setLogin] = useState(user?.login ?? '')
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState('')

  if (!user) return null

  const isDemo = user.id === DEMO_USER_ID
  const nextLogin = login.trim().toLowerCase()
  const canSaveLogin = !isDemo && nextLogin.length >= MIN_LOGIN_LENGTH

  const handleLoginSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!nextLogin) {
      setFormError('Укажите новый логин')
      return
    }
    if (nextLogin.length < MIN_LOGIN_LENGTH) {
      setFormError(`Логин должен быть не короче ${MIN_LOGIN_LENGTH} символов`)
      return
    }

    const error = updateLogin(user.id, nextLogin)
    if (error) {
      setFormError(AUTH_ERRORS[error])
      setSaved('')
      return
    }

    setLogin(nextLogin)
    setFormError('')
    setSaved(`Логин изменён на «${nextLogin}»`)
  }

  const handleDelete = () => {
    if (isDemo) return

    const confirmed = window.confirm(
      `Удалить аккаунт «${user.login}»? Личный гараж, созданные вами семейные гаражи, автомобили, записи и напоминания будут удалены без возможности восстановления.`,
    )
    if (!confirmed) return

    deleteUserData(user.id)
    if (!deleteAccount(user.id)) {
      setFormError(AUTH_ERRORS['protected-account'])
      return
    }

    navigate('/login', { replace: true })
  }

  return (
    <Page
      title="Личный кабинет"
      subtitle="Управление логином и данными аккаунта"
      actions={
        <Link className="btn" to="/">
          На главную
        </Link>
      }
    >
      <div className="account-layout">
        <section className="panel account-profile">
          <div className="panel-head">
            <h2 className="panel-title">Профиль</h2>
            <span className="tag">{isDemo ? 'ДЕМО-АККАУНТ' : 'АККАУНТ'}</span>
          </div>

          <dl className="account-facts">
            <div className="account-fact">
              <dt>Логин</dt>
              <dd>{user.login}</dd>
            </div>
            <div className="account-fact">
              <dt>Email</dt>
              <dd>{user.email || 'не указан'}</dd>
            </div>
            <div className="account-fact">
              <dt>Создан</dt>
              <dd>{formatDate(user.createdAt)}</dd>
            </div>
            <div className="account-fact">
              <dt>Доступ</dt>
              <dd>{isDemo ? 'защищённый демо-режим' : 'личный аккаунт'}</dd>
            </div>
          </dl>

          {!user.email && (
            <p className="field-hint account-profile-hint">
              Email нужен для доступа к семейным гаражам. Указать его можно на{' '}
              <Link to="/family">странице семейного гаража</Link>.
            </p>
          )}
        </section>

        <section className="panel account-login">
          <div className="panel-head">
            <h2 className="panel-title">Изменить логин</h2>
            <span className="tag">ВХОД В АККАУНТ</span>
          </div>

          <form className="account-form" onSubmit={handleLoginSubmit} noValidate>
            <label className="field">
              <span className="field-label">Новый логин</span>
              <input
                className="field-input"
                type="text"
                name="login"
                autoComplete="username"
                value={login}
                disabled={isDemo}
                onChange={(event) => {
                  setLogin(event.target.value)
                  setFormError('')
                  setSaved('')
                  clearError()
                }}
              />
              <span className="field-hint">
                От {MIN_LOGIN_LENGTH} символов. Логин вводится без учёта регистра.
              </span>
            </label>

            {isDemo && (
              <p className="alert" role="note">
                Демо-аккаунт защищён: его логин изменить нельзя.
              </p>
            )}

            {formError && (
              <p className="alert" role="alert">
                {formError}
              </p>
            )}

            {saved && (
              <p className="alert alert-ok" role="status">
                {saved}
              </p>
            )}

            <div className="submit-row">
              <button
                className="btn btn-primary"
                type="submit"
                disabled={!canSaveLogin || nextLogin === user.login}
              >
                Сохранить логин
              </button>
              <Link className="btn" to="/">
                Отмена
              </Link>
            </div>
          </form>
        </section>
      </div>

      <section className="panel account-danger">
        <div className="panel-head">
          <h2 className="panel-title">Удаление аккаунта</h2>
          <span className="tag">НЕОБРАТИМО</span>
        </div>

        <div className="account-danger-body">
          <p className="field-hint">
            Будут удалены ваш личный гараж и созданные вами семейные гаражи,
            автомобили, журнал работ и напоминания. Из чужих семейных гаражей ваш
            email будет убран.
          </p>
          <button
            className="btn btn-danger"
            type="button"
            onClick={handleDelete}
            disabled={isDemo}
          >
            Удалить аккаунт
          </button>
        </div>

        {isDemo && (
          <p className="alert" role="note">
            Демо-аккаунт нельзя удалить — он нужен для знакомства с приложением.
          </p>
        )}
      </section>
    </Page>
  )
}
