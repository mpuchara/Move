# MOVE 1.0.0-rc.22 — hardware acceptance checklist

This is a release candidate. Logic tests and mock integration do not establish device compatibility.

## Installation
- [ ] Android Actions workflow succeeds at the commit under test, including Chromium smoke test.
- [ ] Download the artifact MOVE-1.0.0-rc.22-test, unpack ZIP, compare SHA-256, install APK.
- [ ] Open app; confirm version, landscape, four profiles and three games.
- [ ] Enable Wi-Fi / Smart View and mirror full phone screen to TV.
- [ ] Grant camera permission; verify denied permission yields an actionable error and retry. Disconnect/revoke camera and verify graceful recovery.
- [ ] With internet disabled (Wi-Fi enabled only for local mirroring if required), start camera and all three games. Confirm local model loads.

## RC10 short pairing
- [ ] Enter only IP and port on TV; compare code and approve on phone; automatic redirect; no token typing.
- [ ] Reject unpaired state access, wrong confirmation, expired request and old session after re-pair.
- [ ] Verify on a real TV with port 8080 and occupied-port fallback.

## RC9 final checks
- [ ] TV must draw frames before connection is accepted. Freeze receiver JavaScript or disconnect Wi-Fi; phone pauses. Duplicate polls alone must not count.
- [ ] Compare acknowledgement age with independent high-speed video; it is not display latency.
- [ ] 30-minute real-device session, measure thermal, battery, FPS, sample age and receiver performance. Check all three games, repeated pause/reconnect and profile persistence.

## RC8 backup / update
- [ ] Browser and Android: export, restore, cancel, undo; reject invalid/oversized files; compare all four profiles, old records and compensation categories.
- [ ] Test document picker cancellation and permissions; file remains local unless user selects a cloud-backed document provider.
- [ ] Configure stable key securely; verify two successive APKs with identical certificate SHA-256; update without deleting app and confirm records preserved.
- [ ] Download page chooses successful nonexpired artifact, and fallback works when API inaccessible.

## RC7 presentation and records
- [ ] Compare Rail Rush labels, runner animation, trains and HUD on phone and TV; verify 3 difficulty levels, Eco and High modes.
- [ ] Test boxing active target, combo indicator, goal net and final overtime.
- [ ] Check legacy records remain intact, direct/mirror/LAN records separated, profile history tagged and demo does not save. Change TV tolerance and verify distinct ranking category.
- [ ] Background a LAN run and verify it becomes unranked if continued after loss of the server.

## RC6 MOVE Sync
- [ ] Native JVM integration test passes (session URL, read-only endpoints, asset allow-list, stale connection, shutdown).
- [ ] Android: enable LAN receiver; TV opens full session URL on same network with internet disconnected.
- [ ] Compare all three games, outfits, score, menus and pause between screens; sound remains on phone.
- [ ] Record RTT, buffer, dropped connection; unplug TV network and confirm phone pauses, receiver stale overlay.
- [ ] Restart receiver after backgrounding; old URL must fail. Check no images, landmarks or profile names in payload.
- [ ] Compare action-to-TV latency against Smart View with external high-speed video. Do not equate RTT with display latency.

## RC5 motion pipeline
- [ ] CI real packaged-model smoke passes; log actual Worker/Main backend. Blank-frame inference is not a human gesture accuracy test.
- [ ] Verify Worker or Main backend on diagnostics, including fallback on older WebViews.
- [ ] Compare sample age, FPS, camera orientation, lighting and missed gestures on real devices.
- [ ] Test forward light punches versus lateral extension and static guard, with child/adult framing.
- [ ] Check calibration interruptions and weak motions; repeat with the full body visible.

## RC4 regressions
- [ ] Standing still does not increase active time; passive jet flight does not count.
- [ ] Partial lower-body tracking over 350 ms pauses play; return to full frame restores tracking.
- [ ] Last active sports target resolves before final results; goalkeeper does not save before arrival.
- [ ] Force a long frame stall and confirm explicit technical pause.

## TV timing
- [ ] Open TV settings, photograph both clocks at once, repeat several times and enter typical difference.
- [ ] Compare zero compensation and measured compensation for late jumps, dodges, punches and goalkeeper saves; missed reactions must still fail.
- [ ] Repeat after changing TV picture mode or wireless connection. Measure action-to-TV response separately.

## Motion / TV
Place the phone securely under the TV with camera facing player. Clear the surrounding space; use gentle movements, no contact with objects. Keep head, hands and feet visible.
- [ ] Standing calibration, front and rear camera, child/adult framing.
- [ ] Lower both hands, raise both for 0.9 s to start.
- [ ] Rail Rush: run, stop, left/right, jump, crouch, collect coins, ramp, rooftop, jetpack.
- [ ] Boxing: left/right targets; verify no repeated hit for held extension.
- [ ] Goalkeeper: six zones and timing.
- [ ] Cross wrists over chest for 1.4 s; release; both hands resume.
- [ ] Pause then one hand ends; result then one hand opens game picker. One hand cycles; both select. Lower hands between commands.
- [ ] Confirm camera remains available between games; verify deliberate commands and no accidental ones during ordinary play.
- [ ] Step out of frame, return; check tracking-loss pause and recovery.
- [ ] Background app, return; confirm pause and recovery.
- [ ] Verify game records per profile and difficulty; demo does not save.

## Performance / feedback
- [ ] Record phone model, Android and WebView version, TV/mirroring method.
- [ ] Record AI FPS, inference ms, render FPS, render ms and quality mode after 1, 5 and 10 minutes.
- [ ] Check heat, battery change, gesture accuracy and TV delay; measure end-to-end delay separately (local FPS is not TV latency).
- [ ] Note failures with game, gesture, camera, environment, version and reproduction steps. No personal camera recordings are required.

## Release gate
A successful signed test APK build, successful offline camera startup, verified TV mirroring and satisfactory on-device gesture tests are required before calling this stable 1.0. Production distribution also requires checking standalone model terms and stable signing. The current artifact uses debug signing.

## RC22 stability
- [ ] Verify target vs actual AI FPS in Eco/Balanced/High and automatic quality on real Android hardware.
- [ ] Lose camera briefly, return and verify two fresh usable results resume the same round; navigate away during recovery and confirm no camera reopens.
- [ ] Simulate slow inference and verify calibration/start, no stale gestures and consistent phone/TV tracking indicators.
