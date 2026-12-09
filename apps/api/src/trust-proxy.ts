import { compile } from '@fastify/proxy-addr'

/** Whether `address`, `hop` steps away from the API (0: the socket), is a trusted proxy. */
export type TrustProxy = (address: string, hop: number) => boolean

/**
 * `TRUST_PROXY` (comma-separated IPs, CIDRs or proxy-addr names) as a trust function. Fastify's
 * `trustProxy` is built with it too, so a route and `request.ip` cannot disagree on who is trusted.
 */
export function compileTrustProxy(value: string): TrustProxy {
  return compile(value.split(',').map((entry) => entry.trim()))
}
