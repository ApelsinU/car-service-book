import { Link } from 'react-router-dom'
import { useState, type CSSProperties } from 'react'
import {
  defaultPhotos,
  getPreset,
  presetDimension,
  presetHeroPhoto,
  presetPhotos,
} from '../lib/carPresets'
import { elcatsUrl } from '../lib/elcats'
import { formatDate, formatMoney, formatNumber } from '../lib/format'
import { useImageBackgroundColor } from '../lib/imageBackground'
import { entrySplit, sortByDateDesc, sumEntries } from '../store/selectors'
import type { Car, Reminder, WorkEntry } from '../types'
import PhotoSlot from './PhotoSlot'
import './CarDossier.scss'

interface Props {
  car: Car
  entries: WorkEntry[]
  reminders: Reminder[]
}

export default function CarDossier({ car, entries, reminders }: Props) {
  const preset = getPreset(car)
  const presetViews = presetPhotos(preset)
  // Недостающие ракурсы (например, у нового авто) закрываем резервными видами.
  const photos = { ...defaultPhotos(), ...presetViews, ...car.photos }
  const coloredHero = presetHeroPhoto(preset, true)
  const schematicHero = presetHeroPhoto(preset) ?? photos.main
  const [heroColored, setHeroColored] = useState(false)
  const heroBackground = useImageBackgroundColor(
    heroColored && coloredHero ? coloredHero : schematicHero,
  )
  const heroStyle = heroBackground
    ? ({ '--hero-bg': heroBackground } as CSSProperties)
    : undefined
  const sorted = sortByDateDesc(entries)
  const last = sorted[0]
  const totals = sumEntries(entries)
  const openReminders = reminders.filter((reminder) => !reminder.done)
  const dimension = (ref: Parameters<typeof presetDimension>[1]) => presetDimension(preset, ref)

  const style = { '--car-accent': preset.accent } as CSSProperties

  return (
    <article className="dossier" style={style}>
      <header className="dossier-head">
        <div className="dossier-identity">
          <p className="dossier-eyebrow">
            <span>№ {preset.code}</span>
            <span>ТЕХНИЧЕСКОЕ ДОСЬЕ / КНИГА ОБСЛУЖИВАНИЯ</span>
          </p>
          <h2 className="dossier-title">
            {car.make} {car.model}
          </h2>
          <p className="dossier-subtitle">
            {preset.years} <span>·</span> {preset.body}
          </p>
        </div>
      </header>

      <div className="dossier-top">
        <section className="dossier-cell dossier-ortho dossier-side-cell">
          <h3 className="dossier-cell-title">ВИД СБОКУ</h3>
          <div className="dossier-photo dossier-photo--ortho">
            <PhotoSlot carId={car.id} slot="profile" label="ВИД СБОКУ" photo={photos.profile} />
          </div>
          <div className="dossier-dimension">
            <span>{dimension('wheelbase')}</span>
          </div>
        </section>

        <section className="dossier-cell dossier-ortho">
          <h3 className="dossier-cell-title">ВИД СПЕРЕДИ</h3>
          <div className="dossier-photo dossier-photo--ortho">
            <PhotoSlot carId={car.id} slot="front" label="ВИД СПЕРЕДИ" photo={photos.front} />
          </div>
          <div className="dossier-dimension">
            <span>{dimension('width')}</span>
          </div>
        </section>

        <section className="dossier-cell dossier-ortho">
          <h3 className="dossier-cell-title">ВИД СЗАДИ</h3>
          <div className="dossier-photo dossier-photo--ortho">
            <PhotoSlot carId={car.id} slot="rear" label="ВИД СЗАДИ" photo={photos.rear} />
          </div>
          <div className="dossier-dimension">
            <span>{dimension('rearTrack')}</span>
          </div>
        </section>

        <section className="dossier-cell dossier-ortho">
          <h3 className="dossier-cell-title">ВИД СВЕРХУ</h3>
          <div className="dossier-photo dossier-photo--ortho">
            <PhotoSlot carId={car.id} slot="top" label="ВИД СВЕРХУ" photo={photos.top} />
          </div>
          <div className="dossier-dimension">
            <span>{dimension('length')}</span>
          </div>
        </section>
      </div>

      <div className="dossier-feature">
        <section className="dossier-hero">
          <div className="dossier-section-head">
            <h3 className="dossier-cell-title">ГЛАВНОЕ ФОТО</h3>
            {coloredHero && (
              <div
                className="hero-mode-switch"
                role="group"
                aria-label="Режим главного фото"
              >
                <button
                  type="button"
                  className={`hero-mode-btn${heroColored ? '' : ' is-active'}`}
                  aria-pressed={!heroColored}
                  onClick={() => setHeroColored(false)}
                >
                  СХЕМАТИЧЕСКИЙ
                </button>
                <button
                  type="button"
                  className={`hero-mode-btn${heroColored ? ' is-active' : ''}`}
                  aria-pressed={heroColored}
                  onClick={() => setHeroColored(true)}
                >
                  ЦВЕТНОЙ
                </button>
              </div>
            )}
          </div>
          <p className="dossier-section-note dossier-hero-note">
            БОКОВОЙ ПРОФИЛЬ · ДОПУСКАЕТСЯ 3/4
          </p>
          <div className="dossier-photo dossier-photo--hero" style={heroStyle}>
            <PhotoSlot
              carId={car.id}
              slot="main"
              label="ГЛАВНОЕ ФОТО"
              photo={schematicHero}
              overlayPhoto={coloredHero}
              showOverlay={heroColored}
            />
            <div className="dossier-ruler">
              <span>ОБЩАЯ ДЛИНА · {dimension('length')}</span>
            </div>
          </div>
        </section>

        <section className="dossier-cell dossier-specs">
          <h3 className="dossier-cell-title">ХАРАКТЕРИСТИКИ</h3>
          <dl className="spec-list">
            <div>
              <dt>МОДЕЛЬ</dt>
              <dd>
                {car.make} {car.model} {preset.code}
              </dd>
            </div>
            <div>
              <dt>КОД</dt>
              <dd>{preset.code}</dd>
            </div>
            <div>
              <dt>ГОД</dt>
              <dd>{preset.years}</dd>
            </div>
            <div>
              <dt>ДВИГАТЕЛЬ</dt>
              <dd>{preset.engine}</dd>
            </div>
            <div>
              <dt>МОЩНОСТЬ</dt>
              <dd>{preset.power}</dd>
            </div>
            <div>
              <dt>КРУТЯЩИЙ МОМЕНТ</dt>
              <dd>{preset.torque}</dd>
            </div>
            <div>
              <dt>ПРИВОД</dt>
              <dd>{preset.drive}</dd>
            </div>
            <div>
              <dt>КОРОБКА ПЕРЕДАЧ</dt>
              <dd>{preset.gearbox}</dd>
            </div>
            <div>
              <dt>ВЕС</dt>
              <dd>{preset.weight}</dd>
            </div>
            <div>
              <dt>КАТАЛОГ</dt>
              <dd>
                <a
                  className="link"
                  href={elcatsUrl(car.make)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  ELCATS ↗
                </a>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <div className="dossier-bottom">
        <section className="dossier-cell">
          <h3 className="dossier-cell-title">РАЗМЕРЫ</h3>
          <dl className="spec-list spec-list--dense">
            {preset.dimensions.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="dossier-cell">
          <h3 className="dossier-cell-title">ПРИМЕЧАНИЯ</h3>
          <ul className="dossier-notes">
            {preset.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
            {openReminders.slice(0, 2).map((reminder) => (
              <li key={reminder.id}>НАПОМИНАНИЕ: {reminder.title}</li>
            ))}
          </ul>
        </section>

        <section className="dossier-cell dossier-service">
          <h3 className="dossier-cell-title">ЖУРНАЛ ОБСЛУЖИВАНИЯ</h3>
          <dl className="spec-list spec-list--dense">
            <div>
              <dt>ЗАПИСИ</dt>
              <dd>{formatNumber(entries.length)}</dd>
            </div>
            <div>
              <dt>ПОСЛЕДНЯЯ РАБОТА</dt>
              <dd>{last ? formatDate(last.date) : '—'}</dd>
            </div>
            <div>
              <dt>ПОТРАЧЕНО</dt>
              <dd>{formatMoney(totals.total)}</dd>
            </div>
            <div>
              <dt>НАПОМИНАНИЯ</dt>
              <dd>{formatNumber(openReminders.length)}</dd>
            </div>
          </dl>
          <div className="dossier-log">
            {sorted.slice(0, 4).map((entry) => (
              <div className="dossier-log-row" key={entry.id}>
                <time dateTime={entry.date}>{formatDate(entry.date)}</time>
                <span>{entry.title}</span>
                <strong>{formatMoney(entrySplit(entry).total)}</strong>
              </div>
            ))}
            {sorted.length === 0 && <p className="dossier-last">Записей в журнале пока нет</p>}
            {sorted.length > 4 && (
              <span className="dossier-log-more">+ ЕЩЁ {sorted.length - 4} В ЖУРНАЛЕ</span>
            )}
          </div>

          <Link className="btn btn-sm" to={`/journal?car=${car.id}`}>
            ОТКРЫТЬ ЖУРНАЛ →
          </Link>
        </section>
      </div>
    </article>
  )
}
