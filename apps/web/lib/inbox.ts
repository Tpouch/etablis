import { requestListSchema } from '@etabli/shared/requests'
import { cache } from 'react'

import { workspaceGet } from './session'

/** The unfiltered inbox, read once per render: its counts cover every request of the business. */
export const getInbox = cache(() => workspaceGet('/api/app/requests', requestListSchema))
