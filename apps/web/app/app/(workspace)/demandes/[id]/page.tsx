import type { ContactPreference } from '@etabli/shared/enums'
import { BUDGET_LABELS, TIMEFRAME_LABELS } from '@etabli/shared/labels'
import { type RequestDetail, requestDetailSchema } from '@etabli/shared/requests'
import {
  ArrowLeft,
  Calendar,
  Euro,
  Hammer,
  type LucideIcon,
  Mail,
  MapPin,
  Phone,
  User,
} from 'lucide-react'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'

import { Button } from '../../../../../components/ui/button'
import { StatusBadge } from '../../../../../components/ui/status-badge'
import { Card } from '../../../../../components/workspace/card'
import { INBOX_PATH } from '../../../../../components/workspace/nav'
import { Note } from '../../../../../components/workspace/note'
import { NoteForm } from '../../../../../components/workspace/note-form'
import { PageHeader } from '../../../../../components/workspace/page-header'
import { RefreshOnOpen } from '../../../../../components/workspace/refresh-on-open'
import { RequestNotFound } from '../../../../../components/workspace/request-not-found'
import { StatusMenu } from '../../../../../components/workspace/status-menu'
import { Timeline } from '../../../../../components/workspace/timeline'
import { formatDateTime } from '../../../../../lib/format-date'
import { workspaceGet } from '../../../../../lib/session'
import { addNote, changeStatus } from './actions'

export const metadata: Metadata = { title: 'Demande de devis | Établi' }

const PREFERENCE_NOTES: Record<ContactPreference, string> = {
  phone: 'Préfère le téléphone',
  email: "Préfère l'email",
  any: 'Téléphone ou email',
}

/** Shown together under "Projet" (Figma 25:1089). */
function projectFacts(request: RequestDetail): [LucideIcon, label: string, value: string][] {
  const timeframe = TIMEFRAME_LABELS[request.timeframe]
  return [
    [Hammer, 'Type de travaux', request.workType],
    [Euro, 'Budget', BUDGET_LABELS[request.budget]],
    [
      Calendar,
      'Délai souhaité',
      request.timeframeDependsOnOtherWork ? `${timeframe}, dépend d'autres travaux` : timeframe,
    ],
    [MapPin, 'Commune', request.commune],
  ]
}

function ProjectCard({ request }: Readonly<{ request: RequestDetail }>) {
  return (
    <Card title="Projet">
      <dl className="grid gap-3 md:grid-cols-2">
        {projectFacts(request).map(([Icon, label, value]) => (
          <div key={label} className="relative flex flex-col gap-0.5 bg-surface py-4 pr-4 pl-16">
            <dt className="text-label-s text-text-secondary">
              <Icon
                size={16}
                strokeWidth={1.8}
                aria-hidden="true"
                className="absolute top-1/2 left-6.5 -translate-y-1/2 text-brand"
              />
              {label}
            </dt>
            <dd className="text-body-m break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2 border-l-2 border-border-strong pl-4">
        <h3 className="text-label-s text-text-secondary">Description</h3>
        <p className="text-body-l break-words whitespace-pre-line">{request.description}</p>
      </div>
    </Card>
  )
}

function PhotosCard({ request }: Readonly<{ request: RequestDetail }>) {
  return (
    <Card title="Photos" note={String(request.photos.length)}>
      <ul className="grid grid-cols-2 gap-2 lg:gap-3">
        {request.photos.map(({ id, url }, index) => (
          <li key={id}>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="relative block h-35 bg-sunken lg:h-60"
            >
              {/* Unoptimized: the photo is private. The browser gets it from the API with the
                  user's cookie; the image optimizer has no cookie, and a cache of its own. */}
              <Image
                src={url}
                alt={`Photo ${String(index + 1)} jointe à la demande, en grand`}
                fill
                unoptimized
                className="object-cover"
              />
            </a>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function ContactCard({ request }: Readonly<{ request: RequestDetail }>) {
  const link = 'text-body-m break-all underline-offset-4 hover:underline'
  return (
    <Card title="Coordonnées" note={PREFERENCE_NOTES[request.contactPreference]}>
      <ul className="flex flex-col gap-5">
        <li className="flex items-center gap-3">
          <User size={18} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
          <span className="text-body-m break-words">{request.name}</span>
        </li>
        <li className="flex items-center gap-3">
          <Phone size={18} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
          <a href={telUrl(request.phone)} className={link}>
            {request.phone}
          </a>
        </li>
        <li className="flex items-center gap-3">
          <Mail size={18} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
          <a href={`mailto:${request.email}`} className={link}>
            {request.email}
          </a>
        </li>
      </ul>
    </Card>
  )
}

function telUrl(phone: string): string {
  return `tel:${phone.replaceAll(/[^+\d]/g, '')}`
}

/** A request, its status, notes and history (Figma 25:961). */
export default async function RequestPage({ params }: PageProps<'/app/demandes/[id]'>) {
  const { id } = await params
  const request = await workspaceGet(
    `/api/app/requests/${encodeURIComponent(id)}`,
    requestDetailSchema,
  )
  if (request === null) return <RequestNotFound />

  return (
    <>
      <RefreshOnOpen key={request.id} />
      <Link
        href={INBOX_PATH}
        className="hidden w-fit items-center gap-2 text-label-s text-text-secondary hover:text-text lg:flex"
      >
        <ArrowLeft size={16} strokeWidth={1.8} aria-hidden="true" />
        Demandes
      </Link>
      <PageHeader
        title={request.name}
        badge={
          <span className="flex">
            <StatusBadge status={request.status} />
          </span>
        }
        lead={
          <>
            <span className="font-mono">{request.reference}</span>, reçue{' '}
            {formatDateTime(request.createdAt)} via le site vitrine
          </>
        }
        actions={
          <div className="grid grid-cols-2 gap-3 lg:flex">
            <Button asChild variant="secondary" icon={Phone}>
              <a href={telUrl(request.phone)}>Appeler</a>
            </Button>
            <Button asChild variant="brand" icon={Mail}>
              <a href={`mailto:${request.email}`}>Écrire</a>
            </Button>
          </div>
        }
      />
      {/* The status comes first, on a phone and for the keyboard; on a wide screen it tops the
          right column, and the left one spans both rows. */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:grid-rows-[auto_1fr]">
        <div className="xl:col-start-2">
          <Card title="Statut">
            <StatusMenu status={request.status} action={changeStatus.bind(null, request.id)} />
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-1 xl:row-span-2 xl:row-start-1">
          <ProjectCard request={request} />
          {request.photos.length > 0 && <PhotosCard request={request} />}
          <ContactCard request={request} />
        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:col-start-2">
          <Card title="Notes internes" note="Privées">
            {request.notes.map((note) => (
              <Note key={note.id} note={note} />
            ))}
            <NoteForm action={addNote.bind(null, request.id)} />
          </Card>
          <Card title="Historique">
            <Timeline history={request.history} />
          </Card>
        </div>
      </div>
    </>
  )
}
