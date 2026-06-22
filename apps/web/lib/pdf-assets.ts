import manifest from './pdf-assets.generated.json'

export interface PdfAsset {
  id: string
  title: string
  filename: string
  collection: string
  collectionName: string
  docSlug: string
  s3Key: string
  bytes: number
}

const assets = (manifest as { assets: PdfAsset[] }).assets

/** PDFs attached to a course (Doc slug == collection slug). */
export function getPdfsForDoc(docSlug: string): PdfAsset[] {
  return assets.filter((a) => a.docSlug === docSlug)
}

export function getPdfById(id: string): PdfAsset | undefined {
  return assets.find((a) => a.id === id)
}
