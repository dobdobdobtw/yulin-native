import * as THREE from 'three'

/** First-person view distance: covers the palace from the outer rampart while excluding the far side of the inner city. */
export const FIRST_PERSON_VIEW_DISTANCE = 165
export const MIN_FIRST_PERSON_VIEW_DISTANCE = 50
export const MAX_FIRST_PERSON_VIEW_DISTANCE = 300
/** Structural far plane: keeps outer walls, gates, stairs, battlements, and mountains visible. */
export const FIRST_PERSON_STRUCTURE_VIEW_DISTANCE = 420

/**
 * 45° overhead orbit camera: drag to rotate, wheel/pinch to zoom, gentle easing. In attract mode
 * it circles slowly behind the title screen.
 */
export class OrbitRig {
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.5, 650)
  yaw = 0.55
  pitch = 0.72
  distance = 54
  readonly target = new THREE.Vector3(0, 3, -2)
  private goalTarget = new THREE.Vector3(0, 3, -2)
  private goalYaw = 0.55
  private goalPitch = 0.72
  private goalDistance = 54
  private goalInset = 0
  private inset = 0
  private shake = 0
  /** Live position of the avatar the camera should follow, if any. */
  follow: THREE.Vector3 | null = null

  constructor() {
    this.apply()
  }

  rotate(dx: number, dy: number): void {
    this.goalYaw -= dx * 0.005
    this.goalPitch = THREE.MathUtils.clamp(this.goalPitch + dy * 0.004, 0.38, 1.18)
  }

  zoom(delta: number): void {
    const min = this.follow ? 7 : 22
    this.goalDistance = THREE.MathUtils.clamp(this.goalDistance * (1 + delta * 0.0012), min, 84)
  }

  /** Follow a live avatar position, pulling in to a third-person distance. */
  track(point: THREE.Vector3): void {
    const wasFollowing = !!this.follow
    this.follow = point
    if (!wasFollowing) {
      this.goalDistance = 19
      this.goalPitch = 0.66
    }
  }

  release(): void {
    this.follow = null
  }

  /** Nudge the view left while a side drawer covers part of the screen. */
  setInset(open: boolean): void {
    this.goalInset = open ? 1 : 0
  }

  focus(point: THREE.Vector3): void {
    this.goalTarget.set(point.x, Math.max(1, point.y * 0.6), point.z)
    this.goalDistance = Math.min(this.goalDistance, 38)
  }

  reset(): void {
    this.goalTarget.set(0, 3, -2)
    this.goalDistance = 54
    this.goalYaw = 0.55
    this.goalPitch = 0.72
  }

  kick(amount: number): void {
    this.shake = Math.max(this.shake, amount)
  }

  update(dt: number, attract: boolean): void {
    if (attract) {
      this.goalYaw += dt * 0.055
      this.goalPitch = 0.66 + Math.sin(performance.now() * 0.0002) * 0.04
      this.goalTarget.set(0, 4, -2)
    } else if (this.follow) {
      this.goalTarget.set(this.follow.x, 2.1, this.follow.z)
    }
    const k = 1 - Math.exp(-dt * 6)
    this.yaw += (this.goalYaw - this.yaw) * k
    this.pitch += (this.goalPitch - this.pitch) * k
    this.distance += (this.goalDistance - this.distance) * k
    this.inset += (this.goalInset - this.inset) * k
    this.target.lerp(this.goalTarget, k)
    this.shake = Math.max(0, this.shake - dt * 2.5)
    this.apply()
  }

  private apply(): void {
    // Narrow portrait screens see less horizontally, so pull back to keep the whole city framed.
    const aspect = this.camera.aspect || 1
    const fit = THREE.MathUtils.clamp(1.5 / aspect, 1, 2.05)
    const r = (this.distance + this.inset * 5) * fit
    const pitch = Math.min(1.15, this.pitch + (fit - 1) * 0.5)
    const shift = this.inset * 6
    const px = this.target.x + Math.cos(this.yaw) * shift
    const pz = this.target.z - Math.sin(this.yaw) * shift
    const x = Math.sin(this.yaw) * Math.cos(pitch) * r
    const z = Math.cos(this.yaw) * Math.cos(pitch) * r
    const y = Math.sin(pitch) * r
    const jitter = this.shake * 0.25
    this.camera.position.set(px + x + (Math.random() - 0.5) * jitter, this.target.y + y + (Math.random() - 0.5) * jitter, pz + z)
    this.camera.lookAt(px, this.target.y, pz)
  }
}

/**
 * First-person view from the emperor's eyes: drag to look around, move relative to where he faces.
 */
export class FirstPerson {
  readonly camera = new THREE.PerspectiveCamera(72, 1, 0.08, FIRST_PERSON_STRUCTURE_VIEW_DISTANCE)
  yaw = Math.PI
  pitch = -0.04
  readonly eye = new THREE.Vector3()
  readonly eyeHeight = 1.98
  /** Centered forward brow offset clearing the dragon robe chest so first-person never clips inside the torso. */
  readonly forwardOffset = 0.3

  constructor() {
    // The renderer must retain its first-person performance path even though
    // the structural far plane is intentionally farther than the NPC slider.
    this.camera.userData.firstPerson = true
  }

  setViewDistance(_distance: number): void {
    // The ESC setting controls actor culling in Crowd. Keep the camera far
    // plane fixed so walls, gates, stairs, battlements, and mountains remain.
    this.camera.far = FIRST_PERSON_STRUCTURE_VIEW_DISTANCE
    this.camera.updateProjectionMatrix()
  }

  reset(yaw = Math.PI): void {
    this.yaw = yaw
    this.pitch = -0.04
    this.camera.fov = 72
    this.camera.near = 0.12
    this.camera.updateProjectionMatrix()
  }

  rotate(dx: number, dy: number): void {
    this.yaw -= dx * 0.0032
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0028, -1.12, 0.78)
  }

  zoom(delta: number): void {
    this.camera.fov = THREE.MathUtils.clamp(this.camera.fov + delta * 0.02, 48, 90)
    this.camera.updateProjectionMatrix()
  }

  /** Horizontal forward direction the camera is looking along. */
  forward(): THREE.Vector3 {
    return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw))
  }

  right(): THREE.Vector3 {
    return new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw))
  }

  apply(): void {
    // `eye.y` is the emperor's current vertical offset, including jumping. Keep the
    // first-person camera attached to the avatar instead of leaving it on the ground.
    if (Math.abs(this.camera.near - 0.12) > 0.01) {
      this.camera.near = 0.12
      this.camera.updateProjectionMatrix()
    }
    const fx = -Math.sin(this.yaw) * this.forwardOffset
    const fz = -Math.cos(this.yaw) * this.forwardOffset
    this.camera.position.set(this.eye.x + fx, this.eyeHeight + this.eye.y, this.eye.z + fz)
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')
  }
}
