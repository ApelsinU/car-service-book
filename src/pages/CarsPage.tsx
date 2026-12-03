import { Link } from 'react-router-dom'
import CarBadge from '../components/CarBadge'
import CarDossier from '../components/CarDossier'
import Page from '../components/Page'
import { getPreset } from '../lib/carPresets'
import { formatDate, formatMileage, formatMoney, formatNumber } from '../lib/format'
import { entriesForCar, entrySplit, sortByDateDesc, sumEntries } from '../store/selectors'
import { useGarageStore } from '../store/useGarageStore'
import { useMyGarage } from '../store/useMyGarage'
import type { Car } from '../types'
import './CarsPage.scss'

function entryLabel(count: number): string {
  const mod10 = count % 10
  const mod100 = count % 100

  if (mod10 === 1 && mod100 !== 11) return 'ЗАПИСЬ'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'ЗАПИСИ'
  return 'ЗАПИСЕЙ'
}

export default function CarsPage() {
  const { cars, entries, reminders, garage, personalGarage } = useMyGarage()
  const activeCarId = useGarageStore((state) => state.activeCarId)
  const setActiveCar = useGarageStore((state) => state.setActiveCar)
  const updateCar = useGarageStore((state) => state.updateCar)
  const removeCar = useGarageStore((state) => state.removeCar)
  const removeCarFromFamilyGarage = useGarageStore(
    (state) => state.removeCarFromFamilyGarage,
  )

  const activeCar = cars.find((car) => car.id === activeCarId) ?? cars[0] ?? null
  const activeEntries = activeCar ? entriesForCar(entries, activeCar.id) : []
  const activeReminders = activeCar ? reminders.filter((item) => item.carId === activeCar.id) : []
  const isFamilyGarage = garage?.kind === 'family'
  const isSharedCar = Boolean(
    activeCar && garage && activeCar.garageId !== garage.id,
  )
  const canRemoveSharedCar =
    isSharedCar &&
    Boolean(
      activeCar &&
        garage &&
        (garage.ownerId === personalGarage?.ownerId ||
          activeCar.garageId === personalGarage?.id),
    )
  const canDeleteActiveCar = Boolean(
    activeCar &&
      !isSharedCar &&
      (!isFamilyGarage || garage?.ownerId === personalGarage?.ownerId),
  )

  const totalMileage = cars.reduce((sum, car) => sum + car.mileage, 0)
  const grandTotal = sumEntries(entries)

  const title = isFamilyGarage ? garage?.name ?? 'Семейный гараж' : 'Личный кабинет'
  const subtitle = isFamilyGarage
    ? `Семейный гараж · доступ по email: ${formatNumber(
        garage?.memberEmails.length ?? 0,
      )} · авто синхронизированы с личными гаражами участников`
    : 'Технические досье ваших автомобилей — фото, параметры и журнал работ'

  const setCarField = (car: Car, key: 'year' | 'mileage', value: string) => {
    updateCar(car.id, { [key]: Number(value) || 0 })
  }

  const activeMeta = activeCar
    ? [activeCar.year, activeCar.plate, activeCar.vin && `ВИН ${activeCar.vin}`]
        .filter(Boolean)
        .join(' · ')
    : ''

  return (
    <Page
      title={title}
      subtitle={subtitle}
      actions={
        <>
          <Link className="btn" to="/family">
            {isFamilyGarage ? 'НАСТРОЙКИ ГАРАЖА' : 'СЕМЕЙНЫЙ ГАРАЖ'}
          </Link>
          <Link className={`btn${cars.length === 0 ? ' btn-primary' : ''}`} to="/cars/new">
            + НОВОЕ АВТО
          </Link>
          <Link className="btn btn-primary" to="/new">
            + НОВАЯ ЗАПИСЬ
          </Link>
        </>
      }
    >
      {cars.length > 0 && (
        <div className="stats">
          <div className="stat">
            <span className="stat-label">01 / Автомобилей</span>
            <span className="stat-value">{formatNumber(cars.length)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">02 / Суммарный пробег</span>
            <span className="stat-value">{formatMileage(totalMileage)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">03 / Запчасти</span>
            <span className="stat-value">{formatMoney(grandTotal.parts)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">04 / Работы</span>
            <span className="stat-value">{formatMoney(grandTotal.work)}</span>
          </div>
          <div className="stat stat-total">
            <span className="stat-label">05 / Всего расходов</span>
            <span className="stat-value">{formatMoney(grandTotal.total)}</span>
          </div>
        </div>
      )}

      <section className="garage-index">
        <div className="garage-index-head">
          <h2 className="panel-title">АВТОПАРК</h2>
          <span>
            {garage?.kind === 'family' ? 'СЕМЕЙНЫЙ ГАРАЖ' : 'ВАШ ГАРАЖ'} ·{' '}
            {formatNumber(cars.length)} АВТО
          </span>
        </div>
        <div className="garage-tabs">
          {cars.map((car, index) => {
            const preset = getPreset(car)
            const carEntries = sortByDateDesc(entriesForCar(entries, car.id))
            const entryCount = carEntries.length
            const visibleEntries = carEntries.slice(0, 1)

            return (
              <button
                className={`garage-tab${car.id === activeCar?.id ? ' is-active' : ''}`}
                key={car.id}
                type="button"
                onClick={() => setActiveCar(car.id)}
              >
                <span className="garage-tab-head">
                  <span className="garage-tab-index">{String(index + 1).padStart(2, '0')}</span>
                  <span className="garage-tab-code">
                    {preset.code} · {entryCount} {entryLabel(entryCount)}
                  </span>
                </span>
                <span className="garage-tab-name">
                  {car.make} {car.model}
                </span>

                <span className="garage-tab-entries">
                  <span className="garage-tab-entries-title">ЖУРНАЛ / ПОСЛЕДНИЕ РАБОТЫ</span>
                  {visibleEntries.length > 0 ? (
                    visibleEntries.map((entry) => (
                      <span className="garage-entry" key={entry.id}>
                        <span className="garage-entry-date">{formatDate(entry.date)}</span>
                        <span className="garage-entry-title">{entry.title}</span>
                        <span className="garage-entry-money">
                          {formatMoney(entrySplit(entry).total)}
                        </span>
                      </span>
                    ))
                  ) : (
                    <span className="garage-entry-empty">ЗАПИСЕЙ НЕТ</span>
                  )}
                  {entryCount > visibleEntries.length && (
                    <span className="garage-entry-more">
                      + ЕЩЁ {entryCount - visibleEntries.length} {entryLabel(entryCount - visibleEntries.length).toLowerCase()}
                    </span>
                  )}
                </span>
              </button>
            )
          })}
          {cars.length === 0 && (
            <div className="garage-empty">
              <p className="empty">
                {isFamilyGarage
                  ? 'В семейном гараже пока нет автомобилей'
                  : 'Ваш гараж пока пуст'}
              </p>
              {!isFamilyGarage && (
                <p className="garage-empty-hint">
                  Создайте первый автомобиль — и здесь появится его досье,
                  журнал работ, расходы и напоминания.
                </p>
              )}
              {isFamilyGarage ? (
                <Link className="btn btn-primary" to="/family">
                  Добавить авто из личного гаража
                </Link>
              ) : (
                <Link className="btn btn-primary" to="/cars/new">
                  Создать новое авто
                </Link>
              )}
            </div>
          )}
        </div>
      </section>

      {activeCar && (
        <>
          <CarDossier car={activeCar} entries={activeEntries} reminders={activeReminders} />

          <section className="panel car-settings">
            <div className="panel-head">
              <h2 className="panel-title">ПАРАМЕТРЫ АВТОМОБИЛЯ</h2>
              {isSharedCar
                ? canRemoveSharedCar && (
                    <button
                      className="btn btn-sm btn-danger"
                      type="button"
                      onClick={() => {
                        if (
                          garage &&
                          window.confirm(
                            `Убрать ${activeCar.make} ${activeCar.model} из семейного гаража? Авто и журнал останутся у владельца.`,
                          )
                        ) {
                          removeCarFromFamilyGarage(garage.id, activeCar.id)
                        }
                      }}
                    >
                      УБРАТЬ ИЗ ГАРАЖА
                    </button>
                  )
                : canDeleteActiveCar && (
                    <button
                      className="btn btn-sm btn-danger"
                      type="button"
                      onClick={() => {
                        const shared = activeCar.sharedGarageIds?.length
                          ? ' Авто также исчезнет из семейных гаражей.'
                          : ''
                        if (
                          window.confirm(
                            `Удалить ${activeCar.make} ${activeCar.model} и все записи журнала?${shared}`,
                          )
                        ) {
                          removeCar(activeCar.id)
                        }
                      }}
                    >
                      УДАЛИТЬ АВТО
                    </button>
                  )}
            </div>

            {isSharedCar && (
              <p className="field-hint car-shared-hint">
                Это авто из личного гаража участника. Правки карточки, журнала и
                фото сразу видны во всех гаражах, где оно добавлено.
              </p>
            )}

            <CarBadge make={activeCar.make} model={activeCar.model} meta={activeMeta} />

            <div className="form-grid">
              <label className="field">
                <span className="field-label">Год выпуска</span>
                <input
                  className="field-input"
                  type="number"
                  min={1900}
                  max={2100}
                  value={activeCar.year}
                  onChange={(event) => setCarField(activeCar, 'year', event.target.value)}
                />
              </label>

              <label className="field">
                <span className="field-label">Госномер</span>
                <input
                  className="field-input"
                  value={activeCar.plate}
                  onChange={(event) => updateCar(activeCar.id, { plate: event.target.value })}
                  placeholder="А123ВС 77"
                />
              </label>

              <label className="field">
                <span className="field-label">ВИН</span>
                <input
                  className="field-input"
                  value={activeCar.vin}
                  onChange={(event) => updateCar(activeCar.id, { vin: event.target.value.toUpperCase() })}
                  placeholder="X7…"
                />
              </label>

              <label className="field">
                <span className="field-label">Пробег, км</span>
                <input
                  className="field-input"
                  type="number"
                  min={0}
                  step={1}
                  value={activeCar.mileage}
                  onChange={(event) => setCarField(activeCar, 'mileage', event.target.value)}
                />
              </label>
            </div>
          </section>
        </>
      )}
    </Page>
  )
}
