'use client'

import { MAX_SERVICE_BULLETS, MAX_SERVICES } from '@etabli/shared/site'
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'

import type { ServiceDraft } from '../../lib/site-draft'
import { Button } from '../ui/button'
import { TextField } from '../ui/text-field'
import { Textarea } from '../ui/textarea'
import { Toggle } from './toggle'
import type { ErrorAt } from './use-form-errors'

export type ServicesEditorProps = {
  services: ServiceDraft[]
  onChange: (services: ServiceDraft[]) => void
  /** Paths start with `services.<index>`. */
  errorAt: ErrorAt
}

const ICON_BUTTON =
  'flex size-11 shrink-0 items-center justify-center transition-colors hover:bg-surface aria-disabled:opacity-40'

/** The services of the showcase site, in display order (Figma 26:1284). */
export function ServicesEditor({ services, onChange, errorAt }: Readonly<ServicesEditorProps>) {
  const [opened, setOpened] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const addRef = useRef<HTMLButtonElement>(null)

  function update(key: string, change: Partial<ServiceDraft>) {
    onChange(services.map((service) => (service.key === key ? { ...service, ...change } : service)))
  }

  function move(index: number, step: -1 | 1) {
    const moved = services[index]
    const target = index + step
    if (moved === undefined || target < 0 || target >= services.length) return
    onChange(services.toSpliced(index, 1).toSpliced(target, 0, moved))
    setAnnouncement(`${moved.title}, position ${String(target + 1)} sur ${String(services.length)}`)
  }

  function remove(service: ServiceDraft) {
    onChange(services.filter((other) => other !== service))
    setAnnouncement(`${service.title || 'Nouvelle prestation'} retirée`)
    // The removed button takes the focus with it: keep keyboard users in place.
    addRef.current?.focus()
  }

  function add() {
    const key = crypto.randomUUID()
    onChange([...services, { key, title: '', description: '', bullets: [], visible: true }])
    setOpened(key)
  }

  return (
    <div className="flex flex-col items-start gap-5">
      <ul className="flex w-full flex-col gap-3">
        {services.map((service, index) => (
          <ServiceItem
            key={service.key}
            service={service}
            path={`services.${String(index)}`}
            isFirst={index === 0}
            isLast={index === services.length - 1}
            isOpen={opened === service.key}
            errorAt={errorAt}
            onToggle={() => {
              setOpened(opened === service.key ? null : service.key)
            }}
            onChange={(change) => {
              update(service.key, change)
            }}
            onMove={(step) => {
              move(index, step)
            }}
            onRemove={() => {
              remove(service)
            }}
          />
        ))}
      </ul>
      <output className="sr-only">{announcement}</output>
      <Button
        ref={addRef}
        variant="secondary"
        icon={Plus}
        aria-disabled={services.length >= MAX_SERVICES}
        onClick={() => {
          if (services.length < MAX_SERVICES) add()
        }}
      >
        Ajouter une prestation
      </Button>
      {services.length >= MAX_SERVICES && (
        <p className="text-body-s text-text-secondary">
          Vous avez atteint le maximum de {MAX_SERVICES} prestations.
        </p>
      )}
    </div>
  )
}

type ServiceItemProps = {
  service: ServiceDraft
  path: string
  isFirst: boolean
  isLast: boolean
  isOpen: boolean
  errorAt: ErrorAt
  onToggle: () => void
  onChange: (change: Partial<ServiceDraft>) => void
  onMove: (step: -1 | 1) => void
  onRemove: () => void
}

function ServiceItem({
  service,
  path,
  isFirst,
  isLast,
  isOpen,
  errorAt,
  onToggle,
  onChange,
  onMove,
  onRemove,
}: Readonly<ServiceItemProps>) {
  const { key, title, description, bullets, visible } = service
  const name = title.trim() === '' ? 'Nouvelle prestation' : title
  // A field in error must be in the page to receive the focus.
  const open = isOpen || errorAt(path) !== undefined
  const panelId = `prestation-${key}`

  return (
    <li className="border border-border-subtle">
      <div className="flex flex-wrap items-center gap-x-1 px-2 py-1">
        {/* Not `disabled` at the ends of the list: the button in use would lose the focus. */}
        <button
          type="button"
          aria-label={`Monter ${name}`}
          aria-disabled={isFirst}
          onClick={() => {
            onMove(-1)
          }}
          className={ICON_BUTTON}
        >
          <ArrowUp size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Descendre ${name}`}
          aria-disabled={isLast}
          onClick={() => {
            onMove(1)
          }}
          className={ICON_BUTTON}
        >
          <ArrowDown size={16} strokeWidth={1.8} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2 text-left text-label-m"
        >
          <span className={`min-w-0 break-words ${visible ? '' : 'text-text-tertiary'}`}>
            {name}
          </span>
          <ChevronDown
            size={16}
            strokeWidth={1.8}
            aria-hidden="true"
            className={`shrink-0 ${open ? 'rotate-180' : ''}`}
          />
        </button>
        <label className="ml-auto flex min-h-11 cursor-pointer items-center gap-3 px-2 text-[0.8125rem] text-text-secondary">
          <span className="sr-only">{name}, visible sur le site</span>
          <span aria-hidden="true" className="max-sm:hidden">
            {visible ? 'Visible' : 'Masquée'}
          </span>
          <Toggle
            checked={visible}
            onChange={(event) => {
              onChange({ visible: event.target.checked })
            }}
          />
        </label>
      </div>
      <div id={panelId} hidden={!open}>
        {open && (
          <div className="flex flex-col gap-5 border-t border-border-subtle p-4">
            <TextField
              label="Nom de la prestation"
              name={`${path}.title`}
              value={title}
              error={errorAt(`${path}.title`)}
              // A service just added opens on an empty name, the first thing to fill in.
              autoFocus={title === ''}
              onChange={(event) => {
                onChange({ title: event.target.value })
              }}
            />
            <Textarea
              label="Description"
              name={`${path}.description`}
              value={description}
              maxLength={500}
              error={errorAt(`${path}.description`)}
              onChange={(event) => {
                onChange({ description: event.target.value })
              }}
            />
            <Textarea
              label="Points clés"
              name={`${path}.bullets`}
              hint={`Un par ligne, ${String(MAX_SERVICE_BULLETS)} au plus.`}
              value={bullets.join('\n')}
              error={errorAt(`${path}.bullets`)}
              onChange={(event) => {
                onChange({ bullets: event.target.value.split('\n') })
              }}
            />
            <button
              type="button"
              onClick={onRemove}
              className="flex h-11 w-fit items-center gap-2 px-3 text-label-s text-error hover:bg-surface"
            >
              <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
              Retirer cette prestation
            </button>
          </div>
        )}
      </div>
    </li>
  )
}
