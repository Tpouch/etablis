/** Where the code shown on "Sous le capot" comes from, in the repository. */
export const ISOLATION_SAMPLE_FILE = 'apps/api/src/modules/requests/queries.ts'

/** The query behind the inbox, copied from that file: a test fails when the two differ. */
export const ISOLATION_SAMPLE = `  const rows = await db
    .select(listItemColumns(db))
    .from(quoteRequest)
    .where(and(eq(quoteRequest.organizationId, organizationId), options.where))
    .orderBy(desc(quoteRequest.createdAt), desc(quoteRequest.id))`
