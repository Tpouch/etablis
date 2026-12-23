'use client'

import type { PhotoRole } from '@etabli/shared/enums'
import { MAX_PROJECT_PHOTOS, type Project } from '@etabli/shared/project'
import { PHOTO_MIME_TYPES } from '@etabli/shared/quote-request'
import { X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'

import { uploadImage } from '../../lib/upload-image'
import type { WriteResult } from '../../lib/write-result'
import { Photo } from '../ui/photo'
import { Select } from '../ui/select'
import { ImageButton } from './image-button'
import { useAction } from './use-action'

export type ProjectPhotosProps = {
  project: Project
  /** A Server Action. */
  onRemove: (photoId: string) => Promise<WriteResult<Project>>
}

const ROLE_LABELS: Record<PhotoRole, string> = { before: 'Avant', after: 'Après' }

/** The photos of a project. Each is stored as soon as it is picked, apart from the text fields. */
export function ProjectPhotos({ project, onRemove }: Readonly<ProjectPhotosProps>) {
  const router = useRouter()
  const [role, setRole] = useState('')
  const { pending, run, notice } = useAction()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const { photos } = project

  return (
    <div className="flex flex-col gap-4">
      <h3 ref={headingRef} tabIndex={-1} className="text-label-m">
        Photos, {photos.length} sur {MAX_PROJECT_PHOTOS}
      </h3>
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((photo, index) => {
            const name = `Photo ${String(index + 1)}`
            return (
              <li key={photo.id} className="relative">
                <Photo src={photo.url} alt={name} sizes="120px" className="aspect-square" />
                {photo.role !== null && (
                  <span className="absolute bottom-0 left-0 bg-inverse px-2 py-1 text-label-s text-text-inverse">
                    {ROLE_LABELS[photo.role]}
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`Supprimer la photo ${String(index + 1)}`}
                  disabled={pending}
                  onClick={() => {
                    run(async () => (await onRemove(photo.id)).error, 'Photo supprimée')
                    // The button goes with its photo: keep keyboard users in place.
                    headingRef.current?.focus()
                  }}
                  className="absolute top-0 right-0 flex size-11 items-center justify-center bg-scrim text-text-inverse hover:bg-inverse"
                >
                  <X size={16} strokeWidth={1.8} aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {photos.length < MAX_PROJECT_PHOTOS && (
        <div className="flex flex-col gap-3 bg-surface p-4">
          <Select
            label="Rôle de la prochaine photo"
            name="role"
            hint="Une photo avant et une photo après forment un comparatif sur le site."
            value={role}
            onChange={(event) => {
              setRole(event.target.value)
            }}
          >
            <option value="">Aucun</option>
            {Object.entries(ROLE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <ImageButton
            label="Ajouter une photo"
            accept={PHOTO_MIME_TYPES}
            pending={pending}
            onPick={(file) => {
              run(async () => {
                const path = `/api/app/projects/${encodeURIComponent(project.id)}/photos`
                const failure = await uploadImage(path, 'photo', file, PHOTO_MIME_TYPES, { role })
                if (failure === null) router.refresh()
                return failure
              }, 'Photo ajoutée')
            }}
          />
        </div>
      )}
      {notice}
    </div>
  )
}
