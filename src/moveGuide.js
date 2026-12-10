// ============================================================
//  移動方法の案内 — スマホでページを開いたとき、どこかを触るまで半透明で出す（index.html の #move-guide）
//  左右 1/3 のスワイプできる範囲と、指の点が上から下へすべるアニメーション（地面をつかむスワイプ swipeWalk.js の案内）、
//  直進ボタンの明滅（body.guide-on）。スワイプが効かない屋外の主観で始まったときは、範囲とアニメーションは出さずボタンだけ明滅させる
//
//  createMoveGuide({ swipeUsable })
//    swipeUsable(): 今スワイプで動けるか（屋外で後ろからの視点か）
//  arm(): ローディングが消えたら呼ぶ。案内を出し、次に触ったところで消す（ローディング中に触っても消えないように）
// ============================================================

export function createMoveGuide({ swipeUsable }) {
  const el = document.getElementById('move-guide')
  const isTouch = window.matchMedia('(pointer: coarse)').matches
  let armed = false

  function arm() {
    if (armed || !el || !isTouch || document.body.classList.contains('shot')) return
    armed = true
    // スワイプできる範囲の上端は JUMP ボタンの下（swipeWalk の鈍さの上端と同じ）
    const jump = document.getElementById('jump-btn')
    if (jump) el.style.setProperty('--guide-top', `${Math.round(jump.getBoundingClientRect().bottom + 8)}px`)
    for (const a of el.querySelectorAll('.mg-area')) a.hidden = !swipeUsable()
    el.hidden = false
    document.body.classList.add('guide-on')
    const dismiss = () => {
      document.removeEventListener('pointerdown', dismiss, true)
      document.body.classList.remove('guide-on')
      el.classList.add('done')
      setTimeout(() => { el.hidden = true }, 400)
    }
    document.addEventListener('pointerdown', dismiss, true)
  }

  return { arm }
}
