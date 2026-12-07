import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { fromNodeHeaders } from 'better-auth/node'
import { CLIENT_IP_HEADER } from '../../auth/auth'

/**
 * Better Auth's own endpoints under /api/auth, mounted as its Fastify guide
 * shows: the request is rebuilt as a Fetch `Request` and the `Response` copied
 * back. Better Auth checks the origin of state-changing requests itself.
 */
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  app.route({
    method: ['GET', 'POST'],
    url: '/auth/*',
    // Better Auth documents its own endpoints; one catch-all says nothing useful.
    schema: { hide: true },
    async handler(request, reply) {
      const { auth, env } = app.deps
      const headers = fromNodeHeaders(request.headers)
      // Better Auth reads the client IP (rate limits, sessions) from this header
      // alone. Overwrite whatever the client sent with the IP Fastify resolved
      // through TRUST_PROXY.
      headers.set(CLIENT_IP_HEADER, request.ip)
      // The body is serialized again below, so the incoming length no longer applies.
      headers.delete('content-length')
      const response = await auth.handler(
        new Request(new URL(request.url, env.PUBLIC_ORIGIN), {
          method: request.method,
          headers,
          body: request.body == null ? undefined : JSON.stringify(request.body),
        }),
      )

      reply.status(response.status)
      response.headers.forEach((value, key) => {
        if (key !== 'set-cookie') reply.header(key, value)
      })
      const cookies = response.headers.getSetCookie()
      if (cookies.length > 0) reply.header('set-cookie', cookies)
      return reply.send(response.body ? await response.text() : null)
    },
  })
  done()
}

export default routes
