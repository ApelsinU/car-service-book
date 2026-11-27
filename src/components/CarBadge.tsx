import { getBrandLogo, getCarBanner } from '../lib/carCatalog'
import { getPresetBanner } from '../lib/carPresets'
import './CarBadge.scss'

interface Props {
  make: string
  model: string
  meta?: string
}

/** Бейдж автомобиля: иконка марки на фоне баннера. */
export default function CarBadge({ make, model, meta }: Props) {
  const presetBanner = getPresetBanner(make, model)
  const banner = getCarBanner(make, model)
  const logo = getBrandLogo(make)
  const isPhotoBanner = Boolean(presetBanner)

  return (
    <div
      className={
        banner
          ? `car-badge car-badge--banner${isPhotoBanner ? ' car-badge--photo' : ''}`
          : 'car-badge'
      }
      style={
        banner && !isPhotoBanner
          ? {
              backgroundImage: `linear-gradient(rgba(8, 10, 16, 0.62), rgba(8, 10, 16, 0.62)), url("${banner}")`,
            }
          : undefined
      }
    >
      {logo ? (
        <img className="car-badge-logo" src={logo} alt="" aria-hidden="true" />
      ) : (
        <span className="car-badge-logo car-badge-logo--fallback" aria-hidden="true">
          {make.trim().charAt(0).toUpperCase() || '?'}
        </span>
      )}
      <div className="car-badge-text">
        <p className="car-badge-name">
          {make} {model}
        </p>
        {meta && <p className="car-badge-meta">{meta}</p>}
      </div>
      {isPhotoBanner && <img className="car-badge-car" src={banner ?? ''} alt="" aria-hidden="true" />}
    </div>
  )
}
