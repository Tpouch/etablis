import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'

// Registered by app.ts under /api. Routes land with their own task.
const routes: FastifyPluginCallbackZod = (_app, _options, done) => {
  done()
}

export default routes
