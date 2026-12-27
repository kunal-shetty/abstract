# Abstract

Computer science research papers, explained in 60 seconds. Swipe through a feed of papers, read the short story, then open the full plain-language summary or the original paper.

**Live:** [abstract-lite.vercel.app](https://abstract-lite.vercel.app)

## Features

- Swipeable paper feed based on the topics and level you choose
- Short stories, full summaries and Mermaid diagrams
- Save papers to a library with Google sign-in
- Daily streaks and a count of papers understood
- Share a paper as a 1080×1920 card
- Admin page for editing papers and reviewing reports
- Installable as a PWA, with light and dark themes

## Built with

Next.js 16, React 19, TypeScript, Supabase, Mermaid

## Getting started

```bash
git clone https://github.com/kunal-shetty/abstract.git
cd abstract
npm install
```

Copy `.env.example` to `.env.local` and fill it in. Then start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server only) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `SESSION_SECRET` | Secret for signing sessions |
| `ADMIN_TOKEN` | Token for the admin page |
| `NEXT_PUBLIC_SITE_URL` | Public URL of the site |

## Project structure

| Path | Contents |
| --- | --- |
| `content/papers` | One JSON file per paper |
| `src/app` | Pages and API routes |
| `src/components` | Feed, cards, library and admin UI |
| `scripts` | Content and sync scripts |

## Syncing content

Push the papers in `content/papers` to Supabase:

```bash
npm run sync
```
