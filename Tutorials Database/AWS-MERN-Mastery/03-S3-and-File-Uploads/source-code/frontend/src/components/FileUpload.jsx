/**
 * FileUpload Component — Direct S3 Upload via Presigned URL
 * Module 03: S3 & File Uploads
 *
 * Features:
 * - Drag & drop + click to upload
 * - Progress bar during upload
 * - File type and size validation
 * - Direct upload to S3 (browser → S3, bypasses server)
 * - Preview for images
 */

import { useState, useRef, useCallback } from 'react';
import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const FileUpload = ({
  category = 'image',
  userId,
  onUploadComplete,
  onError,
  accept = 'image/*',
  maxSizeMB = 5,
  label = 'Upload File',
}) => {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const maxSizeBytes = maxSizeMB * 1024 * 1024;

  // ============================================================
  // Validation
  // ============================================================

  const validateFile = (selectedFile) => {
    if (!selectedFile) return 'Please select a file';
    if (selectedFile.size > maxSizeBytes) {
      return `File size exceeds ${maxSizeMB}MB limit (current: ${(selectedFile.size / 1024 / 1024).toFixed(1)}MB)`;
    }
    if (category === 'image' && !selectedFile.type.startsWith('image/')) {
      return 'Please select an image file';
    }
    return null;
  };

  // ============================================================
  // File Selection
  // ============================================================

  const handleFileSelect = useCallback((selectedFile) => {
    setError(null);
    setSuccess(false);

    const validationError = validateFile(selectedFile);
    if (validationError) {
      setError(validationError);
      return;
    }

    setFile(selectedFile);

    // Generate preview for images
    if (selectedFile.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => setPreview(e.target.result);
      reader.readAsDataURL(selectedFile);
    } else {
      setPreview(null);
    }
  }, [maxSizeBytes, category]);

  // ============================================================
  // Upload Logic
  // ============================================================

  const uploadToS3 = async () => {
    if (!file) return;

    setUploading(true);
    setProgress(0);
    setError(null);

    try {
      // Step 1: Get presigned URL from your server
      const token = localStorage.getItem('authToken');
      const { data: presignData } = await axios.post(
        `${API_BASE}/api/uploads/presign`,
        {
          filename: file.name,
          contentType: file.type,
          category,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const { presignedUrl, key, publicUrl } = presignData;

      // Step 2: Upload directly to S3 using presigned URL
      await axios.put(presignedUrl, file, {
        headers: {
          'Content-Type': file.type,
        },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          setProgress(percent);
        },
      });

      // Step 3: Notify server that upload is complete (optional)
      await axios.post(
        `${API_BASE}/api/uploads/confirm`,
        { key, category, filename: file.name, size: file.size },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setSuccess(true);
      setProgress(100);

      // Callback with upload result
      onUploadComplete?.({
        key,
        url: publicUrl,
        filename: file.name,
        size: file.size,
        contentType: file.type,
      });

    } catch (err) {
      const message = err.response?.data?.error || err.message || 'Upload failed';
      setError(message);
      onError?.(message);
    } finally {
      setUploading(false);
    }
  };

  // ============================================================
  // Drag & Drop Handlers
  // ============================================================

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) handleFileSelect(droppedFile);
  }, [handleFileSelect]);

  const handleInputChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) handleFileSelect(selectedFile);
  };

  // ============================================================
  // Render
  // ============================================================

  return (
    <div className="file-upload-container" style={{ maxWidth: '500px' }}>
      {/* Drop Zone */}
      <div
        className={`drop-zone ${isDragging ? 'dragging' : ''} ${error ? 'error' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        style={{
          border: `2px dashed ${isDragging ? '#0066cc' : error ? '#cc0000' : '#cccccc'}`,
          borderRadius: '8px',
          padding: '40px',
          textAlign: 'center',
          cursor: 'pointer',
          background: isDragging ? '#f0f8ff' : '#fafafa',
          transition: 'all 0.2s',
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={accept}
          onChange={handleInputChange}
          style={{ display: 'none' }}
        />

        {/* Preview */}
        {preview && (
          <img
            src={preview}
            alt="Preview"
            style={{
              maxWidth: '200px',
              maxHeight: '200px',
              marginBottom: '16px',
              borderRadius: '4px',
              objectFit: 'cover',
            }}
          />
        )}

        {/* Instructions */}
        {!file ? (
          <div>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>📁</div>
            <p style={{ margin: 0, fontWeight: 'bold' }}>{label}</p>
            <p style={{ margin: '8px 0 0', color: '#666', fontSize: '14px' }}>
              Drag & drop or click to select
            </p>
            <p style={{ margin: '4px 0 0', color: '#999', fontSize: '12px' }}>
              Max size: {maxSizeMB}MB
            </p>
          </div>
        ) : (
          <div>
            <p style={{ margin: 0, fontWeight: 'bold' }}>{file.name}</p>
            <p style={{ margin: '4px 0 0', color: '#666', fontSize: '14px' }}>
              {(file.size / 1024).toFixed(1)} KB
            </p>
          </div>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div style={{ color: '#cc0000', fontSize: '14px', marginTop: '8px' }}>
          ⚠️ {error}
        </div>
      )}

      {/* Progress Bar */}
      {uploading && (
        <div style={{ marginTop: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
            <span style={{ fontSize: '14px' }}>Uploading...</span>
            <span style={{ fontSize: '14px' }}>{progress}%</span>
          </div>
          <div style={{
            width: '100%',
            height: '8px',
            background: '#e0e0e0',
            borderRadius: '4px',
            overflow: 'hidden',
          }}>
            <div style={{
              width: `${progress}%`,
              height: '100%',
              background: '#0066cc',
              borderRadius: '4px',
              transition: 'width 0.3s ease',
            }} />
          </div>
        </div>
      )}

      {/* Success Message */}
      {success && !uploading && (
        <div style={{ color: '#006600', fontSize: '14px', marginTop: '8px' }}>
          ✅ Upload complete!
        </div>
      )}

      {/* Upload Button */}
      <button
        onClick={uploadToS3}
        disabled={!file || uploading || success}
        style={{
          marginTop: '16px',
          width: '100%',
          padding: '12px',
          background: !file || uploading || success ? '#cccccc' : '#0066cc',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          fontSize: '16px',
          cursor: !file || uploading || success ? 'not-allowed' : 'pointer',
          transition: 'background 0.2s',
        }}
      >
        {uploading ? `Uploading ${progress}%...` : success ? '✅ Uploaded' : 'Upload'}
      </button>

      {/* Reset Button */}
      {(file || success) && !uploading && (
        <button
          onClick={() => {
            setFile(null);
            setPreview(null);
            setSuccess(false);
            setError(null);
            setProgress(0);
            if (fileInputRef.current) fileInputRef.current.value = '';
          }}
          style={{
            marginTop: '8px',
            width: '100%',
            padding: '8px',
            background: 'transparent',
            color: '#666',
            border: '1px solid #ccc',
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          Upload Another File
        </button>
      )}
    </div>
  );
};

export default FileUpload;
