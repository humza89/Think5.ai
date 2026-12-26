# Think5.ai → Mercor & Micro1 (Zara) Parity Plan

This document is an honest, end-to-end engineering plan to close every remaining gap between Think5.ai's current AI Interviewer & hiring platform and the real production experience of **Mercor** and **Micro1 (Zara)**.

---

## 1. Honest Gap Diagnosis (Why It's Not at Mercor / Micro1 Level Yet)

| Capability | Mercor / Micro1 (Zara) Standard | Current State in Think5.ai | Severity |
|---|---|---|---|
| **Photorealistic Live Video Avatar** | Real human-like video presenter (Tavus CVI / HeyGen / Simli) with frame-accurate lip-sync, eye contact, and instant barge-in. | **Broken end-to-end.** `hooks/useAvatarStream.ts` forgets `await res.json()` on `apiFetch`; `PUT /api/interviews/[id]/avatar-session` calls a non-existent `provider.handleAnswer`; `HeyGenAvatarProvider.feedAudio` sends literal `"..."` and nothing pipes Gemini Live audio/speech into HeyGen; `TavusAvatarProvider` stuffs a Daily room URL into `sdpOffer`. | **Critical** |
| **Non-Video Fallback Presence** | Clean studio-grade audio-reactive orb / waveform (Mercor style) when video avatar is disabled. | Cartoon CSS face in `components/interview/AriaAvatar.tsx` (dot eyes, pill nose, bouncing pink bar mouth). | **High** |
| **Full-Interview Recording (Both Sides + Screen)** | Hiring manager replays the *entire* interview: candidate video + candidate audio + AI interviewer audio + shared screen/code. | `app/interview/[id]/page.tsx` passes only `proctoring.webcamStream` to `useMediaRecording`. Recruiter replay only hears the candidate's half of the conversation and misses Aria's questions and shared screen/code. | **Critical** |
| **Zoom-Style Studio Room UX** | Distraction-free dark video call, clean 2-up stage, subtle competency progress bar (e.g., *Intro → Technical → Coding → Wrap-up*), smooth split-screen when coding/whiteboarding, crisp live captions. | Cluttered overlays/badges stacked over the video room; no live stage/competency progress tracker; abrupt drawer transitions. | **High** |
| **Multimodal Live Vision & Coding** | AI watches live code edits, code execution results, whiteboard drawings, and screen share in real time, then probes on edge cases and complexity. | `sendContextUpdate` & `sendVideoFrame` are wired on the client, but need verified end-to-end relay pass-through, debounced auto-sync on code edits, and structured coding prompt/test-case injection per interview question. | **Medium–High** |
| **Recruiter Decision Report & Video Chapters** | Hiring manager clicks any evaluated skill or Q&A highlight and jumps straight to that exact second in the recorded video, alongside verified credentials, integrity timeline, and 1-click Hire/Offer. | `InterviewReportViewer.tsx` has a video player and `seekToTimestamp`, but `lib/report-generator.ts` doesn't reliably anchor every skill score & Q&A highlight to exact video-relative `MM:SS` offsets from interview start. | **Medium–High** |
| **Adaptive JD + Resume Deep Probing** | AI dynamically drills 3 levels deep on specific resume claims, GitHub repos, and JD must-haves, and adapts difficulty up/down based on answer quality. | Prompts in `lib/aria-prompts.ts` are strong, but `InterviewPlan` stage transitions need live UI reflection and structured coding challenge handoff (starter code + hidden/visible test cases) into the Monaco editor. | **Medium** |
| **Production Readiness** | Live database schema, voice relay, avatar provider keys, R2/S3 recording storage, and Inngest background jobs all live and verified. | Local changes are uncommitted; production Supabase DB still has pending migrations (5–13 + `t14b_ats_integration` under separate scratch rehearsal); `HEYGEN_API_KEY` / `TAVUS_API_KEY` / `SIMLI_API_KEY` and Inngest keys not yet set in Vercel. | **Critical for Go-Live** |

---

## 2. Target Architecture (How Mercor & Micro1 Actually Build It)

```mermaid
flowchart LR
  Candidate["Candidate Browser (Webcam + Mic + Screen + Monaco + Whiteboard)"]
  Gemini["Gemini Live Relay (Fly.io WebSocket: Audio + Vision + Code Context)"]
  Avatar["Photorealistic Avatar Engine (Simli / HeyGen / Tavus WebRTC)"]
  Mixer["Browser Studio Audio/Video Mixer (Candidate Mic + Aria Audio -> MediaRecorder)"]
  Storage["R2 / S3 Signed Recording Storage"]
  Report["Report Generator (Rubric Scores + Video-Relative MM:SS Chapters + Integrity)"]
  Recruiter["Recruiter Decision View (Synced Video + Chapters + 1-Click Offer)"]

  Candidate <-->|"PCM Audio + 15s Vision Frames + Code Context"| Gemini
  Gemini -->|"Aria PCM Audio / Utterance"| Avatar
  Avatar -->|"Live WebRTC Video Stream"| Candidate
  Gemini -->|"Aria WebAudio Node"| Mixer
  Candidate -->|"Webcam + Mic + Screen Track"| Mixer
  Mixer -->|"Chunked WebM Upload"| Storage
  Gemini -->|"Timestamped Transcript + Tool Events"| Report
  Storage --> Recruiter
  Report --> Recruiter
```

---

## 3. Detailed Implementation Plan (6 Workstreams)

### Workstream 1 — Real End-to-End Photorealistic Avatar + Studio Orb Fallback
**Goal:** A genuinely working, frame-synced photorealistic video avatar when a provider key is configured, and a sleek Mercor-grade real-time audio-reactive studio orb (no cartoon face) when running in audio-only mode.

1. **Fix WebRTC Client Handshake (`hooks/useAvatarStream.ts`)**
   - Parse JSON properly: `if (!res.ok) throw ...; const data = await res.json();`.
   - Support two real transport modes cleanly:
     - **`webrtc-sdp` (Simli / HeyGen LiveAvatar):** Exchange SDP offer/answer via `POST` + `PUT /api/interviews/[id]/avatar-session` (`action: "answer"`), handle ICE candidates, and attach `remoteStream` to `<video>`.
     - **`iframe-room` / Daily WebRTC (Tavus CVI):** Return `conversationUrl` cleanly (never stuff a URL into `sdpOffer`) and mount the Tavus video frame seamlessly inside the Aria tile with JD + Resume + Rubric passed via `conversational_context`.
2. **Complete Server Provider Implementations (`lib/contracts/avatar.ts`, `lib/avatar/providers.ts`, `app/api/interviews/[id]/avatar-session/route.ts`)**
   - Extend `AvatarProvider` contract with optional `startSession(sessionId, sdpAnswer)` and `sendText(sessionId, text)` / `feedAudio(sessionId, pcmChunk)` methods.
   - **Simli Provider (`SimliAvatarProvider` — recommended for Gemini Live):** Best architectural fit for Gemini Live because Simli accepts **raw 16kHz PCM audio frames directly** over WebRTC/WebSocket and renders a photorealistic lip-synced human video stream with <300ms latency — keeping Aria's exact Gemini Live voice, interruptions, and zero double-LLM drift.
   - **HeyGen Provider (`HeyGenAvatarProvider`):** Implement real `v1/streaming.new` → `v1/streaming.start` (SDP answer) → `v1/streaming.task` (`task_type: "repeat"`, passing Aria's actual utterance text) → `v1/streaming.interrupt` → `v1/streaming.stop`.
   - **Tavus Provider (`TavusAvatarProvider`):** Pass `conversational_context` (JD + Resume + Rubric) and `custom_greeting`, return `transport: "room"` with `roomUrl: data.conversation_url`.
   - Provider selection priority: `SIMLI_API_KEY` → `HEYGEN_API_KEY` → `TAVUS_API_KEY` → `StudioOrb` fallback.
3. **Wire Live Audio / Utterance Forwarding (`hooks/useVoiceInterview.ts` → `hooks/useAvatarStream.ts`)**
   - Expose an `onAriaAudioChunk(pcm16k)` callback (for Simli direct lip-sync) and `onAriaUtterance(text)` / `onBargeIn()` callbacks (for HeyGen repeat/interrupt) so the avatar's lips move in lockstep with Aria's voice and stop immediately when the candidate interrupts.
4. **Replace Cartoon Face with Mercor-Style Studio Orb (`components/interview/AriaAvatar.tsx`)**
   - Remove the CSS eyes/nose/bouncing-mouth completely.
   - Render either:
     - **Full-bleed `<video>`** (or Tavus room) when a live photorealistic avatar stream is active, with subtle status ring and name pill; OR
     - **Real-time WebAudio FFT Studio Orb** (`<canvas>` driven by live `AnalyserNode` frequency bins from Aria's audio stream) — organic, luminous, minimal, and genuinely reactive to every syllable Aria speaks.

---

### Workstream 2 — Dual-Audio + Screen Composite Recording (Full Replay)
**Goal:** Hiring managers watching the saved interview hear **both Aria and the candidate** clearly, and see the candidate's camera (and screen/code when shared).

1. **Expose Aria's WebAudio Output Node (`hooks/useVoiceInterview.ts`)**
   - Route Aria's scheduled PCM playback through a dedicated `GainNode` and `MediaStreamAudioDestinationNode` (`ariaAudioStream`), in addition to `ctx.destination` (speakers).
   - Expose `ariaAudioStream` + `ariaAnalyserNode` (also powers the Studio Orb visualizer).
2. **Build Composite Stream Mixer (`hooks/useCompositeRecorder.ts` or upgrade `hooks/useMediaRecording.ts`)**
   - Mix `candidateMicTrack` + `ariaAudioTrack` into a single synchronized audio track via `AudioContext.createMediaStreamDestination()`.
   - Combine with the active video track (candidate webcam, or Picture-in-Picture canvas compositing Screen Share + Candidate Webcam when screen share is active).
   - Keep existing chunked upload to `/api/interviews/[id]/recording` and R2/S3 signed playback intact so zero storage schema changes are required.
3. **Record Exact Interview Start Epoch (`interviewStartedAtMs`)**
   - Store `recordingStartedAt` offset so every transcript turn and proctoring event maps cleanly to the exact second in the recorded WebM/MP4 file.

---

### Workstream 3 — Micro1 / Mercor Studio Room Redesign & Live Competency Flow
**Goal:** Make `/interview/[id]` feel like a flagship $100M+ AI recruiting studio call — calm, focused, authoritative, and zero clutter.

1. **Pre-Interview Studio Check (`components/interview/InterviewPreCheck.tsx`)**
   - Streamlined 3-step hardware & environment check: Camera preview + framing guide, Mic live level bar + speaker test, Screen-share/Single-monitor verification (when strict proctoring is enabled), and Role/Duration brief.
2. **Clean Full-Bleed 2-Up Video Stage (`components/interview/VoiceInterviewRoom.tsx`)**
   - Dark neutral studio canvas (`#09090b`), crisp 50/50 split (Aria full-bleed tile + Candidate full-bleed tile) when in conversation mode; smooth 35/65 split (stacked compact video tiles on left + Monaco/Whiteboard workspace on right) when coding or system-designing.
   - Replace stacked top alert banners with a single clean **Top Bar**: Company/Role title, **Live Stage Progress Pills** (*Intro → Technical Deep-Dive → Live Coding → Behavioral → Wrap-up*), Timer, and subtle `REC` + `Aria Vision` status dots.
   - Floating **Zoom-style Bottom Dock**: Mic mute, Camera toggle, Share Screen, Code Editor, Whiteboard, Captions toggle, and End Interview.
   - Clean, readable **bottom-center closed captions** (last 2 lines only, auto-fading) instead of a noisy chat sidebar during voice mode.
3. **Structured Live Coding Challenges**
   - When the interview plan includes a coding stage, pre-load a role-relevant problem statement, starter code, and runnable test cases into the Monaco panel (or allow Aria to push a coding prompt into the editor), and auto-stream debounced code diffs + Run Code stdout/stderr to Aria so she can review complexity, edge cases, and bugs live.

---

### Workstream 4 — Verified Relay Pass-Through for Multimodal Vision & Context
**Goal:** Guarantee that `sendVideoFrame` (whiteboard + screen share) and `sendContextUpdate` (code + test output) actually reach Gemini Live through `relay/server.ts` without being dropped or rate-limited.

1. **Audit & Verify `relay/server.ts`**
   - Confirm `realtimeInput.mediaChunks` (`image/jpeg`) and `clientContent.turns` (`turnComplete: false` context updates) pass cleanly through `relay/flow-control.ts` and `relay/server.ts` to Gemini Live.
   - Add explicit relay telemetry counters (`vision_frames_forwarded`, `context_updates_forwarded`) and a unit/integration test proving Gemini Live receives both frame and code updates without disrupting active audio streaming.
   - Add a **manual "Show Aria Now" button** alongside the 15s periodic vision capture so candidates can immediately ask Aria to inspect a diagram or screen.

---

### Workstream 5 — Decision-Grade Recruiter Report with Video Chapters & Clips
**Goal:** A hiring manager can make a real Hire / No-Hire decision in under 3 minutes without watching a 45-minute video linearly.

1. **Video-Relative `MM:SS` Anchoring (`lib/report-generator.ts`)**
   - Compute exact `MM:SS` offsets relative to `interview.startedAt` for every transcript turn, competency score, and `evidenceHighlight`.
   - Enforce that every skill evaluation in the generated report includes:
     - Numeric score (0–100) + confidence level
     - Specific evidence quote from the candidate
     - Exact clickable `MM:SS` video timestamp
     - Depth rating (Surface / Practical / Principal-level)
2. **Upgrade Recruiter Playback & Decision Panel (`components/interview/InterviewReportViewer.tsx`)**
   - Sticky split-view option or jump-to-video chapters: clicking any **Skill Card**, **Key Evidence Highlight**, **Proctoring Flag**, or **Transcript Turn** seeks the dual-audio video player to that exact second and starts playing.
   - Surface **Code & Whiteboard Artifacts** (final code, language, test pass/fail output, whiteboard snapshot) directly inside the report alongside the video.
   - One-click **Approve & Issue Instant Offer / Paid Work Trial** + **Shareable Client Hiring Packet** (`/reports/shared/[token]`) with signed video playback.

---

### Workstream 6 — End-to-End Verification & Production Go-Live Checklist
**Goal:** Everything verified locally and cleanly deployable to `https://www.think5.ai`.

1. **Automated Verification Gates (Local)**
   - `npx tsc --noEmit` — 0 errors
   - `npm run lint` — 0 errors
   - `npm test` — full Vitest suite + new unit/conformance tests for `SimliAvatarProvider`, `HeyGenAvatarProvider`, `TavusAvatarProvider`, `useAvatarStream` JSON/SDP parsing, composite audio mixing, and video-relative timestamp anchoring
   - `npm run manifest` — preservation baseline clean
   - `npm run build` — Next.js 16 Turbopack production build green
2. **Real Browser Smoke Test**
   - Launch local dev server and verify in a real browser: Invitation link → Pre-Check → Zoom-style 2-up room → Studio Orb / WebRTC Avatar → Live Coding + Run Code → Whiteboard → Recording upload → Recruiter Report playback with clickable video chapters.
3. **Production Go-Live Prerequisites (Owner-Controlled — No Unapproved Prod Changes)**
   - Complete isolated scratch rehearsal & apply pending Supabase migrations (`t14b_ats_integration` + migrations 5–13).
   - Add chosen avatar provider key in Vercel (`SIMLI_API_KEY` + `SIMLI_FACE_ID`, or `HEYGEN_API_KEY`, or `TAVUS_API_KEY` + `TAVUS_REPLICA_ID`).
   - Add Inngest keys (`INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`) in Vercel for automated report/credential/instant-offer workflows.
   - Commit & push verified code to `main` (triggering Vercel deployment) and deploy updated `relay/` to Fly.io if relay changes were made.

---

## 4. Recommended Execution Order

1. **Workstream 1** (Real WebRTC Avatar + Simli/HeyGen/Tavus fixes + Studio Orb fallback)
2. **Workstream 2** (Dual-Audio + Screen Composite Recording)
3. **Workstream 4** (Relay Vision & Code Context Verification)
4. **Workstream 3** (Micro1 / Mercor Studio Room Redesign & Live Competency Progress)
5. **Workstream 5** (Decision-Grade Recruiter Report with Video Chapters & Code/Whiteboard Artifacts)
6. **Workstream 6** (Full Verification Gates + Browser Smoke Test)

---

## 5. Questions for Your Review Before Executing

1. **Avatar Provider Preference:** Which photorealistic avatar provider do you want as the primary live video engine?
   - **Simli** *(Recommended with Gemini Live — lowest latency, direct PCM audio-to-video lip-sync so Aria keeps her exact Gemini voice)*
   - **HeyGen Interactive Avatar**
   - **Tavus CVI**
   - *(All three will be properly wired behind `lib/contracts/avatar.ts` + the Mercor-style Studio Orb fallback works immediately with zero API keys.)*
2. **Scope Approval:** Should I execute **Workstreams 1 through 5** sequentially right now, running all verification gates after each workstream, and leave git push / production DB untouched until you explicitly approve?
