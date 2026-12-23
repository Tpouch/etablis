import { NBSP } from '@etabli/shared/labels'
import {
  formatNames,
  MAX_PHOTO_BYTES,
  MAX_QUOTE_PHOTOS,
  PHOTO_MIME_TYPES,
} from '@etabli/shared/quote-request'
import { useState } from 'react'

import { Upload } from '../ui/upload'
import { StepFrame, type StepProps } from './step-frame'

const ACCEPTED_TYPES: ReadonlySet<string> = new Set(PHOTO_MIME_TYPES)
const MAX_PHOTO_MB = MAX_PHOTO_BYTES / (1024 * 1024)

function refusal(file: File): string | undefined {
  if (!ACCEPTED_TYPES.has(file.type)) {
    return `${file.name} n'est pas une photo ${formatNames(PHOTO_MIME_TYPES)}.`
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return `${file.name} dépasse ${String(MAX_PHOTO_MB)}${NBSP}Mo.`
  }
  return undefined
}

/** The photos the API would take, and why any other was left out. */
function sortPhotos(files: File[]): { accepted: File[]; error: string | undefined } {
  const accepted = files.filter((file) => refusal(file) === undefined)
  const reasons = files.flatMap((file) => refusal(file) ?? [])
  if (accepted.length > MAX_QUOTE_PHOTOS) {
    reasons.push(`Vous pouvez joindre ${String(MAX_QUOTE_PHOTOS)} photos au plus.`)
  }
  return {
    accepted: accepted.slice(0, MAX_QUOTE_PHOTOS),
    error: reasons.length > 0 ? reasons.join(' ') : undefined,
  }
}

type StepPhotosProps = Pick<StepProps, 'onContinue' | 'onBack'> & {
  photos: File[]
  onPhotosChange: (photos: File[]) => void
}

/** Step 3, optional. A photo that cannot be sent is refused as soon as it is picked. */
export function StepPhotos({
  photos,
  onPhotosChange,
  onContinue,
  onBack,
}: Readonly<StepPhotosProps>) {
  const [error, setError] = useState<string>()
  return (
    <StepFrame
      step={3}
      title={`Avez-vous des photos${NBSP}?`}
      lead={`Facultatif${NBSP}: quelques photos de la pièce ou de l'existant aident à préparer la visite.`}
      onBack={onBack}
      onSkip={onContinue}
      onSubmit={onContinue}
    >
      <Upload
        files={photos}
        onChange={(files) => {
          const sorted = sortPhotos(files)
          setError(sorted.error)
          onPhotosChange(sorted.accepted)
        }}
        error={error}
      />
    </StepFrame>
  )
}
