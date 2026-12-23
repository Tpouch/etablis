'use client'

import { budgetSchema, contactPreferenceSchema, timeframeSchema } from '@etabli/shared/enums'
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { z } from 'zod'

/** A stored value of the wrong shape counts as not answered. */
function lenient<Schema extends z.ZodType>(schema: Schema, notAnswered: z.output<Schema>) {
  return schema.catch(notAnswered)
}

const typedText = lenient(z.string(), '')

/**
 * What the visitor has answered so far, complete or not: the steps validate it with the shared
 * schemas.
 */
const quoteDraftSchema = z.object({
  /** `null` for "Autre projet", `undefined` while nothing is chosen. */
  serviceId: lenient(z.string().nullable().optional(), undefined),
  description: typedText,
  commune: typedText,
  /** The photos stay in memory: their number tells, after a reload, that some were lost. */
  photoCount: lenient(z.int().min(0), 0),
  budget: lenient(budgetSchema.optional(), undefined),
  timeframe: lenient(timeframeSchema.optional(), undefined),
  timeframeDependsOnOtherWork: lenient(z.boolean(), false),
  name: typedText,
  email: typedText,
  phone: typedText,
  contactPreference: lenient(contactPreferenceSchema.optional(), undefined),
})
export type QuoteDraft = z.infer<typeof quoteDraftSchema>

export const EMPTY_DRAFT: QuoteDraft = quoteDraftSchema.parse({})

export function draftKey(slug: string): string {
  return `etabli:devis:${slug}`
}

const listeners = new Set<() => void>()
/** Drafts the browser refused to store (storage blocked or full): kept for this page only. */
const unsaved = new Map<string, string>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function read(key: string): string {
  const kept = unsaved.get(key)
  if (kept !== undefined) return kept
  try {
    return sessionStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

function write(key: string, value: string): void {
  try {
    if (value === '') sessionStorage.removeItem(key)
    else sessionStorage.setItem(key, value)
    unsaved.delete(key)
  } catch {
    unsaved.set(key, value)
  }
  for (const listener of listeners) listener()
}

function parseDraft(stored: string): QuoteDraft {
  try {
    return quoteDraftSchema.safeParse(JSON.parse(stored)).data ?? EMPTY_DRAFT
  } catch {
    return EMPTY_DRAFT
  }
}

/**
 * The draft of a site's quote form, kept in `sessionStorage`: it survives a reload, not the tab.
 * `ready` is false on the server and while hydrating, when the stored draft is not known yet.
 */
export function useQuoteDraft(slug: string) {
  const key = draftKey(slug)
  const stored = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  )
  const draft = useMemo(() => parseDraft(stored ?? ''), [stored])
  const update = useCallback(
    (patch: Partial<QuoteDraft>) => {
      write(key, JSON.stringify({ ...parseDraft(read(key)), ...patch }))
    },
    [key],
  )
  const clear = useCallback(() => {
    write(key, '')
  }, [key])
  return { draft, ready: stored !== null, update, clear }
}
