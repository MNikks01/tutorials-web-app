'use client'

import { useState } from 'react'
import { createMediaUpload } from '@/lib/media-actions'

export function MediaUploader() {
  const [status, setStatus] = useState<string>('')
  const [publicUrl, setPublicUrl] = useState<string>('')

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setStatus('Requesting upload…')
    setPublicUrl('')

    const presigned = await createMediaUpload(file.name, file.type)
    if ('error' in presigned) {
      setStatus(presigned.error)
      return
    }

    setStatus('Uploading…')
    const res = await fetch(presigned.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    })
    if (!res.ok) {
      setStatus('Upload failed.')
      return
    }
    setStatus('Uploaded ✓')
    setPublicUrl(presigned.publicUrl)
  }

  return (
    <div className="border-border rounded-lg border p-4">
      <label htmlFor="media" className="text-sm font-medium">
        Upload image
      </label>
      <input
        id="media"
        type="file"
        accept="image/*"
        onChange={onChange}
        className="mt-2 block text-sm"
      />
      {status ? <p className="text-muted mt-2 text-sm">{status}</p> : null}
      {publicUrl ? (
        <p className="mt-2 text-sm">
          Markdown:{' '}
          <code className="bg-surface rounded px-1 py-0.5 text-xs">![alt]({publicUrl})</code>
        </p>
      ) : null}
    </div>
  )
}
