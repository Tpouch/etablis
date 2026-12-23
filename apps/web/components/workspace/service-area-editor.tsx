'use client'

import {
  SERVICE_AREA_BANDS,
  serviceAreaBandSchema,
  type ServiceAreaBand,
} from '@etabli/shared/enums'
import { MAX_SERVICE_AREA_COMMUNES, type ServiceArea, serviceAreaSchema } from '@etabli/shared/site'
import { Plus, X } from 'lucide-react'
import { useRef, useState } from 'react'

import { BAND_LABELS } from '../site/service-area'
import { Button } from '../ui/button'
import { Select } from '../ui/select'
import { TextField } from '../ui/text-field'

type Commune = ServiceArea['communes'][number]

export type ServiceAreaEditorProps = {
  communes: Commune[]
  onChange: (communes: Commune[]) => void
}

const communeSchema = serviceAreaSchema.shape.communes.element

const sameName = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0

/** The communes the business works in, by distance. A commune is checked as it is added. */
export function ServiceAreaEditor({ communes, onChange }: Readonly<ServiceAreaEditorProps>) {
  const [name, setName] = useState('')
  const [band, setBand] = useState<ServiceAreaBand>('lt15')
  const [error, setError] = useState<string>()
  const [announcement, setAnnouncement] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)

  function refusal(commune: Commune): string | undefined {
    if (communes.length >= MAX_SERVICE_AREA_COMMUNES) {
      return `Vous avez atteint le maximum de ${String(MAX_SERVICE_AREA_COMMUNES)} communes.`
    }
    if (communes.some((other) => sameName(other.name, commune.name))) {
      return `${commune.name} est déjà dans la liste.`
    }
    return communeSchema.safeParse(commune).error?.issues[0]?.message
  }

  function add() {
    const commune = { name: name.trim(), band }
    const reason = refusal(commune)
    setError(reason)
    nameRef.current?.focus()
    if (reason !== undefined) return
    onChange([...communes, commune])
    setName('')
    setAnnouncement(`${commune.name} ajoutée`)
  }

  function remove(commune: Commune) {
    onChange(communes.filter((other) => other !== commune))
    setAnnouncement(`${commune.name} retirée`)
    // The removed button takes the focus with it.
    nameRef.current?.focus()
  }

  return (
    <div className="flex flex-col gap-6">
      {SERVICE_AREA_BANDS.map((group) => {
        const inBand = communes.filter((commune) => commune.band === group)
        return (
          <div key={group} className="flex flex-col gap-3">
            <h3 className="text-label-m">{BAND_LABELS[group]}</h3>
            {inBand.length === 0 ? (
              <p className="text-body-s text-text-secondary">Aucune commune.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {inBand.map((commune) => (
                  <li
                    key={commune.name}
                    className="flex min-w-0 items-center border border-border-subtle pl-3 text-body-s"
                  >
                    <span className="min-w-0 break-words">{commune.name}</span>
                    <button
                      type="button"
                      aria-label={`Retirer ${commune.name}`}
                      onClick={() => {
                        remove(commune)
                      }}
                      className="flex size-11 shrink-0 items-center justify-center hover:bg-surface"
                    >
                      <X size={14} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
      <output className="sr-only">{announcement}</output>
      <div className="grid items-start gap-4 bg-surface p-4 sm:grid-cols-2">
        <TextField
          ref={nameRef}
          label="Commune à ajouter"
          name="commune"
          value={name}
          error={error}
          onChange={(event) => {
            setName(event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            // Enter adds the commune: it must not publish the whole site.
            event.preventDefault()
            add()
          }}
        />
        <Select
          label="Distance"
          name="distance"
          value={band}
          onChange={(event) => {
            setBand(serviceAreaBandSchema.parse(event.target.value))
          }}
        >
          {SERVICE_AREA_BANDS.map((option) => (
            <option key={option} value={option}>
              {BAND_LABELS[option]}
            </option>
          ))}
        </Select>
        <Button variant="secondary" size="md" icon={Plus} onClick={add} className="w-fit">
          Ajouter la commune
        </Button>
      </div>
    </div>
  )
}
