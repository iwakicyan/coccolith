// ============================================================
//  SE — 音のファイルを使わず、Web Audio でその場で音を作って鳴らす
//  スマホは画面を触るまで音を出せないので、最初のタッチ・キーで AudioContext を作って起こす
//
//  coinToWater(): 水面にコインを投げ込んだとき（チャリン → ちゃぽん）
//  bubbleRise():  泡玉が浮かんできたとき（ぷくっ）
//  bubblePop():   泡玉をタッチして消したとき（ぽんっ）
//  coinToSlot():  コイン箱・自販機の投入口にコインを入れたとき、コインを拾ったとき（チャリンッ）
//  kanDrop():     自販機の取り出し口に缶が出たとき（ガチャン）
//  kanTake():     取り出し口の缶・台の上の花を取ったとき（コトッ）
//  kanGive():     ドット絵のキャラに缶をあげたとき（コトッ → ピロン）
//  kaniCall(k, pitch):  カニの鳴き声（カチカチッ → ぷくぷく）。k は大きさ（0〜1。遠いほど小さく）、pitch は 1 匹ずつの声の高さの倍率
//  sneakerCall(k, pitch, foot): スニーカーの小鳥の鳴き声。黒い小鳥（foot.bird === 'dark'）はチュンチュン、白い小鳥はピィーヨ
//  aomiCall(k, pitch):  アオミノウミウシの鳴き声（ふるえながら上がって下りる澄んだ口笛のピューイ → 小さくホロロ）
//  chapu(k):      ボートのそばで水が船べりに当たるチャプ（k は大きさ 0〜1）
//  bluedogCall(k, pitch): bluedog の鳴き声（小さい犬のワンワンッ）
//  ebidoriCall(k, pitch): えびどりの鳴き声（息まじりのやわらかい音がふくらむフワ・フワッ）
//  kabutoCall(k, pitch, bug): カブトムシの鳴き声。色（bug.color: 0 青・1 オレンジ・2 緑）で変える（青はブブッ、オレンジはギッギッ、緑はチュルルッ・ピッ）。k・pitch はカニと同じ
//  setMoving(k): sabちゃんが動いている強さ（0〜1）を毎フレーム渡す。動いている間「フォン…フォン…」と鳴らす
//  setAmbience({ wind, wave, water }): 環境音の大きさ（0〜1）を毎フレーム渡す。風（いつも小さくサー…と数秒おきに少しふくらむ）と波（海の近くでこもったゴー…がゆっくりふくらんだりしぼんだりする）。water（カメラが水中）なら風・波を消してフォーンをこもらせる。silent（俯瞰中）なら風・波を消す
//  setMusic(name, k): BGM の曲ごとの大きさ（0〜1）を毎フレーム渡す。ドット絵のキャラの近くで流す（ambient: Abi・ゆっくり重なる和音とベル / light: Rifta・軽い分散和音 / seaside: razarasi・のんびりした南の海のウクレレ）
//  initSoundButton(btn): HUD の歯車の横のスピーカーを、音のオン・オフの切り替えにする（開いたときはいつも消えていて、押すと鳴りはじめる。選んだほうは残さない）
// ============================================================

import { t, onLangChange } from './i18n.js'

const VOLUME = 0.5   // 全体の音量

let muted = true   // 開いたときはいつも音を消しておく（スピーカーを押すと鳴る）

let ctx = null, master = null, noiseBuf = null

function audio() {
  if (muted) return null
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = VOLUME
    master.connect(ctx.destination)
    // ホワイトノイズ 0.5 秒（水しぶき・はじける音に使い回す）
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}
// 最初のタッチ・キーで起こしておく（タップの中で鳴らす音は、そのときに起こしても間に合う）
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { if (!muted) audio() }, { capture: true, passive: true })
// ページが裏へ行ったら止め、戻ったら起こす
document.addEventListener('visibilitychange', () => {
  if (!ctx) return
  if (document.hidden || muted) ctx.suspend(); else ctx.resume()
})

// 音量の山（立ち上がり attack 秒 → 指数で減って dur 秒で消える）を付けた GainNode
function envelope(t0, peak, attack, dur, out = master) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(peak, t0 + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  g.connect(out)
  return g
}
// 音程のある音。f0 → f1 へ dur 秒かけて高さを変える
function tone({ at = 0, type = 'sine', f0, f1 = f0, dur, peak = 0.3, attack = 0.005, glide = dur, out }) {
  const t0 = ctx.currentTime + at
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f0, t0)
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + glide)
  o.connect(envelope(t0, peak, attack, dur, out))
  o.start(t0)
  o.stop(t0 + dur + 0.02)
}
// ノイズを帯域フィルタに通した音（シャッ・パチッ）
function noise({ at = 0, freq, q = 1, dur, peak = 0.2, attack = 0.003, type = 'bandpass', out }) {
  const t0 = ctx.currentTime + at
  const s = ctx.createBufferSource()
  s.buffer = noiseBuf
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  s.connect(f).connect(envelope(t0, peak, attack, dur, out))
  s.start(t0)
  s.stop(t0 + dur + 0.02)
}

export function coinToWater() {
  if (!audio()) return
  // チャリン（高い 2 つの音を重ねて金属っぽく）
  tone({ type: 'triangle', f0: 2637, dur: 0.35, peak: 0.12 })
  tone({ type: 'sine', f0: 3951, dur: 0.25, peak: 0.07 })
  // ちゃぽん（高いところから一気に下がる丸い音 + 水しぶき）
  tone({ at: 0.12, f0: 1100, f1: 260, dur: 0.22, peak: 0.35, glide: 0.09 })
  noise({ at: 0.12, freq: 1800, q: 0.8, dur: 0.18, peak: 0.08 })
  // 小さいしずくの返り
  tone({ at: 0.3, f0: 700, f1: 1300, dur: 0.08, peak: 0.08, glide: 0.06 })
}

export function bubbleRise() {
  if (!audio()) return
  // ぷく・ぷくっ（下から上へ上がる丸い音を 2 つ）
  tone({ f0: 260, f1: 620, dur: 0.12, peak: 0.25, glide: 0.1 })
  tone({ at: 0.11, f0: 340, f1: 900, dur: 0.14, peak: 0.3, glide: 0.11 })
}

export function bubblePop() {
  if (!audio()) return
  // ぽんっ（短く跳ね上がる音 + はじけるパチッ）
  tone({ f0: 780, f1: 2200, dur: 0.09, peak: 0.35, glide: 0.05 })
  noise({ freq: 5000, q: 0.7, dur: 0.05, peak: 0.12, type: 'highpass' })
}

export function coinToSlot() {
  if (!audio()) return
  // チャリンッ（短い高い 2 つの音を重ねて金属っぽく）
  tone({ type: 'triangle', f0: 2349, dur: 0.14, peak: 0.12 })
  tone({ type: 'sine', f0: 3520, dur: 0.1, peak: 0.06 })
  tone({ at: 0.05, type: 'triangle', f0: 2794, dur: 0.1, peak: 0.07 })
}

export function kanDrop() {
  if (!audio()) return
  // ガチャン（金属の箱に当たる明るめの音 + ジャッという響き）
  tone({ f0: 420, f1: 180, dur: 0.16, peak: 0.35, glide: 0.1 })
  noise({ freq: 1800, q: 0.9, dur: 0.14, peak: 0.22 })
  tone({ type: 'triangle', f0: 1250, f1: 980, dur: 0.2, peak: 0.08 })
  tone({ type: 'triangle', f0: 1870, dur: 0.14, peak: 0.05 })
  // 少し跳ねて止まる
  tone({ at: 0.12, f0: 360, f1: 240, dur: 0.08, peak: 0.15 })
  noise({ at: 0.12, freq: 2200, q: 1.2, dur: 0.06, peak: 0.08 })
}

export function kanTake() {
  if (!audio()) return
  // コトッ（短い軽い音）
  tone({ type: 'triangle', f0: 900, f1: 600, dur: 0.07, peak: 0.15, glide: 0.04 })
  noise({ freq: 2500, q: 1.5, dur: 0.03, peak: 0.06 })
}

export function kanGive() {
  if (!audio()) return
  // コトッ（渡す）→ ピロン（上がっていく 2 音。喜んでいる感じ）
  tone({ type: 'triangle', f0: 900, f1: 600, dur: 0.07, peak: 0.12, glide: 0.04 })
  noise({ freq: 2500, q: 1.5, dur: 0.03, peak: 0.05 })
  for (const [at, f] of [[0.12, 1318.5], [0.24, 1760]]) {   // E6 → A6
    tone({ at, f0: f, dur: 0.5, peak: 0.07, attack: 0.004 })
    tone({ at, type: 'triangle', f0: f * 2, dur: 0.15, peak: 0.012, attack: 0.002 })   // 少しきらっと
  }
}

// --- 生き物の鳴き声（critterVoice.js が鳴らす） ---
// 遠いほど小さくする音量のつまみを作って返す（鳴り終わったら勝手に消える）
function voiceOut(k, filter) {
  const g = ctx.createGain()
  g.gain.value = k
  g.connect(master)
  if (!filter) return g
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'; f.frequency.value = filter
  f.connect(g)
  return f
}

export function kaniCall(k = 1, pitch = 1) {
  if (!audio() || k <= 0.01) return
  const out = voiceOut(k)
  // カチカチッ（はさみを鳴らす短い硬い音を 3 つ）
  for (const at of [0, 0.08, 0.16]) {
    tone({ at, type: 'triangle', f0: 2400 * pitch, f1: 1800 * pitch, dur: 0.035, peak: 0.1, attack: 0.002, out })
    noise({ at, freq: 4200, q: 2, dur: 0.025, peak: 0.12, attack: 0.001, out })
  }
  // ぷくぷく（口から出る小さい泡。下から上へ上がる丸い音）
  for (const [at, f] of [[0.3, 520], [0.38, 640], [0.47, 580]]) {
    tone({ at, f0: f * pitch, f1: f * 1.9 * pitch, dur: 0.07, peak: 0.13, glide: 0.06, out })
  }
}

export function kabutoCall(k = 1, pitch = 1, bug) {
  if (!audio() || k <= 0.01) return
  const color = bug ? bug.color : 0
  if (color === 1) {
    // オレンジ: ギッギッ（固いからだをこすり合わせるきしむ音を 2 つ）
    const out = voiceOut(k, 2200)
    for (const at of [0, 0.14]) {
      tone({ at, type: 'sawtooth', f0: 620 * pitch, f1: 430 * pitch, dur: 0.09, peak: 0.12, attack: 0.004, out })
      noise({ at, freq: 1500, q: 3, dur: 0.07, peak: 0.08, out })
    }
  } else if (color === 0) {
    // 青: ブブッ（羽を少しだけ震わせる低い音）
    const out = voiceOut(k, 2200)
    tone({ type: 'sawtooth', f0: 110 * pitch, f1: 95 * pitch, dur: 0.1, peak: 0.16, attack: 0.01, out })
    tone({ at: 0.13, type: 'sawtooth', f0: 115 * pitch, f1: 90 * pitch, dur: 0.16, peak: 0.16, attack: 0.01, out })
  } else {
    // 緑: チュルルッ・ピッ（高い 2 つの音を細かく行き来する小さなさえずり → 上がって止まる）
    const out = voiceOut(k)
    for (let n = 0; n < 6; n++) {
      tone({ at: n * 0.04, f0: (n % 2 ? 1900 : 1600) * pitch, dur: 0.045, peak: 0.08, attack: 0.004, out })
    }
    tone({ at: 0.32, f0: 1500 * pitch, f1: 2600 * pitch, dur: 0.09, peak: 0.1, glide: 0.05, out })
  }
}

export function sneakerCall(k = 1, pitch = 1, foot) {
  if (!audio() || k <= 0.01) return
  const out = voiceOut(k)
  if (foot && foot.bird === 'white') {
    // 白い小鳥: ピィー（すっと上がる）→ ヨ（下がって止まる）
    tone({ f0: 2300 * pitch, f1: 3100 * pitch, dur: 0.22, peak: 0.08, attack: 0.02, glide: 0.18, out })
    tone({ at: 0.24, f0: 2900 * pitch, f1: 2000 * pitch, dur: 0.12, peak: 0.08, attack: 0.008, glide: 0.1, out })
  } else {
    // 黒い小鳥: チュンチュン（高いところから一気に下がる短い声を 2 つ）
    for (const at of [0, 0.15]) {
      tone({ at, f0: 4200 * pitch, f1: 2600 * pitch, dur: 0.06, peak: 0.09, attack: 0.003, glide: 0.05, out })
      tone({ at: at + 0.05, f0: 3000 * pitch, f1: 3400 * pitch, dur: 0.05, peak: 0.05, attack: 0.003, out })
    }
  }
}

// ふるえる（ビブラートのかかった）口笛。f0 → f1 → f2 と dur 秒で上がって下りる
function warble({ at = 0, f0, f1, f2, dur, peak, rate = 9, depth = 0.025, out }) {
  const t0 = ctx.currentTime + at
  const o = ctx.createOscillator()
  o.frequency.setValueAtTime(f0, t0)
  o.frequency.exponentialRampToValueAtTime(f1, t0 + dur * 0.4)
  o.frequency.exponentialRampToValueAtTime(f2, t0 + dur)
  const lfo = ctx.createOscillator(), lg = ctx.createGain()
  lfo.frequency.value = rate
  lg.gain.value = f1 * depth
  lfo.connect(lg).connect(o.frequency)
  o.connect(envelope(t0, peak, dur * 0.25, dur, out))
  for (const n of [o, lfo]) { n.start(t0); n.stop(t0 + dur + 0.02) }
}

export function aomiCall(k = 1, pitch = 1) {
  if (!audio() || k <= 0.01) return
  const out = voiceOut(k)
  // ピューイ（ふるえながら上がって下りる澄んだ口笛。低めの声。少し高い音を薄く重ねてきらっと）
  warble({ f0: 900 * pitch, f1: 1450 * pitch, f2: 1150 * pitch, dur: 0.55, peak: 0.09, out })
  warble({ f0: 1800 * pitch, f1: 2900 * pitch, f2: 2300 * pitch, dur: 0.45, peak: 0.014, out })
  // ホロロロロ…（短い音を HOROLO_N 回、少しずつ低く・小さくしながら転がす）
  for (let n = 0; n < HOROLO_N; n++) {
    const f = (n % 2 ? 1150 : 1250) * (1 - 0.25 * n / HOROLO_N)   // 2 つの音を行き来しながら下りる
    tone({ at: 0.62 + n * 0.1, f0: f * pitch, dur: 0.1, peak: 0.09 * (1 - 0.45 * n / HOROLO_N), attack: 0.01, out })
  }
}
const HOROLO_N = 8   // ホロロの音の数（1 つ 0.1 秒）

export function chapu(k = 1) {
  if (!audio() || k <= 0.01) return
  const out = voiceOut(k, 3500)
  const p = 0.9 + Math.random() * 0.25   // 毎回少し高さを変える
  // チャ（水が当たるしぶき）→ プ（下がる丸い音）。最後に小さいしずく
  noise({ freq: 1600 * p, q: 0.9, dur: 0.09, peak: 0.07, attack: 0.006, out })
  tone({ at: 0.02, f0: 620 * p, f1: 260 * p, dur: 0.13, peak: 0.12, attack: 0.008, glide: 0.07, out })
  tone({ at: 0.13, f0: 900 * p, f1: 1300 * p, dur: 0.05, peak: 0.025, glide: 0.04, out })
}

export function bluedogCall(k = 1, pitch = 1) {
  if (!audio() || k <= 0.01) return
  const out = voiceOut(k, 2600)
  // ワン・ワンッ（すっと上がってから落ちる短い声。のどのざらつきに少しノイズを足す）。2 つめは少し高く短く
  for (const [at, f, dur] of [[0, 560, 0.16], [0.22, 640, 0.13]]) {
    const t0 = ctx.currentTime + at
    const o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(f * 0.8 * pitch, t0)
    o.frequency.exponentialRampToValueAtTime(f * pitch, t0 + dur * 0.25)
    o.frequency.exponentialRampToValueAtTime(f * 0.6 * pitch, t0 + dur)
    o.connect(envelope(t0, 0.11, 0.012, dur, out))
    o.start(t0); o.stop(t0 + dur + 0.02)
    tone({ at, f0: f * 2 * pitch, f1: f * 1.3 * pitch, dur: dur * 0.8, peak: 0.03, attack: 0.01, out })
    noise({ at, freq: 1400, q: 1, dur: dur * 0.7, peak: 0.05, attack: 0.008, out })
  }
}

export function ebidoriCall(k = 1, pitch = 1) {
  if (!audio() || k <= 0.01) return
  const out = voiceOut(k, 3000)
  // フワ（ふわっとふくらんで消える息の音 + 少し上がる丸い声）→ フワッ（少し高く、短く切る）
  for (const [at, f, dur] of [[0, 520, 0.32], [0.3, 620, 0.2]]) {
    noise({ at, freq: 900 * pitch, q: 0.7, dur, peak: 0.07, attack: dur * 0.45, out })
    tone({ at, f0: f * pitch, f1: f * 1.35 * pitch, dur, peak: 0.08, attack: dur * 0.4, out })
    tone({ at, type: 'triangle', f0: f * 2 * pitch, f1: f * 2.7 * pitch, dur: dur * 0.8, peak: 0.012, attack: dur * 0.4, out })
  }
}

// --- 動いている間の「フォン…フォン…」 ---
const HUM_PERIOD = 1.05   // 1 つの「フォン」から次まで (s)
const HUM_MIN    = 0.1    // これより弱い入力では鳴らさない
const HUM_DELAY  = 0.2    // ディレイの間隔 (s)
const HUM_FEEDBACK = 0.55 // 繰り返すたびに残る割合
const HUM_WET    = 0.6    // ディレイの音の大きさ（元の音に対して）
const HUM_VOL    = 0.6    // フォーン全体の音量（ディレイも含めてこの倍にする）。0.8 では大きかったので 0.6
let humNext = 0           // 次の「フォン」を鳴らす時刻（ctx.currentTime）。止まっているときは 0
const HUM_MUFFLE_HZ = 200  // 水中でフォーンをこもらせるときのフィルタ (Hz)。2 段に重ねて高い音をばっさり落とす
const HUM_WATER_PITCH = 0.65  // 水中ではフォーンの音程をこの倍率に下げる（ボワ…と重く）
let humMuffle = null   // 2 段のローパス [1 段目, 2 段目]
let underwater = false    // カメラが水中にあるか（setAmbience で受け取る）
let humBus = null         // 「フォン」の行き先。元の音 + ディレイ（繰り返すたびにこもる。間隔は揺らさない（揺らすと繰り返しの音程がずれる））
function humOut() {
  if (humBus) return humBus
  humBus = ctx.createGain()
  // 水中ではこもらせる（元の音もディレイも、このフィルタを通して出す）
  humMuffle = [0, 1].map(() => {
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 1.1
    f.frequency.value = underwater ? HUM_MUFFLE_HZ : 20000
    return f
  })
  const vol = ctx.createGain(); vol.gain.value = HUM_VOL
  humMuffle[0].connect(humMuffle[1]).connect(vol).connect(master)
  humBus.connect(humMuffle[0])
  const delay = ctx.createDelay(1)
  delay.delayTime.value = HUM_DELAY
  const fb = ctx.createGain(); fb.gain.value = HUM_FEEDBACK
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900
  const wet = ctx.createGain(); wet.gain.value = HUM_WET
  humBus.connect(delay)
  delay.connect(lp).connect(fb).connect(delay)
  lp.connect(wet).connect(humMuffle[0])
  return humBus
}
function hum(at, k) {
  const t0 = at - ctx.currentTime
  const out = humOut()
  // ふわっと立ち上がって消える丸い音。鳴っている間は音程を変えない（変えると、ディレイで重なる前の音と音程がずれる）
  // 水中では音程を下げ、こもって小さくなる分を少し大きくする
  const p = underwater ? HUM_WATER_PITCH : 1, v = underwater ? 1.6 : 1
  tone({ at: t0, f0: 230 * p, dur: 1.1, peak: 0.065 * k * v, attack: 0.18, out })
  tone({ at: t0, type: 'triangle', f0: 460 * p, dur: 0.8, peak: 0.014 * k * v, attack: 0.18, out })
  noise({ at: t0, freq: 600, q: 0.6, dur: 0.9, peak: 0.02 * k, attack: 0.2, type: 'lowpass', out })
}
export function setMoving(k) {
  if (k < HUM_MIN || document.hidden) { humNext = 0; return }
  if (!audio()) return
  const now = ctx.currentTime
  if (humNext === 0) humNext = now
  // 先に 0.05 秒だけ予約しておく（フレームの間隔で途切れないように）
  if (humNext <= now + 0.05) {
    hum(Math.max(humNext, now), Math.min(1, k))
    humNext = Math.max(humNext, now) + HUM_PERIOD
  }
}

// --- 環境音（風・波） ---
// どちらもノイズを流し続け、フィルタと音量をゆっくり動かして作る。大きさは setAmbience で渡した値へなめらかに寄せる
//   風は明るめの「サー…」が数秒おきに少しふくらむ、波はこもった低い「ゴー…」がゆっくりふくらんだりしぼんだりする
//   （はじめは逆の音にしていたが、聞くと風と波があべこべに聞こえたので入れ替えた）
const WIND_VOL = 0.05     // 風のいちばん大きいときの音量
const WAVE_VOL = 0.06     // 波のいちばん大きいとき（海のすぐそば）の音量
const GUST_LOW = 0.58     // 風がふくらんでいないときの大きさ（ふくらんだときは 0.68〜0.74）
const GUST_GAP = [5.5, 8] // 風がふくらんでから次にふくらむまで (s)
const AMB_TAU  = 0.8      // 大きさを寄せる速さ（時定数 s）
let amb = null            // { windLevel, waveLevel, gustEnv, gustFilter }
let gustNext = 0

function loopNoise(buf, offset) {
  const s = ctx.createBufferSource()
  s.buffer = buf; s.loop = true
  s.start(0, offset)
  return s
}
function startAmbience() {
  // 4 秒のノイズを繰り返して流す（短いと繰り返しが聞こえる）
  const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const lfo = (freq, depth, param) => {
    const o = ctx.createOscillator(); o.frequency.value = freq
    const g = ctx.createGain(); g.gain.value = depth
    o.connect(g).connect(param); o.start()
  }

  // 風: 明るめのサー…。ふくらむたびに gustEnv の音量とフィルタを上げて下げる
  const gustFilter = ctx.createBiquadFilter(); gustFilter.type = 'lowpass'; gustFilter.frequency.value = 500; gustFilter.Q.value = 0.5
  const gustEnv = ctx.createGain(); gustEnv.gain.value = GUST_LOW
  const windLevel = ctx.createGain(); windLevel.gain.value = 0
  loopNoise(buf, 2).connect(gustFilter).connect(gustEnv).connect(windLevel).connect(master)

  // 波: こもった低いゴー…。音量（0.4〜0.6）と明るさ（200〜400Hz）を、周期の違うゆっくりした揺れでふくらませたりしぼめたりする
  const waveFilter = ctx.createBiquadFilter(); waveFilter.type = 'bandpass'; waveFilter.frequency.value = 300; waveFilter.Q.value = 0.7
  const waveSwell = ctx.createGain(); waveSwell.gain.value = 0.5
  const waveLevel = ctx.createGain(); waveLevel.gain.value = 0
  loopNoise(buf, 0).connect(waveFilter).connect(waveSwell).connect(waveLevel).connect(master)
  lfo(0.07, 0.067, waveSwell.gain)
  lfo(0.17, 0.033, waveSwell.gain)
  lfo(0.05, 100, waveFilter.frequency)
  amb = { windLevel, waveLevel, gustEnv, gustFilter }
}
// 風を at（ctx.currentTime）に 1 回ふくらませる。強さは毎回少し変える
function gust(at) {
  const k = 0.68 + Math.random() * 0.06
  const { gustEnv: g, gustFilter: f } = amb
  g.gain.setValueAtTime(GUST_LOW, at)
  g.gain.linearRampToValueAtTime(k, at + 1.6)               // ふくらむ
  g.gain.exponentialRampToValueAtTime(GUST_LOW, at + 1.6 + 3.2) // おさまる
  f.frequency.setValueAtTime(500, at)
  f.frequency.linearRampToValueAtTime(560 + 150 * k, at + 1.5)
  f.frequency.exponentialRampToValueAtTime(500, at + 1.6 + 3.2)
}
// water: カメラが水中にあるか。水中では風・波をプツッと消し、フォーンをこもらせる（出入りした瞬間に切り替える）
// silent: 風・波をプツッと消す（俯瞰中）。消す・戻すのも出入りした瞬間に切り替える
let ambSilent = false
export function setAmbience({ wind = 0, wave = 0, water = false, silent = false }) {
  if (!ctx || muted || document.hidden) return   // 最初のタッチ・キーで音が起きるまでは何もしない
  if (!amb) startAmbience()
  const now = ctx.currentTime
  const off = water || silent
  const windV = off ? 0 : WIND_VOL * wind, waveV = off ? 0 : WAVE_VOL * wave
  if (off !== (underwater || ambSilent)) {
    for (const [g, v] of [[amb.windLevel.gain, windV], [amb.waveLevel.gain, waveV]]) { g.cancelScheduledValues(now); g.setValueAtTime(v, now) }
  }
  ambSilent = silent
  if (water !== underwater) {
    underwater = water
    if (humMuffle) for (const f of humMuffle) { f.frequency.cancelScheduledValues(now); f.frequency.setValueAtTime(water ? HUM_MUFFLE_HZ : 20000, now) }
  }
  amb.windLevel.gain.setTargetAtTime(windV, now, AMB_TAU)
  amb.waveLevel.gain.setTargetAtTime(waveV, now, AMB_TAU)
  // 風は聞こえていてもいなくてもふくらみ続ける（水から出たとき途中から聞こえるように）
  if (gustNext <= now + 0.1) {
    const at = Math.max(gustNext, now + 0.05)
    gust(at)
    gustNext = at + GUST_GAP[0] + Math.random() * (GUST_GAP[1] - GUST_GAP[0])
  }
}

// --- BGM（ドット絵のキャラの近く） ---
// 曲ごとに音量のつまみ（level）を持ち、setMusic(name, k) で渡した値へ MUSIC_TAU 秒で寄せる（距離で変わる大きさになめらかについていく）
// 聞こえないあいだは新しい音を作らず、また聞こえはじめたら曲の頭から鳴らす
//   ambient（Abi）: パッド（三角波を 2 本ずつ少しずらして重ね、こもらせた和音）を 8 秒ごとに重ねながら入れ替え、ペンタトニックのベルをときどき 1 つディレイで残す
//   light（Rifta）: 50 BPM（8 分音符 0.6 秒）。木琴の分散和音・柔らかいベース・柔らかいハイハット、ときどき高い木琴のメロディ
//   seaside（razarasi）: 52 BPM のハネたリズム。ウクレレのかき鳴らし・ボンゴ・シェイカー。響きはつけずにカラッと
const MUSIC_TAU = 0.3       // 大きさを寄せる速さ（時定数 s）
const hz = n => 440 * 2 ** ((n - 69) / 12)   // MIDI の音番号 → Hz
const musics = {}   // 曲の名前 → { level, next, ...曲ごとのもの }

// ディレイで残響のように残す行き先（out へ。元の音もそのまま out へ出す）
function echoBus(out, time, feedback, cutoff) {
  const bus = ctx.createGain()
  const delay = ctx.createDelay(2); delay.delayTime.value = time
  const fb = ctx.createGain(); fb.gain.value = feedback
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff
  bus.connect(out)
  bus.connect(delay).connect(lp).connect(fb).connect(delay)
  lp.connect(out)
  return bus
}

// ambient（Abi）
const AMBIENT_VOL = 0.6       // いちばん大きいときの音量（風 0.05・波 0.12 と同じ物差し。パッド 1 音がこの 0.04 倍ほど）
const AMBIENT_CHORD_GAP = 8   // 和音を入れ替える間隔 (s)
const AMBIENT_CHORD_FADE = 4  // 和音の立ち上がり・消える長さ (s)
const AMBIENT_BELL_GAP = [2.5, 7]   // ベルの間隔 (s)
// Dmaj9 → Bm9 → Gmaj9 → Asus4（D メジャー）。1 つめはベース
const AMBIENT_CHORDS = [[38, 57, 61, 64, 66], [35, 54, 57, 61, 62], [31, 54, 59, 62, 69], [33, 52, 57, 62, 64]]
const AMBIENT_BELLS = [74, 76, 78, 81, 83, 86]   // D メジャーのペンタトニック（D5〜D6）

// light（Rifta）
const LIGHT_VOL = 0.75      // いちばん大きいときの音量（アンビエントよりやや小さく聞こえたので 0.6 → 0.75）
const LIGHT_STEP = 0.6   // 8 分音符 (s)。50 BPM
// G → Em → C → D（G メジャー）を 1 小節（8 分音符 8 つ）ずつ。bass: ベースの音 / arp: 分散和音に使う 4 音
const LIGHT_CHORDS = [
  { bass: 43, arp: [62, 67, 71, 74] },
  { bass: 40, arp: [64, 67, 71, 76] },
  { bass: 36, arp: [64, 67, 72, 76] },
  { bass: 38, arp: [62, 66, 69, 74] },
]
const LIGHT_ARP = [0, 1, 2, 1, 3, 2, 1, 2]   // 小節の中で分散和音のどの音を鳴らすか
const LIGHT_SKIP = 0.4                      // 分散和音の音をこの割合だけ抜いて、軽く聞かせる（小節の頭は抜かない）
const LIGHT_MELODY = [79, 81, 83, 86, 88]   // 木琴のメロディ（G メジャーのペンタトニック。G5〜E6）
const LIGHT_MELODY_CHANCE = 0.08           // 8 分音符ごとにメロディの音を鳴らす割合（表拍だけ）

// 木琴の 1 音: 丸い基音に、すぐ消える 3 倍の倍音（木の板らしいコン）と、ごく小さな打撃のコツッを重ねる（丸く聞こえるよう倍音・打撃は控えめ）
//   立ち上がりが速すぎるとプチッと聞こえるので少しなだらかにし、高い音ほど倍音・打撃を弱める（高い音の倍音・打撃がいちばんプチッと聞こえる）
const MALLET_ATTACK = 0.012   // 基音の立ち上がり (s)
function mallet(at, f, peak, out, dur = 0.8) {
  const soft = Math.min(1, 440 / f)   // A4 より高い音ほど倍音・打撃を弱める
  tone({ at, f0: f, dur, peak, attack: MALLET_ATTACK, out })
  tone({ at, f0: f * 3, dur: 0.07, peak: peak * 0.12 * soft, attack: 0.008, out })
  noise({ at, freq: Math.min(f * 2, 1500), q: 1, dur: 0.03, peak: peak * 0.1 * soft, attack: 0.008, type: 'lowpass', out })
}

// seaside（razarasi）
const SEASIDE_VOL = 0.75
const SEASIDE_BEAT = 60 / 52   // 1 拍 (s)。52 BPM
const SEASIDE_SWING = 0.62     // 裏の 8 分音符を拍のこの位置に遅らせてハネさせる（0.5 でまっすぐ）
// F → B♭ → G7 → C7（F メジャー。ハワイアンでおなじみの進行）を 1 小節（4 拍）ずつ。ウクレレの 4 音（低い順）
const SEASIDE_CHORDS = [
  [60, 65, 69, 72],
  [62, 65, 70, 74],
  [62, 65, 67, 71],
  [60, 64, 67, 70],
]
// ウクレレのかき鳴らし（小節ごとに 8 分音符ずつ。0: 休み / 1: 下ろす / -1: 上げる（小さく・上の 3 弦だけ））
//   単調にならないよう、まばらにして小節ごとに形を変える
const SEASIDE_STRUM = [
  [1, 0, 0, -1, 0, 0, 1, 0],
  [1, 0, 0, 0, 1, 0, 0, -1],
  [1, 0, 0, -1, 0, 0, 1, 0],
  [1, 0, 0, 0, 0, -1, 0, 0],
]
const SEASIDE_UP_SKIP = 0.3   // 上げるかき鳴らしをこの割合だけ抜く（毎回同じに聞こえないように）
// ボンゴ（8 分音符ごと。0: 休み / 1: 低いほう / 2: 高いほう）と、それぞれの高さ (Hz)
//   低いほうは表拍で毎拍ポン、高いほうは 2 拍目と 4 拍目の裏
const SEASIDE_BONGO = [1, 0, 1, 2, 1, 0, 1, 2]
const SEASIDE_BONGO_HZ = [0, 290, 420]

// ボンゴの 1 打: 高いところから一瞬で下がる短い丸い音に、皮をたたくパチッを重ねる（ポコッ）
//   入りを鋭くして打った感じを出す: 立ち上がりはほぼ 0、音の高さは 2 倍から 0.012 秒で落とす
//   パチッは曲全体のこもらせ（m.soft）を通さず、直に out2 へ（こもらせると鈍る）
function bongo(at, f, peak, out, out2) {
  tone({ at, f0: f * 2, f1: f, glide: 0.012, dur: 0.15, peak, attack: 0.001, out })
  noise({ at, freq: 3500, q: 0.9, dur: 0.018, peak: peak * 0.6, attack: 0.0005, out: out2 })
}

// はじいた弦の 1 音: のこぎり波を、高い成分が消えていくローパスに通す（はじいた瞬間が明るく、だんだん丸くなる）
//   陽気に聞こえるよう、音の高さは変えずに音色を明るく: ローパスを高めから少しゆっくり閉じ、閉じきっても倍音を残す（f の 3 倍）
//   少しずらした 2 本目を重ねてシャラッと（ウクレレの弦の張りのある響き）、短めに切ってはずむように
function pluck(at, f, peak, out, dur = 0.6) {
  const t0 = ctx.currentTime + at
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2
  lp.frequency.setValueAtTime(Math.min(f * 10, 8000), t0)
  lp.frequency.exponentialRampToValueAtTime(f * 3, t0 + 0.3)
  lp.connect(envelope(t0, peak, 0.004, dur, out))
  for (const cents of [-7, 7]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents
    o.connect(lp); o.start(t0); o.stop(t0 + dur + 0.02)
  }
}
const MUSIC_TRACKS = {
  ambient: {
    vol: AMBIENT_VOL,
    start(m) {
      m.pad = ctx.createBiquadFilter(); m.pad.type = 'lowpass'; m.pad.frequency.value = 700; m.pad.Q.value = 0.3
      m.pad.connect(m.level)
      m.bell = echoBus(m.level, 0.45, 0.45, 2200)
      m.chord = 0; m.bellNext = 0
    },
    reset(m) { m.bellNext = 0 },
    // m.next: 次の和音を鳴らす時刻
    schedule(m, now) {
      if (m.next <= now + 0.1) {
        const at = Math.max(m.next, now + 0.05)
        const dur = AMBIENT_CHORD_GAP + AMBIENT_CHORD_FADE
        AMBIENT_CHORDS[m.chord].forEach((n, i) => {
          const g = ctx.createGain()
          const peak = i === 0 ? 0.05 : 0.035   // ベースだけ少し大きく
          g.gain.setValueAtTime(0, at)
          g.gain.linearRampToValueAtTime(peak, at + AMBIENT_CHORD_FADE)
          g.gain.setValueAtTime(peak, at + dur - AMBIENT_CHORD_FADE)
          g.gain.linearRampToValueAtTime(0, at + dur)
          g.connect(m.pad)
          for (const cents of [-6, 6]) {
            const o = ctx.createOscillator(); o.type = 'triangle'
            o.frequency.value = hz(n); o.detune.value = cents
            o.connect(g); o.start(at); o.stop(at + dur + 0.05)
          }
        })
        m.chord = (m.chord + 1) % AMBIENT_CHORDS.length
        m.next = at + AMBIENT_CHORD_GAP
      }
      if (m.bellNext <= now + 0.1) {
        const at = Math.max(m.bellNext, now + 0.05) + (m.bellNext ? 0 : AMBIENT_CHORD_FADE)   // 鳴りはじめはパッドが立ち上がってから
        const n = AMBIENT_BELLS[Math.floor(Math.random() * AMBIENT_BELLS.length)]
        tone({ at: at - now, f0: hz(n), dur: 3, peak: 0.03, attack: 0.02, out: m.bell })
        m.bellNext = at + AMBIENT_BELL_GAP[0] + Math.random() * (AMBIENT_BELL_GAP[1] - AMBIENT_BELL_GAP[0])
      }
    },
  },
  light: {
    vol: LIGHT_VOL,
    start(m) {
      // 曲全体をこもらせて、鳴りはじめのプチッとした高い成分を削る（ベースの基音・ハイハット以外はここを通す）
      m.soft = ctx.createBiquadFilter(); m.soft.type = 'lowpass'; m.soft.frequency.value = 2400; m.soft.Q.value = 0.5
      m.soft.connect(m.level)
      // ハイハットのトップを丸める（2 段に重ねて、上をなだらかに落とす）
      m.hat = ctx.createBiquadFilter(); m.hat.type = 'lowpass'; m.hat.frequency.value = 5000; m.hat.Q.value = 0.5
      const hat2 = ctx.createBiquadFilter(); hat2.type = 'lowpass'; hat2.frequency.value = 6500; hat2.Q.value = 0.5
      m.hat.connect(hat2).connect(m.level)
      m.out = echoBus(m.soft, LIGHT_STEP * 1.5, 0.12, 1800)   // 付点 8 分のディレイを薄く（木琴らしく、響きは短めに）
      m.step = 0
    },
    reset(m) { m.step = 0 },
    // m.next: 次の 8 分音符の時刻。少し先（0.2 秒）まで予約しておく
    schedule(m, now) {
      if (m.next < now) m.next = now + 0.05
      while (m.next < now + 0.2) {
        const at = m.next - now
        const beat = m.step % 8, chord = LIGHT_CHORDS[Math.floor(m.step / 8) % LIGHT_CHORDS.length]
        // 分散和音（木琴のコロン）
        if (beat === 0 || Math.random() > LIGHT_SKIP) mallet(at, hz(chord.arp[LIGHT_ARP[beat]]), 0.032, m.out)
        // ベース（1 拍目と 3 拍目。低い木琴の音を 1 オクターブ上の音も混ぜて柔らかく）
        if (beat === 0 || beat === 4) {
          tone({ at, f0: hz(chord.bass), dur: 0.9, peak: 0.05, attack: 0.015, out: m.level })
          mallet(at, hz(chord.bass + 12), 0.02, m.soft, 0.5)
        }
        // 柔らかいハイハット（2 拍目と 4 拍目の裏だけ。ごく小さく）。短いとプチッと電子音っぽいので、ふわっと立ち上げて少し長めにシャーンと残す
        //   いちばん上の高い成分は静電気のように聞こえるので、4kHz あたりの帯域だけにして、さらに m.hat でこもらせる
        if (beat === 3 || beat === 7) noise({ at, freq: 4000, q: 0.7, dur: 0.32, peak: 0.007, attack: 0.025, type: 'bandpass', out: m.hat })
        // ときどき高い木琴のメロディ（表拍だけ。ペンタトニックなので、どの和音の上でも合う）
        if (beat % 2 === 0 && Math.random() < LIGHT_MELODY_CHANCE) {
          const n = LIGHT_MELODY[Math.floor(Math.random() * LIGHT_MELODY.length)]
          mallet(at, hz(n), 0.022, m.out, 0.5)
        }
        m.step = (m.step + 1) % (8 * LIGHT_CHORDS.length)
        m.next += LIGHT_STEP
      }
    },
  },
  seaside: {
    vol: SEASIDE_VOL,
    start(m) {
      m.soft = ctx.createBiquadFilter(); m.soft.type = 'lowpass'; m.soft.frequency.value = 3200; m.soft.Q.value = 0.5
      m.soft.connect(m.level)
      // ウクレレは明るく聞かせたいので、こもらせを浅く（5.5kHz）
      m.uke = ctx.createBiquadFilter(); m.uke.type = 'lowpass'; m.uke.frequency.value = 5500; m.uke.Q.value = 0.5
      m.uke.connect(m.level)
      m.step = 0
    },
    reset(m) { m.step = 0 },
    // m.next: 次の拍の頭の時刻（裏の 8 分音符は SEASIDE_SWING だけ遅らせる）。少し先（0.2 秒）まで予約しておく
    schedule(m, now) {
      if (m.next < now) m.next = now + 0.05
      while (m.next < now + 0.2) {
        const eighth = m.step % 8, uke = SEASIDE_CHORDS[Math.floor(m.step / 8) % SEASIDE_CHORDS.length]
        const at = m.next - now
        // ウクレレ: 下ろすときは低い弦から、上げるときは高い弦から少しずつずらして鳴らす
        const s = SEASIDE_STRUM[Math.floor(m.step / 8) % SEASIDE_STRUM.length][eighth]
        if (s > 0 || (s < 0 && Math.random() > SEASIDE_UP_SKIP)) {
          const strings = s > 0 ? uke : uke.slice(1).reverse()
          strings.forEach((n, i) => pluck(at + i * 0.018, hz(n), s > 0 ? 0.02 : 0.012, m.uke))
        }
        // ボンゴ（ポコッ。軽く）
        if (SEASIDE_BONGO[eighth]) bongo(at, SEASIDE_BONGO_HZ[SEASIDE_BONGO[eighth]], SEASIDE_BONGO[eighth] === 1 ? 0.045 : 0.035, m.soft, m.level)
        // シェイカー（裏拍にごく小さく、シャッ）
        if (eighth % 2 === 1) noise({ at, freq: 6000, q: 0.8, dur: 0.12, peak: 0.005, attack: 0.02, type: 'bandpass', out: m.soft })
        m.step = (m.step + 1) % (8 * SEASIDE_CHORDS.length)
        // 表 → 裏は SEASIDE_SWING 拍、裏 → 次の表は残り
        m.next += SEASIDE_BEAT * (eighth % 2 === 0 ? SEASIDE_SWING : 1 - SEASIDE_SWING)
      }
    },
  },
}

// name: 曲の名前（MUSIC_TRACKS）/ k: 大きさ（0〜1）。毎フレーム曲ごとに渡す
export function setMusic(name, k) {
  if (!ctx || muted || document.hidden) return   // 最初のタッチ・キーで音が起きるまでは何もしない
  const track = MUSIC_TRACKS[name]
  if (!track) return
  let m = musics[name]
  if (!m) {
    if (k <= 0) return
    const level = ctx.createGain(); level.gain.value = 0
    level.connect(master)
    m = musics[name] = { level, next: 0 }
    track.start(m)
  }
  const now = ctx.currentTime
  m.level.gain.setTargetAtTime(track.vol * k, now, MUSIC_TAU)
  if (k <= 0 && m.level.gain.value < 0.001) { m.next = 0; track.reset(m); return }   // 聞こえなくなったら音を作らない（次は曲の頭から）
  track.schedule(m, now)
}

// スピーカー（音を出しているとき）と、斜線を引いたスピーカー（消しているとき）
const SPEAKER = 'M2.5 6 L5 6 L8.5 3 L8.5 13 L5 10 L2.5 10 Z'
const ICON_ON  = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${SPEAKER}"/><path d="M10.8 5.8 Q12 8 10.8 10.2"/><path d="M12.6 4.2 Q14.8 8 12.6 11.8"/></svg>`
const ICON_OFF = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${SPEAKER}"/><path d="M11 6 L15 10 M15 6 L11 10"/></svg>`

export function initSoundButton(btn) {
  const draw = () => {
    btn.innerHTML = muted ? ICON_OFF : ICON_ON
    btn.setAttribute('aria-label', t(muted ? 'soundOn' : 'soundOff'))
    btn.setAttribute('aria-pressed', muted)
  }
  onLangChange(draw)
  btn.addEventListener('click', () => {
    muted = !muted
    if (ctx) { if (muted) ctx.suspend(); else ctx.resume() }
    else if (!muted) audio()
    draw()
  })
}
