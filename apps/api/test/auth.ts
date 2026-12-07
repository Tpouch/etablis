/** The `Cookie` request header a browser sends back after these `Set-Cookie` headers. */
export function cookieHeader(setCookie: string | string[] | undefined): string {
  const values = typeof setCookie === 'string' ? [setCookie] : (setCookie ?? [])
  return values.map((value) => value.split(';')[0]).join('; ')
}
