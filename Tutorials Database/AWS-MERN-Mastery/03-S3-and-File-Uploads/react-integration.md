# Module 03: S3 & File Uploads — React Integration

## 1. File Upload Hook

```javascript
// src/hooks/useFileUpload.js
import { useState, useCallback } from 'react';
import axios from 'axios';
import apiClient from '../api/client';

export function useFileUpload() {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  const upload = useCallback(async (file, options = {}) => {
    const { folder = 'general', onSuccess } = options;
    setUploading(true);
    setProgress(0);
    setError(null);

    try {
      // Step 1: Get presigned URL from your API
      const { data: { uploadUrl, key, publicUrl } } = await apiClient.post('/api/uploads/presign', {
        fileName: file.name,
        contentType: file.type,
        fileSize: file.size,
        folder,
      });

      // Step 2: Upload directly to S3
      await axios.put(uploadUrl, file, {
        headers: { 'Content-Type': file.type },
        onUploadProgress: (e) => {
          setProgress(Math.round((e.loaded / e.total) * 100));
        },
      });

      // Step 3: Confirm upload with your API
      const { data: { file: savedFile } } = await apiClient.post('/api/uploads/confirm', {
        key,
        fileName: file.name,
        fileSize: file.size,
      });

      setProgress(100);
      onSuccess?.(savedFile);
      return savedFile;
    } catch (err) {
      const message = err.response?.data?.error || err.message || 'Upload failed';
      setError(message);
      throw new Error(message);
    } finally {
      setUploading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setProgress(0);
    setError(null);
  }, []);

  return { upload, uploading, progress, error, reset };
}
```

## 2. Drag-and-Drop Upload Component

```jsx
// src/components/FileUploadZone.jsx
import { useState, useRef, useCallback } from 'react';
import { useFileUpload } from '../hooks/useFileUpload';

const ACCEPTED_TYPES = {
  'image/*': ['jpg', 'jpeg', 'png', 'webp', 'gif'],
  'application/pdf': ['pdf'],
};

const MAX_SIZE_MB = 50;

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FileUploadZone({ onUploaded, folder = 'general', accept = 'image/*' }) {
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const inputRef = useRef(null);
  const { upload, uploading, progress, error, reset } = useFileUpload();

  const validateFile = (file) => {
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      return `File too large. Max ${MAX_SIZE_MB}MB`;
    }
    return null;
  };

  const handleFile = useCallback((file) => {
    const validationError = validateFile(file);
    if (validationError) {
      alert(validationError);
      return;
    }

    setSelectedFile(file);
    reset();

    // Image preview
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target.result);
      reader.readAsDataURL(file);
    } else {
      setPreview(null);
    }
  }, [reset]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleUpload = async () => {
    if (!selectedFile) return;
    try {
      const result = await upload(selectedFile, { folder });
      onUploaded?.(result);
      setSelectedFile(null);
      setPreview(null);
    } catch {
      // Error is already set in hook
    }
  };

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
          dragging ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => e.target.files[0] && handleFile(e.target.files[0])}
        />

        {preview ? (
          <img src={preview} alt="Preview" className="max-h-48 mx-auto rounded-lg object-contain" />
        ) : (
          <div className="text-gray-500">
            <svg className="mx-auto h-12 w-12 text-gray-400 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="font-medium">Drop a file here or click to browse</p>
            <p className="text-sm mt-1">Images, PDF up to {MAX_SIZE_MB}MB</p>
          </div>
        )}
      </div>

      {/* File info */}
      {selectedFile && (
        <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
          <div className="text-sm">
            <p className="font-medium text-gray-700">{selectedFile.name}</p>
            <p className="text-gray-500">{formatBytes(selectedFile.size)}</p>
          </div>
          <button onClick={() => { setSelectedFile(null); setPreview(null); reset(); }}
            className="text-gray-400 hover:text-gray-600">✕</button>
        </div>
      )}

      {/* Progress bar */}
      {uploading && (
        <div className="space-y-1">
          <div className="flex justify-between text-sm text-gray-600">
            <span>Uploading…</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg">{error}</p>
      )}

      {/* Upload button */}
      {selectedFile && !uploading && (
        <button
          onClick={handleUpload}
          className="w-full bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700"
        >
          Upload File
        </button>
      )}
    </div>
  );
}
```

## 3. File List Component

```jsx
// src/components/FileList.jsx
import { useState, useEffect } from 'react';
import apiClient from '../api/client';

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FileList({ refreshTrigger }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/api/uploads/my-files')
      .then(res => setFiles(res.data.files))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [refreshTrigger]);

  const deleteFile = async (fileId) => {
    if (!window.confirm('Delete this file?')) return;
    await apiClient.delete(`/api/uploads/${fileId}`);
    setFiles(prev => prev.filter(f => f._id !== fileId));
  };

  if (loading) return <div className="animate-pulse h-32 bg-gray-100 rounded-lg" />;

  return (
    <div className="space-y-2">
      {files.length === 0 && <p className="text-gray-500 text-center py-8">No files uploaded yet</p>}
      {files.map(file => (
        <div key={file._id} className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50">
          {/* Thumbnail for images */}
          {file.publicUrl && (
            <img src={file.publicUrl} alt={file.originalName}
              className="w-12 h-12 object-cover rounded flex-shrink-0"
              onError={e => { e.target.style.display = 'none'; }}
            />
          )}
          <div className="flex-1 min-w-0">
            <p className="font-medium text-gray-800 truncate">{file.originalName}</p>
            <p className="text-sm text-gray-500">{formatBytes(file.fileSize)}</p>
          </div>
          <div className="flex gap-2">
            <a href={file.downloadUrl} download={file.originalName}
              className="text-sm text-blue-600 hover:underline">
              Download
            </a>
            <button onClick={() => deleteFile(file._id)}
              className="text-sm text-red-500 hover:text-red-700">
              Delete
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
```

## 4. Avatar Upload Component

```jsx
// src/components/AvatarUpload.jsx
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';

export default function AvatarUpload() {
  const { user, refreshUser } = useAuth();
  const [uploading, setUploading] = useState(false);

  const handleChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image must be under 5MB');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('avatar', file);

    try {
      await apiClient.post('/api/users/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await refreshUser(); // Update user context with new avatar
    } catch {
      alert('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <label className="relative cursor-pointer group">
      <img
        src={user?.avatar || `https://ui-avatars.com/api/?name=${user?.name}`}
        alt="Avatar"
        className="w-20 h-20 rounded-full object-cover"
      />
      <div className="absolute inset-0 bg-black bg-opacity-40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="text-white text-xs">{uploading ? '…' : 'Change'}</span>
      </div>
      <input type="file" accept="image/*" className="hidden" onChange={handleChange} disabled={uploading} />
    </label>
  );
}
```
