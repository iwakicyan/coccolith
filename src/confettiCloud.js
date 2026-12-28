import * as THREE from 'three'
import { pointPixelScale } from './util.js'
import { createSenbeiCloudMesh, placeOnRandomOrbit, SPEED, FLOOR } from './snowCloud.js'
import { KAMIHIKOUKI_COLORS } from '../my-3d-parts/parts/kamihikouki.js'

// ============================================================
//  紙吹雪の雲：雪雲と同じ形の雲（snowCloud.js の createSenbeiCloudMesh。ジオメトリは同じものを使い回す。マテリアルは自発光を足した複製）が
//  別のランダムな軌道で空を流れ、その下から紙ヒコーキと同じ 3 色（KAMIHIKOUKI_COLORS）の紙吹雪がひらひら降る
//
//  データと描画をいちばん軽くする作り
//    - 描画は紙吹雪 1 回（Points）＋雲 1 回。粒ごとの乱数は持たず、頂点の番号（gl_VertexID）からシェーダーの中で作る
//      → 粒ごとの属性は描く数を決めるためだけの 1 成分（4 バイト/粒）。JS で毎フレーム動かすものは時刻と画面の倍率だけ
//    - 紙は不透明で描き、縁の外は捨てる（discard）。透明の並べ替えも色の足し合わせもしない（重なっても重くならない）
//    - 紙がくるくる回って見えるのは、点の四角の中に描く長方形の幅を回転の cos で伸び縮みさせているだけ（形のデータなし）
//    - 消えるときは透けさせず、小さくしてから消す（不透明のまま）
// ============================================================

const COUNT     = 900                    // 紙吹雪の枚数
const FALL      = [1.2, 2.0]             // 降る速さ (m/s)。雪よりゆっくり、ひらひら
const AREA      = 0.8                    // 降らせる円の半径（雲の横の半径に対する割合）
const SIZE      = [0.3, 0.5]             // 紙の大きさ (m)
const WOBBLE    = 1.8                    // ひらひら揺れる幅 (m)
const SPIN      = [1.5, 4.0]             // くるくる回る速さ（回/秒）
const CLOUD_GLOW = 0.1                   // 雲の自発光（色に対する割合）。雪雲は 0

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixel;   // 画面の高さ / (2 tan(fov/2))。m の大きさを画面のピクセルにする
  uniform float uTop;     // 出る高さ（雲の底。星の中心から m）
  uniform float uFloor;   // 消える高さ
  uniform vec3 uCenter;   // 降らせる円の真ん中（x・z を使う）
  uniform float uArea;    // 降らせる円の半径
  uniform vec3 uColors[3];
  varying vec3 vColor;
  varying float vSpin;    // 回転の cos（紙の見かけの幅）
  varying float vTilt;    // 紙の長方形の傾き
  // 番号から 0〜1 の乱数を作る（整数のハッシュ）
  float h(uint n) {
    n = (n ^ 61u) ^ (n >> 16); n *= 9u; n ^= n >> 4; n *= 0x27d4eb2du; n ^= n >> 15;
    return float(n) / 4294967295.0;
  }
  void main() {
    uint id = uint(gl_VertexID) * 9u;
    float fall = mix(${FALL[0].toFixed(2)}, ${FALL[1].toFixed(2)}, h(id));
    float life = (uTop - uFloor) / fall;
    float t = fract(uTime / life + h(id + 1u));
    float a = h(id + 2u) * 6.2831853, r = sqrt(h(id + 3u)) * uArea;   // 円の中に一様に散らす
    float ph = h(id + 4u) * 6.2831853;
    vec2 wob = ${WOBBLE.toFixed(2)} * vec2(sin(uTime * 1.1 + ph), cos(uTime * 0.8 + ph * 1.7));
    vec3 p = vec3(uCenter.x + cos(a) * r + wob.x, mix(uTop, uFloor, t), uCenter.z + sin(a) * r + wob.y);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float spinHz = mix(${SPIN[0].toFixed(2)}, ${SPIN[1].toFixed(2)}, h(id + 5u));
    vSpin = abs(cos(uTime * spinHz * 6.2831853 + ph));
    vTilt = h(id + 6u) * 3.14159;
    vColor = uColors[int(h(id + 7u) * 2.999)];
    float shrink = 1.0 - smoothstep(0.85, 1.0, t);   // 地面の近くで小さくなって消える
    float size = mix(${SIZE[0].toFixed(2)}, ${SIZE[1].toFixed(2)}, h(id + 8u));
    gl_PointSize = size * shrink * uPixel / -mv.z;
  }
`
// 点の四角の中に、傾けた長方形（縦長の紙）を描く。横幅は回転で伸び縮み、裏返る途中は少し暗く（fpConfetti.js でも使う）
export const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vSpin;
  varying float vTilt;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float c = cos(vTilt), s = sin(vTilt);
    q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    if (abs(q.x) > 0.45 * vSpin + 0.05 || abs(q.y) > 0.7) discard;
    gl_FragColor = vec4(vColor * (0.65 + 0.35 * vSpin), 1.0);
  }
`

// scene に紙吹雪の雲を 1 つ置く。返す grp・axis・speed は main.js の flatCloudGroups にそのまま入れて回す
// update(timeSec, camera, renderer) で紙吹雪を動かす
export function createConfettiCloud({ scene }) {
  const grp = new THREE.Group()
  grp.name = '紙吹雪の雲の軌道'
  const { mesh, halfW, center, bottom } = createSenbeiCloudMesh('紙吹雪の雲', { glow: CLOUD_GLOW })
  grp.add(mesh)

  // 描く数を決めるためだけの属性（中身は使わない。位置も乱数もシェーダーで番号から作る）
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT), 1))
  const areaR = halfW * AREA
  // 位置はシェーダーで決めるので、見えるかどうかの判定用の球は手で入れる
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(center.x, (bottom + FLOOR) / 2, center.z), Math.hypot(areaR + WOBBLE, (bottom - FLOOR) / 2))

  const uniforms = {
    uTime: { value: 0 }, uPixel: { value: 500 },
    uTop: { value: bottom }, uFloor: { value: FLOOR },
    uCenter: { value: center }, uArea: { value: areaR },
    // ShaderMaterial は出力の色空間を変換しないので、色の数字（sRGB）をそのまま渡す（紙ヒコーキと同じ見た目の色にする）
    uColors: { value: KAMIHIKOUKI_COLORS.map(({ color }) => new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace)) },
  }
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))
  points.name = '紙吹雪'
  grp.add(points)

  const axis = placeOnRandomOrbit(grp, scene)

  function update(timeSec, camera, renderer) {
    uniforms.uTime.value = timeSec
    uniforms.uPixel.value = pointPixelScale(camera, renderer)
  }
  return { grp, axis, speed: SPEED, points, update }
}
