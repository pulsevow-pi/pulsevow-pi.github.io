# Muse 제출용 정보 — Pi Next Hackathon App #3 (`PulseVow Pi`)

- **대회명:** Pi Next Hackathon (Pi Network · 마감 `2027-01-06 16:59 KST` / `2027-01-05 23:59 PST`, 총상금 `200,000 USDT`, 1인 3앱 중 **#3**, **`150,000 USDT` 커뮤니티 참여·리텐션상 정조준**)
- **프로젝트명:** PulseVow Pi
- **태그라인 (1줄, 영어):** Daily habit stake circles on Pi Network — forfeited stakes redistribute pro-rata to completers with zero house rake, exact micro-Pi conservation, and Z3 formal proofs.
- **카테고리/트랙:** Open Theme — Community Engagement & Daily Retention Engine (Pi SDK v2 Web App)
- **공개 repo URL:** https://github.com/dividendforensics/pulsevow-pi (MIT 라이선스)
- **라이브 데모 링크:** https://dividendforensics.github.io/pulsevow-pi/ (`HTTP 200`, Playwright Live QA **`CONSOLE_ERRORS=0`, `PAGE_ERRORS=0`**)
- **데모 영상 YouTube URL:** *(업로드 필요 — 영어 Neural TTS 나레이션 + 실시간 조작 1080p MP4 준비 완료: `D:\Hackathons\11_PiNext_App3_PulseVowPi\deliverables\pulsevow-pi-demo-narrated.mp4`, **`44.80초`**, `3.91 MB`, `1920x1080 30fps`, `mean -18.9 dB / max -1.5 dB`)*
- **스크린샷 파일 경로 (로컬 & 공개 GitHub raw URL):**
  1. `D:\Hackathons\11_PiNext_App3_PulseVowPi\deliverables\screenshots\01-habit-circles-stake.png` — https://raw.githubusercontent.com/dividendforensics/pulsevow-pi/main/docs/screenshots/01-habit-circles-stake.png
  2. `D:\Hackathons\11_PiNext_App3_PulseVowPi\deliverables\screenshots\02-daily-checkin-streaks.png` — https://raw.githubusercontent.com/dividendforensics/pulsevow-pi/main/docs/screenshots/02-daily-checkin-streaks.png
  3. `D:\Hackathons\11_PiNext_App3_PulseVowPi\deliverables\screenshots\03-zero-leak-settlement-proof.png` — https://raw.githubusercontent.com/dividendforensics/pulsevow-pi/main/docs/screenshots/03-zero-leak-settlement-proof.png
  4. `D:\Hackathons\11_PiNext_App3_PulseVowPi\deliverables\screenshots\04-z3-retention-spec.png` — https://raw.githubusercontent.com/dividendforensics/pulsevow-pi/main/docs/screenshots/04-z3-retention-spec.png
- **Built With 태그:** `pi-network`, `pi-sdk`, `typescript`, `react`, `vite`, `nodejs`, `z3-smt`, `fast-check`, `vitest`, `web-crypto`, `gamification`
- **설명문 (Inspiration / What it does / How we built it / Challenges / Accomplishments / What's next):**
  - **Inspiration:** Apps win lasting Pi Network adoption through **daily active habits**. **PulseVow Pi** turns daily goals (5km walks, daily coding, reading) into social commitment circles backed by real Pi stakes.
  - **What it does:** Pioneers stake Pi into 7-day habit circles via **Pi Payments**, record duplicate-proof daily check-ins, and settle at week's end via **zero-rake Largest-Remainder pro-rata redistribution** (forfeited stakes split evenly among completers, or 100% safe full refund if nobody finishes!). Every settlement issues a canonical **SHA-256 certificate**.
  - **How we built it:** React 19 + TypeScript strict mode + Vite (`77.30 kB` gzip), Pi SDK v2 adapter (`Pi.init`, `Pi.authenticate`, `onIncompletePaymentFound`, `Pi.createPayment`), Node Pi API v2 bridge (`server/index.ts`), vibrant solar-emerald/amber streak-ring artwork, **Z3 SMT (`4/4 UNSAT PROVED`)**, and **200-run `fast-check` fuzzing**.
  - **Challenges:** Guaranteeing exact integer micro-Pi conservation (`Δ = 0.000000 π`) across arbitrary member counts, stakes, and completion outcomes while protecting completers' principal and blocking duplicate same-day check-ins.
  - **Accomplishments:** Zero-error live deployment (`CONSOLE_ERRORS=0`, `PAGE_ERRORS=0`), **4/4 Z3 proofs**, **4/4 Vitest suites PASS**, and a **44.8s narrated 1080p live demo video**.
  - **What's next:** Live circle hosting with Pi Developer Console `PI_API_KEY`, group leaderboards, and push reminders for streak preservation.
- **심사자 테스트 지침:**
  1. Open https://dividendforensics.github.io/pulsevow-pi/ → click **`Sign in with Pi`**.
  2. **`Habit Circles`**: stake Pi for a new member and watch the live pool + projected payouts update.
  3. **`Daily Check-In`**: click Day tiles (e.g., Minji `D5`) to complete a streak and flip status to `COMPLETE`.
  4. **`Settle & Proof`**: click **`Run Circle Settlement`** → inspect SHA-256 digest → click **`Simulate Tamper (+5 π)`** to trigger immediate `TAMPER DETECTED`.
  5. **`Z3 & Retention`**: verify the 4 proved conservation & refund theorems (`python verification/verify_pulsevow_z3.py`).
- **기존 자산 재활용 부분 / 대회 기간 신규 부분:**
  - **대회 기간 신규 (100%):** `PulseVow Pi` 전체 코드베이스, 정산 엔진, UI, 아트워크, Z3 증명, `fast-check` 퍼징, Node API v2 브리지, 나레이션 영상 전부 100% 신규 제작 (기존 자산 재활용 **0%**).
- **미완성·목업인 부분 (정직하게):**
  - 데스크톱/GitHub Pages 미리보기는 **`SIMULATED TESTNET PREVIEW`** 배지를 명시적으로 표시합니다. Pi Developer Web Console에서 `PI_API_KEY`를 `.env`에 넣고 Pi Browser에서 실행하면 실결제로 자동 전환됩니다.

## YouTube 업로드용 제목·설명 (꺾쇠 0개 검증)

### Title
`PulseVow Pi — Daily Habit Stake Circles and Zero-Leak Rewards on Pi Network (Pi Next)`

### Description
```text
PulseVow Pi builds daily habit stake circles for Pi Network with zero house rake, exact integer micro-Pi redistribution, SHA-256 settlement proofs, and Z3 formal verification — App 3 of our Pi Next Hackathon portfolio.

Live interactive demo:
https://dividendforensics.github.io/pulsevow-pi/

Open-source code (MIT):
https://github.com/dividendforensics/pulsevow-pi

Chapters:
0:00 PulseVow Pi overview
0:09 Join and stake into 7-day habit circles
0:20 Daily check-ins and zero-leak pro-rata settlement
0:32 SHA-256 settlement proof and Z3 formal guarantees
```
