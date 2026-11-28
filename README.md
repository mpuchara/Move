# MOVE — Rail Rush

**v1.0.0-rc.22 | Voxel Rail Rush release candidate** • [Launch on GitHub Pages](https://mpuchara.github.io/Move/)

An original three-lane railway runner controlled with your body. The phone runs both the game and local pose inference; mirror its screen to a TV. No TV app, pairing code, separate motion service or dedicated console.

## Android APK (v1.0.0-rc.22 development build)

CI uses Ubuntu 24.04 with the runner's installed Android command-line tools. It installs SDK 35 and build-tools 35.0.0 directly; the deprecated SDK `tools` package is not requested.

[Android APK workflow](https://github.com/mpuchara/Move/actions/workflows/android.yml) produces an artifact named **MOVE-1.0.0-rc.22-test**, containing an APK and SHA-256 checksum, once the build succeeds. Download the artifact ZIP, unpack it and install the APK. Android 8.0+ with an up-to-date System WebView is the minimum configured target; actual device compatibility remains untested. This is a debug-signed test build, not a Play Store release. A new build may use a different debug signing key, requiring uninstall/reinstall and losing local app data. Web browser profiles and APK profiles are separate storage origins.

The app uses an Android Activity and isolated WebView (INTERNET permission for the opt-in LAN receiver), with HTML/JS, MediaPipe WASM and Pose Landmarker Lite bundled at build time. It opens in landscape and asks only for camera permission. Camera inference uses the same local game engine as the website; it is not a native Kotlin/Java pose pipeline. Smart View remains the system-level screen mirroring mechanism. Internet is required at build time, not intended at runtime. Airplane-mode and camera tests on a real phone are still required; Wi-Fi may need to be enabled separately for screen mirroring.

Build locally (JDK 17, Gradle 8.9, Android SDK 35, Node/npm, curl, Python 3):
```bash
node test.mjs
bash android/prepare-assets.sh
gradle -p android :app:assembleDebug
```

See android/THIRD_PARTY_NOTICES.txt. Verify the standalone model's redistribution terms and set up a stable private signing key before production distribution.

## RC22 adaptive AI and recovery

AI submission follows Eco/Balanced/High caps (18/24/30 FPS) and measured inference cost; synchronous CPU gets additional UI headroom (down to 2 FPS in overload); a long render stall skips physics catch-up and only enters tracking-loss mode if the last control sample is no longer fresh. Such low inference rates are degraded operation, not adequate for reliable jumps. Shared freshness policy distinguishes sample age (520 ms), usable control (650 ms) and tracking timeout (900 ms); initial calibration still needs 12 stable samples; regular slow samples up to 550 ms apart are accepted, larger gaps restart calibration. Recovery requires two fresh usable poses, uses generation guards to discard outdated async results and measures actual camera video progression. Diagnostics include target AI FPS, actual render FPS and quality. Gameplay, art and speed remain unchanged. Device performance is not yet verified.

## RC21 voxel runner and faster traversal

The shared Canvas renderer draws a rear-facing cuboid adventurer with a square head, brown hair, turquoise shirt, indigo trousers and rigid front/back limb swings. Existing outfit choices remain available. Gait depends on distance and pace, is stationary at rest, and works identically on the phone and TV. Normal full-pace starting speed increases from 10 to 13.5 world units/s; gentle pace uses a 0.8 power response. Obstacle spacing and warning range increase to preserve reaction time; no pose threshold changes. Records remain stored, but scores from previous speeds are not directly comparable. Physical TV and camera testing pending.

## RC20 recovery and automatic diagnostic

Android starts local trace at camera calibration by default for this test release; the player can stop recording in AI diagnostics. A visible LOG indicator reports acknowledgement or failure. The first heartbeat writes before pose detection, later heartbeats report missing AI frames; the file uses a .txt extension with JSON Lines content so Android file pickers can attach it. Slow samples up to 520 ms are accepted, cadence tolerates 550 ms gaps while jump requires fresher frames. A watchdog restarts the pose pipeline on CPU after a sustained loss of inference, reopens a frozen capture when needed, and preserves the round. Physical validation required.

## RC19 live diagnostic file

On Android, enable AI diagnostics and tap Zapisuj ruch once. A session creates one MOVE-motion-*.jsonl in public Downloads, writes the first sample immediately and appends complete JSON batches about every 3 seconds, off the UI thread. Pause/end/stop flush the tail; no chooser or automatic upload. Each line contains a versioned trace batch with sequence IDs. Android 10+ uses MediaStore Downloads; Android 8–9 needs legacy storage permission. Browser keeps explicit JSON export. The file may contain body-motion data; share voluntarily. Physical-device validation pending.

## RC18 motion resilience and trace

Rail Rush can continue with one visible knee+ankle pair using hip-relative lift; 3D knee angles support front-to-back motion, and running jumps require more symmetric evidence to reduce false jumps. Stalled capture invalidates stale gestures and a jump can exit a previous crouch. Enable AI diagnostics on the phone and explicitly start the motion trace, then stop and export JSON. It stores a rolling 720 numeric samples (normally about 36 seconds at 20 Hz, possibly shorter with events), no pixels, audio, names or automatic upload. Coordinates and aspect are quantized by 1000; indices identify the original MediaPipe landmark slots, omitted entries are null. Export may contain body-motion data; share voluntarily. Physical validation remains pending.

## RC17 motion input

Original implementation inspired by [Neon Dash](https://github.com/Pandey-Shishir/neon-dash), [Pose Runner](https://github.com/Chuyuyan/webcam-pose-runner) and [IRLSurfer](https://github.com/OJ102/IRLSurfer): standing noise calibration, adaptive lateral filtering, alternating-step cadence and adaptive hold, knee/ankle fallback, optional world-landmark knee angles, bilateral jump evidence and bounded occlusion grace. Full-body calibration and the existing safety pause remain; Rail Rush can continue with either reliable lower-joint pair. Synthetic regression cases cover variable frame rates, gentle jogs, intermittent ankle loss and stationary noise. Physical-camera validation is still required. No third-party code copied.

## RC16 voxel graphics

Rail Rush uses original procedural block art: three biomes (green woodland, desert and snow), square clouds and sun, cuboid trees, mine wagons, wooden obstacles, emerald-colored collectibles and an articulated block avatar. The phone and both TV receivers share the art; the simulation, pose input and sync protocol are unchanged. This is a perspective Canvas renderer, not a full 3D engine. No Minecraft assets are bundled.

## RC15 responsiveness and TV quality
- Compatible TV starts with a 960×540 / 24 fps target; adapts to 1280×720 / 30 fps under sustained headroom or 640×360 / 15 fps under load. Actual resolution is bounded by the rendered canvas, actual FPS by render/encode/network/display. Async JPEG encoding, one in flight, stale frames discarded, no duplicate payloads. TV shows actual decoded resolution and FPS.
- Active pose inference targets 30 FPS independently of graphics preset. Camera freshness uses the post-inference clock; loss pause threshold is 450 ms, movement remains freshness bounded. Rail acceleration/deceleration and lane interpolation are faster. Device measurements and image-quality validation remain required.
- Local rendering TV targets 60 FPS and ~30 Hz state polling; compatibility mode remains default.

## RC14 reliable round start
After calibration the game starts automatically after five seconds of fresh full-body tracking and a connected TV (if selected). A two-arm raise above shoulder height for 450 ms or START TERAZ starts sooner; no center-lane prerequisite. Missing wrists may use raised elbows. In-game menu gestures retain their original safeguards. Both TV receivers show the countdown or the explicit tracking/TV blocker. No start while the selected receiver is disconnected. Physical device validation remains necessary.

## RC13 hardware feedback: compatible TV and sensitive movement
- Default paired TV receiver uses an ES5 XHR/image path displaying the phone game canvas only (640x360 JPEG, up to 12 fps). No camera frames or landmarks are sent. Local Canvas rendering is still available via a link and has lower network/encoding overhead. Compatibility mode is experimental and may have higher latency; it requests frames only while active.
- Both receivers expose the version, mode and state sequence; game overlays no longer cover the full screen. Receiver acknowledges a rendered or decoded frame, not just polling.
- Lane threshold reduced to 0.24 shoulder widths and jump to 0.085; both feet and torso must rise to avoid a normal step triggering a jump. Browser test checks avatar position and height. Actual TV and human motion require device validation.

## RC12 guided start and low-threshold running
- Play opens a display setup step first. Native MOVE Sync starts automatically, confirms rendered state and advances to camera calibration after a short connection confirmation. A manual continue or phone/Smart View option remains. Calibration precedes the final start. TV shows the corresponding step instead of requiring a return to a separate menu.
- Running threshold reduced from 0.17 to 0.075 shoulder widths; neutral leg asymmetry calibrated, small coherent knee/ankle movement or clear single-joint lift accepted. Neutral re-arms a same-leg step, cadence hold 850 ms, static leg and noise cannot sustain running. Hardware validation remains required.
- RC11 APK build failed because esbuild cannot downlevel all syntax to Chrome 49. RC12 targets Chrome 58, retaining classic script and compatibility shims; older TV engines remain unverified.

## RC11 device feedback fixes
- Main camera play action is prominent; paired TV offers a direct camera-start button. Demo is explicitly separate and uses automatic running. Camera runs cannot start without a fresh, calibrated full-body pose. HUD exposes camera/demo, motion, lane and tracking.
- Android bundles a classic TV receiver script targeted at older Chromium (Chrome 58 target (corrected in RC12)) with limited API shims and XHR transport. The actual TV browser is still unverified. Receiver reports draw failures instead of silently appearing connected.
- Browser integration verifies stationary and alternating-leg input affects actual distance. Separate TV browser test checks pixels, mode, render acknowledgements and disconnect.

## RC10 short TV pairing

The app shows only the local IPv4 address and port (normally 8080, with a fallback free port). Enter it in the TV browser, e.g. http://192.168.1.23:8080. The TV displays a four-digit comparison code; verify the identical code on the phone and tap confirmation. No code entry on the TV. The browser automatically opens a strong random session URL after approval. Pending requests expire after 90 seconds; approving a new TV invalidates the previous session. HTTP remains unencrypted on a trusted LAN. Do not approve unknown requests.

## RC9 receiver and stability audit

- TV acknowledges the timestamp of a drawn snapshot on its next state request. Phone requires a fresh, advancing acknowledgement from a recently published snapshot. Polling alone, duplicate acknowledgements and stale source states cannot keep the connection alive.
- LAN reaction allowance now uses bounded (55–250 ms) smoothed publication-to-acknowledgement age plus local input margin, frozen at run start. This is a conservative software estimate including return/poll delay, NOT physical TV display or motion-to-photon timing.
- Receiver avoids repeated HUD writes; adaptive quality also considers asynchronous sample age. Full tracking freshness is checked on resume and lost-mode recovery waits for TV.
- 30-minute simulated engine and bounded-buffer soak coverage. Real device thermal/battery and display compatibility remain unverified.

## RC8 backups and APK signing

- Player picker exports all four profiles to a JSON file and imports a versioned backup with explicit replacement confirmation. The previous profile set is stored locally for undo. Export is local: browser download or Android Storage Access Framework; no server or extra storage permission. Backups contain personal profile names and training history. Device settings such as camera, TV and quality are deliberately not included.
- Android CI optionally signs a non-debug release APK with a privately configured persistent key and checks its SHA-256 certificate fingerprint. Until configured, builds are debug-signed; stable-signing requests fail rather than silently fall back. The archive reports signing mode and certificate. See SIGNING.md.
- [Download page](https://mpuchara.github.io/Move/download.html) discovers successful, unexpired test artifacts via the public GitHub API and falls back to Actions if unavailable. No public GitHub Release is created automatically. Standalone pose model redistribution terms remain a production-release gate.
- RC7 and earlier did not have portable backups; do not uninstall a differently signed existing app just to get RC8 if its data must be retained.

## RC7 visual polish and fair rankings

- Shared renderer: clearer rail contrast and train front detail, distance-driven articulated runner knees/elbows, contextual obstacle labels, boxing target pulses, goal net and combo indicators. Eco remains simplified; the art is procedural perspective Canvas, not a new 3D engine.
- HUD: speed and mission positioned relative to the full gameplay area; TV receives mission progress, power-ups and overtime/combo indicators. No new camera data in LAN snapshots.
- A08: new records separated by player, game, difficulty and actual compensation class (direct, Smart View, MOVE Sync with applied tolerance rounded upward to 25 ms). Existing mixed records remain visible as historical, not used as new category bests. Demo does not save; runs that switch away from active LAN on background/stop are unranked but may retain activity/history. Classification is based on configured mode, not proof of display method. Physical display latency and ranking fairness need real testing.

## RC6 MOVE Sync (experimental, Android APK)

Enable TV settings → Uruchom odbiornik. Open the short local HTTP address on the TV browser on the same Wi-Fi/Ethernet LAN. Compare the four-digit codes and approve on the phone. Start a game after connection. No account or internet service is used; Android INTERNET permission is now required for the local server. The game WebView remains restricted to its packaged origin. Receiver is read-only, scoped to a random session URL, serves only allow-listed assets and game snapshots, and stops when the app is backgrounded or the user disables it. Use a trusted LAN: HTTP is not encrypted, and anyone with the URL can view the game state. No profile names, histories, camera images or landmarks are included. Audio remains on phone. Browser-only edition retains Smart View.

Phone runs the authoritative simulation. Receiver polls at a target 20 Hz, renders using shared renderer and interpolates between snapshots using server-clock offset estimated from request RTT. No extrapolation; stale screen after 700 ms and phone pauses after receiver disconnects (if connected when run began). Initial LAN mode uses a provisional 70 ms presentation allowance plus local input margin; reported RTT and interpolation buffer are NOT measured motion-to-photon latency. No rollback or display-clock feedback yet. Older TV browsers and client-isolated Wi-Fi may not work. Physical latency and compatibility need testing.

## RC5 motion pipeline

- Prefer a dedicated classic Worker when Worker, OffscreenCanvas and createImageBitmap are available; only one frame can be in flight, stale results over 220 ms are discarded, and initialization/runtime failures fall back to main-thread inference. No image frames are uploaded. `?ai=main` forces compatibility mode for browser diagnostics.
- Gesture timestamps follow the captured sample rather than result receipt. Diagnostics show processing backend and approximate sample age, not physical camera-to-screen latency.
- Boxing uses MediaPipe world landmarks for 3D elbow angle and reach when valid; falls back to 2D and re-arms when coordinate space changes. Calibration rejects sparse samples and weak gestures; standing reference uses medians.
- Actual device worker compatibility, thermal performance, and pose accuracy are not yet verified. CI reported a successful real CPU inference on a blank frame (228.5 ms on that runner); the original pipeline probe failed its 220 ms production freshness budget. RC6 separates the real-model compatibility smoke budget (1500 ms) from the unchanged 220 ms gameplay freshness limit. CI now runs the bundled MediaPipe CPU model on a blank frame without external requests and probes the Worker-preferred pipeline with compatibility fallback. This verifies model loading and inference, not human pose accuracy.

## RC4 audit fixes

- A01: reaction grace is limited by both time and a maximum 2.5 m of relative travel after first detected contact (plus one physics substep); this is still a compatibility-mode approximation, not TV presentation synchronization.
- A02: stationary poses and passive jet flight do not count as activity; full fresh pose required. Prior activity totals cannot be reconstructed reliably and are retained.
- A04: partial leg occlusion during crouching is tolerated for up to 250 ms, then tracking is invalidated. App pauses when full tracking is stale for over 350 ms or visible pose over 300 ms.
- A05: late pickups cannot be collected more than 3 m behind the player.
- A06/A10: goalkeeper saves resolve at ball arrival; final active sport target gets its own deadline after the 30-second round timer expires. No additional target starts in overtime.
- A07: frame gaps up to 250 ms use bounded physics substeps; larger gaps trigger explicit technical pause, rather than silently dropping gameplay time.

Remaining audit items: actual model/hardware accuracy (A03), separate record policies for compensated play (A08), stable signing (A09), module separation (A11), visual polish (A12), and full MOVE Sync architecture.

## TV latency compensation (introduced in v1.0.0-rc.3)

- In a game's menu, select **TV: wył.**. The live monotonic millisecond clock is updated on each animation frame. With screen mirroring active, photograph phone and TV together using another device. Subtract the TV clock from the phone clock; repeat several times and enter the typical difference (0–600 ms, 10 ms increments). Zero disables compensation. The setting is stored locally for the device.
- A camera-mode run freezes a bounded reaction allowance: measured TV delay plus an estimated 50–150 ms input margin based on local inference timing and pose frame rate, capped at 750 ms. Rail Rush defers collision verdicts and briefly retains passed pickups within the spatial limits above; Boxing and Goalkeeper extend target deadlines. Unanswered hazards still count. Demo runs are unchanged. This changes game adjudication, not screen-mirroring latency; no display timestamps are received from the TV. The clock measurement is approximate and should be repeated when TV mode or mirroring changes.
- Prefer TV game mode if available; keep both screens visible for calibration. Real-device accuracy, changing buffer delay and action-to-TV feedback latency require testing.

## New in v1.0.0-rc.2

- Browser integration smoke test in Android CI: all three demos, synthetic gestures through a real browser's fake video camera, navigation, and local record isolation. This is not a real pose-model accuracy test.
- Startup watchdog and actionable camera permission/availability errors. Camera tracks are disabled when the page is hidden and resumed when visible. A disconnected camera returns to the game menu; the interrupted run is abandoned.
- APK CI verifies package version and expected INTERNET permission, in addition to signature and packaged assets. A successful workflow exposes the installable APK in its Artifacts section.

## Hands-free controls (introduced in v1.0.0-rc.1)

After choosing a profile and game, enable the camera and stand in the calibration frame. Deliberate gestures allow subsequent play without touching the phone:
- Ready: both hands above head for 0.9 s to start.
- During play: cross wrists over the chest for 1.4 s to pause. Rail Rush's original jetpack gesture is unchanged.
- Paused: both hands above head to resume, one hand to end and save the run.
- Results: both hands to replay, one hand to open the game picker while keeping the camera active.
- Game picker with active camera: one hand on the left/right cycles the highlighted game, both select it; calibration then restarts.

Lower both hands between commands. Incomplete tracking and interrupted samples cannot complete a dwell gesture. Ordinary tap controls remain available. The first selection and camera permission still require interaction with the phone. This is a release candidate, not a hardware-validated release. See TESTING.md.

## New in v0.9.0

- Select a player, then select Rail Rush, Boxing or Goalkeeper. All three use the same camera and calibration lifecycle, quality settings and offline Android shell.
- Boxing: 30-second target practice. Bend and extend an arm toward the lit left/right target. The detector uses elbow angle, extension speed and a cooldown; it is a lightweight 2D landmark heuristic, not validated on hardware. No physical contact is needed. Demo controls: left/right arrows.
- Goalkeeper: 30-second rounds, six hand-position zones relative to the shoulders and hips. Move hands to the ball's target zone before arrival. Demo controls: hold 1–6 or use the on-screen zone buttons.
- Difficulty adjusts target duration; combos award extra points. Separate per-player, per-difficulty sport bests and cumulative hits; demo mode does not update records. Existing Rail Rush progression is retained.
- Clear space around the player; use gentle arm movements. The new games are prototypes and require real-camera validation.

## New in v0.8.0

- Railway ramps lead to stationary train roofs, with separate elevated coin trails. Running, jumping, crouching and switching lanes also work on roofs; leaving the roof returns the player to ground under gravity. Ground-level players cannot simply teleport onto a roof.
- Approaching trains move toward the player within a bounded 5 m segment and then stop. This keeps the alternate ground route open; they are not yet continuously moving traffic.
- Periodic railway tunnels with walls, ceiling and light fixtures (575–690 m of each 780 m loop). Tunnel scenery is decorative and does not limit jetpack height.
- The HUD shows distance accumulated on train roofs. The renderer remains perspective Canvas rather than full polygonal 3D.
- Synthetic tests check ramps, roof collection, jumps, side exits, collision and bounded train motion. Real camera gestures and visual performance remain unverified.

## New in v0.7.0

- Auto quality starts at Balanced, lowers quality after sustained overload and raises it after sustained headroom. Manual Eco / Standard / High overrides are saved on the device.
- Render resolution targets: 800×450 / 1024×576 / 1280×720. Frame-rate caps: 30 / 45 / 60 FPS. Pose detection targets: 18 / 24 / 30 FPS, subject to camera, WebView and device speed.
- Batched track geometry, fewer distant details in Eco, bounded particles, HUD refresh up to 10 Hz with unchanged text/width suppressed. Menus render at up to 8 FPS; pose inference stops outside camera-use modes and in hidden pages.
- Slow frames use bounded physics substeps, reducing time lost during inference stalls. RC4 supersedes this with 250 ms catch-up and explicit technical pauses for longer stalls.
- AI diagnostic panel shows measured render FPS and draw time in addition to inference FPS and time. These measure local processing only, not camera-to-TV or gesture-to-screen latency. No real-device power, thermal or latency benchmarks yet.

## Start (Android / Samsung)

1. Connect the phone and TV to the same network and enable screen mirroring (Samsung Smart View or a compatible mirroring receiver). Use screen mirroring, not video casting or DeX.
2. Open the HTTPS game URL in Chrome and rotate the phone to landscape.
3. Put the phone on a stable stand below the TV, front camera facing the player. Keep your entire body, including head, hands and feet, in frame. Clear the space around you.
4. Select one of four player profiles, select a game, then choose **Uruchom kamerę** and grant camera access. The first launch downloads MediaPipe WASM and its pose model.
5. Stand still in the middle for calibration. Optionally select **Kalibracja ruchów** for four guided exercises (side movement, jump, crouch, run), five seconds each. Move back to the middle and raise both hands above your head to start. Lower hands before raising them again.
6. Run in place to move; pace slows when you stop. Shift your body left/right into the corresponding lane, jump over low hurdles, crouch under gates, avoid trains and collect coins. Pick up a turquoise jetpack and raise both hands to activate seven seconds of flight.
7. For troubleshooting without camera, choose **Tryb testowy**: touch arrows or keyboard left/right/up/down, J for jetpack and P/Escape for pause. Test mode moves automatically.

Three lives, brief invulnerability after a hit, increasing speed, distance, coins, score and a local best score. Loss of full-body tracking pauses the run. The game attempts fullscreen, orientation lock and screen wake lock where supported.

## New in v0.5.0

- Four player slots, selected before entering the game menu. Each has a separate name, avatar, outfit, difficulty setting, lifetime achievements, trail choice and difficulty-specific records.
- Eight selectable avatar icons and four freely selectable outfit palettes. The outfit changes the actual runner's clothing and cap.
- Previous v0.4 progression and difficulty are migrated once into player 1. Earlier v0.3 global scores remain unmigrated. Other slots start empty.
- Each completed camera-mode run stores date, distance, coins, score, jumps, difficulty and estimated movement time. Lifetime movement time and jumps accumulate; the 30 most recent runs are retained (eight shown in the profile screen). Movement time is estimated from recognized pace, crouch or jump, excluding pause and jetpack-only flight. It is not a medical or fitness-grade measurement.
- Use Pause → **Zakończ bieg** to finish and save a camera-mode run without losing all lives. Returning directly to the menu abandons the current run. Demo runs never contribute to history or achievements.
- All profile data stays in browser localStorage on the phone. Clearing site data deletes it; no account or cross-device synchronization. Calibration is still session-specific.

## New in v0.4.0

- Three difficulty presets: easy (4 lives, slower pace, wider spacing), normal (3 lives), hard (2 lives, faster pace and more double obstacles). The selection is remembered locally.
- Automatic power-ups on collection: magnet (10 s, coins across lanes), shield (15 s or one blocked collision), double points (12 s). Jetpack remains gesture-activated.
- Five missions per run: 200 m, 30 coins, 10 jumps, 12 passed obstacles and two jetpack activations. Each grants bonus points once. Current mission and active power-up timers appear in the HUD.
- Completed camera-mode runs contribute to lifetime distance, coins, missions and per-difficulty best scores. Four achievements, three unlockable colored trail effects plus the default appearance. Test mode does not update persistent rewards. No server, purchase or account. Old v0.3 global best scores are not imported into difficulty-specific records.

## New in v0.3.0

- Three rotating railway environments every 260 m: green suburbs, urban station and golden hour.
- Three train liveries, spinning and floating coins, detailed jetpack pickups, animated running/jump poses, particle effects and collision flash.
- Original synthesized Web Audio effects for pickups, footsteps, jumping, jetpack activation, collisions and game over. Sound can be toggled and the preference is stored locally. No copyrighted audio assets or media downloads.
- Coin streaks increase pickup points up to 3×; missing a coin or a collision breaks the streak. Jetpack flight lasts seven seconds, automatically moves forward and attracts nearby coins.
- Perspective Canvas artwork remains procedural, not full polygonal 3D. No hardware FPS or audio latency measurement yet.

## Diagnostics (v0.2.0)

- Choose front or rear camera from the main menu; both assume the lens faces the player.
- The **AI** button displays camera resolution, inferred FPS, model execution time, GPU/CPU delegate, lane, pace, last gesture, and jump/crouch thresholds. The skeleton overlay appears during calibration; in-game camera preview is hidden unless diagnostics is enabled.
- Thresholds are personalized for the current calibration session, not persisted. Weak samples retain default thresholds.
- Tracking requires full-body framing for initial calibration and recovery. Brief leg occlusion during a recognized crouch is tolerated.
- Synthetic tests cover alternating steps, slowing when still, dropout, rearming jump, calibration, collision handling and pickups. They do not prove accuracy on a real camera.

## Deployment

GitHub Pages: Settings → Pages → Build and deployment → Source → **GitHub Actions**. The dedicated `Deploy MOVE to GitHub Pages` workflow publishes the web game independently of Android builds on changes to main, or via manual Run workflow. GitHub provides HTTPS, which is required for camera access. If the site returns 404, check the deployment run and Pages source before using the launch link. Alternatively serve locally with `python3 -m http.server 8000` and open `http://localhost:8000` on the same computer. Plain HTTP over a LAN IP will not allow camera access on typical browsers.

## Architecture

- `engine.mjs`: independent runner simulation, obstacle/coin generation, collision handling, motion calibration and gesture detector.
- `app.mjs`: Canvas perspective railway renderer, camera via getUserMedia, MediaPipe Tasks Vision 0.10.21 (GPU with CPU fallback), lifecycle, fullscreen and input.
- `index.html`: landscape-first UI.
- `audio.mjs`: original Web Audio synthesis, no assets.
- `progress.mjs`: local lifetime progression and selectable trail rewards.
- `profiles.mjs`: four local player slots, profile customization, migration and bounded run history.
- `test.mjs`: deterministic simulation and synthetic landmark smoke tests. Run `node test.mjs`.

Camera frames are processed on the phone and are not uploaded by the app. Screen mirroring is handled by the phone/TV; the calibration preview is visible on the mirrored screen. The browser edition needs internet to load third-party MediaPipe assets. The Android workflow packages those assets locally, but a successful build and offline startup still require verification. No analytics, account or game server is implemented.

## Design references

The implementation and graphics are original; no source files or assets were copied from the following projects. Their documented design approaches informed this prototype:

- [Pose Runner](https://github.com/Chuyuyan/webcam-pose-runner) (MIT): calibration, normalized pose signals, gesture debouncing, clear coin routes, forgiving collisions and tracking-loss pause.
- [Neon Dash](https://github.com/Pandey-Shishir/neon-dash) (MIT): motion-driven pace through alternating knee lifts and body-relative thresholds. This release adds an optional four-exercise personalized calibration after standing calibration.
- [MoveIt](https://github.com/PlotterOtterGames/moveit): separation of motion recognition and game logic, gesture start and synthetic tests. No license was confirmed, so no code or assets were reused.
- [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js): third-party runtime and model.

## Known limitations and next steps

The camera, real-world gestures, mobile performance and actual TV mirroring latency have not yet been validated on hardware. Synthetic tests do not establish gesture accuracy with real players. Full-body framing is required during play. A test Android WebView package is configured; actual build and on-device behavior must be verified. Next priorities: physical device tuning (especially running vs. jumping and crouching), real-camera tuning of diagnostics and personalized calibration, offline model packaging, native device validation, performance tuning and additional games.

License: MIT.
