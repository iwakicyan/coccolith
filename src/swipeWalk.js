import * as THREE from 'three'

// ============================================================
//  地面をつかんで進むスワイプ（スマホ）
//  画面の左右 1/3 を指で上から下へなでると、地面を手前に引き寄せるように前へ進む（下から上なら下がる）
//    進む量は指の縦の動き × 1px あたりの距離。1px あたりの距離は、画面の下のほうでは指の下の地面がそのままついてくる量
//    （足元の近くの地面の見え方から測る）で、上へ行くほど鈍くなり、上端（JUMP ボタンの下）では TOP_K 倍
//  離したときの指の速さで少しすべって止まる
//  なでる向きが斜めだと、地面を引き寄せた向きと逆へ曲がる（左下へ引くと右へ、右下へ引くと左へ。最大 MAX_TURN。まっすぐ下へ戻せば向きも戻る）
//    上のほうでの指のぶれで直進がガタつかないよう、曲がりは指が画面の真ん中（TURN_START_Y）より下に来てから、
//    そこを起点にした向きで決め、起点から TURN_RAMP_PX 下りるあいだにゆるやかに効かせる。真下から TURN_DEAD 以内の傾きは無視する
//  上から下へなでて、画面のかなり下（HOLD_Y より下）で指を離さずにいると、そのまま歩く速さで直進し続ける（HOLD_RAMP 秒かけて速くなる）
//
//  createSwipeWalk({ canvas, camera, enabled, getFrame, getTopY, onTap, maxGlide, holdSpeed })
//    enabled(): つかめる場面か（外・後ろからの視点で、切り替え中でないなど）
//    getFrame(): { fwd, groundR } … 進む向き（ワールド、接平面上の単位ベクトル）と、足元の地面の半径（星の中心から m）
//    getTopY(): 鈍さのいちばん上の高さ（px。JUMP ボタンの下端）。ここより上も同じ鈍さ
//    onTap(e): 左右 1/3 で押して、ほとんど動かさずに離したとき（ふつうのタップとして扱う）
//    maxGlide(): 離したあとすべる速さの上限 (m/s)
//    holdSpeed(): 下で触りっぱなしのとき直進する速さ (m/s)
//  down(e): canvas の pointerdown で最初に呼ぶ。true ならスワイプの候補として受け取った（ほかのタップ処理はしない）
//  take(dt): 毎フレーム呼ぶ。このフレームで進む距離 (m。負なら下がる) を返す
//  takeTurn(dt): 毎フレーム呼ぶ。このフレームで曲がる角度 (rad。pDir まわりに回す向き。正で左、負で右) を返す
// ============================================================

const START_PX   = 10      // これだけ動いたらスワイプ（それまではタップの候補）
const FAR        = 40      // (m) 地面の遠さを測るときの上限（地平線より上はここに張りつく）
const REF_Y      = 0.85    // 指の速さに合わせる高さ（画面の高さに対する割合。sabちゃんより少し下の地面）
const TOP_K      = 0.25    // 上端での鈍さ（下のほうの何倍の速さで進むか）
const MAX_TURN   = THREE.MathUtils.degToRad(20)   // 斜めになでたときに曲がる角度の上限
const TURN_FULL  = Math.PI / 4   // なでる向きが真下からこれだけ傾くと MAX_TURN まで曲がる（45° 斜め）
const TURN_START_Y = 0.5   // 曲がりを見はじめる高さ（画面の高さに対する割合）。指がここより下に来たところが起点
const TURN_RAMP_PX = 150   // (px) 起点からこれだけ下りるあいだに、曲がりがゆるやかに最大まで効くようになる
const TURN_TAU    = 0.18   // (s) 曲がる角度を目標へなめらかに寄せる速さ（指のぶれで向きがガタつかないように）
const TURN_DEAD   = THREE.MathUtils.degToRad(8)   // 真下からこれ以内の傾きは曲げない（まっすぐ引いたつもりのぶれ）
const HOLD_Y     = 0.85    // 指がこれより下（画面の高さに対する割合）で触りっぱなしなら直進し続ける
const HOLD_RAMP  = 0.3     // (s) 直進し続けるときの速さが上がりきるまで
const GLIDE_TAU  = 0.18    // (s) 離したあとのすべりが弱まる速さ（0.5 秒ほどで止まる）
const GLIDE_MIN  = 0.05    // (m/s) これより遅くなったら止める
const VEL_WINDOW = 100     // (ms) 離す直前のこの間の動きから速さを測る
const HOLD_STILL = 80      // (ms) 離す前にこれだけ止まっていたら、すべらない

const _ray = new THREE.Raycaster()
const _ndc = new THREE.Vector2()
const _h = new THREE.Vector3()

export function createSwipeWalk({ canvas, camera, enabled, getFrame, getTopY, onTap, maxGlide, holdSpeed }) {
  let id = null, moved = false
  let x0 = 0, y0 = 0, lastX = 0, lastY = 0
  let pending = 0, glide = 0
  let holdT = 0               // 下で触りっぱなしにしている時間 (s)
  let turnTarget = 0, turnApplied = 0   // このスワイプで曲げたい角度（指から決まる）・実際に曲げた角度 (rad)。takeTurn で applied を target へ寄せる
  let turnAX = 0, turnAY = 0, turnAnchored = false   // 曲がりの起点（指が画面の真ん中より下に来たところ）
  let total = 0               // このスワイプで進んだ合計 (m)。速さを測る用
  const samples = []          // [{ t, total }]

  // 画面の点 (x, y) の下の地面が、足元から進む向きに何 m 先か。足元の高さの球で測る
  function groundAhead(x, y) {
    const { fwd, groundR } = getFrame()
    _ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1)
    _ray.setFromCamera(_ndc, camera)
    const o = _ray.ray.origin, d = _ray.ray.direction
    const b = o.dot(d), c = o.lengthSq() - groundR * groundR
    const disc = b * b - c
    if (disc < 0) return FAR
    let t = -b - Math.sqrt(disc)
    if (t < 0) t = -b + Math.sqrt(disc)
    if (t < 0) return FAR
    _h.copy(o).addScaledVector(d, t)
    const s = THREE.MathUtils.clamp(_h.dot(fwd) / _h.length(), -1, 1)
    return Math.min(FAR, groundR * Math.asin(s))
  }

  // 指が y (px) のあたりで縦に 1px 動いたとき進む距離 (m)
  function metersPerPx(x, y) {
    const H = window.innerHeight, yr = H * REF_Y
    const near = Math.abs(groundAhead(x, yr - 20) - groundAhead(x, yr + 20)) / 40   // 足元の近くで指の下の地面がついてくる量
    const top = Math.min(getTopY(), yr - 1)
    const s = THREE.MathUtils.smoothstep(y, top, yr)   // 上端 0 → 指の速さに合わせる高さ 1
    return near * (TOP_K + (1 - TOP_K) * s)
  }

  function reset() {
    if (id !== null) { try { canvas.releasePointerCapture(id) } catch {} }
    id = null; moved = false
    samples.length = 0
  }

  function down(e) {
    if (e.pointerType === 'mouse' || id !== null || !enabled()) return false
    const w = window.innerWidth
    if (e.clientX > w / 3 && e.clientX < w * 2 / 3) return false
    id = e.pointerId; moved = false
    // 前のスワイプで寄せきっていない分は、新しいスワイプの起点からの差として引き継ぐ（残りもなめらかに曲がりきる）
    turnApplied -= turnTarget
    turnTarget = 0
    turnAnchored = false
    x0 = lastX = e.clientX; y0 = lastY = e.clientY
    total = 0; samples.length = 0
    try { canvas.setPointerCapture(id) } catch {}   // 指がジョイスティックなどの上へ行っても追いかける
    return true
  }

  canvas.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return
    if (!moved) {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) < START_PX) return
      moved = true
      glide = 0
    }
    if (enabled()) {
      const adv = (e.clientY - lastY) * metersPerPx(e.clientX, (e.clientY + lastY) / 2)
      pending += adv
      total += adv
      const t = performance.now()
      samples.push({ t, total })
      while (samples.length > 2 && t - samples[0].t > VEL_WINDOW) samples.shift()
    }
    lastX = e.clientX; lastY = e.clientY
    // 斜めになでたら曲がる。地面をつかんで引き寄せる感じなので、左下へ引くと右へ・右下へ引くと左へ（画面の右は pDir まわりの負の向き）
    if (!turnAnchored && e.clientY >= window.innerHeight * TURN_START_Y) {
      turnAnchored = true; turnAX = e.clientX; turnAY = e.clientY
    }
    if (turnAnchored) {
      const dx = e.clientX - turnAX, dy = e.clientY - turnAY
      let target = 0
      if (dy > 0) {
        const ang = Math.atan2(dx, dy)
        const k = THREE.MathUtils.clamp((Math.abs(ang) - TURN_DEAD) / (TURN_FULL - TURN_DEAD), 0, 1) * Math.sign(ang)
        target = MAX_TURN * k * THREE.MathUtils.smoothstep(dy, 0, TURN_RAMP_PX)
      }
      turnTarget = target
    }
  })

  canvas.addEventListener('pointerup', e => {
    if (e.pointerId !== id) return
    if (!moved) { reset(); onTap(e); return }
    const t = performance.now()
    const last = samples[samples.length - 1], first = samples[0]
    if (last && first !== last && t - last.t < HOLD_STILL) {
      const v = (last.total - first.total) / ((last.t - first.t) / 1000)
      const m = maxGlide()
      glide = THREE.MathUtils.clamp(v, -m, m)
    }
    reset()
  })

  canvas.addEventListener('pointercancel', e => {
    if (e.pointerId !== id) return
    reset()
  })

  function take(dt) {
    if (!enabled()) { pending = 0; glide = 0; return 0 }
    let out = pending
    pending = 0
    // 上から下へなでて（このスワイプで前へ進んでいて）、指がかなり下にあるあいだは直進し続ける
    if (id !== null && moved && total > 0 && lastY > window.innerHeight * HOLD_Y) {
      holdT += dt
      out += holdSpeed() * Math.min(1, holdT / HOLD_RAMP) * dt
    } else holdT = 0
    if (glide !== 0) {
      out += glide * dt
      glide *= Math.exp(-dt / GLIDE_TAU)
      if (Math.abs(glide) < GLIDE_MIN) glide = 0
    }
    return out
  }

  function takeTurn(dt) {
    if (!enabled()) { turnApplied = turnTarget; return 0 }
    const step = (turnTarget - turnApplied) * (1 - Math.exp(-dt / TURN_TAU))
    turnApplied += step
    return step
  }

  return { down, take, takeTurn }
}
