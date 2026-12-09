import { and, eq, isNotNull, lt, or } from 'drizzle-orm'
import { demoInstance } from '../db/schema'
import type { AppDeps } from '../deps'

/** `last_seen_at` moves at most this often: most requests then write nothing. */
const LAST_SEEN_PRECISION_MS = 60 * 1000

/**
 * The visitor used their demo: it is neither left (whatever the page-close signal said, as it also
 * fires on the way to the showcase site) nor idle. One update by primary key, which matches no row
 * unless `left_at` is set or `last_seen_at` is over a minute old.
 */
export async function recordDemoActivity(
  deps: Pick<AppDeps, 'db' | 'now'>,
  instanceId: string,
): Promise<void> {
  const now = deps.now()
  await deps.db
    .update(demoInstance)
    .set({ leftAt: null, lastSeenAt: now })
    .where(
      and(
        eq(demoInstance.id, instanceId),
        or(
          isNotNull(demoInstance.leftAt),
          lt(demoInstance.lastSeenAt, new Date(now.getTime() - LAST_SEEN_PRECISION_MS)),
        ),
      ),
    )
}
