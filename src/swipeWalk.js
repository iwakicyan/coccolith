import * as THREE from 'three'

// ============================================================
//  地面をつかんで進むスワイプ（スマホ）
//  画面の左右 1/3 を指で上から下へなでると、指を置いた地面の点が指の下についてくるように前へ進む（下から上なら下がる）
//  離したときの指の速さで少しすべって止まる
//
//  createSwipeWalk({ canvas, camera, enabled, getFrame, onTap, maxGlide })
//    enabled(): つかめる場面か（外・後ろからの視点で、切り替え中でないなど）
//    getFrame(): { fwd, groundR } … 進む向き（ワールド、接平面上の単位ベクトル）と、足元の地面の半径（星の中心から m）
//    onTap(e): 左右 1/3 で押して、ほとんど動かさずに離したとき（ふつうのタップとして扱う）
//    maxGlide(): 離したあとすべる速さの上限 (m/s)
//  down(e): canvas の pointerdown で最初に呼ぶ。true ならスワイプの候補として受け取った（ほかのタップ処理はしない）
//  take(dt): 毎フレーム呼ぶ。このフレームで進む距離 (m。負なら下がる) を返す
// ============================================================

const START_PX   = 10      // これだけ動いたらスワイプ（それまではタップの候補）
const FAR        = 40      // (m) つかめる地面の遠さの上限。地平線より上・遠すぎる所はここに張りつく（少しの指の動きで大きく飛ばないように）
const GLIDE_TAU  = 0.18    // (s) 離したあとのすべりが弱まる速さ（0.5 秒ほどで止まる）
const GLIDE_MIN  = 0.05    // (m/s) これより遅くなったら止める
const VEL_WINDOW = 100     // (ms) 離す直前のこの間の動きから速さを測る
const HOLD_STILL = 80      // (ms) 離す前にこれだけ止まっていたら、すべらない

const _ray = new THREE.Raycaster()
const _ndc = new THREE.Vector2()
const _h = new THREE.Vector3()

export function createSwipeWalk({ canvas, camera, enabled, getFrame, onTap, maxGlide }) {
  let id = null, moved = false
  let x0 = 0, y0 = 0, lastX = 0, lastY = 0
  let pending = 0, glide = 0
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
      const adv = groundAhead(lastX, lastY) - groundAhead(e.clientX, e.clientY)
      pending += adv
      total += adv
      const t = performance.now()
      samples.push({ t, total })
      while (samples.length > 2 && t - samples[0].t > VEL_WINDOW) samples.shift()
    }
    lastX = e.clientX; lastY = e.clientY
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
    if (glide !== 0) {
      out += glide * dt
      glide *= Math.exp(-dt / GLIDE_TAU)
      if (Math.abs(glide) < GLIDE_MIN) glide = 0
    }
    return out
  }

  return { down, take }
}
