import type { SiteView } from '@etabli/shared/site'
import { ArrowRight, Check } from 'lucide-react'
import Link from 'next/link'

import { Photo } from '../ui/photo'

type Service = SiteView['services'][number]

/** The quote form, with this service picked in its first step. */
export function quoteHref(service: Pick<Service, 'id'>): string {
  return `/devis?prestation=${encodeURIComponent(service.id)}`
}

/** The services as ruled rows, each linking to its section of the services page (home page). */
export function ServiceSummary({ services }: Readonly<{ services: Service[] }>) {
  return (
    <ul className="border-b border-border-strong">
      {services.map((service) => (
        <li key={service.id} className="border-t border-border-strong">
          <Link
            href={`/services#${service.id}`}
            className="group flex flex-col gap-1.5 py-5 lg:flex-row lg:items-center lg:gap-6 lg:py-7"
          >
            <h3 className="text-heading-m lg:w-85 lg:shrink-0 lg:text-heading-l">
              {service.title}
            </h3>
            <p className="text-body-s text-text-secondary lg:flex-1 lg:text-body-m">
              {service.description}
            </p>
            <ArrowRight
              size={22}
              strokeWidth={1.8}
              aria-hidden="true"
              className="hidden shrink-0 transition-transform group-hover:translate-x-1 lg:block"
            />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Each service in full: description, what it includes, a photo and its own quote link. */
export function ServiceList({ services }: Readonly<{ services: Service[] }>) {
  return (
    <div className="border-b border-border-strong">
      {services.map((service) => (
        <article
          key={service.id}
          id={service.id}
          aria-labelledby={`${service.id}-titre`}
          className="flex scroll-mt-6 flex-col gap-5 border-t border-border-strong pt-6 pb-10 lg:grid lg:grid-cols-3 lg:gap-6 lg:py-12"
        >
          <h2
            id={`${service.id}-titre`}
            className="text-display-m lg:text-[2.75rem] lg:leading-[1.05]"
          >
            {service.title}
          </h2>
          <div className="flex flex-col gap-5">
            <p className="text-body-m text-text-secondary lg:text-body-l">{service.description}</p>
            {service.bullets.length > 0 && (
              <ul className="flex flex-col gap-2.5">
                {service.bullets.map((bullet, index) => (
                  // A service may repeat a bullet: its position keeps the key unique.
                  <li
                    key={`${String(index)}-${bullet}`}
                    className="flex items-start gap-2.5 text-body-s lg:text-body-m"
                  >
                    <Check
                      size={16}
                      strokeWidth={1.8}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-brand lg:mt-1"
                    />
                    {bullet}
                  </li>
                ))}
              </ul>
            )}
            <Link
              href={quoteHref(service)}
              className="inline-flex w-fit items-center gap-2 text-label-m text-brand-strong underline-offset-4 hover:underline"
            >
              <span>Demander un devis pour ce projet</span>
              <span className="sr-only">, {service.title}</span>
              <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
            </Link>
          </div>
          {service.photoUrl !== null && (
            <Photo
              src={service.photoUrl}
              alt=""
              sizes="(min-width: 1024px) 30vw, 100vw"
              className="order-first aspect-[350/240] lg:order-none lg:aspect-[438/300]"
            />
          )}
        </article>
      ))}
    </div>
  )
}
