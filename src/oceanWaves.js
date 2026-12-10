import * as THREE from 'three'

// ============================================================
//  海面のさざなみ — 海面球のマテリアル（Lambert）に、ゆっくり流れる明るい帯を描き足す
//  addOceanWaves(material): onBeforeCompile でフラグメントに数行足す。頂点は動かさない（海面の高さを測るレイとずれないように）
//    戻り値の update(t) を毎フレーム呼ぶ（t は秒）
//  模様: ワールド座標の平面波を 3 本重ね、もう 1 本で位相をゆらして波打たせる。山のところだけ 2 段階（step）で明るくする
//  遠く（カメラから FADE_FAR 先）は細かい縞がちらつくので、だんだん消す
// ============================================================

const CREST_COLOR = 0xa6d8ec   // 帯の色（海の 2 色より明るい水色）
const MIX_LOW     = 0.16       // 低い段の混ぜ具合
const MIX_HIGH    = 0.34       // 高い段の混ぜ具合
const FADE_NEAR   = 50         // (m) ここまではくっきり
const FADE_FAR    = 130        // (m) ここで消える

// 波ごとの向き・波数 k (rad/m)・角速度 w (rad/s)。進む速さは w/k（0.3〜0.6 m/s）
const WAVES = [
  { d: new THREE.Vector3( 0.8,  0.2,  0.56).normalize(), k: 0.85, w:  0.42 },
  { d: new THREE.Vector3(-0.3,  0.9,  0.3 ).normalize(), k: 0.62, w:  0.30 },
  { d: new THREE.Vector3( 0.2, -0.5,  0.84).normalize(), k: 1.15, w: -0.40 },
  { d: new THREE.Vector3( 0.6,  0.6, -0.5 ).normalize(), k: 0.23, w:  0.12 },   // 位相のゆらし（長い波）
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
  float warp = 1.6 * sin(dot(vWavePos, uWaveDir[3]) + uWavePhase.w);
  float h = sin(dot(vWavePos, uWaveDir[0]) + uWavePhase.x + warp)
          + sin(dot(vWavePos, uWaveDir[1]) + uWavePhase.y - 0.7 * warp)
          + 0.6 * sin(dot(vWavePos, uWaveDir[2]) + uWavePhase.z);
  h /= 2.6;
  float fade = 1.0 - smoothstep(${FADE_NEAR.toFixed(1)}, ${FADE_FAR.toFixed(1)}, distance(vWavePos, cameraPosition));
  float a = (step(0.42, h) * ${MIX_LOW.toFixed(2)} + step(0.66, h) * ${(MIX_HIGH - MIX_LOW).toFixed(2)}) * fade;
  diffuseColor.rgb = mix(diffuseColor.rgb, uCrest, a);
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
