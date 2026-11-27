import { useId, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { imageToDataUrl } from '../lib/imageUpload'
import { useGarageStore } from '../store/useGarageStore'
import type { PhotoSlot as PhotoSlotKey } from '../types'
import './PhotoSlot.scss'

interface Props {
  carId: string
  slot: PhotoSlotKey
  label: string
  photo?: string
  /** Второй слой поверх основного фото (например, цветная версия). */
  overlayPhoto?: string
  /** Плавно проявлять второй слой через opacity. */
  showOverlay?: boolean
}

function EmptyMark() {
  return (
    <svg className="photo-empty-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M20 2v36M2 20h36" />
      <circle cx="20" cy="20" r="9" />
    </svg>
  )
}

export default function PhotoSlot({
  carId,
  slot,
  label,
  photo,
  overlayPhoto,
  showOverlay = false,
}: Props) {
  const setCarPhoto = useGarageStore((state) => state.setCarPhoto)

  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = `slot-${slot}-${useId().replace(/[^a-zA-Z0-9]/g, '')}`
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [dragging, setDragging] = useState(false)

  const handleFile = async (file?: File) => {
    if (!file) return

    setError(null)
    setLoading(true)

    try {
      const dataUrl = await imageToDataUrl(file)
      setCarPhoto(carId, slot, dataUrl)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось загрузить фото')
    } finally {
      setLoading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0])
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    void handleFile(event.dataTransfer.files?.[0])
  }

  return (
    <div
      className={`photo-slot${photo ? ' has-photo' : ''}${dragging ? ' is-dragging' : ''}`}
      data-slot={slot}
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <label className="photo-slot-target" htmlFor={inputId}>
        {photo ? (
          overlayPhoto ? (
            <span className="photo-layers">
              <img className="photo-image" src={photo} alt={label} />
              <img
                className={`photo-image photo-image--overlay${showOverlay ? ' is-visible' : ''}`}
                src={overlayPhoto}
                alt=""
                aria-hidden="true"
              />
            </span>
          ) : (
            <img className="photo-image" src={photo} alt={label} />
          )
        ) : (
          <span className="photo-empty">
            <EmptyMark />
            <span className="photo-empty-title">{label}</span>
            <span className="photo-empty-action">+ ЗАГРУЗИТЬ ФОТО</span>
          </span>
        )}
      </label>

      <input
        ref={inputRef}
        id={inputId}
        className="photo-input"
        type="file"
        accept="image/*"
        onChange={handleChange}
      />

      <span className="photo-badge">{label}</span>

      {loading && <span className="photo-status">ОБРАБОТКА…</span>}
      {error && (
        <span className="photo-error" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
