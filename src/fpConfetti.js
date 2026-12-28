import * as THREE from 'three'
import { pointPixelScale } from './util.js'
import { fragmentShader } from './confettiCloud.js'
import { KAMIHIKOUKI_COLORS } from '../my-3d-parts/parts/kamihikouki.js'

// ============================================================
//  sabちゃんのまわりの紙吹雪：sabちゃんのまわり半径 RADIUS (m) に、紙ヒコーキと同じ 3 色の紙吹雪がずっと降る
//  （スポーン地点の工場の裏に 100 コインを入れたあと、屋外で俯瞰でないとき。主観でも後ろからの視点でも。main.js）
//
//  作りは紙吹雪の雲（confettiCloud.js）と同じ：粒ごとの乱数は持たず、頂点の番号からシェーダーで作る
//    - 紙吹雪は sabちゃんの足元の地面に置いた座標（+y が上）の中で降る。座標は sabちゃんと一緒に動くが、
//      紙は動いたぶん（uOffset）だけ逆へずらして 1 辺 2×RADIUS の四角で折り返すので、地面に対しては止まって見える
//    - 座標の向きは、sabちゃんが動いた回転だけを足していく（星の上を歩いても、くるっと回ったりしない）
//    - 円の外（四角の角）の紙は描かない
// ============================================================

const RADIUS    = 80                     // 降らせる円の半径 (m)
const COUNT     = 5000                   // 紙吹雪の枚数（円の中にこれだけ）
const TOP       = 60                     // 出る高さ（足元の地面から m）
const FLOOR     = -4                     // 消える高さ（足元の地面から m。sabちゃん（地面から約 1m）より 5m 下）
const SHRINK    = 1.5                    // 消える高さの手前、この高さ (m) の間で小さくなって消える
const FALL      = [1.2, 2.0]             // 降る速さ (m/s)
const SIZE      = [0.3, 0.5]             // 紙の大きさ (m)
const WOBBLE    = 1.8                    // ひらひら揺れる幅 (m)
const SPIN      = [1.5, 4.0]             // くるくる回る速さ（回/秒）
const MAX_PX    = 90                     // 目の前を通る紙の、画面の大きさの上限 (px)

const D = RADIUS * 2
const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixel;
  uniform vec2 uOffset;   // sabちゃんが動いた量（座標の x・z）
  uniform vec3 uColors[3];
  varying vec3 vColor;
  varying float vSpin;
  varying float vTilt;
  float h(uint n) {
    n = (n ^ 61u) ^ (n >> 16); n *= 9u; n ^= n >> 4; n *= 0x27d4eb2du; n ^= n >> 15;
    return float(n) / 4294967295.0;
  }
  void main() {
    uint id = uint(gl_VertexID) * 9u + 7u;
    float fall = mix(${FALL[0].toFixed(2)}, ${FALL[1].toFixed(2)}, h(id));
    float life = ${(TOP - FLOOR).toFixed(2)} / fall;
    float t = fract(uTime / life + h(id + 1u));
    float ph = h(id + 4u) * 6.2831853;
    vec2 wob = ${WOBBLE.toFixed(2)} * vec2(sin(uTime * 1.1 + ph), cos(uTime * 0.8 + ph * 1.7));
    vec2 xz = mod(vec2(h(id + 2u), h(id + 3u)) * ${D.toFixed(1)} - uOffset + wob, ${D.toFixed(1)}) - ${RADIUS.toFixed(1)};
    vec3 p = vec3(xz.x, mix(${TOP.toFixed(1)}, ${FLOOR.toFixed(1)}, t), xz.y);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float spinHz = mix(${SPIN[0].toFixed(2)}, ${SPIN[1].toFixed(2)}, h(id + 5u));
    vSpin = abs(cos(uTime * spinHz * 6.2831853 + ph));
    vTilt = h(id + 6u) * 3.14159;
    vColor = uColors[int(h(id + 7u) * 2.999)];
    float shrink = smoothstep(${FLOOR.toFixed(1)}, ${(FLOOR + SHRINK).toFixed(1)}, p.y);   // 消える高さの手前で小さくなって消える（高さで決めるので、高く降らせても途中で小さくならない）
    float inside = step(dot(xz, xz), ${(RADIUS * RADIUS).toFixed(1)});   // 円の外は大きさ 0 で描かない
    float size = mix(${SIZE[0].toFixed(2)}, ${SIZE[1].toFixed(2)}, h(id + 8u));
    gl_PointSize = min(size * shrink * inside * uPixel / max(-mv.z, 0.01), ${MAX_PX.toFixed(1)});
  }
`

export function createFpConfetti({ scene }) {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * (D * D) / (Math.PI * RADIUS * RADIUS) | 0), 1))   // 四角に撒いて円の中に COUNT 枚
  const uniforms = {
    uTime: { value: 0 }, uPixel: { value: 500 }, uOffset: { value: new THREE.Vector2() },
    uColors: { value: KAMIHIKOUKI_COLORS.map(({ color }) => new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace)) },
  }
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))
  points.name = '主観の紙吹雪'
  points.frustumCulled = false   // 位置はシェーダーで決めるので、見えるかどうかの判定はしない
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.hypot(RADIUS, TOP))   // 頂点に位置がないので、計算させずに手で入れる
  points.raycast = () => {}   // タップの当たりにしない
  points.visible = false
  scene.add(points)

  const prevDir = new THREE.Vector3(0, 1, 0)
  const _rot = new THREE.Quaternion(), _inv = new THREE.Quaternion(), _d = new THREE.Vector3()
  let started = false
  // dir: sabちゃんの足元（星の中心からの向き）、groundR: 足元の地面の高さ（星の中心から m）、show: 見せるか
  function update(timeSec, camera, renderer, dir, groundR, show) {
    if (!started) { points.quaternion.setFromUnitVectors(prevDir, dir); prevDir.copy(dir); started = true }
    // 動いたぶんを座標の向きで測ってから、座標を動いた回転だけ回す
    _d.subVectors(dir, prevDir).multiplyScalar(groundR).applyQuaternion(_inv.copy(points.quaternion).invert())
    const o = uniforms.uOffset.value
    o.set(((o.x + _d.x) % D + D) % D, ((o.y + _d.z) % D + D) % D)
    points.quaternion.premultiply(_rot.setFromUnitVectors(prevDir, dir)).normalize()
    prevDir.copy(dir)
    points.position.copy(dir).multiplyScalar(groundR)
    points.visible = show
    if (!show) return
    uniforms.uTime.value = timeSec
    uniforms.uPixel.value = pointPixelScale(camera, renderer)
  }
  return { points, update }
}
