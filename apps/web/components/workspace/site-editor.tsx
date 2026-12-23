'use client'

import type { SiteEdit, SiteSettingsUpdate } from '@etabli/shared/site'
import { Send } from 'lucide-react'
import { type ReactNode, useState, useTransition } from 'react'

import { type SiteDraft, siteUpdateSchema, toDraft, toUpdate } from '../../lib/site-draft'
import type { WriteResult } from '../../lib/write-result'
import { Button } from '../ui/button'
import { TextField } from '../ui/text-field'
import { Textarea } from '../ui/textarea'
import { AccentPicker } from './accent-picker'
import { Card } from './card'
import { ServiceAreaEditor } from './service-area-editor'
import { ServicesEditor } from './services-editor'
import { SitePreview } from './site-preview'
import { useFormErrors } from './use-form-errors'

export type SiteEditorProps = {
  site: SiteEdit
  /** A Server Action: publishes the whole draft, and answers what the API then holds. */
  save: (update: SiteDraft) => Promise<WriteResult<SiteEdit>>
  /** The logo is sent apart from the draft: see `LogoField`. */
  logoField: ReactNode
}

const DESCRIPTION_MAX_LENGTH = 300

function statusText(dirty: boolean, published: boolean): string {
  if (dirty) return 'Modifications non publiées'
  return published ? 'Modifications publiées sur votre site' : 'Votre site est à jour'
}

/** "Mon site" (Figma 26:1071): a draft of the settings and services, published in one go. */
export function SiteEditor({ site, save, logoField }: Readonly<SiteEditorProps>) {
  const [saved, setSaved] = useState(() => toDraft(site))
  const [draft, setDraft] = useState(saved)
  const [published, setPublished] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const { formRef, errorAt, showErrors } = useFormErrors()
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)

  function change(part: Partial<SiteDraft>) {
    setDraft((current) => ({ ...current, ...part }))
  }
  function changeProfile(part: Partial<SiteSettingsUpdate['profile']>) {
    change({ profile: { ...draft.profile, ...part } })
  }

  function publish() {
    const update = toUpdate(draft)
    const { error } = siteUpdateSchema.safeParse(update)
    showErrors(error)
    setFailure(null)
    if (error !== undefined) return
    startTransition(async () => {
      const result = await save(update)
      setFailure(result.error)
      if (result.error !== null) return
      const next = toDraft(result.data)
      setSaved(next)
      setDraft(next)
      setPublished(true)
    })
  }

  /** The props every text field of the draft shares. */
  const field = (path: string, value: string, onValue: (value: string) => void) => ({
    name: path,
    value,
    error: errorAt(path),
    onChange: (event: { target: { value: string } }) => {
      onValue(event.target.value)
    },
  })

  const { profile } = draft
  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        publish()
      }}
      // The bar above and, on a phone, the tab bar below must not cover the focused control.
      className="flex flex-col gap-6 [&_:is(input,textarea,select,button)]:scroll-my-28"
    >
      <div className="sticky top-0 z-[5] flex flex-col gap-2 bg-inverse px-5 py-3 text-text-inverse">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <output className="flex items-center gap-2.5 text-body-s">
            {dirty && <span aria-hidden="true" className="size-2 bg-brand" />}
            {statusText(dirty, published)}
          </output>
          <div className="flex items-center gap-2">
            {dirty && (
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setDraft(saved)
                  setFailure(null)
                  showErrors(undefined)
                }}
                className="h-11 px-3 text-label-s focus-visible:outline-text-inverse"
              >
                Annuler
              </button>
            )}
            <Button
              type="submit"
              variant="brand"
              size="md"
              icon={Send}
              disabled={pending}
              className="focus-visible:outline-text-inverse"
            >
              {pending ? 'Publication…' : 'Publier'}
            </Button>
          </div>
        </div>
        {failure !== null && (
          <p role="alert" className="text-body-s">
            {failure}
          </p>
        )}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* What is typed while the draft is on its way would be lost when the answer replaces it. */}
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-6">
          <legend className="sr-only">Contenu du site</legend>
          <Card title="Informations">
            <div className="grid items-start gap-5 sm:grid-cols-2">
              <TextField
                label="Nom de l'entreprise"
                {...field('profile.name', profile.name, (name) => {
                  changeProfile({ name })
                })}
              />
              <TextField
                label="Nom court"
                hint="Le grand titre de la page d'accueil, 12 caractères au plus."
                {...field('profile.shortName', profile.shortName, (shortName) => {
                  changeProfile({ shortName })
                })}
              />
              <TextField
                label="Métier"
                {...field('profile.trade', profile.trade, (trade) => {
                  changeProfile({ trade })
                })}
              />
              <TextField
                label="Ville"
                {...field('profile.city', profile.city, (city) => {
                  changeProfile({ city })
                })}
              />
            </div>
            <TextField
              label="Accroche"
              {...field('tagline', draft.tagline, (tagline) => {
                change({ tagline })
              })}
            />
            <Textarea
              label="Présentation"
              hint="Reprise sur la page d'accueil."
              maxLength={DESCRIPTION_MAX_LENGTH}
              {...field('description', draft.description, (description) => {
                change({ description })
              })}
            />
          </Card>

          <Card title="Services" note={visibleCount(draft)}>
            <ServicesEditor
              services={draft.services}
              errorAt={errorAt}
              onChange={(services) => {
                // An error is tied to a position: it would now point at another service.
                if (services.length !== draft.services.length || isReordered(services, draft)) {
                  showErrors(undefined)
                }
                change({ services })
              }}
            />
          </Card>

          <Card title="Zone d'intervention">
            <ServiceAreaEditor
              communes={draft.serviceArea.communes}
              onChange={(communes) => {
                change({ serviceArea: { communes } })
              }}
            />
          </Card>

          <Card title="Contact">
            <div className="grid items-start gap-5 sm:grid-cols-2">
              <TextField
                label="Téléphone"
                type="tel"
                {...field('phone', draft.phone, (phone) => {
                  change({ phone })
                })}
              />
              <TextField
                label="Email de contact"
                type="email"
                {...field('email', draft.email, (email) => {
                  change({ email })
                })}
              />
            </div>
            <TextField
              label="Adresse"
              {...field('address', draft.address, (address) => {
                change({ address })
              })}
            />
          </Card>

          <Card title="Couleur et logo">
            {logoField}
            <AccentPicker
              value={draft.accent}
              onChange={(accent) => {
                change({ accent })
              }}
            />
          </Card>
        </fieldset>

        <section
          aria-labelledby="apercu"
          className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-24"
        >
          <h2 id="apercu" className="text-heading-s">
            Aperçu en direct
          </h2>
          <SitePreview
            accent={draft.accent}
            name={profile.name}
            shortName={profile.shortName}
            tagline={draft.tagline}
            description={draft.description}
            logoUrl={site.settings.logoUrl}
            heroPhotoUrl={site.settings.heroPhotoUrl}
          />
          <p className="text-body-s text-text-secondary">
            L&apos;aperçu suit vos modifications. Vos clients les voient une fois publiées.
          </p>
        </section>
      </div>
    </form>
  )
}

function visibleCount({ services }: SiteDraft): string {
  const count = services.filter(({ visible }) => visible).length
  return `${String(count)} ${count > 1 ? 'visibles' : 'visible'}`
}

function isReordered(services: SiteDraft['services'], draft: SiteDraft): boolean {
  return services.some(({ key }, index) => key !== draft.services[index]?.key)
}
