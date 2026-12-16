import * as THREE from 'three'
import { rand } from './util.js'
import { createKabutomushiSwarm, createKabutomushiPoser, KABUTOMUSHI_COLORS } from '../my-3d-parts/parts/kabutomushi.js'
import { createBlobShadows } from './blobShadow.js'

// ============================================================
//  折り紙のカブトムシ（my-3d-parts/parts/kabutomushi.js）を星の陸に count 匹放して、6 本脚で歩き回らせる
//  色は 3 種類（青・オレンジ・緑）を順に同じ数ずつ
//  歩き方はカニ（kani.js）と同じ：歩く・休むを交互にくり返し、歩くあいだは少しずつ曲がる。PROBE_STEP 先の地面を測り、海なら向きを変える
//  areas に渡した場所（森など）には、それとは別に area.count 匹ずつ放す。その場所の真ん中から r (m) の円の中から出ない（出そうになったら真ん中のほうへ向きを変える）
//  全員をまとめて描く（createKabutomushiSwarm。何匹でも描画 4 回）。影は足元の地面に板を置く（blobShadow.js。全員で描画 1 回）
// ============================================================

const TURN_MAX    = 0.6         // 曲がる速さの上限 (rad/s)
const TURN_CHANGE = 1.5         // 曲がる速さが変わる時間のめやす (s)
const WALK_TIME   = [5, 12]     // 歩く時間 (s)
const REST_TIME   = [2, 6]      // 休む時間 (s)
const PROBE_STEP  = 0.4         // 先の地面を測る間隔 (m)
const FACE        = 1.5         // 円の外へ出そうなとき、真ん中のほうへ向きを変える速さ (rad/s)

// 影の板の形：前（+z）が鍬形側。高さ 1 のときの点（x, z）
const SHADOW_PTS = [[0, 0.75], [0.4, 0.55], [0.65, 0.15], [0.55, -0.4], [0, -0.7], [-0.55, -0.4], [-0.65, 0.15], [-0.4, 0.55]]

const _right = new THREE.Vector3(), _axis = new THREE.Vector3(), _next = new THREE.Vector3(), _t = new THREE.Vector3()

// fwd を、dir の接平面に映した target のほうへ最大 rate*dt (rad) 回す（kani.js と同じ）
function turnToward(dir, fwd, target, rate, dt) {
  _t.copy(target).addScaledVector(dir, -target.dot(dir))
  if (_t.lengthSq() < 1e-10) return
  _t.normalize()
  const ang = Math.atan2(_right.crossVectors(fwd, _t).dot(dir), fwd.dot(_t))
  fwd.applyAxisAngle(dir, Math.sign(ang) * Math.min(Math.abs(ang), rate * dt))
}
// center（長さ 1）から角度 maxAng 以内のランダムな向き（球の上で一様）
function randomDirNear(out, center, maxAng) {
  const cosA = 1 - Math.random() * (1 - Math.cos(maxAng)), sinA = Math.sqrt(1 - cosA * cosA)
  _t.randomDirection().addScaledVector(center, -_t.dot(center)).normalize()
  return out.copy(center).multiplyScalar(cosA).addScaledVector(_t, sinA).normalize()
}

// count: 星じゅうに放す数 / height: 高さ (m) / radius: 星の半径 (m)
// getGround(dir): その向きの地面の高さ（星の中心から m）/ waterLevel: これより低い地面は海
// areas: [{ dir: 真ん中の向き（星の中心から。長さ 1）, r: 半径 (m), count: 数 }] それとは別に、その円の中に放す
export function createKabutomushiWalkers({ scene, count = 15, height = 0.6, radius, getGround, waterLevel, areas = [] }) {
  const isWater = g => g < waterLevel
  const homes = [...Array(count).fill(null), ...areas.flatMap(a => Array(a.count).fill(a))]   // 1 匹ずつの円（星じゅうなら null）
  count = homes.length
  const shadows = createBlobShadows({ scene, count, name: 'カブトムシの影', pts: SHADOW_PTS.map(([x, z]) => [x * height, z * height]) })
  const colors = Array.from({ length: count }, (_, i) => i % KABUTOMUSHI_COLORS.length)
  const swarm = createKabutomushiSwarm(colors, { height })
  swarm.group.children.forEach(m => { m.castShadow = false })   // 影は足元の板で出す
  scene.add(swarm.group)

  const bugs = []
  for (let i = 0; i < count; i++) {
    // 陸のランダムな所（円があればその中）
    const home = homes[i], dir = new THREE.Vector3()
    let ground
    for (let n = 0; n < 200; n++) {
      if (home) randomDirNear(dir, home.dir, home.r / radius)
      else dir.randomDirection()
      ground = getGround(dir)
      if (!isWater(ground)) break
    }
    const fwd = new THREE.Vector3().randomDirection()
    fwd.addScaledVector(dir, -fwd.dot(dir)).normalize()
    bugs.push({ dir, fwd, ground, ground0: ground, ground1: null, travel: 0, turn: 0, turnTarget: 0,
      home, walking: Math.random() < 0.5, timer: rand(REST_TIME), poser: createKabutomushiPoser(), matrix: new THREE.Matrix4() })
  }

  function update(dt) {
    for (let i = 0; i < bugs.length; i++) {
      const b = bugs[i]
      b.timer -= dt
      if (b.timer <= 0) { b.walking = !b.walking; b.timer = rand(b.walking ? WALK_TIME : REST_TIME) }
      if (b.walking) {
        if (Math.random() < dt / TURN_CHANGE) b.turnTarget = (Math.random() * 2 - 1) * TURN_MAX
        b.turn += (b.turnTarget - b.turn) * Math.min(1, dt * 2)
        b.fwd.applyAxisAngle(b.dir, b.turn * dt)
        if (b.home && b.dir.angleTo(b.home.dir) * radius > b.home.r) turnToward(b.dir, b.fwd, _next.copy(b.home.dir).sub(b.dir), FACE, dt)   // 円の外へ出そうなら真ん中へ
      }
      // 姿勢を進める（返り値の速さで前へ進む）
      const v = swarm.speedOf(b.poser.update(dt, { walk: b.walking }))
      if (v > 0) {
        // PROBE_STEP 先の地面を測る。海なら進まずに後ろ寄りへ向きを変える
        _axis.crossVectors(b.dir, b.fwd).normalize()
        if (b.ground1 === null) {
          const ahead = getGround(_next.copy(b.dir).applyAxisAngle(_axis, PROBE_STEP / radius))
          if (isWater(ahead)) b.fwd.applyAxisAngle(b.dir, Math.PI * (0.6 + Math.random() * 0.8))
          else b.ground1 = ahead
        }
        // 前へ進み、高さは測った 2 地点のあいだをならす
        if (b.ground1 !== null) {
          b.dir.applyAxisAngle(_axis, v * dt / radius).normalize()
          b.travel += v * dt
          if (b.travel >= PROBE_STEP) { b.ground = b.ground0 = b.ground1; b.ground1 = null; b.travel = 0 }
          else b.ground = b.ground0 + (b.ground1 - b.ground0) * (b.travel / PROBE_STEP)
        }
      }
      b.fwd.addScaledVector(b.dir, -b.fwd.dot(b.dir)).normalize()
      // 置く: local Y = 上、local Z = 前、原点 = 足元
      b.matrix.makeBasis(_right.crossVectors(b.dir, b.fwd), b.dir, b.fwd).setPosition(_next.copy(b.dir).multiplyScalar(b.ground))
      swarm.set(i, b.matrix, b.poser)
      shadows.set(i, b.dir, b.fwd, b.ground)
    }
    swarm.commit()
    shadows.commit()
  }
  return { update, bugs }
}
