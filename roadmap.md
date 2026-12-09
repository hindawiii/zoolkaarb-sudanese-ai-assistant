# Approved release development

## Image studio upgrade — approved, delivered phase by phase

- [x] Phase 1: permanently removed Face Swap from discovery, tool registry, quota types, metadata and server operations; live legacy request returns 400, browser route unavailable, other tools reachable, six regression tests passed
- [x] Phase 2: added client-side photo optimization (1280px single / 1024px multi JPEG), migrated photo-edit to `@lovable.dev/ai-gateway` SDK with structured GatewayError and 422 refusal/no-image mapping, parsed HTTP error bodies cleanly on Studio pages without charging credits on failure; resumed Cloud, deployed photo-edit, verified live 400 invalid-action and 200 image generation, verified browser downscaling on Smart Blender / Anime / Outfitter, and passed 10 unit tests
- [x] Phase 3: replaced opaque logo recoloring with a locally composited bilingual Rasma signature; fixed 19% width and bounded 28–36px standard clearance, four safe corners and an optional toggle shared by Blender / Anime / Outfitter; live generation → corner changes → PNG download verified without extra AI requests or credits, light/dark image contrast and 320/686/1280px controls checked, 20 regression tests passed
- [x] Phase 4: identity/age/skin guidance, Smart Blender edit type and anchor photo, server-compiled English constraints and Arabic/English summary in Blender / Anime / Outfitter; cached outfit preview sent as garment reference; browser verified options reach photo-edit, live invalid option returns 400, 35 tests passed. Results remain guidance, not guaranteed
- [x] Quick-edit overhaul: side rail replaced by 4-tab bottom dock, fake/duplicate tools removed (AI replace/expand, ASCII, enhance, stretch, separate crops merged), real local inpainting eraser, clone stamp with visible source point, larger canvas, compact upload, Rasma signature on save; browser verified erase removes a logo, 37 tests passed
- [ ] Phase 6: rewarded-ad gate for unsigned export and +3 attempts refill sheet (mock ads until real ad account)
- [ ] Phase 7: Studio adaptive upload and collapsible option capsules; move signature after generation
- [ ] Phase 5b: Smart Blender preview, with app credits consumed only on acceptance; distinguish app credits from paid AI generation costs
- [ ] Phase 6: Studio inspiration, Share connection radar, Data Saver measured savings and chat suggestions above composer
- [ ] Phase 7: complete Voice Changer / Fake Call bilingual content and alignment
- [ ] Phase 8: verify current Cloud availability, then account and sync readiness; keep real ads and temporary rate limiting deferred

Older Cloud blockers below are historical and need fresh verification before Cloud work.

- [x] Phase 1: unified 21 page/step back controls; browser verified right arrows in Arabic, left arrows in English, original destinations and live language switching; two direction tests passed
- [x] Phase 2: Rasma Share now follows light/dark tokens; browser verified role/mode selection, code input, reset and back. Transfer between devices remains unverified; transport logic unchanged.
- [x] Phase 3: reorganized Audio Studio and Voice Changer; presets/settings visible before recording; browser verified real MediaRecorder input → decoded buffer → playable WAV, accurate preview name and layouts at 320/390/686px; credit regression tests passed
- [x] Phase 4: share bar adds Telegram, Instagram, phone share sheet (when supported); Al-Khal chat prompt updated to Rasma sections — prompt deployment blocked: Lovable Cloud paused
- [x] Phase 5: home cards have layered depth, gentle staggered float and hover lift; reduced-motion respected; verified at 390px with no overflow
- [x] Section upgrades: Al-Khal chat quick-question pills; Status Maker cards have depth
- [x] Section upgrades: Fake Call and Al-Khal notes use gold depth surfaces and a guided empty notes state

- [x] Adapt home content to viewport height with bounded sizing and short-screen scrolling; verified 320–686px mobile widths
- [x] Group scanner access under the digital office, preserving existing scanner links; office → scanner → office verified
- [x] Replace home share modal with a separate inline expanding share control; expansion, copy and keyboard collapse verified

- [ ] Account sign-in, name/photo profile, reset password — blocked: Lovable Cloud paused
- [ ] Server credit ledger (3 initial uses per tool) — blocked: Lovable Cloud paused; local ledger preserved
- [ ] Sync notes, reminders and saved statuses — blocked: Lovable Cloud paused; local data preserved
- [x] Error recovery, route-level loading, Cairo and deferred editor fonts
- [x] Reachable office, remove obsolete remix route and placeholder sections
- [ ] Activate and verify function CORS, safe errors and valid failure status — code prepared; deployment blocked: Lovable Cloud paused
- [ ] Activate and verify stable chat model — code prepared; deployment blocked: Lovable Cloud paused
- [x] In-app reminder recovery and notification helper; no closed-app scheduling promised
- [x] Local media engine: explicit module worker, matching ESM core, queued jobs and cleanup; video-to-audio and photo/audio export verified
- [x] App icon and page metadata
- [x] Seven rule tests passed; browser verified office PDF export, balances, deferred fonts and media downloads
- Deferred: real ad integration and temporary rate limiting (user decision)