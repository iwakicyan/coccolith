import * as THREE from 'three'
import { rand } from './util.js'
import { createKabutomushiSwarm, createKabutomushiPoser, KABUTOMUSHI_COLORS } from '../my-3d-parts/parts/kabutomushi.js'
import { createBlobShadows } from './blobShadow.js'
import { findLand, createWalker, wander, stepForward, placeWalker } from './walker.js'

// ============================================================
//  折り紙のカブトムシ（my-3d-parts/parts/kabutomushi.js）を星の陸に count 匹放して、6 本脚で歩き回らせる
//  色は 3 種類（青・オレンジ・緑）を順に同じ数ずつ
//  歩き方は walker.js（bluedog・baibai・カニと共通）：歩く・休むを交互にくり返し、歩くあいだは少しずつ曲がる。PROBE_STEP 先の地面を測り、海なら向きを変える
//  areas に渡した場所（森など）には、それとは別に area.count 匹ずつ放す。その場所の真ん中から r (m) の円の中から歩き出し、あとは円の外へも自由に歩く
//  全員をまとめて描く（createKabutomushiSwarm。何匹でも描画 4 回）。影は足元の地面に板を置く（blobShadow.js。全員で描画 1 回）
// ============================================================

const TURN_MAX    = 0.6         // 曲がる速さの上限 (rad/s)
const TURN_CHANGE = 1.5         // 曲がる速さが変わる時間のめやす (s)
const WALK_TIME   = [5, 12]     // 歩く時間 (s)
const REST_TIME   = [2, 6]      // 休む時間 (s)
const PROBE_STEP  = 0.4         // 先の地面を測る間隔 (m)

// 影の板の形：前（+z）が鍬形側。高さ 1 のときの点（x, z）
const SHADOW_PTS = [[0, 0.75], [0.4, 0.55], [0.65, 0.15], [0.55, -0.4], [0, -0.7], [-0.55, -0.4], [-0.65, 0.15], [-0.4, 0.55]]

const _t = new THREE.Vector3()

// center（長さ 1）から角度 maxAng 以内のランダムな向き（球の上で一様）
function randomDirNear(out, center, maxAng) {
  const cosA = 1 - Math.random() * (1 - Math.cos(maxAng)), sinA = Math.sqrt(1 - cosA * cosA)
  _t.randomDirection().addScaledVector(center, -_t.dot(center)).normalize()
  return out.copy(center).multiplyScalar(cosA).addScaledVector(_t, sinA).normalize()
}

// count: 星じゅうに放す数 / height: 高さ (m) / radius: 星の半径 (m)
// getGround(dir): その向きの地面の高さ（星の中心から m）/ waterLevel: これより低い地面は海
// areas: [{ dir: 真ん中の向き（星の中心から。長さ 1）, r: 半径 (m), count: 数 }] それとは別に、その円の中に放す（出てもよい）
export function createKabutomushiWalkers({ scene, count = 15, height = 0.6, radius, getGround, waterLevel, areas = [] }) {
  const land = { probe: PROBE_STEP, radius, getGround, isWater: g => g < waterLevel }
  const homes = [...Array(count).fill(null), ...areas.flatMap(a => Array(a.count).fill(a))]   // 1 匹ずつの放す円（星じゅうなら null）
  count = homes.length
  const shadows = createBlobShadows({ scene, count, name: 'カブトムシの影', pts: SHADOW_PTS.map(([x, z]) => [x * height, z * height]) })
  const colors = Array.from({ length: count }, (_, i) => i % KABUTOMUSHI_COLORS.length)
  const swarm = createKabutomushiSwarm(colors, { height })
  swarm.group.children.forEach(m => { m.castShadow = false })   // 影は足元の板で出す
  scene.add(swarm.group)

  const bugs = []
  for (let i = 0; i < count; i++) {
    // 陸のランダムな所（円があればその中）
    const home = homes[i]
    const at = findLand(home ? { ...land, pick: dir => randomDirNear(dir, home.dir, home.r / radius) } : land)
    bugs.push(createWalker(at, { color: colors[i], walking: Math.random() < 0.5, timer: rand(REST_TIME), poser: createKabutomushiPoser() }))
  }

  function update(dt) {
    for (let i = 0; i < bugs.length; i++) {
      const b = bugs[i]
      b.timer -= dt
      if (b.timer <= 0) { b.walking = !b.walking; b.timer = rand(b.walking ? WALK_TIME : REST_TIME) }
      if (b.walking) wander(b, dt, TURN_MAX, TURN_CHANGE)
      // 姿勢を進める（返り値の速さで前へ進む）
      const v = swarm.speedOf(b.poser.update(dt, { walk: b.walking }))
      if (v > 0) stepForward(b, v * dt, land)
      placeWalker(b)
      swarm.set(i, b.matrix, b.poser)
      shadows.set(i, b.dir, b.fwd, b.ground)
    }
    swarm.commit()
    shadows.commit()
  }
  return { update, bugs, group: swarm.group }
}
