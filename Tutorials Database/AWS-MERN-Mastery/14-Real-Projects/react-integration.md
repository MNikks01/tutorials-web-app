# Module 14 — Real Projects: React Integration

## Shared React Patterns (All Projects)

### Cognito Auth Hook

```jsx
// src/hooks/useAuth.js — used across all projects
import { useState, useEffect, createContext, useContext } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser]     = useState(null);
  const [token, setToken]   = useState(() => localStorage.getItem('access_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Validate stored token (Cognito JWTs include expiry)
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        if (payload.exp * 1000 > Date.now()) {
          setUser({ sub: payload.sub, email: payload.email, ...payload });
        } else {
          // Token expired — clear and redirect to login
          localStorage.removeItem('access_token');
          setToken(null);
        }
      } catch {
        localStorage.removeItem('access_token');
        setToken(null);
      }
    }
    setLoading(false);
  }, [token]);

  const login = (accessToken) => {
    localStorage.setItem('access_token', accessToken);
    setToken(accessToken);
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
```

---

## Project 01: Blog Platform React

```jsx
// src/pages/NewPost.jsx
import { useState }     from 'react';
import { useMutation }  from '@tanstack/react-query';
import api              from '../lib/api';

export default function NewPost() {
  const [title, setTitle]       = useState('');
  const [content, setContent]   = useState('');
  const [imageFile, setImage]   = useState(null);
  const [imageUrl, setImageUrl] = useState(null);

  // Upload image first, then create post
  const uploadMutation = useMutation({
    mutationFn: async (file) => {
      const form = new FormData();
      form.append('image', file);
      const { data } = await api.post('/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.url;   // CDN URL of processed WebP
    },
    onSuccess: (url) => setImageUrl(url),
  });

  const postMutation = useMutation({
    mutationFn: (data) => api.post('/posts', data).then(r => r.data),
    onSuccess: (post) => window.location.href = `/posts/${post.slug}`,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    let coverImage = imageUrl;
    if (imageFile && !imageUrl) {
      coverImage = await uploadMutation.mutateAsync(imageFile);
    }
    postMutation.mutate({ title, content, coverImage });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto p-6 space-y-4">
      <input
        value={title}
        onChange={e => setTitle(e.target.value)}
        placeholder="Post title"
        className="w-full text-2xl font-bold border-b pb-2 outline-none"
        required
      />

      {/* Image upload with preview */}
      <div>
        <input type="file" accept="image/*" onChange={e => setImage(e.target.files[0])} />
        {imageFile && !imageUrl && (
          <button type="button" onClick={() => uploadMutation.mutate(imageFile)}
            className="ml-2 text-sm text-blue-600">
            {uploadMutation.isPending ? 'Uploading...' : 'Upload image'}
          </button>
        )}
        {imageUrl && <img src={imageUrl} alt="Cover" className="mt-2 h-32 object-cover rounded" />}
      </div>

      <textarea
        value={content}
        onChange={e => setContent(e.target.value)}
        placeholder="Write in Markdown..."
        rows={15}
        className="w-full border rounded p-3 font-mono text-sm"
        required
      />

      <button type="submit" disabled={postMutation.isPending}
        className="px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50">
        {postMutation.isPending ? 'Publishing...' : 'Publish post'}
      </button>

      {postMutation.isError && (
        <p className="text-red-600 text-sm">{postMutation.error.message}</p>
      )}
    </form>
  );
}
```

---

## Project 02: E-Commerce Cart

```jsx
// src/components/Cart.jsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';

export default function Cart() {
  const qc = useQueryClient();

  const { data: cart = [] } = useQuery({
    queryKey: ['cart'],
    queryFn:  () => api.get('/cart').then(r => r.data),
  });

  const removeMutation = useMutation({
    mutationFn: (productId) => api.delete(`/cart/${productId}`),
    onMutate: async (productId) => {
      // Optimistic update — remove from UI immediately
      await qc.cancelQueries({ queryKey: ['cart'] });
      const prev = qc.getQueryData(['cart']);
      qc.setQueryData(['cart'], old => old.filter(i => i.productId !== productId));
      return { prev };
    },
    onError: (err, vars, ctx) => {
      qc.setQueryData(['cart'], ctx.prev);  // Rollback on error
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['cart'] }),
  });

  const checkoutMutation = useMutation({
    mutationFn: () => api.post('/orders', { items: cart }).then(r => r.data),
    onSuccess: (order) => {
      qc.invalidateQueries({ queryKey: ['cart'] });
      alert(`Order placed! ID: ${order.orderId}`);
    },
  });

  const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return (
    <div className="max-w-md">
      <h2 className="text-lg font-semibold mb-4">Cart ({cart.length} items)</h2>
      {cart.map(item => (
        <div key={item.productId} className="flex justify-between items-center py-2 border-b">
          <div>
            <p className="font-medium">{item.productName}</p>
            <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
          </div>
          <div className="flex items-center gap-3">
            <span>${(item.price * item.quantity).toFixed(2)}</span>
            <button onClick={() => removeMutation.mutate(item.productId)}
              className="text-red-500 text-sm hover:text-red-700">Remove</button>
          </div>
        </div>
      ))}
      <div className="mt-4 flex justify-between font-semibold">
        <span>Total</span>
        <span>${total.toFixed(2)}</span>
      </div>
      <button onClick={() => checkoutMutation.mutate()}
        disabled={!cart.length || checkoutMutation.isPending}
        className="w-full mt-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50">
        {checkoutMutation.isPending ? 'Placing order...' : 'Place order'}
      </button>
    </div>
  );
}
```

---

## Project 04: File Sharing Upload Component

```jsx
// src/components/FileUpload.jsx
import { useState, useRef } from 'react';
import api from '../lib/api';

export default function FileUpload({ onUploadComplete }) {
  const [status, setStatus]   = useState('idle');  // idle | presigning | uploading | confirming | done | error
  const [progress, setProgress] = useState(0);
  const inputRef = useRef();

  async function handleFile(file) {
    try {
      // Step 1: Get presigned URL from backend
      setStatus('presigning');
      const { data: { fileId, uploadUrl } } = await api.post('/files/presign', {
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
      });

      // Step 2: Upload DIRECTLY to S3 (not through backend)
      setStatus('uploading');
      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.upload.onprogress = (e) => setProgress(Math.round(e.loaded / e.total * 100));
        xhr.onload = () => xhr.status === 200 ? resolve() : reject(new Error(`S3 error ${xhr.status}`));
        xhr.onerror = () => reject(new Error('Upload failed'));
        xhr.open('PUT', uploadUrl);
        xhr.setRequestHeader('Content-Type', file.type);
        xhr.send(file);
      });

      // Step 3: Tell backend to confirm the upload
      setStatus('confirming');
      const { data } = await api.post(`/files/${fileId}/confirm`);

      setStatus('done');
      onUploadComplete?.(data);
    } catch (err) {
      setStatus('error');
      console.error('Upload failed:', err);
    }
  }

  const statusLabels = {
    idle:       'Drop file or click to upload',
    presigning: 'Preparing upload...',
    uploading:  `Uploading... ${progress}%`,
    confirming: 'Finalizing...',
    done:       'Upload complete!',
    error:      'Upload failed. Try again.',
  };

  return (
    <div
      className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-blue-500"
      onClick={() => inputRef.current?.click()}
      onDrop={e => { e.preventDefault(); handleFile(e.dataTransfer.files[0]); }}
      onDragOver={e => e.preventDefault()}
    >
      <input ref={inputRef} type="file" className="hidden"
        onChange={e => handleFile(e.target.files[0])} />

      <p className="text-gray-600">{statusLabels[status]}</p>

      {status === 'uploading' && (
        <div className="mt-3 bg-gray-200 rounded-full h-2">
          <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
    </div>
  );
}
```
