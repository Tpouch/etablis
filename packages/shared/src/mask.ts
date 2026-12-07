/**
 * Masks for the personal data a visitor types in demo mode, before it reaches the demo mailbox.
 * Masks have a fixed length, so they do not leak the length of what they hide.
 */

import { PHONE_PATTERN_SOURCE } from './fields'

const BULLET = '•'
const LONG_MASK = BULLET.repeat(5)
const SHORT_MASK = BULLET.repeat(3)

function firstChar(value: string): string {
  return Array.from(value)[0] ?? ''
}

function maskWord(word: string): string {
  return word === '' ? '' : firstChar(word) + LONG_MASK
}

/** `Claire Martin` → `C••••• M•••••` */
export function maskName(value: string): string {
  return value.split(/\s+/).filter(Boolean).map(maskWord).join(' ')
}

/**
 * `claire.martin@mail.example` → `c•••••@m•••.example`. Only the first letter of the domain and
 * its TLD stay: subdomains can name a school or an employer (`etu.univ-lyon1.fr` → `e•••.fr`).
 */
export function maskEmail(value: string): string {
  const trimmed = value.trim()
  const at = trimmed.lastIndexOf('@')
  if (at === -1) {
    return maskWord(trimmed)
  }
  const labels = trimmed.slice(at + 1).split('.')
  const maskedHost = firstChar(labels[0] ?? '') + SHORT_MASK
  const domain = labels.length > 1 ? `${maskedHost}.${labels.at(-1) ?? ''}` : maskedHost
  return `${maskWord(trimmed.slice(0, at))}@${domain}`
}

/**
 * `06 39 98 12 34` → `06 •• •• •• 34`: keeps the first two and last two digits, unless that
 * would show every digit (4 or fewer), in which case all of them are hidden.
 */
export function maskPhone(value: string): string {
  const digitCount = value.replaceAll(/\D/g, '').length
  const keepEnds = digitCount > 4
  let position = 0
  return value.replaceAll(/\d/g, (digit) => {
    const kept = keepEnds && (position < 2 || position >= digitCount - 2)
    position += 1
    return kept ? digit : BULLET
  })
}

/** `Seynod (74600)` → `S••••• (74•••)`: keeps the département of the postcode. */
export function maskCommune(value: string): string {
  const trimmed = value.trim()
  const open = trimmed.lastIndexOf('(')
  const postcode = trimmed.slice(open + 1, -1)
  if (open === -1 || !trimmed.endsWith(')') || !/^\d{2,}$/.test(postcode)) {
    return maskWord(trimmed)
  }
  const name = trimmed.slice(0, open).trim()
  return `${maskWord(name)} (${postcode.slice(0, 2)}${SHORT_MASK})`
}

// The phone numbers the forms accept, not glued to other digits.
const PHONE_IN_TEXT = new RegExp(String.raw`(?<!\d)${PHONE_PATTERN_SOURCE}(?!\d)`, 'g')

/**
 * Free text (a project description) with every email address and phone number in it masked, as
 * `maskEmail` and `maskPhone` mask a field: a visitor often writes them there too.
 */
export function maskContactsInText(value: string): string {
  return value
    .split(/(\s+)/u)
    .map(maskEmailInWord)
    .join('')
    .replaceAll(PHONE_IN_TEXT, (phone) => maskPhone(phone))
}

const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u

/**
 * A word holding an email address, masked; any other word as is. The punctuation around the
 * address (`<claire@mail.example>,`, a dot ending the sentence) stays as written.
 */
function maskEmailInWord(word: string): string {
  const chars = Array.from(word)
  const start = chars.findIndex((char) => LETTER_OR_DIGIT.test(char))
  const end = chars.findLastIndex((char) => LETTER_OR_DIGIT.test(char)) + 1
  const core = chars.slice(start, end).join('')
  const at = core.indexOf('@')
  if (start === -1 || at <= 0 || at === core.length - 1) return word
  return chars.slice(0, start).join('') + maskEmail(core) + chars.slice(end).join('')
}
