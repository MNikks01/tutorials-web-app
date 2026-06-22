# Lab 02 (Intermediate) — TypeScript Multi-Stage Build with `--target` for CI Testing

## Objectives

- Build a TypeScript Express app with a 3-stage Dockerfile
- Use `--target builder` to run tests inside Docker without building the final image
- Verify the final image contains no TypeScript source or `devDependencies`

## Steps

### Step 1: Project setup

```bash
mkdir ts-multistage-lab && cd ts-multistage-lab
cat > package.json << 'EOF'
{
  "name": "ts-multistage-lab",
  "version": "1.0.0",
  "main": "dist/server.js",
  "scripts": {
    "build": "tsc",
    "test": "node dist/test.js",
    "start": "node dist/server.js"
  },
  "dependencies": { "express": "^4.19.2" },
  "devDependencies": { "typescript": "^5.4.0", "@types/express": "^4.17.21", "@types/node": "^20.11.0" }
}
EOF
cat > tsconfig.json << 'EOF'
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true
  }
}
EOF
mkdir src
cat > src/server.js.placeholder << 'EOF'
placeholder
EOF
cat > src/server.ts << 'EOF'
import express from 'express';
const app = express();
app.get('/', (req, res) => res.json({ message: 'TypeScript multi-stage' }));
if (require.main === module) {
  app.listen(3000, () => console.log('Listening on 3000'));
}
export default app;
EOF
cat > src/test.ts << 'EOF'
// minimal "test" - real projects would use jest/vitest
import app from './server';
console.log('Test passed: app module loaded successfully');
process.exit(0);
EOF
rm src/server.js.placeholder
echo -e "node_modules\ndist" > .dockerignore
```

### Step 2: Multi-stage Dockerfile with named stages

```bash
cat > Dockerfile << 'EOF'
# ---- builder: install all deps, compile TS ----
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm install
COPY src ./src
RUN npm run build

# ---- deps: production-only node_modules ----
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# ---- final: minimal runtime image ----
FROM node:18-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
EOF
```

### Step 3: Build and test against the `builder` stage (CI pattern)

```bash
docker build --target builder -t ts-multistage-lab:builder .
docker run --rm ts-multistage-lab:builder npm test
```

### Step 4: Build the final image only after "tests pass"

```bash
docker build -t ts-multistage-lab:final .
docker images | grep ts-multistage-lab
```

### Step 5: Verify no TypeScript/source in the final image

```bash
docker run --rm ts-multistage-lab:final ls /app
docker run --rm ts-multistage-lab:final sh -c "ls /app/node_modules | grep -i typescript || echo 'typescript NOT present (correct)'"
docker run --rm ts-multistage-lab:final sh -c "[ -d /app/src ] && echo 'src present (WRONG)' || echo 'src NOT present (correct)'"
```

### Step 6: Run it

```bash
docker run -d --name ts-app -p 3000:3000 ts-multistage-lab:final
sleep 1
curl localhost:3000
```

## Expected Output

- Step 3: prints `Test passed: app module loaded successfully`
- Step 4: `ts-multistage-lab:builder` is large (~400-500MB, has TS compiler); `ts-multistage-lab:final` is small (~150-180MB)
- Step 5: confirms TypeScript and `src/` absent from final image
- Step 6: returns `{"message":"TypeScript multi-stage"}`

## Verification Checklist

- [ ] `--target builder` builds only the builder stage
- [ ] Tests run successfully against the builder stage image
- [ ] Final image excludes `typescript`, `@types/*`, and `src/`
- [ ] App runs correctly from compiled `dist/server.js`

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `tsc: not found` during build | `npm install` (not `npm ci --omit=dev`) needed in builder to get devDependencies including typescript | Confirm builder stage uses plain `npm install` (gets devDeps), only the `deps` stage uses `--omit=dev` |
| `Cannot find module 'dist/server.js'` | `tsc` didn't run or `outDir` misconfigured | Check `tsconfig.json` `outDir`/`rootDir`, confirm `RUN npm run build` succeeded (check build logs) |

## Cleanup

```bash
docker rm -f ts-app
cd .. && rm -rf ts-multistage-lab
```
