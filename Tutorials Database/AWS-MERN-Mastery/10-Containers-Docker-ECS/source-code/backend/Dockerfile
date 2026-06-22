# Multi-stage Dockerfile for Node.js MERN API
# Module 10: Containers — Docker & ECS Fargate

# ============================================================
# Stage 1: Dependencies
# ============================================================
FROM node:20-alpine AS deps
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install only production dependencies
# --frozen-lockfile: fail if package-lock.json is out of date
RUN npm ci --only=production --frozen-lockfile && \
    # Remove npm cache
    npm cache clean --force

# ============================================================
# Stage 2: Runtime Image
# ============================================================
FROM node:20-alpine AS runtime

# Security: Run as non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 -G nodejs

WORKDIR /app

# Copy production dependencies from deps stage
COPY --from=deps --chown=nodejs:nodejs /app/node_modules ./node_modules

# Copy application source
# .dockerignore excludes: node_modules, .env, .git, tests
COPY --chown=nodejs:nodejs . .

# Health check — used by ECS to determine if container is healthy
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD wget -qO- http://localhost:3000/health || exit 1

# Switch to non-root user
USER nodejs

# Expose port (informational — actual binding is in ECS task definition)
EXPOSE 3000

# Production startup
ENV NODE_ENV=production

CMD ["node", "server.js"]
