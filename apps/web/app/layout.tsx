import type { Metadata } from 'next'

import { fontVariables } from './fonts'
import './globals.css'

export const metadata: Metadata = {
  title: 'Établi',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="fr" className={fontVariables}>
      <body>{children}</body>
    </html>
  )
}
