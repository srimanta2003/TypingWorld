<div align="center">

<img src="https://capsule-render.vercel.app/api?type=venom&height=280&color=0:0B111A,55:0F766E,100:2DD4BF&text=TypingWorld&fontSize=72&fontColor=EDF2F7&fontAlignY=45&desc=TEST.%20IMPROVE.%20COMPETE.&descSize=20&descAlignY=66&animation=fadeIn" width="100%" alt="TypingWorld Banner" />

### The Next Generation of Typing Practice

**A smarter way to type. A better way to improve. A world to compete.**

<br>

![Platform](https://img.shields.io/badge/Platform-Web-0F766E?style=for-the-badge)
![TypeScript](https://img.shields.io/badge/TypeScript-Full--Stack-0D9488?style=for-the-badge&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-121B28?style=for-the-badge&logo=react&logoColor=2DD4BF)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle%20ORM-121B28?style=for-the-badge&logo=postgresql&logoColor=2DD4BF)
![Socket.IO](https://img.shields.io/badge/Socket.IO-Real--Time-121B28?style=for-the-badge&logo=socketdotio&logoColor=2DD4BF)
![License](https://img.shields.io/badge/License-TBD-475569?style=for-the-badge)

</div>

---

## Welcome to TypingWorld

TypingWorld is a modern full-stack typing platform that unites the strongest concepts of minimalist speed testing, intelligent weak-key practice, and competitive real-time racing into one original experience:

- **Precision Testing** — distraction-free typing tests, flexible modes, and deep theme customization.
- **Smart Practice** — weak-key tracking, per-key accuracy heatmaps, and targeted practice drills.
- **Live Competition** — real-time Socket.IO multiplayer rooms, global leaderboards, and daily UTC challenges.
- **AI Typing Coach** — backend-powered Google Gemini coaching and structured 7-day improvement plans.

> **Every keystroke matters. Every second counts. Every improvement is progress.**

---

## Explore the Experience

<table>
<tr>
<td width="50%">

### Typing Laboratory
Run 15s, 30s, 60s, 120s, or custom-duration tests across Time, Words, Quote, Paragraph, Custom Text, Punctuation, Numbers, and Advanced modes with live character highlighting and keyboard audio.

</td>
<td width="50%">

### Smart Practice
Inspect your slowest and most mistyped keys on an interactive heatmap built from real saved history, then launch targeted weak-key drills to build muscle memory.

</td>
</tr>
<tr>
<td width="50%">

### Competitive Arena
Create private friend lobbies, matchmake into public Socket.IO sprint rooms with server-validated progress, climb global leaderboards, and compete on the shared daily UTC challenge.

</td>
<td width="50%">

### Performance Intelligence
Track WPM, Raw WPM, CPM, accuracy, consistency, extra/missed errors, streaks, and historical progress with interactive Recharts visualizations.

</td>
</tr>
<tr>
<td width="50%">

### AI Typing Coach
Send only aggregated performance metrics to a secure Express backend powered by the Google Gemini API (`@google/genai`) to generate actionable feedback and 7-day training plans.

</td>
<td width="50%">

### Customization Studio
Switch between Midnight Navy dark mode and Ice-Gray light mode, choose accent palettes (Arctic Teal default plus Pro palettes), customize monospace fonts, font size, cursor style, and keyboard sound profiles.

</td>
</tr>
</table>

---

## Typing Metrics & Formulas

TypingWorld calculates every score consistently on both client and server (with safe handling for zero elapsed time and empty input):

| Metric | Formula |
|---|---|
| **WPM** | `Correct characters ÷ 5 ÷ elapsed minutes` |
| **Raw WPM** | `Total typed characters ÷ 5 ÷ elapsed minutes` |
| **CPM** | `Correct characters ÷ elapsed minutes` |
| **Accuracy** | `(Correct characters ÷ Total typed characters) × 100` |
| **Errors** | Tracks incorrect, extra, and missed characters per session |
| **Consistency** | Measures WPM stability across the duration of the test |

### Supported Durations & Modes

- **Durations:** `15s`, `30s`, `60s`, `120s`, and custom duration.
- **Modes:** Time, Words, Quote, Paragraph, Custom Text, Punctuation, Numbers, and Advanced.
- **Guest Friendly:** Visitors can take full tests, view results charts, and inspect leaderboards without signing in.

---

## Free & Pro Plans

Core typing stays free forever. Pro unlocks expanded retention, training depth, and customization.

| Feature | Free (`₹0`) | Pro (`₹149/mo` · `₹999/yr`) |
|---|:---:|:---:|
| Typing tests (15s, 30s, 60s, 120s) | Unlimited | Unlimited + custom |
| Saved result history | Last 10 sessions | Unlimited retention |
| Weak-key intelligence & drills | Basic overview | Unlimited targeted drills |
| Multiplayer races & leaderboards | Included | Included |
| Daily UTC Challenge | Included | Included |
| AI Typing Coach (Gemini) | Fair daily limit | Expanded plans & 7-day drills |
| Pro accent palettes & monospace fonts | Not included | Included |
| Pro badge & profile flair | Not included | Included |

*Payment checkout endpoints for **Razorpay** (India) and **Stripe** (international) are wired server-side with signature verification and webhook guards. Live billing activates once real provider keys are configured in the server environment.*

---

## Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8 |
| **Styling & Motion** | Tailwind CSS v4, Framer Motion, Lucide React |
| **Charts** | Recharts |
| **Backend** | Node.js, Express, TypeScript, Helmet, CORS, Zod |
| **Database & ORM** | PostgreSQL with Drizzle ORM (`drizzle-kit` / `pg`) |
| **Authentication** | Firebase Auth (Google OAuth + Email/Password) & Firebase Admin SDK |
| **Real-Time Engine** | Socket.IO (server-authoritative rooms & progress validation) |
| **AI Integration** | Google Gemini API (`@google/genai`, server-side only) |
| **Payments** | Razorpay & Stripe (server-side signature verification & webhooks) |
| **Testing** | Node.js built-in test runner (`node:test`) via `tsx` |

---

## Project Structure

```text
.
├── index.html              # HTML entry point & Google Fonts
├── server.ts               # Express API, Socket.IO server & Vite middleware
├── vite.config.ts          # Vite configuration
├── .env.example            # Required server environment variable template
└── src/
    ├── App.tsx             # Route shell & toast notifications
    ├── index.css           # Tailwind v4 theme tokens & accent palettes
    ├── types.ts            # Shared TypeScript interfaces
    ├── components/         # Navbar, TypingEngine, AuthModal, UpgradeGate
    ├── contexts/           # AppContext (auth, theme, settings, routing)
    ├── pages/              # Home, Test, Results, Practice, Multiplayer,
    │                       # Leaderboard, Daily, Coach, Pricing, Dashboard,
    │                       # Customize, Profile, Admin
    ├── db/                 # Drizzle schema, config, connection & queries
    ├── lib/                # Firebase client & Firebase Admin helpers
    ├── middleware/         # Auth, Pro & Admin guards
    ├── server/             # Gemini AI coach, payments & Socket.IO multiplayer
    └── utils/              # Typing math, word lists, sound engine & unit tests
```

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your server credentials (never commit secrets or expose private keys to client code):

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"

# Comma-separated administrator emails allowed on /admin
ADMIN_EMAILS=

# Optional: Razorpay (Indian payments — server-side only)
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

# Optional: Stripe (International payments — server-side only)
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=
STRIPE_PRICE_MONTHLY_ID=
STRIPE_PRICE_YEARLY_ID=
```

PostgreSQL connection variables (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`) and `firebase-applet-config.json` are required for full database persistence and authentication.

### 3. Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Express + Socket.IO + Vite dev server on port `3000` |
| `npm run build` | Build the production frontend into `dist/` |
| `npm run start` | Run the production server via `tsx server.ts` |
| `npm run lint` | Type-check the codebase with `tsc --noEmit` |
| `npx tsx --test src/utils/typingMath.test.ts` | Run typing scoring & validation unit tests |

---

## Development Status & Roadmap

- [x] Midnight Navy & Arctic Teal design system with dark and light themes
- [x] Typing-first homepage, bento studio showcase, and Free vs Pro matrix
- [x] Full typing test engine (8 modes, custom duration, real-time metrics, sound profiles)
- [x] Detailed results breakdown with WPM/error progression charts
- [x] Weak-key heatmap and smart practice drills
- [x] Real-time Socket.IO multiplayer arena, matchmaking, and private rooms
- [x] Global leaderboards, daily UTC challenges, achievements, and profile dashboard
- [x] Server-side Google Gemini AI Typing Coach & 7-day training plans
- [x] PostgreSQL schema (18 tables via Drizzle ORM), Firebase Auth, and protected Admin console
- [x] Server-side Razorpay & Stripe checkout/webhook handlers
- [ ] Add live Razorpay/Stripe merchant keys & production custom domain deployment
- [ ] Collect genuine community testimonials to populate homepage voice slots

---

## Contributing

Contributions from developers, designers, and typing enthusiasts are welcome.

1. Fork this repository.
2. Create your feature branch (`git checkout -b feat/your-feature`).
3. Make your changes and run `npm run lint` and `npx tsx --test src/utils/typingMath.test.ts`.
4. Commit your changes and push your branch.
5. Open a Pull Request describing what you improved.

---

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0B111A,55:0F766E,100:2DD4BF&height=130&section=footer" width="100%" alt="TypingWorld Footer" />

### TYPINGWORLD

**TEST. IMPROVE. COMPETE.**

*Your speed. Your progress. Your world.*

</div>
