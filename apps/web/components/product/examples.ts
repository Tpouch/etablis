import type { TemplateSlug } from '@etabli/shared/demo'
import type { StaticImageData } from 'next/image'

import lambertScreen from './screens/vitrine-lambert.webp'
import morelScreen from './screens/vitrine-morel.webp'

export type Example = { name: string; trade: string; place: string; screen: StaticImageData }

/** How the product pages present the template businesses, whose copies every demo opens. */
export const EXAMPLES: Record<TemplateSlug, Example> = {
  'menuiserie-lambert': {
    name: 'Menuiserie Lambert',
    trade: 'Menuiserie',
    place: 'Annecy (74)',
    screen: lambertScreen,
  },
  'morel-paysage': {
    name: 'Morel Paysage',
    trade: 'Paysagiste',
    place: 'Chambéry (73)',
    screen: morelScreen,
  },
}
