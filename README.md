# Creator Coach

Creator Coach turns real audience signals into what to post next. It reads comments and performance data from connected platforms to suggest ideas, find the best posting times, summarise audience feedback, and cut long videos into short clips.

## Features

- **Dashboard**: platforms, audience overview, recent activity, and content opportunities.
- **Idea studio**: post ideas from your niche, comments, and trends, each with evidence, an opportunity score, and a script.
- **Clip maker**: detects the strongest moments in a video with FFmpeg and exports short clips.
- **Saved ideas**: keep, pin, and revisit ideas.
- **Insights**: best posting times, comment sentiment, audience questions, and top commenters.
- **Platform pages**: per-platform stats and recent posts.
- **Sample workspace**: try the whole app with clearly labelled demo data.

YouTube and Instagram use live data through OAuth. X and LinkedIn run in demo mode.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React, TanStack Router and Start, Vite, Tailwind CSS v4, shadcn/ui, Lucide |
| Backend | Node.js, Express 5, Mongoose (MongoDB), Zod, Multer |
| AI | Google Gemini |
| Media | FFmpeg / FFprobe |
| Auth | Google and Instagram OAuth, JWT sessions, encrypted platform tokens |

## Project structure

```
CreatorCoach/
├── frontend/             React app (routes, components, src/lib/api.ts)
└── backend/
    ├── server.js         Connects to MongoDB, starts Express
    └── src/
        ├── app.js        Express app and route mounting
        ├── routes/       auth, me, dashboard, analyze, saved, insights, clips, connections
        ├── services/     AI, analysis, clips, best time, trends, comment cleaning
        ├── providers/    YouTube, Instagram, demo data
        ├── models/       User, Connection, ClipJob, SavedIdea, CacheEntry
        └── config/       env validation, database, platforms
```

## Prerequisites

- Node.js 20+
- MongoDB (local or Atlas)
- FFmpeg and FFprobe, or set `FFMPEG_PATH` and `FFPROBE_PATH`
- Google Cloud OAuth credentials (YouTube sign-in)
- A Meta app (Instagram, optional)
- A Google Gemini API key

## Getting started

### Backend

```bash
cd backend
npm install
# create backend/.env by hand, using the variables below
npm run dev
```

| Variable | Purpose |
| --- | --- |
| `NODE_ENV`, `PORT` | Environment and port (default 5000) |
| `MONGO_URI` | MongoDB connection string |
| `CLIENT_ORIGIN`, `FRONTEND_URL` | Allowed frontend origin and post-login redirect |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google sign-in |
| `YOUTUBE_REDIRECT_URI` | YouTube connection callback |
| `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET`, `INSTAGRAM_REDIRECT_URI` | Instagram connection |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Session tokens |
| `ENCRYPTION_KEY` | 64 hex characters, encrypts stored platform tokens |
| `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODEL` | AI settings |
| `FFMPEG_PATH`, `FFPROBE_PATH` | Optional, if FFmpeg is not on `PATH` |

Generate an encryption key:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Frontend

```bash
cd frontend
npm ci
npm run dev
```

Copy `frontend/.env.example` to `frontend/.env` and set:

```
VITE_API_URL=http://localhost:5000
```

Open the URL Vite prints (usually `http://localhost:5173`), or choose **Explore a sample workspace** on the login page to use the app without a backend.

## Scripts

| Location | Command | Does |
| --- | --- | --- |
| backend | `npm run dev` / `npm start` | Start the API (auto-reload / plain) |
| frontend | `npm run dev` | Vite dev server |
| frontend | `npm run build` | Production build |
| frontend | `npm run lint` | ESLint |
| frontend | `npm run test` | Vitest, single run |
| frontend | `npm run format` | Prettier |

## Security

- Never commit `.env` files. Rotate any secret that was shared or committed.
- Changing `ENCRYPTION_KEY` makes existing stored connections unreadable.
- Uploaded clips are stored on the server. *(Confirm the per-user ownership before publishing.)*

## Contributing

1. Branch from `main`.
2. Keep all backend calls in `frontend/src/lib/api.ts`.
3. Show demo numbers only with the demo label.
4. Run `npm run lint` and `npm run build` in `frontend` before opening a PR.

## License

The backend is marked ISC in `package.json`. Add a `LICENSE` file and update this section.
