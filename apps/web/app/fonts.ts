import { Bricolage_Grotesque, Geist, Geist_Mono } from 'next/font/google'

/** Display face: the giant hero name, section titles and Heading/L. The opsz axis follows the size. */
export const display = Bricolage_Grotesque({
  subsets: ['latin'],
  axes: ['opsz'],
  variable: '--font-bricolage',
})

/** UI and body text. */
export const sans = Geist({
  subsets: ['latin'],
  variable: '--font-geist',
})

/** Only for genuine data: request references and amounts. */
export const mono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  preload: false,
})

/** The classes that declare the three font variables, set once on `<html>`. */
export const fontVariables = `${display.variable} ${sans.variable} ${mono.variable}`
