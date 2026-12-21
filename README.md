# NexusAI

Cross-platform AI roleplay chat, character manager, memory store, and image gallery built with **Expo (React Native)**, **Expo Router**, and **Supabase**.

## Features

- **Roleplay Chats (`app/(tabs)/index.tsx`, `app/chat/[id].tsx`)** — Create conversations with custom or template personas, switch AI models per chat, apply chat style modes (`Ролевой`, `Творческий`, `Чат`, `Анализ`), regenerate replies (synced with Supabase), copy messages, and save facts into memory.
- **Custom Roles (`app/(tabs)/roles.tsx`, `app/create-role.tsx`)** — Build personas with emoji, accent color, custom uploaded avatars (up to 5 MB), system prompts, and AI prompt optimization. Avatars are automatically analyzed for visual self-awareness.
- **Image Generation & Gallery (`app/(tabs)/gallery.tsx`)** — Trigger image generation directly from chat (e.g., `нарисуй ...`, `draw me a ...`, `/image ...`), browse generated images with pagination, and assign any gallery image as a character avatar and chat wallpaper.
- **Global AI Memory (`app/(tabs)/memory.tsx`)** — Store facts injected into the system prompt across conversations.
- **Supabase Edge Functions (`supabase/functions/`)** — `ai-chat` and `ai-image-gen` proxy requests to OpenRouter (or legacy OnSpace AI) with shared validation, timeouts, key rotation, optional JWT enforcement, and Storage uploads.

## Project Structure

```text
app/                  Expo Router screens (tabs, chat/[id], create-role, +not-found)
components/ui/        Reusable UI components (MessageBubble, ChatListItem, RoleCard)
constants/theme.ts    Dark theme palette, spacing, radii, typography, shadows
contexts/             RoleContext and ChatContext state management
hooks/                useRoles, useChats context hooks
services/             dbService, aiService, storageService
supabase/
  config.toml         Supabase CLI config
  migrations/         Initial Postgres schema & Storage bucket definitions
  functions/          Deno Edge Functions (_shared, ai-chat, ai-image-gen)
template/             OnSpace SDK helpers (Supabase client, Web/Native alert modal, unused auth templates)
__tests__/            Vitest unit tests
```

## Prerequisites

- Node.js 22+
- `pnpm` 9+ (`pnpm-lock.yaml` is the repository lockfile)
- Supabase project (for live backend data and Edge Functions)

## Getting Started

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase project values:

```bash
cp .env.example .env
```

Never commit `.env` or any real API keys/tokens.

### 3. Set Up Supabase Backend

Apply the schema migration and configure Edge Function secrets:

```bash
supabase db push
supabase secrets set OPENROUTER_API_KEYS=your-key-1,your-key-2 APP_URL=https://your-app.example.com APP_NAME=NexusAI
supabase functions deploy ai-chat
supabase functions deploy ai-image-gen
```

**Production security checklist:**
1. Enable Supabase Auth in the client (see `template/auth/`) and add `user_id` columns + per-user RLS policies in `supabase/migrations/`.
2. Set `REQUIRE_AUTH=true` in Edge Function secrets and `verify_jwt = true` in `supabase/config.toml`.
3. Configure `ALLOWED_ORIGINS` and `AI_ALLOWED_MODELS` in Edge Function secrets.

### 4. Run the App

```bash
pnpm start       # Start Expo dev server
pnpm web         # Launch web preview
pnpm android     # Launch Android emulator
pnpm ios         # Launch iOS simulator
```

## Verification Commands

```bash
pnpm typecheck   # TypeScript strict check
pnpm lint        # ESLint (Expo config)
pnpm test        # Vitest unit tests
```

## Main Dependencies

From `package.json`:

- Expo: `~53.0.9`
- Expo Router: `~5.0.7`
- React Native: `0.79.3`
- React: `19.0.0`
- `@supabase/supabase-js`: `^2.50.0`
- TypeScript: `~5.8.3`
- ESLint: `^9.25.0`
- Vitest: `^3.2.4`

## Contributing

1. Fork or clone this repository.
2. Create a feature branch (`git checkout -b feat/your-change`).
3. Commit your changes (`git commit -m "Describe your change"`).
4. Push the branch (`git push origin feat/your-change`).
5. Open a Pull Request.

## License

This project is private (`"private": true`).
