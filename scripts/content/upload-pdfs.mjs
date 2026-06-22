#!/usr/bin/env node
// Upload the dataset's PDFs to object storage (MinIO/S3) and write an importable manifest.
//
//   cd packages/database && set -a && . ../../.env && set +a \
//     && pnpm exec tsx ../../scripts/content/upload-pdfs.mjs
//   # or:  pnpm content:upload-pdfs
//
// Reads content/registry.json (pdfs[]), uploads each PDF under downloads/pdf/<collection>/…,
// and writes apps/web/lib/pdf-assets.generated.json so the web app can offer gated downloads.
// Source PDFs in `Tutorials Database/` are read-only.

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureBucket, uploadObject } from '../../apps/web/lib/storage.ts'
import { slugify } from './lib/extract.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const MANIFEST = path.join(ROOT, 'apps', 'web', 'lib', 'pdf-assets.generated.json')

async function main() {
  const registry = JSON.parse(
    await fs.readFile(path.join(ROOT, 'content', 'registry.json'), 'utf8'),
  )
  const pdfs = registry.pdfs ?? []
  if (pdfs.length === 0) {
    console.warn('No PDFs in registry. Run ingest.mjs first.')
    return
  }

  await ensureBucket()

  const assets = []
  for (const pdf of pdfs) {
    const collectionSlug = slugify(pdf.collectionName)
    const filename = pdf.source.split('/').pop()
    const key = `downloads/pdf/${collectionSlug}/${slugify(filename.replace(/\.pdf$/i, ''))}.pdf`
    const body = await fs.readFile(path.join(ROOT, pdf.source))
    await uploadObject(key, body, 'application/pdf')

    assets.push({
      id: pdf.id,
      title: pdf.title,
      filename,
      collection: pdf.collection,
      collectionName: pdf.collectionName,
      // Doc this PDF belongs to (collection slug == Doc slug from the importer). Null for
      // PDF-only collections that have no course page.
      docSlug: collectionSlug,
      s3Key: key,
      bytes: body.length,
    })
    process.stdout.write(`\r  uploaded ${assets.length}/${pdfs.length}`)
  }
  process.stdout.write('\n')

  await fs.writeFile(MANIFEST, JSON.stringify({ count: assets.length, assets }, null, 2) + '\n')
  console.log(`✅ Uploaded ${assets.length} PDFs; wrote ${path.relative(ROOT, MANIFEST)}`)
}

main().catch((e) => {
  console.error('PDF upload failed:', e)
  process.exit(1)
})
