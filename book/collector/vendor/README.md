# Same-origin visual research dependencies

Only the research route loads these files, after choosing a photo or running OCR.
Workers run on-device and the browser sends GET requests only for program assets,
the work index and existing museum derivatives.

- `opencv.js`: `@techstark/opencv-js@4.10.0-release.1`, ORB, Hamming matcher and RANSAC perspective registration. Apache-2.0.
- `tesseract.min.js`, `worker.min.js`: `tesseract.js@6.0.1`, Apache-2.0.
- `tesseract-core-lstm.wasm.js`: `tesseract.js-core@6.0.0`, universal LSTM build for browsers without SIMD. Apache-2.0.
- `fra.traineddata.gz`: `@tesseract.js-data/fra@1.0.0`, `4.0.0_best_int` French model from Tesseract, Apache-2.0 (see https://github.com/tesseract-ocr/tessdata_best).

The release uses the pinned npm assets unchanged. No CDN request at runtime.
