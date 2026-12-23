'use client'

import { NBSP } from '@etabli/shared/labels'
import { formatNames, MAX_PHOTO_BYTES } from '@etabli/shared/quote-request'
import { LOGO_MIME_TYPES } from '@etabli/shared/site'
import { Trash2 } from 'lucide-react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'

import { authClient } from '../../lib/auth-client'
import { uploadImage } from '../../lib/upload-image'
import { OTHER_BUSINESS, type WriteResult } from '../../lib/write-result'
import { ImageButton } from './image-button'
import { initials } from './initials'
import { useAction } from './use-action'

export type LogoFieldProps = {
  organizationId: string
  organizationName: string
  logoUrl: string | null
  /** A Server Action. */
  onRemove: () => Promise<WriteResult>
}

const LOGO_ROUTE = '/api/app/site/logo'
const HINT = `${formatNames(LOGO_MIME_TYPES)}, ${String(MAX_PHOTO_BYTES / (1024 * 1024))}${NBSP}Mo max. Un changement de logo est publié tout de suite.`

/** The API stores the logo of the active business, which another tab may have changed. */
async function isActive(organizationId: string): Promise<boolean> {
  try {
    const { data } = await authClient.getSession()
    return data?.session.activeOrganizationId === organizationId
  } catch {
    return false
  }
}

/** The logo of the showcase site (Figma 26:1245), sent apart from the rest of "Mon site". */
export function LogoField({
  organizationId,
  organizationName,
  logoUrl,
  onRemove,
}: Readonly<LogoFieldProps>) {
  const router = useRouter()
  const { pending, run, notice } = useAction()

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4 bg-surface p-4">
        {logoUrl === null ? (
          <span
            aria-hidden="true"
            className="flex size-14 shrink-0 items-center justify-center bg-brand text-label-m text-on-brand"
          >
            {initials(organizationName)}
          </span>
        ) : (
          <Image
            src={logoUrl}
            alt={`Logo de ${organizationName}`}
            width={160}
            height={40}
            className="h-10 w-auto max-w-40 object-contain"
          />
        )}
        <div className="flex min-w-40 flex-1 flex-col gap-0.5">
          <p className="text-label-m">Logo</p>
          <p className="text-body-s text-text-secondary">
            {logoUrl === null && "Sans logo, le site affiche le nom de l'entreprise. "}
            {HINT}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ImageButton
            label={logoUrl === null ? 'Ajouter un logo' : 'Remplacer le logo'}
            accept={LOGO_MIME_TYPES}
            pending={pending}
            onPick={(file) => {
              run(async () => {
                if (!(await isActive(organizationId))) return OTHER_BUSINESS
                const failure = await uploadImage(LOGO_ROUTE, 'logo', file, LOGO_MIME_TYPES)
                if (failure === null) router.refresh()
                return failure
              }, 'Logo publié sur votre site')
            }}
          />
          {logoUrl !== null && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                run(async () => (await onRemove()).error, 'Logo retiré de votre site')
              }}
              className="flex h-11 items-center gap-2 px-3 text-label-s text-error hover:bg-elevated disabled:opacity-50"
            >
              <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
              Retirer le logo
            </button>
          )}
        </div>
      </div>
      {notice}
    </div>
  )
}
