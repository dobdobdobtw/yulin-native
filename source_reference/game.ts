import * as THREE from 'three'
import type { Audio } from '../engine/audio'
import type { Assets } from '../engine/assets'
import type { Renderer } from '../engine/renderer'
import type { SaveStore } from '../engine/save'
import { FirstPerson, OrbitRig, FIRST_PERSON_VIEW_DISTANCE, MAX_FIRST_PERSON_VIEW_DISTANCE, MIN_FIRST_PERSON_VIEW_DISTANCE } from './camera'
import { City } from './city'
import {
  Crowd,
  type CombatDeath,
  type CombatHit,
  type MapMarker,
  type NpcVoice,
  type OfficialInitiativeEvent,
  type RequestResolvedEvent,
  type TalkChoice,
  type TalkReply,
  type TalkView,
} from './crowd'
import { Emperor } from './emperor'
import { timeBadgeText } from './dayNight'
import { BUILDINGS, EVENTS, MAX_TURNS } from './data'
import { advanceSeason, applyPolicy, build, chooseOption, createGame, currentEvent, parseGame, setTax } from './rules'
import type { BuildingId, GameState } from './types'
import { EMPEROR_COLLIDER_RADIUS, stepEmperorMotion, type EmperorMotionState } from './wallWalk'
import { PLAYER_MAP_MARKER_X_OFFSET, PLAYER_MAP_MARKER_Z_OFFSET, STRATEGIC_MAP_CAMERA_X } from './map'

export type Mode = 'attract' | 'playing' | 'paused' | 'ended'
type TitleView = 'orbit' | 'palace-front'

const MOVEMENT_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])

export type GameHooks = {
  onChange(state: GameState): void
  onEvent(state: GameState): void
  onEnding(state: GameState): void
  onSelect(id: BuildingId | null): void
  onToast(text: string, tone?: 'good' | 'bad' | 'gold' | 'neutral'): void
  onBoot(done: number, total: number): void
  onPrompt(text: string | null): void
  onSpeak(text: string, voice: NpcVoice, channel: 'thought' | 'talk'): void
  onTalk(view: TalkView): void
  onTalkEnded?(): void
  onWeaponHit?(hit: CombatHit): void
  onDeath?(death: CombatDeath): void
  onTimeChange?(label: string, isNight: boolean): void
  onSpatialListener?(listener: ListenerPose): void
  onCitizenMorale?(morale: number | null): void
  onHostileCount?(count: { rebels: number; bandits: number; nomads: number; total: number }): void
  onLivingGuardCount?(count: number): void
  onMapMarkers?(markers: readonly MapMarker[]): void
}

/** Demo city shown behind the title screen. */
function demoState(): GameState {
  const s = createGame(20261203)
  s.buildings = { hall: 4, gate: 3, market: 2, homes: 2, barracks: 2, academy: 2, granary: 2, wall: 2 }
  s.morale = 82
  s.culture = 74
  s.army = 68
  s.court = 80
  s.population = 148
  s.gold = 2400
  s.queue = []
  s.seen = EVENTS.map(e => e.id)
  s.ending = null
  return s
}

export class Game {
  mode: Mode = 'attract'
  private titleView: TitleView = Math.random() < 0.5 ? 'orbit' : 'palace-front'
  state: GameState
  selected: BuildingId | null = null
  private readonly city: City
  private readonly crowd = new Crowd()
  readonly emperor: Emperor
  private readonly rig = new OrbitRig()
  private readonly fp = new FirstPerson()
  private readonly mapCamera = new THREE.OrthographicCamera(-160, 160, 160, -160, 0.1, 700)
  private strategicMapOpen = false
  private firstPersonViewDistance = FIRST_PERSON_VIEW_DISTANCE
  private readonly keys = new Set<string>()
  private touchMove = { x: 0, y: 0 }
  private touchSprint = false
  private inputLocked = false
  private locked = false
  private vy = 0
  private air = 0
  private groundY = 0
  private jumpQueued = false
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly moveDirection = new THREE.Vector3()
  private readonly testSpawnForward = new THREE.Vector3()
  private readonly testSpawnTarget = new THREE.Vector3()
  private readonly mapHeadingForward = new THREE.Vector3()
  private readonly emperorMotion: EmperorMotionState = { x: 0, z: 0, groundY: 0, air: 0, vy: 0 }
  private down = false
  private dragged = 0
  private last = { x: 0, y: 0 }
  private promptName: string | null = null
  private lastTimeLabel = ''
  private readonly tmpRight = new THREE.Vector3()
  private readonly listenerPose: ListenerPose = { pos: { x: 0, y: 0, z: 0 }, right: { x: 1, y: 0, z: 0 } }
  private mapMarkerTimer = 0
  private moraleTimer = 0
  private hostileTimer = 0
  private guardTimer = 0
  private spatialTimer = 0
  /** NPC simulation is fixed to at most 60Hz; rendering may run at 120/144Hz. */
  private crowdTickAccumulator = 1 / 60
  private lastHostileKey = ''
  private lastGuardCount = -1

  constructor(
    private readonly renderer: Renderer,
    assets: Assets,
    private readonly audio: Audio,
    private readonly save: SaveStore,
    private readonly hooks: GameHooks,
  ) {
    this.firstPersonViewDistance = save.data.firstPersonViewDistance
    this.fp.setViewDistance(this.firstPersonViewDistance)
    this.city = new City(assets, renderer.shadowMapSize)
    this.mapCamera.position.set(STRATEGIC_MAP_CAMERA_X, 320, 0)
    this.mapCamera.up.set(0, 0, -1)
    this.mapCamera.lookAt(STRATEGIC_MAP_CAMERA_X, 0, 0)
    this.city.setFogEnabled(false)
    this.crowd.speak = (text, npc, channel) =>
      this.hooks.onSpeak(
        text,
        {
          kind: npc.kind,
          gender: npc.gender,
          rate: npc.voiceRate,
          position: npc.group.position,
          ...this.spatialToCamera(npc.group.position),
        },
        channel,
      )
    this.crowd.announce = (text, tone) => this.hooks.onToast(text, tone)
    this.crowd.onWeaponHit = hit => {
      const sp = this.spatialToCamera(hit.position)
      this.hooks.onWeaponHit?.({ ...hit, distance: sp.distance, pan: sp.pan })
    }
    this.crowd.onCannonFire = event => {
      const sp = this.spatialToCamera(event.position)
      const volume = THREE.MathUtils.clamp(1.15 / (1 + sp.distance * 0.018), 0.045, 1.15)
      const lowpassHz = THREE.MathUtils.clamp(15500 - sp.distance * 82, 1700, 15500)
      this.audio.playCannonFire(volume, sp.pan, lowpassHz)
    }
    this.crowd.onDeath = death => {
      const sp = this.spatialToCamera(death.position)
      this.hooks.onDeath?.({ ...death, distance: sp.distance, pan: sp.pan })
    }
    this.crowd.onRequestResolved = info => this.applyNpcRequestOutcome(info)
    this.crowd.onTalkEnded = () => this.hooks.onTalkEnded?.()
    this.crowd.onOfficialInitiative = info => this.applyOfficialInitiative(info)
    this.crowd.onPalaceDestroyed = () => this.handlePalaceFallen()
    this.emperor = new Emperor(assets)
    this.city.scene.add(this.emperor.group)
    this.city.scene.add(this.crowd.group)
    this.state = demoState()
    this.bindPointer()
    this.bindKeys()
  }

  get camera(): THREE.PerspectiveCamera {
    return this.mode === 'attract' && this.titleView === 'orbit' ? this.rig.camera : this.fp.camera
  }

  /** Toggles drawing or sheathing the Emperor's gilded imperial sword (key `1`). */
  toggleSword(): boolean {
    const drawn = this.emperor.toggleSword()
    this.audio.play(drawn ? 'swordDraw' : 'swordSheath')
    return drawn
  }

  isSwordDrawn(): boolean {
    return this.emperor.isSwordDrawn()
  }

  setFirstPersonViewDistance(distance: number): void {
    this.firstPersonViewDistance = THREE.MathUtils.clamp(
      Math.round(distance),
      MIN_FIRST_PERSON_VIEW_DISTANCE,
      MAX_FIRST_PERSON_VIEW_DISTANCE,
    )
    this.fp.setViewDistance(this.firstPersonViewDistance)
  }

  setStrategicMapOpen(open: boolean): void {
    this.strategicMapOpen = open
  }

  /** Swings the Emperor's drawn imperial sword, cleaving and injuring anyone in front of him. */
  swingSword(): { swung: boolean; hitCount: number; targets: string[] } {
    if (this.mode !== 'playing' || this.inputLocked || !this.emperor.isSwordDrawn()) {
      return { swung: false, hitCount: 0, targets: [] }
    }
    if (!this.emperor.swingSword()) {
      return { swung: false, hitCount: 0, targets: [] }
    }
    this.audio.play('swordSwing')
    const forward = this.fp.forward()
    const res = this.crowd.applyEmperorSwordStrike(this.emperor.position, forward)
    return { swung: true, hitCount: res.hitCount, targets: res.targets }
  }

  /** Advances the day-night cycle manually (e.g. clicking the shichen clock pill). */
  advanceDayTime(deltaFraction = 0.125): void {
    const snap = this.city.stepDayTime(deltaFraction)
    this.emitDayTime(snap.dayTime, snap.isNight)
  }

  /** Sets the normalized time of day in [0, 1) immediately (0=midnight, 0.5=noon, 0.76=sunset). */
  setDayTime(dayTime: number): void {
    const snap = this.city.setDayTime(dayTime)
    this.emitDayTime(snap.dayTime, snap.isNight)
  }

  private emitDayTime(dayTime: number, isNight: boolean): void {
    const label = timeBadgeText(dayTime)
    if (label !== this.lastTimeLabel) {
      this.lastTimeLabel = label
      this.hooks.onTimeChange?.(label, isNight)
    }
  }

  async boot(): Promise<void> {
    await this.city.preloadAll((done, total) => this.hooks.onBoot(done, total))
    await this.emperor.load()
    this.city.applyState(this.state, true)
    this.renderer.resize()
  }

  setQuality(): void {
    const size = this.renderer.shadowMapSize
    const shadow = this.city.sun.shadow
    shadow.map?.dispose()
    shadow.map = null
    shadow.mapSize.set(size, size)
    this.city.scene.traverse(obj => {
      const material = (obj as THREE.Mesh).material
      for (const m of Array.isArray(material) ? material : material ? [material] : []) m.needsUpdate = true
    })
  }

  // ─── lifecycle ─────────────────────────────────────────────────────────

  startNew(): void {
    this.state = createGame(Date.now() + Math.floor(Math.random() * 1e6))
    this.state.tutorial = this.save.data.tutorialDone ? 5 : 1
    this.mode = 'playing'
    // First-person gameplay stays crisp: no distance fog in the Emperor's view.
    this.city.setFogEnabled(false)
    this.crowd.resetBattleStructures()
    this.city.syncOuterGates(this.crowd.getOuterGateSnapshots())
    this.select(null)
    this.city.applyState(this.state, true)
    this.enterWorld()
    this.persist()
    this.hooks.onChange(this.state)
    if (this.state.tutorial >= 5 && currentEvent(this.state)) this.hooks.onEvent(this.state)
  }

  continueGame(): boolean {
    const loaded = parseGame(this.save.data.run)
    if (!loaded) return false
    this.state = loaded
    this.state.tutorial = 5
    this.mode = loaded.ending ? 'ended' : 'playing'
    // Keep loaded games consistent with new games: first-person view has no fog.
    this.city.setFogEnabled(false)
    this.city.applyState(this.state, true)
    this.enterWorld()
    this.hooks.onChange(this.state)
    if (this.mode === 'ended') this.hooks.onEnding(this.state)
    else if (currentEvent(this.state)) this.hooks.onEvent(this.state)
    return true
  }

  hasSave(): boolean {
    return !!parseGame(this.save.data.run)
  }

  toTitle(): void {
    this.mode = 'attract'
    this.titleView = Math.random() < 0.5 ? 'orbit' : 'palace-front'
    this.city.setFogEnabled(false)
    this.down = false
    this.crowd.resetBattleStructures()
    this.city.syncOuterGates(this.crowd.getOuterGateSnapshots())
    this.renderer.canvas.style.cursor = 'default'
    this.state = demoState()
    this.select(null)
    this.emperor.hide()
    this.rig.release()
    this.rig.reset()
    this.city.applyState(this.state, true)
  }

  /** Place the emperor in the palace courtyard and hand the camera to him. */
  private enterWorld(): void {
    this.emperor.spawn(5, 13, Math.PI)
    this.groundY = 0
    this.air = 0
    this.vy = 0
    this.emperor.setFirstPerson(true)
    this.fp.reset(this.emperor.group.rotation.y + Math.PI)
    this.emperor.setFacing(this.fp.yaw + Math.PI)
    this.fp.eye.copy(this.emperor.position)
    this.rig.track(this.emperor.position)
  }

  /** Teleports the Emperor cleanly back onto the open central Imperial Way to escape any stuck spot. */
  unstuckEmperor(): void {
    this.emperor.spawn(0, 10, Math.PI)
    this.groundY = 0
    this.air = 0
    this.vy = 0
    this.jumpQueued = false
    this.keys.clear()
    this.emperor.setFirstPerson(true)
    this.fp.reset(this.emperor.group.rotation.y + Math.PI)
    this.emperor.setFacing(this.fp.yaw + Math.PI)
    this.fp.eye.copy(this.emperor.position)
    this.fp.apply()
  }

  setInputLocked(locked: boolean): void {
    this.inputLocked = locked
    if (locked) {
      this.keys.clear()
      this.touchMove.x = 0
      this.touchMove.y = 0
      this.touchSprint = false
    }
    if (locked) this.releasePointer()
  }

  /** Feeds the virtual joystick's normalized movement intent into the emperor controller. */
  setTouchMove(x: number, y: number): void {
    if (this.inputLocked || this.mode !== 'playing') return
    this.touchMove.x = THREE.MathUtils.clamp(x, -1, 1)
    this.touchMove.y = THREE.MathUtils.clamp(y, -1, 1)
  }

  setTouchSprint(on: boolean): void {
    this.touchSprint = on && !this.inputLocked && this.mode === 'playing'
  }

  /** Applies a touch drag to the active camera without requesting mouse pointer lock. */
  touchLook(dx: number, dy: number): void {
    if (this.mode !== 'playing' || this.inputLocked) return
    const sensitivity = 2.2
    this.fp.rotate(dx * sensitivity, dy * sensitivity)
  }

  touchJump(): void {
    if (this.mode === 'playing' && !this.inputLocked) this.jumpQueued = true
  }

  touchAttack(): void {
    if (this.mode === 'playing' && !this.inputLocked && this.emperor.isSwordDrawn()) this.swingSword()
  }

  /** Whether the mouse is currently captured for first-person look. */
  get pointerLocked(): boolean {
    return this.locked
  }

  /** Hands the cursor back to the page. Esc does this by itself; panels need it too. */
  releasePointer(): void {
    if (typeof document !== 'undefined' && document.pointerLockElement === this.renderer.canvas) {
      document.exitPointerLock?.()
    }
  }

  /** Capture the mouse for first-person look. Needs a click or key press to be allowed. */
  capturePointer(): void {
    if (this.mode !== 'playing' || this.inputLocked) return
    const canvas = this.renderer.canvas
    if (typeof document === 'undefined' || document.pointerLockElement === canvas) return
    void canvas.requestPointerLock?.()
  }

  /** Speak to the nearest courtier, guard or commoner within arm's reach. */
  interact(): boolean {
    if (this.mode !== 'playing' || this.inputLocked || !this.emperor.group.visible) return false
    if (this.crowd.emperorOpenSouthGate(this.emperor.position)) {
      return true
    }
    const npc = this.crowd.nearest(this.emperor.position)
    if (!npc) return false
    this.faceTalkTarget(npc.group.position)
    const view = this.crowd.beginTalk(npc, this.emperor.position)
    this.hooks.onTalk(view)
    return true
  }

  talkChoice(choice: TalkChoice): TalkReply | null {
    return this.crowd.reply(choice)
  }

  talkFree(text: string): TalkReply | null {
    return this.crowd.converse(text)
  }

  resolveTalkRequest(decision: 'approved' | 'declined'): TalkReply | null {
    return this.crowd.resolveTalkRequest(decision)
  }

  private applyOfficialInitiative(info: OfficialInitiativeEvent): void {
    if (this.mode !== 'playing') return
    const e = info.effect
    if (e.gold) this.state.gold = Math.max(0, Math.round(this.state.gold + e.gold))
    if (e.morale) this.state.morale = Math.max(0, Math.min(100, Math.round(this.state.morale + e.morale)))
    if (e.army) this.state.army = Math.max(0, Math.min(100, Math.round(this.state.army + e.army)))
    if (e.culture) this.state.culture = Math.max(0, Math.min(100, Math.round(this.state.culture + e.culture)))
    if (e.court) this.state.court = Math.max(0, Math.min(100, Math.round(this.state.court + e.court)))
    this.state.log.push({
      turn: this.state.turn,
      tone: 'good',
      text: `${info.npcName}（${info.npcTitle}）自主「${info.actionLabel}」（${e.summary}）。`,
    })
    if (this.state.log.length > 24) this.state.log.shift()
    this.hooks.onChange(this.state)
  }

  private applyNpcRequestOutcome(info: RequestResolvedEvent): void {
    if (this.mode !== 'playing') return
    if (info.outcome === 'approved' && info.effect) {
      const e = info.effect
      if (e.gold) this.state.gold = Math.max(0, Math.round(this.state.gold + e.gold))
      if (e.morale) this.state.morale = Math.max(0, Math.min(100, Math.round(this.state.morale + e.morale)))
      if (e.army) this.state.army = Math.max(0, Math.min(100, Math.round(this.state.army + e.army)))
      if (e.culture) this.state.culture = Math.max(0, Math.min(100, Math.round(this.state.culture + e.culture)))
      if (e.court) this.state.court = Math.max(0, Math.min(100, Math.round(this.state.court + e.court)))
      if (e.taxDelta) setTax(this.state, this.state.tax + e.taxDelta)
      this.state.log.push({
        turn: this.state.turn,
        tone: 'good',
        text: `面談解決${info.npcName}（${info.npcTitle}）所請「${info.requestTitle}」：${e.summary}。`,
      })
      if (this.state.log.length > 24) this.state.log.shift()
      this.audio.play('seal')
      this.persist()
      this.hooks.onChange(this.state)
      this.hooks.onToast(`已解決 ${info.npcName} 所請「${info.requestTitle}」· ${e.summary}`, 'gold')
    } else {
      this.state.log.push({
        turn: this.state.turn,
        tone: 'neutral',
        text: `面談暫緩${info.npcName}（${info.npcTitle}）所請「${info.requestTitle}」。`,
      })
      if (this.state.log.length > 24) this.state.log.shift()
      this.persist()
      this.hooks.onChange(this.state)
      this.hooks.onToast(`已暫緩 ${info.npcName} 所請「${info.requestTitle}」`, 'neutral')
    }
  }

  endTalk(): void {
    this.crowd.endTalk(false)
    // Closing the panel is a click or a key press, so the head can take the mouse straight back.
    window.setTimeout(() => this.capturePointer(), 0)
  }

  private faceTalkTarget(target: THREE.Vector3): void {
    const dx = target.x - this.emperor.position.x
    const dz = target.z - this.emperor.position.z
    const yaw = Math.atan2(dx, dz)
    this.emperor.setFacing(yaw)
    this.fp.yaw = Math.atan2(-dx, -dz)
  }

  pause(): void {
    if (this.mode === 'playing') this.mode = 'paused'
  }

  resume(): void {
    if (this.mode === 'paused') this.mode = 'playing'
  }

  persist(): void {
    this.save.update({ run: this.state })
  }

  // ─── actions ───────────────────────────────────────────────────────────

  build(id: BuildingId): boolean {
    if (this.mode !== 'playing') return false
    const result = build(this.state, id)
    if (!result.ok) {
      this.hooks.onToast(result.reason ?? '無法興建', 'bad')
      return false
    }
    this.audio.play('build')
    this.audio.play('coin')
    this.city.applyState(this.state)
    this.rig.kick(0.3)
    this.persist()
    this.hooks.onChange(this.state)
    this.hooks.onToast(`${BUILDINGS[id].name} 竣工，皇城氣象一新。`, 'gold')
    return true
  }

  applyPolicy(id: string): boolean {
    if (this.mode !== 'playing') return false
    const result = applyPolicy(this.state, id)
    if (!result.ok) {
      this.hooks.onToast(result.reason ?? '無法頒詔', 'bad')
      return false
    }
    this.audio.play('gong')
    this.city.applyState(this.state)
    this.persist()
    this.hooks.onChange(this.state)
    this.afterAction()
    return true
  }

  choose(index: number): { ok: boolean; event?: string; outcome?: string; effects?: Record<string, number>; reason?: string } {
    if (this.mode !== 'playing') return { ok: false, reason: '此刻不可批奏摺' }
    const event = currentEvent(this.state)
    const result = chooseOption(this.state, index)
    if (!result.ok) return { ok: false, reason: result.reason }
    this.audio.play('seal')
    this.city.applyState(this.state)
    this.persist()
    this.hooks.onChange(this.state)
    this.afterAction()
    return { ok: true, event: event?.title, outcome: result.outcome, effects: result.effects as Record<string, number> }
  }

  advance(): { ok: boolean; reason?: string; nextEvent?: boolean } {
    if (this.mode !== 'playing') return { ok: false, reason: '此刻不可下詔' }
    const result = advanceSeason(this.state)
    if (!result.ok) {
      this.hooks.onToast(result.reason ?? '無法下詔', 'bad')
      return { ok: false, reason: result.reason }
    }
    this.audio.play('season')
    if (result.report?.notes.length) this.hooks.onToast(result.report.notes[0], 'bad')
    this.city.applyState(this.state)
    this.persist()
    this.hooks.onChange(this.state)
    const ended = this.afterAction()
    return { ok: true, nextEvent: !ended && !!currentEvent(this.state) }
  }

  /** Declares immediate game-over defeat when the 1500-HP Imperial Palace falls to 0 HP. */
  private handlePalaceFallen(): void {
    if (this.mode !== 'playing' || this.state.ending) return
    this.crowd.raidsEnabled = false
    this.keys.clear()
    this.releasePointer()
    this.state.ending = 'palace_fallen'
    this.hooks.onChange(this.state)
    this.afterAction()
  }

  private afterAction(): boolean {
    if (this.state.ending) {
      this.mode = 'ended'
      const endings = this.save.data.endingsSeen.includes(this.state.ending) ? this.save.data.endingsSeen : [...this.save.data.endingsSeen, this.state.ending]
      this.save.update({
        run: this.state,
        bestScore: Math.max(this.save.data.bestScore, this.state.score),
        endingsSeen: endings,
      })
      this.audio.play(this.state.ending === 'golden' || this.state.ending === 'restore' || this.state.ending === 'steady' ? 'win' : 'lose')
      this.hooks.onEnding(this.state)
      return true
    }
    return false
  }

  changeTax(value: number): void {
    if (this.mode !== 'playing') return
    setTax(this.state, value)
    this.persist()
    this.hooks.onChange(this.state)
  }

  select(id: BuildingId | null): void {
    this.selected = id
    this.city.select(id)
    this.hooks.onSelect(id)
    if (id) {
      this.rig.release()
      const point = this.city.focusPoint(id)
      if (point) this.rig.focus(point)
    }
  }

  focus(id: BuildingId): void {
    const point = this.city.focusPoint(id)
    if (point) this.rig.focus(point)
  }

  resetView(): void {
    if (this.mode !== 'attract') this.fp.reset(this.emperor.group.rotation.y + Math.PI)
    else this.rig.reset()
  }

  zoom(delta: number): void {
    if (this.mode === 'attract') return
    this.fp.zoom(delta)
  }

  setTutorial(step: number): void {
    this.state.tutorial = step
    if (step >= 5) this.save.update({ tutorialDone: true })
    this.persist()
    this.hooks.onChange(this.state)
    if (step >= 5 && currentEvent(this.state)) this.hooks.onEvent(this.state)
  }

  /** Keep the city in view when a side drawer is open. */
  setDrawer(open: boolean): void {
    this.rig.setInset(open)
  }

  event(): ReturnType<typeof currentEvent> {
    return currentEvent(this.state)
  }

  /** Whether the run can still be advanced (no pending memorials, not ended). */
  canAdvance(): boolean {
    return this.mode === 'playing' && !this.state.ending && this.state.queue.length === 0
  }

  progressLabel(): string {
    const seasons = Math.min(MAX_TURNS, this.state.turn)
    return `${seasons} / ${MAX_TURNS} 季`
  }

  // ─── input ─────────────────────────────────────────────────────────────

  private bindPointer(): void {
    const canvas = this.renderer.canvas
    // In first person the mouse drives the head directly, the way a first-person game does.
    // Esc hands the cursor back (the browser drops the lock by itself); clicking again takes it.
    canvas.addEventListener('click', () => this.capturePointer())
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked
      this.locked = document.pointerLockElement === canvas
      canvas.style.cursor = this.mode === 'attract' ? 'default' : this.locked ? 'none' : 'grab'
      if (this.locked) this.keys.clear()
      else if (was) this.keys.clear()
    })
    canvas.addEventListener('mousemove', e => {
      if (!this.locked) return
      // The first event after the lock can carry the whole jump to the lock point; cap it.
      const dx = THREE.MathUtils.clamp(e.movementX, -90, 90)
      const dy = THREE.MathUtils.clamp(e.movementY, -90, 90)
      this.fp.rotate(dx, dy)
    })
    canvas.addEventListener('pointerdown', e => {
      if (this.mode === 'attract') return
      if (e.button !== 0 && e.pointerType === 'mouse') return
      if (this.locked) {
        if (this.mode === 'playing' && !this.inputLocked && this.emperor.isSwordDrawn()) {
          this.swingSword()
        }
        return
      }
      this.down = true
      this.dragged = 0
      this.last = { x: e.clientX, y: e.clientY }
      // Browsers may dispatch pointerdown after the capture target was already
      // cancelled (especially touch scrolling / rapid focus changes). Capture
      // is only an input convenience, so never let it break the game loop.
      if (canvas.setPointerCapture && e.isPrimary) {
        try {
          canvas.setPointerCapture(e.pointerId)
        } catch {
          // The pointer may no longer be active; pointermove/up still reset state.
        }
      }
    })
    canvas.addEventListener('pointermove', e => {
      if (this.mode === 'attract') {
        canvas.style.cursor = 'default'
        return
      }
      if (this.down) {
        const dx = e.clientX - this.last.x
        const dy = e.clientY - this.last.y
        this.dragged += Math.abs(dx) + Math.abs(dy)
        if (this.dragged > 4) {
          this.fp.rotate(dx, dy)
        }
        this.last = { x: e.clientX, y: e.clientY }
        canvas.style.cursor = 'grabbing'
      } else if (e.pointerType === 'mouse') {
        canvas.style.cursor = this.pick(e.clientX, e.clientY) ? 'pointer' : 'grab'
      }
    })
    canvas.addEventListener('pointerup', e => {
      this.down = false
      canvas.style.cursor = this.mode === 'attract' ? 'default' : this.locked ? 'none' : 'grab'
      if (!this.locked && this.dragged < 6 && this.mode !== 'attract') {
        if (this.mode === 'playing' && !this.inputLocked && e.button === 0 && this.emperor.isSwordDrawn()) {
          this.swingSword()
          return
        }
        const id = this.pick(e.clientX, e.clientY)
        this.select(id)
      }
    })
    canvas.addEventListener('pointercancel', () => {
      this.down = false
    })
    canvas.addEventListener('lostpointercapture', () => {
      this.down = false
    })
    canvas.addEventListener(
      'wheel',
      e => {
        if (this.mode === 'attract') return
        e.preventDefault()
        this.zoom(e.deltaY)
      },
      { passive: false },
    )
    canvas.style.cursor = this.mode === 'attract' ? 'default' : 'grab'
  }

  private pick(clientX: number, clientY: number): BuildingId | null {
    const rect = this.renderer.canvas.getBoundingClientRect()
    this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects(this.city.pickables, true)
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object
      while (obj) {
        const id = obj.userData.buildingId as BuildingId | undefined
        if (id) return id
        obj = obj.parent
      }
    }
    return null
  }

  // ─── frame ─────────────────────────────────────────────────────────────

  step(): void {
    // 即時世界目前由 render() 以每畫面一次更新，避免固定步進在低幀率時追趕多次。
  }

  private bindKeys(): void {
    window.addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      const code = e.code
      if (code === 'KeyE' && this.mode === 'playing' && !this.inputLocked) {
        if (this.interact()) e.preventDefault()
        return
      }
      if ((code === 'Digit1' || code === 'Numpad1') && this.mode === 'playing' && !this.inputLocked) {
        this.toggleSword()
        e.preventDefault()
        return
      }
      if ((code === 'Digit2' || code === 'Numpad2') && this.mode === 'playing' && !this.inputLocked) {
        this.crowd.triggerBanditInvasion()
        e.preventDefault()
        return
      }
      if ((code === 'Digit3' || code === 'Numpad3') && this.mode === 'playing' && !this.inputLocked) {
        this.crowd.triggerNomadInvasion()
        e.preventDefault()
        return
      }
      if ((code === 'Digit4' || code === 'Numpad4') && this.mode === 'playing' && !this.inputLocked) {
        this.camera.getWorldDirection(this.testSpawnForward)
        if (this.testSpawnForward.lengthSq() < 1e-6) this.testSpawnForward.set(0, 0, -1)
        else this.testSpawnForward.normalize()

        // 以第一人稱畫面正中央的射線和玩家目前所在可行走高度求交點，
        // 讓按 4 的目標就是玩家正在看向的地方，而不是任意水平偏移點。
        const rayT = Math.abs(this.testSpawnForward.y) > 0.08
          ? (this.emperor.position.y - this.camera.position.y) / this.testSpawnForward.y
          : Number.NaN
        const distance = Number.isFinite(rayT) && rayT > 1.5 && rayT <= 160 ? rayT : 18
        this.testSpawnTarget.set(
          this.camera.position.x + this.testSpawnForward.x * distance,
          this.emperor.position.y,
          this.camera.position.z + this.testSpawnForward.z * distance,
        )
        const spawned = this.crowd.spawnTestGuardAt(this.testSpawnTarget.x, this.testSpawnTarget.z, this.emperor.position.y)
        this.hooks.onToast(spawned ? '測試模式：已在第一人稱視線前方生成一名禁軍。' : '測試模式：視線前方沒有可站立位置。', spawned ? 'good' : 'bad')
        e.preventDefault()
        return
      }
      if (code === 'KeyF' && this.mode === 'playing' && !this.inputLocked && this.emperor.isSwordDrawn()) {
        this.swingSword()
        e.preventDefault()
        return
      }
      if (code === 'Space' && this.mode === 'playing' && !this.inputLocked) {
        this.jumpQueued = true
        e.preventDefault()
        return
      }
      if (MOVEMENT_KEYS.has(code)) {
        if (this.mode === 'playing' && !this.inputLocked) {
          this.keys.add(code)
          e.preventDefault()
        }
      }
    })
    window.addEventListener('keyup', e => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.keys.clear())
  }

  private walkInput(dt: number): void {
    if (this.mode !== 'playing' || this.inputLocked || !this.emperor.group.visible) return
    const keyboardX = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0)
    const keyboardY = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0)
    const x = this.touchMove.x || keyboardX
    const y = this.touchMove.y || keyboardY
    const dir = this.moveDirection.set(0, 0, 0)
    if (x || y) {
      const forward = this.fp.forward()
      const right = this.fp.right()
      dir.addScaledVector(forward, y).addScaledVector(right, x)
      this.rig.track(this.emperor.position)
    }
    const jumpPressed = this.jumpQueued
    this.jumpQueued = false
    const prevX = this.emperor.position.x
    const prevZ = this.emperor.position.z
    this.emperor.move(
      dir,
      dt,
      this.touchSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      this.fp.yaw + Math.PI,
    )
    const p = this.emperor.position
    this.emperorMotion.x = prevX
    this.emperorMotion.z = prevZ
    this.emperorMotion.groundY = this.groundY
    this.emperorMotion.air = this.air
    this.emperorMotion.vy = this.vy
    const next = stepEmperorMotion(
      this.emperorMotion,
      p.x,
      p.z,
      dt,
      jumpPressed,
      EMPEROR_COLLIDER_RADIUS,
      this.emperorMotion,
    )
    p.x = next.x
    p.z = next.z
    this.groundY = next.groundY
    this.air = next.air
    this.vy = next.vy
    this.emperor.group.position.y = this.groundY + this.air
  }

  /** Computes true 3D distance and stereo left/right pan from the listener camera to a speaking/fighting world point. */
  private spatialToCamera(worldPos: THREE.Vector3): { distance: number; pan: number } {
    return computeRelativeSpatial(worldPos, this.currentListenerPose())
  }

  private currentListenerPose(): ListenerPose {
    const cam = this.camera
    const listener = this.mode !== 'attract' && this.emperor.group.visible ? this.emperor.position : cam.position
    this.tmpRight.set(1, 0, 0).applyQuaternion(cam.quaternion)
    this.tmpRight.y = 0
    if (this.tmpRight.lengthSq() > 1e-6) this.tmpRight.normalize()
    else this.tmpRight.set(1, 0, 0)
    this.listenerPose.pos.x = listener.x
    this.listenerPose.pos.y = listener.y
    this.listenerPose.pos.z = listener.z
    this.listenerPose.right.x = this.tmpRight.x
    this.listenerPose.right.y = 0
    this.listenerPose.right.z = this.tmpRight.z
    return this.listenerPose
  }

  render(_alpha: number, frameSeconds: number): void {
    this.emperor.setViewPitch(this.mode === 'attract' ? 0 : this.fp.pitch)
    this.walkInput(Math.min(frameSeconds, 0.1))
    if (this.mode === 'attract' && this.titleView === 'orbit') this.rig.update(frameSeconds, true)
    else if (this.mode === 'attract') {
      // Fixed first-person title shot from the imperial avenue, facing north toward the palace gate.
      this.fp.eye.set(0, 0, 55)
      this.fp.reset(0)
      this.fp.apply()
    } else {
      this.fp.eye.copy(this.emperor.position)
      this.fp.apply()
    }
    const active = this.mode === 'playing' || this.mode === 'attract'
    this.crowd.raidsEnabled = this.mode === 'playing' && (this.save.data.invasionsEnabled || this.crowd.testInvasionMode)
    this.crowd.setCityState(this.state)
    const daySnap = this.city.getDaySnapshot()
    this.crowd.isNight = daySnap.isNight
    this.crowd.lanternStrength = daySnap.lanternStrength
    // Do not run the full Crowd.update once per render frame on high-refresh
    // displays. The first-person camera still renders at native refresh rate,
    // while NPC AI, collision and gate simulation are capped at 60Hz.
    this.crowdTickAccumulator += frameSeconds
    if (this.crowdTickAccumulator >= 1 / 60) {
      const crowdDt = Math.min(this.crowdTickAccumulator, 0.05)
      this.crowdTickAccumulator = 0
      this.crowd.update(crowdDt, this.emperor.group.visible ? this.emperor.position : null, active, this.camera.position)
    }
    this.mapMarkerTimer += frameSeconds
    this.moraleTimer += frameSeconds
    this.hostileTimer += frameSeconds
    this.guardTimer += frameSeconds
    this.spatialTimer += frameSeconds
    if (this.strategicMapOpen && this.mapMarkerTimer >= 0.1) {
      this.mapMarkerTimer %= 0.1
      this.hooks.onMapMarkers?.(this.getCurrentMapMarkers())
    }
    this.crowd.applyRenderDistance(this.camera.position, this.strategicMapOpen ? 500 : this.firstPersonViewDistance)
    if (this.moraleTimer >= 0.25) {
      this.moraleTimer %= 0.25
      this.hooks.onCitizenMorale?.(this.crowd.getCitizenMoodAverage())
    }
    const hpObserver = this.emperor.group.visible ? this.emperor.position : null
    this.city.syncSouthGate(this.crowd.getSouthGateSnapshot(), hpObserver)
    this.city.syncOuterGates(this.crowd.getOuterGateSnapshots(), hpObserver)
    this.city.syncPalaceHp(this.crowd.getPalaceHpSnapshot(), hpObserver)
    if (this.spatialTimer >= 0.033) {
      this.spatialTimer %= 0.033
      this.hooks.onSpatialListener?.(this.currentListenerPose())
    }
    if (this.hostileTimer >= 0.2) {
      this.hostileTimer %= 0.2
      const hostile = this.crowd.getHostileCount()
      const hostileKey = `${hostile.rebels},${hostile.bandits},${hostile.nomads},${hostile.total}`
      if (hostileKey !== this.lastHostileKey) {
        this.lastHostileKey = hostileKey
        this.hooks.onHostileCount?.(hostile)
      }
    }
    if (this.guardTimer >= 0.2) {
      this.guardTimer %= 0.2
      const guards = this.crowd.getLivingGuardCount()
      if (guards !== this.lastGuardCount) {
        this.lastGuardCount = guards
        this.hooks.onLivingGuardCount?.(guards)
      }
    }
    this.city.update(frameSeconds, frameSeconds)
    const updatedSnap = this.city.getDaySnapshot()
    this.emitDayTime(updatedSnap.dayTime, updatedSnap.isNight)
    this.updatePrompt()
    this.city.setSkyCenter(this.camera.position)
    this.renderer.render(this.city.scene, this.camera)
    if (this.strategicMapOpen && typeof document !== 'undefined') {
      const mapField = document.querySelector<HTMLElement>('.strategic-map .map-field')
      if (mapField) this.renderer.renderTopDown(this.city.scene, this.mapCamera, mapField)
    }
  }

  getMapMarkers(): readonly MapMarker[] {
    return this.getCurrentMapMarkers()
  }

  private getCurrentMapMarkers(): readonly MapMarker[] {
    // 直接讀取已套用俯仰與旋轉的第一人稱相機，避免只讀 yaw 導致箭頭與實際視線不同步。
    this.camera.getWorldDirection(this.mapHeadingForward)
    this.mapHeadingForward.y = 0
    if (this.mapHeadingForward.lengthSq() < 1e-6) this.mapHeadingForward.set(0, 0, -1)
    else this.mapHeadingForward.normalize()
    return this.crowd.getMapMarkers({
      // 玩家標記保留既有左下視覺校正，但不再把世界 Z 軸南北鏡像；位置必須與底圖及其他標記一致。
      x: this.emperor.position.x + PLAYER_MAP_MARKER_X_OFFSET,
      z: this.emperor.position.z + PLAYER_MAP_MARKER_Z_OFFSET,
      heading: Math.atan2(this.mapHeadingForward.x, -this.mapHeadingForward.z),
    })
  }

  private updatePrompt(): void {
    let text: string | null = null
    if (this.mode === 'playing' && !this.inputLocked && this.emperor.group.visible) {
      if (this.crowd.canEmperorOpenSouthGate(this.emperor.position)) {
        text = 'E 打開皇宮大門'
      } else {
        const npc = this.crowd.nearest(this.emperor.position)
        if (npc) text = `E 交談 · ${npc.name}（${npc.title}）`
      }
    }
    if (text !== this.promptName) {
      this.promptName = text
      this.hooks.onPrompt(text)
    }
  }
}
import { computeRelativeSpatial, type ListenerPose } from '../engine/voice'
