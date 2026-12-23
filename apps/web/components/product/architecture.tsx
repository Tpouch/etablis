import { NBSP } from '@etabli/shared/labels'
import {
  ArrowDown,
  ArrowRight,
  Code,
  Database,
  FileImage,
  FlaskConical,
  Globe,
  LayoutTemplate,
  Lock,
  type LucideIcon,
  Mail,
} from 'lucide-react'
import { Fragment } from 'react'

type Node = {
  name: string
  role: string
  icon: LucideIcon
  /** Établi's own code, drawn with a graphite edge; the rest is infrastructure. */
  ours?: boolean
}

/** What a request goes through, in order. */
const PATH: Node[] = [
  { name: 'Navigateur', role: 'Visiteur, client final ou gérant', icon: Globe },
  {
    name: 'Nginx Proxy Manager',
    role: 'TLS, avec un certificat wildcard pour les vitrines',
    icon: Lock,
  },
  {
    name: 'Next.js 16',
    role: `proxy.ts lit l'hôte${NBSP}: site produit et espace pro, ou vitrine <slug>`,
    icon: LayoutTemplate,
    ours: true,
  },
  { name: 'API Fastify', role: '/api, Zod, OpenAPI, Better Auth', icon: Code, ours: true },
  {
    name: 'PostgreSQL',
    role: 'Drizzle ORM, un organization_id sur chaque table métier',
    icon: Database,
  },
]

/** What the API relies on beside the database. */
const SERVICES: Node[] = [
  {
    name: 'Stockage des fichiers',
    role: 'Disque local derrière une interface, un dossier par entreprise',
    icon: FileImage,
  },
  {
    name: 'SMTP et Mailpit',
    role: 'Les emails de la démo y sont capturés, données personnelles masquées',
    icon: Mail,
  },
  {
    name: 'Instances de démo',
    role: 'Une copie isolée par visiteur, supprimée avec ses fichiers et ses emails',
    icon: FlaskConical,
    ours: true,
  },
]

function NodeCard({ name, role, icon: Icon, ours = false }: Readonly<Node>) {
  return (
    <div
      className={`flex flex-1 flex-col gap-2 border p-4 lg:gap-3 lg:p-5 ${
        ours ? 'border-border-strong' : 'border-border-subtle bg-surface'
      }`}
    >
      <p className="flex items-center gap-3 text-label-m lg:min-h-10">
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
        {name}
      </p>
      <p className="text-body-s text-text-secondary">{role}</p>
    </div>
  )
}

/** The architecture diagram (Figma 11:475), in HTML: it reads in order, and reflows on a phone. */
export function Architecture() {
  return (
    <figure className="flex flex-col gap-6 border border-border-subtle bg-elevated p-4 lg:gap-10 lg:p-12">
      <ol className="flex flex-col gap-1.5 lg:flex-row lg:gap-2">
        {PATH.map((node, index) => (
          <Fragment key={node.name}>
            {index > 0 && (
              <li aria-hidden="true" className="flex shrink-0 items-center justify-center lg:w-7">
                <ArrowDown size={18} strokeWidth={1.8} className="lg:hidden" />
                <ArrowRight size={20} strokeWidth={1.8} className="hidden lg:block" />
              </li>
            )}
            <li className="flex flex-1">
              <NodeCard {...node} />
            </li>
          </Fragment>
        ))}
      </ol>
      <ul aria-label="Autour de l'API" className="grid gap-3 lg:grid-cols-3 lg:gap-6">
        {SERVICES.map((node) => (
          <li key={node.name} className="flex">
            <NodeCard {...node} />
          </li>
        ))}
      </ul>
      <figcaption className="text-body-s text-text-secondary">
        Bordure foncée{NBSP}: code d'Établi, en TypeScript strict. Bordure claire{NBSP}:
        infrastructure et services.
      </figcaption>
    </figure>
  )
}
