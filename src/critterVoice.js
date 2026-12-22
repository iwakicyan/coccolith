import { rand } from './util.js'

// ============================================================
//  生き物（カニ・カブトムシなど）の鳴き声を鳴らすタイミングを決める
//    1 匹ずつ PERIOD (s) くらいに 1 回、勝手に鳴く（鳴いた所が sabちゃんから HEAR (m) より遠ければ聞こえない。近いほど大きい）
//    sabちゃんが NEAR (m) の内側に入ったとき 1 回鳴く（NEAR + 1m より離れたら、また入ったときに鳴く）
//  call(k, pitch, animal): sfx.js の鳴き声（k は大きさ 0〜1、pitch は 1 匹ずつ少しずらした声の高さ、animal は鳴く 1 匹）
//  near・hear で NEAR・HEAR を変えられる（空を飛ぶものは hear を広く）。falloff は離れたときの音の下がり方（大きさ＝(1 − 距離/hear) の falloff 乗。2 は近くでぐっと下がる・1 はまっすぐゆるやかに下がる）。distOf(animal, sabDir) を渡すと、sabちゃんまでの距離をそれで測る（地面にいないもの用）。nearDistOf を渡すと、近づいたかどうかだけそれで測る（空を飛ぶものを真下から近づいても鳴かせる用）
// ============================================================

const PERIOD = [240, 360]   // 勝手に鳴く間隔 (s)。平均 5 分
const NEAR   = 5            // sabちゃんがこの内側に入ったら鳴く (m)
const HEAR   = 25           // 勝手に鳴く声が聞こえる距離 (m)
const PITCH  = [0.88, 1.15] // 1 匹ずつの声の高さの倍率
const FALLOFF = 2           // 離れたときの音の下がり方（上の説明）

// 地面にいるものの、sabちゃんまでの距離（地面に沿って）
const groundDist = (a, sabDir) => a.dir.angleTo(sabDir) * a.ground

// animals: 1 匹ずつの配列（毎フレーム動いていてよい）。distOf を渡さないときは { dir（星の中心からの向き。長さ 1）, ground（中心からの高さ m） }
export function createCritterVoices(animals, call, { near = NEAR, hear = HEAR, falloff = FALLOFF, distOf = groundDist, nearDistOf = distOf } = {}) {
  // 開いた直後にみんな一斉に鳴かないよう、最初の 1 回はばらばらにする
  const st = animals.map(() => ({ timer: Math.random() * PERIOD[1], near: false, pitch: rand(PITCH) }))

  // sabDir: sabちゃんの足元の向き（長さ 1）/ hearing: false なら鳴かない（俯瞰中など）。近づいたかどうかは覚え直す
  function update(dt, sabDir, hearing = true) {
    for (let i = 0; i < animals.length; i++) {
      const a = animals[i], s = st[i]
      const d = distOf(a, sabDir)
      const dn = nearDistOf === distOf ? d : nearDistOf(a, sabDir)
      const wasNear = s.near
      s.near = s.near ? dn < near + 1 : dn < near
      s.timer -= dt
      if (s.near && !wasNear) {
        if (hearing) call(1, s.pitch, a)
        s.timer = rand(PERIOD)   // 鳴いたばかりなので、勝手に鳴くのは次の回にまわす
      } else if (s.timer <= 0) {
        s.timer = rand(PERIOD)   // 聞こえないときも次の回へ進める（戻ったときに一斉に鳴かないように）
        if (hearing && d < hear) call((1 - d / hear) ** falloff, s.pitch, a)
      }
    }
  }
  return { update }
}
