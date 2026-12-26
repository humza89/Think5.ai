# Think5.ai → Mercor & Micro1 (Zara) Parity — Master Task Checklist

This task file maps **word-for-word** to [plan.md](./plan.md) in the recommended execution order (`Workstream 1 → 2 → 4 → 3 → 5 → 6`). Every item includes exact file targets, implementation requirements, and acceptance criteria.

---

## Workstream 1 — Real End-to-End Photorealistic Avatar + Studio Orb Fallback

### 1.1 Extend `AvatarProvider` Contract
- [x] **Update `lib/contracts/avatar.ts`**
  - [x] Extend `AvatarTransport` to support `"webrtc" | "room" | "none"`.
  - [x] Extend `AvatarSession.connection` to include `sdpOffer?: string`, `iceServers?: RTCIceServer[] | string[]`, `roomUrl?: string`, `wsUrl?: string`, `sessionToken?: string`.
  - [x] Extend `AvatarSessionRequest` with optional `conversationalContext?: string` (JD + Resume + Rubric) and `customGreeting?: string`.
  - [x] Add optional lifecycle methods to `AvatarProvider`:
    - `startSession?(sessionId: string, sdpAnswer: string): Promise<void>`
    - `sendText?(sessionId: string, text: string): Promise<void>`
    - `feedAudio(sessionId: string, chunk: Uint8Array): Promise<void>`
    - `interrupt(sessionId: string): Promise<void>`
    - `end(sessionId: string): Promise<void>`
  - [x] Update `InMemoryAvatarProvider` and `lib/contracts/conformance/avatar.ts` to cover `startSession`, `sendText`, `room` transport, and `interrupt`/`end`.

### 1.2 Implement All 3 Real Avatar Providers (`lib/avatar/providers.ts`)
- [x] **Implement `SimliAvatarProvider` (Primary for Gemini Live)**
  - [x] Read `SIMLI_API_KEY` and `SIMLI_FACE_ID` (with safe degraded fallback if missing).
  - [x] Implement `createSession()` calling Simli's WebRTC session initiation API (`startAudioToVideoSession`), returning `transport: "webrtc"` + `sessionToken` / `wsUrl` / `iceServers` for direct 16kHz PCM audio-to-video lip-sync (<300ms latency).
  - [x] Implement `feedAudio(sessionId, pcm16kChunk)`, `interrupt(sessionId)`, `end(sessionId)`, and `health()`.
- [x] **Fix & Complete `HeyGenAvatarProvider`**
  - [x] `createSession()`: call `POST https://api.heygen.com/v1/streaming.new` and return `transport: "webrtc"`, `sdpOffer`, `iceServers`.
  - [x] `startSession(sessionId, sdpAnswer)`: call `POST https://api.heygen.com/v1/streaming.start` with `{ session_id, sdp: { type: "answer", sdp: sdpAnswer } }`.
  - [x] `sendText(sessionId, text)`: call `POST https://api.heygen.com/v1/streaming.task` with `{ session_id, text, task_type: "repeat" }` (remove hardcoded `text: "..."`).
  - [x] `interrupt(sessionId)`: call `POST https://api.heygen.com/v1/streaming.interrupt`.
  - [x] `end(sessionId)`: call `POST https://api.heygen.com/v1/streaming.stop`.
- [x] **Fix & Complete `TavusAvatarProvider`**
  - [x] `createSession()`: pass `conversational_context` (JD + Resume + Rubric) and `custom_greeting` to `POST https://tavusapi.com/v2/conversations`.
  - [x] Return `transport: "room"` and `connection: { roomUrl: data.conversation_url }` (do **not** place `conversation_url` inside `sdpOffer`).
  - [x] Implement `end(sessionId)` calling `POST https://tavusapi.com/v2/conversations/${sessionId}/end`.
- [x] **Update `getAvatarProvider()` Factory Priority**
  - [x] Priority order: `SIMLI_API_KEY` → `HEYGEN_API_KEY` → `TAVUS_API_KEY` → `NoAvatar` (triggers Studio Orb fallback).

### 1.3 Complete Avatar Session API (`app/api/interviews/[id]/avatar-session/route.ts`)
- [x] **`POST /api/interviews/[id]/avatar-session`**
  - [x] Load interview JD, candidate resume summary, and rubric context to pass as `conversationalContext` & `customGreeting` when creating the avatar session.
  - [x] Return `{ session, provider, fallbackToAnimated }`.
- [x] **`PUT /api/interviews/[id]/avatar-session`**
  - [x] Support actions:
    - `"answer"` → calls `provider.startSession(sessionId, sdpAnswer)`
    - `"speak"` → calls `provider.sendText(sessionId, text)`
    - `"interrupt"` → calls `provider.interrupt(sessionId)`
    - `"end"` → calls `provider.end(sessionId)`
  - [x] Validate required fields per action and return proper 400/404/500 responses.

### 1.4 Fix WebRTC Client Handshake (`hooks/useAvatarStream.ts`)
- [x] Fix `apiFetch` response handling: check `if (!res.ok)` and call `const data = await res.json()` (remove broken raw `Response` cast).
- [x] Handle both real transport modes cleanly:
  - [x] **`transport === "webrtc"` (Simli / HeyGen):** Negotiate `RTCPeerConnection`, exchange ICE candidates, send `PUT action: "answer"` with `answer.sdp`, and expose `videoStream: MediaStream | null` + `sendAudioChunk(pcm16k: Uint8Array)` (Simli WebSocket/DataChannel) + `speakText(text: string)` (HeyGen repeat).
  - [x] **`transport === "room"` (Tavus CVI):** Expose `roomUrl: string | null` without constructing an `RTCPeerConnection` against a URL.
- [x] Expose `interrupt()` and `endSession()` cleanly on unmount or barge-in.

### 1.5 Wire Live Audio / Utterance Forwarding (`hooks/useVoiceInterview.ts`)
- [x] Add optional callbacks to `useVoiceInterview`:
  - [x] `onAriaAudioChunk?: (pcm16k: Uint8Array) => void` (feeds Simli directly in real time).
  - [x] `onAriaUtterance?: (text: string) => void` (feeds HeyGen `streaming.task` repeat).
  - [x] `onBargeIn?: () => void` (triggers immediate `avatar.interrupt()` when candidate speaks over Aria).
- [x] Update `__tests__/architecture/thin-client-audit.test.ts` allowlist if any new thin-I/O return property is added.

### 1.6 Replace Cartoon Face with Mercor-Style Studio Orb (`components/interview/AriaAvatar.tsx`)
- [x] Delete the cartoon CSS face (dot eyes, pill nose, bouncing pink rectangle mouth).
- [x] Support 3 clean render modes:
  1. **Live WebRTC Video (`videoStream`)**: full-bleed `<video autoPlay playsInline>` with subtle speaking halo and clean name pill.
  2. **Live Tavus Room (`roomUrl`)**: full-bleed embedded iframe (`allow="camera; microphone; autoplay"`) inside the Aria stage tile.
  3. **Real-Time WebAudio FFT Studio Orb (Fallback)**: `<canvas>` visualizer driven by live `AnalyserNode` frequency bins (`ariaAnalyserNode`), smoothly reacting to every syllable Aria speaks, with calm breathing states for `idle`, `listening`, and `thinking`.

### 1.7 Workstream 1 Tests & Gate
- [x] Add unit + conformance tests in `__tests__/lib/avatar-providers.test.ts` covering `SimliAvatarProvider`, `HeyGenAvatarProvider` (`createSession` + `startSession` + `sendText` + `interrupt` + `end`), `TavusAvatarProvider` (`room` transport + `conversational_context`), `getAvatarProvider()` priority, and `useAvatarStream` JSON/SDP parsing.
- [x] Run `npx tsc --noEmit`, `eslint --quiet`, and targeted Vitest tests.

---

## Workstream 2 — Dual-Audio + Screen Composite Recording (Full Replay)

### 2.1 Expose Aria's WebAudio Output Node (`hooks/useVoiceInterview.ts`)
- [x] Route Aria's scheduled PCM playback through a dedicated `GainNode` connected to both:
  1. `ctx.destination` (candidate speakers)
  2. `MediaStreamAudioDestinationNode` (`ariaAudioStream`)
  3. `AnalyserNode` (`ariaAnalyserNode`, shared with `AriaAvatar` Studio Orb)
- [x] Expose `ariaAudioStream: MediaStream | null` and `ariaAnalyserNode: AnalyserNode | null` from `useVoiceInterview`.

### 2.2 Build Dual-Audio + PiP Video Composite Recorder (`hooks/useCompositeRecorder.ts` & `hooks/useMediaRecording.ts`)
- [x] Create `hooks/useCompositeRecorder.ts` (or upgrade `hooks/useMediaRecording.ts`) to mix:
  - [x] **Dual Audio Track:** `AudioContext.createMediaStreamDestination()` combining `candidateMicTrack` + `ariaAudioTrack` into a single synchronized audio stream so recruiters hear **both sides** of the conversation.
  - [x] **Smart Video Track:** Candidate webcam by default; when screen share is active, composite **Screen Share (main) + Candidate Webcam (Picture-in-Picture corner)** onto a hidden `<canvas>` (`captureStream(15)`).
  - [x] Cleanly tear down mixer `AudioContext`, animation loop, and canvas tracks on stop/unmount.
- [x] Wire `ariaAudioStream` + `screenShareStream` + `proctoring.webcamStream` into the recorder in `app/interview/[id]/page.tsx` and `components/interview/VoiceInterviewRoom.tsx`.
- [x] Keep existing chunked WebM upload to `/api/interviews/[id]/recording` and R2/S3 signed playback intact.

### 2.3 Record Exact Interview Start Epoch (`recordingStartedAt`)
- [x] Capture `recordingStartedAtMs` when recording begins and persist/pass it cleanly to interview completion/telemetry so every transcript turn and proctoring event maps to exact video-relative `MM:SS` offsets.

### 2.4 Workstream 2 Tests & Gate
- [x] Add unit tests in `__tests__/lib/composite-recorder.test.ts` verifying dual-audio track mixing, fallback when only one track is present, and clean resource teardown.
- [x] Run `npx tsc --noEmit`, `eslint --quiet`, and targeted Vitest tests.

---

## Workstream 4 — Verified Relay Pass-Through for Multimodal Vision & Context

### 4.1 Audit & Harden `relay/server.ts` & `relay/flow-control.ts`
- [x] Verify `realtimeInput.mediaChunks` (`image/jpeg` vision frames) pass cleanly from browser WebSocket through `relay/server.ts` and `relay/flow-control.ts` to Gemini Live without being dropped, misclassified as audio, or triggering false backpressure stalls.
- [x] Verify `clientContent.turns` (`turnComplete: false` live code & test-result context updates) pass cleanly to Gemini Live without interrupting active audio streaming.
- [x] Add explicit relay telemetry counters: `vision_frames_forwarded` and `context_updates_forwarded` (exposed in relay metrics/health).

### 4.2 Manual "Show Aria Now" & Debounced Code Auto-Sync
- [x] Add a **"Show Aria Now"** button in `VoiceInterviewRoom.tsx` (in the whiteboard/screen-share toolbar) that immediately captures and sends a JPEG vision frame via `sendVideoFrame()` with visual confirmation feedback.
- [x] Add debounced auto-sync (e.g., 4s idle after code edit + immediate push on Run Code) sending concise code + stdout/stderr summaries via `sendContextUpdate()`.

### 4.3 Workstream 4 Tests & Gate
- [x] Add relay unit/integration test verifying both `image/jpeg` `realtimeInput.mediaChunks` and `turnComplete: false` `clientContent.turns` are forwarded to Gemini Live and increment `vision_frames_forwarded` / `context_updates_forwarded`.
- [x] Run relay TypeScript build (`cd relay && npx tsc --noEmit`) + Vitest tests.

---

## Workstream 3 — Micro1 / Mercor Studio Room Redesign & Live Competency Flow

### 3.1 Streamlined Pre-Interview Studio Check (`components/interview/InterviewPreCheck.tsx`)
- [x] Refine into a crisp 3-step studio readiness flow:
  1. **Camera & Framing Preview** (live mirror preview + framing guide).
  2. **Mic Level Bar & Speaker Test** (live WebAudio input meter + test chime).
  3. **Proctoring & Role Brief** (screen-share + single-monitor verification when strict proctoring is enabled, plus role title, duration, and stage overview).

### 3.2 Distraction-Free Zoom-Style 2-Up Studio Stage (`components/interview/VoiceInterviewRoom.tsx`)
- [x] Upgrade visual layout to a calm, dark studio canvas (`#09090b`):
  - [x] **Conversation Mode:** Clean 50/50 2-up video grid (Aria full-bleed tile + Candidate full-bleed tile).
  - [x] **Workspace Mode (Code / Whiteboard):** Smooth 35/65 split (stacked compact Aria + Candidate tiles on the left, spacious Monaco Editor / Whiteboard / Console on the right).
- [x] Consolidate stacked top alert banners into a single clean **Studio Top Bar**:
  - [x] Company & Role title.
  - [x] **Live Stage Progress Pills** derived from `interviewPlan` / turn progress (*Intro → Technical Deep-Dive → Live Coding → Behavioral → Wrap-up*).
  - [x] Elapsed / Remaining Timer + subtle `REC` and `Aria Vision` status dots.
- [x] Clean **Floating Bottom Control Dock**: Mic mute, Camera toggle, Share Screen, Code Editor, Whiteboard, Captions toggle, and End Interview.
- [x] **Auto-Fading Bottom-Center Closed Captions**: Show only the last 2 active lines of speech cleanly over the bottom of the stage instead of a noisy chat sidebar during voice mode.

### 3.3 Structured Live Coding Challenges
- [x] When `interviewPlan` includes a technical/coding stage, pre-load a role-relevant **problem statement, language, starter code, and visible test cases** into the Monaco workspace (derived from the JD/interview plan).
- [x] Display the problem prompt cleanly above/beside the editor and pass test-case pass/fail summaries directly to Aria via `sendContextUpdate()` when the candidate clicks **Run Code**.

### 3.4 Workstream 3 Verification Gate
- [x] Run `npx tsc --noEmit`, `eslint --quiet`, and `npm test`.

---

## Workstream 5 — Decision-Grade Recruiter Report with Video Chapters & Artifacts

### 5.1 Video-Relative `MM:SS` Anchoring (`lib/report-generator.ts`)
- [x] Compute exact video-relative `MM:SS` offsets (`Math.max(0, Math.floor((eventMs - startedAtMs) / 1000))`) for:
  - [x] Every transcript turn
  - [x] Every evaluated skill/competency card
  - [x] Every `evidenceHighlight`
  - [x] Every proctoring/integrity event
- [x] Ensure every evaluated skill in the generated report includes:
  - [x] Numeric score (`0–100`) + confidence level
  - [x] Specific verbatim evidence quote from the candidate
  - [x] Exact clickable video-relative `MM:SS` timestamp
  - [x] Depth rating (`Surface` | `Practical` | `Principal`)
- [x] Persist final code snapshot, language, code-run results, and whiteboard snapshot reference cleanly in the report payload / interview metadata.

### 5.2 Upgrade Recruiter Playback & Decision Panel (`components/interview/InterviewReportViewer.tsx`)
- [x] Make every **Skill Card**, **Key Evidence Highlight**, **Proctoring Flag**, and **Transcript Turn** clickable to seek the dual-audio video player to that exact `MM:SS` second and start playback (`seekToTimestamp`).
- [x] Add a **Code & Whiteboard Artifacts** section displaying the candidate's final submitted code, language, test run output, and whiteboard snapshot directly alongside the video report.
- [x] Verify 1-click **Hire / Issue Instant Offer / Paid Work Trial** and **Shareable Client Hiring Packet** (`/reports/shared/[token]`) render signed video playback + chapters cleanly.

### 5.3 Workstream 5 Tests & Gate
- [x] Add unit tests in `__tests__/lib/report-timestamps.test.ts` verifying video-relative `MM:SS` calculation, clamping at `00:00`, depth-rating normalization, and artifact inclusion.
- [x] Run `npx tsc --noEmit`, `eslint --quiet`, and targeted Vitest tests.

---

## Workstream 6 — End-to-End Verification & Production Go-Live Checklist

### 6.1 Full Local Automated Verification Gates
- [x] `npx tsc --noEmit` — **0 errors**
- [x] `cd relay && npx tsc --noEmit` — **0 errors**
- [x] `npm run lint` (or `eslint --quiet` on all touched files) — **0 errors**
- [x] `npm run manifest` — preservation baseline cleanly updated
- [x] `npm test` — full Vitest suite green (including all new avatar, composite recorder, relay vision, and report timestamp tests)
- [x] `npm run build` — Next.js 16 Turbopack production build green

### 6.2 Real Browser End-to-End Smoke Test (Local Dev Server)
- [ ] Start local dev server and verify end-to-end in a live browser:
  - [ ] Recruiter invitation flow → Candidate invite link
  - [ ] Pre-Interview Studio Check (camera, mic meter, role brief)
  - [ ] Zoom-style 2-up video room (Studio Orb / WebRTC Avatar + Candidate webcam)
  - [ ] Live Coding panel (starter problem, Monaco edit, Run Code + Console output)
  - [ ] Whiteboard panel + "Show Aria Now" trigger
  - [ ] Recruiter Report view (`/interviews/[id]/report`) with video player, clickable `MM:SS` skill chapters, and Code/Whiteboard artifacts

### 6.3 Production Go-Live Prerequisites (Owner-Controlled — Do Not Execute Without Explicit Approval)
- [ ] Keep `prisma/migrations/20260925_t14b_ats_integration/migration.sql` untouched until owner finishes isolated scratch rehearsal.
- [ ] Apply rehearsed Supabase production migrations (`t14b_ats_integration` + migrations 5–13).
- [ ] Configure chosen avatar provider env vars in Vercel (`SIMLI_API_KEY` + `SIMLI_FACE_ID`, or `HEYGEN_API_KEY`, or `TAVUS_API_KEY` + `TAVUS_REPLICA_ID`).
- [ ] Configure Inngest env vars in Vercel (`INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`).
- [ ] Commit & push verified code to `main` (triggering Vercel deployment) and deploy updated `relay/` to Fly.io.
