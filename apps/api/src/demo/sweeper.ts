import { and, isNotNull, isNull, lt, or } from 'drizzle-orm'
import { demoInstance } from '../db/schema'
import type { AppDeps } from '../deps'
import { destroyInstance } from './destroy-instance'

const MINUTE = 60 * 1000
/**
 * How long a closed page waits before its instance goes. Closing the workspace tab also fires when
 * the visitor follows a link to their showcase site, so only a lasting silence means they left.
 */
export const LEFT_GRACE_MS = 15 * MINUTE
/** The pause between the end of a sweep and the start of the next one. */
export const SWEEP_INTERVAL_MS = 5 * MINUTE

/**
 * Destroys the instances past their 72 hours, those whose page was closed more than
 * `LEFT_GRACE_MS` ago without coming back, and those nobody used for `DEMO_IDLE_MINUTES`.
 * It also finishes the purge of ended instances whose files,
 * mails or cached pages could not all be deleted. Returns how many instances it completed. One
 * failure does not stop the others; the failures are thrown together at the end, and the next
 * sweep retries them.
 */
export async function sweepInstances(
  deps: Pick<AppDeps, 'env' | 'db' | 'storage' | 'mailArchive' | 'revalidator' | 'now'>,
): Promise<number> {
  const now = deps.now()
  const ago = (ms: number) => new Date(now.getTime() - ms)
  const due = await deps.db
    .select({ id: demoInstance.id })
    .from(demoInstance)
    .where(
      or(
        and(
          isNull(demoInstance.endedAt),
          or(
            lt(demoInstance.expiresAt, now),
            lt(demoInstance.leftAt, ago(LEFT_GRACE_MS)),
            lt(demoInstance.lastSeenAt, ago(deps.env.DEMO_IDLE_MINUTES * MINUTE)),
          ),
        ),
        and(isNotNull(demoInstance.endedAt), isNull(demoInstance.purgedAt)),
      ),
    )

  let completed = 0
  const errors: unknown[] = []
  for (const { id } of due) {
    try {
      await destroyInstance(deps, id)
      completed += 1
    } catch (error) {
      errors.push(error)
    }
  }
  if (errors.length > 0) {
    throw new AggregateError(
      errors,
      `${String(errors.length)} demo instances could not be destroyed`,
    )
  }
  return completed
}

/**
 * Runs `sweep` `SWEEP_INTERVAL_MS` after the previous one ended, so two sweeps never overlap,
 * and reports failures to `onError`. Returns `stop`, which resolves once the running sweep, if
 * any, has ended.
 */
export function startSweeper(
  sweep: () => Promise<unknown>,
  onError: (error: unknown) => void,
): () => Promise<void> {
  let stopped = false
  let timer: NodeJS.Timeout | undefined
  let running: Promise<void> = Promise.resolve()

  const schedule = () => {
    timer = setTimeout(() => {
      running = sweep()
        .then(() => undefined, onError)
        .finally(() => {
          if (!stopped) schedule()
        })
    }, SWEEP_INTERVAL_MS)
  }
  schedule()

  return async () => {
    stopped = true
    clearTimeout(timer)
    await running
  }
}
