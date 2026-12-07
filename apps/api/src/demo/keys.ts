import { randomInt } from 'node:crypto'

// RFC 4648 base32, lowercased: no 0, 1, 8 or 9, which read like letters in a subdomain.
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567'
const LENGTH = 6

/**
 * Key of a new demo instance, as in `menuiserie-lambert--<key>`. It only tells instances apart:
 * it is public (in the showcase subdomain and the mail tag), so it never grants access.
 */
export function generateDemoKey(): string {
  return Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')
}
