import { MediaUploader } from '@/components/media-uploader'

export const dynamic = 'force-dynamic'

export default function MediaAdmin() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Media</h1>
      <p className="text-muted mt-1 text-sm">
        Upload images to S3 and copy the Markdown to embed them in docs or posts.
      </p>
      <div className="mt-6 max-w-md">
        <MediaUploader />
      </div>
    </div>
  )
}
