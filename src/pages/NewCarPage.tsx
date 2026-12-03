import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CarBadge from '../components/CarBadge'
import Page from '../components/Page'
import { CUSTOM_OPTION, MAKES, modelsOf } from '../lib/carCatalog'
import { useGarageStore } from '../store/useGarageStore'
import { useMyGarage } from '../store/useMyGarage'
import './NewCarPage.scss'

const CURRENT_YEAR = new Date().getFullYear()

export default function NewCarPage() {
  const addCar = useGarageStore((state) => state.addCar)
  const setActiveCar = useGarageStore((state) => state.setActiveCar)
  const { garage } = useMyGarage()
  const navigate = useNavigate()

  const [makeChoice, setMakeChoice] = useState('')
  const [customMake, setCustomMake] = useState('')
  const [modelChoice, setModelChoice] = useState('')
  const [customModel, setCustomModel] = useState('')
  const [year, setYear] = useState(String(CURRENT_YEAR))
  const [plate, setPlate] = useState('')
  const [vin, setVin] = useState('')
  const [mileage, setMileage] = useState('')
  const [error, setError] = useState<string | null>(null)

  const isCustomMake = makeChoice === CUSTOM_OPTION
  const make = isCustomMake ? customMake : makeChoice
  const modelOptions =
    makeChoice && !isCustomMake ? modelsOf(makeChoice) : []
  const isCustomModel =
    isCustomMake || modelChoice === CUSTOM_OPTION || (Boolean(makeChoice) && modelOptions.length === 0)
  const model = isCustomModel ? customModel : modelChoice
  const canPreview = Boolean(make.trim() || model.trim())

  const resetModel = () => {
    setModelChoice('')
    setCustomModel('')
    if (error) setError(null)
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextMake = make.trim()
    const nextModel = model.trim()
    const nextYear = Number(year)
    const nextMileage = Number(mileage)

    if (!nextMake) {
      setError('Укажите марку автомобиля')
      return
    }
    if (!nextModel) {
      setError('Укажите модель автомобиля')
      return
    }
    if (!Number.isInteger(nextYear) || nextYear < 1900 || nextYear > 2100) {
      setError('Укажите год выпуска от 1900 до 2100')
      return
    }
    if (mileage && (!Number.isFinite(nextMileage) || nextMileage < 0)) {
      setError('Пробег не может быть отрицательным')
      return
    }

    const id = addCar({
      make: nextMake,
      model: nextModel,
      year: nextYear,
      plate: plate.trim().toUpperCase(),
      vin: vin.trim().toUpperCase(),
      mileage: Number.isFinite(nextMileage) && nextMileage > 0 ? Math.floor(nextMileage) : 0,
      photos: {},
    })

    setActiveCar(id)
    navigate('/')
  }

  const previewMeta = [year, plate.trim()].filter(Boolean).join(' · ')

  return (
    <Page
      title="Новый автомобиль"
      subtitle={
        garage
          ? `Авто будет добавлено в гараж «${garage.name}» — фото и журнал можно заполнить позже`
          : 'Добавьте авто в свой гараж — фото и журнал можно заполнить позже'
      }
    >
      <form className="car-form" onSubmit={handleSubmit} noValidate>
        <section className="panel">
          <h2 className="panel-title">Марка и модель</h2>

          <div className="form-grid">
            <label className="field">
              <span className="field-label">Марка *</span>
              <select
                className="field-select"
                value={makeChoice}
                onChange={(event) => {
                  setMakeChoice(event.target.value)
                  resetModel()
                }}
              >
                <option value="">— выберите марку —</option>
                {MAKES.map((item) => (
                  <option key={item.slug} value={item.name}>
                    {item.name}
                  </option>
                ))}
                <option value={CUSTOM_OPTION}>Другая марка…</option>
              </select>
            </label>

            {isCustomMake && (
              <label className="field">
                <span className="field-label">Своя марка *</span>
                <input
                  className="field-input"
                  value={customMake}
                  onChange={(event) => {
                    setCustomMake(event.target.value)
                    if (error) setError(null)
                  }}
                  placeholder="Например, Lada"
                />
              </label>
            )}

            {makeChoice && !isCustomMake ? (
              <label className="field">
                <span className="field-label">Модель *</span>
                <select
                  className="field-select"
                  value={modelChoice}
                  onChange={(event) => {
                    setModelChoice(event.target.value)
                    if (error) setError(null)
                  }}
                >
                  <option value="">— выберите модель —</option>
                  {modelOptions.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                  <option value={CUSTOM_OPTION}>Другая модель…</option>
                </select>
              </label>
            ) : (
              <label className="field">
                <span className="field-label">Модель *</span>
                <input
                  className="field-input"
                  value={customModel}
                  onChange={(event) => {
                    setCustomModel(event.target.value)
                    if (error) setError(null)
                  }}
                  placeholder={makeChoice ? 'Например, Vesta' : 'Сначала выберите марку'}
                  disabled={!makeChoice}
                />
              </label>
            )}

            {!isCustomMake && modelChoice === CUSTOM_OPTION && (
              <label className="field">
                <span className="field-label">Своя модель *</span>
                <input
                  className="field-input"
                  value={customModel}
                  onChange={(event) => {
                    setCustomModel(event.target.value)
                    if (error) setError(null)
                  }}
                  placeholder="Введите модель"
                />
              </label>
            )}
          </div>

          <p className="field-hint car-form-hint">
            Если нужной модели нет в каталоге, выберите «Другая модель» или «Другая
            марка» — для фото будет использован стандартный набор изображений.
          </p>
        </section>

        <section className="panel">
          <h2 className="panel-title">Данные автомобиля</h2>

          <div className="form-grid">
            <label className="field">
              <span className="field-label">Год выпуска *</span>
              <input
                className="field-input"
                type="number"
                min={1900}
                max={2100}
                value={year}
                onChange={(event) => {
                  setYear(event.target.value)
                  if (error) setError(null)
                }}
              />
            </label>

            <label className="field">
              <span className="field-label">Госномер</span>
              <input
                className="field-input"
                value={plate}
                onChange={(event) => setPlate(event.target.value.toUpperCase())}
                placeholder="А123ВС 77"
              />
            </label>

            <label className="field">
              <span className="field-label">ВИН</span>
              <input
                className="field-input"
                value={vin}
                onChange={(event) => setVin(event.target.value.toUpperCase())}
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
                value={mileage}
                onChange={(event) => {
                  setMileage(event.target.value)
                  if (error) setError(null)
                }}
                placeholder="0"
              />
            </label>
          </div>
        </section>

        {canPreview && (
          <section className="panel car-form-preview">
            <h2 className="panel-title">Предпросмотр</h2>
            <CarBadge
              make={make.trim() || 'Марка'}
              model={model.trim() || 'Модель'}
              meta={previewMeta}
            />
          </section>
        )}

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <div className="submit-row">
          <button className="btn btn-primary" type="submit">
            Добавить в гараж
          </button>
          <Link className="btn" to="/">
            Отмена
          </Link>
        </div>
      </form>
    </Page>
  )
}
