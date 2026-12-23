'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/**
 * Opening a request marks it as read on the server. The unread count of the shell, which a
 * navigation does not render again, and the inbox kept for the Back button still say otherwise:
 * refresh them once.
 */
export function RefreshOnOpen() {
  const router = useRouter()
  useEffect(() => {
    router.refresh()
  }, [router])
  return null
}
