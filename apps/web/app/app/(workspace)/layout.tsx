import { redirect } from 'next/navigation'

import { AppBar } from '../../../components/workspace/app-bar'
import { DemoBarSlot } from '../../../components/workspace/demo-bar-slot'
import { Sidebar } from '../../../components/workspace/sidebar'
import { TabBar } from '../../../components/workspace/tab-bar'
import { getInbox } from '../../../lib/inbox'
import { CHOOSE_ORGANIZATION_PATH, getWorkspaceSession, LOGIN_PATH } from '../../../lib/session'

/** The shell of the workspace, for a signed-in user with an active business. */
export default async function WorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const session = await getWorkspaceSession()
  if (session === null) redirect(LOGIN_PATH)
  const { user, activeOrganization, organizations } = session
  if (activeOrganization === null) redirect(CHOOSE_ORGANIZATION_PATH)
  const unreadCount = (await getInbox())?.unreadCount ?? 0

  return (
    <>
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:absolute focus:z-30 focus:bg-elevated focus:p-3"
      >
        Aller au contenu
      </a>
      <DemoBarSlot active={activeOrganization} />
      <div className="relative lg:flex">
        <Sidebar
          user={user}
          active={activeOrganization}
          organizations={organizations}
          unreadCount={unreadCount}
        />
        <AppBar active={activeOrganization} organizations={organizations} />
        <main
          id="contenu"
          className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-3 pb-28 lg:gap-8 lg:px-12 lg:pt-10 lg:pb-16"
        >
          {children}
        </main>
      </div>
      <TabBar unreadCount={unreadCount} />
    </>
  )
}
