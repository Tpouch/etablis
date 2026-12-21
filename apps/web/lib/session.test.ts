// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { z } from 'zod'

import { ApiError } from './api'
import { getWorkspaceSession, workspaceGet, workspaceSend } from './session'

const WEB_ORIGIN = 'https://etabli.devgoblin.fr'
const COOKIE = 'etabli.session=abc'

const incoming = vi.hoisted(() => ({ headers: new Headers() }))
vi.mock('next/headers', () => ({ headers: () => Promise.resolve(incoming.headers) }))
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT ${path}`)
  },
}))

const user = { id: 'user-1', name: 'Julien Lambert', email: 'julien@lambert.example' }
const lambert = {
  id: 'org-lambert',
  name: 'Menuiserie Lambert',
  slug: 'menuiserie-lambert',
  trade: 'Menuisier',
  city: 'Annecy',
  demoInstanceId: null,
}
const morel = { ...lambert, id: 'org-morel', name: 'Morel Paysage', slug: 'morel-paysage' }

let fetchMock: Mock<typeof fetch>

/** Answers each API path with a status and a JSON body. */
function answer(routes: Record<string, [status: number, body: unknown]>) {
  fetchMock.mockImplementation((input) => {
    const { pathname } = new URL(input as string)
    const route = routes[pathname]
    if (route === undefined) throw new Error(`Unexpected request to ${pathname}`)
    return Promise.resolve(Response.json(route[1], { status: route[0] }))
  })
}

function answerSession(activeOrganizationId: string | null, organizations: unknown[]) {
  answer({
    '/api/auth/get-session': [200, { user, session: { activeOrganizationId } }],
    '/api/auth/organization/list': [200, organizations],
  })
}

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('PUBLIC_ORIGIN', WEB_ORIGIN)
  incoming.headers = new Headers({
    cookie: COOKIE,
    origin: WEB_ORIGIN,
    'x-forwarded-for': '203.0.113.7',
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function expectPrivateRequests() {
  expect(fetchMock).toHaveBeenCalled()
  for (const [, init] of fetchMock.mock.calls) {
    const headers = new Headers(init?.headers)
    expect(headers.get('cookie')).toBe(COOKIE)
    expect(headers.get('x-forwarded-for')).toBe('203.0.113.7')
    expect(init?.cache).toBe('no-store')
  }
}

describe('getWorkspaceSession', () => {
  it('reads the user and their organizations with the visitor cookie, uncached', async () => {
    answerSession('org-morel', [lambert, morel])

    await expect(getWorkspaceSession()).resolves.toEqual({
      user,
      activeOrganization: morel,
      organizations: [lambert, morel],
    })
    expectPrivateRequests()
  })

  it('returns null on 401', async () => {
    answer({
      '/api/auth/get-session': [401, { message: 'Unauthorized' }],
      '/api/auth/organization/list': [401, { message: 'Unauthorized' }],
    })

    await expect(getWorkspaceSession()).resolves.toBeNull()
  })

  it('returns null when Better Auth knows no session: it answers 200 and null', async () => {
    answer({
      '/api/auth/get-session': [200, null],
      '/api/auth/organization/list': [401, { message: 'Unauthorized' }],
    })

    await expect(getWorkspaceSession()).resolves.toBeNull()
  })

  it.each([null, 'org-of-someone-else'])(
    'has no active organization when the session holds %s',
    async (activeOrganizationId) => {
      answerSession(activeOrganizationId, [lambert])

      await expect(getWorkspaceSession()).resolves.toMatchObject({
        activeOrganization: null,
        organizations: [lambert],
      })
    },
  )

  it('does not take an API failure for a missing session', async () => {
    answer({
      '/api/auth/get-session': [500, {}],
      '/api/auth/organization/list': [500, {}],
    })

    await expect(getWorkspaceSession()).rejects.toBeInstanceOf(ApiError)
  })
})

describe('workspaceGet and workspaceSend', () => {
  const schema = z.object({ ok: z.boolean() })
  const get = () => workspaceGet('/api/app/dashboard', schema)

  it('forward the cookie and skip every cache', async () => {
    answer({ '/api/app/dashboard': [200, { ok: true }] })

    await expect(get()).resolves.toEqual({ ok: true })
    await expect(workspaceSend('POST', '/api/app/dashboard', { a: 1 }, schema)).resolves.toEqual({
      ok: true,
    })
    expectPrivateRequests()
    expect(fetchMock.mock.lastCall?.[1]).toMatchObject({ method: 'POST', body: '{"a":1}' })
  })

  it('lead to the login page once the session has expired', async () => {
    answer({ '/api/app/dashboard': [401, { error: 'unauthenticated' }] })

    await expect(get()).rejects.toThrow('REDIRECT /app/connexion')
  })

  it('lead to the choice of a business when none is active', async () => {
    answer({ '/api/app/dashboard': [403, { error: 'no_active_organization' }] })

    await expect(get()).rejects.toThrow('REDIRECT /app/entreprise')
  })

  it('pass any other error on', async () => {
    answer({ '/api/app/dashboard': [403, { error: 'bad_origin' }] })

    await expect(get()).rejects.toMatchObject({ status: 403 })
  })
})
