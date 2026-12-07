import * as THREE from 'three'
import type { Assets } from '../engine/assets'
import { MODEL_URLS } from './models'
import { WORLD_BOUND } from './wallWalk'

const PALETTE = {
  robe: '#e0b13c',
  robeDark: '#b8862f',
  trim: '#8f2620',
  skin: '#e6c39a',
  cap: '#1b1310',
  boots: '#2b2119',
  steel: '#dde5ee',
  steelEdge: '#f4f8fc',
  gold: '#e6be4c',
  scabbard: '#3b1512',
  grip: '#7d1d18',
  tassel: '#b82520',
}

export type EmperorSwordState = 'sheathed' | 'drawing' | 'drawn' | 'sheathing'

const SWORD_TRANSITION_SECONDS = 0.36
const FP_EYE_HEIGHT = 1.98
const FP_EYE_FORWARD = 0.3
const EMPEROR_SLASH_DURATION = 0.32
const EMPEROR_SLASH_COOLDOWN = 0.36
const X_AXIS = new THREE.Vector3(1, 0, 0)

/**
 * The playable emperor: a walkable avatar with a generated, rigged GLB model and a simple
 * procedural stand-in until that model arrives.
 */
export class Emperor {
  readonly group = new THREE.Group()
  private readonly modelWrap = new THREE.Group()
  private readonly fallback = new THREE.Group()
  private readonly swordScabbard = new THREE.Group()
  private readonly swordRig = new THREE.Group()
  private slashArcMesh!: THREE.Mesh
  private slashArcMat!: THREE.MeshBasicMaterial
  private mixer: THREE.AnimationMixer | null = null
  private walk: THREE.AnimationAction | null = null
  private idle: THREE.AnimationAction | null = null
  private active: THREE.AnimationAction | null = null
  private headBone: THREE.Object3D | null = null
  private neckBone: THREE.Object3D | null = null
  private firstPersonBody = false
  private viewPitch = -0.04
  private swordState: EmperorSwordState = 'sheathed'
  private swordProgress = 0
  private swordTime = 0
  private slashTimer = 0
  private slashCooldown = 0
  private slashSide: 1 | -1 = 1
  private moving = false
  private bob = 0
  private readonly velocity = new THREE.Vector3()
  private readonly targetYaw = { value: 0 }
  private readonly tmpPosA = new THREE.Vector3()
  private readonly tmpPosB = new THREE.Vector3()
  private readonly tmpPosC = new THREE.Vector3()
  private readonly tmpQuatA = new THREE.Quaternion()
  private readonly tmpQuatB = new THREE.Quaternion()
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ')
  readonly speed = 7.2

  constructor(private readonly assets: Assets) {
    this.group.add(this.modelWrap)
    this.modelWrap.add(this.fallback)
    this.buildFallback()
    this.buildImperialSword()
    this.group.add(this.swordScabbard)
    this.group.add(this.swordRig)
    this.group.add(this.slashArcMesh)
    this.updateSwordPose(0)
    this.group.visible = false
  }

  get position(): THREE.Vector3 {
    return this.group.position
  }

  spawn(x: number, z: number, yaw = Math.PI): void {
    this.group.position.set(x, 0, z)
    this.group.rotation.y = yaw
    this.targetYaw.value = yaw
    this.group.visible = true
    this.velocity.set(0, 0, 0)
    this.setSwordDrawn(false, true)
  }

  hide(): void {
    this.group.visible = false
  }

  /** Hide the avatar's own body while the camera sits in his eyes. */
  setBodyVisible(visible: boolean): void {
    this.modelWrap.visible = visible
    this.swordScabbard.visible = visible
    this.swordRig.visible = visible
    if (!visible) this.slashArcMesh.visible = false
  }

  /**
   * First-person full-body mode: keep the emperor's torso, dragon robe, arms and legs visible
   * so looking down shows his own body, while hiding only the head/crown so the camera never
   * clips inside the skull.
   */
  setFirstPerson(on: boolean): void {
    this.firstPersonBody = on
    this.modelWrap.visible = true
    this.swordScabbard.visible = true
    this.swordRig.visible = true
    this.applyHeadVisibility()
    this.updateSwordPose(0)
  }

  /** Updates first-person vertical pitch so the drawn imperial sword follows the player's gaze naturally. */
  setViewPitch(pitch: number): void {
    this.viewPitch = Number.isFinite(pitch) ? pitch : 0
  }

  /** Toggles drawing or sheathing the Emperor's gilded dragon sword (bound to key `1`). Returns true when drawing. */
  toggleSword(): boolean {
    const draw = this.swordState === 'sheathed' || this.swordState === 'sheathing'
    this.setSwordDrawn(draw, false)
    return draw
  }

  /** Explicitly draws or sheaths the imperial sword, optionally snapping immediately. */
  setSwordDrawn(drawn: boolean, immediate = false): void {
    if (immediate) {
      this.swordProgress = drawn ? 1 : 0
      this.swordState = drawn ? 'drawn' : 'sheathed'
    } else {
      this.swordState = drawn ? 'drawing' : 'sheathing'
    }
    if (!drawn) {
      this.slashTimer = 0
      this.slashArcMesh.visible = false
    }
    this.updateSwordPose(0)
  }

  /** Triggers a sweeping imperial Jian slash when the sword is drawn. Returns true if the swing started. */
  swingSword(): boolean {
    if (!this.isSwordDrawn()) return false
    if (this.swordState === 'drawing' && this.swordProgress < 0.45) return false
    if (this.slashCooldown > 0) return false
    this.swordProgress = 1
    this.swordState = 'drawn'
    this.slashTimer = EMPEROR_SLASH_DURATION
    this.slashCooldown = EMPEROR_SLASH_COOLDOWN
    this.slashSide = this.slashSide === 1 ? -1 : 1
    this.updateSwordPose(0)
    return true
  }

  isSwinging(): boolean {
    return this.slashTimer > 0
  }

  isSwordDrawn(): boolean {
    return this.swordState === 'drawn' || this.swordState === 'drawing'
  }

  getSwordState(): EmperorSwordState {
    return this.swordState
  }

  getSwordProgress(): number {
    return this.swordProgress
  }

  getSwordObjects(): { sword: THREE.Group; scabbard: THREE.Group } {
    return { sword: this.swordRig, scabbard: this.swordScabbard }
  }

  /** Directly align the emperor's torso facing with an explicit world yaw (e.g. first-person view). */
  setFacing(yaw: number): void {
    this.group.rotation.y = yaw
    this.targetYaw.value = yaw
  }

  private applyHeadVisibility(): void {
    const s = this.firstPersonBody ? 0.0001 : 1
    if (this.headBone) this.headBone.scale.setScalar(s)
    if (this.neckBone) this.neckBone.scale.setScalar(s)
    for (const child of this.fallback.children) {
      if (child.userData.headPart) child.visible = !this.firstPersonBody
    }
  }

  show(): void {
    this.group.visible = true
  }

  async load(): Promise<void> {
    const url = MODEL_URLS.emperor
    if (!url) return
    try {
      const gltf = await this.assets.gltf(url)
      const scene = gltf.scene
      const box = new THREE.Box3().setFromObject(scene)
      const size = new THREE.Vector3()
      box.getSize(size)
      const scale = 2.4 / Math.max(0.001, size.y)
      scene.scale.setScalar(scale)
      // The rigged GLB faces +X in bind & animation space; rotate -90 deg around Y so local +Z is true forward!
      scene.rotation.y = -Math.PI / 2
      scene.updateMatrixWorld(true)
      box.setFromObject(scene)
      const center = new THREE.Vector3()
      box.getCenter(center)
      // Center the avatar horizontally right on (0, 0) so first-person camera sits dead-center in the character!
      scene.position.set(-center.x, -box.min.y, -center.z)
      this.headBone = null
      this.neckBone = null
      scene.traverse(obj => {
        if (obj.name === 'Head') this.headBone = obj
        if (obj.name === 'NeckTwist02') this.neckBone = obj
        const mesh = obj as THREE.Mesh
        if (mesh.isMesh) {
          mesh.castShadow = true
          mesh.receiveShadow = true
          // Keep skinned mesh visible even when looking straight down near the feet.
          mesh.frustumCulled = false
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          for (const m of mats) {
            if (m) m.side = THREE.FrontSide
          }
        }
      })
      this.modelWrap.clear()
      this.modelWrap.add(scene)
      if (gltf.animations.length) {
        this.mixer = new THREE.AnimationMixer(scene)
        const pick = (pattern: RegExp) => gltf.animations.find(c => pattern.test(c.name)) ?? null
        const walkClip = pick(/walk/i)
        const idleClip = pick(/idle|stand/i) ?? gltf.animations[0]
        if (walkClip) this.walk = this.mixer.clipAction(walkClip)
        if (idleClip) this.idle = this.mixer.clipAction(idleClip)
        this.active = this.idle
        this.active?.play()
        // Evaluate one initial idle pose frame and re-center XZ on the actual Hip/Head spine column!
        this.mixer.update(0.01)
        scene.updateMatrixWorld(true)
        const spineRef = this.headBone ?? scene.getObjectByName('Hip')
        if (spineRef) {
          const p = new THREE.Vector3()
          spineRef.getWorldPosition(p)
          this.group.worldToLocal(p)
          scene.position.x -= p.x
          scene.position.z -= p.z
        }
      }
      this.applyHeadVisibility()
    } catch (error) {
      console.warn('emperor model failed, keeping stand-in', error)
    }
  }

  /** Walk (or run) with a world-space direction; the avatar turns to face it (or follows lockedYaw in first person). */
  move(direction: THREE.Vector3, dt: number, run = false, lockedYaw: number | null = null): void {
    const len = direction.length()
    this.moving = len > 0.01
    if (this.moving) {
      direction.normalize()
      const speed = run ? this.speed * 1.7 : this.speed
      this.velocity.lerp(direction.multiplyScalar(speed), 1 - Math.exp(-dt * 12))
      if (lockedYaw === null) this.targetYaw.value = Math.atan2(this.velocity.x, this.velocity.z)
    } else {
      this.velocity.multiplyScalar(Math.exp(-dt * 14))
    }
    if (lockedYaw !== null) this.targetYaw.value = lockedYaw
    this.group.position.addScaledVector(this.velocity, dt)
    // Share the single canonical WORLD_BOUND (480m x 480m) with wallWalk.ts so the Emperor can freely
    // walk through the South Gate, into every Outer Town shop & commoner house, and across the surrounding plains!
    this.group.position.x = THREE.MathUtils.clamp(this.group.position.x, -WORLD_BOUND, WORLD_BOUND)
    this.group.position.z = THREE.MathUtils.clamp(this.group.position.z, -WORLD_BOUND, WORLD_BOUND)
    if (lockedYaw !== null) {
      // Instant 1:1 yaw lock in first-person so the torso stays strictly centered beneath the eyes with zero drift.
      this.group.rotation.y = lockedYaw
    } else {
      const current = this.group.rotation.y
      let delta = this.targetYaw.value - current
      delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      this.group.rotation.y = current + delta * Math.min(1, dt * 14)
    }
    this.animate(dt)
  }

  private animate(dt: number): void {
    if (this.mixer) {
      if (this.moving && this.walk && this.active !== this.walk) {
        this.active?.fadeOut(0.2)
        this.walk.reset().fadeIn(0.2).play()
        this.active = this.walk
      } else if (!this.moving && this.idle && this.active !== this.idle) {
        this.active?.fadeOut(0.2)
        this.idle.reset().fadeIn(0.2).play()
        this.active = this.idle
      }
      this.mixer.update(dt)
      // Re-apply head hide after animation tracks update bone scales each frame.
      this.applyHeadVisibility()
      this.updateSwordPose(dt)
      return
    }
    // Stand-in: bob and swing arms while walking.
    if (this.moving) this.bob += dt * 10
    const swing = this.moving ? Math.sin(this.bob) * 0.5 : 0
    this.fallback.position.y = this.moving ? Math.abs(Math.sin(this.bob)) * 0.06 : 0
    const arms = this.fallback.children.filter(c => c.userData.arm) as THREE.Object3D[]
    this.updateSwordPose(dt)
    for (const arm of arms) {
      const side = arm.userData.side as number
      if (side < 0 && this.swordProgress > 0.02) {
        // Right arm (-X in +Z forward space) lifts to draw and hold the imperial sword.
        arm.rotation.x = THREE.MathUtils.lerp(swing * side, -0.82 + swing * 0.14, this.swordProgress)
      } else {
        arm.rotation.x = swing * side
      }
    }
  }

  /** Builds the lacquered dragon scabbard at the Emperor's left waist and the forged gilded Jian blade. */
  private buildImperialSword(): void {
    const steelMat = new THREE.MeshStandardMaterial({
      color: PALETTE.steel,
      metalness: 0.84,
      roughness: 0.22,
      flatShading: true,
    })
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: PALETTE.steelEdge,
      metalness: 0.9,
      roughness: 0.16,
    })
    const goldMat = new THREE.MeshStandardMaterial({
      color: PALETTE.gold,
      metalness: 0.78,
      roughness: 0.28,
    })
    const scabbardMat = new THREE.MeshStandardMaterial({
      color: PALETTE.scabbard,
      roughness: 0.42,
      metalness: 0.18,
    })
    const gripMat = new THREE.MeshStandardMaterial({
      color: PALETTE.grip,
      roughness: 0.72,
    })
    const tasselMat = new THREE.MeshStandardMaterial({
      color: PALETTE.tassel,
      roughness: 0.78,
    })

    // 1. Left-hip lacquered scabbard (origin at mouth, hollow body extends along +Y 0..0.95).
    this.swordScabbard.name = 'imperialSwordScabbard'
    const sheathBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.92, 0.036), scabbardMat)
    sheathBody.position.set(0, 0.47, 0)
    const mouthCollar = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.06, 0.048), goldMat)
    mouthCollar.position.set(0, 0.03, 0)
    const midBand = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.055, 0.044), goldMat)
    midBand.position.set(0, 0.34, 0)
    const chapeTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), goldMat)
    chapeTip.position.set(0, 0.96, 0)
    chapeTip.rotation.y = Math.PI / 4
    this.swordScabbard.add(sheathBody, mouthCollar, midBand, chapeTip)
    // Hang naturally at Emperor's left waist (+X in +Z forward space), mouth angled forward-up.
    this.swordScabbard.position.set(0.36, 1.08, 0.12)
    this.swordScabbard.rotation.set(-2.32, 0.12, -0.14, 'YXZ')

    // 2. Forged Imperial Dragon Jian (origin at crossguard, blade +Y 0..0.94, grip -Y -0.22..0).
    this.swordRig.name = 'imperialSword'
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.82, 0.014), steelMat)
    blade.position.set(0, 0.42, 0)
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.78, 0.02), ridgeMat)
    ridge.position.set(0, 0.41, 0)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.033, 0.14, 4), steelMat)
    tip.position.set(0, 0.89, 0)
    tip.rotation.y = Math.PI / 4
    tip.scale.set(1, 1, 0.35)

    const guardCore = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.042, 0.048), goldMat)
    guardCore.position.set(0, 0.0, 0)
    const guardWingL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.042), goldMat)
    guardWingL.position.set(0.08, 0.015, 0)
    guardWingL.rotation.z = 0.45
    const guardWingR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.042), goldMat)
    guardWingR.position.set(-0.08, 0.015, 0)
    guardWingR.rotation.z = -0.45

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.21, 8), gripMat)
    grip.position.set(0, -0.12, 0)
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), goldMat)
    pommel.position.set(0, -0.23, 0)
    const tasselCord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.016, 0.16, 6), tasselMat)
    tasselCord.position.set(0, -0.33, 0)

    this.swordRig.add(blade, ridge, tip, guardCore, guardWingL, guardWingR, grip, pommel, tasselCord)

    // 3. Gleaming golden imperial blade-energy crescent flashed across the cleave arc during slashes.
    this.slashArcMat = new THREE.MeshBasicMaterial({
      color: '#ffe596',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
    this.slashArcMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 1.38, 18, 1, -Math.PI * 0.42, Math.PI * 0.84),
      this.slashArcMat,
    )
    this.slashArcMesh.name = 'imperialSlashArc'
    this.slashArcMesh.visible = false
    this.slashArcMesh.frustumCulled = false

    for (const root of [this.swordScabbard, this.swordRig]) {
      root.traverse(obj => {
        const m = obj as THREE.Mesh
        if (m.isMesh) {
          m.castShadow = true
          m.receiveShadow = true
          m.frustumCulled = false
        }
      })
    }
  }

  /** Steps draw/sheath transition and places the imperial sword smoothly for third- and first-person views. */
  private updateSwordPose(dt: number): void {
    if (dt > 0) {
      this.swordTime += dt
      if (this.slashTimer > 0) this.slashTimer = Math.max(0, this.slashTimer - dt)
      if (this.slashCooldown > 0) this.slashCooldown = Math.max(0, this.slashCooldown - dt)
      const step = dt / SWORD_TRANSITION_SECONDS
      if (this.swordState === 'drawing') {
        this.swordProgress = Math.min(1, this.swordProgress + step)
        if (this.swordProgress >= 1) this.swordState = 'drawn'
      } else if (this.swordState === 'sheathing') {
        this.swordProgress = Math.max(0, this.swordProgress - step)
        if (this.swordProgress <= 0) this.swordState = 'sheathed'
      }
    }

    const p = this.swordProgress
    const scabbardPos = this.swordScabbard.position
    const scabbardQuat = this.tmpQuatA.setFromEuler(this.swordScabbard.rotation)

    // Subtle walking/breathing motion when drawn.
    const walkAmt = this.moving ? 1 : 0
    const breathe = Math.sin(this.swordTime * 2.4) * 0.012
    const bobX = walkAmt * Math.cos(this.swordTime * 8.5) * 0.016
    const bobY = walkAmt * Math.abs(Math.sin(this.swordTime * 8.5)) * 0.022

    // Slash animation offsets when actively cleaving (u: 0 -> 1 over EMPEROR_SLASH_DURATION).
    const slashU = this.slashTimer > 0 ? 1 - this.slashTimer / EMPEROR_SLASH_DURATION : 0
    let slashOffX = 0
    let slashOffY = 0
    let slashOffZ = 0
    let slashRotX = 0
    let slashRotY = 0
    let slashRotZ = 0
    if (this.slashTimer > 0 && p >= 0.99) {
      const dir = this.slashSide
      if (slashU < 0.22) {
        // Crisp wind-up pulling blade back to striking shoulder.
        const k = slashU / 0.22
        slashOffX = -0.14 * dir * k
        slashOffY = 0.14 * k
        slashOffZ = -0.06 * k
        slashRotX = -0.35 * k
        slashRotY = -0.45 * dir * k
        slashRotZ = -0.32 * dir * k
      } else if (slashU < 0.68) {
        // Lightning-fast diagonal cleave sweeping across the front arc!
        const k = (slashU - 0.22) / 0.46
        const ease = 1 - Math.pow(1 - k, 2.2)
        slashOffX = THREE.MathUtils.lerp(-0.14 * dir, 0.56 * dir, ease)
        slashOffY = THREE.MathUtils.lerp(0.14, -0.18, ease)
        slashOffZ = Math.sin(ease * Math.PI) * 0.28 + 0.06
        slashRotX = THREE.MathUtils.lerp(-0.35, 1.28, ease)
        slashRotY = THREE.MathUtils.lerp(-0.45 * dir, 1.05 * dir, ease)
        slashRotZ = THREE.MathUtils.lerp(-0.32 * dir, 0.95 * dir, ease)
      } else {
        // Smooth follow-through recovery back into ready stance.
        const k = (slashU - 0.68) / 0.32
        const ease = 1 - k * k * (3 - 2 * k)
        slashOffX = 0.56 * dir * ease
        slashOffY = -0.18 * ease
        slashOffZ = 0.06 * ease
        slashRotX = 1.28 * ease
        slashRotY = 1.05 * dir * ease
        slashRotZ = 0.95 * dir * ease
      }
    }

    // Update golden crescent slash arc visual during active strike frames.
    if (this.slashTimer > 0 && p >= 0.99 && slashU >= 0.18 && slashU <= 0.72 && this.modelWrap.visible) {
      const arcU = (slashU - 0.18) / 0.54
      this.slashArcMesh.visible = true
      this.slashArcMat.opacity = Math.sin(arcU * Math.PI) * 0.72
      if (this.firstPersonBody) {
        this.tmpPosA.set(0, -0.12, 0.85)
        this.tmpPosA.applyAxisAngle(X_AXIS, -this.viewPitch)
        this.slashArcMesh.position.set(this.tmpPosA.x, this.tmpPosA.y + FP_EYE_HEIGHT, this.tmpPosA.z + FP_EYE_FORWARD)
        this.slashArcMesh.rotation.set(Math.PI / 2 - this.viewPitch + 0.24 * this.slashSide, 0, -Math.PI / 2 + (arcU - 0.5) * 0.9 * this.slashSide)
      } else {
        this.slashArcMesh.position.set(0, 1.32, 0.52)
        this.slashArcMesh.rotation.set(Math.PI / 2 + 0.22 * this.slashSide, 0, -Math.PI / 2 + (arcU - 0.5) * 0.9 * this.slashSide)
      }
    } else {
      this.slashArcMesh.visible = false
    }

    // Target drawn pose: right-hand guard (-X is Emperor's right side in +Z forward local space).
    if (this.firstPersonBody) {
      // Anchor relative to FirstPerson eye (0, 1.98, 0.30) and pitch with the camera so the blade stays crisp in view.
      this.tmpPosC.set(-0.34 + bobX + slashOffX, -0.34 + breathe - bobY * 0.6 + slashOffY, 0.56 + slashOffZ)
      this.tmpPosC.applyAxisAngle(X_AXIS, -this.viewPitch)
      this.tmpPosC.y += FP_EYE_HEIGHT
      this.tmpPosC.z += FP_EYE_FORWARD
      this.tmpEuler.set(0.42 - this.viewPitch + bobY * 0.5 + slashRotX, 0.28 + slashRotY, 0.16 + bobX * 0.8 + slashRotZ, 'YXZ')
      this.tmpQuatB.setFromEuler(this.tmpEuler)
    } else {
      // Third-person regal right-hand ready stance beside the dragon robe.
      this.tmpPosC.set(-0.44 + bobX * 0.5 + slashOffX, 1.18 + breathe + bobY + slashOffY, 0.28 + slashOffZ)
      this.tmpEuler.set(0.76 + bobY * 1.4 + slashRotX, -0.18 + slashRotY, -0.12 + slashRotZ, 'YXZ')
      this.tmpQuatB.setFromEuler(this.tmpEuler)
    }

    if (p <= 0.0001) {
      // Fully sheathed inside the left-hip scabbard (hilt + tassel protruding neatly from mouth).
      this.swordRig.position.copy(scabbardPos)
      this.swordRig.quaternion.copy(scabbardQuat)
      return
    }
    if (p >= 0.9999) {
      this.swordRig.position.copy(this.tmpPosC)
      this.swordRig.quaternion.copy(this.tmpQuatB)
      return
    }

    // Two-stage physical draw/sheath:
    // 0.00..0.44 slides blade straight out of the scabbard along its mouth axis (-Y local),
    // 0.44..1.00 sweeps smoothly across from left hip into the right-hand guard!
    const pullDir = this.tmpPosA.set(0, -1, 0).applyQuaternion(scabbardQuat)
    const clearPos = this.tmpPosB.copy(scabbardPos).addScaledVector(pullDir, 0.96)
    if (p <= 0.44) {
      const u = p / 0.44
      const ease = u * u * (3 - 2 * u)
      this.swordRig.position.copy(scabbardPos).lerp(clearPos, ease)
      this.swordRig.quaternion.copy(scabbardQuat)
    } else {
      const u = (p - 0.44) / 0.56
      const ease = u * u * (3 - 2 * u)
      this.swordRig.position.copy(clearPos).lerp(this.tmpPosC, ease)
      // Gentle forward arc so the blade clears the Emperor's chest while swinging to the right hand.
      this.swordRig.position.z += Math.sin(u * Math.PI) * 0.22
      this.swordRig.quaternion.copy(scabbardQuat).slerp(this.tmpQuatB, ease)
    }
  }

  private buildFallback(): void {
    const mat = (color: string) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 })
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.55, 8), mat(PALETTE.robe))
    robe.position.y = 0.78
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.16, 8), mat(PALETTE.trim))
    sash.position.y = 1.18
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), mat(PALETTE.skin))
    head.position.y = 1.78
    head.userData.headPart = true
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.18, 8), mat(PALETTE.cap))
    cap.position.y = 1.98
    cap.userData.headPart = true
    const hat = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.05, 0.16), mat(PALETTE.cap))
    hat.position.y = 1.98
    hat.userData.headPart = true
    const boots = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.7), mat(PALETTE.boots))
    boots.position.set(0, 0.08, 0.06)
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.7, 0.22), mat(PALETTE.robeDark))
      arm.position.set(side * 0.5, 1.28, 0)
      arm.userData.arm = true
      arm.userData.side = side
      this.fallback.add(arm)
    }
    for (const part of [robe, sash, head, cap, hat, boots]) {
      part.castShadow = true
      this.fallback.add(part)
    }
    this.fallback.rotation.y = 0
  }
}
