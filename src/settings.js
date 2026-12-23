// ============================================================
//  操作設定 — HUD 3行目の歯車ボタンで開くパネル
//  ハンドル（右ジョイスティック）の上下・左右の向きを、視点ごとに反転できる
//  初期状態はどの視点も「倒した方向にあるものが見えるようになる」向き。設定は localStorage に残す
//  移動のしかた: 「スイッチON」= 直進ボタン・ハンドルも出す /「スワイプのみ」= 外で後ろからの視点のとき直進ボタンと右のハンドルを隠す
//    （地面をつかむスワイプ swipeWalk.js が効くのはその場面だけなので、室内・主観・俯瞰ではボタンを出したままにする）
//  文言は i18n.js。言語が変わったら relabel に登録した書き直しをまとめて呼ぶ
// ============================================================

import { gyro, gyroSupported, enableGyro, disableGyro } from './gyro.js'
import { t, LANGS, getLang, setLang, onLangChange } from './i18n.js'

const STORAGE_KEY = 'coccolith.handleInvert'
const SPEED_KEY   = 'coccolith.moveSpeed'
const OUTVIEW_KEY = 'coccolith.outdoorFp'
const MOVEMODE_KEY = 'coccolith.swipeOnly'
const AVATAR_KEY = 'coccolith.avatar'
// 移動速度の倍率の段。0.5〜1 と 1〜2 をそれぞれ 3 等分する（全部で 6 刻み・7 か所）。その左にアンダンテ（ANDANTE_K）
//   アンダンテ: 屋外でも屋内でも 1.5 m/s（屋外の 1 倍は main.js の SPEED = 20 m/s。室内もアンダンテのときはこれに掛ける）。ANDANTE_PERIOD ごとに ANDANTE_DIP の間だけ、なめらかにゆるめる（歩く足取り）
const ANDANTE_K      = 1.5 / 20
const ANDANTE_PERIOD = 0.6    // (s)
const ANDANTE_DIP    = 0.2    // ゆるめている時間 (s)
const ANDANTE_LOW    = 1.0 / 1.5   // いちばんゆるめたときの速さ（ふだんの速さに対して。1.0 m/s）
const SPEED_STEPS = [ANDANTE_K, 0.5, 2/3, 5/6, 1, 4/3, 5/3, 2]

const ICON_GEAR = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.27 6.82 L15.14 7.07 L15.14 8.93 L13.27 9.18 L12.56 10.89 L13.71 12.39 L12.39 13.71 L10.89 12.56 L9.18 13.27 L8.93 15.14 L7.07 15.14 L6.82 13.27 L5.11 12.56 L3.61 13.71 L2.29 12.39 L3.44 10.89 L2.73 9.18 L0.86 8.93 L0.86 7.07 L2.73 6.82 L3.44 5.11 L2.29 3.61 L3.61 2.29 L5.11 3.44 L6.82 2.73 L7.07 0.86 L8.93 0.86 L9.18 2.73 L10.89 3.44 L12.39 2.29 L13.71 3.61 L12.56 5.11Z"/><circle cx="8" cy="8" r="2.2"/></svg>'

// 視点ごとの反転フラグ（x = 左右、y = 上下）。main.js が毎フレーム読む
// show: その行を出す場面（'outBack' / 'outFp' = 屋外でその視点にしているときだけ、'overview' = 俯瞰中だけ、'interior' = 室内にいるときだけ）
const VIEWS = [
// label: i18n.js の文言のキー
  { id: 'back',     label: 'viewRowBack',     show: 'outBack' },
  { id: 'outFp',    label: 'viewRowOutFp',    show: 'outFp' },
  { id: 'overview', label: 'viewRowOverview', show: 'overview' },
  { id: 'inBack',   label: 'viewRowInBack',   show: 'interior' },
  { id: 'fp',       label: 'viewRowInFp',     show: 'interior' },
]
const rowOf = {}   // 視点 id → パネルの行
const outdoorViewEls = []   // 「屋外の視点」の見出しと行（屋外にいるときだけ出す）
const indoorViewEls = []    // 「屋内の視点」の見出しと行（室内にいるときだけ出す）
let syncIndoorView = () => {}   // 屋内の視点のボタンを今の視点にそろえる（室内の視点は俯瞰ボタンでも変わるので、showSettingsFor のたびに呼ぶ）
export const handleInvert = Object.fromEntries(VIEWS.map(v => [v.id, { x: false, y: false }]))
// 移動速度の倍率（屋外・室内とも）。main.js が毎フレーム読む
export const moveSpeed = { k: 1 }
// 今の移動速度の倍率（t は秒）。アンダンテのときは ANDANTE_PERIOD ごとに ANDANTE_DIP の間だけゆるめる（半周期の sin で下げて戻す）
export function walkK(t) {
  if (!isAndante()) return moveSpeed.k
  return ANDANTE_K * (1 - (1 - ANDANTE_LOW) * walkDip(t))
}
// 足取りに合わせた、幅 width 秒のなめらかな山（0〜1）。山のてっぺんは walkDip のいちばん沈む時（ゆるめている間の真ん中）
//   (1 + cos) / 2 の形なので、上り始め・下り終わりの動きが 0 からなめらか。width は ANDANTE_PERIOD 以下
export function walkBump(t, width) {
  const center = ANDANTE_PERIOD - ANDANTE_DIP / 2
  const u = ((t - center) % ANDANTE_PERIOD + ANDANTE_PERIOD * 1.5) % ANDANTE_PERIOD - ANDANTE_PERIOD / 2   // 山のてっぺんからの時間（-周期/2〜周期/2）
  return Math.abs(u) >= width / 2 ? 0 : (1 + Math.cos(2 * Math.PI * u / width)) / 2
}
// 移動速度がアンダンテか
export const isAndante = () => moveSpeed.k === ANDANTE_K
// 足取りの沈み（0〜1）。ANDANTE_PERIOD ごとの ANDANTE_DIP の間だけ、半周期の sin で 0 → 1 → 0。それ以外は 0（主観カメラの上下にも使う）
export function walkDip(t) {
  const p = (t % ANDANTE_PERIOD) - (ANDANTE_PERIOD - ANDANTE_DIP)
  return p <= 0 ? 0 : Math.sin(Math.PI * p / ANDANTE_DIP)
}
// 屋外の視点（fp = true で主観、false で sabちゃんの後ろから）。main.js が毎フレーム読む
export const outdoorView = { fp: false }
// 移動のしかた（swipeOnly = true で、外で後ろからの視点のとき直進ボタンと右のハンドルを隠す）
export const moveMode = { swipeOnly: false }
// アバター（'sab' = sabちゃん / 'soren' = Soren）。main.js の setAvatar が見た目を切り替える
const AVATARS = [['sab', 'avatarSab'], ['soren', 'avatarSoren']]
export const avatar = { id: 'sab' }
export let syncAvatar = () => {}   // アバターのボタンを今のアバターにそろえる
let lastScene = { overview: false, interior: false }

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
    for (const v of VIEWS) {
      if (saved[v.id]) handleInvert[v.id] = { x: !!saved[v.id].x, y: !!saved[v.id].y }
    }
  } catch { /* 読めなければ初期設定のまま */ }
  try {
    // 前の選択肢（1.5 倍など）が残っていたら、いちばん近い段にそろえる
    const k = Number(localStorage.getItem(SPEED_KEY))
    if (k > 0) moveSpeed.k = SPEED_STEPS.reduce((a, b) => Math.abs(b - k) < Math.abs(a - k) ? b : a)
  } catch { /* 読めなければ 1 倍のまま */ }
  try {
    outdoorView.fp = localStorage.getItem(OUTVIEW_KEY) === '1'
  } catch { /* 読めなければ後ろからのまま */ }
  try {
    moveMode.swipeOnly = localStorage.getItem(MOVEMODE_KEY) === '1'
  } catch { /* 読めなければスイッチONのまま */ }
  try {
    const id = localStorage.getItem(AVATAR_KEY)
    if (AVATARS.some(a => a[0] === id)) avatar.id = id
  } catch { /* 読めなければ sabちゃんのまま */ }
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(handleInvert))
    localStorage.setItem(SPEED_KEY, String(moveSpeed.k))
    localStorage.setItem(OUTVIEW_KEY, outdoorView.fp ? '1' : '0')
    localStorage.setItem(MOVEMODE_KEY, moveMode.swipeOnly ? '1' : '0')
    localStorage.setItem(AVATAR_KEY, avatar.id)
  } catch { /* 保存できなくても今回は効く */ }
}

// 反転フラグ → 入力に掛ける符号
export const invSign = on => (on ? -1 : 1)

// onOutdoorView: 屋外の視点を切り替えたときに呼ぶ（main.js が sabちゃんの表示などをそろえる）
// onAvatar: アバターを選んだときに呼ぶ（main.js が見た目を切り替える）
// indoorFp: 室内が主観か（main.js の firstPerson）/ onIndoorView(fp): 屋内の視点のボタンを押したときに呼ぶ（main.js が切り替える）
export function initSettings(btn, panel, { onOutdoorView, indoorFp = () => false, onIndoorView, onAvatar } = {}) {
  load()
  btn.innerHTML = ICON_GEAR
  const relabels = []   // 言語が変わったときに文言を書き直す関数
  const relabel = fn => relabels.push(fn)

  // 言語（日本語 / English から1つ選ぶ）。ボタンの字はそれぞれの言語のまま
  const langTitle = document.createElement('div')
  langTitle.className = 'set-title'
  relabel(() => { langTitle.textContent = t('language') })
  const langRow = document.createElement('div')
  langRow.className = 'set-row'
  const langBtns = LANGS.map(([code, text]) => {
    const b = document.createElement('button')
    b.className = 'set-speed'
    b.textContent = text
    relabel(() => b.setAttribute('aria-label', t('languageTo', text)))
    b.addEventListener('click', () => { setLang(code); b.blur() })
    return b
  })
  relabel(() => langBtns.forEach((b, i) => {
    const on = LANGS[i][0] === getLang()
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', on)
  }))
  langRow.append(...langBtns)

  // アバター（sabちゃん / Soren から1つ選ぶ）
  const avatarTitle = document.createElement('div')
  avatarTitle.className = 'set-title'
  relabel(() => { avatarTitle.textContent = t('avatar') })
  const avatarRow = document.createElement('div')
  avatarRow.className = 'set-row'
  const avatarBtns = AVATARS.map(([id, key]) => {
    const b = document.createElement('button')
    b.className = 'set-speed'
    relabel(() => {
      b.textContent = t(key)
      b.setAttribute('aria-label', t('avatarTo', t(key)))
    })
    b.addEventListener('click', () => {
      b.blur()
      if (avatar.id === id) return
      avatar.id = id
      syncAvatar(); save()
      onAvatar?.()
    })
    return b
  })
  syncAvatar = () => avatarBtns.forEach((b, i) => {
    const on = AVATARS[i][0] === avatar.id
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', on)
  })
  syncAvatar()
  avatarRow.append(...avatarBtns)

  const rows = VIEWS.map(v => {
    const row = document.createElement('div')
    row.className = 'set-row'
    rowOf[v.id] = row
    const name = document.createElement('span')
    relabel(() => { name.textContent = t(v.label) })
    row.append(name)
    for (const [axis, text, ariaKey] of [['y', '⇅', 'invertY'], ['x', '⇆', 'invertX']]) {
      const b = document.createElement('button')
      b.textContent = text
      relabel(() => b.setAttribute('aria-label', t(ariaKey, t(v.label))))
      const sync = () => {
        b.classList.toggle('on', handleInvert[v.id][axis])
        b.setAttribute('aria-pressed', handleInvert[v.id][axis])
      }
      b.addEventListener('click', () => {
        handleInvert[v.id][axis] = !handleInvert[v.id][axis]
        sync(); save(); b.blur()
      })
      sync()
      row.append(b)
    }
    return row
  })
  const title = document.createElement('div')
  title.className = 'set-title'
  relabel(() => { title.textContent = t('handleInvert') })

  // 移動速度（0.5〜2 倍のスライダー。SPEED_STEPS の段に止まる）。右に今の倍率を出す
  const speedTitle = document.createElement('div')
  speedTitle.className = 'set-title'
  relabel(() => { speedTitle.textContent = t('moveSpeed') })
  const speedRow = document.createElement('div')
  speedRow.className = 'set-row'
  const speedSlider = document.createElement('input')
  speedSlider.type = 'range'
  speedSlider.className = 'set-slider'
  speedSlider.min = 0
  speedSlider.max = SPEED_STEPS.length - 1
  speedSlider.step = 1
  const speedVal = document.createElement('span')
  speedVal.className = 'set-val'
  const fmtK = k => k === ANDANTE_K ? 'andante' : `×${Math.round(k * 100) / 100}`
  const syncSpeed = () => {
    speedSlider.value = SPEED_STEPS.indexOf(moveSpeed.k)
    speedVal.textContent = fmtK(moveSpeed.k)
    speedSlider.setAttribute('aria-valuetext', moveSpeed.k === ANDANTE_K ? 'andante' : t('moveSpeedK', Math.round(moveSpeed.k * 100) / 100))
  }
  speedSlider.addEventListener('input', () => {
    moveSpeed.k = SPEED_STEPS[Number(speedSlider.value)]
    syncSpeed(); save()
  })
  speedSlider.addEventListener('change', () => speedSlider.blur())   // 離したらフォーカスを外し、矢印キーが移動に戻るように
  relabel(() => { speedSlider.setAttribute('aria-label', t('moveSpeed')); syncSpeed() })
  syncSpeed()
  speedRow.append(speedSlider, speedVal)

  // 屋外の視点（後ろから / 主観から1つ選ぶ）。屋外にいるときだけ出す（見出しは屋内と同じ「視点」）
  const viewTitle = document.createElement('div')
  viewTitle.className = 'set-title'
  relabel(() => { viewTitle.textContent = t('outdoorView') })
  const viewRow = document.createElement('div')
  viewRow.className = 'set-row'
  outdoorViewEls.push(viewTitle, viewRow)
  const viewBtns = [[false, 'viewBack'], [true, 'viewFp']].map(([fp, key]) => {
    const b = document.createElement('button')
    b.className = 'set-speed'
    relabel(() => {
      b.textContent = t(key)
      b.setAttribute('aria-label', t('outdoorViewTo', t(key)))
    })
    b.addEventListener('click', () => {
      outdoorView.fp = fp
      syncView(); save(); b.blur()
      showSettingsFor(lastScene)
      onOutdoorView?.()
    })
    return b
  })
  const syncView = () => viewBtns.forEach((b, i) => {
    const on = (i === 1) === outdoorView.fp
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', on)
  })
  syncView()
  viewRow.append(...viewBtns)

  // 屋内の視点（後ろから / 主観から1つ選ぶ）。室内にいるときだけ出す。俯瞰ボタンでも切り替わる。入るたびに後ろからに戻る（保存しない）
  const inViewTitle = document.createElement('div')
  inViewTitle.className = 'set-title'
  relabel(() => { inViewTitle.textContent = t('indoorView') })
  const inViewRow = document.createElement('div')
  inViewRow.className = 'set-row'
  indoorViewEls.push(inViewTitle, inViewRow)
  const inViewBtns = [[false, 'viewBack'], [true, 'viewFp']].map(([fp, key]) => {
    const b = document.createElement('button')
    b.className = 'set-speed'
    relabel(() => {
      b.textContent = t(key)
      b.setAttribute('aria-label', t('indoorViewTo', t(key)))
    })
    b.addEventListener('click', () => {
      b.blur()
      if (fp !== indoorFp()) onIndoorView?.(fp)   // main.js が切り替えて showSettingsFor を呼ぶので、ボタンもそこでそろう
    })
    return b
  })
  syncIndoorView = () => inViewBtns.forEach((b, i) => {
    const on = (i === 1) === indoorFp()
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', on)
  })
  syncIndoorView()
  inViewRow.append(...inViewBtns)

  // 移動のしかた（スイッチON / スワイプのみ から1つ選ぶ）
  const moveTitle = document.createElement('div')
  moveTitle.className = 'set-title'
  relabel(() => { moveTitle.textContent = t('moveMode') })
  const moveRow = document.createElement('div')
  moveRow.className = 'set-row'
  const moveBtns = [[false, 'moveSwitch'], [true, 'moveSwipeOnly']].map(([swipeOnly, key]) => {
    const b = document.createElement('button')
    b.className = 'set-speed'
    relabel(() => {
      b.textContent = t(key)
      b.setAttribute('aria-label', t('moveModeTo', t(key)))
    })
    b.addEventListener('click', () => {
      moveMode.swipeOnly = swipeOnly
      syncMove(); save(); b.blur()
      showSettingsFor(lastScene)
    })
    return b
  })
  const syncMove = () => moveBtns.forEach((b, i) => {
    const on = (i === 1) === moveMode.swipeOnly
    b.classList.toggle('on', on)
    b.setAttribute('aria-pressed', on)
  })
  syncMove()
  moveRow.append(...moveBtns)

  // ジャイロ（主観のとき端末の傾きで見回す）。iOS はここで押したときに許可を聞くので、開くたびに OFF から始める
  const gyroEls = []
  if (gyroSupported()) {
    const gyroTitle = document.createElement('div')
    gyroTitle.className = 'set-title'
    let gyroFailed = false   // 許可がもらえなかったら見出しで知らせる
    relabel(() => { gyroTitle.textContent = t(gyroFailed ? 'gyroFailed' : 'gyro') })
    const gyroRow = document.createElement('div')
    gyroRow.className = 'set-row'
    const gyroBtns = [[false, 'OFF'], [true, 'ON']].map(([on, text]) => {
      const b = document.createElement('button')
      b.className = 'set-speed'
      b.textContent = text
      relabel(() => b.setAttribute('aria-label', t('gyroTo', text)))
      b.addEventListener('click', async () => {
        b.blur()
        if (on === gyro.on) return
        if (on) {
          gyroFailed = !await enableGyro()
          gyroTitle.textContent = t(gyroFailed ? 'gyroFailed' : 'gyro')
        }
        else disableGyro()
        syncGyro()
      })
      return b
    })
    const syncGyro = () => gyroBtns.forEach((b, i) => {
      const on = (i === 1) === gyro.on
      b.classList.toggle('on', on)
      b.setAttribute('aria-pressed', on)
    })
    syncGyro()
    gyroRow.append(...gyroBtns)
    gyroEls.push(gyroTitle, gyroRow)
  }
  onLangChange(() => relabels.forEach(fn => fn()))   // 最初の書き込みもここで
  panel.append(langTitle, langRow, avatarTitle, avatarRow, viewTitle, viewRow, inViewTitle, inViewRow, moveTitle, moveRow, ...gyroEls, title, ...rows, speedTitle, speedRow)

  const setOpen = open => {
    panel.classList.toggle('open', open)
    btn.classList.toggle('open', open)
    btn.setAttribute('aria-expanded', open)
  }
  showSettingsFor({ overview: false, interior: false })
  btn.addEventListener('click', () => { setOpen(!panel.classList.contains('open')); btn.blur() })
  document.addEventListener('pointerdown', e => {
    if (!panel.contains(e.target) && !btn.contains(e.target)) setOpen(false)
  })
}

// 今の場面に関係する視点の行だけ出す（main.js が視点・室内の切り替えのたびに呼ぶ）
export function showSettingsFor({ overview, interior }) {
  lastScene = { overview, interior }
  for (const v of VIEWS) {
    const on = v.show === 'outBack' ? !interior && !outdoorView.fp
      : v.show === 'outFp' ? !interior && outdoorView.fp
      : v.show === 'overview' ? overview : interior
    if (rowOf[v.id]) rowOf[v.id].hidden = !on
  }
  for (const el of outdoorViewEls) el.hidden = !!interior
  for (const el of indoorViewEls) el.hidden = !interior
  syncIndoorView()
  // スワイプのみのとき、スワイプが効く場面（外で後ろからの視点）だけ直進ボタンと右のハンドルを隠す（index.html の body.hide-drive）
  document.body.classList.toggle('hide-drive', moveMode.swipeOnly && !interior && !overview && !outdoorView.fp)
}
