import * as THREE from 'three'
import Alea from 'alea'
import { R_C } from './constants.js'

// ============================================================
//  星のあちこちを、とてもゆっくり進む岩
//
//  count 個の岩を星のランダムな場所に置き、それぞれ大円（星をまっすぐ 1 周する道）に沿って SPEED (m/s) で進める
//  場所は端末の時計（Date.now()）から決める（1970-01-01 0:00 UTC に出発したことにする）ので、
//  いつ開いても・だれが見ても同じ所にいて、何日もかけて星を回る（1cm/s なら 1 周およそ 2.6 日、2cm/s なら 1.3 日）
//  出発点・向き・速さ・形・大きさ・色はシード固定の乱数で決める
//  陸も海の底もそのまま進む。地面の高さは getGround で測り、島[GF] の岩と同じく大きさの 3 割だけ埋める
//  建物（sabちゃんの当たり判定 colliders。userData.footprint を持つもの）はよける：
//    建物の footprint をすっぽり囲む円（半径 r。＋岩の大きさ＋AVOID_GAP）を作り、岩の道がその円にかかったら横へよけて回り込む
//    道に沿った位置 a に対して、建物の真ん中からの横のずれを r·cos(π a / (2·AVOID_LEAD·r)) 以上にする
//    （円の AVOID_LEAD 倍手前からなめらかによけ始め、円の中には入らない。横へ動く速さは前へ進む速さとほぼ同じまで）
//    回り込む向きは、建物の真ん中が道のどちら側にあるかで決める（近い方を回る）。場所は時計から決まるままなので、回り込みもいつ見ても同じ
//  形・色・マテリアルは島[GF] の岩（coccolith.js の createIslandGFRocks）と同じにして、シェーダーを増やさない
//  同じ形はまとめて描く（二十面体・十二面体で描画 2 回）。星じゅうに散らばるので視錐台での間引きはしない
//  とても遅いので、毎フレームぜんぶは動かさず、BATCH 個ずつ順番に場所と高さを測り直す
//
//  createWanderRocks({ scene, count, getGround, obstacles }) → { update(nowMs) }
//    getGround(dir): その向きの地面の高さ（星の中心から m） / obstacles: よける建物（colliders）
// ============================================================

const SPEED = [0.01, 0.02]     // 進む速さ (m/s)。1〜2cm/s
const SIZE  = [1, 3]           // 大きさ (m)
const SINK  = 0.3              // 大きさに対して地面に埋める割合
const BATCH = 5                // 1 フレームで測り直す岩の数
const AVOID_GAP  = 0.5         // 建物を囲む円と岩の間の余白 (m)
const AVOID_LEAD = 1.6         // 円の半径の何倍手前からよけ始めるか（1.6 以上なら cos の山が円の外に収まる）
const KINDS = [                // 形と色（島[GF] の岩と同じ 3 種類）
  { shape: 'ico',    color: 0x7a7872 },
  { shape: 'dodeca', color: 0x8a8a8a },
  { shape: 'ico',    color: 0x969490 },
]

const _dir = new THREE.Vector3()
const _up  = new THREE.Vector3(0, 1, 0)
const _q   = new THREE.Quaternion()
const _p   = new THREE.Vector3()
const _s   = new THREE.Vector3()
const _m   = new THREE.Matrix4()
const _u   = new THREE.Vector3()
const _n   = new THREE.Vector3()
const _w   = new THREE.Vector3()
const _sc  = new THREE.Vector3()

export function createWanderRocks({ scene, count = 50, getGround, obstacles = [] }) {
  // 建物を囲む円: 向き dir（星の中心から）と半径 r (m)
  const circles = obstacles.map(obj => {
    obj.updateWorldMatrix(true, false)
    const { halfW, halfD, radius } = obj.userData.footprint
    obj.getWorldScale(_sc)
    const r = radius ? radius * _sc.x : Math.hypot(halfW * _sc.x, halfD * _sc.z)
    return { dir: new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld).normalize(), r }
  })

  const rng = Alea('wander-rocks')
  const rocks = []
  for (let i = 0; i < count; i++) {
    const kind = KINDS[Math.floor(rng() * KINDS.length)]
    // 出発点は球面上で一様に（緯度を cos で引く）
    const start = new THREE.Vector3(0, rng() * 2 - 1, 0)
    const a = rng() * Math.PI * 2, r = Math.sqrt(1 - start.y * start.y)
    start.x = r * Math.cos(a); start.z = r * Math.sin(a)
    // 進む向き: 出発点に接するランダムな向き → 大円の回転軸
    const axis = new THREE.Vector3(rng() * 2 - 1, rng() * 2 - 1, rng() * 2 - 1).cross(start).normalize()
    rocks.push({
      kind, start, axis,
      speed: SPEED[0] + rng() * (SPEED[1] - SPEED[0]),
      size:  SIZE[0]  + rng() * (SIZE[1]  - SIZE[0]),
      spin:  new THREE.Quaternion().setFromEuler(new THREE.Euler(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2)),
    })
  }

  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true })
  const meshes = {
    ico:    new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0),  mat, rocks.filter(k => k.kind.shape === 'ico').length),
    dodeca: new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat, rocks.filter(k => k.kind.shape === 'dodeca').length),
  }
  const used = { ico: 0, dodeca: 0 }
  for (const k of rocks) {
    k.mesh = meshes[k.kind.shape]
    k.index = used[k.kind.shape]++
    k.mesh.setColorAt(k.index, new THREE.Color(k.kind.color))
  }
  const group = new THREE.Group()
  group.name = 'ゆっくり進む岩'
  for (const m of Object.values(meshes)) {
    m.frustumCulled = false
    if (m.instanceColor) m.instanceColor.needsUpdate = true   // その形の岩が 0 個なら instanceColor はない
    group.add(m)
  }
  scene.add(group)

  function place(k, nowMs) {
    const dist = k.speed * nowMs / 1000                     // 出発してからの道のり (m)
    _dir.copy(k.start).applyAxisAngle(k.axis, (dist / R_C) % (Math.PI * 2))
    avoid(k, _dir)
    const h = getGround(_dir) - k.size * SINK
    _q.setFromUnitVectors(_up, _dir).multiply(k.spin)
    _m.compose(_p.copy(_dir).multiplyScalar(h), _q, _s.set(k.size, k.size, k.size))
    k.mesh.setMatrixAt(k.index, _m)
    k.mesh.instanceMatrix.needsUpdate = true
  }

  // dir（岩の道の上の向き）が建物の近くなら、横にずらしてよける（dir を書き換える）
  // 円ごとに、円の真ん中 c で道に沿う向き u と横の向き n を取り、c からのずれ w を a = w·u・y = w·n に分ける（角度で。1 rad = R_C m）
  function avoid(k, dir) {
    for (const c of circles) {
      const rho = (c.r + k.size + AVOID_GAP) / R_C
      const lead = rho * AVOID_LEAD
      if (dir.dot(c.dir) < Math.cos(Math.hypot(lead, rho))) continue   // 遠い（星の反対側も）
      _u.crossVectors(k.axis, c.dir)
      if (_u.lengthSq() < 1e-12) continue                     // 道の極に建物がある（道は円にかからない）
      _u.normalize()
      _n.crossVectors(c.dir, _u)                              // = axis − c·(c·axis)。道は c から見て −(c·axis) の側を通る
      _w.subVectors(dir, c.dir)
      const a = _w.dot(_u), y = _w.dot(_n)
      if (Math.abs(a) >= lead) continue
      const need = rho * Math.cos(Math.PI * a / (2 * lead))   // この位置で離れていたい横のずれ
      if (Math.abs(y) >= need) continue
      const side = -Math.sign(k.axis.dot(c.dir)) || 1         // 道が通る側（近い方）へ回り込む
      dir.addScaledVector(_n, side * need - y).normalize()
    }
  }

  // 最初はぜんぶ置く
  const now0 = Date.now()
  for (const k of rocks) place(k, now0)
  let next = 0

  return {
    group,
    update(nowMs = Date.now()) {
      for (let n = 0; n < Math.min(BATCH, rocks.length); n++) {
        place(rocks[next], nowMs)
        next = (next + 1) % rocks.length
      }
    },
  }
}
