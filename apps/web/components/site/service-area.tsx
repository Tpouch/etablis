import { SERVICE_AREA_BANDS, type ServiceAreaBand } from '@etabli/shared/enums'
import type { ServiceArea as ServiceAreaData } from '@etabli/shared/site'

export const BAND_LABELS: Record<ServiceAreaBand, string> = {
  lt15: 'Moins de 15 km',
  '15to30': 'De 15 à 30 km',
}

const BAND_RADIUS_KM: Record<ServiceAreaBand, number> = { lt15: 15, '15to30': 30 }

/** How far the business goes: the outer edge of its farthest band, `null` without communes. */
export function serviceRadiusKm(area: ServiceAreaData): number | null {
  const radii = area.communes.map((commune) => BAND_RADIUS_KM[commune.band])
  return radii.length === 0 ? null : Math.max(...radii)
}

/** "Annecy, Seynod et dans les communes voisines": the first communes, in a French sentence. */
export function communesSentence(area: ServiceAreaData, max = 7): string {
  const names = area.communes.slice(0, max).map((commune) => commune.name)
  return new Intl.ListFormat('fr', { type: 'conjunction' }).format([
    ...names,
    'dans les communes voisines',
  ])
}

/** The communes of a service area, grouped under their distance band (Figma 43:2582). */
export function ServiceArea({ area }: Readonly<{ area: ServiceAreaData }>) {
  const bands = SERVICE_AREA_BANDS.map((band) => ({
    band,
    communes: area.communes.filter((commune) => commune.band === band),
  })).filter(({ communes }) => communes.length > 0)

  return bands.map(({ band, communes }) => (
    <section key={band} aria-labelledby={`bande-${band}`} className="flex flex-col gap-3">
      <h2 id={`bande-${band}`} className="text-heading-m">
        {BAND_LABELS[band]}
      </h2>
      <ul className="border-b border-border-subtle">
        {communes.map((commune) => (
          <li
            key={commune.name}
            className="border-t border-border-subtle py-3 text-body-m lg:text-body-l"
          >
            {commune.name}
          </li>
        ))}
      </ul>
    </section>
  ))
}
