/* Same-origin worker. User pixels are transferred in memory and never sent by fetch. */
importScripts("vendor/opencv.js");

const runtime = new Promise(resolve => self.cv.then(module => resolve({ module })));
const loadIndex = () => fetch("index.json").then(response => {
  if (!response.ok) throw Error("index");
  return response.json();
});
const pop = Array.from({ length: 256 }, (_, i) => i.toString(2).replaceAll("0", "").length);
const sampleBytes = [[0, 7], [9, 16], [15, 22], [23, 29], [4, 27], [12, 19], [2, 30], [10, 24]];
const token = (bytes, offset, [a, b]) => (bytes[offset + a] << 4) | (bytes[offset + b] >> 4);
const popHash = (a, b) => {
  let total = 0;
  for (let i = 0; i < 8; i++) total += pop[parseInt(a.slice(i * 2, i * 2 + 2), 16) ^ parseInt(b.slice(i * 2, i * 2 + 2), 16)];
  return total;
};

function extract(cv, image, owned) {
  const own = item => (owned.push(item), item);
  const rgba = own(cv.matFromArray(image.height, image.width, cv.CV_8UC4, image.pixels));
  const gray = own(new cv.Mat());
  cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
  const points = own(new cv.KeyPointVector()), descriptors = own(new cv.Mat());
  const detector = own(new cv.ORB(900));
  detector.detectAndCompute(gray, own(new cv.Mat()), points, descriptors);
  return { rgba, gray, points, descriptors };
}

function rank(cv, photo, hashes, rows, owned) {
  const source = photo.descriptors.data;
  const maps = sampleBytes.map(pair => {
    const counts = new Uint16Array(4096);
    for (let i = 0; i < source.length; i += 32) counts[token(source, i, pair)]++;
    return counts;
  });
  const rough = rows.map(row => {
    const features = Uint8Array.from(atob(row.orb), value => value.charCodeAt(0));
    let vote = 0;
    for (let i = 0; i < features.length; i += 32) {
      let found = 0;
      sampleBytes.forEach((pair, j) => { if (maps[j][token(features, i, pair)]) found++; });
      vote += found >= 5;
    }
    return { row, features, vote, distance: Math.min(...hashes.map(hash => popHash(hash, row.hash))) };
  });
  const selected = new Set([
    ...rough.slice().sort((a, b) => b.vote - a.vote).slice(0, 16),
    ...rough.slice().sort((a, b) => a.distance - b.distance).slice(0, 12),
  ]);
  const matcher = new cv.BFMatcher(cv.NORM_HAMMING, false);
  owned.push(matcher);
  const score = ({ features }) => {
    if (source.length < 64) return 0;
    const target = cv.matFromArray(features.length / 32, 32, cv.CV_8UC1, features);
    const pairs = new cv.DMatchVectorVector();
    let count = 0;
    try {
      matcher.knnMatch(target, photo.descriptors, pairs, 2);
      for (let i = 0; i < pairs.size(); i++) {
        const pair = pairs.get(i);
        if (pair.size() === 2 && pair.get(0).distance < 0.78 * pair.get(1).distance) count++;
        pair.delete();
      }
      return count;
    } finally { pairs.delete(); target.delete(); }
  };
  return [...selected].map(item => ({ ...item, matches: score(item) }))
    .sort((a, b) => b.matches - a.matches || a.distance - b.distance).slice(0, 8)
    .map(({ row: { id, title, image, preview }, matches, distance }) => ({ id, title, image, preview, matches, distance }));
}

function register(cv, photo, target, owned) {
  const own = item => (owned.push(item), item);
  if (photo.descriptors.rows < 8 || target.descriptors.rows < 8) return null;
  const pairs = own(new cv.DMatchVectorVector());
  const matcher = own(new cv.BFMatcher(cv.NORM_HAMMING, false));
  matcher.knnMatch(photo.descriptors, target.descriptors, pairs, 2);
  const src = [], dst = [], used = new Set();
  for (let i = 0; i < pairs.size(); i++) {
    const pair = pairs.get(i);
    if (pair.size() === 2) {
      const best = pair.get(0), second = pair.get(1);
      if (best.distance < 0.76 * second.distance && !used.has(best.trainIdx)) {
        const a = photo.points.get(best.queryIdx).pt, b = target.points.get(best.trainIdx).pt;
        src.push(a.x, a.y); dst.push(b.x, b.y); used.add(best.trainIdx);
      }
    }
    pair.delete();
  }
  if (src.length < 24) return null;
  const from = own(cv.matFromArray(src.length / 2, 1, cv.CV_32FC2, src));
  const to = own(cv.matFromArray(dst.length / 2, 1, cv.CV_32FC2, dst));
  const mask = own(new cv.Mat());
  const model = own(cv.findHomography(from, to, cv.RANSAC, 4, mask, 2500, 0.995));
  if (model.empty()) return null;
  const inliers = mask.data.reduce((sum, value) => sum + Boolean(value), 0);
  const width = target.rgba.cols, height = target.rgba.rows;
  const spread = new Set(), alignedX = [], alignedY = [];
  for (let i = 0; i < mask.data.length; i++) {
    if (!mask.data[i]) continue;
    const x = dst[2 * i] / width, y = dst[2 * i + 1] / height;
    spread.add(Math.floor(x * 4) + 4 * Math.floor(y * 4));
    alignedX.push(x);
    alignedY.push(y);
  }
  if (inliers < 12 || inliers / mask.data.length < 0.30 || spread.size < 4) return null;
  const coverage = axis => {
    axis.sort((a, b) => a - b);
    return axis[Math.floor(0.9 * (axis.length - 1))] - axis[Math.floor(0.1 * (axis.length - 1))];
  };
  // A shared caption or printer's address can form a convincing but narrow band of matches.
  const minimumSpread = inliers < 40 ? 0.08 : 0.025;
  if (coverage(alignedX) < minimumSpread || coverage(alignedY) < minimumSpread) return null;
  const m = model.data64F;
  const errors = [];
  for (let i = 0; i < mask.data.length; i++) {
    if (!mask.data[i]) continue;
    const x = src[2 * i], y = src[2 * i + 1], z = m[6] * x + m[7] * y + m[8];
    errors.push(Math.hypot((m[0] * x + m[1] * y + m[2]) / z - dst[2 * i],
      (m[3] * x + m[4] * y + m[5]) / z - dst[2 * i + 1]));
  }
  errors.sort((a, b) => a - b);
  const warped = own(new cv.Mat());
  cv.warpPerspective(photo.rgba, warped, model, new cv.Size(width, height), cv.INTER_LINEAR,
    cv.BORDER_CONSTANT, new cv.Scalar(0, 0, 0, 0));
  return { width, height, inliers, matches: mask.data.length, residual: errors[Math.floor(errors.length / 2)],
    pixels: new Uint8ClampedArray(warped.data) };
}

self.onmessage = async ({ data }) => {
  const owned = [];
  try {
    const { module: cv } = await runtime;
    const photo = extract(cv, data.photo, owned);
    const result = data.target
      ? register(cv, photo, extract(cv, data.target, owned), owned)
      : rank(cv, photo, data.hashes, (await loadIndex()).rows, owned);
    self.postMessage({ id: data.id, result, heapBytes: cv.HEAPU8?.byteLength || null }, result?.pixels ? [result.pixels.buffer] : []);
  } catch {
    self.postMessage({ id: data.id, error: true });
  } finally {
    owned.reverse().forEach(item => item.delete());
  }
};
