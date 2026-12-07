// Bundles the API for production (see docs/adr/0001). `@etabli/*` workspace packages ship
// TypeScript source, so they are inlined; every other dependency stays external and is
// installed next to the bundle (`pnpm install --prod` in the Docker image).
// devDependencies the code imports are inlined too: better-auth is one, because the lockfile
// gives it optional peers from the rest of the workspace (next, react, vitest) that would
// otherwise be installed in the image.
import { readFile } from 'node:fs/promises'
import { build } from 'esbuild'

const { dependencies } = JSON.parse(
  await readFile(new URL('package.json', import.meta.url), 'utf8'),
)

await build({
  entryPoints: ['src/server.ts', 'src/db/migrate-cli.ts'],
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
