#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/android/app/build/generated/moveAssets"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
rm -rf "$DEST"
mkdir -p "$DEST/mediapipe"
for f in index.html app.mjs engine.mjs audio.mjs progress.mjs profiles.mjs performance.mjs sports.mjs menu-gestures.mjs pose-pipeline.mjs pose-worker.js renderer.mjs sync.mjs receiver.html receiver.mjs receiver-legacy.html receiver-legacy.js LICENSE; do
  cp "$ROOT/$f" "$DEST/$f"
done
npx --yes esbuild@0.25.0 "$ROOT/receiver.mjs" --bundle --target=chrome58 --format=iife --banner:js="$(cat "$ROOT/receiver-compat.js")" --outfile="$DEST/receiver.bundle.js"
npm pack --ignore-scripts --pack-destination "$TMP" @mediapipe/tasks-vision@0.10.21
tar -xzf "$TMP/mediapipe-tasks-vision-0.10.21.tgz" -C "$TMP"
cp "$TMP/package/vision_bundle.mjs" "$DEST/mediapipe/"
cp -R "$TMP/package/wasm" "$DEST/mediapipe/"
cp "$TMP/package/package.json" "$DEST/mediapipe/"
for f in LICENSE LICENSE.txt NOTICE NOTICE.txt; do
  if [[ -f "$TMP/package/$f" ]]; then cp "$TMP/package/$f" "$DEST/mediapipe/$f"; fi
done
curl --fail --location --retry 3 --connect-timeout 20 \
  https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task \
  --output "$DEST/mediapipe/pose_landmarker_lite.task"
cp "$ROOT/android/THIRD_PARTY_NOTICES.txt" "$DEST/THIRD_PARTY_NOTICES.txt"
python3 - "$DEST" <<'PY'
import pathlib, sys, zipfile
root = pathlib.Path(sys.argv[1])
required = ['index.html','app.mjs','engine.mjs','audio.mjs','progress.mjs','profiles.mjs','performance.mjs','sports.mjs','menu-gestures.mjs','pose-pipeline.mjs','pose-worker.js','renderer.mjs','sync.mjs','receiver.html','receiver.mjs','receiver.bundle.js','receiver-legacy.html','receiver-legacy.js','mediapipe/vision_bundle.mjs','mediapipe/wasm/vision_wasm_internal.js','mediapipe/wasm/vision_wasm_internal.wasm','mediapipe/wasm/vision_wasm_nosimd_internal.js','mediapipe/wasm/vision_wasm_nosimd_internal.wasm','mediapipe/pose_landmarker_lite.task']
for rel in required:
    p = root / rel
    if not p.is_file() or p.stat().st_size == 0:
        raise SystemExit('Missing bundled asset: ' + rel)
model = root / required[-1]
if model.stat().st_size < 1000000 or not zipfile.is_zipfile(model):
    raise SystemExit('Invalid pose model bundle')
for wasm in root.glob('mediapipe/wasm/*.wasm'):
    with wasm.open('rb') as f:
        assert f.read(4) == b'\x00asm', f'Invalid WASM: {wasm}'
print('Offline assets verified:', len(required), 'required files')
PY
