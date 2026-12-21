import * as THREE from 'three'
import { rand, pointPixelScale } from './util.js'
import { R_C, LAND_LIFT } from './constants.js'
import { R_OCEAN } from './coccolith.js'

// ============================================================
//  雪雲：平たい白い雲（my-3d-parts/workspace/senbeigumo.html で頂点を動かした玉 1 つ）がランダムな軌道で空を流れ、
//  その下から白い雪の粒が揺れながら降り、地面の近くでふっと消える
//  雲の形は作業台で整えたもの（下の CLOUD_VERTS）。ほかの平たい雲と同じく作業台の 1 単位を 15m にして置く
//  雪の粒は光の粒の立ちのぼり（sparkleFountain.js）と同じ作り：動きはぜんぶ頂点シェーダーで時刻から計算し、
//    真ん中ほど明るい丸いぼかしを色の足し合わせ（AdditiveBlending）で描く。のぼる代わりに降る
//  雪は雲と同じグループ（星の中心のまわりを回る）に入れるので、雲と一緒に流れる。グループの +y が星の外向き
// ============================================================

const CLOUD_H   = R_C + LAND_LIFT + 42   // 雲の中心の、星の中心からの高さ (m)。ほかの平たい雲（+10）よりずっと上を流し、雪の降るあいだを空ける
const CLOUD_SCALE = 15                  // 作業台の 1 単位 → ゲームの m（ほかの平たい雲の横の倍率と同じ）
const SPEED_MPS = 2.0                    // 空を流れる速さ (m/s)。雪雲・紙吹雪の雲とも
export const SPEED = SPEED_MPS / CLOUD_H / 30   // 回る速さ（k30 あたりの角度。30fps の 1 フレームぶん）≒ 0.000163

const COUNT     = 2200                   // 雪の粒の数（降るあいだが長いので、粒の混み具合が薄くならないよう多めに）
export const FLOOR = R_OCEAN - 2         // 雪が消える高さ（星の中心から m）。海面の少し下まで降らせ、陸では地面に隠れる
const FALL      = [1.9, 3.1]             // 降る速さ (m/s)。1 粒が雲の底から FLOOR まで降りる時間は、降るあいだの長さ ÷ これ
const AREA      = 0.8                    // 降らせる円の半径（雲の横の半径に対する割合）
const SIZE      = [0.16, 0.34]           // 粒の大きさ (m)
const WOBBLE    = 1.4                    // ゆらゆら揺れる幅 (m)
const COLORS    = [0xffffff, 0xf2f8ff, 0xeaf4ff, 0xfafcff]   // 粒の色（白と、ほんのり青い白。順番に使う）

// 雲の形：作業台 my-3d-parts/workspace/senbeigumo.html で tama #1（createFlatCloud(10) の 1 つめの玉）の頂点を動かした形
//   書き出した配置（senbeigumo-layout-20261221-1312.json）の頂点・向き・倍率をそのまま焼き込む（作業台の 1 単位 × CLOUD_SCALE がゲームの m）
//   頂点 42 個（x, y, z の順）と、三角形 80 枚がどの頂点を使うか（3 つずつ。表から見て反時計回り）
//   頂点を三角形どうしで分け合うので、陰影はなめらかになる（作業台と同じ）
const CLOUD_VERTS = [
  -1.6345,1.3765,0.6356, -0.68,0.4733,1.6901, -1.4473,3.5606,0, -1.1192,-2.8717,2.1737,
  -1.4311,0,1.2579, 0,-2.182,2.3418, 0,4.8861,0, 0.8507,0.649,1.3765,
  1.7058,-0.2537,-0.1953, -1.1524,-0.66,-1.482, 1.0576,-1.2997,-1.4731, 0,-4.4288,-2.3418,
  -1.6787,0.0585,-0.8124, -1.3765,-4.8419,-2.2272, -2.3418,-6.664,-1.4473, -2.6399,-4.0277,0.1133,
  1.8665,-0.0496,0.9257, 1.2155,-4.0642,1.9315, 2.3418,-6.6338,1.4473, 0,-6.4767,2.753,
  -1.4778,-4.5347,2.041, 0,-8.2428,2.3418, -1.8111,-4.8372,0.7642, -1.8796,-2.7958,-0.7266,
  -1.4473,0.4892,0, -1.3765,-9.346,-2.2272, 0,-7.2652,-2.753, 0,-9.1887,-2.3418,
  1.3765,-5.7939,-2.2272, 1.8136,-4.7077,-1.1308, 1.7984,-8.4976,-1.5348, 1.7853,-3.7312,0.9426,
  0.8507,-3.7169,1.3765, 1.2521,-2.3418,0.0406, 1.066,-8.9131,2.4394, 0,1.3276,0,
  -0.8507,0.208,1.3765, 0.4589,-1.7997,-1.295, -0.8507,-5.4064,-1.3765, 2.082,-5.8947,-0.8205,
  1.3765,-10.5141,-2.2272, 1.9216,-1.9374,0.734,
]
const CLOUD_TRIS = [
  0,1,2, 0,3,1, 4,3,0, 3,5,1, 1,6,2, 1,7,6, 5,7,1, 7,8,6,
  6,9,2, 6,10,9, 8,10,6, 10,11,9, 9,12,2, 9,13,12, 11,13,9, 13,14,12,
  12,0,2, 12,15,0, 14,15,12, 15,4,0, 7,16,8, 7,17,16, 5,17,7, 17,18,16,
  3,19,5, 3,20,19, 4,20,3, 20,21,19, 15,22,4, 15,23,22, 14,23,15, 23,24,22,
  13,25,14, 13,26,25, 11,26,13, 26,27,25, 10,28,11, 10,29,28, 8,29,10, 29,30,28,
  31,32,33, 31,34,32, 18,34,31, 34,21,32, 32,35,33, 32,36,35, 21,36,32, 36,24,35,
  35,37,33, 35,38,37, 24,38,35, 38,27,37, 37,39,33, 37,40,39, 27,40,37, 40,30,39,
  39,31,33, 39,41,31, 30,41,39, 41,18,31, 34,19,21, 34,17,19, 18,17,34, 17,5,19,
  36,22,24, 36,20,22, 21,20,36, 20,4,22, 38,25,27, 38,23,25, 24,23,38, 23,14,25,
  40,28,30, 40,26,28, 27,26,40, 26,11,28, 41,16,18, 41,29,16, 30,29,41, 29,8,16,
]
const CLOUD_QUAT  = new THREE.Quaternion(0, 0.9868622450519932, 0, 0.16156394799255144)   // y 軸まわりの向き
const CLOUD_SIZE  = new THREE.Vector3(1, 0.08322061671485839, 1.6176969298113488)      // 作業台での倍率（縦はゲームの (15, 5, 15) の比 5/15 を含む）

// 雲のジオメトリとマテリアルは 1 つだけ作り、雪雲・紙吹雪の雲（confettiCloud.js）で使い回す（自発光をつけるときだけマテリアルを複製）
let sharedGeo = null, sharedMat = null
// 平たい雲を 1 つ作る（グループの座標。+y が星の外向き）。降らせる範囲（横の半径・真ん中）と底の高さも返す
// glow: 自発光（色に対する割合）。0 より大きいときだけマテリアルを分ける（ジオメトリは同じものを使う）
export function createSenbeiCloudMesh(name = '雪雲', { glow = 0 } = {}) {
  if (!sharedGeo) {
    sharedGeo = new THREE.BufferGeometry()
    sharedGeo.setAttribute('position', new THREE.Float32BufferAttribute(CLOUD_VERTS, 3))
    sharedGeo.setIndex(CLOUD_TRIS)
    sharedGeo.computeVertexNormals()
    sharedMat = new THREE.MeshLambertMaterial({ color: 0xffffff })
  }
  let mat = sharedMat
  if (glow > 0) {
    mat = sharedMat.clone()
    mat.emissive.copy(mat.color).multiplyScalar(glow)
  }
  const mesh = new THREE.Mesh(sharedGeo, mat)
  mesh.scale.copy(CLOUD_SIZE).multiplyScalar(CLOUD_SCALE)
  mesh.quaternion.copy(CLOUD_QUAT)
  mesh.position.set(0, CLOUD_H, 0)
  mesh.castShadow = true
  mesh.name = name
  mesh.updateMatrix()
  // 降らせる範囲：雲の外箱（グループの座標）。横は真ん中から縁までの半径、底は粒が出る高さ
  const box = new THREE.Box3().setFromBufferAttribute(sharedGeo.attributes.position).applyMatrix4(mesh.matrix)
  const halfW = Math.min(box.max.x - box.min.x, box.max.z - box.min.z) / 2
  return { mesh, halfW, center: box.getCenter(new THREE.Vector3()), bottom: box.min.y }
}

// 雲のグループを星の中心のまわりのランダムな軌道に置く（軸も出だしもランダム）。main.js の flatCloudGroups に入れて回す
export function placeOnRandomOrbit(grp, scene) {
  const axis = new THREE.Vector3().randomDirection()
  grp.rotateOnWorldAxis(new THREE.Vector3().randomDirection(), Math.random() * Math.PI * 2)
  scene.add(grp)
  return axis
}

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixel;   // 画面の高さ / (2 tan(fov/2))。m の大きさを画面のピクセルにする
  uniform float uTop;     // 出る高さ（雲の底。星の中心から m）
  uniform float uFloor;   // 消える高さ
  attribute vec4 aSeed;   // x: 時刻のずれ, y: 寿命, z: 出る所 x, w: 出る所 z
  attribute vec2 aMove;   // x: 大きさ, y: 揺れの位相
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float t = fract((uTime + aSeed.x) / aSeed.y);
    float ph = aMove.y * 6.2831853;
    vec2 wob = ${WOBBLE.toFixed(2)} * vec2(sin(uTime * 0.9 + ph), cos(uTime * 0.7 + ph * 1.3));
    // 上（星の外向き）から下へまっすぐ降る。雲の幅は星の大きさに比べて小さいので、丸みは気にしない
    vec3 p = vec3(aSeed.z + wob.x, mix(uTop, uFloor, t), aSeed.w + wob.y);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float fadeIn = smoothstep(0.0, 0.08, t), fadeOut = 1.0 - smoothstep(0.8, 1.0, t);
    vAlpha = fadeIn * fadeOut;
    vColor = aColor;
    gl_PointSize = aMove.x * uPixel / -mv.z;
  }
`
// 光の粒の立ちのぼりと同じ：真ん中ほど明るい丸いぼかし
const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = dot(q, q);
    if (d > 1.0) discard;
    float glow = (1.0 - d) * (1.0 - d);
    gl_FragColor = vec4(vColor * glow * vAlpha, 1.0);
  }
`

// scene に雪雲を 1 つ置く。軌道の軸と出だしの位置はランダム
// 返す grp・axis・speed は main.js の flatCloudGroups にそのまま入れて回す / update(timeSec, camera, renderer) で雪を動かす
export function createSnowCloud({ scene }) {
  const grp = new THREE.Group()
  grp.name = '雪雲の軌道'
  const { mesh, halfW, center, bottom } = createSenbeiCloudMesh('雪雲')
  grp.add(mesh)

  const seed = new Float32Array(COUNT * 4), move = new Float32Array(COUNT * 2), color = new Float32Array(COUNT * 3)
  const c = new THREE.Color()
  const areaR = halfW * AREA
  for (let i = 0; i < COUNT; i++) {
    const life = (bottom - FLOOR) / rand(FALL)
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * areaR   // 円の中に一様に散らす
    seed.set([Math.random() * life, life, center.x + Math.cos(a) * r, center.z + Math.sin(a) * r], i * 4)
    move.set([rand(SIZE), Math.random()], i * 2)
    c.set(COLORS[i % COLORS.length])
    color.set([c.r, c.g, c.b], i * 3)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3))   // 使わない（位置はシェーダーで決める）
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
  geo.setAttribute('aMove', new THREE.BufferAttribute(move, 2))
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
  // 位置はシェーダーで決めるので、見えるかどうかの判定用の球は手で入れる
  const midY = (bottom + FLOOR) / 2
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(center.x, midY, center.z), Math.hypot(areaR + WOBBLE, (bottom - FLOOR) / 2))

  const uniforms = { uTime: { value: 0 }, uPixel: { value: 500 }, uTop: { value: bottom }, uFloor: { value: FLOOR } }
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  const points = new THREE.Points(geo, mat)
  points.name = '雪'
  grp.add(points)

  const axis = placeOnRandomOrbit(grp, scene)

  function update(timeSec, camera, renderer) {
    uniforms.uTime.value = timeSec
    uniforms.uPixel.value = pointPixelScale(camera, renderer)
  }
  return { grp, axis, speed: SPEED, points, update }
}
