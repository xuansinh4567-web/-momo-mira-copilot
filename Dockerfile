# ============================================================================
# MoMo MIRA — Full-Stack Dockerfile (FE + BE /api/* trong 1 container)
# Sử dụng Next.js standalone output (đã bật sẵn trong next.config.ts)
# ============================================================================

FROM node:20-alpine AS base
WORKDIR /app

# --- Stage 1: Cài dependencies (tận dụng Docker layer cache) ---
FROM base AS deps
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci

# --- Stage 2: Build Next.js Full-Stack (FE + BE API routes) ---
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# Cho phép truyền biến NEXT_PUBLIC_* lúc build nếu cần
ARG NEXT_PUBLIC_SUPABASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=""
ARG NEXT_PUBLIC_USE_MOCK="false"
ARG NEXT_PUBLIC_MIRA_DEBUG="false"
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_USE_MOCK=$NEXT_PUBLIC_USE_MOCK
ENV NEXT_PUBLIC_MIRA_DEBUG=$NEXT_PUBLIC_MIRA_DEBUG

RUN npm run build

# --- Stage 3: Runtime siêu nhẹ (~120MB, khởi động < 1 giây) ---
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3001

CMD ["node", "server.js"]
