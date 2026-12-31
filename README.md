# UniLink — University Social, Academic & Matchmaking Platform

Progressive Web Application (PWA) built for **Osun State University (UNIOSUN)** connecting students across departments, faculties, and academic levels (100L–500L).

## Stack
- **Frontend:** Next.js 15 (App Router, TypeScript, Tailwind CSS)
- **Backend:** NestJS + Prisma + Socket.IO + Swagger
- **Database:** PostgreSQL (Supabase)
- **Shared Packages:** `@unilink/shared`, `@unilink/validation`

## Key Features
- Student registration, JWT auth & institutional email verification
- Cross-level student discovery (100L–500L) & real-location gate
- Weighted matchmaking engine + AI Matchmaker & mutual matching
- Real-time chat, in-app notification sounds & WebRTC Voice/Video calling
- UNIOSUN Academic Library with in-app PDF reader & 3-tab AI Study Studio (Deep Summary, Visual Concept Map & Chat with PDF)
- Study groups, communities, activity feed & admin dashboard

## Quick Start
```bash
npm install
npm run build:shared
npm run prisma:generate --workspace=backend
npm run dev:backend
npm run dev:frontend
```
