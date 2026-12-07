import { describe, expect, it } from 'vitest'
import { testEnv } from '../../test/app'
import { getTestDb } from '../../test/db'
import { CLIENT_IP_HEADER, createAuth } from './auth'

const env = testEnv()
const auth = createAuth(getTestDb(), env)

function call(path: string, method = 'POST'): Promise<Response> {
  return auth.handler(
    new Request(`${env.PUBLIC_ORIGIN}/api/auth${path}`, {
      method,
      headers: { 'content-type': 'application/json', origin: env.PUBLIC_ORIGIN },
      body: method === 'GET' ? undefined : '{}',
    }),
  )
}

describe('createAuth', () => {
  it.each([
    '/sign-up/email',
    '/organization/create',
    '/organization/update',
    '/organization/delete',
    '/organization/check-slug',
    '/organization/get-organization',
    '/organization/invite-member',
    '/organization/accept-invitation',
    '/organization/reject-invitation',
    '/organization/cancel-invitation',
    '/organization/get-invitation',
    '/organization/list-invitations',
    '/organization/list-user-invitations',
    '/organization/add-member',
    '/organization/remove-member',
    '/organization/update-member-role',
    '/organization/list-members',
    '/organization/get-active-member',
    '/organization/get-active-member-role',
    '/organization/has-permission',
    '/organization/leave',
    '/organization/create-team',
    '/organization/update-team',
    '/organization/remove-team',
    '/organization/list-teams',
    '/organization/set-active-team',
    '/organization/list-user-teams',
    '/organization/list-team-members',
    '/organization/add-team-member',
    '/organization/remove-team-member',
    '/organization/create-role',
    '/organization/update-role',
    '/organization/delete-role',
    '/organization/list-roles',
    '/organization/get-role',
  ])('answers 404 on %s', async (path) => {
    expect((await call(path, 'GET')).status).toBe(404)
    expect((await call(path, 'POST')).status).toBe(404)
  })

  it.each(['/organization/create/', '//organization/create', '/Organization/create'])(
    'answers 404 on the variant %s',
    async (path) => {
      expect((await call(path)).status).toBe(404)
    },
  )

  it.each([
    ['/organization/set-active', 'POST'],
    ['/organization/list', 'GET'],
    ['/organization/get-full-organization', 'GET'],
  ])('keeps %s, which asks for a session', async (path, method) => {
    expect((await call(path, method)).status).toBe(401)
  })

  it('reads the client IP only from the header the API sets', () => {
    expect(auth.options.advanced.ipAddress.ipAddressHeaders).toEqual([CLIENT_IP_HEADER])
  })
})
