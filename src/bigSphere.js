import * as THREE from 'three'
import { R_C } from './constants.js'
import { dirOf } from './coccolith.js'
import { createSphere } from '../my-3d-parts/parts/sphere.js'

// ============================================================
//  地球儀のような大きな球（my-3d-parts/parts/sphere.js）を、星の表面でらせんを描いて進めながら自転させる
//
//  半径 radius（省略すると BIG_SPHERE.R）(m) の球を、下 bury（省略すると BIG_SPHERE.BURY。直径に対する割合）だけ地面（半径 R_C）に埋める
//  南極から北極へ、緯度を一定の割合で上げながら経度を turns 周回す（turns が負なら逆回りのらせん）
//  北極に着いたら、そのまま北極を突っ切って反対側へ下りるらせんで南極へ戻り、また北極へ…をくり返す（向きが急に変わらない）
//  進む速さは地面の上で speed（省略すると BIG_SPHERE.SPEED）(m/s) に保つ（極の近くでは経度の 1 周が短いので、速さで進み方を決める）
//  転がさずに自転させる：自転の軸（球の経線が集まる極の軸）は、その場の真上から進む向きへ tilt（省略すると BIG_SPHERE.TILT）度傾ける
//    spin（省略すると BIG_SPHERE.SPIN）秒で 1 回転（上から見て反時計回り）。spin: 0 なら自転しない
//  場所と自転の角度は端末の時計（Date.now()）から決めるので、いつ開いても・だれが見ても同じ所を同じ向きで回っている
//    1970-01-01 0:00 UTC に南極を出たことにして、そこからの道のり = 速さ × 経過時間 で場所を決める
//    phase（0〜1）で 1 周（南極 → 北極 → 南極）のうちどこまで進めておくかをずらす
//  陰影はつけない（光を受けない MeshBasicMaterial にして、部品の色をそのまま塗る）。影も落とさない・受けない
//  内側の面はぜんぶ透明にする（内側のメッシュを外す）。見えるのは後ろの半分の外側（黒）だけで、開いた側からは向こうが透ける
//  wireframe: true なら、球全体（内側のメッシュの形）をワイヤーフレームで描き、後ろの半分の外側は外す（線の色は color、省略すると黒）
//    opacity（1 未満）で線を半透明にする。半透明のときは veth の輪と同じ組み合わせ（半透明・両面）にしてシェーダーを増やさない
//
//  createBigSphere({ scene, name, lon, turns, phase, color, speed, radius, wireframe, opacity, bury, tilt, spin })
//    lon: 南極を出るときの経度 / turns: 南極から北極までに経度を回す周の数 / phase: 1 周のうちずらす割合
//    color: 後ろの半分の外側の色（省略すると部品の色＝黒） / speed: 進む速さ (m/s) / radius: 半径 (m) / wireframe: ワイヤーフレームで描く
//    bury: 地面に埋める割合 / tilt: 自転の軸の傾き（度） / spin: 自転の 1 回転の秒数（0 で自転なし）
//    戻り値: { group, update(nowMs), contains(point) }（contains は点が球の中にあるか）
// ============================================================

export const BIG_SPHERE = {
  R: 50,          // 半径 (m)。createBigSphere の radius の既定
  BURY: 0.2,      // 地面に埋める割合（直径に対して）
  SPEED: 1,       // 地面の上を進む速さ (m/s)。createBigSphere の speed の既定
  TILT: 45,       // 自転の軸の傾き（度。真上から進む向きへ）
  SPIN: 600,      // 自転の 1 回転の秒数
}
const TABLE_N = 4000

const _fwd  = new THREE.Vector3()
const _side = new THREE.Vector3()
const _axis = new THREE.Vector3()
const _x    = new THREE.Vector3()
const _m    = new THREE.Matrix4()
const _q    = new THREE.Quaternion()
const _y    = new THREE.Vector3(0, 1, 0)

export function createBigSphere({ scene, name = 'bigSphere', lon: lon0 = 0, turns = 4, phase = 0, color = null, speed = BIG_SPHERE.SPEED,
  radius = BIG_SPHERE.R, wireframe = false, opacity = 1, bury = BIG_SPHERE.BURY, tilt: tiltDeg = BIG_SPHERE.TILT, spin = BIG_SPHERE.SPIN }) {
  const DIST = R_C + radius * (1 - 2 * bury)   // 星の中心から球の中心まで
  const group = createSphere({ radius })
  if (wireframe) {
    // 球全体の形（内側のメッシュ）だけを残し、線で描く（wireframe はシェーダーを変えない）
    group.remove(group.getObjectByName('後ろの半分（外）'))
    group.traverse(o => {
      if (!o.isMesh) return
      o.material = new THREE.MeshBasicMaterial({ color: color ?? '#000000', wireframe: true })
      if (opacity < 1) Object.assign(o.material, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide })
    })
  } else {
    group.remove(group.getObjectByName('内側'))
    group.traverse(o => {
      if (o.isMesh) o.material = new THREE.MeshBasicMaterial({ color: color ?? o.material.color, side: o.material.side })
    })
  }
  group.name = name
  scene.add(group)

  // 南極から北極までの道のり (m) の表。t（0=南極・1=北極。緯度は t に比例）ごとに地面の上の道のりを積み上げる
  const table = new Float64Array(TABLE_N + 1)
  for (let i = 0; i < TABLE_N; i++) {
    const cosLat = Math.cos((-90 + 180 * (i + 0.5) / TABLE_N) * Math.PI / 180)
    table[i + 1] = table[i] + R_C * Math.hypot(Math.PI, cosLat * 2 * Math.PI * turns) / TABLE_N
  }
  const HALF = table[TABLE_N]   // 南極 → 北極の道のり
  const LAP  = HALF * 2         // 南極 → 北極 → 南極の 1 周

  // 南極からの道のり d (m) → t
  function tOf(d) {
    let lo = 0, hi = TABLE_N
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m] <= d) lo = m; else hi = m }
    return (lo + (d - table[lo]) / (table[hi] - table[lo])) / TABLE_N
  }
  // 1 周の中の道のり d（0〜LAP の外も可）→ 球の中心の向き（単位ベクトル）
  function dirAt(d, out) {
    d = ((d % LAP) + LAP) % LAP
    const up = d < HALF
    const t = up ? tOf(d) : tOf(LAP - d)
    const u = up ? t : 2 - t
    const lon = lon0 + 360 * turns * u + (up ? 0 : 180)   // 北極を突っ切ると経度が 180° 反対側になる
    return out.copy(dirOf(-90 + 180 * t, lon))
  }

  const dir = new THREE.Vector3()
  function update(nowMs = Date.now()) {
    const sec = nowMs / 1000
    const d = (sec * speed + phase * LAP) % LAP
    dirAt(d, dir)
    group.position.copy(dir).multiplyScalar(DIST)
    // 進む向き（1m 先との差を、その場の地面に沿わせる）
    dirAt(d + 1, _fwd).sub(dir)
    _fwd.addScaledVector(dir, -_fwd.dot(dir)).normalize()
    // 自転の軸 = 真上を進む向きへ傾けたもの。球の y（極の軸）をそこへ、z（開いた側）を進む向きの横へ合わせてから、y まわりに回す
    const tilt = tiltDeg * Math.PI / 180
    _axis.copy(dir).multiplyScalar(Math.cos(tilt)).addScaledVector(_fwd, Math.sin(tilt))
    _side.crossVectors(dir, _fwd)                // 横（軸とも直交）
    _x.crossVectors(_axis, _side)
    _m.makeBasis(_x, _axis, _side)
    group.quaternion.setFromRotationMatrix(_m)
    if (spin > 0) {
      _q.setFromAxisAngle(_y, (sec % spin) / spin * Math.PI * 2)
      group.quaternion.multiply(_q)
    }
  }
  update()

  const contains = (p) => p.distanceTo(group.position) < radius

  return { group, update, contains }
}
