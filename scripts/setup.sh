#!/bin/sh
# Run once after npm install. Unpacks the exercise pictures, then downloads the photo AI (SigLIP 2, Apache-2.0, 63 MB).
set -e
cd "$(dirname "$0")/.."
mkdir -p public/ai
chmod +x android/gradlew
[ -d public/ex ] || tar xzf scripts/ex.tgz -C public
f=public/ai/food-vision.onnx; sum=03e61be280fb24114facd87a1e1e6b2b654aad49845686da2f930c72740914aa
if ! echo "$sum  $f" | sha256sum -c - >/dev/null 2>&1; then
  curl -L --fail -o "$f" https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX/resolve/main/onnx/vision_model_q4.onnx
  echo "$sum  $f" | sha256sum -c -
fi
# Text reader for labels and lab reports (Tesseract, Apache-2.0). Kept uncompressed because Android unpacks .gz assets.
mkdir -p public/ai/ocr
cp node_modules/tesseract.js/dist/worker.min.js node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js public/ai/ocr/
gzip -dc node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz > public/ai/ocr/eng.traineddata
