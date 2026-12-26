import * as THREE from 'three'

// ============================================================
//  アバターの Soren（my-3d-parts/parts/soren.js）— 設定パネルで選んだときだけ読み込む
//  位置・向きの親（parent = sabchan.group）の子にして、足を地面に着けて立たせる（親は sabちゃんのぶん浮いているので、その分を下げる）
//    動いている間：動く方へ体を向けて、速さに合わせて歩く・走る。止まると親の正面へ向き直る
//    ベンチに吸い付いている間：ベンチの手前の縁に、親の向きに近いほうを向いて座る
//    LIE_TIME 秒動かずにいると寝そべる（動くとすぐ起きる。寝ている間に視点を回しても体は回らない）。主観なら視界も横になる（lieView）
//    toggleLie() ですぐ寝そべる・起きる（main.js の L キー）。寝てはいけない所・動いている間・座っている間は寝ない
//    止まったまま起きるときは、寝そべる動きを逆にたどってゆっくり立つ（sorenMotion.js の SOREN_ACT.lie.rise）。動き出したときはすぐ歩く
// ============================================================

const HEIGHT    = 2.5    // 身長 (m)
const LINE      = 0      // 輪郭線の太さの倍率（1 = 作業台と同じ、体に対する太さ。0 で輪郭なし。前は 1.5）
const WALK_MAX  = 3      // これより遅ければ歩き、速ければ走る (m/s)
const RATE      = { min: 0.7, walk: 1.8, run: 1.4 }   // 足の速さの倍率の下限と、歩き・走りの上限（進む速さに合わせるが、外の 20 m/s ではこの上限までで足がすべる）
const RATE_TAU  = 0.3    // 足の速さをならす時間 (s)
const TURN_TAU  = 0.1    // 体の向きを変える時間 (s)
const LIE_TIME  = 45     // 動かずにいるとこの秒数で寝そべる（Infinity で寝ない）
const SEAT_GAP  = 0.06   // 座ったとき、足の真ん中をベンチの縁からこれだけ前へ (m)
const SEAT_LOW  = 0.7    // 低いベンチで、腰をさらに下ろせる量の上限（Soren のモデル単位。身長 約 8.7）
const LIE_ROLL  = 1      // 主観で寝そべったときの視界の傾き（1 = 頭の傾きのまま約 74°、0 = 傾けない）
const FP_SWAY   = { amount: 0.7, speed: 0.5 }   // 主観のときの、寝そべっている間の視界の揺れ（後ろから見ているときの体の揺れに対する幅と速さの倍率）
const EYE       = { up: 0.1 * HEIGHT, front: 0.06 * HEIGHT }   // 寝そべったときの目の位置（首の関節から頭の上へ・前へ (m)）
const HEAD      = { up: 0.1 * HEIGHT, r: 0.14 * HEIGHT }   // 頭のタップの当たり（首の関節から上へ・半径 (m)）

const _v = new THREE.Vector3(), _up = new THREE.Vector3(), _front = new THREE.Vector3(), _q = new THREE.Quaternion()
const STILL = { ground: 0, x: 0, z: 0, speed: 0, turn: 0, seat: null, canLie: false, fp: false }

export async function createSorenAvatar({ parent, parentScale }) {
  const { createSoren } = await import('../my-3d-parts/parts/soren.js')
  const S = createSoren({ height: HEIGHT, line: LINE }), { group, motion } = S
  group.scale.multiplyScalar(1 / parentScale)
  for (const m of S.meshes) m.visible = false   // 見せるかどうかは main.js の showAvatar
  parent.add(group)

  let yaw = 0, still = 0, rate = 1, lieK = 0, sitK = 0, seatYaw = 0, seatDepth = 0, seatH = S.seat, seatBack = false   // seat〜: 座っているベンチの向き・奥行きの半分・座る高さ (m)・背中側へ座っているか
  const lieFwd = new THREE.Vector3()   // 寝そべっている間の体の向き（ワールド）
  const ease = t => t * t * (3 - 2 * t)
  // ワールドの向き v の、親から見た横の角度
  const yawOf = v => { _v.copy(v).applyQuaternion(_q.copy(parent.quaternion).invert()); return Math.atan2(_v.x, _v.z) }

  function reset() { motion.rest(); yaw = still = sitK = lieK = 0; rate = 1 }

  // ground: 地面の高さ（親の原点から上へ (m)。ふつう負）
  // x, z: 動いている向きと強さ（親の左が +x・前が +z）。speed を掛けると m/s / turn: その向きに足す角度 (rad)
  // seat: 座るベンチ { front: 正面（ワールド）, depth: 奥行きの半分 (m), height: 前の地面から座面まで (m) } か null / canLie: 寝そべってよい所か / fp: 主観か
  function update(dt, input) {
    const { ground, x, z, speed, turn, seat, canLie, fp } = { ...STILL, ...input }
    const v = Math.hypot(x, z) * speed, moving = v > 0.02

    // どの動きにするか
    still = moving || seat || !canLie ? 0 : still + dt
    let name = moving ? (v < WALK_MAX ? 'walk' : 'run') : seat ? 'sit' : still > LIE_TIME ? 'lie' : 'stand'
    const rising = motion.current === 'lie' && motion.rising
    if (name !== motion.current || (name === 'lie' && rising)) {
      let low = 0
      if (name === 'lie') lieFwd.set(Math.sin(yaw), 0, Math.cos(yaw)).applyQuaternion(parent.quaternion)
      if (name === 'sit') {
        seatDepth = seat.depth
        low = THREE.MathUtils.clamp((S.seat - seat.height) / S.scale, 0, SEAT_LOW)
        seatH = S.seat - low * S.scale
        seatBack = Math.cos(yawOf(seat.front)) < 0   // 正面と背中側のうち、いま向いているほうに近い側へ座る
      }
      motion.play(name, { quick: !(name === 'stand' && motion.current === 'lie') && !(name === 'lie' && rising), low })   // 寝そべりから立つ・起きる途中でまた寝るときは、動きを逆にたどる
    }

    // 体の向き
    let to = 0, snap = false
    if (moving) to = Math.atan2(x, z) + turn
    else if (name === 'sit') to = yawOf(seat.front) + (seatBack ? Math.PI : 0)
    else if (name === 'lie' || motion.current === 'lie') { to = yawOf(lieFwd); snap = true }   // 起き上がる間も寝ていた向きのまま
    const d = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw))
    yaw += snap ? d : d * (1 - Math.exp(-dt / TURN_TAU))

    // 足の速さ
    if (moving) {
      const r = THREE.MathUtils.clamp(v / S.speed[name], RATE.min, RATE[name])
      rate += (r - rate) * (1 - Math.exp(-dt / RATE_TAU))
    }
    motion.sway.amount = fp ? FP_SWAY.amount : 1
    motion.sway.speed = fp ? FP_SWAY.speed : 1
    S.update(dt, rate)

    // 座るにつれて、ベンチの真ん中から縁の前へ出て、腰が座面にのる高さまで下りる
    const k = name === 'sit' ? ease(motion.progress) : 0
    sitK = k > sitK ? k : sitK + (k - sitK) * (1 - Math.exp(-dt / 0.1))
    if (sitK < 0.001) sitK = 0
    if (name === 'sit') seatYaw = to   // 立って離れる間は、座っていた向きのまま戻る
    const out = sitK * (seatDepth + SEAT_GAP)
    group.position.set(Math.sin(seatYaw) * out, ground - seatH * sitK, Math.cos(seatYaw) * out).divideScalar(parentScale)
    group.rotation.y = yaw

    // 主観カメラを寝そべった頭に合わせる割合（しゃがみ始めたら頭について行き、起きたらなめらかに戻す）
    const l = motion.current === 'lie' ? ease(Math.min(1, motion.progress / 0.3)) : 0   // 起き上がる間も頭について行く
    lieK += (l - lieK) * (1 - Math.exp(-dt / 0.15))
    if (lieK < 0.001) lieK = 0
  }

  // すぐ寝そべる（寝ていれば起きる）。寝てよいかは次の update で決める（だめならそのまま立っている）
  function toggleLie() { still = motion.current === 'lie' && !motion.rising ? 0 : LIE_TIME }

  // 主観カメラ：寝そべっているあいだは、目を頭の高さへ下げて、視界を頭と同じだけ傾ける（右が下）。向きを決めたあとに呼ぶ
  function lieView(camera) {
    if (!lieK) return
    const head = S.bones['頭']
    head.updateWorldMatrix(true, false)
    parent.getWorldQuaternion(_q).invert()
    const e = head.matrixWorld.elements
    _up.set(e[4], e[5], e[6]).normalize()
    _v.set(e[12], e[13], e[14]).addScaledVector(_up, EYE.up)
    camera.position.lerp(_v.addScaledVector(_front.set(e[8], e[9], e[10]).normalize(), EYE.front), lieK)
    _up.applyQuaternion(_q).applyAxisAngle(_front.set(0, 1, 0), -yaw)   // 体から見た頭の上の向き（右 = -x）
    camera.rotateZ(-Math.atan2(-_up.x, _up.y) * LIE_ROLL * lieK)
  }

  // 画面からのレイが頭に当たっているか（タップでライトを点け消しする）
  function hitHead(ray) {
    const neck = S.bones['頭']
    neck.getWorldPosition(_v)
    _v.addScaledVector(_up.setFromMatrixColumn(neck.matrixWorld, 1).normalize(), HEAD.up)
    return ray.distanceSqToPoint(_v) < HEAD.r * HEAD.r
  }

  return { group, meshes: S.meshes, hands: S.hands, scale: S.scale, motion, update, reset, hitHead, lieView, toggleLie }
}
