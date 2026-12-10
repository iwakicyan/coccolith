import * as THREE from 'three'

// ============================================================
//  海面のさざなみ — 海面球のマテリアル（Lambert）に、ゆっくり流れる明るい帯を描き足す
//  addOceanWaves(material): onBeforeCompile でフラグメントに数行足す。頂点は動かさない（海面の高さを測るレイとずれないように）
//    戻り値の update(t) を毎フレーム呼ぶ（t は秒）
//  模様: 1 方向の帯（ワールド座標の平面波の山）を、長い波 2 本で位相をゆらしてくねらせる。帯の中に、もう一段明るい芯を描く
//    芯は帯の真ん中に固定せず、別の長い波で帯の中を左右にずらし、太さも少しずつ変える（帯の端に寄ったり真ん中に来たりする）
//    帯は 1 方向だけ（向きのちがう帯を重ねると、足せば水玉・max ならチェック模様になる）
//  遠く（カメラから FADE_FAR 先）は細かい縞がちらつくので、だんだん消す
// ============================================================

const CREST_COLOR = 0xa6d8ec   // 帯の色（海の 2 色より明るい水色）
const MIX_LOW     = 0.11       // 低い段の混ぜ具合
const MIX_HIGH    = 0.24       // 高い段の混ぜ具合
const BAND        = -0.28      // 帯の幅（sin がこれより上の所。大きいほど細い。-0.28 で波長の 6 割ほど）
const CORE        = 0.86       // 芯の幅（同じく。帯の中の高い段）
const CORE_WIDTH_VAR = 0.10    // 芯の幅のばらつき（CORE ± これ）
const CORE_SHIFT  = 1.2        // 芯を帯の中でずらす量 (rad)。帯の半幅 1.85rad − 芯の半幅を超えないように（はみ出さない）
const SPEED       = 0.6        // 流れの速さ（WAVES の w にまとめて掛ける）
const FADE_NEAR   = 50         // (m) ここまではくっきり
const FADE_FAR    = 130        // (m) ここで消える

// 波ごとの向き・波数 k (rad/m)・角速度 w (rad/s)。帯が進む速さは w/k × SPEED（0.3 m/s ほど）
//   0: 帯  1, 2: 帯をくねらせる長い波（位相のゆらし）  3: 芯を帯の中でずらす長い波
const WAVES = [
  { d: new THREE.Vector3( 0.8,  0.2,  0.56).normalize(), k: 0.70, w:  0.35 },
  { d: new THREE.Vector3( 0.2, -0.5,  0.84).normalize(), k: 0.21, w:  0.10 },
  { d: new THREE.Vector3( 0.6,  0.6, -0.5 ).normalize(), k: 0.33, w: -0.14 },
  { d: new THREE.Vector3(-0.3,  0.9,  0.3 ).normalize(), k: 0.27, w:  0.09 },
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
  float wA = sin(dot(vWavePos, uWaveDir[1]) + uWavePhase.y);
  float wB = sin(dot(vWavePos, uWaveDir[2]) + uWavePhase.z);
  float wC = sin(dot(vWavePos, uWaveDir[3]) + uWavePhase.w);
  float ph = dot(vWavePos, uWaveDir[0]) + uWavePhase.x + 1.5 * wA + 0.9 * wB;
  float band = step(${BAND.toFixed(2)}, sin(ph));
  float core = step(${CORE.toFixed(2)} + ${CORE_WIDTH_VAR.toFixed(2)} * wA, sin(ph + ${CORE_SHIFT.toFixed(2)} * wC)) * band;
  float fade = 1.0 - smoothstep(${FADE_NEAR.toFixed(1)}, ${FADE_FAR.toFixed(1)}, distance(vWavePos, cameraPosition));
  float a = band * ${MIX_LOW.toFixed(2)} + core * ${(MIX_HIGH - MIX_LOW).toFixed(2)};
  diffuseColor.rgb = mix(diffuseColor.rgb, uCrest, a * fade);
}`)
  }
  material.customProgramCacheKey = () => 'oceanWaves'
  material.needsUpdate = true

  function update(t) {
    const p = uniforms.uWavePhase.value
    p.set(
      (t * SPEED * WAVES[0].w) % TAU,
      (t * SPEED * WAVES[1].w) % TAU,
      (t * SPEED * WAVES[2].w) % TAU,
      (t * SPEED * WAVES[3].w) % TAU,
    )
  }

  return { update }
}
