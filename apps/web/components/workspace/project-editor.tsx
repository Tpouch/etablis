'use client'

import { type Project, type ProjectCreate, projectCreateSchema } from '@etabli/shared/project'
import { Check, Trash2, X } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'

import type { WriteResult } from '../../lib/write-result'
import { Button } from '../ui/button'
import { TextField } from '../ui/text-field'
import { Textarea } from '../ui/textarea'
import { PROJECTS_PATH } from './nav'
import { ProjectPhotos } from './project-photos'
import { Toggle } from './toggle'
import { useFormErrors } from './use-form-errors'

export type ProjectEditorProps = {
  /** `null` for a new project, which takes photos once it is saved. */
  project: Project | null
  /** Server Actions. A new project is opened by `save`, and a deleted one closed by `remove`. */
  save: (project: ProjectCreate) => Promise<WriteResult<Project>>
  remove: () => Promise<WriteResult>
  removePhoto: (photoId: string) => Promise<WriteResult<Project>>
}

type Draft = Omit<ProjectCreate, 'year'> & { year: string }

function toDraft(project: Project | null): Draft {
  if (project === null) {
    const year = String(new Date().getFullYear())
    return { title: '', category: '', city: '', year, description: '', published: false }
  }
  const { title, category, city, year, description, published } = project
  return { title, category, city, year: String(year), description, published }
}

function focusOnMount(heading: HTMLElement | null): void {
  heading?.focus()
}

/** Creates or edits a project of the showcase site (Figma 27:1602). */
export function ProjectEditor({
  project,
  save,
  remove,
  removePhoto,
}: Readonly<ProjectEditorProps>) {
  const [draft, setDraft] = useState(() => toDraft(project))
  const [failure, setFailure] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, startTransition] = useTransition()
  const { formRef, errorAt, showErrors } = useFormErrors()

  function change(part: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...part }))
    setSaved(false)
  }

  function submit() {
    const update = projectCreateSchema.safeParse({ ...draft, year: Number(draft.year) })
    showErrors(update.error)
    setFailure(null)
    setSaved(false)
    if (!update.success) return
    startTransition(async () => {
      const { error } = await save(update.data)
      setFailure(error)
      setSaved(error === null)
    })
  }

  /** The props every text field of the draft shares. */
  const field = (name: 'title' | 'category' | 'city' | 'year' | 'description') => ({
    name,
    value: draft[name],
    error: errorAt(name),
    onChange: (event: { target: { value: string } }) => {
      change({ [name]: event.target.value })
    },
  })

  return (
    <section
      aria-labelledby="editeur"
      className="flex min-w-0 flex-col gap-6 border border-border-subtle bg-elevated p-5 lg:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <h2
          id="editeur"
          ref={focusOnMount}
          tabIndex={-1}
          className="min-w-0 pt-2 text-heading-m break-words"
        >
          {project === null ? 'Nouvelle réalisation' : `Modifier ${project.title}`}
        </h2>
        <Link
          href={PROJECTS_PATH}
          aria-label="Fermer"
          className="flex size-11 shrink-0 items-center justify-center hover:bg-surface"
        >
          <X size={16} strokeWidth={1.8} aria-hidden="true" />
        </Link>
      </div>

      {project !== null && <ProjectPhotos project={project} onRemove={removePhoto} />}

      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          submit()
        }}
        className="flex flex-col gap-5"
      >
        <TextField label="Titre" {...field('title')} />
        <div className="grid grid-cols-2 items-start gap-3">
          <TextField label="Catégorie" {...field('category')} />
          <TextField label="Année" inputMode="numeric" {...field('year')} />
        </div>
        <TextField label="Commune" {...field('city')} />
        <Textarea label="Description" maxLength={2000} {...field('description')} />
        <label className="flex cursor-pointer items-center justify-between gap-3 bg-surface p-4">
          <span className="flex flex-col gap-0.5">
            <span className="text-label-m">Publiée sur le site</span>
            <span className="text-body-s text-text-secondary">
              Sinon, elle reste un brouillon que vous seul voyez.
            </span>
          </span>
          <Toggle
            name="published"
            checked={draft.published}
            onChange={(event) => {
              change({ published: event.target.checked })
            }}
          />
        </label>
        <Button type="submit" variant="brand" icon={Check} disabled={pending} className="self-end">
          Enregistrer
        </Button>
        <output className="text-body-s text-success empty:sr-only">
          {saved ? 'Réalisation enregistrée' : ''}
        </output>
        {failure !== null && (
          <p role="alert" className="text-body-s text-error">
            {failure}
          </p>
        )}
      </form>

      {project !== null && <DeleteProject remove={remove} />}
    </section>
  )
}

/** Deletes the project, once confirmed. */
function DeleteProject({ remove }: Readonly<Pick<ProjectEditorProps, 'remove'>>) {
  const [asking, setAsking] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => {
          setAsking(true)
        }}
        className="flex h-11 w-fit items-center gap-2 px-3 text-label-s text-error hover:bg-surface"
      >
        <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
        Supprimer
      </button>
    )
  }
  return (
    <fieldset disabled={pending} className="flex flex-col gap-3 border border-error p-4">
      <legend className="sr-only">Confirmer la suppression</legend>
      {/* Takes the focus of the button it replaces, so that the question is read out. */}
      <p ref={focusOnMount} tabIndex={-1} className="text-body-s">
        Supprimer cette réalisation et ses photos ? Vous ne pourrez pas revenir en arrière.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="md"
          onClick={() => {
            startTransition(async () => {
              setFailure((await remove()).error)
            })
          }}
        >
          Supprimer définitivement
        </Button>
        <Button
          size="md"
          variant="secondary"
          onClick={() => {
            setAsking(false)
          }}
        >
          Garder
        </Button>
      </div>
      {failure !== null && (
        <p role="alert" className="text-body-s text-error">
          {failure}
        </p>
      )}
    </fieldset>
  )
}
