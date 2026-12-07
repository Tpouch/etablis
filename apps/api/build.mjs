// Bundles the API for production (see docs/adr/0001). `@etabli/*` workspace packages ship
// TypeScript source, so they are inlined; every other dependency stays external and is
// installed next to the bundle (`pnpm install --prod` in the Docker image).
// devDependencies the code imports are inlined too: better-auth is one, because the lockfile
// gives it optional peers from the rest of the workspace (next, react, vitest) that would
// otherwise be installed in the image.
import { cp, readFile, rm } from 'node:fs/promises'
import { build } from 'esbuild'

const { dependencies } = JSON.parse(
  await readFile(new URL('package.json', import.meta.url), 'utf8'),
)

// From scratch, so nothing removed from the sources (a photo) lingers in the output.
await rm('dist', { recursive: true, force: true })

await build({
  entryPoints: [
    'src/server.ts',
    'src/db/migrate-cli.ts',
    // The seed of the template businesses, run in production as `node dist/seed/run.js`.
    { in: 'seed/run.ts', out: 'seed/run' },
  ],
  // Keeps the src/ layout (dist/db/migrate-cli.js), so `../../drizzle` in migrate.ts still
  // resolves to the package's drizzle/ folder.
  outbase: 'src',
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: Object.keys(dependencies).filter((name) => !name.startsWith('@etabli/')),
  logLevel: 'info',
})

// The seed reads its photos from the folder next to its entry point (seed/run.ts).
await cp('seed/photos', 'dist/seed/photos', { recursive: true })
