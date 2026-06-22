# Module 14 — Real Projects: Solutions

## Exercise 1: Blog Tag Filtering

```javascript
// Backend: add tag filter to GET /api/posts
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const { tag, page = 1, limit = 10 } = req.query;
    const query = { status: 'published' };

    if (tag) query.tags = { $in: [tag.toLowerCase()] };

    const [posts, total] = await Promise.all([
      Post.find(query)
        .select('-content')
        .sort({ publishedAt: -1 })
        .skip((page - 1) * limit)
        .limit(parseInt(limit))
        .lean(),
      Post.countDocuments(query),
    ]);

    res.json({ posts, total, page: parseInt(page), pages: Math.ceil(total / limit) });
  } catch (err) { next(err); }
});
```

```jsx
// Frontend: tag filter component
function TagFilter({ selectedTag, onTagSelect }) {
  const { data: tags } = useQuery({
    queryKey: ['tags'],
    queryFn:  () => api.get('/tags').then(r => r.data),  // Add /tags route
  });

  return (
    <div className="flex flex-wrap gap-2 mb-4">
      <button
        onClick={() => onTagSelect(null)}
        className={`px-3 py-1 rounded-full text-sm ${!selectedTag ? 'bg-blue-600 text-white' : 'bg-gray-100'}`}
      >
        All
      </button>
      {tags?.map(tag => (
        <button key={tag} onClick={() => onTagSelect(tag)}
          className={`px-3 py-1 rounded-full text-sm ${selectedTag === tag ? 'bg-blue-600 text-white' : 'bg-gray-100'}`}>
          #{tag}
        </button>
      ))}
    </div>
  );
}

// In the posts page:
const [selectedTag, setSelectedTag] = useState(null);
const { data } = useQuery({
  queryKey: ['posts', { tag: selectedTag }],   // Auto-refetches on tag change
  queryFn:  () => api.get('/posts', { params: { tag: selectedTag } }).then(r => r.data),
});
```

---

## Exercise 2: Product Search with Dynamic Filters

```javascript
// Dynamic WHERE clause builder
router.get('/', async (req, res, next) => {
  try {
    const { search, minPrice, maxPrice, sort = 'newest', page = 1, limit = 20 } = req.query;

    let where   = 'WHERE stock > 0';
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      where += ` AND (name ILIKE $${params.length} OR description ILIKE $${params.length})`;
    }

    if (minPrice) {
      params.push(parseFloat(minPrice));
      where += ` AND price >= $${params.length}`;
    }

    if (maxPrice) {
      params.push(parseFloat(maxPrice));
      where += ` AND price <= $${params.length}`;
    }

    const ORDER_MAP = {
      price_asc:  'price ASC',
      price_desc: 'price DESC',
      newest:     'created_at DESC',
    };
    const orderBy = ORDER_MAP[sort] || 'created_at DESC';

    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const { rows: products } = await db.query(
      `SELECT id, name, description, price, stock FROM products ${where}
       ORDER BY ${orderBy} LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    // Count query (without LIMIT/OFFSET)
    const { rows: [{ count }] } = await db.query(
      `SELECT COUNT(*) FROM products ${where}`,
      params.slice(0, -2)
    );

    res.json({ products, total: parseInt(count), page: parseInt(page) });
  } catch (err) { next(err); }
});
```

---

## Exercise 3: Typing Indicators

```javascript
// Backend Socket.io handler
const typingUsers = new Map();   // roomId → Set of { userId, userName }

socket.on('typing:start', (roomId) => {
  if (!typingUsers.has(roomId)) typingUsers.set(roomId, new Set());
  typingUsers.get(roomId).add(socket.userId);

  // Broadcast to room except sender
  socket.to(roomId).emit('user:typing', {
    userId:   socket.userId,
    userName: socket.userName,
  });
});

socket.on('typing:stop', (roomId) => {
  typingUsers.get(roomId)?.delete(socket.userId);
  socket.to(roomId).emit('user:stopped-typing', { userId: socket.userId });
});

socket.on('disconnect', () => {
  // Clean up typing state for all rooms
  for (const [roomId, users] of typingUsers) {
    if (users.has(socket.userId)) {
      users.delete(socket.userId);
      io.to(roomId).emit('user:stopped-typing', { userId: socket.userId });
    }
  }
});
```

```jsx
// Frontend: useDebounce hook
function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

// In chat component:
const [inputValue, setInputValue] = useState('');
const debouncedInput = useDebounce(inputValue, 3000);

useEffect(() => {
  if (debouncedInput !== inputValue) {
    socket.emit('typing:stop', roomId);
  }
}, [debouncedInput]);

const handleChange = (e) => {
  setInputValue(e.target.value);
  socket.emit('typing:start', roomId);
};
```

---

## Exercise 5: Invitation Email — Rollback Strategy

The correct approach: create Cognito user first. If SES fails, the member exists in Cognito (they can still log in; you can resend the email manually). Don't roll back a successful Cognito user creation because of an email delivery failure.

```javascript
// POST /api/members/invite handler
try {
  // 1. Create in Cognito (primary action)
  await cognito.send(new AdminCreateUserCommand({ ... }));

  // 2. Insert DB record
  const { rows: [member] } = await req.scopedQuery(
    'INSERT INTO members ... RETURNING *', [...]
  );

  // 3. Send email (best-effort — don't rollback on failure)
  try {
    await ses.send(new SendEmailCommand({
      Source: 'noreply@yourapp.com',
      Destination: { ToAddresses: [email] },
      Message: {
        Subject: { Data: `You've been invited to ${tenant.name}` },
        Body: {
          Text: { Data: `Log in at https://app.example.com\nTemporary password will be sent separately by Cognito.` }
        }
      }
    }));
  } catch (emailErr) {
    // Log but don't fail the request
    console.error(JSON.stringify({ level: 'WARN', message: 'Invitation email failed', email, error: emailErr.message }));
  }

  res.status(201).json(member);
} catch (err) {
  // Cognito or DB failed — this is a hard failure
  next(err);
}
```
