import * as THREE from 'three'

// ============================================================
//  海面のさざなみ — 海面球のマテリアル（Lambert）に、ゆっくり流れる明るい帯を描き足す
//  addOceanWaves(material): onBeforeCompile でフラグメントに数行足す。頂点は動かさない（海面の高さを測るレイとずれないように）
//    戻り値の update(t) を毎フレーム呼ぶ（t は秒）
//  模様: 1 方向の帯（ワールド座標の平面波の山）を、長い波 2 本で位相をゆらしてくねらせる。芯は 2 段階目（step）で明るくする
//    帯は 1 方向だけ（向きのちがう帯を重ねると、足せば水玉・max ならチェック模様になる）
//    単調にならないよう、もう 1 本のごく長い波で帯をところどころ途切れさせる
//  遠く（カメラから FADE_FAR 先）は細かい縞がちらつくので、だんだん消す
// ============================================================

const CREST_COLOR = 0xa6d8ec   // 帯の色（海の 2 色より明るい水色）
const MIX_LOW     = 0.16       // 低い段の混ぜ具合
const MIX_HIGH    = 0.34       // 高い段の混ぜ具合
const BAND1       = 0.60       // 目立つ帯の幅（sin がこれより上の所。大きいほど細い）
const BAND1_CORE  = 0.90       // 目立つ帯の芯（高い段）
const GAP_CUT     = -0.35      // 途切れさせる量（大きいほど途切れる所が長い。-1 で途切れない）
const FADE_NEAR   = 50         // (m) ここまではくっきり
const FADE_FAR    = 130        // (m) ここで消える

// 波ごとの向き・波数 k (rad/m)・角速度 w (rad/s)。帯が進む速さは w/k（0.4〜0.5 m/s）
//   0: 帯  1: 帯を途切れさせるごく長い波  2, 3: 帯をくねらせる長い波（位相のゆらし）
const WAVES = [
  { d: new THREE.Vector3( 0.8,  0.2,  0.56).normalize(), k: 0.70, w:  0.35 },
  { d: new THREE.Vector3(-0.3,  0.9,  0.3 ).normalize(), k: 0.16, w: -0.05 },
  { d: new THREE.Vector3( 0.2, -0.5,  0.84).normalize(), k: 0.21, w:  0.10 },
  { d: new THREE.Vector3( 0.6,  0.6, -0.5 ).normalize(), k: 0.33, w: -0.14 },
]
const TAU = Math.PI * 2

export function addOceanWaves(material) {
  // 位相は JS 側で 2π で巻いて渡す（時間がふくらんでもシェーダーの精度が落ちないように）
  const uniforms = {
    uWaveDir:   { value: WAVES.map(w => w.d.clone().multiplyScalar(w.k)) },
    uWavePhase: { value: new THREE.Vector4() },
    uCrest:     { value: new THREE.Color(CREST_COLOR) },
  }

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWavePos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWavePos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWavePos;
uniform vec3 uWaveDir[4];
uniform vec4 uWavePhase;
uniform vec3 uCrest;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float wA = sin(dot(vWavePos, uWaveDir[2]) + uWavePhase.z);
  float wB = sin(dot(vWavePos, uWaveDir[3]) + uWavePhase.w);
  float b1 = sin(dot(vWavePos, uWaveDir[0]) + uWavePhase.x + 1.5 * wA + 0.9 * wB);
  float gap = step(${GAP_CUT.toFixed(2)}, sin(dot(vWavePos, uWaveDir[1]) + uWavePhase.y + 2.0 * wA));
  float fade = 1.0 - smoothstep(${FADE_NEAR.toFixed(1)}, ${FADE_FAR.toFixed(1)}, distance(vWavePos, cameraPosition));
  float a1 = step(${BAND1.toFixed(2)}, b1) * ${MIX_LOW.toFixed(2)} + step(${BAND1_CORE.toFixed(2)}, b1) * ${(MIX_HIGH - MIX_LOW).toFixed(2)};
  diffuseColor.rgb = mix(diffuseColor.rgb, uCrest, a1 * gap * fade);
}`)
  }
  material.customProgramCacheKey = () => 'oceanWaves'
  material.needsUpdate = true

  function update(t) {
    const p = uniforms.uWavePhase.value
    p.set(
      (t * WAVES[0].w) % TAU,
      (t * WAVES[1].w) % TAU,
      (t * WAVES[2].w) % TAU,
      (t * WAVES[3].w) % TAU,
    )
  }

  return { update }
}
