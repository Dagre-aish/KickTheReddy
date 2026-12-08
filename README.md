# Ragdoll Sandbox (Reddit Devvit Web)
# Reddit Link --https://www.reddit.com/r/CHIPS_N_COOKIES/s/eurLFdHzhE

An interactive **2.5D ragdoll physics sandbox game** built for **Reddit’s Devvit Web** platform using **Matter.js**, **TypeScript**, **Vite**, and **Express + Redis**.

Featuring a custom-sliced burlap Snoo ragdoll inside a perspective cardboard box arena, unlockable weapons, combo scoring, speech bubbles, achievements, and a subreddit leaderboard.

---

## Features

- **2.5D Physics & Visuals:** Articulated Matter.js ragdoll (`head`, `torso`, upper/lower arms, thighs/shins) with floor contact shadows, per-limb drop shadows, hit flashes, dizzy stars, and an ice-cube freeze overlay.
- **10 Interactive Tools:**
  - **Starter:** `🖐️ Grab` (drag & fling), `💥 Slap`, `🔫 Blaster` (hold to rapid-fire), `💣 Bomb`
  - **Unlockable (with Coins):** `🪨 Anvil` (50🪙), `⚡ Zap` (100🪙), `🔥 Flame` (150🪙), `❄️ Freeze` (200🪙), `🌪️ Tornado` (250🪙), `☢️ Nuke` (400🪙)
- **K.O. Meter & Economy:** Dealing damage fills the **K.O. METER**, triggering a K.O. coin shower, bonus coins, and persistent progress in `localStorage`.
- **Speech Bubbles & Achievements:** Reddit-themed quips on impacts/freezes/K.O.s and 6 unlockable achievements with coin rewards.
- **4 Stage Themes:** Cycle between **📦 Cardboard Box**, **🌙 Reddit Dark**, **🏯 Dojo**, and **🚀 Low-G Space** (reduced gravity).
- **Custom Character Support:** Upload any PNG/WebP/JPEG in-game via **🎨 Skin** or replace the sliced PNGs in `public/character/`.
- **Hybrid Audio Engine:** Bundles CC0 `.ogg` sound effects in `public/sfx/` with randomized pitch variation and a Web Audio synthesizer fallback.
- **Reddit Integration:** Express backend (`@devvit/web/server`) with Redis-backed subreddit leaderboard (`/api/init`, `/api/score`) and a moderator menu action (`/internal/menu/post-create`).

---

## Project Structure

```text
├── devvit.json                 # Devvit Web app config, entrypoints, Redis & menu
├── package.json                # Scripts and dependencies
├── tsconfig.json               # TypeScript config
├── vite.config.ts              # Vite client build config
├── public/
│   ├── character/              # Sliced ragdoll limb PNGs + full-body.png
│   └── sfx/                    # Bundled CC0 .ogg sound effects
└── src/
    ├── client/
    │   ├── index.html          # Game HUD, toolbar, and modals
    │   ├── style.css           # Responsive layout and modal styling
    │   ├── main.ts             # Game loop, 2.5D canvas rendering, tools, and UI
    │   ├── ragdoll.ts          # Matter.js ragdoll rig and limb renderer
    │   ├── characterConfig.ts  # Default limb loader and file-upload helper
    │   ├── gameData.ts         # Tools, themes, achievements, and quips
    │   └── audio.ts            # Hybrid OGG + Web Audio SFX engine
    └── server/
        └── index.ts            # Express server for Devvit Redis leaderboard & post creation
```

---

## Getting Started

### Prerequisites
- **Node.js** (v20+ recommended)
- **Reddit account** & a subreddit you moderate (only required for `devvit playtest`)

### 1. Install Dependencies
```powershell
npm install
```

### 2. Run Locally (Browser Preview)
```powershell
npm run dev:client
```
Open **`http://localhost:5173`** in your browser.
*(Note: The Reddit leaderboard API requires Devvit; all physics, tools, coins, achievements, and audio work standalone.)*

### 3. Build & Playtest on Reddit
```powershell
npx devvit login
npm run build
npx devvit playtest <your-test-subreddit>
```
Then open `<your-test-subreddit>` on Reddit and use the moderator menu action **Create Ragdoll Sandbox Post** to launch the game inside a post.

---

## Replacing the Character

You can swap the character in two ways:
1. **Quick Preview:** Click **🎨 Skin** in the top bar and select any PNG/WebP/JPEG.
2. **Full Ragdoll Parts:** Replace the transparent PNGs in `public/character/`:
   - `head.png` (optional: `head-hit.png`, `head-dizzy.png`)
   - `torso.png`
   - `upper-arm-l.png`, `lower-arm-l.png`
   - `upper-arm-r.png`, `lower-arm-r.png`
   - `thigh-l.png`, `shin-l.png`
   - `thigh-r.png`, `shin-r.png`

---

## Audio Credits
Sound effects in `public/sfx/` are from **Kenney** (*Impact Sounds* and *Digital Audio*), licensed under **CC0 1.0 Universal (Public Domain)**.
