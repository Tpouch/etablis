export type PhotoCredit = {
  /** The seed photo, in `apps/api/seed/photos`. */
  file: string
  author: string
  authorUrl: string
  /** Its Unsplash id. */
  photo: string
  photoUrl: string
}

/** The seed photo, its author, their Unsplash handle and the photo's Unsplash id. */
const CREDITS = [
  ['apres-escalier.jpg', 'r t', 'ryo_t', 'DG1V-Cor1Es'],
  ['avant-escalier.jpg', 'Olek Buzunov', 'olek_bznv_photo', 'zspbOMBiGhc'],
  ['bibliotheque.jpg', 'Pickawood', 'pickawood', 'JzrpTIuooFc'],
  ['client-combles.jpg', 'Josh Lemmon', 'wolfie_website', 'g-xMuyN4Rfk'],
  ['client-combles-2.jpg', 'Josh Lemmon', 'wolfie_website', 'H9t46IHIHt4'],
  ['cuisine-chene.jpg', 'Brad Chapman', 'brad_chapman', '8fd0resdtBk'],
  ['dressing.jpg', 'Point3D Commercial Imaging Ltd.', '3dottawa', 'byvgIjwDVz0'],
  ['hero-atelier.jpg', 'HENG YIN', 'maple_yin', 'KKY0GrQPqVo'],
  ['ilot.jpg', 'David Marquez', 'mark_ez_estudio', '_Nr1dN_zanY'],
  ['morel-allee.jpg', 'Declan Sun', 'declansun', 'gmyQShe40CA'],
  ['morel-jardin.jpg', 'FRAEM GmbH', 'fraem', 'XetPrcHCzZg'],
  ['morel-muret.jpg', 'Kelly Hardwick', 'khardwick', 'LceDUcAb9nE'],
  ['morel-rocaille.jpg', 'Craig Thomas', 'craigthomas', '12DILvP68ak'],
  ['morel-terrasse.jpg', 'Cameron Smith', 'cameronsmith', '28c3pajQlyI'],
  ['porte.jpg', 'Angelica Teran', 'angelicateranp', 's2N0F50ywlk'],
  ['zone-lac.jpg', 'Aurélien Krier', 'aurel_k', 'pwyueOgekMM'],
] as const

/** The credits of `apps/api/seed/CREDITS.md`, as data. A test keeps the two in step. */
export const PHOTO_CREDITS: readonly PhotoCredit[] = CREDITS.map(
  ([file, author, handle, photo]) => ({
    file,
    author,
    authorUrl: `https://unsplash.com/@${handle}`,
    photo,
    photoUrl: `https://unsplash.com/photos/${photo}`,
  }),
)
