import type { SiteView } from '@etabli/shared/site'
import { ArrowUpRight, type LucideIcon, Mail, MapPin, Phone } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { NewTabLink } from '../ui/new-tab-link'

const PAGES = [
  { href: '/services', label: 'Services' },
  { href: '/realisations', label: 'Réalisations' },
  { href: '/zone', label: "Zone d'intervention" },
  { href: '/devis', label: 'Demander un devis' },
] as const

const INFORMATION = [
  { href: '/mentions-legales', label: 'Mentions légales' },
  { href: '/confidentialite', label: 'Politique de confidentialité' },
] as const

const LINK = 'text-body-s text-text-inverse underline-offset-4 hover:underline'

function Column({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-label-s text-text-inverse-muted">{title}</h2>
      <ul className="flex flex-col gap-4">{children}</ul>
    </div>
  )
}

function ContactLine({
  icon: Icon,
  href,
  children,
}: Readonly<{ icon: LucideIcon; href?: string; children: string }>) {
  return (
    <li className="flex gap-2.5 text-body-s text-text-inverse">
      <Icon size={16} strokeWidth={1.8} aria-hidden="true" className="mt-0.5 shrink-0" />
      {href === undefined ? (
        <span>{children}</span>
      ) : (
        <a href={href} className={LINK}>
          {children}
        </a>
      )}
    </li>
  )
}

export type SiteFooterProps = {
  site: SiteView
  /** The Établi product page, credited at the bottom. */
  productHref: string
}

/** Showcase site footer (Figma 7:250): contact details, pages, legal pages and the demo notice. */
export function SiteFooter({ site, productHref }: Readonly<SiteFooterProps>) {
  const { organization, settings } = site
  return (
    <footer className="bg-inverse px-5 pt-16 pb-8 text-text-inverse lg:px-16 lg:pt-24 lg:pb-12">
      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,420px)_1fr_1fr_1fr] lg:gap-16">
        <div className="flex flex-col gap-4">
          <p className="text-heading-l">{organization.name}</p>
          <div className="flex flex-col gap-1 text-body-s text-text-inverse-muted">
            <p>{settings.tagline}</p>
            <p>Entreprise fictive créée pour la démonstration.</p>
          </div>
        </div>
        <Column title="Contact">
          <ContactLine icon={Phone} href={`tel:${settings.phone.replaceAll(' ', '')}`}>
            {settings.phone}
          </ContactLine>
          <ContactLine icon={Mail} href={`mailto:${settings.email}`}>
            {settings.email}
          </ContactLine>
          <ContactLine icon={MapPin}>{settings.address}</ContactLine>
        </Column>
        <Column title="Pages">
          {PAGES.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className={LINK}>
                {label}
              </Link>
            </li>
          ))}
        </Column>
        <Column title="Informations">
          {INFORMATION.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className={LINK}>
                {label}
              </Link>
            </li>
          ))}
        </Column>
      </div>

      <div className="mt-12 flex flex-col gap-3 border-t border-text-inverse/16 pt-8 text-body-s lg:mt-16 lg:flex-row lg:justify-between lg:pt-12">
        <p className="text-text-inverse-muted">
          © {new Date().getFullYear()} {organization.name}, entreprise fictive
        </p>
        <NewTabLink href={productHref} className={`inline-flex items-center gap-1.5 ${LINK}`}>
          Site propulsé par Établi
          <ArrowUpRight size={14} strokeWidth={1.8} aria-hidden="true" />
        </NewTabLink>
      </div>
    </footer>
  )
}
