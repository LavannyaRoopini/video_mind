# 🎬 VideoMind — AI-Powered YouTube Creative Studio

> **Built for the Innovative League Hackathon 2026**
> _Track: Creative AI & Productivity_

VideoMind is a zero-backend, browser-only **AI video Creative Studio** that lets you watch any YouTube video on the left and chat with a creative companion on the right. The studio extracts **real topics, sections, and key moments** directly from the video's title and (optionally) its pasted transcript — then helps you summarize, ideate, and remix the content in real time.

---

## ✨ Demo at a Glance

| Pane | What it does |
| --- | --- |
| 🎥 **Left — Video Panel** | Loads any YouTube video by URL/ID. Tracks playback position live. Quick-action buttons for Summary, Key Points, Next 5 Min, and Topics. |
| 🎨 **Right — Studio Panel** | Creative companion that summarises the video, surfaces clickable timestamps, and helps you remix what's happening _right now_ into notes, takeaways, or ideas. |

---

## 🏆 Hackathon Pitch

### Problem
Long-form videos (keynotes, tutorials, lectures, podcasts) hide their best 30 seconds behind 2 hours of runtime. Viewers skip, scrub, or simply abandon the content.

### Solution
**VideoMind** turns any YouTube link into a navigable, remixable creative canvas:

- 🎨 **Creates from real content** — topics, sections, and takeaways are generated from the actual title + transcript, not generic placeholders.
- ⏱️ **Real-time awareness** — the studio knows what's playing _now_ and what's coming in the next 5 minutes.
- 🔗 **Clickable timestamps** — every output can jump the player to the exact moment.
- 🛡️ **Resilient by design** — a 12-second watchdog falls back to a plain `<iframe>` embed if the YouTube IFrame API fails to load, so the video _always_ appears.
- 🪶 **Zero backend, zero API keys** — runs entirely in the browser. Uses YouTube's public oEmbed endpoint for metadata.

### Why It Wins
1. **Works on any video, today.** Paste a URL, get instant creative output.
2. **Transparent algorithms.** Topic extraction uses proper-noun phrase mining, n-gram frequency, and substring-aware deduplication — all auditable, no LLM black box.
3. **Production-grade UX.** Loading states, typing indicators, animated studio status, responsive grid layout, graceful API fallback.
4. **Built in pure HTML/CSS/JS.** No build step, deploys to any static host (GitHub Pages, Netlify, Vercel, Azure Static Web Apps) in seconds.

---

## 🗂️ Project Structure

```
app/
├── index.html       # App shell — left video panel + right chat panel
├── styles.css       # All visual styles (dark theme, gradients, animations)
├── bootstrap.js     # YouTube IFrame API globals + watchdog/fallback (loads first)
├── app.js           # Topic extraction, section detection, creative chat engine
├── package.json     # npm metadata + `npm start` dev server
├── README.md        # ← you are here
├── LICENSE          # MIT
└── .gitignore
```

### Why the JS is split in two
The YouTube IFrame API calls `window.onYouTubeIframeAPIReady()` the instant it loads. If our globals aren't already on `window`, a cached page refresh races the API and the player never instantiates. `bootstrap.js` is loaded **before** the YouTube script tag and registers the callback up-front. `app.js` then carries the rest of the logic.

---

## 🚀 Getting Started

### Option 1 — Just open the file
```powershell
start index.html
```
The YouTube IFrame API works on `file://`, but the **oEmbed title auto-fetch** may be blocked by CORS in that mode. Use a local server for the full experience.

### Option 2 — Local dev server (recommended)
Requires Node.js 18+.
```powershell
npm start
```
Then open <http://localhost:5173> in your browser. Hot-reload is not needed — refresh the page to pick up edits.

### Option 3 — Any static host
Drop `index.html`, `styles.css`, `bootstrap.js`, and `app.js` into any static host:
- **GitHub Pages** — push to `gh-pages` branch
- **Netlify / Vercel** — drag-and-drop deploy
- **Azure Static Web Apps** — `az staticwebapp create`

---

## 🧭 How to Use

1. **Load a video**
   - Paste a YouTube URL (`https://www.youtube.com/watch?v=...`, `https://youtu.be/...`, or just the 11-char ID) into the URL field.
   - (Optional) override the title.
   - Click **🚀 Load & Analyze Video**.

2. **Boost accuracy with a transcript** _(optional but recommended)_
   - On YouTube, click `...` under the video → **Show transcript** → copy all text.
   - Paste into the transcript box and click **🧠 Analyze Pasted Transcript**.
   - The agent rebuilds sections + topics from the real spoken content.

3. **Chat with the agent**
   - Use the input box or tap a suggested prompt chip.
   - Try: _"Summarize the main points"_, _"What's coming up in the next 5 minutes?"_, _"What's happening now?"_

4. **Jump to any moment**
   - Click any ⏱️ timestamp card in the chat to seek the player there.

---

## 🧠 How the Creative Engine Works

### Topic Extraction (`extractTopicsFromContent`)
Priority order, all deduplicated by substring containment so the longest meaningful phrase wins:
1. **Cleaned title** as the headline topic (`pickSubject` strips boilerplate like _"How to"_, channel suffixes, trailing years, emojis).
2. **Proper-noun phrases** (2–5 consecutive Capitalised words) mined from the original-case source.
3. **Bigrams + trigrams** from the transcript, filtered against a 300+ word stopword list and frequency-thresholded.
4. **High-frequency single content words** (≥ 6 chars) as a last-resort filler.

### Section Detection
- **With transcript** → `buildSectionsFromTranscript` chunks sentences into ~10-minute segments and labels each chunk with the most frequent proper-noun phrase or content bigram inside it.
- **Without transcript** → `generateDynamicSections` picks a percentage-based template matching the detected video type (`tutorial`, `review`, `news`, `keynote`, `interview`, `documentary`, `generic`) and weaves the extracted topic keywords into the section labels.

### Video Type Detection (`detectVideoType`)
Regex match on the title to classify into one of seven templates so the section structure feels appropriate for the genre.

### Player Resilience
- `bootstrap.js` registers `window.onYouTubeIframeAPIReady` before the API script tag.
- A 12-second watchdog calls `tryInitPlayer()` every 400 ms.
- If the API never fires, `useIframeFallback()` injects a plain `<iframe>` embed so the video is always visible.

---

## 🎨 Design System

| Token | Value |
| --- | --- |
| Background | `#0f0f0f` (deep black, YouTube-inspired) |
| Panel | `#1a1a1a` / `#1f1f1f` |
| Accent | `linear-gradient(135deg, #ff0000, #cc0000)` |
| Success | `#00ff64` |
| Highlight text | `#ff6b6b` |
| Font | `'Segoe UI', Roboto, Arial, sans-serif` |
| Radius | `8 / 12 / 16 / 24 px` |
| Motion | `pulse 2s`, `slideIn 0.3s`, `typing 1.4s` |

Responsive breakpoint at `1024px` collapses the two-column grid into a single column.

---

## 🛣️ Roadmap (Post-Hackathon)

- [ ] Real LLM integration (OpenAI / Azure OpenAI / Gemini) gated behind an API key field
- [ ] Auto-fetch transcript via YouTube's `timedtext` endpoint
- [ ] Persistent chat history per video (localStorage)
- [ ] Export takeaways to Markdown / Notion
- [ ] Multi-video comparison mode
- [ ] Speaker diarization for podcasts/interviews

---

## 👥 Team — Innovative League Hackathon 2026

| Role | Owner |
| --- | --- |
| Concept & UX |_Lavannya Roopini B P_ |
| Frontend & creative engine | _Lavannya Roopini B P_  |
| Hackathon submission |_Lavannya Roopini B P_  |



---

## 📄 License

[MIT](./LICENSE) — free to fork, remix, and ship.

---

### 🙌 Acknowledgements
- **YouTube IFrame Player API** for embed control
- **YouTube oEmbed** for keyless metadata
- The **Innovative League Hackathon 2026** organisers for the prompt
