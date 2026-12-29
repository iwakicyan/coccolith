// ============================================================
//  coccolith の全体マップ（緯度経度入り）を PNG に書き出す
//    node scripts/world-map.mjs
//  → documents/map/coccolith-map.png（正距円筒図）と coccolith-map-poles.png（北極・南極）
//
//  陸と海は src/coccolith.js と同じ式（ノイズ・川・極・山）を、ゲームと同じ 64 分割の
//  球メッシュの頂点で評価し、三角形の中を補間して「海面 (364m) より上に出ている所」を陸として塗る
//  （ゲームで見える海岸線とほぼ同じ形になる）。
//  ランドマークなどの座標は src/ から写したもの。動かしたらここも直す。
//
//  向き: 外から見て北が上。ユーザーの言う「東」は lon が減る向きなので、右へ行くほど lon が減る
// ============================================================
import { createNoise3D } from 'simplex-noise'
import Alea from 'alea'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(ROOT, 'documents/map')

// ---- src/constants.js・src/coccolith.js と同じ値 --------------------
const R_C = 358, LAND_LIFT = 9, SEA_FLOOR_DROP = 2, R_OCEAN = 364
const LAND_THRESHOLD = -0.08
const SEGS = 64
const HILL_STEP = 35
const HILLS = [
  { name: '山A', lat: -13.4, lon: -137.4, steps: [20, 6] },
  { name: '山B', lat: -10.5, lon: -171.0, steps: [9, 6] },
  { name: '山C', lat: -53.0, lon:  -44.8, steps: [20, 20, 10] },
  { name: '山D', lat:  67.9, lon: -123.2, steps: [12, 6] },
  { name: '山E', lat:  62.0, lon: -101.4, steps: [16, 8, 6] },
  { name: '山F', lat: -12.2, lon:  -32.7, steps: [16, 8] },
  { name: '山G', lat: -28.2, lon:  -40.6, steps: [10] },
]
const ROUTES = [
  { name: 'Route1', wp: [[8.4,-133],[16,-143],[27,-143],[51,178],[44,165.4],[21,156],[4.7,156],[4.7,-171.8],[-4.5,-171.8],[-4.5,122.7],[-25.8,122.7],[-46.6,93],[-58,93],[-64.2,127],[-64.4,155.5],[-54.4,177.5],[-48.6,-169.9],[-48.6,-149.3],[-29,-140],[-14,-133]] },
  { name: 'Route2', wp: [[23.5,57],[4,18],[4,-1],[33.5,-1],[46,25],[49.4,51.4],[40,107.7],[20.3,117]] },
  { name: 'Route3', wp: [[90,-180],[54,-180]] },
]
// 草地（lat/lon の平面上の多角形。_polyContains と同じ）
const AREAS = [
  { name: '草地1', kind: 'grass', poly: [[11.2,-43.2],[11.0,-46.8],[6.9,-46.8],[6.9,-43.2]] },
  { name: '草地2', kind: 'grass', poly: [[50,-100],[50,-114.6],[30,-114.6],[22.7,-132],[12,-125],[26.5,-100]] },
  { name: '草地3', kind: 'grass', poly: [[66,-145],[56,-176.5],[42,-145],[53.6,-128.4]] },
  { name: '草地4', kind: 'grass', poly: [[59.9,157.6],[59.9,80.2],[44.4,117.3]] },
  { name: '下葉', kind: 'shitaba', poly: [[73.3,7.2],[42.4,-33.8],[42.4,-16.6],[56.3,62.4]] },
  { name: 'field01-1', kind: 'field', poly: [[-60,30],[-37,62],[-43,82],[-60,82]] },
  { name: 'field01-2', kind: 'field', poly: [[-21.7,23.4],[-37.7,15],[-20.5,10.6]] },
  { name: 'field01-3', kind: 'field', poly: [[-44,-134],[-67,-114],[-67,-151.6]] },
]
// 番号つきのランドマーク（[lat, lon] を複数持てる）。dx, dy: ラベルをずらす量 (px)
const LANDMARKS = [
  { n: 1,  name: 'TORCH', at: [[0, 0]] },
  { n: 2,  name: 'forest1', at: [[45, -20]] },
  { n: 3,  name: 'forest1', at: [[54.6, -36.6]] },
  { n: 4,  name: 'forest1', at: [[62.5, 5]] },
  { n: 5,  name: 'Frame群', at: [[8, -8], [8.6, 7], [-6.4, -4.8], [16.8, -4.4], [10.6, 4]] },
  { n: 6,  name: '多角形ドーム・豆腐ハウス', at: [[-45, 150]] },
  { n: 7,  name: '五重塔', at: [[10, -45]] },
  { n: 8,  name: 'ケーキスタンド', at: [[-62, -131]] },
  { n: 9,  name: 'バベルの塔', at: [[-53, -44.8]] },
  { n: 10, name: '螺旋階段×2', at: [[50, -70], [24, -110]] },
  { n: 11, name: 'ChairTree', at: [[65, -180]] },
  { n: 12, name: '塔 tou', at: [[-8.4, 113.8]] },
  { n: 13, name: 'ツリーハウス', at: [[53, -171]] },
  { n: 14, name: '看板 kanban', at: [[83, -160]] },
  { n: 15, name: '柵の花壇・コイン箱・イーゼル', at: [[-5.6, 100], [-6.6, 104]] },
  { n: 16, name: '階段の館', at: [[5.8, -128]] },
  { n: 17, name: 'SShall', at: [[27, 161.9]] },
  { n: 18, name: 'hoason', at: [[24, -86]] },
  { n: 19, name: 'hoisun', at: [[66, 120]] },
  { n: 20, name: '岩のドーム', at: [[41, 88]] },
  { n: 21, name: 'クローゼット', at: [[61, -180]] },
  { n: 22, name: '橋×2', at: [[0, -134], [0, 124]] },
  { n: 23, name: 'モデルルーム×10', at: [[15.4, 150]] },
  { n: 24, name: 'EB_v87', at: [[-72, 90]] },
  { n: 25, name: 'ゴンドラ A→B', at: [[-83, -133], [-73, -133]] },
  { n: 26, name: '光の粒の立ちのぼり', at: [[-11, -136], [-11, -31]] },
  { n: 27, name: 'スポーン（北極）', at: [[90, -180]] },
  { n: 28, name: '台場 daiba', at: [[-25, -180]] },
]
// 小さな記号だけで描くもの
const SMALL = {
  jihanki: [[25.2,-86.7],[65,118],[55,-169.3]],
  mujin: [[13.4,-144.8],[50,21],[-68,153.5],[-72,-115],[18,-46],[-44,155.6],[10,-179],[-4,21],[-68.4,8.6],[-12.6,107.7]],
  bench: [[41.6,167.4],[23,-131.6],[40.4,-168.3],[13,-170],[-3.7,117.6],[40,24.3],[16,-44.7],[-3.7,23],[-42.6,12.5],[63.5,67],[54.6,-170.6],[42.7,-5.7],[42.7,-116],[-10,164],[58,-57],[49,17.5]],
  light: [[-5,-50.6],[-5,-56.7],[-5,-63.3],[-7.9,-69],[-11.7,-74.5],[-15.4,-80.2],[-19,-86],[-40,91],[-40,82.9],[-39.3,74.8],[-38.2,67],[-36.5,59.4],[-33.4,54],[-27.2,54],[-21,54],[51,24],[53.5,33.5],[55.2,44],[55.9,55.1],[55.5,66.3],[54.2,77.1],[52,87],[49,95.8]],
  dote: [[-4.5,-15],[-6,-15],[-7.5,-15],[-4.5,-13.5],[13.5,-8.6],[15,-8.6],[17,-8.6],[19,-8.6],[21,-8.6],[23,-8.6],[25,-8.6],[27,-8.6],[-25,113.6],[-23.5,113.6],[-22,113.6],[-20.5,113.6],[-24,118],[-22.5,118],[-21,118],[33,-166],[5,-167],[-5,-104],[-11,-98],[21,-5],[22.2,-5],[23.4,-5],[24.6,-5],[25.8,-5],[27,-5],[28.2,-5],[29.4,-5],[-12,0],[-12,1.2],[-12,2.4],[-12,3.6],[-10.8,0],[-10.8,1.2],[-10.8,2.4],[-10.8,3.6]],
  tree: [[29,161],[85,-26.8],[85.2,-8.2],[78,7.8],[58,-53.5],[8.2,-127.2],[82.3,-84],[83.5,-81.3],[82,-108],[82,-147],[67,-170],[67.5,-167],[67.5,172.2],[68.5,174.6],[66.6,173.7],[66.7,166],[65,164.3],[67.8,116],[64.3,-156.4],[62,-160.5],[62,-153.3],[61.3,-152],[56,-63.6],[57.3,-62],[51.3,15.2],[51.4,13],[52.5,12.5],[44,-6.2],[45.3,-7],[38.7,-9.3],[-70,50],[-72,47.5],[-75.4,44.5],[-71,-112.3],[-70.4,-110],[46,-77.8],[-47.4,-80.5],[-50.4,-77],[-63,-96],[-65,-93],[-66,-95.2],[-66.6,-80],[-65,-78],[30.5,162.3],[24.7,160],[40,168],[38,168],[73,-8],[72,-9],[72,-5],[68.4,-12],[67,-15],[85,141],[85,153],[82,171.7],[84.6,34],[79,-93],[48.8,-50.5],[48.4,-52.4],[50,-51.4],[-59.3,-151],[-68,162],[-67.7,158],[-78,154.6],[-20,-48],[11,-169],[14.6,-172.3],[12.4,-171.7],[12,-178],[83,-137],[82.8,-94],[-60,-11],[-60,-8.4],[-66.7,-9.5],[-69.3,8.6],[-62,18.5],[-70.8,45.7],[-13.5,108],[-13.7,109.4],[-11.5,107.4],[-6.3,112.3],[-3.5,116.2],[-3.7,120.8],[-10.7,114.8],[-10.3,141],[-11.3,141.5],[-9.8,153],[-62.2,4],[-27,45.5],[-29.6,45.4],[-24,28.2],[-3.4,18.7],[-3.7,7.1],[-3.6,-21.6],[-4.6,-22.6],[-69,-162.4],[-49.4,151.3],[-48,151.7],[-44.7,156.7],[-45,155.2],[-47.3,145],[-48,147],[-10.6,165.7],[42.2,91],[44,85],[44.4,81],[38.4,80.4],[43.7,82.6]],
}

// ---- 地形（src/coccolith.js と同じ） --------------------------------
const noise3D = createNoise3D(Alea('coccolith'))
const D = Math.PI / 180
const dirOf = (lat, lon) => {
  const phi = (90 - lat) * D, th = (lon + 180) * D
  return [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)]
}
const landNoise = (x, y, z) =>
  noise3D(x * 1.8, y * 1.8, z * 1.8) * 0.7 + noise3D(x * 4.2, y * 4.2, z * 4.2) * 0.2 + noise3D(x * 9, y * 9, z * 9) * 0.1
const hillDirs = HILLS.map(h => dirOf(h.lat, h.lon))
function hillLiftAt(x, y, z) {
  let lift = 0
  HILLS.forEach((h, i) => {
    const d = hillDirs[i]
    const arc = R_C * Math.acos(Math.max(-1, Math.min(1, x * d[0] + y * d[1] + z * d[2])))
    lift = Math.max(lift, h.steps[Math.floor(arc / HILL_STEP)] ?? 0)
  })
  return lift
}
// 頂点（three の SphereGeometry(R_C, 64, 64) と同じ並び。ix → lon = -5.625·ix、iy → lat = 90 - 2.8125·iy）
const vR = new Float32Array((SEGS + 1) * (SEGS + 1))   // 頂点の半径
const vH = new Float32Array((SEGS + 1) * (SEGS + 1))   // 山の持ち上げ
for (let iy = 0; iy <= SEGS; iy++) for (let ix = 0; ix <= SEGS; ix++) {
  const u = ix / SEGS, v = iy / SEGS
  const x = -Math.cos(u * 2 * Math.PI) * Math.sin(v * Math.PI)
  const y = Math.cos(v * Math.PI)
  const z = Math.sin(u * 2 * Math.PI) * Math.sin(v * Math.PI)
  const n = landNoise(x, y, z)
  const isRiver = Math.abs(y * R_C) < 6
  const dN = R_C * Math.hypot(x, y - 1, z), dS = R_C * Math.hypot(x, y + 1, z)
  const isPole = dN < 50 || dS < 50
  const hill = hillLiftAt(x, y, z)
  const isLand = (n >= LAND_THRESHOLD && !isRiver) || isPole || hill > 0
  vR[iy * (SEGS + 1) + ix] = R_C + (isLand ? LAND_LIFT : -SEA_FLOOR_DROP) + hill
  vH[iy * (SEGS + 1) + ix] = hill
}
// 三角形の中を補間（面 (a,b,d) と (b,c,d)。対角線は (iy,ix)–(iy+1,ix+1)）
function interp(arr, lat, lon) {
  let u = ((-lon) % 360 + 360) % 360 / 360 * SEGS
  let v = (90 - lat) / 180 * SEGS
  v = Math.min(SEGS - 1e-6, Math.max(0, v))
  const ix = Math.min(SEGS - 1, Math.floor(u)), iy = Math.min(SEGS - 1, Math.floor(v))
  const s = u - ix, t = v - iy
  const W = SEGS + 1
  const a = arr[iy * W + ix + 1], b = arr[iy * W + ix], c = arr[(iy + 1) * W + ix], d = arr[(iy + 1) * W + ix + 1]
  return s >= t ? b + (a - b) * (s - t) + (d - b) * t : b + (c - b) * (t - s) + (d - b) * s
}
const hex = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255]
const COL = {
  sea: hex(0x3d6f9e), landN: hex(0x63a893), landS: hex(0x7cb35f), gf: hex(0xb5a682), mountain: hex(0xb9b4b5),
}
function colorAt(lat, lon) {
  const r = interp(vR, lat, lon)
  if (r <= R_OCEAN) return COL.sea
  const hill = interp(vH, lat, lon)
  const base = (lat >= 0 && lat <= 36 && lon >= 72 && lon <= 108) ? COL.gf : lat > 0 ? COL.landN : COL.landS
  if (hill <= 0.5) return base
  const k = Math.min(1, hill / 20)
  return base.map((c, i) => Math.round(c + (COL.mountain[i] - c) * k))
}

// ---- ラスター ---------------------------------------------------------
const PPD = 5                       // 正距円筒図: 1° = 5px
const MW = 360 * PPD, MH = 180 * PPD
function rasterMain() {
  const buf = Buffer.alloc(MW * MH * 4)
  for (let py = 0; py < MH; py++) for (let px = 0; px < MW; px++) {
    const lat = 90 - (py + 0.5) / PPD, lon = 180 - (px + 0.5) / PPD
    const c = colorAt(lat, lon), o = (py * MW + px) * 4
    buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255
  }
  return buf.toString('base64')
}
// 極: 正距方位図。半径 = 極からの角度 × PPP。外から見て、北は lon 0 が下・lon −90 が右、南は lon 0 が上・lon −90 が右
const POLE_SPAN = 40, PPP = 10, PR = POLE_SPAN * PPP, PS = PR * 2
function rasterPole(north) {
  const buf = Buffer.alloc(PS * PS * 4)
  for (let py = 0; py < PS; py++) for (let px = 0; px < PS; px++) {
    const sx = px + 0.5 - PR, sy = PR - (py + 0.5)   // sy: 上が +
    const rho = Math.hypot(sx, sy) / PPP
    const o = (py * PS + px) * 4
    if (rho > POLE_SPAN) { buf[o + 3] = 0; continue }
    // 北: 右 = -sin(L)、上 = -cos(L) → L = atan2(-sx, -sy)。南: 右 = -sin(L)、上 = cos(L) → L = atan2(-sx, sy)
    const lon = north ? Math.atan2(-sx, -sy) / D : Math.atan2(-sx, sy) / D
    const lat = north ? 90 - rho : -90 + rho
    const c = colorAt(lat, lon)
    buf[o] = c[0]; buf[o + 1] = c[1]; buf[o + 2] = c[2]; buf[o + 3] = 255
  }
  return buf.toString('base64')
}

// ---- ページ（重ね描き・文字はブラウザの canvas で） ------------------
const data = {
  MW, MH, PPD, PS, PR, PPP, POLE_SPAN, R_C, LAND_LIFT,
  HILLS, ROUTES, AREAS, LANDMARKS, SMALL,
  main: rasterMain(), north: rasterPole(true), south: rasterPole(false),
}

const page_js = `
const DATA = ${JSON.stringify(data)};
const D = Math.PI / 180;
const FONT = '"Hiragino Sans", "Hiragino Kaku Gothic ProN", sans-serif';
const COLORS = {
  grid: 'rgba(0,0,0,0.22)', grid30: 'rgba(0,0,0,0.55)', axis: 'rgba(180,0,0,0.85)',
  route: '#4a3b2a', route3: '#4a3b2a', grass: '#ffe14d', shitaba: '#ff9de0', field: '#ffffff',
  hill: '#5a4a3a', lm: '#d0006f', text: '#111',
};
function b64img(ctx, b64, w, h, x0, y0) {
  const bin = atob(b64), arr = new Uint8ClampedArray(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
  tmp.getContext('2d').putImageData(new ImageData(arr, w, h), 0, 0);
  ctx.drawImage(tmp, x0, y0);
}
function haloText(ctx, s, x, y, { size = 14, color = COLORS.text, align = 'left', base = 'middle', weight = 'bold', halo = 'rgba(255,255,255,0.92)', hw = 3.5 } = {}) {
  ctx.font = weight + ' ' + size + 'px ' + FONT; ctx.textAlign = align; ctx.textBaseline = base;
  ctx.lineJoin = 'round'; ctx.lineWidth = hw; ctx.strokeStyle = halo; ctx.strokeText(s, x, y);
  ctx.fillStyle = color; ctx.fillText(s, x, y);
}
const fmt = v => (Math.round(v * 10) / 10).toString();
const dirOf = (lat, lon) => { const p = (90 - lat) * D, t = (lon + 180) * D; return [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)]; };
const toLL = v => { const l = Math.hypot(...v); const x = v[0] / l, y = v[1] / l, z = v[2] / l; let t = Math.atan2(z, x); if (t < 0) t += 2 * Math.PI; return [Math.asin(Math.max(-1, Math.min(1, y))) / D, t / D - 180]; };
function gcSample(a, b, step = 0.5) {   // 大円の a→b を step° ごとに
  const A = dirOf(a[0], a[1]), B = dirOf(b[0], b[1]);
  const ang = Math.acos(Math.max(-1, Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])));
  const n = Math.max(1, Math.ceil(ang / D / step)), out = [];
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    if (ang < 1e-9) { out.push(a); continue; }
    const s1 = Math.sin((1 - f) * ang) / Math.sin(ang), s2 = Math.sin(f * ang) / Math.sin(ang);
    out.push(toLL([A[0] * s1 + B[0] * s2, A[1] * s1 + B[1] * s2, A[2] * s1 + B[2] * s2]));
  }
  if (Math.abs(a[0]) === 90) out[0] = [a[0], out[1] ? out[1][1] : a[1]];
  return out;
}
// 投影ごとに: proj(lat, lon) → [x, y] / 線を引くときの継ぎ目（経度 ±180）の扱い
function polyline(ctx, pts, proj, wrap) {
  ctx.beginPath(); let prev = null;
  for (const p of pts) {
    const q = proj(p[0], p[1]);
    if (prev && wrap && Math.abs(q[0] - prev[0]) > DATA.MW / 2) { ctx.moveTo(q[0], q[1]); }
    else if (!prev) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
    prev = q;
  }
  ctx.stroke();
}
function hillRadiusDeg(h) { return h.steps.length * 35 / DATA.R_C / D; }
function circlePts(lat, lon, rDeg) {   // 中心から rDeg° の小円
  const C = dirOf(lat, lon); const up = Math.abs(C[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0];
  let e = [up[1] * C[2] - up[2] * C[1], up[2] * C[0] - up[0] * C[2], up[0] * C[1] - up[1] * C[0]];
  const el = Math.hypot(...e); e = e.map(v => v / el);
  const nn = [C[1] * e[2] - C[2] * e[1], C[2] * e[0] - C[0] * e[2], C[0] * e[1] - C[1] * e[0]];
  const out = [], r = rDeg * D;
  for (let i = 0; i <= 72; i++) { const a = i / 72 * 2 * Math.PI;
    out.push(toLL([0, 1, 2].map(k => C[k] * Math.cos(r) + (e[k] * Math.cos(a) + nn[k] * Math.sin(a)) * Math.sin(r)))); }
  return out;
}
// ラベルを重ならない所へ置く。候補の位置を順に試し、ほかのラベル・記号・枠外とぶつからない最初の所に描く
function makeLabeler(ctx, bounds) {
  const boxes = [];
  const out = bounds.circle   // 円の図（極）は四隅が円の中に入っているか
    ? b => [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].some(([x, y]) => Math.hypot(x - bounds.circle.cx, y - bounds.circle.cy) > bounds.circle.r - 2)
    : b => b.x0 < bounds.x0 || b.x1 > bounds.x1 || b.y0 < bounds.y0 || b.y1 > bounds.y1;
  const hit = (b) => out(b) ||
    boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  return {
    block(x, y, r) { boxes.push({ x0: x - r, x1: x + r, y0: y - r, y1: y + r }); },
    place(text, x, y, opts = {}, gap = 8) {
      const size = opts.size || 13;
      ctx.font = (opts.weight || 'bold') + ' ' + size + 'px ' + FONT;
      const w = ctx.measureText(text).width + 4, h = size + 4;
      const cands = [
        [x + gap, y - h / 2, 'left'], [x - gap - w, y - h / 2, 'left'],
        [x - w / 2, y - gap - h, 'left'], [x - w / 2, y + gap, 'left'],
        [x + gap, y - h - 2, 'left'], [x + gap, y + 2, 'left'],
        [x - gap - w, y - h - 2, 'left'], [x - gap - w, y + 2, 'left'],
        [x + gap, y - h * 1.6, 'left'], [x + gap, y + h * 0.6, 'left'],
        [x - gap - w, y - h * 1.6, 'left'], [x - gap - w, y + h * 0.6, 'left'],
        [x - w / 2, y - gap - h * 2, 'left'], [x - w / 2, y + gap + h, 'left'],
      ];
      let pick = cands.find(([bx, by]) => !hit({ x0: bx, x1: bx + w, y0: by, y1: by + h }));
      const leader = !pick;
      if (!pick) {   // どこも空いていなければ、少し離して引き出し線をつける
        for (const r of [30, 45, 60, 80]) for (let k = 0; k < 16 && !pick; k++) {
          const a = k / 16 * 2 * Math.PI, bx = x + Math.cos(a) * r - w / 2, by = y + Math.sin(a) * r - h / 2;
          if (!hit({ x0: bx, x1: bx + w, y0: by, y1: by + h })) pick = [bx, by];
        }
        if (!pick) pick = cands[0];
      }
      const [bx, by] = pick;
      boxes.push({ x0: bx, x1: bx + w, y0: by, y1: by + h });
      if (leader) { ctx.save(); ctx.strokeStyle = opts.color || '#333'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(Math.max(bx, Math.min(bx + w, x)), Math.max(by, Math.min(by + h, y))); ctx.stroke(); ctx.restore(); }
      haloText(ctx, text, bx + 2, by + h / 2, { ...opts, align: 'left' });
    },
  };
}
function drawOverlays(ctx, proj, wrap, inView, LB) {
  const jobs = [];   // [優先度, () => LB.place(...)]
  // 草地
  for (const a of DATA.AREAS) {
    ctx.save(); ctx.setLineDash([7, 4]); ctx.lineWidth = 2.2; ctx.strokeStyle = COLORS[a.kind];
    const pts = []; for (let i = 0; i < a.poly.length; i++) { const p = a.poly[i], q = a.poly[(i + 1) % a.poly.length];
      for (let k = 0; k <= 20; k++) pts.push([p[0] + (q[0] - p[0]) * k / 20, p[1] + (q[1] - p[1]) * k / 20]); }
    polyline(ctx, pts, proj, wrap); ctx.restore();
    const c = a.poly.reduce((s, p) => [s[0] + p[0] / a.poly.length, s[1] + p[1] / a.poly.length], [0, 0]);
    if (inView(c[0])) { const q = proj(c[0], c[1]); jobs.push([3, () => LB.place(a.name, q[0], q[1], { size: 12, color: '#5a4800', weight: 'normal' }, 0)]); }
  }
  // 山
  for (const h of DATA.HILLS) {
    ctx.save(); ctx.lineWidth = 1.5; ctx.strokeStyle = COLORS.hill; ctx.setLineDash([3, 3]);
    polyline(ctx, circlePts(h.lat, h.lon, hillRadiusDeg(h)), proj, wrap); ctx.restore();
    if (inView(h.lat)) { const q = proj(h.lat, h.lon);
      ctx.fillStyle = COLORS.hill; ctx.beginPath(); ctx.moveTo(q[0], q[1] - 7); ctx.lineTo(q[0] - 6, q[1] + 4); ctx.lineTo(q[0] + 6, q[1] + 4); ctx.fill();
      LB.block(q[0], q[1], 6);
      jobs.push([2, () => LB.place(h.name + ' (' + h.lat + ', ' + h.lon + ')', q[0], q[1], { size: 11, color: '#4a3a2a' })]); }
  }
  // 道
  for (const r of DATA.ROUTES) {
    const pts = []; for (let i = 0; i < r.wp.length - 1; i++) pts.push(...gcSample(r.wp[i], r.wp[i + 1]));
    ctx.save(); ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; polyline(ctx, pts, proj, wrap);
    ctx.lineWidth = 3; ctx.strokeStyle = COLORS.route; polyline(ctx, pts, proj, wrap); ctx.restore();
    const mid = pts[Math.floor(pts.length * (r.name === 'Route1' ? 0.13 : r.name === 'Route3' ? 0.7 : 0.5))];
    if (inView(mid[0])) { const q = proj(mid[0], mid[1]); jobs.push([3, () => LB.place(r.name, q[0], q[1], { size: 12, color: COLORS.route })]); }
  }
  // gondeer が周る緯度 58° の円
  { const pts = []; for (let lon = 180; lon >= -180; lon -= 1) pts.push([58, lon]);
    ctx.save(); ctx.setLineDash([2, 5]); ctx.lineWidth = 1.6; ctx.strokeStyle = '#4a3b2a'; polyline(ctx, pts, proj, wrap); ctx.restore(); }
  // ゴンドラ
  ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = COLORS.lm; polyline(ctx, gcSample([-83, -133], [-73, -133]), proj, wrap); ctx.restore();
  // 小さな記号
  const dot = (list, r, draw) => { for (const [la, lo] of list) if (inView(la)) { const q = proj(la, lo); draw(q[0], q[1]); if (r) LB.block(q[0], q[1], r); } };
  dot(DATA.SMALL.tree, 0, (x, y) => { ctx.fillStyle = '#1f5a2a'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); });
  dot(DATA.SMALL.dote, 0, (x, y) => { ctx.fillStyle = '#8a6a3a'; ctx.fillRect(x - 2, y - 2, 4, 4); });
  dot(DATA.SMALL.light, 0, (x, y) => { ctx.fillStyle = '#fff7a0'; ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill(); ctx.stroke(); });
  dot(DATA.SMALL.bench, 4, (x, y) => { ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 1.2; ctx.fillRect(x - 4, y - 2, 8, 4); ctx.strokeRect(x - 4, y - 2, 8, 4); });
  dot(DATA.SMALL.mujin, 5, (x, y) => { ctx.fillStyle = '#ff8a00'; ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2; ctx.fillRect(x - 4.5, y - 4.5, 9, 9); ctx.strokeRect(x - 4.5, y - 4.5, 9, 9); });
  dot(DATA.SMALL.jihanki, 6, (x, y) => { ctx.fillStyle = '#00b7ff'; ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2; ctx.fillRect(x - 3.5, y - 5.5, 7, 11); ctx.strokeRect(x - 3.5, y - 5.5, 7, 11); });
  // ランドマーク（番号つき）。いくつも場所があるもの（Frame群の周りなど）は 1 つ目にだけ名前、10・22・26・25 は全部に座標
  for (const lm of DATA.LANDMARKS) {
    lm.at.forEach(([la, lo], i) => {
      if (!inView(la)) return;
      const q = proj(la, lo);
      ctx.fillStyle = COLORS.lm; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(q[0], q[1], i === 0 ? 5.5 : 4, 0, 7); ctx.fill(); ctx.stroke();
      LB.block(q[0], q[1], 6);
      const each = [10, 22, 25, 26].includes(lm.n);
      if (i === 0 || each) {
        const s = (i === 0 ? lm.n + ' ' + lm.name : lm.n) + ' (' + fmt(la) + ', ' + fmt(lo) + ')';
        jobs.push([1, () => LB.place(s, q[0], q[1], { size: 13, color: '#7a0040' })]);
      }
    });
  }
  jobs.sort((a, b) => a[0] - b[0]).forEach(j => j[1]());
}

// ---- 正距円筒図 ----
function drawMain() {
  const M = { l: 70, r: 70, t: 92, b: 60 };
  const LEG_H = 300;
  const W = DATA.MW + M.l + M.r, H = DATA.MH + M.t + M.b + LEG_H;
  const cv = document.getElementById('main'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  b64img(ctx, DATA.main, DATA.MW, DATA.MH, M.l, M.t);
  const X = lon => M.l + (180 - lon) * DATA.PPD, Y = lat => M.t + (90 - lat) * DATA.PPD;
  const proj = (la, lo) => [X(lo), Y(la)];
  // グリッド
  for (let lon = -180; lon <= 180; lon += 10) {
    ctx.strokeStyle = lon % 30 === 0 ? COLORS.grid30 : COLORS.grid; ctx.lineWidth = lon % 90 === 0 ? 2 : lon % 30 === 0 ? 1.3 : 0.8;
    if (lon === 0) { ctx.strokeStyle = COLORS.axis; ctx.lineWidth = 2; }
    ctx.beginPath(); ctx.moveTo(X(lon), Y(90)); ctx.lineTo(X(lon), Y(-90)); ctx.stroke();
  }
  for (let lat = -90; lat <= 90; lat += 10) {
    ctx.strokeStyle = lat % 30 === 0 ? COLORS.grid30 : COLORS.grid; ctx.lineWidth = lat % 30 === 0 ? 1.3 : 0.8;
    if (lat === 0) { ctx.strokeStyle = COLORS.axis; ctx.lineWidth = 2; }
    ctx.beginPath(); ctx.moveTo(X(180), Y(lat)); ctx.lineTo(X(-180), Y(lat)); ctx.stroke();
  }
  // 30° ごとの交点に座標（薄く。ラベルはこの上に重ねる）
  for (let lat = -60; lat <= 60; lat += 30) for (let lon = -150; lon <= 150; lon += 30)
    haloText(ctx, lat + "," + lon, X(lon) + 3, Y(lat) + 9, { size: 10, color: "rgba(0,0,0,0.6)", weight: "normal", halo: "rgba(255,255,255,0.6)", hw: 2.5 });
  drawOverlays(ctx, proj, true, () => true, makeLabeler(ctx, { x0: M.l + 2, x1: M.l + DATA.MW - 2, y0: M.t + 2, y1: M.t + DATA.MH - 2 }));
  // 縁の目盛り
  for (let lon = -180; lon <= 180; lon += 10) {
    const big = lon % 30 === 0;
    haloText(ctx, String(lon), X(lon), M.t - 6, { size: big ? 14 : 11, align: 'center', base: 'bottom', weight: big ? 'bold' : 'normal' });
    haloText(ctx, String(lon), X(lon), M.t + DATA.MH + 6, { size: big ? 14 : 11, align: 'center', base: 'top', weight: big ? 'bold' : 'normal' });
  }
  for (let lat = -90; lat <= 90; lat += 10) {
    const big = lat % 30 === 0;
    haloText(ctx, String(lat), M.l - 8, Y(lat), { size: big ? 14 : 11, align: 'right', weight: big ? 'bold' : 'normal' });
    haloText(ctx, String(lat), M.l + DATA.MW + 8, Y(lat), { size: big ? 14 : 11, align: 'left', weight: big ? 'bold' : 'normal' });
  }
  haloText(ctx, 'lon（経度）', M.l + DATA.MW / 2, 26, { size: 15, align: 'center' });
  haloText(ctx, '← 西（lon が増える）', M.l, 50, { size: 15, color: '#333' });
  haloText(ctx, '東（lon が減る）→', M.l + DATA.MW, 50, { size: 15, color: '#333', align: 'right' });
  haloText(ctx, 'coccolith 全体マップ（正距円筒図・外から見て北が上）', M.l + DATA.MW / 2, 50, { size: 18, align: 'center' });
  ctx.save(); ctx.translate(22, M.t + DATA.MH / 2); ctx.rotate(-Math.PI / 2); haloText(ctx, 'lat（緯度）  ↑北 +', 0, 0, { size: 15, align: 'center' }); ctx.restore();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.strokeRect(M.l, M.t, DATA.MW, DATA.MH);
  drawLegend(ctx, M.l, M.t + DATA.MH + M.b, DATA.MW, LEG_H);
}
function drawLegend(ctx, x0, y0, w, h) {
  // 左: 記号
  let y = y0 + 16; const sw = (fill, stroke, shape, label, xx) => {
    ctx.save(); ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 1.5;
    if (shape === 'rect') { ctx.fillRect(xx, y - 8, 22, 16); ctx.strokeRect(xx, y - 8, 22, 16); }
    else shape(xx, y);
    ctx.restore(); haloText(ctx, label, xx + 30, y, { size: 13, weight: 'normal' }); };
  const L = x0, L2 = x0 + 330;
  const rows = [
    [() => sw('#63a893', '#333', 'rect', '陸（北半球）', L), () => sw('#7cb35f', '#333', 'rect', '陸（南半球）', L2)],
    [() => sw('#b5a682', '#333', 'rect', '島[GF]（lat 0〜36, lon 72〜108）', L), () => sw('#b9b4b5', '#333', 'rect', '山（高いほど灰色）', L2)],
    [() => sw('#3d6f9e', '#333', 'rect', '海（赤道 lat ±1° は川）', L), () => sw('', '', (xx, yy) => { ctx.lineWidth = 3; ctx.strokeStyle = COLORS.route; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 22, yy); ctx.stroke(); }, '道 Route1〜3', L2)],
    [() => sw('', '', (xx, yy) => { ctx.setLineDash([7, 4]); ctx.lineWidth = 2.2; ctx.strokeStyle = '#c9a800'; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 22, yy); ctx.stroke(); }, '草地（黄）/ 下葉（桃）/ field01（白）', L),
     () => sw('', '', (xx, yy) => { ctx.setLineDash([2, 5]); ctx.lineWidth = 1.6; ctx.strokeStyle = '#4a3b2a'; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 22, yy); ctx.stroke(); }, 'gondeer の周回（lat 58°）', L2)],
    [() => sw('', '', (xx, yy) => { ctx.fillStyle = COLORS.lm; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(xx + 11, yy, 5.5, 0, 7); ctx.fill(); ctx.stroke(); }, 'ランドマーク（番号は右の表）', L),
     () => sw('', '', (xx, yy) => { ctx.setLineDash([3, 3]); ctx.strokeStyle = COLORS.hill; ctx.beginPath(); ctx.arc(xx + 11, yy, 8, 0, 7); ctx.stroke(); }, '山の裾（段の外周）', L2)],
    [() => sw('#ff8a00', '#222', (xx, yy) => { ctx.fillRect(xx + 6, yy - 4.5, 9, 9); ctx.strokeRect(xx + 6, yy - 4.5, 9, 9); }, '無人販売所', L),
     () => sw('#00b7ff', '#222', (xx, yy) => { ctx.fillRect(xx + 7, yy - 5.5, 7, 11); ctx.strokeRect(xx + 7, yy - 5.5, 7, 11); }, '自販機', L2)],
    [() => sw('#fff', '#333', (xx, yy) => { ctx.fillRect(xx + 7, yy - 2, 8, 4); ctx.strokeRect(xx + 7, yy - 2, 8, 4); }, 'ベンチ', L),
     () => sw('#fff7a0', '#555', (xx, yy) => { ctx.beginPath(); ctx.arc(xx + 11, yy, 3, 0, 7); ctx.fill(); ctx.stroke(); }, 'ライト light01', L2)],
    [() => sw('#8a6a3a', '', (xx, yy) => { ctx.fillRect(xx + 9, yy - 2, 4, 4); }, '土手 dote', L),
     () => sw('#1f5a2a', '', (xx, yy) => { ctx.beginPath(); ctx.arc(xx + 11, yy, 2.2, 0, 7); ctx.fill(); }, '木（trees.js）', L2)],
  ];
  for (const r of rows) { r.forEach(f => f()); y += 26; }
  y += 4;
  haloText(ctx, '距離の目安: 地表（半径 367m）で 緯度 1° ≒ 6.4m、経度 1° ≒ 6.4m × cos(lat)。陸の高さ 367m、海面 364m。', L, y, { size: 13, weight: 'normal' }); y += 22;
  haloText(ctx, '方角: ユーザーの言う「東」= lon が減る向き（この図の右）。「西」= lon が増える向き（左）。座標は (lat, lon) の順。', L, y, { size: 13, weight: 'normal' });
  // 右: ランドマーク表
  const tx = x0 + 760, cols = 3, cw = (w - 760) / cols, per = Math.ceil(DATA.LANDMARKS.length / cols);
  DATA.LANDMARKS.forEach((lm, i) => {
    const cx = tx + Math.floor(i / per) * cw, cy = y0 + 16 + (i % per) * 26;
    const coords = lm.at.slice(0, 2).map(([a, b]) => '(' + fmt(a) + ', ' + fmt(b) + ')').join(' ');
    haloText(ctx, String(lm.n), cx + 10, cy, { size: 13, color: COLORS.lm, align: 'center' });
    haloText(ctx, lm.name, cx + 26, cy - 6, { size: 12 });
    haloText(ctx, coords, cx + 26, cy + 7, { size: 11, weight: 'normal', color: '#444' });
  });
}

// ---- 極 ----
function drawPoles() {
  const M = 70, GAP = 110, TOP = 90;
  const W = M * 2 + DATA.PS * 2 + GAP, H = TOP + DATA.PS + 80;
  const cv = document.getElementById('poles'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  haloText(ctx, 'coccolith 極のまわり（正距方位図・外から見た向き。中心から 1° = 10px、外周 = lat ±50°）', W / 2, 30, { size: 18, align: 'center' });
  haloText(ctx, 'どちらも 右 = lon −90°（東）、左 = lon +90°（西）', W / 2, 56, { size: 14, align: 'center', color: '#333', weight: 'normal' });
  for (const north of [true, false]) {
    const cx = M + DATA.PR + (north ? 0 : DATA.PS + GAP), cy = TOP + DATA.PR;
    b64img(ctx, north ? DATA.north : DATA.south, DATA.PS, DATA.PS, cx - DATA.PR, cy - DATA.PR);
    const proj = (la, lo) => { const rho = (north ? 90 - la : la + 90) * DATA.PPP, L = lo * D;
      return north ? [cx - Math.sin(L) * rho, cy + Math.cos(L) * rho] : [cx - Math.sin(L) * rho, cy - Math.cos(L) * rho]; };
    const inView = la => north ? la >= 90 - DATA.POLE_SPAN : la <= -90 + DATA.POLE_SPAN;
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, DATA.PR, 0, 7); ctx.clip();
    // グリッド
    for (let d = 5; d <= DATA.POLE_SPAN; d += 5) {
      ctx.strokeStyle = d % 10 === 0 ? COLORS.grid30 : COLORS.grid; ctx.lineWidth = d % 10 === 0 ? 1.2 : 0.7;
      ctx.beginPath(); ctx.arc(cx, cy, d * DATA.PPP, 0, 7); ctx.stroke();
    }
    for (let lon = -180; lon < 180; lon += 15) {
      const q = proj(north ? 90 - DATA.POLE_SPAN : -90 + DATA.POLE_SPAN, lon);
      ctx.strokeStyle = lon % 90 === 0 ? COLORS.grid30 : COLORS.grid; ctx.lineWidth = lon % 90 === 0 ? 1.5 : 0.8;
      if (lon === 0) { ctx.strokeStyle = COLORS.axis; ctx.lineWidth = 2; }
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    // 緯度の数字（lon −135° の線に沿って）
    for (let d = 10; d < DATA.POLE_SPAN; d += 10) { const la = north ? 90 - d : -90 + d; const q = proj(la, -135);
      haloText(ctx, String(la), q[0], q[1], { size: 12, align: 'center', color: '#222' }); }
    drawOverlays(ctx, proj, false, inView, makeLabeler(ctx, { circle: { cx, cy, r: DATA.PR } }));
    ctx.restore();
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, DATA.PR, 0, 7); ctx.stroke();
    for (let lon = -165; lon <= 180; lon += 15) {
      const rho = DATA.PR + 18, L = lon * D;
      const x = cx - Math.sin(L) * rho, y = north ? cy + Math.cos(L) * rho : cy - Math.cos(L) * rho;
      haloText(ctx, String(lon), x, y, { size: lon % 90 === 0 ? 14 : 11, align: 'center', weight: lon % 90 === 0 ? 'bold' : 'normal' });
    }
    haloText(ctx, north ? '北極（lat 90）' : '南極（lat −90）', cx, TOP + DATA.PS + 50, { size: 16, align: 'center' });
  }
}
drawMain(); drawPoles();
window.__done = true;
`

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })   // Playwright のブラウザを入れていなくても、インストール済みの Chrome で描く
const page = await browser.newPage({ deviceScaleFactor: 1 })
await page.setContent(`<!DOCTYPE html><html><body style="margin:0;background:#fff"><canvas id="main"></canvas><br><canvas id="poles"></canvas><script>${page_js}</script></body></html>`)
await page.waitForFunction(() => window.__done === true)
await (await page.$('#main')).screenshot({ path: path.join(OUT, 'coccolith-map.png') })
await (await page.$('#poles')).screenshot({ path: path.join(OUT, 'coccolith-map-poles.png') })
await browser.close()
console.log('wrote', path.join(OUT, 'coccolith-map.png'), path.join(OUT, 'coccolith-map-poles.png'))
