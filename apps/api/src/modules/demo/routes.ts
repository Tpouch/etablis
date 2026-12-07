import type { FastifyPluginCallbackZod } from '@fastify/type-provider-zod'
import { startSweeper, sweepInstances } from '../../demo/sweeper'

// Registered by app.ts under /api.
const routes: FastifyPluginCallbackZod = (app, _options, done) => {
  const { deps } = app

  // In the API process: the sweeps are small and V1 runs a single API container.
  if (deps.env.DEMO_SWEEP_ENABLED) {
    let stop: (() => Promise<void>) | undefined
    app.addHook('onReady', (hookDone) => {
      stop = startSweeper(
        () => sweepInstances(deps),
        (error) => {
          app.log.error({ err: error }, 'Demo sweep failed')
        },
      )
      hookDone()
    })
    // Waits for a running sweep, so it never writes to a closed database pool.
    app.addHook('onClose', async () => {
      await stop?.()
    })
  }

  done()
}

export default routes
