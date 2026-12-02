# Creator Coach

> Turn audience comments and social trends into your next piece of content.

Creator Coach is a web app that helps creators decide what to make next. It analyzes audience comments, tracks trends, finds gaps against competitors and helps turn content into clips.

## The Problem

Viewers often say what they want in the comments, and trends move fast. Reading, researching and planning all of that by hand takes time away from creating.

## Features

- **Comment analysis**: studies audience comments to understand what viewers want
- **AI content ideas**: suggests new ideas based on that analysis
- **Clip maker**: creates short clips
- **Competitor gap analysis**: highlights topics and opportunities you may be missing
- **Social media trends**: shows what is trending across social platforms and handles
- **Insights**: a dedicated view for understanding your content
- **Saved ideas**: keep ideas and return to them later

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Routing | TanStack Router |
| Styling | Tailwind CSS |
| Backend | Node.js, Express |
| Auth | Google OAuth 2.0, JWT |
| Data | YouTube API |
| AI | Google Gemini |

## How It Works

```text
Sign in
   |
Fetch content and comments
   |
Analyze comments, trends and competitor gaps
   |
Get new content ideas
   |
Save ideas and make clips
```

## Getting Started

### Prerequisites

- Node.js and npm
- Google OAuth credentials with the YouTube Data API enabled
- A Gemini API key

### Installation

```bash
git clone https://github.com/keshavmishrasde/CreatorCoach.git
cd CreatorCoach
```

**Backend**

```bash
cd backend
npm install
npm start
```

**Frontend** (in a second terminal)

```bash
cd frontend
npm install
npm run dev
```

### Environment Variables

Create `backend/.env` with your own values:

```env
PORT=5000
GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REDIRECT_URI=your_redirect_uri
JWT_SECRET=your_jwt_secret
GEMINI_API_KEY=your_gemini_api_key
```

## Author

**Keshav Mishra**
