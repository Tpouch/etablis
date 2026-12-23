/**
 * Test data shaped like the API responses, for the web and API tests. Not imported by app code.
 * The businesses and people are fictional; phone numbers use ranges reserved for fiction.
 */
import type { Dashboard } from './dashboard'
import { publicFileUrl } from './files'
import type { RequestDetail, RequestList, RequestListItem } from './requests'
import type { SiteView } from './site'

const lambertFile = (path: string) => publicFileUrl('org-lambert', path)

export const siteViewFixture: SiteView = {
  organization: {
    slug: 'menuiserie-lambert',
    name: 'Menuiserie Lambert',
    shortName: 'Lambert',
    trade: 'Menuisier',
    city: 'Annecy',
  },
  acceptsRequests: true,
  settings: {
    tagline: 'Menuisier à Annecy depuis 2009.',
    description:
      "Cuisines, escaliers et dressings, dessinés avec vous et fabriqués dans notre atelier d'Annecy-le-Vieux.",
    phone: '04 65 71 12 34',
    email: 'contact@lambert.example',
    address: '12 rue des Artisans, 74940 Annecy',
    accent: 'cordeau',
    logoUrl: null,
    heroPhotoUrl: lambertFile('hero.webp'),
    serviceArea: {
      communes: [
        { name: 'Annecy', band: 'lt15' },
        { name: 'Annecy-le-Vieux', band: 'lt15' },
        { name: 'Seynod', band: 'lt15' },
        { name: 'Sevrier', band: 'lt15' },
        { name: 'Talloires', band: '15to30' },
        { name: 'Thônes', band: '15to30' },
        { name: 'Faverges', band: '15to30' },
      ],
    },
  },
  services: [
    {
      id: 'svc-cuisines',
      title: 'Cuisines',
      description: 'Plans en chêne, noyer ou frêne, façades laquées, pose et raccords.',
      bullets: ['Relevé et plans en 3D', 'Fabrication en atelier', 'Pose et raccords'],
      photoUrl: lambertFile('services/cuisines.webp'),
    },
    {
      id: 'svc-escaliers',
      title: 'Escaliers',
      description: 'Droits, quart tournant ou suspendus, garde-corps bois et acier.',
      bullets: ['Escaliers sur mesure', 'Rénovation de marches', 'Garde-corps'],
      photoUrl: lambertFile('services/escaliers.webp'),
    },
    {
      id: 'svc-dressings',
      title: 'Dressings et placards',
      description: 'Sous pente ou en niche, dessinés au centimètre près.',
      bullets: ['Sous pente', 'Portes coulissantes'],
      photoUrl: null,
    },
  ],
  projects: [
    {
      id: 'prj-escalier-talloires',
      title: 'Escalier rénové en frêne',
      category: 'Escaliers',
      city: 'Talloires',
      year: 2025,
      description: 'Marches, contremarches et garde-corps refaits en frêne massif.',
      photos: [
        { url: lambertFile('projects/escalier-avant.webp'), role: 'before' },
        { url: lambertFile('projects/escalier-apres.webp'), role: 'after' },
      ],
    },
    {
      id: 'prj-cuisine-annecy',
      title: 'Cuisine en chêne massif',
      category: 'Cuisines',
      city: 'Annecy',
      year: 2025,
      description: 'Cuisine ouverte avec îlot, plan de travail en chêne huilé.',
      photos: [{ url: lambertFile('projects/cuisine.webp'), role: null }],
    },
    {
      id: 'prj-dressing-seynod',
      title: 'Dressing sous pente',
      category: 'Dressings',
      city: 'Seynod',
      year: 2024,
      description: 'Dressing de chambre parentale sous une pente de toit.',
      photos: [{ url: lambertFile('projects/dressing.webp'), role: null }],
    },
  ],
}

const claire: RequestListItem = {
  id: 'req-0142',
  reference: 'DEV-2026-0142',
  workType: 'Agencement et dressing',
  commune: 'Seynod',
  name: 'Claire Martin',
  status: 'new',
  createdAt: '2026-12-07T09:28:00.000Z',
  unread: true,
  photoCount: 2,
}

const requestItems: RequestListItem[] = [
  claire,
  {
    id: 'req-0141',
    reference: 'DEV-2026-0141',
    workType: 'Cuisines',
    commune: 'Annecy',
    name: 'Thomas Girard',
    status: 'new',
    createdAt: '2026-12-06T16:05:00.000Z',
    unread: true,
    photoCount: 0,
  },
  {
    id: 'req-0140',
    reference: 'DEV-2026-0140',
    workType: 'Escaliers',
    commune: 'Sevrier',
    name: 'Sophie Bernard',
    status: 'in_progress',
    createdAt: '2026-12-04T10:12:00.000Z',
    unread: false,
    photoCount: 3,
  },
  {
    id: 'req-0139',
    reference: 'DEV-2026-0139',
    workType: 'Cuisines',
    commune: 'Talloires',
    name: 'Lucas Petit',
    status: 'quote_sent',
    createdAt: '2026-12-02T08:40:00.000Z',
    unread: false,
    photoCount: 1,
  },
  {
    id: 'req-0138',
    reference: 'DEV-2026-0138',
    workType: 'Autre projet',
    commune: 'Annecy-le-Vieux',
    name: 'Emma Roux',
    status: 'in_progress',
    createdAt: '2026-11-28T14:30:00.000Z',
    unread: false,
    photoCount: 0,
  },
  {
    id: 'req-0137',
    reference: 'DEV-2026-0137',
    workType: 'Escaliers',
    commune: 'Thônes',
    name: 'Hugo Fontaine',
    status: 'won',
    createdAt: '2026-11-20T09:00:00.000Z',
    unread: false,
    photoCount: 2,
  },
  {
    id: 'req-0136',
    reference: 'DEV-2026-0136',
    workType: 'Dressings et placards',
    commune: 'Faverges',
    name: 'Léa Moreau',
    status: 'lost',
    createdAt: '2026-11-12T17:45:00.000Z',
    unread: false,
    photoCount: 0,
  },
]

const countsByStatus = { new: 2, in_progress: 2, quote_sent: 1, won: 1, lost: 1 }

export const requestListFixture: RequestList = {
  items: requestItems,
  total: requestItems.length,
  countsByStatus,
  unreadCount: requestItems.filter(({ unread }) => unread).length,
}

export const requestDetailFixture: RequestDetail = {
  ...claire,
  description:
    'Dressing sur mesure pour la chambre parentale, environ 3 m de long sous une pente de toit.',
  budget: '5k_10k',
  timeframe: 'within_3_months',
  timeframeDependsOnOtherWork: false,
  email: 'claire.martin@mail.example',
  phone: '06 39 98 12 34',
  contactPreference: 'phone',
  consentAt: claire.createdAt,
  photos: [
    { id: 'pho-0142-1', url: '/api/app/requests/req-0142/photos/pho-0142-1' },
    { id: 'pho-0142-2', url: '/api/app/requests/req-0142/photos/pho-0142-2' },
  ],
  notes: [
    {
      id: 'note-0142-1',
      authorName: 'Julien Lambert',
      content: 'Rappeler en fin de journée, elle travaille le matin.',
      createdAt: '2026-12-07T10:15:00.000Z',
    },
    {
      id: 'note-0142-2',
      // Its author's account was deleted: `author_id` is set to null.
      authorName: null,
      content: 'Photos reçues, prévoir le relevé sur place.',
      createdAt: '2026-12-07T11:40:00.000Z',
    },
  ],
  history: [
    {
      id: 'his-0142-1',
      previousStatus: null,
      newStatus: 'new',
      authorName: null,
      createdAt: claire.createdAt,
    },
  ],
}

export const dashboardFixture: Dashboard = {
  range: '30d',
  countsByStatus,
  conversionRate: countsByStatus.won / (countsByStatus.won + countsByStatus.lost),
  recent: requestItems.slice(0, 5),
}
