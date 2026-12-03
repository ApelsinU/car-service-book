import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { isValidEmail, useAuthStore } from '../auth/authStore'
import Page from '../components/Page'
import { defaultPhotos, getPreset, presetHeroPhoto } from '../lib/carPresets'
import { formatMileage, formatNumber } from '../lib/format'
import { entriesForCar } from '../store/selectors'
import { carsInGarage, useGarageStore } from '../store/useGarageStore'
import { useMyGarage } from '../store/useMyGarage'
import type { Car, Garage } from '../types'
import './FamilyGaragePage.scss'

function parseEmails(value: string): string[] {
  return [
    ...new Set(
      value
        .split(/[\s,;]+/)
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  ]
}

function carPhoto(car: Car): string {
  const preset = getPreset(car)
  return (
    car.photos?.main ||
    presetHeroPhoto(preset, true) ||
    presetHeroPhoto(preset) ||
    defaultPhotos().main ||
    ''
  )
}

function entryLabel(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100

  if (mod10 === 1 && mod100 !== 11) return 'запись'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'записи'
  return 'записей'
}

interface CreateFormProps {
  ownerId: string
}

function CreateFamilyGarage({ ownerId }: CreateFormProps) {
  const createFamilyGarage = useGarageStore((state) => state.createFamilyGarage)
  const [name, setName] = useState('Семейный гараж')
  const [emails, setEmails] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const memberEmails = parseEmails(emails)
    const invalid = memberEmails.find((email) => !isValidEmail(email))
    if (invalid) {
      setError(`Проверьте email: ${invalid}`)
      return
    }

    createFamilyGarage({ ownerId, name, memberEmails })
  }

  return (
    <section className="panel family-create">
      <div className="family-create-copy">
        <span className="family-eyebrow">СЕМЕЙНЫЙ ДОСТУП</span>
        <h2 className="panel-title">Создайте семейный гараж</h2>
        <p className="field-hint">
          Семейный гараж — общее пространство для автомобилей семьи. Авто не
          копируются: карточка, журнал и фотографии остаются одними для всех
          участников. Добавить машины можно сразу после создания.
        </p>
        <ul className="family-benefits">
          <li>Участники видят и редактируют общие автомобили.</li>
          <li>История работ и расходы всегда синхронизированы.</li>
          <li>Доступ выдаётся по email аккаунта.</li>
        </ul>
      </div>

      <form className="family-create-form" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <label className="field">
            <span className="field-label">Название гаража</span>
            <input
              className="field-input"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (error) setError('')
              }}
              placeholder="Семейный гараж"
            />
          </label>

          <label className="field">
            <span className="field-label">Email участников</span>
            <textarea
              className="field-textarea"
              value={emails}
              onChange={(event) => {
                setEmails(event.target.value)
                if (error) setError('')
              }}
              placeholder="wife@example.com, son@example.com"
            />
          </label>
        </div>

        <p className="field-hint">
          Можно указать несколько адресов через запятую или с новой строки.
          Позже список участников можно изменить.
        </p>

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <div className="submit-row">
          <button className="btn btn-primary" type="submit">
            Создать семейный гараж
          </button>
        </div>
      </form>
    </section>
  )
}

interface SettingsProps {
  garage: Garage
  isOwner: boolean
  currentEmail?: string
}

function FamilyGarageSettings({ garage, isOwner, currentEmail }: SettingsProps) {
  const updateFamilyGarage = useGarageStore((state) => state.updateFamilyGarage)
  const leaveFamilyGarage = useGarageStore((state) => state.leaveFamilyGarage)
  const removeGarage = useGarageStore((state) => state.removeGarage)

  const [name, setName] = useState(garage.name)
  const [emailDraft, setEmailDraft] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const saveName = () => {
    const next = name.trim()
    if (!next) {
      setError('Название гаража не может быть пустым')
      return
    }

    updateFamilyGarage(garage.id, { name: next })
    setError('')
    setSaved(true)
  }

  const addMember = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const email = emailDraft.trim().toLowerCase()

    if (!isValidEmail(email)) {
      setError('Укажите корректный email участника')
      return
    }
    if (garage.memberEmails.includes(email)) {
      setError('Этот email уже добавлен')
      return
    }

    updateFamilyGarage(garage.id, {
      memberEmails: [...garage.memberEmails, email],
    })
    setEmailDraft('')
    setError('')
    setSaved(true)
  }

  const removeMember = (email: string) => {
    updateFamilyGarage(garage.id, {
      memberEmails: garage.memberEmails.filter((item) => item !== email),
    })
    setSaved(true)
  }

  const handleLeave = () => {
    if (!currentEmail) return
    if (
      !window.confirm(
        `Выйти из семейного гаража «${garage.name}»? Авто останутся у владельца.`,
      )
    ) {
      return
    }

    leaveFamilyGarage(garage.id, currentEmail)
  }

  const handleDelete = () => {
    if (
      !window.confirm(
        `Удалить семейный гараж «${garage.name}»? Авто, созданные внутри него, будут удалены, а общие авто вернутся владельцам.`,
      )
    ) {
      return
    }

    removeGarage(garage.id)
  }

  return (
    <section className="panel family-settings">
      <div className="panel-head">
        <h2 className="panel-title">Настройки доступа</h2>
        <span className="tag">{isOwner ? 'ВЛАДЕЛЕЦ' : 'УЧАСТНИК'}</span>
      </div>

      {isOwner ? (
        <>
          <div className="family-setting-row">
            <label className="field">
              <span className="field-label">Название гаража</span>
              <input
                className="field-input"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  if (error) setError('')
                  if (saved) setSaved(false)
                }}
              />
            </label>
            <button className="btn btn-sm" type="button" onClick={saveName}>
              Сохранить название
            </button>
          </div>

          <div className="family-members">
            <span className="field-label">Кто может присоединиться</span>
            <p className="field-hint">
              Пользователи с этими email увидят гараж после входа в аккаунт.
            </p>

            {garage.memberEmails.length > 0 ? (
              <ul className="member-list">
                {garage.memberEmails.map((email) => (
                  <li className="member-row" key={email}>
                    <span>{email}</span>
                    <button
                      className="btn btn-sm btn-danger"
                      type="button"
                      onClick={() => removeMember(email)}
                    >
                      Убрать
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty member-empty">Пока никого не пригласили</p>
            )}

            <form className="member-add" onSubmit={addMember}>
              <input
                className="field-input"
                type="email"
                value={emailDraft}
                onChange={(event) => {
                  setEmailDraft(event.target.value)
                  if (error) setError('')
                }}
                placeholder="email@example.com"
                aria-label="Email нового участника"
              />
              <button className="btn btn-sm" type="submit">
                Добавить участника
              </button>
            </form>
          </div>
        </>
      ) : (
        <>
          <p className="field-hint">
            Названием и списком участников управляет владелец гаража. Вы можете
            добавлять авто и редактировать общие карточки.
          </p>
          <div className="family-owned-members">
            <span className="field-label">Участники</span>
            <p>
              {garage.memberEmails.length > 0
                ? garage.memberEmails.join(', ')
                : 'Кроме владельца, пока никого нет'}
            </p>
          </div>
          <div className="submit-row">
            <button className="btn btn-danger" type="button" onClick={handleLeave}>
              Выйти из семейного гаража
            </button>
          </div>
        </>
      )}

      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="alert alert-ok" role="status">
          Изменения сохранены
        </p>
      )}

      {isOwner && (
        <div className="family-danger">
          <div>
            <span className="field-label">Удалить гараж</span>
            <p className="field-hint">
              Общие авто вернутся в личные гаражи владельцев. Действие
              необратимо.
            </p>
          </div>
          <button className="btn btn-sm btn-danger" type="button" onClick={handleDelete}>
            Удалить гараж
          </button>
        </div>
      )}
    </section>
  )
}

interface CarsProps {
  garage: Garage
  personalGarage: Garage | null
  isOwner: boolean
}

function FamilyGarageCars({ garage, personalGarage, isOwner }: CarsProps) {
  const navigate = useNavigate()
  const allCars = useGarageStore((state) => state.cars)
  const allEntries = useGarageStore((state) => state.entries)
  const activeGarageId = useGarageStore((state) => state.activeGarageId)
  const activeCarId = useGarageStore((state) => state.activeCarId)
  const setActiveGarage = useGarageStore((state) => state.setActiveGarage)
  const setActiveCar = useGarageStore((state) => state.setActiveCar)
  const addCarToFamilyGarage = useGarageStore((state) => state.addCarToFamilyGarage)
  const removeCarFromFamilyGarage = useGarageStore(
    (state) => state.removeCarFromFamilyGarage,
  )

  const [selectedId, setSelectedId] = useState('')
  const [status, setStatus] = useState('')

  const familyCars = useMemo(
    () => carsInGarage(allCars, garage.id),
    [allCars, garage.id],
  )
  const personalCars = useMemo(
    () =>
      personalGarage
        ? allCars.filter((car) => car.garageId === personalGarage.id)
        : [],
    [allCars, personalGarage],
  )
  const availableCars = useMemo(
    () => personalCars.filter((car) => !car.sharedGarageIds?.includes(garage.id)),
    [personalCars, garage.id],
  )

  const openCar = (car: Car) => {
    setActiveGarage(garage.id)
    setActiveCar(car.id)
    navigate('/')
  }

  const handleAdd = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedId) {
      setStatus('Выберите автомобиль из личного гаража')
      return
    }

    addCarToFamilyGarage(garage.id, selectedId)
    setSelectedId('')
    setStatus('Автомобиль добавлен в семейный гараж')
  }

  const canRemoveFromGarage = (car: Car) =>
    car.garageId !== garage.id &&
    (isOwner || (personalGarage !== null && car.garageId === personalGarage.id))

  const handleRemove = (car: Car) => {
    if (
      !window.confirm(
        `Убрать ${car.make} ${car.model} из семейного гаража? Само авто и его журнал останутся у владельца.`,
      )
    ) {
      return
    }

    removeCarFromFamilyGarage(garage.id, car.id)
    setStatus('Автомобиль убран из семейного гаража')
  }

  return (
    <>
      <section className="panel family-add-car">
        <div className="panel-head">
          <h2 className="panel-title">Добавить авто из личного гаража</h2>
          <span className="tag">{formatNumber(availableCars.length)} ДОСТУПНО</span>
        </div>

        {availableCars.length > 0 ? (
          <form className="family-add-form" onSubmit={handleAdd}>
            <label className="field">
              <span className="field-label">Автомобиль</span>
              <select
                className="field-select"
                value={selectedId}
                onChange={(event) => {
                  setSelectedId(event.target.value)
                  if (status) setStatus('')
                }}
              >
                <option value="">— выберите авто —</option>
                {availableCars.map((car) => (
                  <option key={car.id} value={car.id}>
                    {car.make} {car.model} ({car.year})
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-primary" type="submit" disabled={!selectedId}>
              Добавить в семейный гараж
            </button>
          </form>
        ) : (
          <p className="field-hint">
            {personalCars.length === 0
              ? 'Сначала добавьте автомобиль в личный гараж — после этого его можно будет добавить сюда.'
              : 'Все автомобили из личного гаража уже добавлены в семейный.'}
          </p>
        )}

        <p className="field-hint">
          Авто добавляется по ссылке: правки карточки, журнала и фото сразу видны
          всем участникам. Копий нет.
        </p>

        {status && (
          <p className="alert alert-ok" role="status">
            {status}
          </p>
        )}
      </section>

      <section className="panel family-cars">
        <div className="panel-head">
          <h2 className="panel-title">Автомобили семейного гаража</h2>
          <span className="tag">{formatNumber(familyCars.length)} АВТО</span>
        </div>

        {familyCars.length === 0 ? (
          <p className="empty">
            В семейном гараже пока нет автомобилей — добавьте авто из личного
            гаража выше
          </p>
        ) : (
          <div className="family-car-grid">
            {familyCars.map((car) => {
              const preset = getPreset(car)
              const entryCount = entriesForCar(allEntries, car.id).length
              const isActive =
                activeGarageId === garage.id && activeCarId === car.id

              return (
                <article
                  className={`family-car-card${isActive ? ' is-active' : ''}`}
                  key={car.id}
                >
                  <div className="family-car-photo">
                    <img src={carPhoto(car)} alt="" aria-hidden="true" />
                    {car.garageId !== garage.id && (
                      <span className="tag family-car-origin">ИЗ ЛИЧНОГО</span>
                    )}
                    {isActive && (
                      <span className="tag family-car-active">АКТИВНОЕ</span>
                    )}
                  </div>

                  <div className="family-car-body">
                    <p className="family-car-name">
                      {car.make} {car.model}
                    </p>
                    <p className="family-car-meta">
                      {[preset.code, car.year, car.plate, formatMileage(car.mileage)]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <p className="family-car-stat">
                      {formatNumber(entryCount)} {entryLabel(entryCount)} в журнале
                    </p>
                  </div>

                  <div className="family-car-actions">
                    <button
                      className="btn btn-sm btn-primary"
                      type="button"
                      onClick={() => openCar(car)}
                    >
                      Выбрать и открыть
                    </button>
                    {canRemoveFromGarage(car) && (
                      <button
                        className="btn btn-sm btn-danger"
                        type="button"
                        onClick={() => handleRemove(car)}
                      >
                        Убрать
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}

function EmailPanel({ userId }: { userId: string }) {
  const saveEmail = useAuthStore((state) => state.setEmail)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!isValidEmail(email.trim().toLowerCase())) {
      setError('Укажите корректный email, например name@example.com')
      return
    }

    if (!saveEmail(userId, email)) {
      setError('Не удалось сохранить email — возможно, он уже занят')
      return
    }

    setEmail('')
    setError('')
  }

  return (
    <section className="panel family-email">
      <div className="panel-head">
        <h2 className="panel-title">Укажите email аккаунта</h2>
        <span className="tag">НУЖЕН ДЛЯ СЕМЕЙНОГО ДОСТУПА</span>
      </div>
      <p className="field-hint">
        По email владелец другого гаража сможет пригласить вас, а вы — добавить
        участников в свой гараж.
      </p>
      <form className="family-add-form" onSubmit={handleSubmit}>
        <label className="field">
          <span className="field-label">Email</span>
          <input
            className="field-input"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              if (error) setError('')
            }}
            placeholder="name@example.com"
          />
        </label>
        <button className="btn btn-primary" type="submit">
          Сохранить email
        </button>
      </form>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

export default function FamilyGaragePage() {
  const user = useAuthStore((state) =>
    state.users.find((item) => item.id === state.currentUserId),
  )
  const { familyGarages, personalGarage } = useMyGarage()

  const familyGarage = useMemo(
    () =>
      familyGarages.find((garage) => garage.ownerId === user?.id) ??
      familyGarages[0] ??
      null,
    [familyGarages, user?.id],
  )

  if (!user) return null

  if (!familyGarage) {
    return (
      <Page
        title="Семейный гараж"
        subtitle="Общий гараж для автомобилей семьи — с общим журналом и расходами"
      >
        {!user.email && <EmailPanel userId={user.id} />}
        <CreateFamilyGarage ownerId={user.id} />
      </Page>
    )
  }

  const isOwner = familyGarage.ownerId === user.id

  return (
    <Page
      title="Семейный гараж"
      subtitle={`${familyGarage.name} · ${
        isOwner ? 'вы владелец' : 'вы участник'
      } · доступ по email: ${formatNumber(familyGarage.memberEmails.length)}`}
      actions={
        <Link className="btn" to="/">
          На главную
        </Link>
      }
    >
      {!user.email && <EmailPanel userId={user.id} />}

      <div className="family-layout">
        <FamilyGarageSettings
          key={familyGarage.id}
          garage={familyGarage}
          isOwner={isOwner}
          currentEmail={user.email}
        />
        <FamilyGarageCars
          garage={familyGarage}
          personalGarage={personalGarage}
          isOwner={isOwner}
        />
      </div>
    </Page>
  )
}
