# Intent: start here (AI Studio)

## Attach these to the AI Studio chat, every session
1. `1 Intent build brief.md`: the full spec (UI, data, SMS, Android, milestones, checklist).
2. `2 Intent prototype.html` (or the `.txt` copy if HTML is refused): the look and motion source of truth.
3. `3 Intent all screens.png` plus the screens from `screens/` that this milestone touches.
4. `4 ARCHITECTURE.md`: SMS pipeline module plan (needed from milestone 6).
5. `app icon/Intent icon 1024 light.png` (and the adaptive foreground for milestone 6).

## Paste this first, once, at the start of each session
You are the senior engineer on Intent, an Android-first personal finance app (React 19 + Vite + Tailwind 4 + Capacitor 7 + idb + motion), in the existing repo.
Quality bar: this must feel like a top-10 fintech app: every screen matches the attached renders and prototype pixel for pixel, every interaction is 60 fps with the springs and timings in the brief, nothing feels templated.
Rules:
- Follow the build brief exactly. Prototype wins on looks; brief wins on logic.
- Work only on the milestone I give you. List every file you change.
- Never wipe IndexedDB data; add migrations.
- No server, no analytics, no AI calls with user data. Everything stays on the phone.
- Swipe controls need a real drag past the threshold; a tap only nudges.
- Before you say done: npm run lint and npm run build pass, and you compare each screen with its render and fix every difference you see.

## Then paste the milestone prompt
Milestone 1 prompt is in the brief, section "Build order and AI Studio prompts". For milestones 2 to 7 keep that prompt, change the Goal line, and paste the matching screen specs from the brief.

## After every milestone
- Open the preview next to the prototype. Screenshot anything that differs and send it back: "Match this exactly."
- Commit to the `redesign-v2` branch, not main.
- From milestone 6 on, test the APK from GitHub Actions on a real phone (SMS and notifications do not work in the web preview).
