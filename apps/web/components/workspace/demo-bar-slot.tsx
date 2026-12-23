import type { WorkspaceOrganization } from '../../lib/session'
import { DemoBar } from './demo-bar'
import { isDemo } from './sidebar'

/** The place of the demo session bar, above the whole workspace. Empty outside a demo. */
export function DemoBarSlot({ active }: Readonly<{ active: WorkspaceOrganization }>) {
  return isDemo(active) ? <DemoBar /> : null
}
