import type { Project } from '@etabli/shared/project'
import { siteViewFixture } from '@etabli/shared/fixtures'
import type { SiteEdit } from '@etabli/shared/site'

const { organization, settings, services, projects } = siteViewFixture
const { name, shortName, trade, city } = organization

/** Test data shaped like the workspace's API answers, from the shared showcase fixture. */
export const siteEditFixture: SiteEdit = {
  settings: { ...settings, profile: { name, shortName, trade, city } },
  services: services.map((service) => ({ ...service, visible: true })),
}

export const projectsFixture: Project[] = projects.map((project, position) => ({
  ...project,
  position,
  published: position > 0,
  photos: project.photos.map((photo, index) => ({
    ...photo,
    id: `${project.id}-photo-${String(index)}`,
  })),
}))

/** Lambert, active in the workspace. */
export const sessionFixture = {
  user: { id: 'user-1', name: 'Julien Lambert', email: 'julien@lambert.example' },
  activeOrganization: { id: 'org-lambert', name, slug: organization.slug, trade, city },
  organizations: [],
}

/** What Next throws to redirect, as `unstable_rethrow` recognises it. */
export const redirectError = Object.assign(new Error('NEXT_REDIRECT'), {
  digest: 'NEXT_REDIRECT;push;/app/connexion;307;',
})
