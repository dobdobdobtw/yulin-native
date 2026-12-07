import * as THREE from 'three'
import { NpcAiScheduler } from '../engine/npcAiScheduler'
import { createPerformanceProfiler } from '../engine/performanceProfiler'
import { SimulationWorkerPool } from '../engine/simulationWorkerPool'
import { SpatialGrid } from '../engine/spatialGrid'
import { FIRST_PERSON_VIEW_DISTANCE } from './camera'
import { DEATH_HP_BAR_HIDE, evaluateDeathPose, type DeathStartPose } from './death'
import {
  BASE_NPC_ATTACK,
  RANGED_MELEE_ENTER_DIST,
  RANGED_MELEE_EXIT_DIST,
  RANGED_SIDEARM_DAMAGE,
  RANGED_SIDEARM_INTERVAL,
  RANGED_SIDEARM_RANGE,
  WALL_RANGED_ELEVATION_Y,
  applyMountedHorseArcherPose,
  alignSpearToBodyForward,
  applyWeaponCombatPose,
  applyWeaponIdlePose,
  buildGuardArmorMeshes,
  buildGuardLoadout,
  buildGuardTorchMesh,
  buildGuardWeaponRig,
  buildProjectileMesh,
  buildRaiderLoadout,
  buildRebelWeaponMesh,
  animateGuardTorch,
  computeSwordSlashPose,
  evaluateCommonerDetection,
  evaluateGuardDetection,
  getGuardVisionProfile,
  isBackSlingWeapon,
  isWallTopRangedGuard,
  pickGuardLoadout,
  pickRaiderClass,
  pickRaiderWaveClasses,
  rollRebelWeapon,
  stepBackWeaponHolster,
  stepSideSwordHolster,
  updateArcherBowDraw,
  type ArmorTier,
  type BackWeaponHolster,
  type GuardClass,
  type GuardLoadout,
  type GuardTorchRig,
  type RaiderClass,
  type RaiderLoadout,
} from './guardUnits'
import {
  isOnStairLanding,
  isOnStairOrWall,
  isOnWallDeck,
  nearestWallStair,
  planStairAscent,
  planStairDescent,
  planWallPerimeterRoute,
  sampleReachableSurfaceY,
  sampleStairRampY,
  stepGroundedPosition,
  WALL_DECK_Y,
  OUTER_WALL_DECK_Y,
  OUTER_WALL_DECK_INNER,
  OUTER_WALL_DECK_OUTER,
  WALL_PATROL_ROUTE,
  WALL_STAIRS,
  OUTER_WALL_STAIRS,
  WORLD_BOUND,
  type Point3,
} from './wallWalk'
import {
  animateProfessionWork,
  buildProfessionProp,
  getProfessionWork,
  type ProfessionPropRig,
  type ProfessionWorkDef,
} from './professions'
import {
  OUTER_BUILDINGS,
  OUTER_BUILDING_MAP,
  OUTER_HOUSE_IDS,
  findContainingOuterBuilding,
  getOuterBuildingForProfession,
  isProjectileBlockedByStructure,
  isRangedSightBlocked,
  isStrictlyInsideOuterBuilding,
  pickOuterBuildingForErrand,
  planOuterTownStep,
  randomOuterStreetPoint,
  type OuterBuildingDef,
  type OuterBuildingId,
} from './outerDistrict'
import {
  chooseAutonomousGoal,
  craftOfficialCounsel,
  craftEmperorSlashReaction,
  craftClosedGateThought,
  createNpcMind,
  DEFAULT_CITY_SNAPSHOT,
  describeActivity,
  generateNpcRequest,
  LANDMARKS,
  pickActivityBubble,
  pickPeerDialogue,
  planOfficialRightAction,
  recordMemory,
  rememberAcquaintance,
  resolveNpcRequest,
  respondToEmperorSpeech,
  snapshotFromState,
  tickNeeds,
  type AiGoal,
  type CitySnapshot,
  type EmperorOrder,
  type LandmarkId,
  type NpcMind,
  type NpcRequest,
  type RequestEffect,
} from './npcAi'
import type { GameState } from './types'
import {
  PALACE_ASSAULT_Z,
  PALACE_MAX_HP,
  SOUTH_GATE_COLLIDER,
  SOUTH_GATE_DEFENSE,
  SOUTH_GATE_HEIGHT,
  SOUTH_GATE_MAX_HP,
  SOUTH_GATE_Z,
  isSouthGateBlocking,
  setSouthGateBlocking,
  type PalaceHpSnapshot,
  type SouthGateMode,
  type SouthGateSnapshot,
} from './gateState'
import {
  OUTER_GATE_DEFENSE,
  damageOuterGate,
  getOuterGateSnapshot,
  getOuterGateState,
  isOuterGateBlocking,
  isOuterGateAttackable,
  repairOuterGate,
  resetOuterGateStates,
  setOuterGateBlocking,
  OUTER_GATE_COLLIDERS,
  type OuterGateSide,
  type OuterGateSnapshot,
} from './outerGateState'
import {
  NOMAD_ARCHER_SKIRMISH_SPEED,
  NOMAD_CHANCE_MAX,
  NOMAD_CHANCE_MIN,
  NOMAD_COUNT_MAX,
  NOMAD_COUNT_MIN,
  NOMAD_GALLOP_SPEED,
  NOMAD_INTERVAL_MAX_SEC,
  NOMAD_INTERVAL_MIN_SEC,
  NOMAD_NORMAL_CHANCE_MAX,
  NOMAD_NORMAL_CHANCE_MIN,
  NOMAD_NORMAL_INTERVAL_MAX_SEC,
  NOMAD_NORMAL_INTERVAL_MIN_SEC,
  NOMAD_RIDER_SEAT_Y,
  NOMAD_TEST_MODE,
  animateSteppeHorse,
  applySteppeHorseDeathPose,
  buildCurvedSteppeSaber,
  buildSteppeWarhorse,
  horseGallopPhaseRate,
  pickNomadWaveKinds,
  randomNomadChance,
  randomNomadCount,
  randomNomadInterval,
  rollNomadTrigger,
  type MountedHorseRig,
  type NomadKind,
} from './nomads'

export {
  NOMAD_ARCHER_SKIRMISH_SPEED,
  NOMAD_CHANCE_MAX,
  NOMAD_CHANCE_MIN,
  NOMAD_COUNT_MAX,
  NOMAD_COUNT_MIN,
  NOMAD_GALLOP_SPEED,
  NOMAD_INTERVAL_MAX_SEC,
  NOMAD_INTERVAL_MIN_SEC,
  NOMAD_NORMAL_CHANCE_MAX,
  NOMAD_NORMAL_CHANCE_MIN,
  NOMAD_NORMAL_INTERVAL_MAX_SEC,
  NOMAD_NORMAL_INTERVAL_MIN_SEC,
  NOMAD_RIDER_SEAT_Y,
  NOMAD_TEST_MODE,
  animateSteppeHorse,
  applySteppeHorseDeathPose,
  horseGallopPhaseRate,
  pickNomadWaveKinds,
  randomNomadChance,
  randomNomadCount,
  randomNomadInterval,
  rollNomadTrigger,
  type NomadKind,
}

type NpcKind = 'official' | 'commoner' | 'guard'
type Persona = '忠直' | '圓滑' | '謹慎' | '剛正' | '貪心' | '溫厚' | '多疑'
/** Temporary scene-isolation switch: append ?zeroNpcs=1 to test the world with no NPC actors. */
export const ZERO_NPC_TEST_MODE =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('zeroNpcs') === '1'
export type TalkChoice = 'praise' | 'ask' | 'scold'
export type Gender = 'm' | 'f'
export type NpcVoice = { kind: NpcKind; gender: Gender; rate: number; distance?: number; pan?: number; position?: THREE.Vector3 }
export type CombatHit = { kind: 'spear' | 'slash' | 'melee'; position: THREE.Vector3; distance: number; pan?: number }
export type CombatDeath = { role: NpcKind | 'raider'; gender: Gender; rate: number; position: THREE.Vector3; distance: number; pan?: number }

export type RequestResolvedEvent = {
  npcName: string
  npcTitle: string
  kind: NpcKind
  requestId: string
  requestTitle: string
  outcome: 'approved' | 'declined'
  effect: RequestEffect | null
}

export type OfficialInitiativeEvent = {
  npcName: string
  npcTitle: string
  actionLabel: string
  effect: RequestEffect
}

export type TalkView = {
  name: string
  title: string
  kind: NpcKind
  gender: Gender
  persona: Persona
  mood: number
  line: string
  kneeling: boolean
  activity: string
  rumor: string | null
  memories: string[]
  squadName: string | null
  request: NpcRequest | null
  showRequest: boolean
}

export type TalkReply = {
  line: string
  mood: number
  activity?: string
  memories?: string[]
  decision?: string | null
  rumor?: string | null
  request?: NpcRequest | null
  showRequest?: boolean
  resolvedRequest?: {
    id: string
    title: string
    outcome: 'approved' | 'declined'
    effectSummary: string | null
  } | null
}

export type Npc = {
  group: THREE.Group
  /** Visual Actor 是否掛在 group；false 時 group 只保留邏輯代理與座標。 */
  visualActive: boolean
  kind: NpcKind
  name: string
  title: string
  gender: Gender
  voiceRate: number
  persona: Persona
  mood: number
  home: { x: number; z: number; r: number }
  target: THREE.Vector3
  wait: number
  speed: number
  phase: number
  bow: number
  kneel: number
  respect: number
  ignored: boolean
  body: THREE.Object3D
  arms: THREE.Object3D[]
  legs: THREE.Object3D[]
  weaponArm: THREE.Object3D | null
  weapon: THREE.Group | null
  offWeapon: THREE.Group | null
  sideSword: THREE.Group | null
  bowArrow: THREE.Mesh | null
  slashArc: THREE.Mesh | null
  torch: GuardTorchRig | null
  guardClass: GuardClass | null
  armorTier: ArmorTier | null
  loadout: GuardLoadout | null
  shieldBlock: boolean
  talking: boolean
  attackT: number
  hp: number
  inCombat: boolean
  isRebel: boolean
  rebelWeaponBonus: 0 | 3 | 4 | 5
  rebelWeaponKind: 'none' | 'club' | 'cleaver'
  rebelWeaponMesh: THREE.Group | null
  dead: boolean
  dying: number
  gone: boolean
  fallDir: -1 | 1
  fallRoll: number
  deathBaseY: number
  deathPose: DeathStartPose | null
  deathMats: THREE.Material[]
  regenT: number
  hpBarT: number
  lastHp: number
  hpBar: THREE.Group
  greetAt: number
  thought: string | null
  thoughtAge: number
  thoughtNext: number
  bubble: THREE.Sprite
  bubbleCtx: CanvasRenderingContext2D
  bubbleTex: THREE.CanvasTexture
  bubbleShown: string
  mind: NpcMind
  squadId: 'alpha' | 'beta' | 'beta-2' | 'gamma' | 'gamma-2' | 'gamma-3' | 'gamma-4' | 'gamma-5' | 'gamma-6' | 'delta' | null
  chatPartner: Npc | null
  chatTimer: number
  chatStage: 0 | 1 | 2
  pendingReply: string | null
  noticeJumpAt: number
  workDef: ProfessionWorkDef
  nextWorkAt: number
  working: boolean
  workLeft: number
  workPhase: number
  workPropRig: ProfessionPropRig | null
  lastPos: THREE.Vector3
  prevFrameX: number
  prevFrameZ: number
  velX: number
  velZ: number
  stuckT: number
  alertedThreat: CombatTarget | null
  selfDefenseThreat: Npc | null
  selfDefenseThoughtTargets: Npc[]
  alertTimer: number
  reportedByCommoner: boolean
  spottedRaider: CombatTarget | null
  reportGuard: Npc | null
  wallRoute: Point3[]
  wallPatrolIndex: number
  homeHouseId: OuterBuildingId
  activeBuildingId: OuterBuildingId | null
  buildingSpotActivity: string | null
  buildingFace: { x: number; z: number } | null
  buildingErrandLeft: number
  sleeping: boolean
  wantSleep: boolean
  commandMode:
    | 'none'
    | 'follow'
    | 'hold'
    | 'kneel'
    | 'sit'
    | 'crouch'
    | 'prone'
    | 'emote'
    | 'task'
    | 'self_execute'
    | 'attack'
    | 'flee_emperor'
    | 'run_circle'
  commandUntil: number
  commandEmote: 'none' | 'jump' | 'dance' | 'spin' | 'cheer' | 'bow' | 'laugh' | 'cry' | 'sing' | 'heal'
  commandEmoteLeft: number
  commandJumpY: number
  commandJumpVy: number
  commandCustomTask: string | null
  commandAttackTarget: CombatTarget | null
  commandSelfExecT: number
  commandCircleAngle: number
  commandCircleCenter: THREE.Vector3
  commandPolicy: 'tax_cut' | 'tax_raise' | 'relief' | 'repair' | 'recruit' | 'curb_corrupt' | 'security' | null
  orderActiveWhileTalking: boolean
  weaponHolster: BackWeaponHolster
  rangedNoFireT: number
  sideSwordHolster: BackWeaponHolster
  meleeMode: boolean
  gateRole: 'none' | 'left' | 'right'
  palaceGateSentryRole: 'none' | 'left' | 'right'
  gateSide: OuterGateSide | null
  outerGateSentrySide: OuterGateSide | null
  outerGateRepairSide: OuterGateSide | null
  gateDetourGoal: THREE.Vector3 | null
  gateDetourUntil: number
  gateDetourSign: -1 | 1
  emperorHitCount: number
  emperorHurtAt: number
  closedGateThinkAt: number
  isPalacePhalanxGuard: boolean
  palacePhalanxSlot: { x: number; z: number } | null
  wallDefenseEpoch: number
  wallDefenseAssigned: boolean
  wallDefenseSlotX: number | null
  wallDefenseStandDownEpoch: number
  gatePost: GatePost | null
  palaceAlertEpoch: number
  palaceAlertSlot: { x: number; z: number } | null
  /** Staggers civilian threat scans so a large peaceful crowd does not rescan every frame. */
  perceptionAt: number
  /** Stable phase used to distribute low-frequency perception work across frames. */
  perceptionPhase: number
  /** Stable phase used to distribute near/mid/far simulation updates across frames. */
  simulationPhase: number
  /** 思想／指令回應的最早再次顯示時間，避免同一 NPC 連續刷新泡泡。 */
  thoughtCooldownUntil: number
  /** 最近一次目標內容，用來阻止 0.1 秒內重複下達完全相同的行為。 */
  lastGoalKey: string
  lastGoalAssignedAt: number
  /** 卡住恢復的最早允許時間，避免每幀反覆清除對話、路線與工作狀態。 */
  recoveryCooldownUntil: number
}

type GatePost = {
  id: string
  label: string
  x: number
  z: number
  yaw: number
}

export type GuardSquad = {
  id: 'alpha' | 'beta' | 'beta-2' | 'gamma' | 'gamma-2' | 'gamma-3' | 'gamma-4' | 'gamma-5' | 'gamma-6' | 'delta'
  name: string
  leader: Npc | null
  members: Npc[]
  route: THREE.Vector3[]
  waypoint: number
  direction: 1 | -1
  pause: number
  heading: number
  lastOrderAt: number
  nextFormationThinkAt?: number
}

export type MapMarker = {
  x: number
  z: number
  faction: 'ally' | 'enemy' | 'player'
  /** 玩家面向相對於地圖正北的順時針角度，僅 player 標記使用。 */
  heading?: number
}

const PALACE_WALL_FORMATION_MAX = 2
const OUTER_WALL_FORMATION_MAX = 6
const FORMATION_MIN_MEMBERS = 3
const FORMATION_MAX_MEMBERS = 6
/** Peace-time probability that an available ranged guard is assigned to a wall patrol squad. */
export const RANGED_WALL_PATROL_CHANCE = 0.9

function isPalaceWallSquad(sq: GuardSquad): boolean {
  return sq.id === 'beta' || sq.id === 'beta-2'
}

function isOuterWallSquad(sq: GuardSquad): boolean {
  return sq.id === 'gamma' || sq.id === 'gamma-2' || sq.id === 'gamma-3' || sq.id === 'gamma-4' || sq.id === 'gamma-5' || sq.id === 'gamma-6'
}

type GatePostPlan = {
  id: string
  label: string
  centerX: number
  centerZ: number
  inwardX: number
  inwardZ: number
  yaw: number
  horizontal: boolean
}

const GATE_POST_PLANS: readonly GatePostPlan[] = [
  { id: 'inner-north', label: '內城北門', centerX: 0, centerZ: -26.8, inwardX: 0, inwardZ: 1, yaw: Math.PI, horizontal: true },
  { id: 'inner-south', label: '內城南門', centerX: 0, centerZ: 26.8, inwardX: 0, inwardZ: -1, yaw: 0, horizontal: true },
  { id: 'inner-east', label: '內城東門', centerX: 26.8, centerZ: 0, inwardX: -1, inwardZ: 0, yaw: Math.PI / 2, horizontal: false },
  { id: 'inner-west', label: '內城西門', centerX: -26.8, centerZ: 0, inwardX: 1, inwardZ: 0, yaw: -Math.PI / 2, horizontal: false },
  { id: 'outer-north', label: '外城北門', centerX: 0, centerZ: -120, inwardX: 0, inwardZ: 1, yaw: Math.PI, horizontal: true },
  { id: 'outer-south', label: '外城南門', centerX: 0, centerZ: 120, inwardX: 0, inwardZ: -1, yaw: 0, horizontal: true },
  { id: 'outer-east', label: '外城東門', centerX: 120, centerZ: 0, inwardX: -1, inwardZ: 0, yaw: Math.PI / 2, horizontal: false },
  { id: 'outer-west', label: '外城西門', centerX: -120, centerZ: 0, inwardX: 1, inwardZ: 0, yaw: -Math.PI / 2, horizontal: false },
]

/**
 * 皇宮遇襲時的門前集結位：以 7 欄、1.7m 橫向間距和 1.45m 縱深間距排隊。
 * 舊版 9 欄 × 0.9m 縱深會讓相鄰列的身體半徑互相推擠，最後全被推回同一個瓶頸。
 * 這些點仍在皇宮南門內側的可行走廣場，不改動南門實體碰撞或門扇狀態。
 */
function palaceAlertFormationSlot(index: number): { x: number; z: number } {
  const columns = 7
  const row = Math.floor(index / columns)
  const column = index % columns
  const columnsInRow = row < 7 ? columns : Math.max(1, Math.min(columns, 50 - row * columns))
  return {
    x: (column - (columnsInRow - 1) * 0.5) * 1.7,
    z: 5.0 + row * 1.45,
  }
}

/** A bandit who breaks in now and then; the guards deal with them. */
type Raider = {
  group: THREE.Group
  body: THREE.Group
  arms: THREE.Object3D[]
  legs: THREE.Object3D[]
  weapon: THREE.Group
  offWeapon: THREE.Group | null
  sideSword: THREE.Group | null
  bowArrow: THREE.Mesh | null
  slashArc: THREE.Mesh | null
  raiderClass: RaiderClass
  loadout: RaiderLoadout
  shieldBlock: boolean
  hp: number
  attackT: number
  inCombat: boolean
  regenT: number
  hpBarT: number
  lastHp: number
  hpBar: THREE.Group
  phase: number
  swing: number
  dying: number
  gone: boolean
  isRebel: boolean
  fallDir: -1 | 1
  fallRoll: number
  deathBaseY: number
  deathPose: DeathStartPose | null
  deathMats: THREE.Material[]
  fleeing: boolean
  robTarget: Npc | null
  robTimer: number
  entryPoint: { x: number; z: number }
  weaponHolster: BackWeaponHolster
  sideSwordHolster: BackWeaponHolster
  meleeMode: boolean
  isNomad: boolean
  nomadKind: NomadKind | null
  horseRig: MountedHorseRig | null
  skirmishDir: -1 | 1
  moveSpeed: number
  lastPos: THREE.Vector3
  stuckT: number
  detourGoal: THREE.Vector3 | null
  detourUntil: number
  /** 已穿過被攻破的外圍城門；之後不得再被送回外圍城門繞行。 */
  enteredOuterCity: boolean
  skirmishYaw: number
  skirmishHoldT: number
}

type Projectile = {
  mesh: THREE.Object3D
  kind: 'arrow' | 'bolt' | 'cannonball'
  faction: 'guard' | 'raider'
  shooterRaider: Raider | null
  pos: THREE.Vector3
  vel: THREE.Vector3
  gravity: number
  damage: number
  armorPierce: number
  target: CombatTarget | null
  age: number
  done: boolean
  active: boolean
}

type BloodParticle = {
  mesh: THREE.Mesh
  pos: THREE.Vector3
  vel: THREE.Vector3
  age: number
  life: number
  baseScale: number
  landed: boolean
  active: boolean
}

type CannonSmokePuff = {
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial
  baseX: number
  baseY: number
  baseZ: number
  driftX: number
  driftY: number
  driftZ: number
  baseScale: number
}

type CannonSpark = {
  mesh: THREE.Mesh
  material: THREE.MeshBasicMaterial
  vx: number
  vy: number
  vz: number
  baseScale: number
}

type CannonFireEffect = {
  root: THREE.Group
  flash: THREE.Mesh
  flashMaterial: THREE.MeshBasicMaterial
  sparks: CannonSpark[]
  smoke: CannonSmokePuff[]
  age: number
  active: boolean
  dirX: number
  dirZ: number
}

type CombatTarget = Raider | Npc

const ROBES: Record<NpcKind, string[]> = {
  official: ['#8f2620', '#2f4a6b', '#3f5a44', '#5b3d63', '#7a5a1e'],
  commoner: ['#8a7a63', '#6f7466', '#a08464', '#7d6a55', '#5f6b74'],
  guard: ['#3f4f63', '#4a4a52'],
}

const FEMALE_ROBES: Record<'official' | 'commoner', string[]> = {
  official: ['#b84a62', '#7e5388', '#4b7a75', '#c48554'],
  commoner: ['#c97b84', '#d6a06c', '#7aa392', '#9c7fa8', '#c46c5c'],
}

const FEMALE_SKIRTS: Record<'official' | 'commoner', string[]> = {
  official: ['#8f2c44', '#5d3768', '#335d58', '#995e32'],
  commoner: ['#e6c7b8', '#e8d8b0', '#c9ded2', '#d7cae0', '#e5b8ad'],
}

const SKIN = ['#e6c39a', '#d9b088', '#efcfa8']
const MAX_HP = 100
const GUARD_ATTACK = BASE_NPC_ATTACK + 6
const SPEAR_VS_MOUNTED_BONUS = 3
const GUARD_DEFENSE = 3
const RAIDER_ATTACK = BASE_NPC_ATTACK + 5
const REBEL_DEFENSE = 0
const HP_BAR_SHOW_SECONDS = 5
const HP_BAR_DISPLAY_DISTANCE = 70
/** Fixed effect-pool capacities. They are deliberately bounded so combat cannot grow arrays or trigger GC spikes. */
const PROJECTILE_POOL_SIZE = 128
const CANNONBALL_POOL_SIZE = 24
const BLOOD_PARTICLE_POOL_SIZE = 180
const CANNON_FIRE_EFFECT_POOL_SIZE = 16
const CANNON_SMOKE_PUFF_COUNT = 6
const CANNON_SPARK_COUNT = 14
const CANNON_MUZZLE_OFFSET = 1.7
const CANNON_FLASH_LIFE = 0.18
const CANNON_SMOKE_LIFE = 3
const CANNONBALL_DAMAGE = 80
const CANNONBALL_AOE_RADIUS = 2.8
const CANNON_FIRE_COOLDOWN = 7.5
const CANNON_OPERATOR_HOLD = 4.2
// 炮位設在外圍城門兩側的垛口；讓同一段城牆上巡邏的守軍有足夠距離前往接管。
const CANNON_NEARBY_DISTANCE = 18
const CANNON_ASSIGN_CHANCE_PER_SECOND = 0.42
const CANNON_OUTSIDE_DISTANCE = 116
// City 的炮架位於外牆外緣內縮約 0.54m；不可使用 ±123.17，否則目標會落在甲板外側。
const CANNON_EDGE = OUTER_WALL_DECK_OUTER - 0.54
const CANNON_POSITIONS: readonly { side: OuterGateSide; x: number; y: number; z: number }[] = [
  ...([-12, -9, 9, 12] as number[]).map(x => ({ side: 'north' as OuterGateSide, x, y: OUTER_WALL_DECK_Y + 0.70, z: -CANNON_EDGE })),
  ...([-12, -9, 9, 12] as number[]).map(x => ({ side: 'south' as OuterGateSide, x, y: OUTER_WALL_DECK_Y + 0.70, z: CANNON_EDGE })),
  ...([-12, -9, 9, 12] as number[]).map(z => ({ side: 'west' as OuterGateSide, x: -CANNON_EDGE, y: OUTER_WALL_DECK_Y + 0.70, z })),
  ...([-12, -9, 9, 12] as number[]).map(z => ({ side: 'east' as OuterGateSide, x: CANNON_EDGE, y: OUTER_WALL_DECK_Y + 0.70, z })),
]
export const EMPEROR_SWORD_DAMAGE = 22
export const EMPEROR_SWORD_RANGE = 3.5

const NAMES: Record<NpcKind, [string, string, Gender][]> = {
  official: [
    ['沈崇文', '太傅', 'm'],
    ['李元度', '尚書', 'm'],
    ['王維新', '侍郎', 'm'],
    ['張守節', '御史', 'm'],
    ['趙懷仁', '少卿', 'm'],
    ['陳婉如', '編修', 'f'],
    ['周慎行', '主簿', 'm'],
    ['吳邦彥', '參政', 'm'],
    ['鄭清和', '尚宮', 'f'],
    ['何文遠', '侍讀', 'm'],
    ['孫正己', '郎中', 'm'],
    ['許明誠', '女史', 'f'],
  ],
  guard: [
    ['趙武', '禁軍統領', 'm'],
    ['錢虎', '侍衛', 'm'],
    ['孫豹', '禁軍', 'm'],
    ['李鐵', '侍衛', 'm'],
    ['周勇', '禁軍', 'm'],
    ['吳剛', '侍衛', 'm'],
    ['鄭威', '禁軍', 'm'],
    ['王錚', '侍衛', 'm'],
    ['馮毅', '禁軍', 'm'],
    ['陳鋒', '侍衛', 'm'],
  ],
  commoner: [
    ['老陳', '賣餅的', 'm'],
    ['阿福', '腳夫', 'm'],
    ['張大娘', '織婦', 'f'],
    ['小翠', '茶攤', 'f'],
    ['王老丈', '菜農', 'm'],
    ['阿牛', '貨郎', 'm'],
    ['柳先生', '塾師', 'm'],
    ['何二', '鐵匠', 'm'],
    ['吳婆婆', '街坊', 'f'],
    ['陳小滿', '學童', 'f'],
    ['林小荷', '花農', 'f'],
  ],
}

const PERSONAS: Persona[] = ['忠直', '圓滑', '謹慎', '剛正', '貪心', '溫厚', '多疑']

/**
 * The spoken lines. Every entry has a recorded take (male, plus female where the role has women),
 * so the text above an NPC's head is exactly what the voice says.
 */
const LINES: Record<NpcKind, { greet: string; good: string; mid: string; bad: string; praise: string; scold: string; ask: string }> = {
  official: {
    greet: '臣恭迎聖駕，陛下萬安。',
    good: '朝局清明，臣心甚慰。',
    mid: '江南的帳目，還得再清一清。',
    bad: '賦稅太重，恐失民心。',
    praise: '臣不敢當，唯願以死報國。',
    scold: '臣知罪，請陛下責罰。',
    ask: '啟奏陛下，今歲風調雨順，府庫尚足。',
  },
  guard: {
    greet: '陛下萬歲！末將在此守衛。',
    good: '城防穩固，弟兄們爭氣。',
    mid: '夜裡風大，得勤巡幾趟。',
    bad: '軍餉又拖了，弟兄們有怨言。',
    praise: '謝陛下，末將萬死不辭。',
    scold: '末將知罪，這就去辦。',
    ask: '回陛下，南牆有些滲水，該修一修了。',
  },
  commoner: {
    greet: '小民叩見陛下，萬歲萬歲萬萬歲。',
    good: '託陛下的福，日子好過。',
    mid: '米價又漲了些。',
    bad: '米價高得嚇人，家裡快揭不開鍋了。',
    praise: '陛下恩典，小民叩謝。',
    scold: '小民該死，求陛下開恩。',
    ask: '回陛下，今年收成還過得去。',
  },
}

/** Thoughts nobody hears out loud: small asides that colour each mind without a voice-over. */
const ASIDES: Record<NpcKind, string[]> = {
  official: ['該上折子了。', '不知陛下今日召見誰？', '臣有話，卻不敢說。', '這樣下去，如何是好？'],
  guard: ['換班的時辰到了。', '兵器該磨了。', '弟兄們私下有怨言。'],
  commoner: ['該給孩兒添件衣裳。', '今日市集人真多。', '誰來管管我們？'],
}

const AFTER: Record<Persona, { praise: string; scold: string; ask: string }> = {
  忠直: { praise: '陛下信我，臣必鞠躬盡瘁。', scold: '臣領罪，日後更加勤勉。', ask: '陛下垂詢，臣敢不盡言。' },
  圓滑: { praise: '陛下厚愛，臣記在心裡。', scold: '陛下的話，臣記下了。', ask: '聖心如此，臣就放心了。' },
  謹慎: { praise: '恩重如山，臣惶恐。', scold: '臣當自省，不敢再錯。', ask: '臣有一言，容後細奏。' },
  剛正: { praise: '賞罰得當，臣心服。', scold: '臣雖受責，問心無愧。', ask: '陛下既問，臣據實以告。' },
  貪心: { praise: '這賞賜，夠不夠再添些？', scold: '這回真是虧了。', ask: '陛下問這個，是何用意？' },
  溫厚: { praise: '陛下如此待臣，臣感激。', scold: '是臣疏忽，這就去改。', ask: '陛下還問些什麼？' },
  多疑: { praise: '陛下謬讚，臣實惶恐。', scold: '陛下是否已不信臣了？', ask: '臣說的話，陛下信麼？' },
}

/**
 * A light-weight crowd of courtiers, guards and townsfolk. Each has arms, legs and a simple face,
 * strolls the courtyard, bows when the emperor comes near, and carries its own small "mind":
 * a personality, a mood, thoughts that surface above its head, and lines to say to the emperor.
 */
/** Minimum and maximum randomized check interval (seconds) for bandit invasions (3–10s). */
/** Minimum and maximum randomized check interval (seconds) for 50-bandit invasions (60–300s). */
export const BANDIT_INTERVAL_MIN_SEC = 60
export const BANDIT_INTERVAL_MAX_SEC = 300
/** Minimum and maximum randomized trigger probability (10%–90%) for 50-bandit invasions. */
export const BANDIT_CHANCE_MIN = 0.1
export const BANDIT_CHANCE_MAX = 0.9
/** Minimum and maximum randomized check interval (seconds) for commoner revolts (10–60s). */
export const REVOLT_INTERVAL_MIN_SEC = 10
export const REVOLT_INTERVAL_MAX_SEC = 60
/** Bandit siege wave size: 50 bandits storming straight for the Imperial City & South Gate. */
export const BANDIT_WAVE_COUNT = 50
export const BANDIT_SIEGE_TEST_COUNT = 50
/** Backwards-compatible aliases pointing to bandit interval bounds. */
export const RAID_INTERVAL_MIN_SEC = BANDIT_INTERVAL_MIN_SEC
export const RAID_INTERVAL_MAX_SEC = BANDIT_INTERVAL_MAX_SEC
/** Minimum and maximum randomized trigger probability (10%–100%) rolled on each check. */
export const RAID_CHANCE_MIN = 0.1
export const RAID_CHANCE_MAX = 1.0
/** Randomized 15–180 second interval for replacing fallen Imperial soldiers when the living garrison is below 50. */
export const GUARD_REINFORCEMENT_INTERVAL_MIN_SEC = 15
export const GUARD_REINFORCEMENT_INTERVAL_MAX_SEC = 180
/** Initial Imperial garrison size and the living-garrison reinforcement ceiling. */
export const INITIAL_GUARD_COUNT = 50
/** Default civilian and court population, including their automatic replenishment ceilings. */
export const INITIAL_OFFICIAL_COUNT = 10
export const INITIAL_COMMONER_COUNT = 30

const GUARD_REINFORCEMENT_CLASSES: readonly GuardClass[] = ['sword_shield', 'spearman', 'crossbow', 'archer']

export function randomGuardReinforcementInterval(rng: () => number = Math.random): number {
  return (
    GUARD_REINFORCEMENT_INTERVAL_MIN_SEC +
    rng() * (GUARD_REINFORCEMENT_INTERVAL_MAX_SEC - GUARD_REINFORCEMENT_INTERVAL_MIN_SEC)
  )
}

function randomGuardReinforcementClass(rng: () => number = Math.random): GuardClass {
  return GUARD_REINFORCEMENT_CLASSES[Math.floor(rng() * GUARD_REINFORCEMENT_CLASSES.length)]!
}

export function randomBanditInterval(rng: () => number = Math.random): number {
  return BANDIT_INTERVAL_MIN_SEC + rng() * (BANDIT_INTERVAL_MAX_SEC - BANDIT_INTERVAL_MIN_SEC)
}

export function randomBanditChance(rng: () => number = Math.random): number {
  return BANDIT_CHANCE_MIN + rng() * (BANDIT_CHANCE_MAX - BANDIT_CHANCE_MIN)
}

export function rollBanditTrigger(rng: () => number = Math.random): { chance: number; triggered: boolean } {
  const chance = randomBanditChance(rng)
  return { chance, triggered: rng() < chance }
}

export function randomRevoltInterval(rng: () => number = Math.random): number {
  return REVOLT_INTERVAL_MIN_SEC + rng() * (REVOLT_INTERVAL_MAX_SEC - REVOLT_INTERVAL_MIN_SEC)
}

export function randomRaidInterval(rng: () => number = Math.random): number {
  return randomBanditInterval(rng)
}

export function randomRaidChance(rng: () => number = Math.random): number {
  return RAID_CHANCE_MIN + rng() * (RAID_CHANCE_MAX - RAID_CHANCE_MIN)
}

export function rollRaidTrigger(rng: () => number = Math.random): { chance: number; triggered: boolean } {
  const chance = randomRaidChance(rng)
  return { chance, triggered: rng() < chance }
}

/** Low citizen mood makes revolt checks materially more dangerous than a contented city. */
export function randomMoraleRevoltChance(morale: number, rng: () => number = Math.random): number {
  const calm = THREE.MathUtils.clamp(morale, 0, 100) / 100
  const min = THREE.MathUtils.lerp(0.55, RAID_CHANCE_MIN, calm)
  const max = THREE.MathUtils.lerp(RAID_CHANCE_MAX, 0.25, calm)
  return min + rng() * Math.max(0, max - min)
}

export function rollMoraleRevoltTrigger(morale: number, rng: () => number = Math.random): { chance: number; triggered: boolean } {
  const chance = randomMoraleRevoltChance(morale, rng)
  return { chance, triggered: rng() < chance }
}

/** Probability that a citizen visiting a shop/workshop strikes up a conversation with the active shopkeeper inside. */
export const SHOP_VISIT_CHAT_CHANCE = 0.65

/** Probability that an inside archer or crossbowman climbs onto the South Gate wall to stand ready when the South Gate closes. */
export const CLOSED_GATE_WALL_RANGED_CHANCE = 0.6

/** Chance that a ranged soldier deliberately leads a moving target instead of aiming at its current position. */
export const RANGED_PREDICTIVE_AIM_CHANCE = 0.48

/** Minimum horizontal target speed required before a predictive shot is considered worthwhile. */
export const RANGED_PREDICTIVE_AIM_MIN_SPEED = 0.35

/** 皇宮南門上方與左右兩側城牆城垛的實際射擊 x 槽位（z = 27.65）。 */
export const SOUTH_GATE_RAMPART_SLOTS: readonly number[] = [
  -9.8, 9.8, 0.0, -1.45, 1.45, -4.4, 4.4, -7.8, 7.8, -11.8, 11.8, -13.8, 13.8,
]

const SOUTH_GATE_RAMPART_CENTER_SLOTS = new Set([0.0, -1.45, 1.45, -4.4, 4.4])
const SOUTH_GATE_RAMPART_LEFT_SLOTS = new Set([-7.8, -9.8, -11.8, -13.8])
const SOUTH_GATE_RAMPART_RIGHT_SLOTS = new Set([7.8, 9.8, 11.8, 13.8])

/** Rolls whether an inside archer or crossbowman takes up a high-ground South Gate wall defense post upon gate closure. */
export function rollClosedGateWallGarrison(rng: () => number = Math.random): boolean {
  return rng() < CLOSED_GATE_WALL_RANGED_CHANCE
}

/** 金鑾殿本體中心；直搗皇城的敵人最終必須攻擊這裡，而不是皇宮城門口。 */
export const IMPERIAL_PALACE_ASSAULT_GOAL = { x: 0, z: -14.8 } as const
/** 保留舊名稱給既有呼叫端使用，實際座標仍指向金鑾殿本體。 */
export const IMPERIAL_CITY_ASSAULT_GOAL = IMPERIAL_PALACE_ASSAULT_GOAL
/** Distance within which invading bandits spot and chase down citizens or guards along their path. */
export const RAIDER_SIGHT_RADIUS = 18
/** Forward vision cone half-angle (62° each side = 124° FOV) for invading bandits and nomads. */
export const RAIDER_VISION_HALF_ANGLE = (62 * Math.PI) / 180
/** Leash distance for continuing pursuit of an already-spotted victim before resuming the assault on the Imperial City. */
export const RAIDER_CHASE_LEASH = 24
/** Minimum center-to-center horizontal distance between any two living NPCs or raiders (prevents clipping/overlap). */
export const NPC_MIN_SEPARATION = 0.86

/**
 * Returns true when an invading bandit or nomad actually SEES the target within their forward vision cone
 * (when `raiderYaw` is provided) AND with unobstructed 3D line-of-sight past Outer Town buildings & Palace City Walls.
 */
export function canRaiderSpotTarget(
  rx: number,
  rz: number,
  tx: number,
  tz: number,
  maxDist = RAIDER_SIGHT_RADIUS,
  ry = 0,
  ty = 0,
  raiderYaw?: number,
  halfAngle = RAIDER_VISION_HALF_ANGLE,
): boolean {
  const d = Math.hypot(tx - rx, tz - rz)
  if (d > maxDist) return false
  if (raiderYaw !== undefined && d > 0.001) {
    const fx = Math.sin(raiderYaw)
    const fz = Math.cos(raiderYaw)
    const dot = ((tx - rx) * fx + (tz - rz) * fz) / d
    if (dot < Math.cos(halfAngle)) return false
  }
  if (isRangedSightBlocked(rx, ry + 1.35, rz, tx, ty + 1.35, tz)) return false
  const rIn = Math.abs(rx) < 25.5 && rz > -24.5 && rz < 25.5
  const tIn = Math.abs(tx) < 25.5 && tz > -24.5 && tz < 25.5
  if (rIn === tIn) return true
  // Across the South Gate archway both sides can spot each other clearly!
  return Math.abs(rx) < 6.5 && Math.abs(tx) < 6.5 && rz > 14 && rz < 38 && tz > 14 && tz < 38
}

const SHOP_VISIT_DIALOGUES: Partial<Record<OuterBuildingId, [string, string][]>> = {
  blacksmith: [
    ['師傅，這把農具刃口鈍了，勞煩回火修打一下！', '好說！爐火正旺，待會兒替你打得鋒利耐用！'],
    ['鐵匠大哥，想訂打兩副結實門栓，幾日可取？', '客官放心，今兒傍晚前便能鍛好交給您！'],
  ],
  academy_outer: [
    ['先生安好，特來請教幾句經義文章！', '有心向學甚好，且坐下聽老夫細細講解！'],
    ['先生，近來學堂招收蒙童可還有名額？', '有空位！明早帶孩子來拜師習字便是。'],
  ],
  bakery: [
    ['掌櫃的，來兩張剛出爐的胡麻燒餅，要酥脆些的！', '熱騰騰剛出爐呢！客官拿好，慢用！'],
    ['老遠就聞見芝麻香，今兒燒餅賣得挺快呀！', '托陛下洪福，街坊愛吃，這鍋馬上又好了！'],
  ],
  teahouse: [
    ['掌櫃的，沏一壺明前春茶，順道聊聊街坊近況！', '客官裡邊請！滾熱清茶這就上來，今日城裡可熱鬧了！'],
    ['走乏了，來碗清茶解渴歇歇腳！', '好嘞！新採的茶葉正香，您慢品！'],
  ],
  general_store: [
    ['掌櫃的，家裡針線油鹽快見底了，挑些好貨給我！', '咱家南北百貨樣樣齊全，童叟無欺，您隨意挑！'],
    ['今兒可有新到的貨色？想替家裡置辦些日用品。', '剛到一批細瓷與香料，客官快瞧瞧合不合心意！'],
  ],
  granary_outer: [
    ['大哥，今兒新米成色如何？我想糴兩斗帶回家！', '今早剛入庫的飽滿新米，這就替你過磅裝袋！'],
    ['糧棧裡米袋堆得真滿，今年收成看來不賴！', '可不是嘛！糧價穩當，大夥兒都能安心吃飽飯。'],
  ],
  farmhouse: [
    ['老哥，今早剛摘的青菜可還水靈？給我稱兩把！', '還帶著晨露呢！挑這兩把最嫩的，保準脆甜！'],
    ['這批時蔬看著真新鮮，都是自家菜圃種的吧？', '沒錯！天沒亮就下地採的，街坊吃了都說好！'],
  ],
  weaving_house: [
    ['娘子，這匹新織的雲錦真亮堂，替我量個兩尺！', '客官好眼力！這段緞子針腳最細，這就替您裁好！'],
    ['織坊裡梭聲清脆，這花色做春衫肯定好看！', '多謝誇獎！若要配繡線我也能一併替您挑好。'],
  ],
  flower_house: [
    ['花匠師傅，這盆牡丹開得真豔，搬回家好養嗎？', '只要見陽勤澆水，花期能撐好久，給您挑最壯實這盆！'],
    ['滿屋子都是花香，想買束海棠擺廳堂裡！', '這幾枝剛修好枝葉，帶回去滿屋生香！'],
  ],
}

export type BoundaryEdge = 'north' | 'south' | 'east' | 'west'

export type BoundaryEntry = {
  edge: BoundaryEdge
  label: string
  x: number
  z: number
  inwardX: number
  inwardZ: number
  tangentX: number
  tangentZ: number
}

/** Picks a uniformly random entry location along the 4 playable world perimeter borders (N/S/E/W). */
export function pickRandomBoundaryEntry(rng: () => number = Math.random): BoundaryEntry {
  const edgeDist = WORLD_BOUND - 4
  const span = WORLD_BOUND - 14
  const along = (rng() * 2 - 1) * span
  const idx = Math.min(3, Math.floor(rng() * 4))
  if (idx === 0) {
    return { edge: 'north', label: '北方邊界', x: along, z: -edgeDist, inwardX: 0, inwardZ: 1, tangentX: 1, tangentZ: 0 }
  }
  if (idx === 1) {
    return { edge: 'south', label: '南方邊界', x: along, z: edgeDist, inwardX: 0, inwardZ: -1, tangentX: 1, tangentZ: 0 }
  }
  if (idx === 2) {
    return { edge: 'east', label: '東方邊界', x: edgeDist, z: along, inwardX: -1, inwardZ: 0, tangentX: 0, tangentZ: 1 }
  }
  return { edge: 'west', label: '西方邊界', x: -edgeDist, z: along, inwardX: 1, inwardZ: 0, tangentX: 0, tangentZ: 1 }
}

/** Peace-time formation loop that stays on all four outer ramparts. */
const OUTER_WALL_FORMATION_ROUTE: readonly Point3[] = (() => {
  const startStair = OUTER_WALL_STAIRS[3]!
  const descentStair = OUTER_WALL_STAIRS[0]!
  // Keep the patrol centre 0.6m inside the nominal ring midpoint. The tower
  // corner collider expands by the NPC radius, and exact 120m corner targets
  // can otherwise resolve to x/z≈119.75 and stop the tangent sweep.
  const deckMid = OUTER_WALL_DECK_INNER + 1.4
  // Patrol on the middle of the 4m-wide deck instead of the wallPoint seam.
  const start = startStair.axis === 'x'
    ? { x: startStair.wallPoint.x, z: Math.sign(startStair.wallPoint.z || 1) * deckMid }
    : { x: Math.sign(startStair.wallPoint.x || 1) * deckMid, z: startStair.wallPoint.z }
  const route: Point3[] = []
  const append = (points: readonly Point3[]) => {
    for (const point of points) {
      const previous = route[route.length - 1]
      if (previous && Math.hypot(previous.x - point.x, previous.z - point.z) < 0.05 && Math.abs(previous.y - point.y) < 0.05) continue
      route.push({ ...point })
    }
  }

  // Start on the deck so the initial seeded outer squad is immediately visible.
  // Use a fixed clockwise graph rather than repeatedly asking for the nearest
  // corner/stair. Every edge is on the 120m deck centreline and every corner
  // is visited exactly once, so a squad cannot change its intended stair when
  // it reaches a landing or a wall turn.
  const deckStops: readonly { x: number; z: number }[] = [
    // South wall: west stair -> east stair.
    { x: -20.9, z: deckMid }, { x: 20.9, z: deckMid },
    // South-east tower and east wall: east-south stair -> east-north stair.
    { x: deckMid, z: deckMid }, { x: deckMid, z: 20.9 }, { x: deckMid, z: -20.9 }, { x: deckMid, z: -deckMid },
    // North-east tower and north wall: east-north stair -> west-north stair.
    { x: 20.9, z: -deckMid }, { x: -20.9, z: -deckMid },
    // North-west tower and west wall: west-north stair -> west-south stair.
    { x: -deckMid, z: -deckMid }, { x: -deckMid, z: -20.9 }, { x: -deckMid, z: 20.9 }, { x: -deckMid, z: deckMid }, { x: -20.9, z: deckMid },
  ]
  append(deckStops.map(point => ({ ...point, y: OUTER_WALL_DECK_Y })))
  // The north-west stair is the single controlled descent. Skip its inner
  // wallPoint as a physical stop: that coordinate is the landing seam, not a
  // valid NPC centre when approached from the deck. The deck-to-top transition
  // is handled by the guarded topPoint handoff in stepToward.
  // The last deck stop is on the south-west side. Use an explicit east-side
  // approach before the north-west descent so the shortest-path tie cannot
  // send the NPC onto the collision-sensitive west wall tangent.
  append([
    { x: deckMid, y: OUTER_WALL_DECK_Y, z: deckMid },
    { x: deckMid, y: OUTER_WALL_DECK_Y, z: -deckMid },
    { x: descentStair.wallPoint.x, y: OUTER_WALL_DECK_Y, z: -deckMid },
  ])
  // Do not finish the descent on the exact rail-end centre point: that point
  // is visually open but its full NPC-radius sweep can touch both rail ends
  // during a diagonal handoff.  Finish one clear step beyond the rail, then
  // route to the gate mouths below.
  const descentSafeGround = descentStair.axis === 'x'
    ? { x: descentStair.entryPoint.x - Math.sign(descentStair.entryPoint.x || 1) * 0.86, y: 0, z: descentStair.entryPoint.z - Math.sign(descentStair.entryPoint.z || 1) * 1.65 }
    : { x: descentStair.entryPoint.x - Math.sign(descentStair.entryPoint.x || 1) * 1.65, y: 0, z: descentStair.entryPoint.z - Math.sign(descentStair.entryPoint.z || 1) * 0.86 }
  append(planStairDescent(descentStair).slice(1, -1))
  append([descentSafeGround])
  // The two selected stairs are deliberately different: after descending at
  // the north gate, leave through the open north gate, travel around the
  // outside of the fortification, and re-enter through the south gate before
  // climbing the south stair. Never ask the ground mover to cross the solid
  // outer wall and the Palace wall directly from one gate mouth to the other.
  append([
    { x: -1.8, y: 0, z: -110 },
    { x: -1.8, y: 0, z: -126 },
    { x: -126, y: 0, z: -126 },
    { x: -126, y: 0, z: 126 },
    { x: 1.8, y: 0, z: 126 },
    { x: 1.8, y: 0, z: 110 },
    { x: 0, y: 0, z: 116 },
    // Square up with the south-west stair mouth before entering its first
    // tread; the diagonal from the gate centre otherwise clips the two
    // ground-level newel posts at the NPC radius.
    { x: -3.0, y: 0, z: 113.1 },
  ])
  // The descent route ends at ground entry. The next loop segment explicitly
  // climbs the start stair again, so this is a real up/down patrol cycle.
  append(planStairAscent(startStair))
  append([{ x: start.x, y: OUTER_WALL_DECK_Y, z: start.z }])
  return route
})()

function outerWallDeckCenter(stair: (typeof OUTER_WALL_STAIRS)[number]): Point3 {
  const deckMid = (OUTER_WALL_DECK_INNER + OUTER_WALL_DECK_OUTER) * 0.5
  return stair.axis === 'x'
    ? { x: stair.wallPoint.x, y: OUTER_WALL_DECK_Y, z: Math.sign(stair.wallPoint.z || 1) * deckMid }
    : { x: Math.sign(stair.wallPoint.x || 1) * deckMid, y: OUTER_WALL_DECK_Y, z: stair.wallPoint.z }
}

// The rendered landing ends at 117.9m while the walkable deck starts at 118m.
// Give NPCs one unambiguous center point just inside the deck before sending
// them to the deck midpoint; this avoids a radius-sized collision ambiguity at
// the landing/deck seam when a frame crosses both surfaces at once.
function outerWallDeckConnectorPoint(stair: (typeof OUTER_WALL_STAIRS)[number]): Point3 {
  // The wall face ends at 117.9m and the deck begins at 118m. 0.55m put the
  // NPC centre beyond the connector's radius-expanded opening, so the wall
  // masonry collider became an unavoidable invisible stop on every ascent.
  // Keep the centre just inside the 117.9 -> 118.0 hand-off while already
  // satisfying the deck surface sample for a 0.32m NPC body.
  const seamClearance = 0.22
  return stair.axis === 'x'
    ? { x: stair.wallPoint.x, y: OUTER_WALL_DECK_Y, z: Math.sign(stair.wallPoint.z || 1) * (OUTER_WALL_DECK_INNER + seamClearance) }
    : { x: Math.sign(stair.wallPoint.x || 1) * (OUTER_WALL_DECK_INNER + seamClearance), y: OUTER_WALL_DECK_Y, z: stair.wallPoint.z }
}

function nearestStairForGoal(x: number, z: number, targetY: number) {
  if (targetY >= OUTER_WALL_DECK_Y - 0.6) {
    return OUTER_WALL_STAIRS.reduce((best, stair) => {
      const bestDist = Math.hypot(best.entryPoint.x - x, best.entryPoint.z - z)
      const stairDist = Math.hypot(stair.entryPoint.x - x, stair.entryPoint.z - z)
      return stairDist < bestDist ? stair : best
    }, OUTER_WALL_STAIRS[0]!)
  }
  return nearestWallStair(x, z, false)
}

/**
 * A patrol route already names the stair it intends to use through one of the
 * stair's canonical points. Prefer that identity over a fresh nearest-stair
 * query: at a landing/corner, two stairs can be almost equally close and a
 * frame-to-frame switch makes an NPC walk back and forth.
 */
function stairForNavigationTarget(target: THREE.Vector3) {
  const stairs = [...WALL_STAIRS, ...OUTER_WALL_STAIRS]
  for (const stair of stairs) {
    const points = [stair.entryPoint, stair.topPoint, stair.wallPoint]
    for (const point of points) {
      if (Math.abs(target.y - point.y) > 0.8) continue
      if (Math.hypot(target.x - point.x, target.z - point.z) <= 0.55) return stair
    }
  }
  return null
}

export class Crowd {
  readonly group = new THREE.Group()
  private npcs: Npc[] = []
  /**
   * Worker 只計算 NPC／敵人的水平分離候選；實際地形合法性仍由主執行緒
   * 的 stepGroundedPosition 校正，保留外圍城牆、樓梯與城門行為。
   */
  private readonly simulationWorkers = new SimulationWorkerPool()
  /** 每個實體 4 個輸入欄位 + 2 個輸出校正欄位；1024 內維持 Worker 路徑。 */
  private separationBuffer = new ArrayBuffer(1024 * 6 * Float32Array.BYTES_PER_ELEMENT)
  private separationBufferCapacity = 1024
  private readonly tmp = new THREE.Vector3()
  private readonly renderDistancePos = new THREE.Vector3()
  private readonly projectileStart = new THREE.Vector3()
  private readonly projectileEnd = new THREE.Vector3()
  private readonly projectileVelocity = new THREE.Vector3()
  /** NPC 主迴圈共用的目標向量；只在同步呼叫 stepToward 前使用，避免每幀配置。 */
  private readonly npcMoveTarget = new THREE.Vector3()
  private readonly npcFollowTarget = new THREE.Vector3()
  private readonly npcPalaceTarget = new THREE.Vector3()
  /** Raider 南門攻城共用暫存，避免攻門行為在每幀建立新 Vector3。 */
  private readonly southGateApproach = new THREE.Vector3(0, 0, SOUTH_GATE_Z + 4.8)
  private readonly southGateHitPosition = new THREE.Vector3()
  /** NPC 分離階段重用引用陣列，不保存已死亡實體。 */
  private readonly separationBodies: THREE.Vector3[] = []
  private readonly separationAnchored: boolean[] = []
  private readonly aiScheduler = new NpcAiScheduler()
  private readonly npcSpatialGrid = new SpatialGrid<Npc>(
    npc => npc.group.position.x,
    npc => npc.group.position.z,
    { minX: -160, minZ: -160, maxX: 160, maxZ: 160, cellSize: 12, capacity: 1024 },
  )
  /** separation fallback 與感知共用有界鄰居策略，絕不掃描所有配對。 */
  private readonly separationGrid = new SpatialGrid<THREE.Vector3>(
    body => body.x,
    body => body.z,
    { minX: -160, minZ: -160, maxX: 160, maxZ: 160, cellSize: 2.5, capacity: 1024 },
  )
  /** 敵對目標感知格網，避免每名守衛逐一掃描所有強盜與叛民。 */
  private readonly threatSpatialGrid = new SpatialGrid<CombatTarget>(
    target => target.group.position.x,
    target => target.group.position.z,
    { minX: -160, minZ: -160, maxX: 160, maxZ: 160, cellSize: 16, capacity: 256 },
  )
  private readonly threatCandidates: CombatTarget[] = []
  private readonly profiler = createPerformanceProfiler()
  /** Short-lived per-actor steering memory prevents a blocked NPC from flipping left/right every frame. */
  private readonly navigationMemory = new WeakMap<THREE.Vector3, {
    targetKey: string
    dx: number
    dz: number
    ttl: number
  }>()
  /** Stable identity keys keep pursuit steering memory alive while a hostile target moves every frame. */
  private readonly combatNavigationIds = new WeakMap<object, number>()
  private nextCombatNavigationId = 1
  /** Actor roots hidden by the previous render-distance pass. Avoid traversing every mesh per frame. */
  private readonly culledActorRoots: THREE.Object3D[] = []
  private readonly spawnSeq: Record<NpcKind, number> = { official: 0, guard: 0, commoner: 0 }
  /** 空間查詢允許 100ms 的快取；實際地面碰撞仍保留精確校正。 */
  private spatialGridNextRefreshAt = 0
  private talker: Npc | null = null
  private clock = 0
  private gatePostDeploymentDone = false
  private hpBarFaceT = 0
  /** 全域思想泡泡節流窗；事件仍可執行，但視覺／文字回饋不會同幀爆量。 */
  private thoughtWindowAt = 0
  private thoughtWindowCount = 0
  private emperorPos: THREE.Vector3 | null = null
  /** Called whenever an NPC says something out loud. */
  speak: ((text: string, npc: Npc, channel: 'thought' | 'talk') => void) | null = null
  /** Called when something worth telling the emperor happens (a raid, a victory). */
  announce: ((text: string, tone: 'good' | 'bad') => void) | null = null
  /** Called whenever melee weapons collide in combat. */
  onWeaponHit: ((hit: CombatHit) => void) | null = null
  /** 外圍城牆火炮開火時通知 Game 播放空間化音效。 */
  onCannonFire: ((event: { position: THREE.Vector3; side: OuterGateSide; target: CombatTarget }) => void) | null = null
  /** Called exactly once when any guard, commoner, official, or raider dies. */
  onDeath: ((death: CombatDeath) => void) | null = null
  /** Called whenever the Emperor resolves or declines an NPC's request through conversation. */
  onRequestResolved: ((event: RequestResolvedEvent) => void) | null = null
  /** Called when an active conversation is invalidated by NPC death, removal, or distance. */
  onTalkEnded: (() => void) | null = null
  /** Called when an official independently completes a constructive civic task for the realm. */
  onOfficialInitiative: ((event: OfficialInitiativeEvent) => void) | null = null
  /** Called immediately when the 1500-HP Imperial Palace falls to 0 HP (declares game-over defeat). */
  onPalaceDestroyed: (() => void) | null = null
  /** Raids only happen while the emperor is actually out walking the city. */
  raidsEnabled = false
  /** Keyboard-triggered invasion tests intentionally bypass the normal invasion toggle. */
  testInvasionMode = false
  /** Synced from City day/night state for vision/hearing ranges and night guard torches. */
  isNight = false
  lanternStrength = 0
  private lastSpeakAt = -99
  private raiders: Raider[] = []
  private rebelNpcs: Npc[] = []
  private readonly projectiles: Projectile[] = []
  private readonly cannonOperator = new Map<OuterGateSide, { npc: Npc; until: number }>()
  private readonly cannonCooldown = new WeakMap<Npc, number>()
  private readonly outerGateBreachHandled: Record<OuterGateSide, boolean> = { north: false, south: false, east: false, west: false }
  private readonly outerGateRepairs: Record<OuterGateSide, { npc: Npc | null; progress: number }> = {
    north: { npc: null, progress: 0 },
    south: { npc: null, progress: 0 },
    east: { npc: null, progress: 0 },
    west: { npc: null, progress: 0 },
  }
  private activeProjectileCount = 0
  private readonly bloodParticles: BloodParticle[] = []
  private activeBloodParticleCount = 0
  private readonly bloodGeo = new THREE.SphereGeometry(0.056, 6, 5)
  private readonly cannonFireEffects: CannonFireEffect[] = []
  private activeCannonFireEffectCount = 0
  private readonly cannonFlashGeo = new THREE.ConeGeometry(0.42, 0.92, 8)
  private readonly cannonSparkGeo = new THREE.SphereGeometry(0.055, 5, 4)
  private readonly cannonSmokeGeo = new THREE.SphereGeometry(0.36, 8, 6)
  /** 實心黑色砲彈；幾何與材質全池共用，射擊時只重設位置與速度。 */
  private readonly cannonballGeo = new THREE.SphereGeometry(0.18, 10, 8)
  private readonly cannonballMat = new THREE.MeshStandardMaterial({ color: '#050505', roughness: 0.82, metalness: 0.12 })
  private readonly bloodMats = [
    new THREE.MeshBasicMaterial({ color: '#c41616', transparent: true, opacity: 0.94 }),
    new THREE.MeshBasicMaterial({ color: '#8f0d0d', transparent: true, opacity: 0.9 }),
  ]
  totalBloodSplashes = 0
  private nextGuardIndex = 100
  private readonly outerGateOperators: Record<OuterGateSide, { left: Npc | null; right: Npc | null }> = {
    north: { left: null, right: null },
    south: { left: null, right: null },
    east: { left: null, right: null },
    west: { left: null, right: null },
  }
  private readonly outerGateSentries: Record<OuterGateSide, Npc[]> = {
    north: [],
    south: [],
    east: [],
    west: [],
  }
  private southGate: {
    mode: SouthGateMode
    hp: number
    maxHp: number
    closeProgress: number
    hpBarT: number
    hitShake: number
    calmTimer: number
    orderOverride: 'close' | 'open' | null
    emperorOpenedByKey: boolean
    emperorOpenedSide: 'inside' | 'outside'
    emperorOpenElapsed: number
    leftOperator: Npc | null
    rightOperator: Npc | null
    alertedClose: boolean
    palaceSpearDeployed: boolean
    closureEpoch: number
  } = {
    mode: 'open',
    hp: SOUTH_GATE_MAX_HP,
    maxHp: SOUTH_GATE_MAX_HP,
    closeProgress: 0,
    hpBarT: 0,
    hitShake: 0,
    calmTimer: 0,
    orderOverride: null,
    emperorOpenedByKey: false,
    emperorOpenedSide: 'outside',
    emperorOpenElapsed: 0,
    leftOperator: null,
    rightOperator: null,
    alertedClose: false,
    palaceSpearDeployed: false,
    closureEpoch: 0,
  }
  private palace: {
    hp: number
    maxHp: number
    hpBarT: number
    hitShake: number
    destroyed: boolean
    warnedFirst: boolean
    warned1000: boolean
    warned500: boolean
    alertUntil: number
    alertEpoch: number
  } = {
    hp: PALACE_MAX_HP,
    maxHp: PALACE_MAX_HP,
    hpBarT: 0,
    hitShake: 0,
    destroyed: false,
    warnedFirst: false,
    warned1000: false,
    warned500: false,
    alertUntil: 0,
    alertEpoch: 0,
  }
  private banditNext = randomBanditInterval()
  private revoltNext = randomRevoltInterval()
  private nomadNext = randomNomadInterval()
  private banditWaveActive = false
  private revoltWaveActive = false
  private nomadWaveActive = false
  lastBanditChance = 0
  lastRevoltChance = 0
  lastNomadChance = 0
  private raiding = false
  private raidRevolt = false
  private commonerNext = 10
  private guardReinforcementNext = randomGuardReinforcementInterval()
  private listenerPos: THREE.Vector3 | null = null
  private city: CitySnapshot = { ...DEFAULT_CITY_SNAPSHOT }
  private cityStateSource: GameState | null = null
  private cityStateTax = Number.NaN
  private cityStateMorale = Number.NaN
  private cityStateArmy = Number.NaN
  private cityStateCulture = Number.NaN
  private cityStateCourt = Number.NaN
  private cityStateGold = Number.NaN
  private cityStateSeason = Number.NaN
  private cityStateRaiding = false
  private cityStateRaidRevolt = false
  private readonly corpsePositions: THREE.Vector3[] = []
  private squadSyncT = 0
  private squads: GuardSquad[] = [
    {
      id: 'alpha',
      name: '皇宮大門禁軍聯隊',
      leader: null,
      members: [],
      route: [
        new THREE.Vector3(-10.5, 0, 4.5),
        new THREE.Vector3(-5.6, 0, 3.0),
        new THREE.Vector3(0, 0, 21.6),
        new THREE.Vector3(0, 0, 31.0),
        new THREE.Vector3(0, 0, 21.6),
        new THREE.Vector3(9.4, 0, 6.2),
        new THREE.Vector3(5.8, 0, 2.8),
      ],
      waypoint: 0,
      direction: 1,
      pause: 1.2,
      heading: 0,
      lastOrderAt: -99,
    },
    {
      id: 'beta',
      name: '城牆巡防聯隊',
      leader: null,
      members: [],
      // True 3D rampart patrol: climbs the South-West staircase, marches across the South Gate Pavilion
      // & all 4 city wall ramparts at y = WALL_DECK_Y, and descends the West staircase!
      route: WALL_PATROL_ROUTE.map(p => new THREE.Vector3(p.x, p.y, p.z)),
      waypoint: 4,
      direction: 1,
      pause: 1.5,
      heading: 0,
      lastOrderAt: -99,
    },
    {
      id: 'gamma',
      name: '外圍城牆巡防聯隊',
      leader: null,
      members: [],
      route: OUTER_WALL_FORMATION_ROUTE.map(p => new THREE.Vector3(p.x, p.y, p.z)),
      waypoint: 0,
      direction: 1,
      pause: 1.4,
      heading: 0,
      lastOrderAt: -99,
    },
    {
      id: 'delta',
      name: '西倉護衛聯隊',
      leader: null,
      members: [],
      route: [
        new THREE.Vector3(-15.5, 0, 17.2),
        new THREE.Vector3(-17.2, 0, 6.5),
        new THREE.Vector3(-17.6, 0, -9.0),
        new THREE.Vector3(-18.0, 0, -17.0),
        new THREE.Vector3(-17.2, 0, -2.0),
        new THREE.Vector3(-10.5, 0, 11.0),
      ],
      waypoint: 0,
      direction: 1,
      pause: 1.4,
      heading: 0,
      lastOrderAt: -99,
    },
  ]

  constructor() {
    // Keep wall formations explicit: at most two patrol teams on the Palace
    // wall and six on the outer rampart. They share the proven collision-safe
    // routes but begin at different waypoints so they spread out naturally.
    const palaceBase = this.squads.find(sq => sq.id === 'beta')!
    for (let i = 2; i <= PALACE_WALL_FORMATION_MAX; i += 1) {
      this.squads.push({
        ...palaceBase,
        id: 'beta-2',
        name: '皇宮城牆巡防二隊',
        leader: null,
        members: [],
        route: palaceBase.route.map(point => point.clone()),
        waypoint: (palaceBase.waypoint + Math.floor(palaceBase.route.length / 2)) % palaceBase.route.length,
        nextFormationThinkAt: 12 + Math.random() * 12,
      })
    }
    const outerBase = this.squads.find(sq => sq.id === 'gamma')!
    const outerIds: GuardSquad['id'][] = ['gamma-2', 'gamma-3', 'gamma-4', 'gamma-5', 'gamma-6']
    outerIds.slice(0, OUTER_WALL_FORMATION_MAX - 1).forEach((id, index) => {
      this.squads.push({
        ...outerBase,
        id,
        name: `外圍城牆巡防${index + 2}隊`,
        leader: null,
        members: [],
        route: outerBase.route.map(point => point.clone()),
        waypoint: (outerBase.waypoint + Math.floor((index + 1) * outerBase.route.length / OUTER_WALL_FORMATION_MAX)) % outerBase.route.length,
        nextFormationThinkAt: 10 + Math.random() * 16,
      })
    })
    setSouthGateBlocking(false)
    this.initializeEffectPools()
    if (ZERO_NPC_TEST_MODE) return
    this.spawn('official', INITIAL_OFFICIAL_COUNT, 4, 7, 6)
    this.spawnAtRandom('guard', INITIAL_GUARD_COUNT)
    this.spawnAtRandom('commoner', INITIAL_COMMONER_COUNT)
    this.reconcileGuardSquads()
    this.seedInitialWallPatrol()
    this.seedOuterTownLife()
  }

  /** Creates all transient combat visuals once; runtime activation only resets fields and transforms. */
  private initializeEffectPools(): void {
    for (let i = 0; i < PROJECTILE_POOL_SIZE; i += 1) {
      const kind: 'arrow' | 'bolt' = i % 4 === 0 ? 'bolt' : 'arrow'
      const mesh = buildProjectileMesh(kind)
      mesh.visible = false
      this.group.add(mesh)
      this.projectiles.push({
        mesh,
        kind,
        faction: 'guard',
        shooterRaider: null,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        gravity: 0,
        damage: 0,
        armorPierce: 0,
        target: null,
        age: 0,
        done: true,
        active: false,
      })
    }
    for (let i = 0; i < CANNONBALL_POOL_SIZE; i += 1) {
      const mesh = new THREE.Mesh(this.cannonballGeo, this.cannonballMat)
      mesh.visible = false
      this.group.add(mesh)
      this.projectiles.push({
        mesh,
        kind: 'cannonball',
        faction: 'guard',
        shooterRaider: null,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        gravity: 0,
        damage: 0,
        armorPierce: 0,
        target: null,
        age: 0,
        done: true,
        active: false,
      })
    }
    for (let i = 0; i < BLOOD_PARTICLE_POOL_SIZE; i += 1) {
      const mesh = new THREE.Mesh(this.bloodGeo, this.bloodMats[i % this.bloodMats.length]!)
      mesh.visible = false
      this.group.add(mesh)
      this.bloodParticles.push({
        mesh,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        life: 0,
        baseScale: 1,
        landed: false,
        active: false,
      })
    }
    for (let i = 0; i < CANNON_FIRE_EFFECT_POOL_SIZE; i += 1) {
      const root = new THREE.Group()
      root.name = `外圍火炮發射特效${i + 1}`
      root.visible = false
      const flashMaterial = new THREE.MeshBasicMaterial({
        color: '#ff9d32',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      })
      const flash = new THREE.Mesh(this.cannonFlashGeo, flashMaterial)
      flash.rotation.x = Math.PI / 2
      flash.position.z = 0.46
      root.add(flash)
      const sparks: CannonSpark[] = []
      for (let sparkIndex = 0; sparkIndex < CANNON_SPARK_COUNT; sparkIndex += 1) {
        const material = new THREE.MeshBasicMaterial({
          // 火炮火花使用白熱核心與高亮金黃色外層，夜間亮度高於火把。
          color: sparkIndex % 3 === 0 ? '#fffde1' : '#ffd05a',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        })
        const mesh = new THREE.Mesh(this.cannonSparkGeo, material)
        mesh.visible = false
        root.add(mesh)
        const spread = (sparkIndex % 7 - 3) * 0.16
        sparks.push({
          mesh,
          material,
          vx: spread,
          vy: 0.5 + (sparkIndex % 5) * 0.13,
          vz: 2.0 + (sparkIndex % 4) * 0.42,
          baseScale: 0.72 + (sparkIndex % 3) * 0.16,
        })
      }
      const smoke: CannonSmokePuff[] = []
      for (let puffIndex = 0; puffIndex < CANNON_SMOKE_PUFF_COUNT; puffIndex += 1) {
        const material = new THREE.MeshBasicMaterial({
          color: puffIndex % 2 === 0 ? '#4b4740' : '#69635a',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          fog: true,
        })
        const mesh = new THREE.Mesh(this.cannonSmokeGeo, material)
        mesh.visible = false
        root.add(mesh)
        smoke.push({
          mesh,
          material,
          baseX: (puffIndex % 3 - 1) * 0.14,
          baseY: 0.08 + puffIndex * 0.13,
          baseZ: 0.18 + puffIndex * 0.24,
          driftX: (puffIndex % 2 === 0 ? -1 : 1) * (0.05 + (puffIndex % 3) * 0.035),
          driftY: 0.34 + (puffIndex % 3) * 0.06,
          driftZ: 0.04 + (puffIndex % 2) * 0.06,
          baseScale: 0.48 + (puffIndex % 3) * 0.08,
        })
      }
      this.group.add(root)
      this.cannonFireEffects.push({ root, flash, flashMaterial, sparks, smoke, age: 0, active: false, dirX: 0, dirZ: 1 })
    }
  }

  /** Places the Wall Patrol Squad (城牆巡防聯隊) directly atop the South Wall rampart at startup so players see wall guards immediately. */
  private seedInitialWallPatrol(): void {
    const wallSq = this.squads.find(sq => sq.id === 'beta')
    if (!wallSq || !wallSq.members.length) return
    wallSq.waypoint = 5
    wallSq.heading = Math.PI / 2
    wallSq.members.forEach((m, idx) => {
      const sx = -11.5 - idx * 1.45
      const sz = 26.8 + (idx % 2 === 0 ? -0.45 : 0.45)
      m.group.position.set(sx, WALL_DECK_Y, sz)
      m.lastPos.copy(m.group.position)
      m.target.set(0, WALL_DECK_Y, 26.8)
      m.group.rotation.y = Math.PI / 2
    })
  }

  /**
   * Seeds lively Outer Town activity right at startup so stepping out the South Gate across the stone bridge
   * immediately reveals citizens actively working inside their profession buildings, visiting shops/houses,
   * strolling Main Street, and an Outer Town guard patrol marching the avenue!
   */
  private seedOuterTownLife(): void {
    // 1. Place the outer-wall patrol squad (Gamma) directly on the south outer rampart.
    const outerSq = this.squads.find(sq => sq.id === 'gamma')
    if (outerSq && outerSq.members.length) {
      outerSq.waypoint = 0
      outerSq.heading = Math.PI / 2
      const start = outerSq.route[outerSq.waypoint] ?? new THREE.Vector3(-20.9, OUTER_WALL_DECK_Y, 117.9)
      outerSq.members.forEach((m, idx) => {
        const sx = start.x - idx * 1.25
        const sz = start.z + (idx % 2 === 0 ? -0.45 : 0.45)
        m.group.position.set(sx, 0, sz)
        m.group.position.y = OUTER_WALL_DECK_Y
        m.home = { x: sx, z: sz, r: 12 }
        m.lastPos.copy(m.group.position)
        m.target.copy(start)
        m.group.rotation.y = Math.PI / 2
      })
    }

    // 2. Assign ~28 commoners to start in the Outer Town (14 actively working/resting inside each building + 14 strolling/entering buildings!)
    const commoners = this.npcs.filter(n => n.kind === 'commoner')
    const placed = new Set<Npc>()
    for (const b of OUTER_BUILDINGS) {
      const match =
        commoners.find(n => !placed.has(n) && b.professions.includes(n.title)) ??
        commoners.find(n => !placed.has(n))
      if (!match) break
      placed.add(match)
      const spot = b.interiorSpots[0]
      match.group.position.set(spot.x, 0, spot.z)
      match.home = { x: b.doorOutside.x, z: b.doorOutside.z, r: 9 }
      match.lastPos.copy(match.group.position)
      match.activeBuildingId = b.id
      match.buildingSpotActivity = spot.activity
      const faceTarget = b.category === 'profession' ? b.doorOutside : { x: spot.faceX, z: spot.faceZ }
      match.buildingFace = { x: faceTarget.x, z: faceTarget.z }
      match.group.rotation.y = Math.atan2(faceTarget.x - spot.x, faceTarget.z - spot.z)
      match.target.set(spot.x, 0, spot.z)
      if (b.category === 'profession' && b.professions.includes(match.title)) {
        this.beginProfessionWork(match)
        match.workLeft = 7 + Math.random() * 10
      } else {
        const napNow = b.category === 'house' && (b.id === 'house_west' || b.id === 'house_south_west')
        match.buildingErrandLeft = 6 + Math.random() * 8
        if (napNow) {
          this.beginHouseSleep(match, b)
          match.buildingErrandLeft = 9 + Math.random() * 8
        } else {
          match.mind.goal.label = `${b.name}・${spot.activity}`
        }
      }
    }
    // Next 14 commoners start along Outer Town Main Street & South Lane and immediately walk INTO buildings!
    let streetSeeded = 0
    for (const npc of commoners) {
      if (placed.has(npc)) continue
      if (streetSeeded >= 14) break
      placed.add(npc)
      streetSeeded += 1
      const sp = randomOuterStreetPoint()
      npc.group.position.set(sp.x, 0, sp.z)
      npc.home = { x: sp.x, z: sp.z, r: 10 }
      npc.lastPos.copy(npc.group.position)
      const dest =
        streetSeeded % 2 === 0
          ? getOuterBuildingForProfession(npc.title, streetSeeded) ?? OUTER_BUILDING_MAP[npc.homeHouseId]
          : OUTER_BUILDINGS[streetSeeded % OUTER_BUILDINGS.length]
      this.assignBuildingVisit(npc, dest, dest.category === 'profession' && dest.professions.includes(npc.title))
    }
  }

  /** Sends an NPC autonomously to an enterable Outer Town building (walks through doorway to an interior spot and performs an activity or sleeps in a house). */
  sendNpcToBuilding(npc: Npc, buildingId: OuterBuildingId, isWork = false, wantSleep = false): void {
    const b = OUTER_BUILDING_MAP[buildingId]
    if (!b) return
    this.assignBuildingVisit(npc, b, isWork, wantSleep)
  }

  /** Returns living NPCs currently physically inside each enterable Outer Town building (for UI/tests). */
  getOuterBuildingOccupants(): Map<OuterBuildingId, Npc[]> {
    const map = new Map<OuterBuildingId, Npc[]>()
    for (const b of OUTER_BUILDINGS) map.set(b.id, [])
    for (const npc of this.npcs) {
      if (npc.dead || npc.dying > 0 || npc.gone) continue
      const b = findContainingOuterBuilding(npc.group.position.x, npc.group.position.z, 0)
      if (b && isStrictlyInsideOuterBuilding(npc.group.position.x, npc.group.position.z, b)) {
        map.get(b.id)!.push(npc)
      }
    }
    return map
  }

  private beginHouseSleep(npc: Npc, b: OuterBuildingDef): void {
    // Position neatly atop the house's timber bed platform & quilt (city.ts: x = cx - hw + 1.55, z = cz + hd - 1.05, y = 0.72)
    const backDir = b.doorSide === 'north' ? 1 : -1
    const bedX = b.center.x - b.width / 2 + 1.55
    const bedZ = b.center.z + backDir * (b.depth / 2 - 1.05)
    npc.group.position.set(bedX, 0, bedZ)
    npc.group.rotation.y = Math.PI / 2
    npc.body.position.set(0, 0.78, -0.55)
    npc.body.rotation.set(Math.PI / 2, 0, 0)
    npc.lastPos.copy(npc.group.position)
    npc.sleeping = true
    npc.wantSleep = false
    npc.buildingErrandLeft = this.isNight ? 16 + Math.random() * 14 : 9 + Math.random() * 7
    npc.wait = 0
    npc.mind.goal.label = `在「${b.name}」床上熟睡歇息`
    recordMemory(npc.mind, `回到「${b.name}」上床安睡歇息`)
    const sleepLines = [
      '忙了一整天，回民房上床睡個安穩覺……呼……',
      '夜深露重，回自家民房蓋好被子歇息……',
      '呼……呼……太平盛世，睡得真踏實……',
      '乏了，進民房小睡片刻養足精神……',
    ]
    this.showThought(npc, sleepLines[Math.floor(Math.random() * sleepLines.length)]!, 4.2, 'thought', false)
  }

  private wakeUpFromSleep(npc: Npc): void {
    if (!npc.sleeping) return
    npc.sleeping = false
    npc.body.position.set(0, 0, 0)
    npc.body.rotation.set(0, 0, 0)
    const b = npc.activeBuildingId ? OUTER_BUILDING_MAP[npc.activeBuildingId] : findContainingOuterBuilding(npc.group.position.x, npc.group.position.z, 0.2)
    if (b) {
      const standSpot = b.interiorSpots[0]
      npc.group.position.set(standSpot.x, 0, standSpot.z)
      npc.lastPos.copy(npc.group.position)
    }
  }

  private assignBuildingVisit(npc: Npc, building: OuterBuildingDef, isWork: boolean, wantSleep = false): void {
    this.wakeUpFromSleep(npc)
    const sleepIntent = !isWork && building.category === 'house' && (wantSleep || this.isNight || npc.mind.needs.energy < 55 || Math.random() < 0.55)
    const chosen = this.pickFreeBuildingSpot(npc, building, isWork, sleepIntent)
    npc.activeBuildingId = building.id
    npc.buildingSpotActivity = sleepIntent ? '在民房床上安睡歇息' : chosen.activity
    const faceTarget =
      isWork && building.category === 'profession' ? building.doorOutside : { x: chosen.faceX, z: chosen.faceZ }
    npc.buildingFace = { x: faceTarget.x, z: faceTarget.z }
    npc.buildingErrandLeft = 0
    npc.wantSleep = sleepIntent
    npc.target.set(chosen.x, 0, chosen.z)
    npc.wait = 0
    npc.mind.goal = {
      type: isWork ? (npc.kind === 'official' ? 'inspect' : 'trade') : sleepIntent || building.category === 'house' ? 'rest' : 'trade',
      landmark: null,
      label: isWork
        ? `前往「${building.name}」${npc.workDef.jobLabel}`
        : sleepIntent
          ? `返回「${building.name}」準備上床睡覺`
          : building.visitLabel,
      reason: isWork
        ? `前往本職所在的${building.name}忙活`
        : sleepIntent
          ? this.isNight
            ? '夜色已深，回民房就寢'
            : '奔波乏了，回民房小睡片刻'
          : `順道到${building.name}辦事歇腳`,
      duration: 36,
      elapsed: 0,
      secretTopic: isWork ? 'profession_work' : 'building_visit',
    }
    npc.mind.nextThinkAt = Math.max(npc.mind.nextThinkAt, this.clock + 32)
    npc.nextWorkAt = Math.max(npc.nextWorkAt, this.clock + 28)
  }

  /**
   * Picks a clean, unoccupied interior coordinate inside `building` so coworkers doing business together
   * or multiple visiting citizens stand neatly side-by-side instead of stacking on the same point.
   */
  private pickFreeBuildingSpot(
    npc: Npc,
    building: OuterBuildingDef,
    isWork: boolean,
    sleepIntent: boolean,
  ): { x: number; z: number; faceX: number; faceZ: number; activity: string } {
    const occupied: { x: number; z: number }[] = []
    for (const other of this.npcs) {
      if (other === npc || other.dead || other.dying > 0 || other.gone) continue
      const inOrGoingHere =
        other.activeBuildingId === building.id ||
        findContainingOuterBuilding(other.group.position.x, other.group.position.z, 0.15) === building
      if (!inOrGoingHere) continue
      occupied.push({ x: other.group.position.x, z: other.group.position.z })
      if (findContainingOuterBuilding(other.target.x, other.target.z, 0.05) === building) {
        occupied.push({ x: other.target.x, z: other.target.z })
      }
    }
    const padX = building.wallThick + 0.72
    const padZ = building.wallThick + 0.72
    const minX = building.bounds.minX + padX
    const maxX = building.bounds.maxX - padX
    const minZ = building.bounds.minZ + padZ
    const maxZ = building.bounds.maxZ - padZ
    const isFree = (x: number, z: number, minGap = 1.08): boolean => {
      if (x < minX || x > maxX || z < minZ || z > maxZ) return false
      for (const o of occupied) {
        if (Math.hypot(x - o.x, z - o.z) < minGap) return false
      }
      return true
    }

    const spots = building.interiorSpots
    const primary = spots[0]!
    if (sleepIntent) {
      const s = spots[Math.min(1, spots.length - 1)] ?? primary
      return { x: s.x, z: s.z, faceX: s.faceX, faceZ: s.faceZ, activity: s.activity }
    }

    // Build ordered candidate list: coworkers prefer spot 0 then stand side-by-side next to spot 0;
    // visiting customers prefer customer spots (1..N) then clean side-by-side slots inside the shop.
    const candidates: { x: number; z: number; faceX: number; faceZ: number; activity: string }[] = []
    if (isWork) {
      candidates.push({ x: primary.x, z: primary.z, faceX: primary.faceX, faceZ: primary.faceZ, activity: primary.activity })
      // Side-by-side coworker positions flanking the main counter/stall so partners stand next to each other!
      for (const dx of [1.22, -1.22, 2.25, -2.25]) {
        candidates.push({
          x: primary.x + dx,
          z: primary.z,
          faceX: building.doorOutside.x,
          faceZ: building.doorOutside.z,
          activity: primary.activity,
        })
      }
      const towardDoor = building.doorSide === 'south' ? 1 : -1
      for (const dx of [1.2, -1.2, 0]) {
        candidates.push({
          x: primary.x + dx,
          z: primary.z + towardDoor * 1.18,
          faceX: building.doorOutside.x,
          faceZ: building.doorOutside.z,
          activity: primary.activity,
        })
      }
      for (let i = 1; i < spots.length; i += 1) {
        const s = spots[i]!
        candidates.push({ x: s.x, z: s.z, faceX: s.faceX, faceZ: s.faceZ, activity: s.activity })
      }
    } else {
      const startIdx = building.category === 'profession' && spots.length > 1 ? 1 : 0
      const rest = spots.slice(startIdx)
      // Rotate starting choice slightly so customers spread naturally across spots
      const offset = rest.length > 0 ? Math.floor(Math.random() * rest.length) : 0
      for (let i = 0; i < rest.length; i += 1) {
        const s = rest[(i + offset) % rest.length]!
        candidates.push({ x: s.x, z: s.z, faceX: s.faceX, faceZ: s.faceZ, activity: s.activity })
      }
      // Side-by-side offsets near customer spots
      for (const s of rest) {
        for (const [dx, dz] of [
          [1.22, 0],
          [-1.22, 0],
          [0, 1.15],
          [0, -1.15],
        ]) {
          candidates.push({ x: s.x + dx, z: s.z + dz, faceX: s.faceX, faceZ: s.faceZ, activity: s.activity })
        }
      }
      candidates.push({ x: primary.x, z: primary.z, faceX: primary.faceX, faceZ: primary.faceZ, activity: primary.activity })
    }

    for (const c of candidates) {
      if (isFree(c.x, c.z, 1.08)) return c
    }
    for (const c of candidates) {
      if (isFree(c.x, c.z, 0.88)) return c
    }
    // Last resort: clamp the candidate with maximum clearance from all occupants inside the room.
    let best = candidates[0] ?? primary
    let bestClearance = -1
    for (const c of candidates) {
      const cx = THREE.MathUtils.clamp(c.x, minX, maxX)
      const cz = THREE.MathUtils.clamp(c.z, minZ, maxZ)
      let minD = Infinity
      for (const o of occupied) minD = Math.min(minD, Math.hypot(cx - o.x, cz - o.z))
      if (minD > bestClearance) {
        bestClearance = minD
        best = { x: cx, z: cz, faceX: c.faceX, faceZ: c.faceZ, activity: c.activity }
      }
    }
    return best
  }

  /** Feed live kingdom governance stats so NPCs perceive and react to taxes, morale, and security. */
  setCityState(state: GameState): void {
    if (
      state === this.cityStateSource &&
      this.cityStateTax === state.tax &&
      this.cityStateMorale === state.morale &&
      this.cityStateArmy === state.army &&
      this.cityStateCulture === state.culture &&
      this.cityStateCourt === state.court &&
      this.cityStateGold === state.gold &&
      this.cityStateSeason === state.season &&
      this.cityStateRaiding === this.raiding &&
      this.cityStateRaidRevolt === this.raidRevolt
    ) return
    this.cityStateSource = state
    this.cityStateTax = state.tax
    this.cityStateMorale = state.morale
    this.cityStateArmy = state.army
    this.cityStateCulture = state.culture
    this.cityStateCourt = state.court
    this.cityStateGold = state.gold
    this.cityStateSeason = state.season
    this.cityStateRaiding = this.raiding
    this.cityStateRaidRevolt = this.raidRevolt
    this.city = snapshotFromState(state, this.raiding, this.raidRevolt)
  }

  /** Returns the live average mood of living, non-rebel commoners for the national morale HUD. */
  getCitizenMoodAverage(): number | null {
    let total = 0
    let count = 0
    for (const npc of this.npcs) {
      if (npc.kind !== 'commoner' || npc.isRebel || npc.dead || npc.dying > 0 || npc.gone) continue
      total += npc.mood
      count += 1
    }
    return count > 0 ? total / count : null
  }

  /** Read-only snapshot of active guard patrol squads (for inspection and tests). */
  getGuardSquads(): readonly GuardSquad[] {
    return this.squads
  }

  /** Returns lightweight live positions for the HUD strategic map. */
  getMapMarkers(player?: { x: number; z: number; heading: number }): MapMarker[] {
    const markers: MapMarker[] = []
    if (player) markers.push({ x: player.x, z: player.z, faction: 'player', heading: player.heading })
    for (const npc of this.npcs) {
      if (npc.kind !== 'guard' || npc.dead || npc.dying > 0 || npc.gone || npc.hp <= 0) continue
      markers.push({ x: npc.group.position.x, z: npc.group.position.z, faction: 'ally' })
    }
    for (const rebel of this.rebelNpcs) {
      if (rebel.dead || rebel.dying > 0 || rebel.gone || rebel.hp <= 0) continue
      markers.push({ x: rebel.group.position.x, z: rebel.group.position.z, faction: 'enemy' })
    }
    for (const raider of this.raiders) {
      if (raider.dying > 0 || raider.gone || raider.hp <= 0) continue
      markers.push({ x: raider.group.position.x, z: raider.group.position.z, faction: 'enemy' })
    }
    return markers
  }

  private spawn(kind: NpcKind, count: number, cx: number, cz: number, radius: number): void {
    for (let i = 0; i < count; i += 1) {
      const npc = this.build(kind, this.spawnSeq[kind])
      this.spawnSeq[kind] += 1
      npc.home = { x: cx, z: cz, r: radius }
      const safe = this.sanitizeGroundTarget(cx + (Math.random() - 0.5) * radius, cz + (Math.random() - 0.5) * radius, false)
      npc.group.position.set(safe.x, 0, safe.z)
      npc.lastPos.copy(npc.group.position)
      this.group.add(npc.group)
      this.npcs.push(npc)
      this.pickTarget(npc)
    }
  }

  /** Picks a uniformly random walkable coordinate anywhere inside the walled imperial city (excluding the palace terrace). */
  private randomRespawnPoint(): { x: number; z: number } {
    for (let attempt = 0; attempt < 36; attempt += 1) {
      const x = -20.0 + Math.random() * 40
      const z = -20.0 + Math.random() * 40
      if (z < 1.8 && Math.abs(x) < 16.2) continue
      if (isOnStairOrWall(x, z)) continue
      if (this.isBlockedSpot(x, z, 0)) continue
      return { x, z }
    }
    return { x: -16 + Math.random() * 32, z: 2.2 + Math.random() * 17 }
  }

  /** Picks a genuinely walkable ground point anywhere inside the outer fortification. */
  private randomGuardPoint(): { x: number; z: number } {
    // Keep a 4m safety margin inside the outer wall/towers (±120/±123), so a
    // newly spawned guard never starts in the wall edge or on a corner tower.
    // Ordinary guards also start outside the Imperial Palace walls. Palace
    // security is supplied by the small alpha/beta squads; putting the whole
    // 100-guard population in the inner courtyard makes the opening scene look
    // clogged and blocks the palace approaches.
    for (let attempt = 0; attempt < 240; attempt += 1) {
      const x = -116 + Math.random() * 232
      const z = -116 + Math.random() * 232
      if (Math.abs(x) < 24.0 && Math.abs(z) < 24.0) continue
      if (isOnStairOrWall(x, z)) continue
      if (this.isBlockedSpot(x, z, 0)) continue
      const floorY = sampleReachableSurfaceY(x, z, 0, 0.24)
      if (floorY === null || Math.abs(floorY) > 0.02) continue
      return { x, z }
    }
    // Keep the emergency fallback outside the palace as well.
    return { x: Math.random() < 0.5 ? -42 - Math.random() * 46 : 42 + Math.random() * 46, z: -72 + Math.random() * 144 }
  }

  private spawnAtRandom(kind: NpcKind, count = 1, forcedGuardClass?: GuardClass): void {
    for (let i = 0; i < count; i += 1) {
      const inOuter = kind === 'commoner' && Math.random() < 0.5
      const p = kind === 'guard'
        ? this.randomGuardPoint()
        : inOuter
          ? randomOuterStreetPoint()
          : this.randomRespawnPoint()
      const npc = this.build(kind, this.spawnSeq[kind], forcedGuardClass)
      this.spawnSeq[kind] += 1
      npc.home = { x: p.x, z: p.z, r: 8 }
      npc.group.position.set(p.x, 0, p.z)
      npc.lastPos.copy(npc.group.position)
      this.group.add(npc.group)
      this.npcs.push(npc)
      this.pickTarget(npc)
    }
  }

  /** 測試模式使用：在玩家視線前方附近找可站立地面，生成一名隨機兵種禁軍。 */
  spawnTestGuardAt(x: number, z: number, currentY = 0): boolean {
    const candidates: { x: number; z: number }[] = [{ x, z }]
    for (let i = 0; i < 12; i += 1) {
      const angle = Math.random() * Math.PI * 2
      const radius = 0.8 + Math.random() * 3.6
      candidates.push({ x: x + Math.cos(angle) * radius, z: z + Math.sin(angle) * radius })
    }
    for (const candidate of candidates) {
      const floorY = sampleReachableSurfaceY(candidate.x, candidate.z, currentY, 0.24)
      if (floorY === null || this.isBlockedSpot(candidate.x, candidate.z, floorY)) continue
      const npc = this.build('guard', this.spawnSeq.guard, randomGuardReinforcementClass())
      this.spawnSeq.guard += 1
      npc.home = { x: candidate.x, z: candidate.z, r: 8 }
      npc.group.position.set(candidate.x, floorY, candidate.z)
      npc.lastPos.copy(npc.group.position)
      this.group.add(npc.group)
      this.npcs.push(npc)
      this.pickTarget(npc)
      return true
    }
    return false
  }

  private updatePopulation(dt: number): void {
    if (ZERO_NPC_TEST_MODE) return
    this.commonerNext -= dt
    if (this.commonerNext <= 0) {
      this.commonerNext = 10
      const commoners = this.npcs.filter(npc => npc.kind === 'commoner' && !npc.dead && npc.dying === 0 && !npc.gone && npc.hp > 0).length
      if (commoners < INITIAL_COMMONER_COUNT) this.spawnAtRandom('commoner', 1)
      const officials = this.npcs.filter(npc => npc.kind === 'official' && !npc.dead && npc.dying === 0 && !npc.gone && npc.hp > 0).length
      if (officials < INITIAL_OFFICIAL_COUNT) this.spawnAtRandom('official', 1)
    }

    this.guardReinforcementNext -= dt
    if (this.guardReinforcementNext <= 0) {
      this.guardReinforcementNext = randomGuardReinforcementInterval()
      const guards = this.npcs.filter(npc => npc.kind === 'guard' && !npc.dead && npc.dying === 0 && !npc.gone && npc.hp > 0).length
      if (guards < INITIAL_GUARD_COUNT) {
        // randomGuardPoint() deliberately samples the whole area inside the
        // outer fortification and rejects walls, stairs, buildings and blocked
        // ground, so reinforcements always arrive at a normal walkable point.
        this.spawnAtRandom('guard', 1, randomGuardReinforcementClass())
      }
    }
  }

  /** Returns true when a world XZ coordinate lies inside a solid wall pier, palace terrace, or out of bounds. */
  private isBlockedSpot(x: number, z: number, y = 0): boolean {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(y)) return true
    return sampleReachableSurfaceY(x, z, y, 0.24) === null
  }

  /** Validates a ground target so it never lands inside stair balustrades, stair masonry, wall piers, or palace terrace. */
  private sanitizeGroundTarget(x: number, z: number, allowSouthRoad = false): THREE.Vector3 {
    if (z > 38.0) {
      const cx = THREE.MathUtils.clamp(x, -42, 42)
      const cz = THREE.MathUtils.clamp(z, 40.5, 78.0)
      if (!this.isBlockedSpot(cx, cz, 0)) {
        return new THREE.Vector3(cx, 0, cz)
      }
      const b = findContainingOuterBuilding(cx, cz, 0.5)
      if (b) return new THREE.Vector3(b.doorOutside.x, 0, b.doorOutside.z)
      const sp = randomOuterStreetPoint()
      return new THREE.Vector3(sp.x, 0, sp.z)
    }
    const minZ = -19.5
    const maxZ = allowSouthRoad ? 33.4 : 20.2
    const cx = THREE.MathUtils.clamp(x, -20.2, 20.2)
    const cz = THREE.MathUtils.clamp(z, minZ, maxZ)
    const inGateLane = allowSouthRoad && cz > 22.0 && cz < 30.2 && Math.abs(cx) > 1.4
    const onPalaceSteps = cz < 1.6 && Math.abs(cx) < 4.5
    if (!inGateLane && !onPalaceSteps && !isOnStairOrWall(cx, cz) && !this.isBlockedSpot(cx, cz, 0)) {
      return new THREE.Vector3(cx, 0, cz)
    }
    for (const r of [1.6, 3.0, 4.8]) {
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2
        const tx = THREE.MathUtils.clamp(cx + Math.cos(a) * r, -20.0, 20.0)
        const tz = THREE.MathUtils.clamp(cz + Math.sin(a) * r, -18.5, allowSouthRoad ? 33.0 : 19.8)
        if (allowSouthRoad && tz > 22.0 && tz < 30.2 && Math.abs(tx) > 1.35) continue
        if (!isOnStairOrWall(tx, tz) && !this.isBlockedSpot(tx, tz, 0)) {
          return new THREE.Vector3(tx, 0, tz)
        }
      }
    }
    const p = this.randomRespawnPoint()
    return new THREE.Vector3(p.x, 0, p.z)
  }

  /** Detaches an NPC cleanly from any active peer conversation (both sides). */
  private clearPeerChat(npc: Npc): void {
    if (npc.chatPartner) {
      if (npc.chatPartner.chatPartner === npc) npc.chatPartner.chatPartner = null
      npc.chatPartner = null
    }
  }

  /**
   * Hard universal surface-grounding invariant: guarantees NO living NPC or raider can ever float
   * in mid-air above the courtyard or hang outside a walkable deck/ramp for even a single frame!
   */
  private enforceSurfaceGrounding(npc: Npc): void {
    if (npc.dead || npc.dying > 0 || npc.gone) return
    const pos = npc.group.position
    const surfY = sampleReachableSurfaceY(pos.x, pos.z, pos.y, 0.16)
    if (surfY !== null) {
      pos.y = surfY
      return
    }
    // Off any reachable surface (e.g., floating over courtyard or clipped into masonry): ground immediately!
    if (pos.y > 0.1 && !isOnStairOrWall(pos.x, pos.z) && !this.isBlockedSpot(pos.x, pos.z, 0)) {
      pos.y = 0
      return
    }
    this.rescueStuckNpc(npc)
  }

  private enforceRaiderGrounding(r: Raider): void {
    if (r.gone || r.dying > 0) return
    const pos = r.group.position
    const surfY = sampleReachableSurfaceY(pos.x, pos.z, pos.y, 0.16)
    if (surfY !== null) {
      pos.y = surfY
      return
    }
    if (!this.isBlockedSpot(pos.x, pos.z, 0)) {
      pos.y = 0
      return
    }
    const safe = this.sanitizeGroundTarget(pos.x, pos.z, true)
    pos.copy(safe)
  }

  /** Self-healing anti-stuck recovery: relocates a wedged NPC to a verified open walkable tile and refreshes its route. */
  private rescueStuckNpc(npc: Npc, preserveCombatTarget = false): void {
    if (this.clock < npc.recoveryCooldownUntil) {
      npc.stuckT = 0
      return
    }
    npc.recoveryCooldownUntil = this.clock + 0.35
    const pos = npc.group.position
    this.clearPeerChat(npc)
    this.stopProfessionWork(npc)
    this.wakeUpFromSleep(npc)
    npc.reportGuard = null
    const keepOnWall = pos.y > 2.8 && isOnWallDeck(pos.x, pos.z, -0.8) && (npc.squadId === 'beta' || npc.target.y > 3.5)
    if (keepOnWall) {
      const outerWall = Math.max(Math.abs(pos.x), Math.abs(pos.z)) > 80
      const wallY = outerWall ? OUTER_WALL_DECK_Y : WALL_DECK_Y
      const ring = outerWall ? (OUTER_WALL_DECK_INNER + OUTER_WALL_DECK_OUTER) * 0.5 : 26.8
      const wallSpots: [number, number][] = outerWall
        ? [
            [-ring, ring],
            [ring, ring],
            [ring, -ring],
            [-ring, -ring],
            [0, -ring],
            [0, ring],
          ]
        : [
            [-20.7, 26.8],
            [0, 26.8],
            [20.7, 26.8],
            [-26.8, -3.0],
            [26.8, -3.0],
            [0, -26.8],
          ]
      let best = wallSpots[0]
      let bestD = Infinity
      for (const s of wallSpots) {
        const d = Math.hypot(s[0] - pos.x, s[1] - pos.z)
        if (d < bestD) {
          bestD = d
          best = s
        }
      }
      pos.set(best[0], wallY, best[1])
      npc.lastPos.copy(pos)
      npc.stuckT = 0
      npc.wait = 0
      npc.wallRoute = []
      return
    }
    // Outer Town recovery: keep citizens in Outer Town by nudging cleanly to the nearest street or building doorway!
    const keepImperialOrder = npc.commandMode !== 'none' && this.clock < npc.commandUntil
    if (pos.z > 36.0) {
      const curB = findContainingOuterBuilding(pos.x, pos.z, 0.6)
      const safePt = curB ? curB.doorOutside : randomOuterStreetPoint()
      pos.set(safePt.x, 0, safePt.z)
      npc.lastPos.copy(pos)
      npc.stuckT = 0
      npc.wait = 0
      npc.wallRoute = []
      if (!keepImperialOrder) {
        npc.activeBuildingId = null
        npc.buildingErrandLeft = 0
      }
      if (!preserveCombatTarget && !npc.isRebel && !keepImperialOrder) {
        const next = randomOuterStreetPoint()
        npc.target.set(next.x, 0, next.z)
      }
      return
    }
    // 南門是窄瓶頸；先依原始所在側退到安全集結帶，避免一般偏移仍落在門柱、門扇或門洞正前方。
    if (Math.abs(pos.x) <= 4.8 && Math.abs(pos.z - SOUTH_GATE_Z) <= 5.8) {
      const outside = pos.z > SOUTH_GATE_Z
      const safeCandidates: readonly [number, number][] = outside
        ? [[-7.2, SOUTH_GATE_Z + 7.0], [7.2, SOUTH_GATE_Z + 7.0], [0, SOUTH_GATE_Z + 9.2]]
        : [[-6.8, SOUTH_GATE_Z - 4.2], [6.8, SOUTH_GATE_Z - 4.2], [0, SOUTH_GATE_Z - 6.0]]
      let safe: { x: number; z: number } | null = null
      let bestDistance = Infinity
      for (const [candidateX, candidateZ] of safeCandidates) {
        if (this.isBlockedSpot(candidateX, candidateZ, 0)) continue
        const distance = Math.hypot(candidateX - pos.x, candidateZ - pos.z)
        if (distance < bestDistance) {
          bestDistance = distance
          safe = { x: candidateX, z: candidateZ }
        }
      }
      if (safe) {
        pos.set(safe.x, 0, safe.z)
        npc.lastPos.copy(pos)
        npc.stuckT = 0
        npc.wait = 0
        npc.wallRoute = []
        return
      }
    }
    // Try nearby open offsets first so the correction looks natural; fall back to an open city point.
    let fixed: { x: number; z: number } | null = null
    for (const r of [1.8, 3.2, 5.0]) {
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + Math.random() * 0.4
        const cx = THREE.MathUtils.clamp(pos.x + Math.cos(a) * r, -20.2, 20.2)
        const cz = THREE.MathUtils.clamp(pos.z + Math.sin(a) * r, -19.5, 20.2)
        if (!(cz < 1.6 && Math.abs(cx) < 4.5) && !isOnStairOrWall(cx, cz) && !this.isBlockedSpot(cx, cz, 0)) {
          fixed = { x: cx, z: cz }
          break
        }
      }
      if (fixed) break
    }
    if (!fixed) fixed = this.randomRespawnPoint()
    pos.set(fixed.x, 0, fixed.z)
    npc.lastPos.copy(pos)
    npc.stuckT = 0
    npc.wait = 0
    npc.wallRoute = []
    if (!keepImperialOrder) {
      npc.activeBuildingId = null
      npc.buildingErrandLeft = 0
    }
    // Assign a fresh guaranteed-walkable target inside the main courtyard so they immediately resume moving cleanly.
    if (!preserveCombatTarget && !npc.isRebel && !keepImperialOrder) {
      const next = this.randomRespawnPoint()
      npc.target.set(next.x, 0, Math.max(2.0, Math.min(19.8, next.z)))
    }
  }

  private limb(material: THREE.Material, w: number, h: number, d: number, y: number): THREE.Group {
    const pivot = new THREE.Group()
    pivot.position.y = y
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material)
    mesh.name = 'limbMesh'
    mesh.position.y = -h / 2
    mesh.castShadow = true
    pivot.add(mesh)
    return pivot
  }

  private makeBubble(): { sprite: THREE.Sprite; ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } {
    const canvas = document.createElement('canvas')
    canvas.width = 360
    canvas.height = 190
    const ctx = canvas.getContext('2d')!
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    // Bubble canvases resize to fit each thought. Avoid mipmap regeneration on every resize,
    // which can make text intermittently blurry or visually inconsistent across browsers.
    tex.minFilter = THREE.LinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = false
    tex.anisotropy = 4
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, opacity: 0 }),
    )
    // Anchor at bottom-center so the entire speech bubble rises strictly above the HP bar at every camera distance.
    sprite.center.set(0.5, 0)
    sprite.scale.set(2.5, 1.32, 1)
    sprite.userData.bubbleWidthScale = 2.5
    sprite.userData.bubbleHeightScale = 1.32
    sprite.userData.npcThoughtBubble = true
    sprite.position.y = 2.12
    sprite.visible = false
    sprite.renderOrder = 15
    return { sprite, ctx, tex }
  }

  private makeHpBar(): THREE.Group {
    const bar = new THREE.Group()
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(0.86, 0.095),
      new THREE.MeshBasicMaterial({ color: '#211512', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false, toneMapped: false }),
    )
    back.name = 'back'
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.82, 0.065),
      // HUD colours must not be dimmed by scene fog, lighting, or ACES output mapping.
      new THREE.MeshBasicMaterial({ color: '#66ee78', transparent: true, opacity: 1, side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, fog: false }),
    )
    // lookAt points the billboard's -Z face at the camera. Put the fill on the
    // front side and use a higher render order than the dark frame.
    fill.position.z = 0.01
    fill.name = 'fill'
    fill.userData.hpFill = true
    bar.add(back, fill)
    bar.position.set(0, 1.96, 0)
    bar.visible = false
    bar.renderOrder = 14
    for (const child of bar.children) {
      child.renderOrder = 14
      const material = (child as THREE.Mesh).material as THREE.Material
      material.depthTest = false
      material.depthWrite = false
    }
    fill.renderOrder = 15
    return bar
  }

  private updateHpBar(bar: THREE.Group, hp: number, dying = 0, showTimer = 0): void {
    const ratio = THREE.MathUtils.clamp(hp / MAX_HP, 0, 1)
    const fillColor = ratio > 0.55 ? '#55c667' : ratio > 0.25 ? '#e8a838' : '#db3a2c'
    const fill = (bar.userData.hpFillMesh ?? bar.getObjectByName('fill') ?? bar.children.find(c => c.userData.hpFill)) as THREE.Mesh | undefined
    if (!fill) return
    bar.userData.hpFillMesh = fill
    const fillMaterial = fill.material as THREE.MeshBasicMaterial
    // Vitals are evaluated every frame for gameplay, but the fill geometry and
    // material only need a GPU-side update when the actual HP state changes.
    // This keeps the bars bright without rewriting 100+ transparent materials
    // every frame while the garrison is idle.
    if (bar.userData.hpRatio !== ratio) {
      bar.userData.hpRatio = ratio
      fill.scale.x = ratio
      fill.position.x = -0.41 * (1 - ratio)
    }
    if (bar.userData.hpFillColor !== fillColor) {
      bar.userData.hpFillColor = fillColor
      fillMaterial.color.set(fillColor)
      fillMaterial.toneMapped = false
      fillMaterial.fog = false
      fillMaterial.opacity = 1
      fillMaterial.transparent = true
      fillMaterial.needsUpdate = true
    }
    // Show the HP bar only for 5 seconds on damage or healing, and hide once a corpse settles.
    bar.visible = showTimer > 0 && (dying === 0 || dying < DEATH_HP_BAR_HIDE)
  }

  private drawBubble(npc: Npc, text: string): void {
    const measureCtx = npc.bubbleCtx
    const sleepMarker = text === 'Zzz'
    const fontSize = 34
    const lineHeight = 48
    const maxTextWidth = 520
    const padX = 32
    const padTop = 18
    const padBottom = 18
    const tailHeight = 30
    measureCtx.font = `bold ${fontSize}px "Noto Serif TC", "Songti TC", serif`

    // CJK text has no spaces to wrap on, so build lines character-by-character using the
    // actual canvas measurement instead of truncating to a fixed 20-character buffer.
    const lines: string[] = []
    for (const paragraph of text.split('\n')) {
      let line = ''
      for (const char of [...paragraph]) {
        const candidate = line + char
        if (line && measureCtx.measureText(candidate).width > maxTextWidth) {
          lines.push(line)
          line = char
        } else {
          line = candidate
        }
      }
      if (line || paragraph.length === 0) lines.push(line)
    }
    if (lines.length === 0) lines.push('')
    const longest = Math.max(...lines.map(line => measureCtx.measureText(line).width), 0)
    const w = Math.round(THREE.MathUtils.clamp(longest + padX * 2, 240, 620))
    // Calculate the canvas from the actual content box. The tail is separate from the
    // text area, so the last line always has the same bottom clearance as the first line.
    const bodyH = padTop + lines.length * lineHeight + padBottom
    const h = Math.max(132, Math.round(bodyH + tailHeight))

    // Replace the entire texture instead of resizing the old canvas in place. Some WebGL
    // drivers retain the previous backing texture after a canvas shrinks, leaving a ghost
    // of the old oversized bubble around the new, shorter thought.
    const oldTexture = npc.bubbleTex
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')!
    ctx.font = `bold ${fontSize}px "Noto Serif TC", "Songti TC", serif`
    ctx.clearRect(0, 0, w, h)
    if (!sleepMarker) {
      const r = Math.min(26, Math.floor(bodyH / 2))
      ctx.beginPath()
      ctx.moveTo(r, 6)
      ctx.lineTo(w - r, 6)
      ctx.quadraticCurveTo(w - 6, 6, w - 6, r + 6)
      ctx.lineTo(w - 6, bodyH - r)
      ctx.quadraticCurveTo(w - 6, bodyH, w - r, bodyH)
      ctx.lineTo(w / 2 + 20, bodyH)
      ctx.lineTo(w / 2, h - 6)
      ctx.lineTo(w / 2 - 20, bodyH)
      ctx.lineTo(r, bodyH)
      ctx.quadraticCurveTo(6, bodyH, 6, bodyH - r)
      ctx.lineTo(6, r + 6)
      ctx.quadraticCurveTo(6, 6, r, 6)
      ctx.closePath()
      ctx.fillStyle = 'rgba(253, 246, 227, 0.96)'
      ctx.fill()
      ctx.lineWidth = 4
      ctx.strokeStyle = '#6b4a2a'
      ctx.stroke()
    }

    ctx.font = sleepMarker ? 'italic bold 48px Arial, sans-serif' : `bold ${fontSize}px "Noto Serif TC", "Songti TC", serif`
    ctx.fillStyle = sleepMarker ? '#b9e5ff' : '#2a1f17'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const firstBaseline = 6 + padTop + lineHeight / 2
    lines.forEach((line, i) => ctx.fillText(line, w / 2, firstBaseline + i * lineHeight))
    const bubbleWidthScale = sleepMarker ? 1.55 : 2.5 * (w / 360)
    const bubbleHeightScale = sleepMarker ? 0.86 : 1.32 * (h / 190)
    npc.bubble.userData.bubbleWidthScale = bubbleWidthScale
    npc.bubble.userData.bubbleHeightScale = bubbleHeightScale
    // Apply the new dimensions immediately. Waiting for the next frame would briefly keep
    // the previous, larger sprite scale and leave a stale oversized bubble around short text.
    npc.bubble.scale.set(bubbleWidthScale, bubbleHeightScale, 1)
    const newTexture = new THREE.CanvasTexture(canvas)
    newTexture.colorSpace = THREE.SRGBColorSpace
    newTexture.minFilter = THREE.LinearFilter
    newTexture.magFilter = THREE.LinearFilter
    newTexture.generateMipmaps = false
    newTexture.anisotropy = 4
    const bubbleMaterial = npc.bubble.material as THREE.SpriteMaterial
    bubbleMaterial.map = newTexture
    bubbleMaterial.needsUpdate = true
    npc.bubbleTex = newTexture
    npc.bubbleCtx = ctx
    oldTexture.dispose()
    bubbleMaterial.opacity = 0
    npc.bubble.visible = false
    npc.bubbleShown = text
  }

  private build(kind: NpcKind, index: number, forcedGuardClass?: GuardClass): Npc {
    const group = new THREE.Group()
    group.userData.actorRoot = true
    const body = new THREE.Group()
    const [name, rawTitle, gender] = NAMES[kind][index % NAMES[kind].length]
    const loadout =
      kind === 'guard'
        ? forcedGuardClass
          ? buildGuardLoadout(forcedGuardClass, index % 2 === 0 ? 'heavy' : 'medium')
          : pickGuardLoadout(index)
        : null
    const title = loadout ? loadout.title : rawTitle
    const woman = gender === 'f'
    const palette = woman && kind !== 'guard' ? FEMALE_ROBES[kind] : ROBES[kind]
    const robe = new THREE.MeshStandardMaterial({ color: palette[index % palette.length], flatShading: true, roughness: 0.9 })
    const sleeveColor = woman && kind !== 'guard' ? FEMALE_SKIRTS[kind][index % FEMALE_SKIRTS[kind].length] : palette[(index + 1) % palette.length]
    const sleeve = new THREE.MeshStandardMaterial({ color: sleeveColor, flatShading: true, roughness: 0.9 })
    const skin = new THREE.MeshStandardMaterial({ color: SKIN[index % SKIN.length], flatShading: true, roughness: 0.85 })
    const dark = new THREE.MeshStandardMaterial({ color: '#1f1915', flatShading: true, roughness: 0.9 })
    const hairMat = new THREE.MeshStandardMaterial({ color: '#1b1512', flatShading: true, roughness: 0.85 })
    const goldMat = new THREE.MeshStandardMaterial({ color: '#e5be54', flatShading: true, metalness: 0.45, roughness: 0.38 })
    const pants = new THREE.MeshStandardMaterial({ color: '#3a2f26', flatShading: true, roughness: 0.95 })

    // Distinct female (cinched ruqun blouse + flared skirt + sash) vs male (broad-shouldered robe/armor + belt) silhouette.
    if (woman) {
      const blouse = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.4, 8), robe)
      blouse.position.y = 1.03
      blouse.castShadow = true
      const sash = new THREE.Mesh(
        new THREE.CylinderGeometry(0.175, 0.18, 0.09, 9),
        new THREE.MeshStandardMaterial({ color: kind === 'official' ? '#e8cf8e' : '#f1e1c6', flatShading: true, roughness: 0.85 }),
      )
      sash.position.y = 0.84
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.34, 0.58, 9), sleeve)
      skirt.position.y = 0.55
      skirt.castShadow = true
      body.add(blouse, sash, skirt)
    } else {
      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(kind === 'guard' ? 0.24 : 0.22, kind === 'guard' ? 0.34 : 0.3, 0.92, 7),
        robe,
      )
      torso.position.y = 0.78
      torso.castShadow = true
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.08, 8), dark)
      belt.position.y = 0.77
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.04), goldMat)
      buckle.position.set(0, 0.77, 0.24)
      body.add(torso, belt, buckle)
      if (kind === 'official') {
        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.03), goldMat)
        badge.position.set(0, 0.99, 0.22)
        body.add(badge)
      }
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(woman ? 0.182 : 0.194, 10, 8), skin)
    head.position.y = 1.36
    head.castShadow = true
    body.add(head)

    // Face: distinct male (thick brows, beard/mustache) vs female (delicate arched brows, rosy cheeks, red lips).
    const eyeGeo = new THREE.SphereGeometry(woman ? 0.028 : 0.025, 6, 4)
    const blushMat = new THREE.MeshStandardMaterial({ color: '#e2908c', flatShading: true, roughness: 0.9 })
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, dark)
      eye.position.set(side * (woman ? 0.066 : 0.072), 1.4, woman ? 0.162 : 0.172)
      const brow = new THREE.Mesh(new THREE.BoxGeometry(woman ? 0.062 : 0.078, woman ? 0.011 : 0.02, 0.02), dark)
      brow.position.set(side * (woman ? 0.066 : 0.072), woman ? 1.454 : 1.45, woman ? 0.162 : 0.172)
      if (woman) brow.rotation.z = -side * 0.14
      body.add(eye, brow)
      if (woman) {
        const blush = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 4), blushMat)
        blush.scale.set(1.2, 0.65, 0.4)
        blush.position.set(side * 0.105, 1.345, 0.148)
        body.add(blush)
      }
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(woman ? 0.022 : 0.03, woman ? 0.048 : 0.064, 5), skin)
    nose.rotation.x = Math.PI / 2
    nose.position.set(0, 1.35, woman ? 0.18 : 0.192)
    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(woman ? 0.048 : 0.064, woman ? 0.016 : 0.013, 0.02),
      new THREE.MeshStandardMaterial({ color: woman ? '#cf4b58' : '#7a3b32', flatShading: true }),
    )
    mouth.position.set(0, 1.29, woman ? 0.168 : 0.178)
    body.add(nose, mouth)
    if (!woman) {
      if (kind === 'official' || (kind === 'commoner' && index % 2 === 0)) {
        const beard = new THREE.Mesh(new THREE.ConeGeometry(0.055, kind === 'official' ? 0.16 : 0.1, 5), dark)
        beard.position.set(0, kind === 'official' ? 1.21 : 1.23, 0.155)
        body.add(beard)
      }
    }

    // Hairstyles & headwear clearly differentiating female and male characters from every angle.
    if (woman) {
      const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.196, 10, 8), hairMat)
      hairCap.position.set(0, 1.39, -0.025)
      const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.36, 0.09), hairMat)
      backHair.position.set(0, 1.18, -0.14)
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 6), hairMat)
      bun.position.set(0, 1.56, -0.03)
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 6), goldMat)
      pin.rotation.z = Math.PI / 2
      pin.position.set(0, 1.56, -0.03)
      const gemMat = new THREE.MeshStandardMaterial({ color: kind === 'official' ? '#d43d3d' : '#6cb389', flatShading: true })
      const beadL = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), gemMat)
      beadL.position.set(-0.19, 1.56, -0.03)
      const beadR = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), gemMat)
      beadR.position.set(0.19, 1.56, -0.03)
      body.add(hairCap, backHair, bun, pin, beadL, beadR)
      if (kind === 'official') {
        const tiara = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.08, 7), goldMat)
        tiara.position.set(0, 1.62, 0.02)
        body.add(tiara)
      } else {
        for (const side of [-1, 1]) {
          const sideLock = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.02, 0.24, 6), hairMat)
          sideLock.position.set(side * 0.16, 1.24, 0.03)
          body.add(sideLock)
        }
      }
    } else if (kind === 'official') {
      const shortHair = new THREE.Mesh(new THREE.SphereGeometry(0.196, 8, 6), hairMat)
      shortHair.position.set(0, 1.38, -0.03)
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.16, 7), dark)
      cap.position.y = 1.53
      const wings = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.03, 0.1), dark)
      wings.position.y = 1.53
      body.add(shortHair, cap, wings)
    } else if (kind === 'guard') {
      // Soldier helmets & tiered armor plates are built right after limbs so greaves attach cleanly.
    } else {
      const shortHair = new THREE.Mesh(new THREE.SphereGeometry(0.196, 8, 6), hairMat)
      shortHair.position.set(0, 1.38, -0.03)
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.16, 8), new THREE.MeshStandardMaterial({ color: '#a08464', flatShading: true, roughness: 0.95 }))
      hat.position.y = 1.5
      body.add(shortHair, hat)
    }

    // Arms and legs.
    const armMat = woman ? robe : sleeve
    const arms = [
      this.limb(armMat, woman ? 0.095 : 0.125, woman ? 0.56 : 0.6, woman ? 0.125 : 0.145, 1.16),
      this.limb(armMat, woman ? 0.095 : 0.125, woman ? 0.56 : 0.6, woman ? 0.125 : 0.145, 1.16),
    ]
    arms[0].position.x = woman ? -0.22 : -0.28
    arms[1].position.x = woman ? 0.22 : 0.28
    const legs = [
      this.limb(pants, woman ? 0.105 : 0.135, 0.5, woman ? 0.12 : 0.155, 0.55),
      this.limb(pants, woman ? 0.105 : 0.135, 0.5, woman ? 0.12 : 0.155, 0.55),
    ]
    legs[0].position.x = woman ? -0.09 : -0.12
    legs[1].position.x = woman ? 0.09 : 0.12
    group.scale.setScalar(woman ? 0.94 : 1.03)
    for (const leg of legs) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.24), dark)
      shoe.position.set(0, -0.53, 0.04)
      shoe.castShadow = true
      leg.add(shoe)
    }
    // Guards hold the spear with both hands. The complete weapon is parented to
    // Guards wear Heavy/Medium/Light armor and carry class-specific weapons in their hands.
    let weaponArm: THREE.Object3D | null = null
    let weapon: THREE.Group | null = null
    let offWeapon: THREE.Group | null = null
    let sideSword: THREE.Group | null = null
    let bowArrow: THREE.Mesh | null = null
    let slashArc: THREE.Mesh | null = null
    let torch: GuardTorchRig | null = null
    if (kind === 'guard' && loadout) {
      buildGuardArmorMeshes(body, legs, loadout.armor, dark, goldMat)
      const rig = buildGuardWeaponRig(loadout.unitClass, arms, skin, body)
      weaponArm = rig.weaponArm
      weapon = rig.weapon
      offWeapon = rig.offWeapon
      sideSword = rig.sideSword
      bowArrow = rig.bowArrow
      slashArc = rig.slashArc
      // Every guard carries a 3D night torch mounted on the left hand; the first 8 guards also cast real warm dynamic torchlight!
      torch = buildGuardTorchMesh(index < 8)
      arms[0].add(torch.root)
    }
    body.add(...arms, ...legs)
    group.add(body)
    group.rotation.y = Math.random() * Math.PI * 2

    const bubble = this.makeBubble()
    group.add(bubble.sprite)
    const hpBar = this.makeHpBar()
    group.add(hpBar)

    const npc: Npc = {
      group,
      visualActive: true,
      kind,
      name,
      title,
      gender,
      voiceRate: (woman ? 1.04 : 0.96) + Math.random() * 0.08,
      persona: PERSONAS[(index + kind.length) % PERSONAS.length],
      mood: 45 + Math.round(Math.random() * 45),
      home: { x: 0, z: 0, r: 1 },
      target: new THREE.Vector3(),
      wait: Math.random() * 2,
      speed: kind === 'guard' && loadout ? 1.4 * loadout.moveScale : kind === 'official' ? 1.6 : 2.1,
      phase: Math.random() * Math.PI * 2,
      bow: 0,
      kneel: 0,
      respect: 0,
      ignored: false,
      body,
      arms,
      legs,
      weaponArm,
      weapon,
      offWeapon,
      sideSword,
      bowArrow,
      slashArc,
      torch,
      guardClass: loadout ? loadout.unitClass : null,
      armorTier: loadout ? loadout.armor : null,
      loadout,
      shieldBlock: false,
      talking: false,
      attackT: 0,
      hp: MAX_HP,
      inCombat: false,
      isRebel: false,
      rebelWeaponBonus: 0,
      rebelWeaponKind: 'none',
      rebelWeaponMesh: null,
      dead: false,
      dying: 0,
      gone: false,
      fallDir: -1,
      fallRoll: 0,
      deathBaseY: 0,
      deathPose: null,
      deathMats: [],
      regenT: 0,
      hpBarT: 0,
      lastHp: MAX_HP,
      hpBar,
      greetAt: 0,
      thought: null,
      thoughtAge: 0,
      thoughtNext: 4 + Math.random() * 8,
      thoughtCooldownUntil: 0,
      lastGoalKey: '',
      lastGoalAssignedAt: -Infinity,
      recoveryCooldownUntil: 0,
      bubble: bubble.sprite,
      bubbleCtx: bubble.ctx,
      bubbleTex: bubble.tex,
      bubbleShown: '',
      mind: createNpcMind(kind, PERSONAS[(index + kind.length) % PERSONAS.length], Math.random, title),
      squadId: null,
      chatPartner: null,
      chatTimer: 0,
      chatStage: 0,
      pendingReply: null,
      noticeJumpAt: -99,
      workDef: getProfessionWork(rawTitle, kind),
      nextWorkAt: 2.5 + Math.random() * 14,
      working: false,
      workLeft: 0,
      workPhase: 0,
      workPropRig: null,
      lastPos: new THREE.Vector3(),
      prevFrameX: 0,
      prevFrameZ: 0,
      velX: 0,
      velZ: 0,
      stuckT: 0,
      alertedThreat: null,
      selfDefenseThreat: null,
      selfDefenseThoughtTargets: [],
      alertTimer: 0,
      reportedByCommoner: false,
      spottedRaider: null,
      reportGuard: null,
      wallRoute: [],
      gatePost: null,
      wallPatrolIndex: index,
      homeHouseId: OUTER_HOUSE_IDS[index % OUTER_HOUSE_IDS.length]!,
      activeBuildingId: null,
      buildingSpotActivity: null,
      buildingFace: null,
      buildingErrandLeft: 0,
      sleeping: false,
      wantSleep: false,
      commandMode: 'none',
      commandUntil: 0,
      commandEmote: 'none',
      commandEmoteLeft: 0,
      commandJumpY: 0,
      commandJumpVy: 0,
      commandCustomTask: null,
      commandAttackTarget: null,
      commandSelfExecT: 0,
      commandCircleAngle: 0,
      commandCircleCenter: new THREE.Vector3(),
      commandPolicy: null,
      orderActiveWhileTalking: false,
      weaponHolster: {
        state: kind === 'guard' && isBackSlingWeapon(loadout?.unitClass) ? 'stowed' : 'drawn',
        t: 1,
      },
      rangedNoFireT: 0,
      sideSwordHolster: { state: 'stowed', t: 1 },
      meleeMode: false,
      gateRole: 'none',
      palaceGateSentryRole: 'none',
      gateSide: null,
      outerGateSentrySide: null,
      outerGateRepairSide: null,
      gateDetourGoal: null,
      gateDetourUntil: 0,
      gateDetourSign: 1,
      emperorHitCount: 0,
      emperorHurtAt: -99,
      closedGateThinkAt: -99,
      isPalacePhalanxGuard: false,
      palacePhalanxSlot: null,
      wallDefenseEpoch: 0,
      wallDefenseAssigned: false,
      wallDefenseSlotX: null,
      wallDefenseStandDownEpoch: 0,
      palaceAlertEpoch: 0,
      palaceAlertSlot: null,
      perceptionAt: 0,
      perceptionPhase: (index * 0.037 + kind.length * 0.11) % 1,
      simulationPhase: (index * 0.61803398875 + kind.length * 0.071) % 1,
    }
    group.userData.npc = npc
    return npc
  }

  /** Equips the NPC's profession-specific 3D props and starts their timed occupation animation. */
  private beginProfessionWork(npc: Npc): void {
    this.stopProfessionWork(npc)
    const def = npc.workDef
    npc.working = true
    npc.workPhase = 0
    npc.workLeft = def.duration[0] + Math.random() * (def.duration[1] - def.duration[0])
    if (npc.kind !== 'guard' && def.prop !== 'none') {
      const rig = buildProfessionProp(def.prop)
      if (rig.right && npc.arms[1]) npc.arms[1].add(rig.right)
      if (rig.left && npc.arms[0]) npc.arms[0].add(rig.left)
      npc.workPropRig = rig
    }
    npc.mind.goal.label = def.jobLabel
    npc.mind.goal.reason = `依本職「${def.title}」自主忙活`
    const activeB = npc.activeBuildingId ? OUTER_BUILDING_MAP[npc.activeBuildingId] : null
    if (activeB && activeB.category === 'profession') {
      // Shopkeepers normally face the doorway, but the blacksmith must keep facing
      // the anvil target from its primary work spot; otherwise the hammer swings
      // toward the entrance instead of landing on the anvil.
      const workFace = activeB.id === 'blacksmith' ? activeB.interiorSpots[0] : null
      npc.buildingFace = workFace
        ? { x: workFace.faceX, z: workFace.faceZ }
        : { x: activeB.doorOutside.x, z: activeB.doorOutside.z }
      npc.group.rotation.y = Math.atan2(activeB.doorOutside.x - npc.group.position.x, activeB.doorOutside.z - npc.group.position.z)
      if (workFace) {
        npc.group.rotation.y = Math.atan2(workFace.faceX - npc.group.position.x, workFace.faceZ - npc.group.position.z)
      }
    }
    const bName = activeB?.name ?? null
    recordMemory(npc.mind, bName ? `在「${bName}」依本職「${def.title}」${def.jobLabel}` : `依本職「${def.title}」${def.jobLabel}`)
    const bubble = def.bubbles[Math.floor(Math.random() * def.bubbles.length)]
    if (bubble) this.showThought(npc, bubble, 4.2, 'thought', false)
  }

  /** Cleanly stows and disposes an NPC's active profession work props and resets body tilt. */
  private stopProfessionWork(npc: Npc): void {
    if (npc.workPropRig) {
      if (npc.workPropRig.right && npc.arms[1]) {
        npc.arms[1].remove(npc.workPropRig.right)
        this.disposeObject(npc.workPropRig.right)
      }
      if (npc.workPropRig.left && npc.arms[0]) {
        npc.arms[0].remove(npc.workPropRig.left)
        this.disposeObject(npc.workPropRig.left)
      }
      npc.workPropRig = null
    }
    if (npc.working) {
      npc.working = false
      npc.workLeft = 0
      npc.body.rotation.set(0, 0, 0)
    }
  }
  private landmarkPoint(id: LandmarkId): THREE.Vector3 {
    const lm = LANDMARKS[id]
    const allowSouthRoad = id === 'southRoad'
    for (let attempt = 0; attempt < 24; attempt += 1) {
      const angle = Math.random() * Math.PI * 2
      const r = Math.sqrt(Math.random()) * lm.r
      const x = THREE.MathUtils.clamp(lm.x + Math.cos(angle) * r, allowSouthRoad ? -14 : -20.2, allowSouthRoad ? 14 : 20.2)
      const z = allowSouthRoad
        ? THREE.MathUtils.clamp(lm.z + Math.sin(angle) * r, 30.2, 32.0)
        : THREE.MathUtils.clamp(lm.z + Math.sin(angle) * r, -2.8, 20.0)
      const nearBridgeRail = Math.abs(x) >= 2.95 && Math.abs(x) <= 4.4 && z >= 31.9 && z <= 40.1
      if (!nearBridgeRail && !isOnStairOrWall(x, z) && !this.isBlockedSpot(x, z, 0)) {
        return new THREE.Vector3(x, 0, z)
      }
    }
    return this.sanitizeGroundTarget(lm.x, allowSouthRoad ? 31.1 : Math.min(19.6, lm.z), allowSouthRoad)
  }

  private assignGoal(npc: Npc, goal: AiGoal): void {
    const goalKey = `${goal.type}|${goal.landmark ?? ''}|${goal.label}|${goal.secretTopic ?? ''}`
    const sinceLastAssignment = this.clock - npc.lastGoalAssignedAt
    // Utility AI 可能因多個條件同時成立而在極短時間重複產生同一目標。
    // 0.1 秒內完全相同的目標直接丟棄；短時間持續重複時再加一個 0.75 秒鎖，
    // 避免反覆重設 target、建築行程與路線，形成主執行緒忙迴圈。
    if (npc.lastGoalKey === goalKey && sinceLastAssignment < 0.75) return
    npc.lastGoalKey = goalKey
    npc.lastGoalAssignedAt = this.clock
    npc.mind.goal = goal
    npc.buildingErrandLeft = 0
    if (this.assignGuardOuterDutyTarget(npc, goal)) return
    // Autonomous Outer Town building visits: commoners & officials naturally walk into shops, workshops,
    // teahouses, academies, granaries, and residential houses to do business, study, rest, or inspect!
    const eligibleBuildingGoal =
      goal.secretTopic !== 'profession_work' &&
      goal.secretTopic !== 'building_visit' &&
      !this.raiding &&
      (goal.type === 'trade' ||
        goal.type === 'rest' ||
        goal.type === 'study' ||
        goal.type === 'forage' ||
        goal.type === 'inspect' ||
        goal.type === 'gather')
    const buildingChance = npc.kind === 'commoner' ? 0.68 : npc.kind === 'official' ? 0.34 : 0
    // At night or when fatigued, citizens strongly prefer heading home to a commoner house to sleep!
    if (
      npc.kind === 'commoner' &&
      !this.raiding &&
      goal.secretTopic !== 'profession_work' &&
      goal.secretTopic !== 'building_visit' &&
      ((this.isNight && Math.random() < 0.72) || (goal.type === 'rest' && Math.random() < 0.8))
    ) {
      const homeHouse = OUTER_BUILDING_MAP[npc.homeHouseId] ?? OUTER_BUILDING_MAP.house_east
      this.assignBuildingVisit(npc, homeHouse, false, true)
      return
    }
    if (eligibleBuildingGoal && Math.random() < buildingChance) {
      const destB = pickOuterBuildingForErrand(npc.kind, npc.title, npc.homeHouseId, goal.type)
      if (destB) {
        const isWork = npc.kind === 'commoner' && destB.category === 'profession' && destB.professions.includes(npc.title)
        this.assignBuildingVisit(npc, destB, isWork)
        return
      }
    }
    npc.activeBuildingId = null
    npc.buildingSpotActivity = null
    npc.buildingFace = null
    if (goal.landmark) {
      npc.mind.lastLandmark = goal.landmark
      npc.target.copy(this.landmarkPoint(goal.landmark))
    } else if (goal.type === 'petition' && this.emperorPos) {
      const dx = npc.group.position.x - this.emperorPos.x
      const dz = npc.group.position.z - this.emperorPos.z
      const len = Math.hypot(dx, dz) || 1
      if (this.emperorPos.y > 3.5) {
        npc.target.copy(this.emperorPos)
      } else {
        npc.target.copy(this.sanitizeGroundTarget(this.emperorPos.x + (dx / len) * 3.1, this.emperorPos.z + (dz / len) * 3.1, true))
      }
    } else if (goal.type === 'escort' && this.emperorPos) {
      const threat = this.nearestRaider(this.emperorPos)
      if (threat) {
        const dx = threat.group.position.x - this.emperorPos.x
        const dz = threat.group.position.z - this.emperorPos.z
        const len = Math.hypot(dx, dz) || 1
        npc.target.copy(
          this.emperorPos.y > 3.5
            ? this.emperorPos
            : this.sanitizeGroundTarget(this.emperorPos.x + (dx / len) * 2.3, this.emperorPos.z + (dz / len) * 2.3, true),
        )
      } else {
        npc.target.copy(
          this.emperorPos.y > 3.5
            ? this.emperorPos
            : this.sanitizeGroundTarget(this.emperorPos.x + 1.8, this.emperorPos.z + 1.5, true),
        )
      }
    } else if (goal.type === 'warn_guard') {
      const guard = this.nearestGuard(npc.group.position)
      if (guard) npc.target.copy(guard.group.position)
    } else if (goal.type === 'gather') {
      const preacher = this.findNearestWithGoal(npc, 'preach', 16)
      if (preacher) {
        const a = Math.random() * Math.PI * 2
        npc.target.copy(this.sanitizeGroundTarget(preacher.group.position.x + Math.cos(a) * 2.4, preacher.group.position.z + Math.sin(a) * 2.4))
      }
    } else if (goal.type === 'investigate') {
      const suspect = this.findNearestWithGoal(npc, 'secret_deal', 14) ?? this.findNearestWithGoal(npc, 'slack_off', 14)
      if (suspect) npc.target.copy(suspect.group.position)
    } else if (goal.type === 'socialize' || goal.type === 'debate') {
      const peer = this.findPeerFor(npc, goal.type === 'debate')
      if (peer) {
        this.startPeerChat(npc, peer, goal.type === 'debate')
        return
      }
      this.pickTarget(npc)
    }
    npc.wait = 0
  }

  private findNearestWithGoal(self: Npc, type: AiGoal['type'], maxDist: number): Npc | null {
    let best: Npc | null = null
    let bestDist = maxDist
    const selfPos = self.group.position
    const candidateCount = this.npcSpatialGrid.query(selfPos.x, selfPos.z, maxDist)
    for (let candidateIndex = 0; candidateIndex < candidateCount; candidateIndex += 1) {
      const other = this.npcSpatialGrid.getItem(this.npcSpatialGrid.getQueryIndex(candidateIndex))
      if (other === self || other.dead || other.dying > 0 || other.gone || other.isRebel) continue
      if (other.mind.goal.type !== type) continue
      const d = Math.hypot(other.group.position.x - selfPos.x, other.group.position.z - selfPos.z)
      if (d < bestDist) {
        best = other
        bestDist = d
      }
    }
    return best
  }

  private findPeerFor(self: Npc, officialsOnly = false): Npc | null {
    let best: Npc | null = null
    let bestDist = 9.5
    if (self.squadId) return null
    const candidateCount = this.npcSpatialGrid.query(self.group.position.x, self.group.position.z, bestDist)
    for (let candidateIndex = 0; candidateIndex < candidateCount; candidateIndex += 1) {
      const other = this.npcSpatialGrid.getItem(this.npcSpatialGrid.getQueryIndex(candidateIndex))
      if (other === self || other.dead || other.dying > 0 || other.gone || other.isRebel || other.talking || other.sleeping) continue
      if (other.chatPartner || other.squadId) continue
      // Only pair NPCs on the same elevation level so wall walkers and courtyard walkers never jam trying to chat!
      if (Math.abs(other.group.position.y - self.group.position.y) > 1.2) continue
      if (officialsOnly && other.kind !== 'official') continue
      const d = Math.hypot(other.group.position.x - self.group.position.x, other.group.position.z - self.group.position.z)
      if (d < bestDist) {
        best = other
        bestDist = d
      }
    }
    return best
  }

  private startPeerChat(a: Npc, b: Npc, isDebate: boolean): void {
    const exchange = pickPeerDialogue(
      a.kind,
      b.kind,
      a.name,
      b.name,
      a.persona,
      b.persona,
      a.mind.rumor,
      this.city,
      isDebate,
    )
    a.chatPartner = b
    b.chatPartner = a
    a.chatStage = 1
    b.chatStage = 2
    a.chatTimer = 4.6
    b.chatTimer = 4.6
    a.pendingReply = null
    b.pendingReply = exchange.second
    a.mind.goal.partnerName = b.name
    b.mind.goal = {
      type: isDebate ? 'debate' : 'socialize',
      landmark: null,
      label: isDebate ? `與${a.name}當街爭辯政見` : `與${a.name}停步閒談近況`,
      reason: `回應${a.name}的搭話`,
      duration: 4.8,
      elapsed: 0,
      partnerName: a.name,
    }
    a.mood = THREE.MathUtils.clamp(a.mood + exchange.moodDelta, 5, 100)
    b.mood = THREE.MathUtils.clamp(b.mood + exchange.moodDelta, 5, 100)
    rememberAcquaintance(a.mind, b.name)
    rememberAcquaintance(b.mind, a.name)
    recordMemory(a.mind, exchange.memoryA)
    recordMemory(b.mind, exchange.memoryB)
    if (exchange.sharedRumor) {
      a.mind.rumor = exchange.sharedRumor
      b.mind.rumor = exchange.sharedRumor
    }
    a.mind.nextChatAt = this.clock + 14 + Math.random() * 12
    b.mind.nextChatAt = this.clock + 14 + Math.random() * 12
    this.showThought(a, exchange.first, 3.6, 'thought', false)
  }

  /** Finds an active commoner currently doing business inside the given profession building who is free to talk. */
  private findActiveShopkeeper(buildingId: OuterBuildingId, exclude: Npc): Npc | null {
    for (const other of this.npcs) {
      if (other === exclude || other.kind !== 'commoner') continue
      if (other.dead || other.dying > 0 || other.gone || other.isRebel || other.talking || other.sleeping) continue
      if (other.chatPartner || other.activeBuildingId !== buildingId) continue
      if (other.working) return other
    }
    return null
  }

  /** Starts a natural customer-shopkeeper conversation inside a shop while keeping the shopkeeper at their post. */
  private startShopVisitChat(customer: Npc, shopkeeper: Npc, building: OuterBuildingDef): void {
    const lines = SHOP_VISIT_DIALOGUES[building.id] ?? [
      [`掌櫃的，來「${building.name}」光顧一下，近來生意如何？`, `歡迎光臨「${building.name}」！客官需要什麼儘管開口！`],
    ]
    const [customerLine, shopkeeperLine] = lines[Math.floor(Math.random() * lines.length)]!
    customer.chatPartner = shopkeeper
    shopkeeper.chatPartner = customer
    customer.chatStage = 1
    shopkeeper.chatStage = 2
    customer.chatTimer = 4.8
    shopkeeper.chatTimer = 4.8
    customer.pendingReply = null
    shopkeeper.pendingReply = shopkeeperLine
    customer.mind.goal.partnerName = shopkeeper.name
    customer.mind.goal.label = `在「${building.name}」與${shopkeeper.name}交談光顧`
    shopkeeper.mind.goal.partnerName = customer.name
    customer.mood = THREE.MathUtils.clamp(customer.mood + 5, 5, 100)
    shopkeeper.mood = THREE.MathUtils.clamp(shopkeeper.mood + 5, 5, 100)
    rememberAcquaintance(customer.mind, shopkeeper.name)
    rememberAcquaintance(shopkeeper.mind, customer.name)
    recordMemory(customer.mind, `造訪「${building.name}」與${shopkeeper.title}${shopkeeper.name}交談光顧`)
    recordMemory(shopkeeper.mind, `在「${building.name}」招呼來訪市民${customer.name}並交談`)
    customer.mind.nextChatAt = this.clock + 12 + Math.random() * 10
    shopkeeper.mind.nextChatAt = this.clock + 10 + Math.random() * 8
    this.showThought(customer, customerLine, 3.8, 'thought', false)
  }

  /** Reorganize healthy living guards into autonomous patrolling squads with leaders and wingmen. */
  private reconcileGuardSquads(): void {
    const livingGuards = this.npcs.filter(
      n => n.kind === 'guard' && !n.dead && n.dying === 0 && !n.gone && n.hp > 0,
    )
    const assigned = new Set<Npc>()
    for (const sq of this.squads) {
      const prevLeader = sq.leader
      sq.members = sq.members.filter(
        m =>
          livingGuards.includes(m) &&
          m.hp >= 72 &&
          m.mind.goal.type !== 'slack_off' &&
          m.mind.goal.type !== 'recover' &&
          m.mind.goal.type !== 'escort' &&
          m.gatePost === null &&
          !(m.commandMode !== 'none' && this.clock < m.commandUntil),
      )
      for (const m of sq.members) {
        m.squadId = sq.id
        assigned.add(m)
      }
      // Place melee frontline (sword_shield, spearman) ahead of ranged cover (crossbow, archer) in formation.
      const rank = (n: Npc) => (n.guardClass === 'sword_shield' ? 0 : n.guardClass === 'spearman' ? 1 : n.guardClass === 'crossbow' ? 2 : 3)
      sq.members.sort((a, b) => rank(a) - rank(b))
      sq.leader = sq.members[0] ?? null
      if (sq.leader && prevLeader && sq.leader !== prevLeader && !this.raiding) {
        recordMemory(sq.leader.mind, `接掌${sq.name}隊長，重整巡邏隊形`)
        this.showThought(sq.leader, `${sq.name}整隊！由我帶隊繼續巡防！`, 3.6, 'thought', false)
      }
    }
    // 編隊優先級：遠程士兵先填入皇宮／外圍城牆隊；站崗部署完成前保留近戰士兵，
    // 讓遊戲開始後的第一次主更新就能取得完整近戰兵力前往城門。
    const unassignedGuards = livingGuards
      .filter(g => !assigned.has(g) && g.gatePost === null)
      .sort((a, b) => {
        const aRanged = a.guardClass === 'archer' || a.guardClass === 'crossbow'
        const bRanged = b.guardClass === 'archer' || b.guardClass === 'crossbow'
        return Number(bRanged) - Number(aRanged)
      })
    for (const g of unassignedGuards) {
      if (assigned.has(g)) continue
      const melee = g.guardClass === 'sword_shield' || g.guardClass === 'spearman'
      if (melee && !this.gatePostDeploymentDone) {
        g.squadId = null
        continue
      }
      if (
        g.hp < 72 ||
        g.mind.goal.type === 'slack_off' ||
        g.mind.goal.type === 'recover' ||
        g.mind.goal.type === 'escort' ||
        (g.commandMode !== 'none' && this.clock < g.commandUntil)
      ) {
        g.squadId = null
        continue
      }
      // Every formation is a small patrol team, never a crowd: keep each team
      // within the requested 3–6 soldiers while filling the least-populated
      // team first so the wall teams spread across their separate routes.
      const squadCapacity = (_sq: GuardSquad) => FORMATION_MAX_MEMBERS
      const ranged = g.guardClass === 'archer' || g.guardClass === 'crossbow'
      const wallDuty = ranged
      const wallSquads = this.squads.filter(sq => isPalaceWallSquad(sq) || isOuterWallSquad(sq))
      const eligibleSquads = wallDuty && wallSquads.some(sq => sq.members.length < squadCapacity(sq)) ? wallSquads : this.squads
      const targetSq = eligibleSquads
        .filter(sq => sq.members.length < squadCapacity(sq))
        .sort((a, b) => a.members.length / squadCapacity(a) - b.members.length / squadCapacity(b))[0]
      if (targetSq) {
        targetSq.members.push(g)
        g.squadId = targetSq.id
        if (!targetSq.leader) targetSq.leader = g
        assigned.add(g)
      } else {
        g.squadId = null
      }
    }
  }

  /** 遊戲開始後，把未編隊的近戰士兵平均分散到八座城門內側站崗。 */
  private updateGatePostDeployment(): void {
    if (this.gatePostDeploymentDone) return
    this.gatePostDeploymentDone = true
    const candidates = this.npcs.filter(n =>
      n.kind === 'guard' &&
      (n.guardClass === 'sword_shield' || n.guardClass === 'spearman') &&
      !n.dead && n.dying === 0 && !n.gone && n.hp > 0 &&
      n.squadId === null && n.gateRole === 'none' && n.gateSide === null &&
      n.outerGateSentrySide === null && !n.isPalacePhalanxGuard && !n.inCombat &&
      !n.talking && !n.chatPartner && !(n.commandMode !== 'none' && this.clock < n.commandUntil),
    )
    if (candidates.length === 0) return
    const targetCount = Math.min(candidates.length, GATE_POST_PLANS.length * 4)
    const counts = new Array<number>(GATE_POST_PLANS.length).fill(0)
    const selected = candidates.slice(0, targetCount)
    for (let i = 0; i < selected.length; i += 1) {
      const npc = selected[i]!
      let planIndex = counts.findIndex(count => count < 2)
      if (planIndex < 0) {
        const min = Math.min(...counts)
        const options = counts.map((count, index) => count === min ? index : -1).filter(index => index >= 0)
        planIndex = options[Math.floor(Math.random() * options.length)] ?? 0
      }
      if (i >= GATE_POST_PLANS.length * 2) {
        const available = counts.map((count, index) => count < 4 ? index : -1).filter(index => index >= 0)
        planIndex = available[Math.floor(Math.random() * available.length)] ?? planIndex
      }
      const plan = GATE_POST_PLANS[planIndex]!
      counts[planIndex] += 1
      // 同一座門採交錯雙列：橫向間距固定，第二列向內退開，避免隨機深度把人送到同一格。
      const postIndex = counts[planIndex] - 1
      const tangent = plan.horizontal ? { x: 1, z: 0 } : { x: 0, z: 1 }
      const lane = (postIndex % 4 - 1.5) * 1.65
      const depth = 3.35 + Math.floor(postIndex / 2) * 1.45
      npc.gatePost = {
        id: plan.id,
        label: plan.label,
        x: plan.centerX + plan.inwardX * depth + tangent.x * lane,
        z: plan.centerZ + plan.inwardZ * depth + tangent.z * lane,
        yaw: plan.yaw,
      }
      npc.target.set(npc.gatePost.x, 0, npc.gatePost.z)
      npc.wait = 0
      this.stopProfessionWork(npc)
      npc.mind.goal = {
        type: 'patrol_gate',
        landmark: plan.id.startsWith('inner-') ? 'southGate' : 'barracks',
        label: `${plan.label}站崗`,
        reason: `奉命前往${plan.label}內側守望`,
        duration: 999,
        elapsed: 0,
      }
      recordMemory(npc.mind, `奉命前往${plan.label}內側站崗`)
      this.showThought(npc, `我先到${plan.label}內側站崗，留意城外動靜。`, 4.8, 'thought', false)
    }
  }

  /** 站崗士兵前往自己的固定隨機點，到位後朝向城門外待命。 */
  private stepGatePost(npc: Npc, dt: number): boolean {
    const post = npc.gatePost
    if (!post || npc.inCombat || npc.talking || npc.dead || npc.dying > 0 || npc.gone) return false
    if (npc.gateRole !== 'none' || npc.gateSide !== null || npc.outerGateSentrySide !== null || npc.commandMode !== 'none') {
      npc.gatePost = null
      return false
    }
    const pos = npc.group.position
    if (Math.hypot(post.x - pos.x, post.z - pos.z) > 0.72) {
      const target = this.tmp.set(post.x, 0, post.z)
      const mv = this.stepToward(pos, target, npc.speed * dt, `gate-post:${post.id}:${Math.round(post.x)}:${Math.round(post.z)}`)
      if (mv.moved) this.turnTo(npc, target, dt, 10)
      npc.phase += dt * 6.5
      const swing = Math.sin(npc.phase) * 0.42
      npc.legs[0].rotation.x = -swing * 0.75
      npc.legs[1].rotation.x = swing * 0.75
      this.applyGuardIdlePose(npc, true, swing, dt, false)
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
      return true
    }
    pos.x += (post.x - pos.x) * Math.min(1, dt * 8)
    pos.z += (post.z - pos.z) * Math.min(1, dt * 8)
    pos.y = 0
    const delta = Math.atan2(Math.sin(post.yaw - npc.group.rotation.y), Math.cos(post.yaw - npc.group.rotation.y))
    npc.group.rotation.y += delta * Math.min(1, dt * 8)
    this.applyGuardIdlePose(npc, false, 0, dt, false)
    npc.body.position.y = 0
    return true
  }

  /** Drive synchronized squad patrol marching with leader heading and wingman formation slots. */
  private stepGuardSquads(dt: number): void {
    for (const sq of this.squads) {
      const leader = sq.leader
      if (!leader || leader.dead || leader.dying > 0 || leader.gone) continue
      if (leader.wallDefenseStandDownEpoch === this.southGate.closureEpoch && leader.wallRoute.length > 0) continue
      if (leader.palaceAlertEpoch === this.palace.alertEpoch && leader.palaceAlertEpoch > 0 && this.clock < this.palace.alertUntil) continue
      if (this.raiding && leader.alertedThreat && this.isThreatAlive(leader.alertedThreat)) continue
      const wp = sq.route[sq.waypoint]
      if (!wp) continue
      if ((isPalaceWallSquad(sq) || isOuterWallSquad(sq)) && sq.members.length >= FORMATION_MIN_MEMBERS && !this.raiding) {
        if (sq.nextFormationThinkAt === undefined) sq.nextFormationThinkAt = this.clock + 10 + Math.random() * 14
        if (this.clock >= sq.nextFormationThinkAt) {
          // A squad does not announce every cycle: the thought is an organic,
          // occasional decision rather than a constantly repeated bark.
          if (Math.random() < 0.58) {
            const line = isOuterWallSquad(sq)
              ? `${sq.name}整隊！沿外圍城牆分段巡防，逐一查看四面垛口！`
              : `${sq.name}整隊！登上皇宮城牆巡防，注意城內外動靜！`
            this.showThought(leader, line, 4.0, 'thought', false)
            recordMemory(leader.mind, '思量後決定編隊巡邏城牆')
          }
          sq.nextFormationThinkAt = this.clock + 18 + Math.random() * 24
        }
      }
      const lx = leader.group.position.x
      const ly = leader.group.position.y
      const lz = leader.group.position.z
      const dx = wp.x - lx
      const dz = wp.z - lz
      const dist = Math.hypot(dx, dz, (wp.y - ly) * 0.5)

      if (leader.talking) {
        // Hold formation only when the Emperor explicitly engages the squad leader in conversation.
        for (const m of sq.members) {
          m.target.copy(m.group.position)
          m.wait = Math.max(m.wait, 0.25)
        }
        continue
      }

      // When the South Gate is closed/closing, inner courtyard squads yield control to the
      // disciplined closed-gate garrison alert formation behind the gate!
      if (!isPalaceWallSquad(sq) && !isOuterWallSquad(sq) && ly < 2.2 && lz < SOUTH_GATE_Z - 0.15 && this.isSouthGateClosedOrClosing()) {
        continue
      }

      // When the South Gate is closed/closing, ground patrol squads never march blindly into the shut door:
      // they notice it, reverse/stay on their own side, and adjust patrol route thoughtfully!
      if (
        !isPalaceWallSquad(sq) &&
        !isOuterWallSquad(sq) &&
        ly < 2.2 &&
        this.isSouthGateClosedOrClosing() &&
        ((lz < SOUTH_GATE_Z - 0.5 && wp.z > SOUTH_GATE_Z - 0.5) ||
          (lz > SOUTH_GATE_Z + 0.5 && wp.z < SOUTH_GATE_Z + 0.5))
      ) {
        const insideSide = lz < SOUTH_GATE_Z
        sq.direction = sq.direction === 1 ? -1 : 1
        let foundSameSide = false
        for (let step = 1; step < sq.route.length; step += 1) {
          const idx = (sq.waypoint + step * sq.direction + sq.route.length) % sq.route.length
          const cand = sq.route[idx]!
          if ((insideSide && cand.z < SOUTH_GATE_Z - 1.0) || (!insideSide && cand.z > SOUTH_GATE_Z + 1.0)) {
            sq.waypoint = idx
            foundSameSide = true
            break
          }
        }
        if (foundSameSide && this.clock - leader.closedGateThinkAt > 8) {
          leader.closedGateThinkAt = this.clock
          const line = insideSide
            ? '皇宮大門已經緊閉，不可硬闖！隊伍改在皇城內沿牆巡守！'
            : '皇宮大門緊閉未開，隊伍先在外城主街橋頭巡防戒備！'
          this.showThought(leader, line, 4.2, 'thought', false)
          recordMemory(leader.mind, line)
        }
        sq.pause = Math.max(sq.pause, 1.0)
        leader.target.copy(leader.group.position)
        continue
      }

      if (dist < 1.05) {
        sq.pause -= dt
        if (sq.pause <= 0) {
          // Occasionally reverse patrol sweep spontaneously so patrol timing is never mechanical.
          if (!isPalaceWallSquad(sq) && !isOuterWallSquad(sq) && Math.random() < 0.14) sq.direction = sq.direction === 1 ? -1 : 1
          sq.waypoint = (sq.waypoint + sq.direction + sq.route.length) % sq.route.length
          sq.pause = 1.6 + Math.random() * 1.8
          if (this.clock - sq.lastOrderAt > 14) {
            sq.lastOrderAt = this.clock
            const nextWp = sq.route[sq.waypoint]
            const call =
              nextWp.y > 4
                ? this.isNight
                  ? `${sq.name}舉火把登城牆巡防，注意城外動靜！`
                  : `${sq.name}沿城牆垛口巡防，跟緊隊伍！`
                : nextWp.z > 26
                  ? `${sq.name}出皇宮大門巡查石橋，跟上！`
                  : nextWp.z > 19
                    ? `${sq.name}整隊前往皇宮大門巡防！`
                    : `${sq.name}保持隊形，繼續巡城！`
            this.showThought(leader, call, 3.4, 'thought', false)
            const wing = sq.members[1]
            if (wing) this.showThought(wing, '遵命！跟緊隊形！', 2.8, 'thought', false)
          }
        }
        leader.target.copy(leader.group.position)
        leader.wait = Math.max(leader.wait, 0.15)
      } else {
        sq.heading = Math.atan2(dx, dz)
        leader.target.copy(wp)
        leader.wait = 0
        leader.speed = isPalaceWallSquad(sq) || isOuterWallSquad(sq) ? 1.85 : 1.55
      }

      leader.mind.goal.label = ly > 3.5 ? `率領${sq.name}巡守城牆` : `率領${sq.name}整隊巡防`
      leader.mind.goal.type = 'patrol_gate'

      // Compute exact formation slots behind the leader; column formation on stairs & city wall ramparts!
      const fwdX = Math.sin(sq.heading)
      const fwdZ = Math.cos(sq.heading)
      const rightX = Math.cos(sq.heading)
      const rightZ = -Math.sin(sq.heading)
      const onWallOrStair = isPalaceWallSquad(sq) || isOuterWallSquad(sq) || ly > 0.6 || wp.y > 0.6
      const passingGate = lz > 20.8 || wp.z > 22.5
      const narrow = passingGate ? 0 : 1.05
      const offsets: [number, number][] = onWallOrStair
        ? [
            [0, -1.3],
            [0, -2.5],
            [0, -3.7],
            [0, -4.9],
            [0, -6.1],
          ]
        : [
            [-narrow, -1.4],
            [narrow, -1.4],
            [0, -2.75],
            [-narrow, -3.9],
            [narrow, -3.9],
          ]
      for (let i = 1; i < sq.members.length; i += 1) {
        const m = sq.members[i]
        if (m.palaceAlertEpoch === this.palace.alertEpoch && m.palaceAlertEpoch > 0 && this.clock < this.palace.alertUntil) continue
        if (m.wallDefenseStandDownEpoch === this.southGate.closureEpoch && m.wallRoute.length > 0) continue
        if (m.talking || (this.raiding && m.alertedThreat && this.isThreatAlive(m.alertedThreat))) continue
        if (isOuterWallSquad(sq)) {
          // Outer-rampart guards should occupy the whole square perimeter, not
          // form a single train behind the gamma leader. Each member patrols a
          // moving slot around the route, keeping all four walls staffed.
          const slot = Math.floor((i * sq.route.length) / sq.members.length)
          const patrolIndex = (sq.waypoint + sq.direction * slot + sq.route.length * 4) % sq.route.length
          const patrolPoint = sq.route[patrolIndex]!
          m.target.copy(patrolPoint)
          m.wait = 0
          m.speed = THREE.MathUtils.clamp(1.45 + Math.hypot(patrolPoint.x - m.group.position.x, patrolPoint.z - m.group.position.z) * 0.12, 1.45, 2.35)
          m.mind.goal.label = `分段巡守${sq.name}`
          m.mind.goal.type = 'patrol_gate'
          continue
        }
        const [lat, back] = offsets[(i - 1) % offsets.length]
        if (onWallOrStair) {
          // Follow the soldier directly ahead while respecting stair centerlines & wall corners via stepToward!
          const ahead = i === 1 ? leader : sq.members[i - 1]
          const aheadPos = ahead.group.position
          const distToLead = Math.hypot(aheadPos.x - m.group.position.x, aheadPos.z - m.group.position.z, (aheadPos.y - m.group.position.y) * 0.6)
          if (distToLead > 1.5) {
            m.target.copy(aheadPos)
            m.wait = 0
            m.speed = THREE.MathUtils.clamp(1.75 + (distToLead - 1.5) * 0.55, 1.75, 3.0)
          } else {
            m.target.copy(m.group.position)
            m.wait = 0.08
          }
        } else {
          let sx = THREE.MathUtils.clamp(lx + rightX * lat + fwdX * back, -20.0, 20.0)
          let sz = THREE.MathUtils.clamp(lz + rightZ * lat + fwdZ * back, -19.0, 33.2)
          // Keep wingmen cleanly single-file inside the narrow South Gate archway and never assign blocked stone piers or stair walls!
          const inNarrowGate = sz > 21.8 && sz < 30.2 && Math.abs(sx) > 1.35
          if (inNarrowGate || isOnStairOrWall(sx, sz) || this.isBlockedSpot(sx, sz, 0)) {
            const colX = THREE.MathUtils.clamp(lx - fwdX * (1.3 * i), -20.0, 20.0)
            const colZ = THREE.MathUtils.clamp(lz - fwdZ * (1.3 * i), -19.0, 33.2)
            const colBad = (colZ > 21.8 && colZ < 30.2 && Math.abs(colX) > 1.35) || isOnStairOrWall(colX, colZ) || this.isBlockedSpot(colX, colZ, 0)
            if (!colBad) {
              sx = colX
              sz = colZ
            } else {
              sx = lx
              sz = lz
            }
          }
          m.target.set(sx, 0, sz)
          m.wait = 0
          const lag = Math.hypot(sx - m.group.position.x, sz - m.group.position.z)
          m.speed = THREE.MathUtils.clamp(1.45 + lag * 0.45, 1.45, 2.55)
        }
        m.mind.goal.label = m.group.position.y > 3.5 ? `隨${sq.name}巡守城牆` : `隨${sq.name}列隊巡邏`
        m.mind.goal.type = 'patrol_gate'
      }
    }
  }

  /**
   * Chooses a real gate mouth before combatants cross a fortification ring.
   * This keeps pursuit from treating solid outer walls or the Palace wall as
   * open ground and repeatedly charging straight into the masonry.
   */
  private combatGateWaypoint(pos: THREE.Vector3, target: THREE.Vector3): { x: number; z: number } | null {
    if (pos.y >= 2.2 || target.y >= 2.2) return null
    const posOuter = Math.max(Math.abs(pos.x), Math.abs(pos.z)) > OUTER_WALL_DECK_INNER - 1.0
    const targetOuter = Math.max(Math.abs(target.x), Math.abs(target.z)) > OUTER_WALL_DECK_OUTER + 1.0
    if (posOuter !== targetOuter) {
      const gates = [
        { outer: { x: 0, z: -126 }, inner: { x: 0, z: -114 } },
        { outer: { x: 0, z: 126 }, inner: { x: 0, z: 114 } },
        { outer: { x: -126, z: 0 }, inner: { x: -114, z: 0 } },
        { outer: { x: 126, z: 0 }, inner: { x: 114, z: 0 } },
      ]
      let best = gates[0]!
      let bestCost = Infinity
      for (const gate of gates) {
        const from = posOuter ? gate.outer : gate.inner
        const to = posOuter ? gate.inner : gate.outer
        const cost = Math.hypot(from.x - pos.x, from.z - pos.z) + Math.hypot(to.x - target.x, to.z - target.z)
        if (cost < bestCost) {
          best = gate
          bestCost = cost
        }
      }
      const from = posOuter ? best.outer : best.inner
      const to = posOuter ? best.inner : best.outer
      // Once the NPC is already inside the 12m gate mouth, never send it back
      // to the inner marker. Recomputing the nearest marker at z≈-116.4 used
      // to alternate between -114 and -126 forever because the strict 2.4m
      // threshold changed side with floating-point rounding.
      const gateCrossDistance = best.outer.x !== best.inner.x
        ? Math.abs(pos.z - best.inner.z)
        : Math.abs(pos.x - best.inner.x)
      const gateMin = best.outer.x !== best.inner.x
        ? Math.min(best.outer.x, best.inner.x)
        : Math.min(best.outer.z, best.inner.z)
      const gateMax = best.outer.x !== best.inner.x
        ? Math.max(best.outer.x, best.inner.x)
        : Math.max(best.outer.z, best.inner.z)
      const gateAxis = best.outer.x !== best.inner.x ? pos.x : pos.z
      const gateSide: OuterGateSide = best.outer.x !== best.inner.x
        ? (best.outer.x > 0 ? 'east' : 'west')
        : (best.outer.z > 0 ? 'south' : 'north')
      // 破門後角色可能已跨過門扇平面，但仍被外圍牆環的幾何判定歸類在
      // outer ring（例如南門 z≈117.4）。此時若仍回傳 outer waypoint，
      // 角色會在門內側與 z=126 之間來回，永遠到不了城內士兵的近戰距離。
      // 只要位於破門門洞的橫向走廊，直接把追擊方向鎖向 inner marker。
      if (
        getOuterGateState(gateSide).mode === 'breached' &&
        gateAxis >= gateMin - 0.35 &&
        gateAxis <= gateMax + 0.35 &&
        gateCrossDistance < 9.0
      ) return to
      if (gateCrossDistance < 2.8 && gateAxis >= gateMin - 0.35 && gateAxis <= gateMax + 0.35) return to
      return Math.hypot(from.x - pos.x, from.z - pos.z) > 2.4 ? from : to
    }

    // 皇宮只有一個地面南門。保留中立門洞走廊，避免站在門洞內的角色
    // 反覆被判定為門內／門外，因而被送回隱形碰撞接縫。
    const inSouthGateCorridor = (point: THREE.Vector3): boolean =>
      Math.abs(point.x) < 1.85 && point.z > 22.6 && point.z < 31.8
    const posInCorridor = inSouthGateCorridor(pos)
    const targetInCorridor = inSouthGateCorridor(target)
    const posInsidePalace = Math.abs(pos.x) < 25.0 && pos.z > -25.0 && pos.z < 23.65
    const targetInsidePalace = Math.abs(target.x) < 25.0 && target.z > -25.0 && target.z < 23.65
    if (posInCorridor && !targetInCorridor) {
      return targetInsidePalace ? { x: 0, z: 22.9 } : { x: 0, z: 31.5 }
    }
    if (posInsidePalace !== targetInsidePalace) {
      const from = posInsidePalace ? { x: 0, z: 22.9 } : { x: 0, z: 31.5 }
      const to = posInsidePalace ? { x: 0, z: 31.5 } : { x: 0, z: 22.9 }
      return Math.hypot(from.x - pos.x, from.z - pos.z) > 2.4 ? from : to
    }
    return null
  }

  /** Gives each living combat target a stable key so pursuit does not reset steering every frame. */
  private combatNavigationKey(target: CombatTarget): string {
    const objectTarget = target as object
    let id = this.combatNavigationIds.get(objectTarget)
    if (id === undefined) {
      id = this.nextCombatNavigationId++
      this.combatNavigationIds.set(objectTarget, id)
    }
    return `combat:${id}`
  }

  /** Steers around the palace terrace, routes through gates, and climbs/descends city-wall staircases. */
  private stepToward(
    pos: THREE.Vector3,
    target: THREE.Vector3,
    maxStep: number,
    targetKeyOverride?: string,
  ): { dx: number; dz: number; moved: boolean } {
    let tx = target.x
    let tz = target.z
    const gateWaypoint = this.combatGateWaypoint(pos, target)
    if (gateWaypoint) {
      tx = gateWaypoint.x
      tz = gateWaypoint.z
    }
    const navigationTargetKey = targetKeyOverride ?? `${Math.round(tx * 2)}:${Math.round(target.y * 2)}:${Math.round(tz * 2)}`
    const remembered = this.navigationMemory.get(pos)
    if (remembered && remembered.targetKey !== navigationTargetKey) {
      this.navigationMemory.delete(pos)
    } else if (remembered) {
      remembered.ttl -= 1
      if (remembered.ttl <= 0) this.navigationMemory.delete(pos)
    }
    const ramp = sampleStairRampY(pos.x, pos.z, 0.05)
    const landing = isOnStairLanding(pos.x, pos.z, 0.05)
    // Direction-aware wall intent: prevents top-of-stair oscillation when following a teammate halfway down the ramp!
    const wantWall = target.y > OUTER_WALL_DECK_Y - 1.5 || (!!ramp && target.y > pos.y + 0.25)
    // The palace wall uses the 25.5m lane threshold, but every outer-wall
    // landing is far beyond it. Do not let that palace threshold skip the
    // outer landing's straight connector hand-off, or NPCs cut into the
    // perimeter route while their feet are still on the top steps.
    const onOuterWallSide = Math.max(Math.abs(pos.x), Math.abs(pos.z)) > 80
    const insideWallLane = !onOuterWallSide && (Math.abs(pos.x) >= 25.5 || Math.abs(pos.z) >= 25.5)
    // Clean, gap-free 4-state partition:
    // 1) onRampNow: physically on the stair ramp and not yet on the landing platform -> stay locked to stair centerline!
    // 2) onLandingNow: on the top landing platform (until entering the wall lane when climbing)
    // 3) onWallDeckNow: on the city wall deck perimeter
    // 4) ground: courtyard level
    const onRampNow = !!ramp && !landing
    // When climbing onto the wall, hand off monotonically to wall-ring navigation the instant we enter the wall lane (|x| or |z| >= 25.5)!
    const currentDeckY = pos.y < (WALL_DECK_Y + OUTER_WALL_DECK_Y) * 0.5 ? OUTER_WALL_DECK_Y : WALL_DECK_Y
    const onLandingNow = !onRampNow && !!landing && pos.y >= currentDeckY - 0.6 && !(wantWall && insideWallLane)
    const onWallDeckNow = !onRampNow && !onLandingNow && pos.y >= currentDeckY - 0.6

    if (onRampNow && ramp) {
      // RAIL-GUIDED STAIR CLIMB/DESCENT: While physically on a staircase ramp, ALWAYS march straight along
      // the exact centerline of that staircase (either up to topPoint or down to entryPoint) — NEVER cut sideways into railings!
      const goingUp = target.y > 0.5 && (wantWall || target.y > pos.y + 0.25)
      const dest = goingUp ? ramp.stair.topPoint : ramp.stair.entryPoint
      tx = dest.x
      tz = dest.z
    } else if (onLandingNow && landing) {
      // On top landing platform: exit cleanly onto wallPoint if staying on wall, or step straight onto top of ramp -> entryPoint if descending!
      if (wantWall) {
        const targetOnThisLanding = isOnStairLanding(target.x, target.z, 0.05) === landing
        const leavingOuterLanding = OUTER_WALL_STAIRS.includes(landing) && target.y >= OUTER_WALL_DECK_Y - 0.6
        if (!targetOnThisLanding && leavingOuterLanding) {
          // Cross the rendered landing-to-wall connector in two monotonic legs.
          // A direct diagonal to the deck centre cuts through the side railings
          // and makes soldiers appear to hit an invisible obstacle at the seam.
          const wallDist = Math.hypot(landing.wallPoint.x - pos.x, landing.wallPoint.z - pos.z)
          if (wallDist > 0.82) {
            tx = landing.wallPoint.x
            tz = landing.wallPoint.z
          } else {
            const connector = outerWallDeckConnectorPoint(landing)
            const connectorDist = Math.hypot(connector.x - pos.x, connector.z - pos.z)
            if (connectorDist > 0.36) {
              tx = connector.x
              tz = connector.z
            } else {
              const deck = outerWallDeckCenter(landing)
              tx = deck.x
              tz = deck.z
            }
          }
        } else if (!targetOnThisLanding) {
          tx = landing.wallPoint.x
          tz = landing.wallPoint.z
        }
      } else {
        const lateralErr =
          landing.axis === 'x'
            ? Math.abs(pos.z - landing.topPoint.z)
            : Math.abs(pos.x - landing.topPoint.x)
        // Once laterally centered on the staircase lane, march monotonically straight down to entryPoint!
        if (lateralErr > 0.45) {
          tx = landing.topPoint.x
          tz = landing.topPoint.z
        } else {
          tx = landing.entryPoint.x
          tz = landing.entryPoint.z
        }
      }
    } else if (onWallDeckNow) {
      if (!wantWall) {
        const stair = stairForNavigationTarget(target) ?? nearestWallStair(pos.x, pos.z, true)
        const outer = OUTER_WALL_STAIRS.includes(stair)
        const targetIsWallPoint = Math.hypot(target.x - stair.wallPoint.x, target.z - stair.wallPoint.z) < 0.55
        const targetIsTopPoint = Math.hypot(target.x - stair.topPoint.x, target.z - stair.topPoint.z) < 0.55
        const deckTarget = outer ? outerWallDeckCenter(stair) : stair.wallPoint
        const deckDist = Math.hypot(deckTarget.x - pos.x, deckTarget.z - pos.z)
        if (outer && targetIsWallPoint) {
          // A descent route's explicit wallPoint is authoritative; do not
          // replace it with the nearest stair while standing near a corner.
          if (deckDist > 1.3) {
            const ringPts = planWallPerimeterRoute(pos.x, pos.z, deckTarget.x, deckTarget.z)
            tx = ringPts[0].x
            tz = ringPts[0].z
          } else {
            tx = stair.wallPoint.x
            tz = stair.wallPoint.z
          }
        } else if (outer && targetIsTopPoint) {
          // Cross the outer-wall seam monotonically before entering the upper
          // landing. This prevents the deck collision resolver from pushing an
          // NPC back while the next frame aims diagonally at topPoint.
          if (deckDist > 1.3) {
            const ringPts = planWallPerimeterRoute(pos.x, pos.z, deckTarget.x, deckTarget.z)
            tx = ringPts[0].x
            tz = ringPts[0].z
          } else if (Math.hypot(stair.wallPoint.x - pos.x, stair.wallPoint.z - pos.z) > 0.82) {
            tx = stair.wallPoint.x
            tz = stair.wallPoint.z
          } else {
            tx = stair.topPoint.x
            tz = stair.topPoint.z
          }
        } else {
          const distWall = Math.hypot(deckTarget.x - pos.x, deckTarget.z - pos.z)
          if (outer && distWall <= 1.3) {
            const seamDist = Math.hypot(stair.wallPoint.x - pos.x, stair.wallPoint.z - pos.z)
            if (seamDist > 0.82) {
              tx = stair.wallPoint.x
              tz = stair.wallPoint.z
            } else {
              tx = stair.topPoint.x
              tz = stair.topPoint.z
            }
          } else if (distWall < 1.3) {
            tx = stair.topPoint.x
            tz = stair.topPoint.z
          } else {
            const ringPts = planWallPerimeterRoute(pos.x, pos.z, deckTarget.x, deckTarget.z)
            tx = ringPts[0].x
            tz = ringPts[0].z
          }
        }
      } else {
        // Staying on wall: route cleanly around corners so we never ram the
        // inner parapet cutting diagonally. Stair topPoint is intentionally
        // handed to this same planner; its open landing overlap is the proven
        // deck-to-stair transition and does not stop at the wall seam.
        const ringPts = planWallPerimeterRoute(pos.x, pos.z, target.x, target.z)
        tx = ringPts[0].x
        tz = ringPts[0].z
      }
    } else {
      // Ground-level navigation
      const targetOuterWall = target.y >= OUTER_WALL_DECK_Y - 0.6 && Math.max(Math.abs(target.x), Math.abs(target.z)) > 80
      if (wantWall && targetOuterWall) {
        // Outer ramparts are not reachable through the Palace south gate. Pick
        // the nearest real outer stair and first walk to its ground entry; once
        // on the ramp, the onRampNow branch above locks movement to its exact
        // centreline just like the proven Palace stair behaviour.
        const stair = stairForNavigationTarget(target) ?? nearestStairForGoal(pos.x, pos.z, target.y)
        const distEntry = Math.hypot(stair.entryPoint.x - pos.x, stair.entryPoint.z - pos.z)
        const alignedWithStair = stair.axis === 'x'
          ? Math.abs(pos.z - stair.entryPoint.z) < 0.95
          : Math.abs(pos.x - stair.entryPoint.x) < 0.95
        if ((distEntry < 1.35 && alignedWithStair) || (ramp && ramp.stair === stair)) {
          // The entrance is only the ground hand-off point. Once reached, aim
          // at the top point so the next micro-step enters sampleStairRampY;
          // otherwise the route would keep selecting the same entrance forever.
          tx = stair.topPoint.x
          tz = stair.topPoint.z
        } else {
          const outerWay = planOuterTownStep(pos.x, pos.z, stair.entryPoint.x, stair.entryPoint.z)
          if (outerWay) {
            tx = outerWay.tx
            tz = outerWay.tz
          } else {
            tx = stair.entryPoint.x
            tz = stair.entryPoint.z
          }
        }
      } else if (wantWall && pos.z > 27.2) {
        // Walk cleanly out of any Outer Town building, across the stone bridge, and through the South Gate first!
        const outerWay = planOuterTownStep(pos.x, pos.z, 0, 22.0)
        if (outerWay) {
          tx = outerWay.tx
          tz = outerWay.tz
        } else {
          tx = 0
          tz = 22.0
        }
      } else if (wantWall) {
        const stair = stairForNavigationTarget(target) ?? nearestStairForGoal(pos.x, pos.z, target.y)
        const distEntry = Math.hypot(stair.entryPoint.x - pos.x, stair.entryPoint.z - pos.z)
        const alignedWithStair =
          stair.axis === 'x'
            ? Math.abs(pos.z - stair.entryPoint.z) < 0.95
            : Math.abs(pos.x - stair.entryPoint.x) < 0.95
        if ((distEntry < 1.25 && alignedWithStair) || (ramp && ramp.stair === stair)) {
          tx = stair.topPoint.x
          tz = stair.topPoint.z
        } else {
          // If currently beside the stair balustrade/newel post on the courtyard side, swing cleanly in front
          // of the open entrance BEFORE turning into entryPoint so NPCs never clip the bottom corner post!
          const behindSouthCorner =
            stair.axis === 'x' &&
            pos.z < 21.4 &&
            Math.abs(pos.x) > Math.abs(stair.entryPoint.x) + 0.35
          const behindSideCorner =
            stair.axis === 'z' &&
            Math.abs(pos.x) < 21.4 &&
            pos.z < stair.entryPoint.z - 0.35
          if (behindSouthCorner) {
            tx = stair.entryPoint.x
            tz = 19.4
          } else if (behindSideCorner) {
            tx = stair.id === 'west' ? -19.4 : 19.4
            tz = stair.entryPoint.z
          } else {
            tx = stair.entryPoint.x
            tz = stair.entryPoint.z
          }
        }
      } else {
        // Outer stair ground entries sit beside the two bottom rail ends.  A
        // diagonal approach to the exact entryPoint can therefore catch the
        // rail's full-radius collider even though the centre of the doorway
        // is open.  First move through the clear, town-facing side of the
        // stair mouth, then take the final short step to the centre.  This
        // is only for an actual outer-stair entry target; ordinary town and
        // combat navigation keeps the existing obstacle planner unchanged.
        const groundEntryStair = OUTER_WALL_STAIRS.find((stair) =>
          Math.hypot(stair.entryPoint.x - tx, stair.entryPoint.z - tz) < 0.08 &&
          Math.abs(target.y) < 0.25,
        )
        if (groundEntryStair && Math.hypot(pos.x - tx, pos.z - tz) < 2.5) {
          const entrySignX = Math.sign(groundEntryStair.entryPoint.x || 1)
          const entrySignZ = Math.sign(groundEntryStair.entryPoint.z || 1)
          // Move just beyond the exposed end of the side rails first.  The
          // second leg then approaches the open stair mouth squarely instead
          // of cutting through a rail corner with the NPC radius.
          const clearX = groundEntryStair.axis === 'x'
            ? groundEntryStair.entryPoint.x - entrySignX * 0.86
            : groundEntryStair.entryPoint.x
          const clearZ = groundEntryStair.axis === 'x'
            ? groundEntryStair.entryPoint.z
            : groundEntryStair.entryPoint.z - entrySignZ * 0.86
          if (Math.hypot(pos.x - clearX, pos.z - clearZ) > 0.18) {
            tx = clearX
            tz = clearZ
          }
        }
        const outerWay = planOuterTownStep(pos.x, pos.z, tx, tz)
        // 外圍城門地面目標同樣必須通過外城障礙規劃；不能因目標在世界邊界
        // 就退回直線，否則從側面接近城門時會斜切樓梯底部欄杆或建築外牆。
        if (outerWay && !groundEntryStair) {
          tx = outerWay.tx
          tz = outerWay.tz
        } else if (!groundEntryStair && Math.max(Math.abs(target.x), Math.abs(target.z)) <= 80) {
        const crossingOut = pos.z < 24.0 && tz > 27.5
        const crossingIn = pos.z > 28.0 && tz < 24.0
        if ((crossingOut || crossingIn) && Math.abs(pos.x) > 1.7) {
          tx = 0
          tz = crossingOut ? 23.2 : 29.2
        } else if (pos.x < -20.0 && pos.z >= 11.2 && pos.z < 13.1 && tx > -20.0) {
          // Exiting West staircase: clear newel post (z >= 12.4), then advance monotonically into open courtyard!
          tx = pos.z < 12.4 ? -22.8 : -19.2
          tz = 13.3
        } else if (pos.x > 20.0 && pos.z >= 11.2 && pos.z < 13.1 && tx < 20.0) {
          // Exiting East staircase: clear newel post (z >= 12.4), then advance monotonically into open courtyard!
          tx = pos.z < 12.4 ? 22.8 : 19.2
          tz = 13.3
        } else if (pos.z > 20.0 && pos.x <= -4.6 && pos.x >= -6.4 && tz < 20.0) {
          // Exiting South-West staircase: clear newel post (x >= -5.3), then advance monotonically into open courtyard!
          tx = -4.4
          tz = pos.x < -5.3 ? 22.8 : 19.2
        } else if (pos.z > 20.0 && pos.x >= 4.6 && pos.x <= 6.4 && tz < 20.0) {
          // Exiting South-East staircase: clear newel post (x <= 5.3), then advance monotonically into open courtyard!
          tx = 4.4
          tz = pos.x > 5.3 ? 22.8 : 19.2
        } else if (tz > 20.4 && Math.abs(tx) > 4.2 && pos.z < 20.6 && Math.abs(pos.x) > 5.2) {
          // Approaching a South staircase apron from the courtyard: swing cleanly in front of the entrance to avoid the balustrade!
          tx = Math.sign(tx) * 4.4
          tz = 19.3
        } else if (Math.abs(tx) > 20.4 && tz > 11.0 && tz < 14.8 && Math.abs(pos.x) < 20.6 && pos.z < 12.2) {
          // Approaching a West/East staircase apron from beside its balustrade: swing cleanly outside the newel post first!
          tx = Math.sign(tx) * 19.3
          tz = 13.3
        } else {
          const enteringPalaceStairs = Math.abs(pos.x) < 3.7 && Math.abs(tx) < 3.7 && tz < 2.6
          if (!enteringPalaceStairs) {
            if (pos.z < -2.0 && tz < -2.0 && (Math.sign(pos.x || 1) !== Math.sign(tx || 1) || Math.abs(tx) < 16.0)) {
              // Routing around the solid enlarged Palace Terrace from West <-> East side: swing around the south front first!
              tx = pos.x < 0 ? -17.2 : 17.2
              tz = 2.0
            } else if (pos.z >= -2.4 && tz < -2.4 && Math.abs(pos.x) < 16.2 && Math.abs(tx) > 15.8) {
              // Heading behind the enlarged Palace Terrace from the south plaza: round the nearer terrace corner first!
              tx = tx < 0 ? -17.2 : 17.2
              tz = 2.0
            } else if (pos.z < -1.8 && tz < -1.8 && Math.abs(tx) < 16.0) {
              tz = 2.0
            }
          }
        }
        }
      }
    }

    const dx = tx - pos.x
    const dz = tz - pos.z
    const dist = Math.hypot(dx, dz)
    if (dist < 0.05) return { dx: 0, dz: 0, moved: false }
    const step = Math.min(dist, maxStep)
    const prevX = pos.x
    const prevZ = pos.z
    const nx = pos.x + (dx / dist) * step
    const nz = pos.z + (dz / dist) * step

    const res = stepGroundedPosition(pos.x, pos.y, pos.z, nx, nz, 0.32)
    const directProgress = Math.hypot(res.x - prevX, res.z - prevZ)
    // Collision resolution can report moved=true after only a tiny positional
    // correction. Treat that as blocked too, otherwise the next frame aims at
    // the same obstacle and the actor visibly rocks in place.
    const directBlocked = !res.moved || (dist > 0.35 && directProgress < Math.max(0.035, step * 0.35))
    // Probe an invisible corridor before the actor reaches an obstacle. The
    // previous planner only reacted after the current micro-step collided,
    // which made NPCs press against long walls/railings and oscillate.
    // Ramps stay centerline-locked; probing sideways on a stair would make a
    // valid climb incorrectly choose a railing detour.
    const lookAhead = Math.min(2.4, Math.max(1.0, maxStep * 4.0))
    const structuredWallRoute = onRampNow || onLandingNow || onWallDeckNow ||
      Math.max(Math.abs(pos.x), Math.abs(pos.z), Math.abs(target.x), Math.abs(target.z)) > 80 ||
      target.y > 5
    const forwardProbe = !structuredWallRoute && dist > 0.18
      ? stepGroundedPosition(
          prevX,
          pos.y,
          prevZ,
          prevX + (dx / dist) * lookAhead,
          prevZ + (dz / dist) * lookAhead,
          0.32,
        )
      : null
    const forwardProgress = forwardProbe
      ? Math.hypot(forwardProbe.x - prevX, forwardProbe.z - prevZ)
      : lookAhead
    const forwardBlocked = !!forwardProbe && (
      !forwardProbe.moved ||
      forwardProgress < lookAhead * 0.58 ||
      Math.hypot(
        forwardProbe.x - (prevX + (dx / dist) * lookAhead),
        forwardProbe.z - (prevZ + (dz / dist) * lookAhead),
      ) > 0.62
    )
    const needsDetour = directBlocked || forwardBlocked
    if (needsDetour && !onRampNow && (onWallDeckNow || onLandingNow)) {
      // On the elevated outer wall, never press directly into a parapet or
      // stair-side railing. Slide along the wall tangent first, then nudge
      // toward the deck centreline (away from the inner landing edge).
      const xWall = Math.abs(pos.x) > Math.abs(pos.z)
      const tangentX = xWall ? 0 : Math.sign(dx || 1)
      const tangentZ = xWall ? Math.sign(dz || 1) : 0
      const normalX = xWall ? Math.sign(pos.x || 1) : 0
      const normalZ = xWall ? 0 : Math.sign(pos.z || 1)
      const wallCandidates: [number, number][] = [
        [tangentX * step, tangentZ * step],
        [-tangentX * step, -tangentZ * step],
        [normalX * step * 0.75, normalZ * step * 0.75],
        [-normalX * step * 0.75, -normalZ * step * 0.75],
      ]
      let bestWall: { x: number; y: number; z: number; score: number; dx: number; dz: number } | null = null
      const wallMemory = this.navigationMemory.get(pos)
      for (const [cdx, cdz] of wallCandidates) {
        const alt = stepGroundedPosition(prevX, pos.y, prevZ, prevX + cdx, prevZ + cdz, 0.32)
        if (!alt.moved) continue
        const continuity = wallMemory ? (cdx * wallMemory.dx + cdz * wallMemory.dz) / Math.max(0.001, step * step) : 0
        const score = Math.hypot(tx - alt.x, tz - alt.z) - continuity * 0.18
        if (!bestWall || score < bestWall.score) bestWall = { x: alt.x, y: alt.y, z: alt.z, score, dx: cdx, dz: cdz }
      }
      if (bestWall) {
        pos.set(bestWall.x, bestWall.y, bestWall.z)
        this.navigationMemory.set(pos, { targetKey: navigationTargetKey, dx: bestWall.dx, dz: bestWall.dz, ttl: 60 })
        return { dx: bestWall.x - prevX, dz: bestWall.z - prevZ, moved: true }
      }
    }
    if (needsDetour && pos.y < 5.0 && !wantWall) {
      // Smooth tangent & railing-aware slide deflection around corners (palace terrace, stairs, balustrades, bridge railings, gate piers).
      const ux = dx / dist
      const uz = dz / dist
      const nearSouthBridgeRail =
        pos.y < 1.0 && pos.z >= 31.8 && pos.z <= 40.2 && Math.abs(pos.x) >= 2.6 && Math.abs(pos.x) <= 4.75
      const onPalaceStairZone = pos.z <= 1.5 && pos.z >= -9.0 && Math.abs(pos.x) <= 4.6
      const candidates: [number, number][] = nearSouthBridgeRail
        ? [
            // Slide cleanly parallel to the stone bridge railing toward the target or nearest open bridge mouth!
            [0, (Math.abs(dz) > 0.15 ? Math.sign(dz) : pos.z < 36 ? -1 : 1) * step],
            [0, (pos.z < 36 ? -1 : 1) * step],
            // Nudge AWAY from the railing (inward toward bridge center if inside, outward away from rail if outside)
            [(Math.abs(pos.x) < 3.65 ? -Math.sign(pos.x || 1) : Math.sign(pos.x || 1)) * step * 0.85, 0],
            [-uz * step * 0.9, ux * step * 0.9],
            [uz * step * 0.9, -ux * step * 0.9],
          ]
        : onPalaceStairZone
          ? [
              [-Math.sign(pos.x || 1) * step * 0.9, (dz < 0 ? -1 : 1) * step * 0.45],
              [-Math.sign(pos.x || 1) * step * 0.95, 0],
              [0, (dz < 0 ? -1 : 1) * step * 0.9],
              [-uz * step * 0.9, ux * step * 0.9],
              [uz * step * 0.9, -ux * step * 0.9],
            ]
          : [
              [-uz * step * 0.9, ux * step * 0.9],
              [uz * step * 0.9, -ux * step * 0.9],
              [(ux - uz) * 0.65 * step, (uz + ux) * 0.65 * step],
              [(ux + uz) * 0.65 * step, (uz - ux) * 0.65 * step],
              [-Math.sign(pos.x || 1) * step * 0.85, pos.z > 19 ? -step * 0.85 : pos.z < -4.5 ? step * 0.85 : 0],
            ]
      let bestGround: { x: number; y: number; z: number; score: number; dx: number; dz: number } | null = null
      const groundMemory = this.navigationMemory.get(pos)
      for (const [cdx, cdz] of candidates) {
        const alt = stepGroundedPosition(prevX, pos.y, prevZ, prevX + cdx, prevZ + cdz, 0.32)
        if (!alt.moved) continue
        const continuity = groundMemory ? (cdx * groundMemory.dx + cdz * groundMemory.dz) / Math.max(0.001, step * step) : 0
        const score = Math.hypot(tx - alt.x, tz - alt.z) - continuity * 0.62
        if (!bestGround || score < bestGround.score) bestGround = { x: alt.x, y: alt.y, z: alt.z, score, dx: cdx, dz: cdz }
      }
      if (bestGround) {
        pos.set(bestGround.x, bestGround.y, bestGround.z)
        this.navigationMemory.set(pos, { targetKey: navigationTargetKey, dx: bestGround.dx, dz: bestGround.dz, ttl: 60 })
        return { dx: bestGround.x - prevX, dz: bestGround.z - prevZ, moved: true }
      }
    }
    if (needsDetour) {
      // Persistent local detour for every soldier, including stair and wall
      // patrols. A single tangent nudge is not enough at a crenellation corner:
      // keep probing both sides of the intended heading and take the walkable
      // candidate that makes the most progress toward the actual waypoint.
      const ux = dx / dist
      const uz = dz / dist
      const detourStep = Math.max(step, 0.14)
      const detours: [number, number][] = [
        [-uz * detourStep, ux * detourStep],
        [uz * detourStep, -ux * detourStep],
        [-uz * detourStep * 1.8 + ux * detourStep * 0.55, ux * detourStep * 1.8 + uz * detourStep * 0.55],
        [uz * detourStep * 1.8 + ux * detourStep * 0.55, -ux * detourStep * 1.8 + uz * detourStep * 0.55],
        [ux * detourStep * 0.65, uz * detourStep * 0.65],
      ]
      let bestAlt: { x: number; y: number; z: number; score: number } | null = null
      for (const [cdx, cdz] of detours) {
        const alt = stepGroundedPosition(prevX, pos.y, prevZ, prevX + cdx, prevZ + cdz, 0.32)
        if (!alt.moved) continue
        const rememberedDetour = this.navigationMemory.get(pos)
        const continuity = rememberedDetour ? (cdx * rememberedDetour.dx + cdz * rememberedDetour.dz) / Math.max(0.001, detourStep * detourStep) : 0
        const score = Math.hypot(tx - alt.x, tz - alt.z) + Math.abs(target.y - alt.y) * 0.35 - continuity * 0.62
        if (!bestAlt || score < bestAlt.score) bestAlt = { x: alt.x, y: alt.y, z: alt.z, score }
      }
      if (bestAlt) {
        pos.set(bestAlt.x, bestAlt.y, bestAlt.z)
        this.navigationMemory.set(pos, { targetKey: navigationTargetKey, dx: bestAlt.x - prevX, dz: bestAlt.z - prevZ, ttl: 60 })
        return { dx: bestAlt.x - prevX, dz: bestAlt.z - prevZ, moved: true }
      }
    }
    if (!directBlocked) {
      const activeMemory = this.navigationMemory.get(pos)
      if (activeMemory) activeMemory.ttl = Math.max(activeMemory.ttl - 1, 0)
    }
    pos.set(res.x, res.y, res.z)
    return { dx: res.x - prevX, dz: res.z - prevZ, moved: res.moved }
  }

  /** Plans a scenic city-wall stroll for a citizen or official: climb nearest stairs -> walk rampart -> descend stairs. */
  private startWallStroll(npc: Npc): void {
    // Keep the route inside the same wall system from start to finish. The old
    // route always selected an inner-palace descent stair, so an NPC starting
    // on the outer rampart could climb an outer stair and then be sent toward
    // an inner-wall waypoint that the outer perimeter can never reach.
    const outerWall = Math.max(Math.abs(npc.group.position.x), Math.abs(npc.group.position.z)) > 80
    const wallStairs = outerWall ? OUTER_WALL_STAIRS : WALL_STAIRS
    const wallDeckY = outerWall ? OUTER_WALL_DECK_Y : WALL_DECK_Y
    const ringMid = outerWall ? (OUTER_WALL_DECK_INNER + OUTER_WALL_DECK_OUTER) * 0.5 : 26.8
    const ascentStair = nearestWallStair(npc.group.position.x, npc.group.position.z, false)
    const ascentIndex = Math.max(0, wallStairs.indexOf(ascentStair))
    const descentStair = wallStairs[(ascentIndex + 1 + Math.floor(Math.random() * 2)) % wallStairs.length] ?? wallStairs[0]!
    const cornerOutlook: Point3 =
      ascentStair.axis === 'x'
        ? { x: 0, y: wallDeckY, z: Math.sign(ascentStair.entryPoint.z || 1) * ringMid }
        : { x: Math.sign(ascentStair.entryPoint.x || 1) * ringMid, y: wallDeckY, z: -15 }
    const ascentRoute = planStairAscent(ascentStair)
    const descentRoute = planStairDescent(descentStair)
    if (outerWall) {
      // The stair wallPoint is the inner landing edge. Add a separate center
      // deck waypoint so the guard does not scrape the inner parapet after
      // climbing or before descending.
      ascentRoute.push(outerWallDeckCenter(ascentStair))
      // Skip the inner-edge wallPoint on descent; the safe deck centreline
      // leads directly to the highest tread/top landing without scraping it.
      descentRoute.shift()
      descentRoute.unshift(outerWallDeckCenter(descentStair))
    }
    npc.wallRoute = [
      ...ascentRoute,
      ...planWallPerimeterRoute(
        outerWall ? outerWallDeckCenter(ascentStair).x : ascentStair.wallPoint.x,
        outerWall ? outerWallDeckCenter(ascentStair).z : ascentStair.wallPoint.z,
        cornerOutlook.x,
        cornerOutlook.z,
      ),
      ...planWallPerimeterRoute(cornerOutlook.x, cornerOutlook.z, descentRoute[0]!.x, descentRoute[0]!.z),
      ...descentRoute,
    ]
    const first = npc.wallRoute.shift()
    if (first) npc.target.set(first.x, first.y, first.z)
    npc.mind.goal.label = '登城牆遠眺皇城風光'
    npc.wait = 0
    this.showThought(
      npc,
      this.isNight ? '登城樓看看皇城夜景與萬家燈火！' : '走上城牆吹吹風，眺望全城氣象！',
      4.0,
      'thought',
      false,
    )
  }

  /**
   * Ordinary guards belong to the outer garrison once they are not in a named
   * palace-duty squad. Keep autonomous destinations outside the palace terrace
   * so a completed thought/rest cycle cannot pull the whole garrison inward.
   */
  private assignGuardOuterDutyTarget(npc: Npc, goal: AiGoal): boolean {
    if (npc.kind !== 'guard') return false
    // Alpha keeps the south-gate approach, beta the inner rampart, and delta
    // the inner stores. Gamma is explicitly outer-wall duty. Named squads are
    // normally driven by stepGuardSquads, but this protects explicit orders
    // and post-combat reassignment as well.
    const innerDutySquad = npc.squadId === 'alpha' || npc.squadId === 'beta' || npc.squadId === 'delta'
    if (innerDutySquad) return false

    if (goal.type === 'patrol_wall' && Math.max(Math.abs(npc.group.position.x), Math.abs(npc.group.position.z)) > 80) {
      this.startWallStroll(npc)
      return true
    }
    if (
      goal.type === 'patrol_gate' ||
      goal.type === 'patrol_wall' ||
      goal.type === 'rest' ||
      goal.type === 'recover' ||
      goal.type === 'slack_off' ||
      goal.type === 'inspect'
    ) {
      const sp = randomOuterStreetPoint()
      npc.activeBuildingId = null
      npc.buildingSpotActivity = null
      npc.buildingFace = null
      npc.target.set(sp.x, 0, sp.z)
      npc.wait = 0
      return true
    }
    return false
  }

  private pickTarget(npc: Npc): void {
    // Guards are stationed throughout the outer town and perimeter. Their
    // generic fallback must not use the civilian inner-city home-radius logic,
    // otherwise every idle/rethinking guard slowly reconverges on the palace.
    if (npc.kind === 'guard' && !(npc.squadId === 'alpha' || npc.squadId === 'beta' || npc.squadId === 'delta')) {
      const sp = randomOuterStreetPoint()
      npc.target.set(sp.x, 0, sp.z)
      return
    }
    if (npc.group.position.z > 36.0 || npc.home.z > 36.0) {
      const sp = randomOuterStreetPoint()
      npc.target.set(sp.x, 0, sp.z)
      return
    }
    for (let attempt = 0; attempt < 16; attempt += 1) {
      const angle = Math.random() * Math.PI * 2
      const r = Math.sqrt(Math.random()) * npc.home.r
      const tx = THREE.MathUtils.clamp(npc.home.x + Math.cos(angle) * r, -20.2, 20.2)
      const tz = THREE.MathUtils.clamp(npc.home.z + Math.sin(angle) * r, 2.0, 20.2)
      if (!isOnStairOrWall(tx, tz) && !this.isBlockedSpot(tx, tz, 0)) {
        npc.target.set(tx, 0, tz)
        return
      }
    }
    npc.target.set(0, 0, 8)
  }

  private pickThought(npc: Npc, near: number): string {
    if (npc.kind === 'commoner') {
      const moodLines =
        npc.mood >= 70
          ? ['今日風調雨順，家中米缸也漸漸充實了。', '日子安穩，孩子們也能安心讀書長大。', '市集熱鬧有生氣，這樣的日子真叫人踏實。']
          : npc.mood >= 40
            ? ['米價若能再穩些，街坊日子就好過了。', '城裡雖還算安穩，家中開銷仍得仔細盤算。', '盼今年收成平順，別再添什麼風波。']
            : ['米價高得嚇人，家裡快要揭不開鍋了。', '這日子越過越苦，究竟誰肯替百姓做主？', '城裡人心惶惶，再這樣下去遲早要出事。']
      return moodLines[Math.floor(Math.random() * moodLines.length)]!
    }
    const lines = LINES[npc.kind]
    const line = npc.mood >= 70 ? lines.good : npc.mood >= 40 ? lines.mid : lines.bad
    // Out of earshot they also think things they would never say aloud; those stay silent bubbles.
    const aside = ASIDES[npc.kind]
    return near > 13 && aside.length && Math.random() < 0.45 ? aside[Math.floor(Math.random() * aside.length)] : line
  }

  private showThought(
    npc: Npc,
    text: string,
    seconds = 4.5,
    channel: 'thought' | 'talk' = 'thought',
    voiced = true,
  ): void {
    // 命令本身仍照常執行；這裡只節流昂貴的泡泡繪製、貼圖更新與語音觸發。
    // 每名 NPC 至少間隔約 2.6 秒，且全體每 0.5 秒最多顯示 8 則思想，
    // 避免群體同時收到命令時在極短間隔內反覆重繪文字與建立暫存物件。
    if (channel === 'thought') {
      if (this.clock < npc.thoughtCooldownUntil) return
      if (this.clock - this.thoughtWindowAt >= 0.5) {
        this.thoughtWindowAt = this.clock
        this.thoughtWindowCount = 0
      }
      if (this.thoughtWindowCount >= 8) return
      this.thoughtWindowCount += 1
      npc.thoughtCooldownUntil = this.clock + (voiced ? 3.2 : 2.6) + Math.random() * 0.8
    }
    const near = this.emperorPos ? npc.group.position.distanceTo(this.emperorPos) : Infinity
    if (voiced && near < 25 && this.speak && (channel === 'talk' || this.clock - this.lastSpeakAt > 2.4)) {
      this.lastSpeakAt = this.clock
      this.speak(text, npc, channel)
    }
    npc.thought = text
    npc.thoughtAge = 0
    // A spoken remark is followed by a quiet stretch, so the crowd never chatters over itself.
    npc.thoughtNext = seconds + (voiced ? 9 : 5) + Math.random() * 8
    // 遠距離 NPC 仍保留思想狀態，但其 Visual Actor 已拆離；不要在代理狀態
    // 重新整理 Sprite、Canvas 紋理或清理子樹，避免低頻 AI 觸發昂貴視覺工作。
    if (!npc.visualActive) return
    // Hot reloads or older spawned NPCs can leave an extra overhead bubble anywhere in the
    // object tree. Keep exactly one canonical thought Sprite per NPC before new text appears.
    if (npc.bubble.parent !== npc.group) npc.group.add(npc.bubble)
    const staleBubbles: THREE.Object3D[] = []
    npc.group.traverse(child => {
      if (child !== npc.bubble && child instanceof THREE.Sprite) staleBubbles.push(child)
    })
    for (const child of staleBubbles) {
      const material = (child as THREE.Sprite).material as THREE.SpriteMaterial
      const oldMap = material?.map ?? undefined
      child.removeFromParent()
      this.disposeObject(child, oldMap ?? undefined)
    }
    if (npc.bubbleShown !== text) this.drawBubble(npc, text)
  }

  /** Closest NPC the emperor could speak to, or null. */
  nearest(pos: THREE.Vector3, maxDist = 3.2): Npc | null {
    let best: Npc | null = null
    let bestDist = maxDist
    for (const npc of this.npcs) {
      if (npc.dead || npc.dying > 0 || npc.gone || npc.hp <= 0 || npc.isRebel) continue
      const d = npc.group.position.distanceTo(pos)
      if (d < bestDist) {
        best = npc
        bestDist = d
      }
    }
    return best
  }

  /** A commoner may expose a pending request while walking to the Emperor or briefly waiting after arrival. */
  private visibleTalkRequest(npc: Npc): NpcRequest | null {
    const req = npc.mind.request
    const petitionWindow = npc.mind.goal.type === 'petition' || npc.mind.goal.secretTopic === 'petition_arrived'
    if (npc.kind !== 'commoner' || !petitionWindow || !req || req.resolved) return null
    return { ...req, approveEffect: { ...req.approveEffect } }
  }

  beginTalk(npc: Npc, emperor: THREE.Vector3): TalkView {
    this.stopProfessionWork(npc)
    this.wakeUpFromSleep(npc)
    npc.buildingErrandLeft = 0
    npc.orderActiveWhileTalking = false
    this.talker = npc
    npc.talking = true
    npc.bow = 0
    npc.kneel = 0
    if (npc.chatPartner) {
      npc.chatPartner.chatPartner = null
      npc.chatPartner = null
    }
    this.face(npc, emperor)
    const kneeling = false
    if (!npc.mind.request || (npc.mind.request.resolved && this.clock >= npc.mind.nextRequestAt)) {
      npc.mind.request = generateNpcRequest(npc.kind, npc.persona, this.city, npc.mind.rumor)
    }
    const req = npc.mind.request
    const greet = LINES[npc.kind].greet
    const opening = req && !req.resolved ? `${greet} ${req.askLine}` : greet
    this.showThought(npc, greet, 6, 'talk')
    const squad = npc.squadId ? this.squads.find(s => s.id === npc.squadId) : null
    return {
      name: npc.name,
      title: npc.title,
      kind: npc.kind,
      gender: npc.gender,
      persona: npc.persona,
      mood: npc.mood,
      line: opening,
      kneeling,
      activity: describeActivity(npc.mind),
      rumor: npc.mind.rumor,
      memories: [...npc.mind.memories].slice(-3).reverse(),
      squadName: squad ? squad.name : null,
      request: req,
      showRequest: this.visibleTalkRequest(npc) !== null,
    }
  }

  reply(choice: TalkChoice): TalkReply | null {
    const npc = this.talker
    if (!npc || npc.dead || npc.dying > 0 || npc.gone) return null
    const lines = LINES[npc.kind]
    // When talking to an official and clicking "ask / 聽取進言", deliver rich real-time strategic counsel!
    if (choice === 'ask' && npc.kind === 'official') {
      const counsel = craftOfficialCounsel(npc.title, npc.persona, this.city, npc.mind.rumor)
      const plan = planOfficialRightAction(npc.title, npc.persona, this.city, npc.mind.rumor)
      npc.mood = THREE.MathUtils.clamp(npc.mood + 6, 5, 100)
      recordMemory(npc.mind, `向陛下進言國政，並自請${plan.label}`)
      this.assignGoal(npc, {
        type: 'inspect',
        landmark: plan.landmark,
        label: plan.label,
        reason: plan.reason,
        duration: 7.5,
        elapsed: 0,
      })
      if (this.speak) this.speak(lines.ask, npc, 'talk')
      this.showThought(npc, counsel, 6, 'talk', false)
      return {
        line: `${counsel} 臣稍後也會自主「${plan.label}」。`,
        mood: npc.mood,
        activity: describeActivity(npc.mind),
        memories: [...npc.mind.memories].slice(-3).reverse(),
        decision: `進言後將自主「${plan.label}」`,
        rumor: npc.mind.rumor,
        request: npc.mind.request,
        showRequest: this.visibleTalkRequest(npc) !== null,
      }
    }
    const line = choice === 'praise' ? lines.praise : choice === 'scold' ? lines.scold : lines.ask
    const delta = choice === 'praise' ? 14 : choice === 'scold' ? -18 : 4
    npc.mood = THREE.MathUtils.clamp(npc.mood + delta, 5, 100)
    recordMemory(
      npc.mind,
      choice === 'praise' ? '蒙陛下親口嘉獎，心中倍感鼓舞' : choice === 'scold' ? '遭陛下當面訓斥，心中暗自警醒' : '向陛下當面稟報城中近況',
    )
    // The answer is heard in their own voice; the panel shows the same words.
    if (this.speak) this.speak(line, npc, 'talk')
    // The conversation leaves a mark: their next thought reflects how it went (shown, not spoken).
    this.showThought(npc, AFTER[npc.persona][choice], 6, 'talk', false)
    return {
      line,
      mood: npc.mood,
      activity: describeActivity(npc.mind),
      memories: [...npc.mind.memories].slice(-3).reverse(),
      rumor: npc.mind.rumor,
      request: npc.mind.request,
      showRequest: this.visibleTalkRequest(npc) !== null,
    }
  }

  /** Directly approve or decline the talking NPC's active request via dialogue choice. */
  resolveTalkRequest(decision: 'approved' | 'declined'): TalkReply | null {
    const npc = this.talker
    if (!npc || npc.dead || npc.dying > 0 || npc.gone) return null
    const res = resolveNpcRequest(npc.mind, npc.kind, decision, this.clock)
    if (!res) return null
    return this.applySpeechOutcome(npc, res)
  }

  private applySpeechOutcome(npc: Npc, res: ReturnType<typeof respondToEmperorSpeech>): TalkReply {
    npc.mood = THREE.MathUtils.clamp(npc.mood + res.moodDelta, 5, 100)
    recordMemory(npc.mind, res.memory)
    if (res.order) {
      this.executeEmperorOrder(npc, res.order)
    }
    if (res.nextGoal) {
      if (npc.kind === 'guard' && res.nextGoal.type !== 'patrol_gate') npc.squadId = null
      this.assignGoal(npc, res.nextGoal)
    }
    if (res.resolvedRequest) {
      if (res.resolvedRequest.outcome === 'approved' && res.resolvedRequest.id === 'market_watch') {
        const freeGuard = this.npcs.find(
          g => g.kind === 'guard' && !g.dead && g.dying === 0 && !g.gone && !g.talking && !this.raiding,
        )
        if (freeGuard) {
          freeGuard.squadId = null
          this.assignGoal(freeGuard, {
            type: 'patrol_gate',
            landmark: 'market',
            label: '奉旨前往東市集加強巡護',
            reason: '陛下答應街坊加強市集治安',
            duration: 9,
            elapsed: 0,
          })
          this.showThought(freeGuard, '遵旨！這便去東市集加強巡防！', 3.6, 'thought', false)
        }
      }
      this.onRequestResolved?.({
        npcName: npc.name,
        npcTitle: npc.title,
        kind: npc.kind,
        requestId: res.resolvedRequest.id,
        requestTitle: res.resolvedRequest.title,
        outcome: res.resolvedRequest.outcome,
        effect: res.resolvedRequest.effect,
      })
    }
    if (this.speak) this.speak(LINES[npc.kind][res.voiceHint], npc, 'talk')
    this.showThought(npc, res.line, 6, 'talk', false)
    return {
      line: res.line,
      mood: npc.mood,
      activity: describeActivity(npc.mind),
      memories: [...npc.mind.memories].slice(-3).reverse(),
      decision: res.autonomousDecision,
      rumor: npc.mind.rumor,
      request: npc.mind.request,
      showRequest: this.visibleTalkRequest(npc) !== null,
      resolvedRequest: res.resolvedRequest
        ? {
            id: res.resolvedRequest.id,
            title: res.resolvedRequest.title,
            outcome: res.resolvedRequest.outcome,
            effectSummary: res.resolvedRequest.effect?.summary ?? null,
          }
        : null,
    }
  }

  /** Free-form natural Traditional Chinese conversation: no formulaic command syntax required. */
  converse(utterance: string): TalkReply | null {
    const npc = this.talker
    if (!npc || npc.dead || npc.dying > 0 || npc.gone) return null
    const res = respondToEmperorSpeech(utterance, {
      role: npc.kind,
      name: npc.name,
      title: npc.title,
      persona: npc.persona,
      mood: npc.mood,
      mind: npc.mind,
      city: this.city,
      nowClock: this.clock,
      currentCommandMode: npc.commandMode,
    })
    npc.mind.lastEmperorTopic = utterance.trim().slice(0, 24)
    return this.applySpeechOutcome(npc, res)
  }

  endTalk(notify = true): void {
    if (this.talker) {
      this.talker.talking = false
      this.talker.orderActiveWhileTalking = false
    }
    this.talker = null
    if (notify) this.onTalkEnded?.()
  }

  /** Executes a concrete imperial command typed by the Emperor during conversation so the NPC physically obeys in 3D. */
  private executeEmperorOrder(npc: Npc, order: EmperorOrder): void {
    this.wakeUpFromSleep(npc)
    this.stopProfessionWork(npc)
    npc.buildingErrandLeft = 0
    npc.wallRoute.length = 0
    npc.wait = 0
    npc.commandCustomTask = null
    npc.commandEmote = 'none'
    npc.commandEmoteLeft = 0
    npc.commandJumpY = 0
    npc.commandJumpVy = 0
    npc.commandAttackTarget = null
    npc.commandSelfExecT = 0
    npc.commandPolicy = null
    npc.body.position.y = 0
    npc.body.rotation.set(0, 0, 0)
    npc.legs[0].rotation.set(0, 0, 0)
    npc.legs[1].rotation.set(0, 0, 0)
    npc.kneel = 0
    npc.bow = 0
    if (npc.chatPartner) {
      npc.chatPartner.chatPartner = null
      npc.chatPartner = null
    }
    if (npc.kind === 'guard' && order.type !== 'release_order') {
      npc.squadId = null
      for (const sq of this.squads) {
        const idx = sq.members.indexOf(npc)
        if (idx >= 0) {
          sq.members.splice(idx, 1)
          if (sq.leader === npc) sq.leader = sq.members[0] ?? null
        }
      }
    }

    if (order.type === 'release_order') {
      npc.commandMode = 'none'
      npc.commandUntil = 0
      npc.orderActiveWhileTalking = false
      npc.mind.nextThinkAt = this.clock + 0.5
      npc.target.copy(npc.group.position)
      npc.mind.goal = {
        type: 'rest',
        landmark: null,
        label: order.reason === 'cancel_follow' ? '已取消跟隨，恢復自主活動' : '解除先令，恢復自由活動',
        reason: '遵照陛下旨意停止隨行並自理事務',
        duration: 2.5,
        elapsed: 0,
      }
      return
    }

    // Let the NPC immediately start acting on the Emperor's command right before the player's eyes!
    npc.orderActiveWhileTalking = true

    switch (order.type) {
      case 'self_execute': {
        npc.commandMode = 'self_execute'
        npc.commandSelfExecT = 0.85
        npc.commandUntil = this.clock + 12
        npc.mind.nextThinkAt = this.clock + 12
        npc.mind.goal = {
          type: 'court',
          landmark: null,
          label: `奉旨${order.methodLabel}`,
          reason: '君要臣死，臣不得不死',
          duration: 12,
          elapsed: 0,
        }
        this.showThought(npc, `遵旨……這便${order.methodLabel}！`, 3.0, 'thought', false)
        break
      }
      case 'keep_away': {
        npc.commandMode = 'flee_emperor'
        npc.commandUntil = this.clock + 18
        npc.mind.nextThinkAt = this.clock + 18
        const emp = this.emperorPos ?? new THREE.Vector3(0, 0, 10)
        let awayX = npc.group.position.x - emp.x
        let awayZ = npc.group.position.z - emp.z
        const d = Math.hypot(awayX, awayZ)
        if (d < 0.2) {
          awayX = Math.sin(npc.group.rotation.y + Math.PI)
          awayZ = Math.cos(npc.group.rotation.y + Math.PI)
        } else {
          awayX /= d
          awayZ /= d
        }
        const distAway = order.flee ? 24 : 14
        const maxB = WORLD_BOUND - 8
        const tx = THREE.MathUtils.clamp(npc.group.position.x + awayX * distAway, -maxB, maxB)
        const tz = THREE.MathUtils.clamp(npc.group.position.z + awayZ * distAway, -maxB, maxB)
        npc.target.set(tx, 0, tz)
        npc.mind.goal = {
          type: 'flee',
          landmark: null,
          label: order.flee ? '奉旨迅速遠避退開' : '奉旨退遠回避',
          reason: '不敢打擾陛下聖躬',
          duration: 18,
          elapsed: 0,
        }
        this.showThought(npc, order.flee ? '惶恐！小人這就快跑退開！' : '遵旨，這便退遠幾步！', 3.4, 'thought', false)
        break
      }
      case 'kneel': {
        npc.commandMode = 'kneel'
        npc.commandUntil = Number.POSITIVE_INFINITY
        npc.mind.nextThinkAt = Number.POSITIVE_INFINITY
        npc.target.copy(npc.group.position)
        npc.mind.goal = {
          type: 'court',
          landmark: null,
          label: '奉旨雙膝跪地候命',
          reason: '遵照陛下口諭下跪叩首',
          duration: 9999,
          elapsed: 0,
        }
        break
      }
      case 'posture': {
        npc.commandMode = order.posture
        npc.commandUntil = Number.POSITIVE_INFINITY
        npc.mind.nextThinkAt = Number.POSITIVE_INFINITY
        npc.target.copy(npc.group.position)
        npc.mind.goal = {
          type: 'rest',
          landmark: null,
          label: order.label,
          reason: '遵照陛下口諭維持姿勢',
          duration: 9999,
          elapsed: 0,
        }
        break
      }
      case 'attack_target': {
        const target = this.pickOrderedAttackTarget(npc, order.scope, order.targetQuery)
        if (target) {
          npc.commandMode = 'attack'
          npc.commandAttackTarget = target
          npc.commandUntil = this.clock + 45
          npc.mind.nextThinkAt = this.clock + 45
          npc.alertedThreat = target
          npc.alertTimer = 45
          npc.target.copy(target.group.position)
          const targetLabel = 'name' in target ? target.name : '賊匪'
          npc.mind.goal = {
            type: 'patrol_gate',
            landmark: null,
            label: `奉旨出擊追打「${targetLabel}」`,
            reason: '遵照陛下口諭即刻動手',
            duration: 45,
            elapsed: 0,
          }
          this.showThought(npc, `遵旨！看我這就去收拾${targetLabel}！`, 3.6, 'thought', false)
        } else {
          npc.commandMode = 'task'
          npc.commandUntil = this.clock + 20
          npc.mind.nextThinkAt = this.clock + 20
          this.showThought(npc, '遵旨！四下搜尋目標即刻拿辦！', 3.4, 'thought', false)
        }
        break
      }
      case 'ceasefire': {
        npc.commandMode = 'none'
        npc.commandUntil = 0
        npc.alertedThreat = null
        npc.alertTimer = 0
        npc.commandAttackTarget = null
        npc.inCombat = false
        if (npc.isRebel) {
          npc.isRebel = false
          npc.rebelWeaponKind = 'none'
          npc.rebelWeaponBonus = 0
          if (npc.rebelWeaponMesh) {
            npc.rebelWeaponMesh.parent?.remove(npc.rebelWeaponMesh)
            this.disposeObject(npc.rebelWeaponMesh)
            npc.rebelWeaponMesh = null
          }
          this.rebelNpcs = this.rebelNpcs.filter(r => r !== npc)
        }
        npc.mind.nextThinkAt = this.clock + 2
        this.showThought(npc, '遵旨收兵停手，不敢再犯！', 3.6, 'thought', false)
        break
      }
      case 'rebel_order': {
        npc.commandMode = 'none'
        npc.commandUntil = 0
        if (!npc.isRebel) {
          const w = rollRebelWeapon()
          npc.isRebel = true
          npc.rebelWeaponKind = w.kind
          npc.rebelWeaponBonus = w.bonus
          npc.alertedThreat = null
          if (!npc.weapon && !npc.rebelWeaponMesh && w.kind !== 'none') {
            const mesh = buildRebelWeaponMesh(w.kind)
            npc.arms[1].add(mesh)
            npc.rebelWeaponMesh = mesh
          }
          if (!this.rebelNpcs.includes(npc)) this.rebelNpcs.push(npc)
          this.revoltWaveActive = true
          this.raiding = true
        }
        npc.orderActiveWhileTalking = true
        this.showThought(npc, '奉旨演練造反！諸位接招！', 3.6, 'thought', false)
        break
      }
      case 'heal_self': {
        npc.commandMode = 'emote'
        npc.commandEmote = 'heal'
        npc.commandEmoteLeft = 3.4
        npc.commandUntil = this.clock + 3.8
        npc.mind.nextThinkAt = this.clock + 4.0
        const prevHp = npc.hp
        npc.hp = Math.min(MAX_HP, npc.hp + 35)
        if (npc.hp !== prevHp) {
          npc.hpBarT = HP_BAR_SHOW_SECONDS
          npc.lastHp = npc.hp
          this.updateHpBar(npc.hpBar, npc.hp, npc.dying, npc.hpBarT)
        }
        npc.mind.goal = {
          type: 'rest',
          landmark: null,
          label: '奉旨就地調息療傷',
          reason: '遵照陛下口諭恢復傷勢',
          duration: 3.8,
          elapsed: 0,
        }
        break
      }
      case 'rally_crowd': {
        npc.commandMode = 'emote'
        npc.commandEmote = 'cheer'
        npc.commandEmoteLeft = 2.6
        npc.commandUntil = this.clock + 3.0
        const emp = this.emperorPos ?? npc.group.position
        let rallied = 0
        for (const other of this.npcs) {
          if (other === npc || other.dead || other.dying > 0 || other.gone || other.isRebel) continue
          if (order.onlyGuards && other.kind !== 'guard') continue
          const d = Math.hypot(other.group.position.x - emp.x, other.group.position.z - emp.z)
          if (d <= 45 && rallied < 12) {
            const angle = (rallied / 8) * Math.PI * 2
            other.commandMode = 'task'
            other.commandUntil = this.clock + 24
            other.mind.nextThinkAt = this.clock + 24
            other.wait = 0
            this.wakeUpFromSleep(other)
            this.stopProfessionWork(other)
            other.buildingErrandLeft = 0
            other.target.set(emp.x + Math.cos(angle) * 3.0, emp.y > 4 ? WALL_DECK_Y : 0, emp.z + Math.sin(angle) * 3.0)
            other.mind.goal.label = '奉聖諭前來覲見集合'
            this.showThought(other, '聽見聖上召集，速速前來集合！', 3.4, 'thought', false)
            rallied += 1
          }
        }
        this.showThought(npc, `傳陛下聖諭！附近${order.onlyGuards ? '禁軍' : '諸位'}速速前來集合！`, 4.0, 'thought', false)
        break
      }
      case 'find_npc': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 45
        npc.mind.nextThinkAt = this.clock + 45
        const q = order.query
        const found = this.npcs.find(
          o =>
            o !== npc &&
            !o.dead &&
            o.dying === 0 &&
            !o.gone &&
            (o.name.includes(q) || o.title.includes(q)),
        )
        if (found) {
          npc.target.copy(found.group.position)
          npc.commandCustomTask = `尋訪${found.name}（${found.title}）`
          npc.mind.goal = {
            type: 'socialize',
            landmark: null,
            label: `奉旨去找${found.name}（${found.title}）`,
            reason: '遵照陛下口諭尋人傳話',
            duration: 45,
            elapsed: 0,
          }
        } else {
          const sp = randomOuterStreetPoint()
          npc.target.set(sp.x, 0, sp.z)
          npc.commandCustomTask = `四處查訪「${q}」下落`
          npc.mind.goal = {
            type: 'inspect',
            landmark: null,
            label: `奉旨四處尋訪「${q}」`,
            reason: '遵照陛下口諭查訪人影',
            duration: 45,
            elapsed: 0,
          }
        }
        break
      }
      case 'policy_order': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 40
        npc.mind.nextThinkAt = this.clock + 40
        npc.commandPolicy = order.policy
        npc.commandCustomTask = order.label.replace(/^奉旨/, '')
        const landmark: LandmarkId =
          order.policy === 'relief'
            ? 'granary'
            : order.policy === 'recruit' || order.policy === 'repair'
              ? 'barracks'
              : order.policy === 'security'
                ? 'market'
                : 'court'
        this.assignGoal(npc, {
          type: 'inspect',
          landmark,
          label: order.label,
          reason: '遵照陛下聖旨前往落實政令',
          duration: 40,
          elapsed: 0,
        })
        break
      }
      case 'descend_wall': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 40
        npc.mind.nextThinkAt = this.clock + 40
        npc.target.set(0, 0, 12)
        npc.mind.goal = {
          type: 'inspect',
          landmark: 'court',
          label: '奉旨走下皇宮城牆返回地面',
          reason: '遵照陛下口諭下城牆',
          duration: 40,
          elapsed: 0,
        }
        break
      }
      case 'run_circle': {
        npc.commandMode = 'run_circle'
        npc.commandUntil = this.clock + 14
        npc.mind.nextThinkAt = this.clock + 14
        npc.commandCircleCenter.copy(this.emperorPos ?? npc.group.position)
        npc.commandCircleAngle = Math.atan2(
          npc.group.position.z - npc.commandCircleCenter.z,
          npc.group.position.x - npc.commandCircleCenter.x,
        )
        npc.mind.goal = {
          type: 'patrol_gate',
          landmark: null,
          label: '奉旨繞圈奔跑操練',
          reason: '遵照陛下口諭鍛鍊體魄',
          duration: 14,
          elapsed: 0,
        }
        break
      }
      case 'goto_building': {
        const b =
          order.buildingId === 'any_house'
            ? OUTER_BUILDING_MAP[npc.homeHouseId] ?? OUTER_BUILDING_MAP[OUTER_HOUSE_IDS[0]!]
            : OUTER_BUILDING_MAP[order.buildingId as OuterBuildingId]
        if (b) {
          this.assignBuildingVisit(npc, b, !!order.work, !!order.sleep)
          npc.mind.goal.label = order.sleep
            ? `奉旨前往「${b.name}」上床睡覺`
            : `奉旨前往「${b.name}」${order.actionDesc}`
          npc.mind.goal.reason = '遵照陛下口諭辦事'
          npc.commandMode = 'task'
          npc.commandUntil = this.clock + 55
          npc.mind.nextThinkAt = this.clock + 55
        }
        break
      }
      case 'sleep_house': {
        const house = OUTER_BUILDING_MAP[npc.homeHouseId] ?? OUTER_BUILDING_MAP[OUTER_HOUSE_IDS[0]!]
        if (house) {
          this.assignBuildingVisit(npc, house, false, true)
          npc.mind.goal.label = `奉旨回「${house.name}」上床睡覺`
          npc.mind.goal.reason = '遵照陛下口諭回房歇息就寢'
          npc.commandMode = 'task'
          npc.commandUntil = this.clock + 60
          npc.mind.nextThinkAt = this.clock + 60
        }
        break
      }
      case 'do_work': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 45
        npc.mind.nextThinkAt = this.clock + 45
        const workB =
          npc.kind === 'commoner' && npc.workDef.outerBuilding
            ? OUTER_BUILDING_MAP[npc.workDef.outerBuilding]
            : npc.kind === 'commoner'
              ? getOuterBuildingForProfession(npc.title, npc.homeHouseId.length)
              : null
        if (workB) {
          this.assignBuildingVisit(npc, workB, true, false)
          npc.mind.goal.label = `奉旨前往「${workB.name}」${order.actionDesc}`
        } else {
          this.assignGoal(npc, {
            type: npc.kind === 'official' ? 'inspect' : npc.kind === 'guard' ? 'patrol_gate' : 'trade',
            landmark: npc.workDef.landmark,
            label: `奉旨${order.actionDesc}`,
            reason: '遵照陛下口諭即刻上工',
            duration: 30,
            elapsed: 0,
            secretTopic: 'profession_work',
          })
          const distToTarget = Math.hypot(npc.target.x - npc.group.position.x, npc.target.z - npc.group.position.z)
          if (distToTarget < 3.2) {
            npc.mind.goal.secretTopic = undefined
            this.beginProfessionWork(npc)
          }
        }
        break
      }
      case 'climb_wall': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 55
        npc.mind.nextThinkAt = this.clock + 55
        this.startWallStroll(npc)
        npc.mind.goal.label = '奉旨登上皇宮城牆巡視'
        npc.mind.goal.reason = '遵照陛下口諭登牆察看'
        break
      }
      case 'gate_control': {
        this.setSouthGateOrder(order.action)
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 24
        npc.mind.nextThinkAt = this.clock + 24
        npc.mind.goal = {
          type: 'patrol_gate',
          landmark: 'southGate',
          label: order.action === 'close' ? '奉旨緊閉皇宮大門' : '奉旨開啟皇宮大門',
          reason: '遵照陛下口諭調度城門防務',
          duration: 24,
          elapsed: 0,
        }
        break
      }
      case 'follow_emperor': {
        npc.commandMode = 'follow'
        npc.commandUntil = Number.POSITIVE_INFINITY
        npc.mind.nextThinkAt = Number.POSITIVE_INFINITY
        npc.mind.goal = {
          type: 'escort',
          landmark: null,
          label: '奉旨緊隨聖駕同行',
          reason: '遵照陛下口諭隨侍左右',
          duration: 9999,
          elapsed: 0,
        }
        break
      }
      case 'hold_position': {
        npc.commandMode = 'hold'
        npc.commandUntil = Number.POSITIVE_INFINITY
        npc.mind.nextThinkAt = Number.POSITIVE_INFINITY
        npc.target.copy(npc.group.position)
        npc.mind.goal = {
          type: 'inspect',
          landmark: null,
          label: '奉旨原地站定候命',
          reason: '遵照陛下口諭留守原地',
          duration: 9999,
          elapsed: 0,
        }
        break
      }
      case 'goto_landmark': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 36
        npc.mind.nextThinkAt = this.clock + 36
        this.assignGoal(npc, {
          type: order.goalType,
          landmark: order.landmark,
          label: order.label,
          reason: '遵照陛下口諭即刻趕赴',
          duration: 36,
          elapsed: 0,
        })
        break
      }
      case 'go_outer_town': {
        const sp = randomOuterStreetPoint()
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 42
        npc.mind.nextThinkAt = this.clock + 42
        npc.target.set(sp.x, 0, sp.z)
        npc.mind.goal = {
          type: 'inspect',
          landmark: null,
          label: '奉旨出城前往外城坊市大街',
          reason: '遵照陛下口諭出城察看',
          duration: 42,
          elapsed: 0,
        }
        break
      }
      case 'go_palace': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 40
        npc.mind.nextThinkAt = this.clock + 40
        npc.target.set((Math.random() - 0.5) * 8, 0, 4.5 + Math.random() * 4)
        npc.mind.goal = {
          type: 'court',
          landmark: 'court',
          label: '奉旨返回皇宮城內廣場',
          reason: '遵照陛下口諭回宮候命',
          duration: 40,
          elapsed: 0,
        }
        break
      }
      case 'move_direction': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 24
        npc.mind.nextThinkAt = this.clock + 24
        const maxB = WORLD_BOUND - 8
        let tx = THREE.MathUtils.clamp(npc.group.position.x + order.dx * 16, -maxB, maxB)
        let tz = THREE.MathUtils.clamp(npc.group.position.z + order.dz * 16, -maxB, maxB)
        if (this.isBlockedSpot(tx, tz, npc.group.position.y)) {
          tx = THREE.MathUtils.clamp(npc.group.position.x + order.dx * 8, -maxB, maxB)
          tz = THREE.MathUtils.clamp(npc.group.position.z + order.dz * 8, -maxB, maxB)
        }
        npc.target.set(tx, npc.group.position.y > 4 ? WALL_DECK_Y : 0, tz)
        npc.mind.goal = {
          type: 'inspect',
          landmark: null,
          label: `奉旨${order.dirLabel}前行`,
          reason: `遵照陛下口諭${order.dirLabel}行去`,
          duration: 24,
          elapsed: 0,
        }
        break
      }
      case 'patrol': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 40
        npc.mind.nextThinkAt = this.clock + 40
        if (npc.kind === 'guard' && Math.random() < 0.45) {
          this.startWallStroll(npc)
          npc.mind.goal.label = '奉旨登城巡邏戒備'
        } else {
          const patrolSpot = npc.group.position.z > 32 ? randomOuterStreetPoint() : { x: 0, z: 22.2 }
          npc.target.set(patrolSpot.x, 0, patrolSpot.z)
          npc.mind.goal = {
            type: 'patrol_gate',
            landmark: 'southGate',
            label: '奉旨出勤巡邏戒備',
            reason: '遵照陛下口諭加強巡防',
            duration: 40,
            elapsed: 0,
          }
        }
        break
      }
      case 'hunt_raiders': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 40
        npc.mind.nextThinkAt = this.clock + 40
        const threat = this.nearestRaider(npc.group.position)
        if (threat) {
          npc.alertedThreat = threat
          npc.alertTimer = 35
          npc.target.copy(threat.group.position)
          npc.mind.goal = {
            type: 'patrol_gate',
            landmark: null,
            label: '奉旨迎擊搜捕強盜賊匪',
            reason: '遵照陛下口諭立斬賊寇',
            duration: 40,
            elapsed: 0,
          }
        } else {
          this.assignGoal(npc, {
            type: 'patrol_gate',
            landmark: 'southRoad',
            label: '奉旨赴城外石橋警戒搜查賊蹤',
            reason: '遵照陛下口諭防範強盜入侵',
            duration: 36,
            elapsed: 0,
          })
        }
        break
      }
      case 'socialize': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 28
        npc.mind.nextThinkAt = this.clock + 28
        const peer = this.npcs.find(
          o => o !== npc && !o.dead && o.dying === 0 && !o.gone && !o.isRebel && !o.talking && !o.chatPartner && !o.sleeping,
        )
        if (peer) {
          npc.target.set(peer.group.position.x, 0, peer.group.position.z)
          npc.mind.goal = {
            type: 'socialize',
            landmark: null,
            label: `奉旨去找${peer.name}聊天寒暄`,
            reason: '遵照陛下口諭與街坊多親近',
            duration: 28,
            elapsed: 0,
          }
        } else {
          const sp = randomOuterStreetPoint()
          npc.target.set(sp.x, 0, sp.z)
          npc.mind.goal = {
            type: 'socialize',
            landmark: 'market',
            label: '奉旨去坊市尋人聊天',
            reason: '遵照陛下口諭與百姓寒暄',
            duration: 28,
            elapsed: 0,
          }
        }
        break
      }
      case 'preach': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 32
        npc.mind.nextThinkAt = this.clock + 32
        this.assignGoal(npc, {
          type: 'preach',
          landmark: npc.group.position.z > 32 ? null : 'market',
          label: `奉旨高聲宣揚「${order.topic}」`,
          reason: '遵照陛下口諭宣講聖意',
          duration: 32,
          elapsed: 0,
        })
        if (npc.group.position.z > 32) {
          const sp = randomOuterStreetPoint()
          npc.target.set(sp.x, 0, sp.z)
        }
        npc.commandCustomTask = order.topic
        break
      }
      case 'emote': {
        npc.commandMode = 'emote'
        npc.commandEmote = order.emote
        npc.commandEmoteLeft = order.emote === 'jump' ? 3.2 : order.emote === 'bow' ? 2.8 : 5.2
        npc.commandUntil = this.clock + npc.commandEmoteLeft + 0.5
        npc.mind.nextThinkAt = this.clock + npc.commandEmoteLeft + 1.0
        npc.commandJumpY = 0
        npc.commandJumpVy = order.emote === 'jump' ? 4.8 : 0
        npc.mind.goal = {
          type: 'socialize',
          landmark: null,
          label: order.label,
          reason: '遵照陛下口諭現場表演',
          duration: npc.commandEmoteLeft,
          elapsed: 0,
        }
        break
      }
      case 'custom_errand': {
        npc.commandMode = 'task'
        npc.commandUntil = this.clock + 36
        npc.mind.nextThinkAt = this.clock + 36
        npc.commandCustomTask = order.taskText
        if (order.area === 'outer') {
          const sp = randomOuterStreetPoint()
          npc.target.set(sp.x, 0, sp.z)
          npc.mind.goal = {
            type: 'inspect',
            landmark: null,
            label: `奉旨前往外城：${order.taskText}`,
            reason: '遵照陛下口諭辦理差事',
            duration: 36,
            elapsed: 0,
          }
        } else if (order.area === 'market') {
          this.assignGoal(npc, {
            type: 'trade',
            landmark: 'market',
            label: `奉旨赴東市集：${order.taskText}`,
            reason: '遵照陛下口諭辦理差事',
            duration: 36,
            elapsed: 0,
          })
        } else if (order.area === 'court') {
          this.assignGoal(npc, {
            type: 'court',
            landmark: 'court',
            label: `奉旨赴殿前：${order.taskText}`,
            reason: '遵照陛下口諭辦理差事',
            duration: 36,
            elapsed: 0,
          })
        } else {
          const ang = Math.random() * Math.PI * 2
          const maxB = WORLD_BOUND - 10
          const tx = THREE.MathUtils.clamp(npc.group.position.x + Math.cos(ang) * 10, -maxB, maxB)
          const tz = THREE.MathUtils.clamp(npc.group.position.z + Math.sin(ang) * 10, -maxB, maxB)
          npc.target.set(tx, 0, tz)
          npc.mind.goal = {
            type: 'inspect',
            landmark: null,
            label: `奉旨辦理：${order.taskText}`,
            reason: '遵照陛下口諭辦理差事',
            duration: 36,
            elapsed: 0,
          }
        }
        break
      }
    }
  }

  private face(npc: Npc, emperor: THREE.Vector3): void {
    const dx = emperor.x - npc.group.position.x
    const dz = emperor.z - npc.group.position.z
    npc.group.rotation.y = Math.atan2(dx, dz)
  }

  private turnTo(npc: Npc, emperor: THREE.Vector3, dt: number, rate: number): void {
    const dx = emperor.x - npc.group.position.x
    const dz = emperor.z - npc.group.position.z
    const yaw = Math.atan2(dx, dz)
    let delta = yaw - npc.group.rotation.y
    delta = Math.atan2(Math.sin(delta), Math.cos(delta))
    npc.group.rotation.y += delta * Math.min(1, dt * rate)
  }

  // ─── raids ─────────────────────────────────────────────────────────────

  private buildRaider(x: number, z: number, isRebel = false, raiderClass: RaiderClass = pickRaiderClass()): Raider {
    const group = new THREE.Group()
    group.userData.actorRoot = true
    const body = new THREE.Group()
    const cloth = new THREE.MeshStandardMaterial({ color: isRebel ? '#8a7a63' : '#4a3b2c', flatShading: true, roughness: 0.95 })
    const skin = new THREE.MeshStandardMaterial({ color: '#d8ab7d', flatShading: true, roughness: 0.85 })
    const dark = new THREE.MeshStandardMaterial({ color: '#1c1712', flatShading: true, roughness: 0.9 })
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.31, 0.9, 7), cloth)
    torso.position.y = 0.78
    torso.castShadow = true
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), skin)
    head.position.y = 1.36
    head.castShadow = true
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.42), new THREE.MeshStandardMaterial({ color: '#a8332a', flatShading: true }))
    band.position.y = 1.44
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 4), dark)
      eye.position.set(side * 0.07, 1.38, 0.17)
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.02), dark)
      brow.position.set(side * 0.07, 1.43, 0.17)
      body.add(eye, brow)
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 5), skin)
    nose.rotation.x = Math.PI / 2
    nose.position.set(0, 1.345, 0.19)
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.014, 0.02), new THREE.MeshStandardMaterial({ color: '#71372f', flatShading: true }))
    mouth.position.set(0, 1.285, 0.176)
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.1, 5), dark)
    beard.position.set(0, 1.22, 0.155)
    body.add(nose, mouth, beard)
    body.add(torso, head, band)
    if (isRebel) {
      // Rebels retain a recognisable commoner look rather than looking like a
      // second bandit wave: plain clothes and a simple town hat.
      band.visible = false
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.16, 8), new THREE.MeshStandardMaterial({ color: '#a08464', flatShading: true, roughness: 0.95 }))
      hat.position.y = 1.52
      body.add(hat)
    }
    const arms = [this.limb(cloth, 0.11, 0.58, 0.13, 1.16), this.limb(cloth, 0.11, 0.58, 0.13, 1.16)]
    arms[0].position.x = -0.25
    arms[1].position.x = 0.25
    // Directly reuse existing 3D weapon modules (sword / sword+shield / spear / bow / crossbow) for bandits!
    const loadout = buildRaiderLoadout(raiderClass)
    const rig = buildGuardWeaponRig(raiderClass, arms, skin, body)
    if (rig.slashArc) {
      ;(rig.slashArc.material as THREE.MeshBasicMaterial).color.set('#ffd4c4')
    }
    const legs = [this.limb(dark, 0.13, 0.5, 0.15, 0.55), this.limb(dark, 0.13, 0.5, 0.15, 0.55)]
    legs[0].position.x = -0.11
    legs[1].position.x = 0.11
    body.add(...arms, ...legs)
    group.add(body)
    const hpBar = this.makeHpBar()
    group.add(hpBar)
    group.position.set(x, 0, z)
    group.rotation.y = Math.atan2(-x, -z)
    group.scale.setScalar(1.04)
    this.group.add(group)
    const raider: Raider = {
      group,
      body,
      arms,
      legs,
      weapon: rig.weapon,
      offWeapon: rig.offWeapon,
      sideSword: rig.sideSword,
      bowArrow: rig.bowArrow,
      slashArc: rig.slashArc,
      raiderClass,
      loadout,
      shieldBlock: false,
      hp: MAX_HP,
      attackT: 0,
      inCombat: false,
      regenT: 0,
      hpBarT: 0,
      lastHp: MAX_HP,
      hpBar,
      phase: Math.random() * 6,
      swing: 0,
      dying: 0,
      gone: false,
      isRebel,
      fallDir: -1,
      fallRoll: 0,
      deathBaseY: 0,
      deathPose: null,
      deathMats: [],
      fleeing: false,
      robTarget: null,
      robTimer: 0,
      entryPoint: { x, z },
      weaponHolster: {
        state: isBackSlingWeapon(raiderClass) ? 'stowed' : 'drawn',
        t: 1,
      },
      sideSwordHolster: { state: 'stowed', t: 1 },
      meleeMode: false,
      isNomad: false,
      nomadKind: null,
      horseRig: null,
      skirmishDir: 1,
      moveSpeed: 0,
      lastPos: new THREE.Vector3(x, 0, z),
      stuckT: 0,
      detourGoal: null,
      detourUntil: 0,
      enteredOuterCity: false,
      skirmishYaw: 0,
      skirmishHoldT: 0,
    }
    applyWeaponIdlePose(raiderClass, raider, false, 0, false)
    return raider
  }

  /**
   * Builds a mounted steppe nomadic warrior (遊牧弓騎兵 / 遊牧刀騎兵) seated atop an articulated
   * galloping 3D warhorse with distinct fur-trimmed steppe attire, curved cavalry saber or recurve bow.
   */
  private buildNomadRaider(x: number, z: number, nomadKind: NomadKind): Raider {
    const group = new THREE.Group()
    const horseRig = buildSteppeWarhorse()
    group.add(horseRig.root)

    const body = new THREE.Group()
    body.position.set(0, NOMAD_RIDER_SEAT_Y, -0.04)
    const coatColors = ['#2d3f54', '#6d2a24', '#4d3c2b', '#3a4933'] as const
    const coatHex = coatColors[Math.floor(Math.random() * coatColors.length)] ?? '#2d3f54'
    const cloth = new THREE.MeshStandardMaterial({ color: coatHex, flatShading: true, roughness: 0.92 })
    const fur = new THREE.MeshStandardMaterial({ color: '#d7cab4', flatShading: true, roughness: 0.96 })
    const skin = new THREE.MeshStandardMaterial({ color: '#cfa074', flatShading: true, roughness: 0.85 })
    const dark = new THREE.MeshStandardMaterial({ color: '#211914', flatShading: true, roughness: 0.9 })
    const brass = new THREE.MeshStandardMaterial({ color: '#d4a64a', metalness: 0.55, roughness: 0.38 })

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.3, 0.86, 7), cloth)
    torso.position.y = 0.76
    torso.castShadow = true
    const furCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.14, 8), fur)
    furCollar.position.y = 1.16
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.295, 0.1, 8), dark)
    belt.position.y = 0.54
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.06), brass)
    buckle.position.set(0, 0.54, 0.28)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 8), skin)
    head.position.y = 1.35
    head.castShadow = true
    // Conical fur-rimmed nomadic steppe cap / iron-topped helmet (胡帽／鐵笠)
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.24, 0.09, 8), fur)
    hatBrim.position.y = 1.46
    const hatCrown = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.28, 8), dark)
    hatCrown.position.y = 1.63
    const hatTip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 5), brass)
    hatTip.position.y = 1.78
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.023, 6, 4), dark)
      eye.position.set(side * 0.068, 1.37, 0.165)
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.017, 0.02), dark)
      brow.position.set(side * 0.068, 1.42, 0.165)
      body.add(eye, brow)
    }
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.058, 5), skin)
    nose.rotation.x = Math.PI / 2
    nose.position.set(0, 1.335, 0.185)
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.014, 0.02), new THREE.MeshStandardMaterial({ color: '#71372f', flatShading: true }))
    mouth.position.set(0, 1.275, 0.172)
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.095, 5), dark)
    beard.position.set(0, 1.21, 0.15)
    body.add(nose, mouth, beard)
    body.add(torso, furCollar, belt, buckle, head, hatBrim, hatCrown, hatTip)

    const arms = [this.limb(cloth, 0.11, 0.56, 0.13, 1.14), this.limb(cloth, 0.11, 0.56, 0.13, 1.14)]
    arms[0].position.x = -0.25
    arms[1].position.x = 0.25
    const raiderClass: RaiderClass = nomadKind === 'horse_archer' ? 'archer' : 'sword'
    const baseLoadout = buildRaiderLoadout(raiderClass)
    const loadout: RaiderLoadout =
      nomadKind === 'horse_archer'
        ? { ...baseLoadout, moveScale: 1.45, attackRange: 19, minRange: 4.5, attackInterval: 1.65 }
        : { ...baseLoadout, moveScale: 1.58, attackRange: 2.35, attackInterval: 0.98 }
    const rig = buildGuardWeaponRig(raiderClass, arms, skin, body)
    if (nomadKind === 'horse_saber') {
      // Replace straight blade with authentic curved steppe cavalry saber (遊牧馬刀)
      rig.weapon.clear()
      rig.weapon.add(buildCurvedSteppeSaber())
    }
    if (rig.slashArc) {
      ;(rig.slashArc.material as THREE.MeshBasicMaterial).color.set('#ffe4b5')
    }
    const legs = [this.limb(dark, 0.13, 0.52, 0.15, 0.52), this.limb(dark, 0.13, 0.52, 0.15, 0.52)]
    legs[0].position.x = -0.17
    legs[1].position.x = 0.17
    legs[0].rotation.set(0.42, 0, -0.34)
    legs[1].rotation.set(0.42, 0, 0.34)
    body.add(...arms, ...legs)
    group.add(body)

    const hpBar = this.makeHpBar()
    hpBar.position.y = 2.92
    group.add(hpBar)
    group.position.set(x, 0, z)
    group.rotation.y = Math.atan2(-x, -z)
    this.group.add(group)

    const raider: Raider = {
      group,
      body,
      arms,
      legs,
      weapon: rig.weapon,
      offWeapon: rig.offWeapon,
      sideSword: rig.sideSword,
      bowArrow: rig.bowArrow,
      slashArc: rig.slashArc,
      raiderClass,
      loadout,
      shieldBlock: false,
      hp: MAX_HP,
      attackT: 0,
      inCombat: false,
      regenT: 0,
      hpBarT: 0,
      lastHp: MAX_HP,
      hpBar,
      phase: Math.random() * 6,
      swing: 0,
      dying: 0,
      gone: false,
      isRebel: false,
      fallDir: -1,
      fallRoll: 0,
      deathBaseY: 0,
      deathPose: null,
      deathMats: [],
      fleeing: false,
      robTarget: null,
      robTimer: 0,
      entryPoint: { x, z },
      weaponHolster: { state: 'drawn', t: 1 },
      sideSwordHolster: { state: 'stowed', t: 1 },
      meleeMode: false,
      isNomad: true,
      nomadKind,
      horseRig,
      skirmishDir: Math.random() < 0.5 ? -1 : 1,
      moveSpeed: 0,
      lastPos: new THREE.Vector3(x, 0, z),
      stuckT: 0,
      detourGoal: null,
      detourUntil: 0,
      enteredOuterCity: false,
      skirmishYaw: 0,
      skirmishHoldT: 0,
    }
    applyWeaponIdlePose(raiderClass, raider, false, 0, false)
    return raider
  }

  /**
   * Keeps a mounted nomadic rider seated cleanly in the saddle while driving their warhorse's
   * hoof cadence and stride amplitude directly from real FORWARD ground speed (m/s)
   * projected along the horse's heading, so leg speed faithfully matches forward travel speed.
   */
  private syncMountedNomadPose(r: Raider, moveDx: number, moveDz: number, dt: number): void {
    if (!r.horseRig) return
    const fwdX = Math.sin(r.group.rotation.y)
    const fwdZ = Math.cos(r.group.rotation.y)
    const forwardDot = moveDx * fwdX + moveDz * fwdZ
    const totalStep = Math.hypot(moveDx, moveDz)
    // Primary driver is forward progress along the horse's facing direction (plus minimal turn shuffle)
    const forwardDist = Math.max(0, forwardDot, totalStep * 0.25)
    const instForwardSpeed = dt > 0.001 ? Math.min(10, forwardDist / dt) : 0
    if (instForwardSpeed <= 0.04) {
      // Rapid deceleration to a true halt so hooves never skate in place
      r.moveSpeed *= Math.max(0, 1 - dt * 22)
      if (r.moveSpeed < 0.05) r.moveSpeed = 0
    } else {
      r.moveSpeed += (instForwardSpeed - r.moveSpeed) * Math.min(1, dt * 18)
    }
    r.phase += dt * horseGallopPhaseRate(r.moveSpeed)
    const bob = animateSteppeHorse(r.horseRig, r.phase, r.moveSpeed, dt)
    // Skilled steppe riders absorb part of the horse's vertical gallop bounce in their stirrups ("floating seat")
    const speedNorm = Math.min(1.25, r.moveSpeed / NOMAD_GALLOP_SPEED)
    r.body.position.y = NOMAD_RIDER_SEAT_Y + bob * 0.6 + 0.03 * speedNorm
    const kneeFlex = Math.sin(r.phase * 2) * 0.06 * speedNorm
    r.legs[0].rotation.set(0.42 + kneeFlex, 0, -0.34)
    r.legs[1].rotation.set(0.42 + kneeFlex, 0, 0.34)
  }

  /**
   * Multi-ray open-ground pathfinder for mounted horse archers (騎射):
   * Probes 12 headings around 360° up to 9m ahead (plus lateral shoulder clearance) so the warhorse
   * always steers into wide open ground and keeps running smoothly without hitting walls or stalling.
   */
  private pickOpenGroundHorseRunGoal(
    pos: THREE.Vector3,
    targetPos: THREE.Vector3,
    curYaw: number,
    skirmishDir: 1 | -1,
    idealMin: number,
    idealMax: number,
  ): { goal: THREE.Vector3; newDir: 1 | -1; openDist: number } {
    const toX = targetPos.x - pos.x
    const toZ = targetPos.z - pos.z
    const dist = Math.hypot(toX, toZ) || 0.001
    const ux = toX / dist
    const uz = toZ / dist
    const curFx = Math.sin(curYaw)
    const curFz = Math.cos(curYaw)
    const tangX = -uz * skirmishDir
    const tangZ = ux * skirmishDir
    const radialW = dist < idealMin ? -0.65 : dist > idealMax ? 0.55 : 0.06
    const prefX = tangX + ux * radialW
    const prefZ = tangZ + uz * radialW
    const prefLen = Math.hypot(prefX, prefZ) || 1
    const pnx = prefX / prefLen
    const pnz = prefZ / prefLen

    const sampleSteps = [1.4, 2.8, 4.4, 6.2, 8.2]
    let bestScore = -1e9
    let bestUx = pnx
    let bestUz = pnz
    let bestOpen = 0

    for (let i = 0; i < 12; i += 1) {
      const ang = (i / 12) * Math.PI * 2
      const dx = Math.sin(ang)
      const dz = Math.cos(ang)
      const lx = -dz
      const lz = dx
      let openDist = 0
      let widthBonus = 0
      let prevY = pos.y
      for (const d of sampleSteps) {
        const px = pos.x + dx * d
        const pz = pos.z + dz * d
        if (Math.abs(px) > WORLD_BOUND - 4 || Math.abs(pz) > WORLD_BOUND - 4) break
        // Keep horse archers on the same open ground level (avoid climbing narrow stairs/walls while skirmishing)
        const sy = sampleReachableSurfaceY(px, pz, prevY, 0.45)
        if (sy === null || Math.abs(sy - prevY) > 0.55) break
        // Do not steer into the closed South Gate archway or narrow bridge-railing chokepoint when open ground exists
        if (isSouthGateBlocking() && Math.abs(px) < 3.4 && Math.abs(pz - SOUTH_GATE_Z) < 2.2) break
        prevY = sy
        openDist = d
        // Measure lateral open-ground width so wide plazas & streets beat tight walls/alleys
        const leftOk = sampleReachableSurfaceY(px + lx * 0.85, pz + lz * 0.85, sy, 0.35) !== null
        const rightOk = sampleReachableSurfaceY(px - lx * 0.85, pz - lz * 0.85, sy, 0.35) !== null
        if (leftOk && rightOk) widthBonus += 0.9
        else if (leftOk || rightOk) widthBonus += 0.25
      }
      if (openDist < 1.35) continue

      // Strongest priority: wide, long open-ground runway so the horse keeps running continuously!
      const alignPref = dx * pnx + dz * pnz
      const alignMomentum = dx * curFx + dz * curFz
      const nextDist = Math.hypot(targetPos.x - (pos.x + dx * 4.5), targetPos.z - (pos.z + dz * 4.5))
      const rangePenalty =
        nextDist > idealMax + 6.0 ? (nextDist - (idealMax + 6.0)) * 0.45 : nextDist < idealMin - 2.0 ? (idealMin - 2.0 - nextDist) * 0.5 : 0
      // Avoid running down the tight stone bridge corridor (x in [-4, 4], z in [32, 40]) while skirmishing
      const midX = pos.x + dx * 3.5
      const midZ = pos.z + dz * 3.5
      const bridgeChokePenalty = midZ > 32.0 && midZ < 40.0 && Math.abs(midX) < 4.4 ? 2.4 : 0

      const score = openDist * 2.3 + widthBonus + alignMomentum * 3.1 + alignPref * 2.4 - rangePenalty - bridgeChokePenalty
      if (score > bestScore) {
        bestScore = score
        bestUx = dx
        bestUz = dz
        bestOpen = openDist
      }
    }

    const cross = ux * bestUz - uz * bestUx
    const newDir: 1 | -1 = Math.abs(cross) > 0.2 ? (cross >= 0 ? 1 : -1) : skirmishDir
    const runDist = Math.max(3.8, Math.min(7.5, bestOpen || 4.5))
    return {
      goal: new THREE.Vector3(pos.x + bestUx * runDist, pos.y, pos.z + bestUz * runDist),
      newDir,
      openDist: bestOpen,
    }
  }

  /**
   * Direct open-ground gallop stepper for mounted horse archers (騎射):
   * Commits smoothly to an unobstructed open-ground heading (bypassing planOuterTownStep overrides
   * that could otherwise yank the horse back and forth), probes ahead each frame, and automatically
   * fans out across open angles if anything obstructs the horse so it NEVER stalls or bounces in place!
   */
  private stepHorseOpenGroundRun(
    r: Raider,
    targetPos: THREE.Vector3,
    idealMin: number,
    idealMax: number,
    speedMps: number,
    dt: number,
  ): { dx: number; dz: number; moved: boolean } {
    const pos = r.group.position
    r.skirmishHoldT -= dt
    const curFx = Math.sin(r.skirmishYaw)
    const curFz = Math.cos(r.skirmishYaw)
    const ahead1 = sampleReachableSurfaceY(pos.x + curFx * 1.4, pos.z + curFz * 1.4, pos.y, 0.42)
    const ahead2 = sampleReachableSurfaceY(pos.x + curFx * 2.8, pos.z + curFz * 2.8, pos.y, 0.42)
    const blockedAhead =
      ahead1 === null ||
      ahead2 === null ||
      Math.abs(ahead1 - pos.y) > 0.5 ||
      Math.abs(ahead2 - pos.y) > 0.5 ||
      Math.abs(pos.x + curFx * 2.8) > WORLD_BOUND - 4 ||
      Math.abs(pos.z + curFz * 2.8) > WORLD_BOUND - 4 ||
      (isSouthGateBlocking() && Math.abs(pos.x + curFx * 2.0) < 3.4 && Math.abs(pos.z + curFz * 2.0 - SOUTH_GATE_Z) < 2.2)

    if (r.skirmishHoldT <= 0 || blockedAhead) {
      const plan = this.pickOpenGroundHorseRunGoal(
        pos,
        targetPos,
        r.skirmishHoldT > -2 ? r.skirmishYaw : r.group.rotation.y,
        r.skirmishDir,
        idealMin,
        idealMax,
      )
      r.skirmishDir = plan.newDir
      r.skirmishYaw = Math.atan2(plan.goal.x - pos.x, plan.goal.z - pos.z)
      r.skirmishHoldT = 0.75 + Math.random() * 0.55
    }

    const stepLen = speedMps * dt
    const prevX = pos.x
    const prevZ = pos.z
    const angleOffsets = [0, 0.55, -0.55, 1.1, -1.1, 1.75, -1.75, 2.45, -2.45, Math.PI]
    for (const off of angleOffsets) {
      const yaw = r.skirmishYaw + off
      const nx = prevX + Math.sin(yaw) * stepLen
      const nz = prevZ + Math.cos(yaw) * stepLen
      const res = stepGroundedPosition(prevX, pos.y, prevZ, nx, nz, 0.34)
      if (res.moved && Math.abs(res.y - pos.y) <= 0.55) {
        pos.set(res.x, res.y, res.z)
        if (off !== 0) {
          r.skirmishYaw = yaw
          r.skirmishHoldT = 0.55
        }
        return { dx: res.x - prevX, dz: res.z - prevZ, moved: true }
      }
    }
    this.rescueStuckRaider(r)
    return { dx: pos.x - prevX, dz: pos.z - prevZ, moved: Math.hypot(pos.x - prevX, pos.z - prevZ) > 0.01 }
  }

  /**
   * Watchdog for invading raiders & mounted nomads: if a moving rider makes < 0.42m progress over 0.75s,
   * first detours around the obstacle through open ground; if still wedged after 1.6s, rescues cleanly
   * onto the nearest unobstructed walkable ground so horses NEVER stay stuck in place!
   */
  private updateRaiderAntiStuck(r: Raider, dt: number, wantMoving: boolean): void {
    const pos = r.group.position
    if (!wantMoving) {
      r.stuckT = 0
      r.lastPos.copy(pos)
      return
    }
    const moved = Math.hypot(pos.x - r.lastPos.x, pos.z - r.lastPos.z)
    if (moved >= 0.42) {
      r.stuckT = 0
      r.lastPos.copy(pos)
      return
    }
    r.stuckT += dt
    if (r.stuckT >= 0.75 && (!r.detourGoal || this.clock >= r.detourUntil)) {
      r.robTarget = null
      const plan = this.pickOpenGroundHorseRunGoal(
        pos,
        new THREE.Vector3(0, 0, pos.z > SOUTH_GATE_Z ? 42 : 4),
        r.group.rotation.y + Math.PI * 0.5 * r.skirmishDir,
        r.skirmishDir,
        4,
        24,
      )
      r.skirmishDir = plan.newDir
      r.detourGoal = plan.goal
      r.detourUntil = this.clock + 1.25
    }
    if (r.stuckT >= 1.6) {
      this.rescueStuckRaider(r)
      r.stuckT = 0
      r.lastPos.copy(pos)
    }
  }

  /** Nudges a wedged raider or mounted warhorse onto the nearest unobstructed open road/courtyard point. */
  private rescueStuckRaider(r: Raider): void {
    const pos = r.group.position
    const radii = [1.5, 2.6, 4.0, 6.0]
    for (const rad of radii) {
      for (let i = 0; i < 16; i += 1) {
        const ang = (i / 16) * Math.PI * 2 + r.skirmishDir * 0.25
        const cx = THREE.MathUtils.clamp(pos.x + Math.sin(ang) * rad, -WORLD_BOUND + 5, WORLD_BOUND - 5)
        const cz = THREE.MathUtils.clamp(pos.z + Math.cos(ang) * rad, -WORLD_BOUND + 5, WORLD_BOUND - 5)
        const sy = sampleReachableSurfaceY(cx, cz, pos.y, 0.48)
        if (sy === null || Math.abs(sy - pos.y) > 0.7) continue
        if (isSouthGateBlocking() && Math.abs(cx) < 3.4 && Math.abs(cz - SOUTH_GATE_Z) < 2.2) continue
        const openN = sampleReachableSurfaceY(cx, cz - 1.2, sy, 0.35) !== null
        const openS = sampleReachableSurfaceY(cx, cz + 1.2, sy, 0.35) !== null
        const openE = sampleReachableSurfaceY(cx + 1.2, cz, sy, 0.35) !== null
        const openW = sampleReachableSurfaceY(cx - 1.2, cz, sy, 0.35) !== null
        if (Number(openN) + Number(openS) + Number(openE) + Number(openW) >= 3) {
          pos.set(cx, sy, cz)
          r.skirmishYaw = ang
          r.skirmishHoldT = 0.85
          r.detourGoal = null
          r.robTarget = null
          return
        }
      }
    }
  }

  /** Launches a 12–20 mounted nomadic cavalry raid (horse archers + saber cavalry) straight for the Imperial City. */
  triggerNomadInvasion(forcedCount?: number): void {
    if (ZERO_NPC_TEST_MODE) return
    this.testInvasionMode = true
    const count =
      forcedCount !== undefined
        ? Math.max(1, Math.floor(forcedCount))
        : randomNomadCount()
    const kinds = pickNomadWaveKinds(count)
    const entry = pickRandomBoundaryEntry()
    const maxCoord = WORLD_BOUND - 4.0
    const cols = Math.min(5, count)
    for (let i = 0; i < count; i += 1) {
      const col = i % cols
      const row = Math.floor(i / cols)
      const lateral = (col - (cols - 1) / 2) * 3.1 + (Math.random() - 0.5) * 0.5
      const depth = 1.6 + row * 3.2 + (Math.random() - 0.5) * 0.4
      const sx = THREE.MathUtils.clamp(entry.x + entry.tangentX * lateral + entry.inwardX * depth, -maxCoord, maxCoord)
      const sz = THREE.MathUtils.clamp(entry.z + entry.tangentZ * lateral + entry.inwardZ * depth, -maxCoord, maxCoord)
      const nomad = this.buildNomadRaider(sx, sz, kinds[i]!)
      nomad.entryPoint = { x: entry.x, z: entry.z }
      this.raiders.push(nomad)
    }
    this.nomadWaveActive = true
    this.raiding = true
    this.raidRevolt = false
    this.announce?.(`${entry.label}馬蹄震天！${count} 名騎馬遊牧民族突襲，直搗皇城！`, 'bad')
  }

  /** Test-mode entry point for launching the standard bandit invasion on demand. */
  triggerBanditInvasion(): void {
    if (ZERO_NPC_TEST_MODE) return
    this.testInvasionMode = true
    this.startRaid(false)
  }

  private startRaid(revolt: boolean): void {
    if (ZERO_NPC_TEST_MODE) return
    if (revolt) {
      const count = 2 + Math.floor(Math.random() * 3)
      const candidates = this.npcs.filter(
        npc => npc.kind === 'commoner' && !npc.dead && npc.dying === 0 && !npc.gone && npc.hp > 0 && !npc.isRebel && !npc.talking,
      )
      // Prefer courtyard ground commoners first so rebellions erupt naturally in the plaza (and wall rebels safely use stairs!).
      const groundFirst = candidates.filter(npc => npc.group.position.y < 0.8)
      const pool = groundFirst.length >= count ? groundFirst : candidates
      const picked = pool.sort(() => Math.random() - 0.5).slice(0, Math.min(count, pool.length))
      for (const npc of picked) {
        this.stopProfessionWork(npc)
        this.clearPeerChat(npc)
        npc.wallRoute = []
        npc.isRebel = true
        npc.thought = null
        npc.thoughtAge = 0
        npc.talking = false
        npc.wait = 0
        npc.stuckT = 0
        npc.lastPos.copy(npc.group.position)
        const w = rollRebelWeapon()
        npc.rebelWeaponKind = w.kind
        npc.rebelWeaponBonus = w.bonus
        if (npc.rebelWeaponMesh) {
          npc.arms[1]?.remove(npc.rebelWeaponMesh)
          this.disposeObject(npc.rebelWeaponMesh)
          npc.rebelWeaponMesh = null
        }
        if (w.kind !== 'none' && npc.arms[1]) {
          npc.rebelWeaponMesh = buildRebelWeaponMesh(w.kind)
          npc.arms[1].add(npc.rebelWeaponMesh)
        }
        const rebelThought =
          w.kind === 'none'
            ? '積怨已久！今日便要揭竿而起，與禁軍拼了！'
            : `積怨已久！拿起${w.kind === 'cleaver' ? '屠刀' : w.kind === 'club' ? '棍棒' : '兵器'}，今日便要反抗暴政！`
        this.showThought(npc, rebelThought, 4.6, 'thought', false)
        recordMemory(npc.mind, '民心低落，積怨爆發，轉為叛民起事')
      }
      this.rebelNpcs.push(...picked)
      if (!picked.length) {
        return
      }
      this.revoltWaveActive = true
      this.raiding = true
      this.raidRevolt = !this.banditWaveActive
      this.announce?.('城內平民突然叛亂！', 'bad')
      return
    } else {
      const count = BANDIT_SIEGE_TEST_COUNT
      const waveClasses = pickRaiderWaveClasses(count)
      const entry = pickRandomBoundaryEntry()
      const maxCoord = WORLD_BOUND - 3.0
      const cols = 10
      for (let i = 0; i < count; i += 1) {
        // 50-bandit siege wave enters in a clean 5×10 assault formation from a random world boundary!
        const col = i % cols
        const row = Math.floor(i / cols)
        const lateral = (col - (cols - 1) / 2) * 2.1 + (Math.random() - 0.5) * 0.45
        const depth = 1.2 + row * 1.9 + (Math.random() - 0.5) * 0.35
        const sx = THREE.MathUtils.clamp(entry.x + entry.tangentX * lateral + entry.inwardX * depth, -maxCoord, maxCoord)
        const sz = THREE.MathUtils.clamp(entry.z + entry.tangentZ * lateral + entry.inwardZ * depth, -maxCoord, maxCoord)
        const raider = this.buildRaider(sx, sz, false, waveClasses[i]!)
        raider.entryPoint = { x: entry.x, z: entry.z }
        this.raiders.push(raider)
      }
      this.banditWaveActive = true
      this.raiding = true
      this.raidRevolt = false
      this.announce?.(`${entry.label}湧現 ${count} 名強盜大軍，直搗皇城！`, 'bad')
      return
    }
  }

  private nearestRaider(pos: THREE.Vector3): CombatTarget | null {
    let best: CombatTarget | null = null
    let bestDist = Infinity
    for (const r of this.raiders) {
      if (r.gone || r.dying > 0) continue
      const d = Math.hypot(r.group.position.x - pos.x, r.group.position.z - pos.z)
      if (d < bestDist) {
        best = r
        bestDist = d
      }
    }
    for (const npc of this.rebelNpcs) {
      if (!npc.isRebel || npc.dead || npc.dying > 0 || npc.gone || npc.hp <= 0) continue
      const d = Math.hypot(npc.group.position.x - pos.x, npc.group.position.z - pos.z)
      if (d < bestDist) {
        best = npc
        bestDist = d
      }
    }
    return best
  }

  private captureDeathPose(
    body: THREE.Object3D,
    arms: THREE.Object3D[],
    legs: THREE.Object3D[],
    weapon: THREE.Group | null,
  ): DeathStartPose {
    return {
      bodyRotX: body.rotation.x,
      bodyRotZ: body.rotation.z,
      bodyPosY: body.position.y,
      bodyPosZ: body.position.z,
      arm0RotX: arms[0]?.rotation.x ?? 0,
      arm0RotZ: arms[0]?.rotation.z ?? 0,
      arm1RotX: arms[1]?.rotation.x ?? 0,
      arm1RotZ: arms[1]?.rotation.z ?? 0,
      leg0RotX: legs[0]?.rotation.x ?? 0,
      leg0RotZ: legs[0]?.rotation.z ?? 0,
      leg1RotX: legs[1]?.rotation.x ?? 0,
      leg1RotZ: legs[1]?.rotation.z ?? 0,
      weaponRotX: weapon?.rotation.x ?? 0,
      weaponPosZ: weapon?.position.z ?? 0.04,
    }
  }

  private collectBodyMaterials(body: THREE.Object3D): THREE.Material[] {
    const mats = new Set<THREE.Material>()
    body.traverse(obj => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of list) if (m) mats.add(m)
    })
    return [...mats]
  }

  private applyDeathPose(
    group: THREE.Group,
    body: THREE.Object3D,
    arms: THREE.Object3D[],
    legs: THREE.Object3D[],
    weapon: THREE.Group | null,
    hpBar: THREE.Group,
    deathMats: THREE.Material[],
    elapsed: number,
    start: DeathStartPose,
    fallDir: -1 | 1,
    fallRoll: number,
    baseY = 0,
  ): boolean {
    const frame = evaluateDeathPose(elapsed, start, fallDir, fallRoll)
    body.rotation.x = frame.bodyRotX
    body.rotation.z = frame.bodyRotZ
    body.position.y = frame.bodyPosY
    body.position.z = frame.bodyPosZ
    group.position.y = baseY + frame.groupPosY
    if (arms[0]) {
      arms[0].rotation.x = frame.arm0RotX
      arms[0].rotation.z = frame.arm0RotZ
    }
    if (arms[1]) {
      arms[1].rotation.x = frame.arm1RotX
      arms[1].rotation.z = frame.arm1RotZ
    }
    if (legs[0]) {
      legs[0].rotation.x = frame.leg0RotX
      legs[0].rotation.z = frame.leg0RotZ
    }
    if (legs[1]) {
      legs[1].rotation.x = frame.leg1RotX
      legs[1].rotation.z = frame.leg1RotZ
    }
    if (weapon && weapon.parent !== body) {
      weapon.rotation.x = frame.weaponRotX
      weapon.position.z = frame.weaponPosZ
    }
    hpBar.position.y = frame.hpBarPosY
    if (frame.opacity < 1) {
      for (const mat of deathMats) {
        if (!mat.transparent) {
          mat.transparent = true
          mat.needsUpdate = true
        }
        mat.opacity = frame.opacity
      }
      if (frame.opacity < 0.5) {
        body.traverse(obj => {
          if ((obj as THREE.Mesh).isMesh) obj.castShadow = false
        })
      }
    }
    return frame.done
  }

  private disposeObject(root: THREE.Object3D, extraTex?: THREE.Texture): void {
    const geos = new Set<THREE.BufferGeometry>()
    const mats = new Set<THREE.Material>()
    root.traverse(obj => {
      const mesh = obj as THREE.Mesh
      if (mesh.geometry) geos.add(mesh.geometry)
      const list = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
      for (const m of list) mats.add(m)
    })
    for (const g of geos) g.dispose()
    for (const m of mats) m.dispose()
    extraTex?.dispose()
  }

  private killNpc(npc: Npc): void {
    if (npc.dead || npc.dying > 0 || npc.gone) return
    this.stopProfessionWork(npc)
    this.releaseGateOperator(npc)
    npc.hp = 0
    npc.isRebel = false
    npc.dead = true
    npc.dying = 0.001
    npc.inCombat = false
    npc.thought = null
    npc.bubble.visible = false
    if (npc.slashArc) npc.slashArc.visible = false
    if (this.talker === npc) this.talker = null
    npc.talking = false
    if (npc.chatPartner) {
      npc.chatPartner.chatPartner = null
      npc.chatPartner = null
    }
    npc.squadId = null
    npc.deathPose = this.captureDeathPose(npc.body, npc.arms, npc.legs, npc.weapon)
    npc.deathMats = this.collectBodyMaterials(npc.body)
    npc.deathBaseY = npc.group.position.y
    if (npc.torch) animateGuardTorch(npc.torch, this.clock, npc.phase, false)
    if (npc.offWeapon && npc.guardClass === 'sword_shield') npc.offWeapon.visible = true
    npc.fallDir = Math.random() < 0.72 ? -1 : 1
    npc.fallRoll = (Math.random() - 0.5) * 0.44
    npc.bow = 0
    npc.kneel = 0
    npc.respect = 0
    this.rebelNpcs = this.rebelNpcs.filter(n => n !== npc)
    this.emitDeath(npc.kind, npc.gender, npc.voiceRate, npc.group.position)
    this.notifyWitnessesOfDeath(npc.group.position, npc.kind === 'guard')
  }

  private killRaider(r: Raider): void {
    if (r.dying > 0 || r.gone) return
    r.hp = 0
    r.inCombat = false
    r.dying = 0.001
    if (r.slashArc) r.slashArc.visible = false
    r.deathPose = this.captureDeathPose(r.body, r.arms, r.legs, null)
    r.deathMats = this.collectBodyMaterials(r.horseRig ? r.group : r.body)
    r.deathBaseY = r.group.position.y
    r.fallDir = Math.random() < 0.72 ? -1 : 1
    r.fallRoll = (Math.random() - 0.5) * 0.44
    this.emitDeath('raider', 'm', 0.92 + Math.random() * 0.14, r.group.position)
    this.notifyWitnessesOfDeath(r.group.position, false)
  }

  private listenerDistance(pos: THREE.Vector3): number {
    const ref = this.emperorPos ?? this.listenerPos
    if (!ref) return 0
    return Math.hypot(pos.x - ref.x, pos.z - ref.z)
  }

  private emitWeaponHit(kind: CombatHit['kind'], pos: THREE.Vector3): void {
    this.onWeaponHit?.({ kind, position: pos.clone(), distance: this.listenerDistance(pos) })
  }

  private acquireProjectile(kind: Projectile['kind']): Projectile | null {
    let oldest: Projectile | null = null
    for (const projectile of this.projectiles) {
      if (projectile.kind !== kind) continue
      if (!projectile.active) {
        this.activeProjectileCount += 1
        projectile.active = true
        return projectile
      }
      if (!oldest || projectile.age > oldest.age) oldest = projectile
    }
    // A saturated pool drops the oldest visual rather than allocating another Mesh.
    return oldest
  }

  private releaseProjectile(projectile: Projectile): void {
    if (!projectile.active) return
    projectile.active = false
    projectile.done = true
    projectile.mesh.visible = false
    projectile.target = null
    projectile.shooterRaider = null
    projectile.pos.set(0, 0, 0)
    projectile.vel.set(0, 0, 0)
    this.activeProjectileCount -= 1
  }

  private clearProjectilePool(): void {
    for (const projectile of this.projectiles) this.releaseProjectile(projectile)
  }

  private acquireCannonFireEffect(): CannonFireEffect | null {
    let oldest: CannonFireEffect | null = null
    for (const effect of this.cannonFireEffects) {
      if (!effect.active) {
        this.activeCannonFireEffectCount += 1
        effect.active = true
        return effect
      }
      if (!oldest || effect.age > oldest.age) oldest = effect
    }
    return oldest
  }

  private releaseCannonFireEffect(effect: CannonFireEffect): void {
    if (!effect.active) return
    effect.active = false
    effect.age = 0
    effect.root.visible = false
    effect.flash.visible = false
    effect.flashMaterial.opacity = 0
    for (const spark of effect.sparks) {
      spark.mesh.visible = false
      spark.material.opacity = 0
    }
    for (const puff of effect.smoke) {
      puff.mesh.visible = false
      puff.material.opacity = 0
    }
    this.activeCannonFireEffectCount -= 1
  }

  private clearCannonFireEffects(): void {
    for (const effect of this.cannonFireEffects) this.releaseCannonFireEffect(effect)
  }

  /** 炮口瞬間火花，接續固定三秒煙霧；所有子物件均由初始化時的池重用。 */
  private triggerCannonFireEffect(cannon: { side: OuterGateSide; x: number; y: number; z: number }): void {
    const effect = this.acquireCannonFireEffect()
    if (!effect) return
    const dirX = cannon.side === 'east' ? 1 : cannon.side === 'west' ? -1 : 0
    const dirZ = cannon.side === 'south' ? 1 : cannon.side === 'north' ? -1 : 0
    effect.dirX = dirX
    effect.dirZ = dirZ
    effect.age = 0
    effect.root.position.set(cannon.x + dirX * CANNON_MUZZLE_OFFSET, cannon.y, cannon.z + dirZ * CANNON_MUZZLE_OFFSET)
    effect.root.rotation.y = Math.atan2(dirX, dirZ)
    effect.root.visible = true
    effect.flash.visible = true
    effect.flash.scale.setScalar(1)
    effect.flashMaterial.opacity = 1
    for (const spark of effect.sparks) {
      spark.mesh.visible = true
      spark.mesh.position.set(0, 0, 0.48)
      spark.mesh.scale.setScalar(spark.baseScale)
      spark.material.opacity = 0.98
    }
    for (const puff of effect.smoke) {
      puff.mesh.visible = true
      puff.mesh.position.set(puff.baseX, puff.baseY, puff.baseZ)
      puff.mesh.scale.setScalar(puff.baseScale * 0.72)
      puff.material.opacity = 0.12
    }
  }

  private updateCannonFireEffects(dt: number): void {
    if (!this.activeCannonFireEffectCount) return
    for (const effect of this.cannonFireEffects) {
      if (!effect.active) continue
      effect.age += dt
      if (effect.age >= CANNON_SMOKE_LIFE) {
        this.releaseCannonFireEffect(effect)
        continue
      }
      const flashProgress = effect.age / CANNON_FLASH_LIFE
      if (flashProgress < 1) {
        effect.flash.visible = true
        effect.flash.scale.setScalar(1 + flashProgress * 1.9)
        effect.flashMaterial.opacity = Math.max(0, 1 - flashProgress)
      } else {
        effect.flash.visible = false
        effect.flashMaterial.opacity = 0
      }
      const sparkProgress = Math.min(1, effect.age / CANNON_FLASH_LIFE)
      const sparkFade = Math.max(0, 1 - sparkProgress)
      for (const spark of effect.sparks) {
        spark.mesh.position.set(
          spark.vx * effect.age,
          spark.vy * effect.age - effect.age * effect.age * 1.8,
          0.48 + spark.vz * effect.age,
        )
        spark.mesh.scale.setScalar(spark.baseScale * (0.9 + sparkFade * 0.5))
        spark.material.opacity = sparkFade
      }
      const smokeProgress = effect.age / CANNON_SMOKE_LIFE
      const smokeFade = smokeProgress < 0.2 ? smokeProgress / 0.2 : 1 - (smokeProgress - 0.2) / 0.8
      for (const puff of effect.smoke) {
        const rise = effect.age * 1.55
        puff.mesh.position.set(
          puff.baseX + puff.driftX * effect.age * 2.2,
          puff.baseY + puff.driftY * rise,
          puff.baseZ + puff.driftZ * effect.age * 1.2,
        )
        puff.mesh.scale.setScalar(puff.baseScale * (0.72 + effect.age * 0.28))
        puff.material.opacity = THREE.MathUtils.clamp(0.34 * smokeFade, 0, 0.34)
      }
    }
  }

  /** Spawns a subtle animated crimson blood-droplet splash when a character is cut or shot. */
  private spawnBloodSplash(pos: THREE.Vector3, kind: 'arrow' | 'bolt' | 'slash' | 'spear' | 'melee'): void {
    this.totalBloodSplashes += 1
    const count = kind === 'bolt' || kind === 'spear' ? 13 : kind === 'arrow' || kind === 'slash' ? 11 : 9
    for (let i = 0; i < count; i += 1) {
      let particle: BloodParticle | undefined
      for (const candidate of this.bloodParticles) {
        if (!candidate.active) {
          particle = candidate
          break
        }
        if (!particle || candidate.age > particle.age) particle = candidate
      }
      if (!particle) continue
      if (!particle.active) this.activeBloodParticleCount += 1
      particle.active = true
      particle.mesh.visible = true
      const baseScale = 0.8 + Math.random() * 0.85
      particle.mesh.scale.setScalar(baseScale)
      particle.pos.set(
        pos.x + (Math.random() - 0.5) * 0.26,
        pos.y + 1.06 + (Math.random() - 0.5) * 0.32,
        pos.z + (Math.random() - 0.5) * 0.26,
      )
      particle.mesh.position.copy(particle.pos)
      const angle = Math.random() * Math.PI * 2
      const horizSpd = (kind === 'bolt' || kind === 'arrow' ? 1.85 : 1.35) + Math.random() * 1.55
      particle.vel.set(
        Math.cos(angle) * horizSpd,
        1.35 + Math.random() * 1.65,
        Math.sin(angle) * horizSpd,
      )
      particle.age = 0
      particle.life = 0.55 + Math.random() * 0.28
      particle.baseScale = baseScale
      particle.landed = false
    }
  }

  /** Animates flying & shrinking blood micro-droplets with ballistic gravity and clean expiry. */
  /** Public read-only snapshot used by City.syncSouthGate() and tests. */
  getSouthGateSnapshot(): SouthGateSnapshot {
    const ops = (this.southGate.leftOperator ? 1 : 0) + (this.southGate.rightOperator ? 1 : 0)
    return {
      mode: this.southGate.mode,
      hp: this.southGate.hp,
      maxHp: this.southGate.maxHp,
      closeProgress: this.southGate.closeProgress,
      hpBarT: this.southGate.hpBarT,
      hitShake: this.southGate.hitShake,
      operators: ops,
    }
  }

  private outerGateCenter(side: OuterGateSide): { x: number; z: number } {
    return side === 'north'
      ? { x: 0, z: -120 }
      : side === 'south'
        ? { x: 0, z: 120 }
        : side === 'east'
          ? { x: 120, z: 0 }
          : { x: -120, z: 0 }
  }

  /**
   * 取得攻擊者到指定外圍城門「實際門扇外側」的距離。
   * 導航路標可以在門外數公尺處，但揮擊／射擊門模組必須貼近門扇，
   * 否則只播放武器動作而沒有命中效果，會形成揮空假攻擊。
   */
  private outerGateFaceDistance(pos: THREE.Vector3, side: OuterGateSide): number {
    const collider = OUTER_GATE_COLLIDERS[side]
    const vertical = side === 'north' || side === 'south'
    const transverse = vertical ? pos.x : pos.z
    const along = vertical ? pos.z : pos.x
    const minTransverse = vertical ? collider.minX : collider.minZ
    const maxTransverse = vertical ? collider.maxX : collider.maxZ
    const face = vertical
      ? side === 'south' ? collider.maxZ : collider.minZ
      : side === 'east' ? collider.maxX : collider.minX
    const transverseGap = Math.max(minTransverse - transverse, 0, transverse - maxTransverse)
    return Math.hypot(transverseGap, along - face)
  }

  private canStrikeOuterGate(pos: THREE.Vector3, side: OuterGateSide): boolean {
    const collider = OUTER_GATE_COLLIDERS[side]
    const vertical = side === 'north' || side === 'south'
    const transverse = vertical ? pos.x : pos.z
    const minTransverse = vertical ? collider.minX : collider.minZ
    const maxTransverse = vertical ? collider.maxX : collider.maxZ
    return transverse >= minTransverse - 0.75 && transverse <= maxTransverse + 0.75 && this.outerGateFaceDistance(pos, side) <= 2.0
  }

  private assignOuterGateOperators(side: OuterGateSide): void {
    const state = getOuterGateState(side)
    if (state.mode === 'breached' || state.hp <= 0) return
    const slots = this.outerGateOperators[side]
    const valid = (npc: Npc | null, role: 'left' | 'right'): Npc | null => {
      if (!npc || !this.isEligibleOuterGateGuard(npc, true)) {
        if (npc) {
          npc.gateRole = 'none'
          npc.gateSide = null
        }
        return null
      }
      npc.gateRole = role
      npc.gateSide = side
      return npc
    }
    slots.left = valid(slots.left, 'left')
    slots.right = valid(slots.right, 'right')
    const center = this.outerGateCenter(side)
    const candidates = this.npcs
      .filter(n => n !== slots.left && n !== slots.right && this.isEligibleOuterGateGuard(n))
      .sort((a, b) =>
        Math.hypot(a.group.position.x - center.x, a.group.position.z - center.z) -
        Math.hypot(b.group.position.x - center.x, b.group.position.z - center.z),
      )
      .filter(n => Math.hypot(n.group.position.x - center.x, n.group.position.z - center.z) < 42)
    const take = (role: 'left' | 'right'): Npc | null => {
      const npc = candidates.shift() ?? null
      if (npc) {
        npc.gatePost = null
        npc.gateRole = role
        npc.gateSide = side
        npc.gateDetourGoal = null
        npc.gateDetourUntil = 0
        npc.gateDetourSign = role === 'left' ? -1 : 1
        npc.stuckT = 0
        npc.lastPos.copy(npc.group.position)
        this.stopProfessionWork(npc)
        npc.mind.goal.label = `${side === 'north' ? '北' : side === 'south' ? '南' : side === 'east' ? '東' : '西'}城門操作`
      }
      return npc
    }
    if (!slots.left) slots.left = take('left')
    if (!slots.right) slots.right = take('right')
  }

  private releaseOuterGateSentry(npc: Npc): void {
    const side = npc.outerGateSentrySide
    if (side) {
      const sentries = this.outerGateSentries[side]
      const index = sentries.indexOf(npc)
      if (index >= 0) sentries.splice(index, 1)
    }
    npc.outerGateSentrySide = null
    if (!npc.dead && npc.dying === 0 && !npc.gone && !npc.inCombat && !npc.talking) {
      npc.mind.goal.label = '城門警戒結束，返回巡邏'
      npc.mind.nextThinkAt = this.clock + 0.5
      npc.target.copy(npc.group.position)
      npc.wait = 0
      this.pickTarget(npc)
    }
  }

  private releaseAllOuterGateSentries(side: OuterGateSide): void {
    const sentries = [...this.outerGateSentries[side]]
    for (const npc of sentries) this.releaseOuterGateSentry(npc)
  }

  private assignOuterGateSentries(side: OuterGateSide): void {
    const state = getOuterGateState(side)
    const operators = this.outerGateOperators[side]
    if (state.mode === 'open' || state.mode === 'breached' || (!operators.left && !operators.right)) {
      this.releaseAllOuterGateSentries(side)
      return
    }
    const center = this.outerGateCenter(side)
    const current = this.outerGateSentries[side]
    for (let i = current.length - 1; i >= 0; i -= 1) {
      const npc = current[i]
      if (
        !npc ||
        npc.dead ||
        npc.dying > 0 ||
        npc.gone ||
        npc.hp <= 0 ||
        npc.inCombat ||
        npc.talking ||
        npc.kind !== 'guard' ||
        npc.outerGateSentrySide !== side
      ) {
        if (npc) this.releaseOuterGateSentry(npc)
      }
    }
    if (current.length >= 6) return
    const candidates = this.npcs
      .filter(n => {
        const cls = n.guardClass ?? 'sword_shield'
        return (
          n.kind === 'guard' &&
          !n.dead &&
          n.dying === 0 &&
          !n.gone &&
          n.hp > 0 &&
          !n.inCombat &&
          !n.talking &&
          n.gateSide === null &&
          n.outerGateSentrySide === null &&
          n.gatePost === null &&
          n.gateRole === 'none' &&
          !n.isPalacePhalanxGuard &&
          (cls === 'sword_shield' || cls === 'spearman') &&
          Math.hypot(n.group.position.x - center.x, n.group.position.z - center.z) < 30
        )
      })
      .sort((a, b) =>
        Math.hypot(a.group.position.x - center.x, a.group.position.z - center.z) -
        Math.hypot(b.group.position.x - center.x, b.group.position.z - center.z),
      )
    while (current.length < 6 && candidates.length > 0) {
      const npc = candidates.shift()!
      npc.outerGateSentrySide = side
      npc.gateDetourGoal = null
      npc.gateDetourUntil = 0
      npc.stuckT = 0
      npc.lastPos.copy(npc.group.position)
      npc.wait = 0
      this.stopProfessionWork(npc)
      npc.mind.goal.label = `${side === 'north' ? '北' : side === 'south' ? '南' : side === 'east' ? '東' : '西'}城門前近戰警戒`
      current.push(npc)
    }
  }

  private stepOuterGateSentry(npc: Npc, dt: number): boolean {
    const side = npc.outerGateSentrySide
    if (!side) return false
    const state = getOuterGateState(side)
    if (state.mode === 'open' || state.mode === 'breached' || npc.inCombat || npc.talking || npc.dead || npc.dying > 0 || npc.gone) {
      this.releaseOuterGateSentry(npc)
      return false
    }
    // Sentries hold their shield/spear stance only while the gate approach is
    // clear. This branch runs before the general raid combat branch, so a
    // sentry must perform its own vision check here or it would keep returning
    // `true` forever and never reach fightStep().
    const visibleThreat = this.findDetectedThreatForGuard(npc, true)
    if (visibleThreat) {
      this.releaseOuterGateSentry(npc)
      npc.alertedThreat = visibleThreat
      npc.alertTimer = Math.max(npc.alertTimer, 24)
      npc.mind.goal.label = '城門警戒發現敵人，立即迎擊'
      npc.mind.goal.reason = '看見敵人接近城門，解除待命並主動迎戰'
      npc.mind.nextThinkAt = this.clock + 4
      npc.wait = 0
      // Returning false lets the same frame enter the normal combat branch;
      // the guard will chase, shoot or strike instead of waiting at its slot.
      return false
    }
    const center = this.outerGateCenter(side)
    const inward = side === 'north' ? { x: 0, z: 1 } : side === 'south' ? { x: 0, z: -1 } : side === 'east' ? { x: -1, z: 0 } : { x: 1, z: 0 }
    const tangent = side === 'north' || side === 'south' ? { x: 1, z: 0 } : { x: 0, z: 1 }
    const sentries = this.outerGateSentries[side]
    const slotIndex = Math.max(0, sentries.indexOf(npc))
    const slotCount = Math.max(1, sentries.length)
    const tangentAlong = (slotIndex - (slotCount - 1) / 2) * 1.55
    const watchDistanceAlong = 6.2
    const watchX = center.x + inward.x * watchDistanceAlong + tangent.x * tangentAlong
    const watchZ = center.z + inward.z * watchDistanceAlong + tangent.z * tangentAlong
    const pos = npc.group.position
    const dist = Math.hypot(watchX - pos.x, watchZ - pos.z)
    if (dist > 0.62) {
      // 外圍城門兩側就是樓梯入口；從斜角直接切向左右站崗位會撞到
      // 樓梯底部的欄杆／柱座。先收斂到城門道路中心線，再分流到站崗位。
      const stageDepth = 9.4
      const gateDepth = (pos.x - center.x) * inward.x + (pos.z - center.z) * inward.z
      const stageX = center.x + inward.x * stageDepth
      const stageZ = center.z + inward.z * stageDepth
      const needsStage = gateDepth > stageDepth + 0.65
      const moveX = needsStage ? stageX : watchX
      const moveZ = needsStage ? stageZ : watchZ
      const mv = this.stepToward(pos, new THREE.Vector3(moveX, 0, moveZ), 3.45 * dt, needsStage ? `outer-gate-sentry-stage:${side}` : `outer-gate-sentry:${side}`)
      if (mv.moved) {
        const yaw = Math.atan2(mv.dx, mv.dz)
        const dYaw = Math.atan2(Math.sin(yaw - npc.group.rotation.y), Math.cos(yaw - npc.group.rotation.y))
        npc.group.rotation.y += dYaw * Math.min(1, dt * 10)
      }
      npc.phase += dt * 7
      const swing = Math.sin(npc.phase) * 0.42
      npc.legs[0].rotation.x = -swing * 0.8
      npc.legs[1].rotation.x = swing * 0.8
      this.applyGuardIdlePose(npc, true, swing, dt, false)
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
      npc.mind.goal.label = '城門操作中，前往門前警戒'
      return true
    }
    pos.x += (watchX - pos.x) * Math.min(1, dt * 8)
    pos.z += (watchZ - pos.z) * Math.min(1, dt * 8)
    pos.y = 0
    const outwardYaw = Math.atan2(-inward.x, -inward.z)
    const outwardDelta = Math.atan2(Math.sin(outwardYaw - npc.group.rotation.y), Math.cos(outwardYaw - npc.group.rotation.y))
    npc.group.rotation.y += outwardDelta * Math.min(1, dt * 12)
    npc.phase += dt * 2.2
    const cls = npc.guardClass ?? 'sword_shield'
    npc.shieldBlock = cls === 'sword_shield'
    if (cls === 'sword_shield') {
      for (const leg of npc.legs) leg.rotation.x *= 0.85
      npc.body.position.y = 0
      npc.body.rotation.set(0.06, 0, 0)
      npc.arms[0].rotation.set(-1.08, 0, 0.28)
      npc.arms[1].rotation.set(-0.62, 0, -0.14)
      if (npc.weapon) {
        npc.weapon.position.z = 0.04
        npc.weapon.rotation.set(1.12, 0, 0)
      }
    } else {
      this.applyForwardSpearPhalanxPose(npc)
    }
    npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.018
    if (npc.slashArc) npc.slashArc.visible = false
    npc.mind.goal.label = cls === 'sword_shield' ? '城門操作中，盾兵門前警戒' : '城門操作中，槍兵門前警戒'
    return true
  }

  private isEligibleOuterGateGuard(npc: Npc, allowAssigned = false): boolean {
    if (npc.kind !== 'guard' || npc.dead || npc.dying > 0 || npc.gone || npc.hp <= 0) return false
    if (npc.talking || npc.group.position.y > 2.2) return false
    if (!allowAssigned && (npc.gateRole !== 'none' || npc.gateSide !== null)) return false
    const busyOrder =
      npc.commandMode === 'follow' ||
      npc.commandMode === 'hold' ||
      npc.commandMode === 'kneel' ||
      npc.commandMode === 'self_execute'
    return !busyOrder || this.clock >= npc.commandUntil
  }

  private releaseOuterGateOperator(npc: Npc): void {
    if (npc.gateSide) {
      const slots = this.outerGateOperators[npc.gateSide]
      if (slots.left === npc) slots.left = null
      if (slots.right === npc) slots.right = null
    }
    npc.gateRole = 'none'
    npc.gateSide = null
    npc.gateDetourGoal = null
    npc.gateDetourUntil = 0
    if (!npc.dead && npc.dying === 0 && !npc.gone && !npc.inCombat && !npc.talking) {
      npc.mind.goal.label = '城門勤務結束，返回巡邏'
      npc.mind.nextThinkAt = this.clock + 0.6
      npc.target.copy(npc.group.position)
      npc.wait = 0
      this.pickTarget(npc)
    }
  }

  private releaseAllOuterGateOperators(side: OuterGateSide): void {
    const slots = this.outerGateOperators[side]
    if (slots.left) this.releaseOuterGateOperator(slots.left)
    if (slots.right) this.releaseOuterGateOperator(slots.right)
  }

  private stepOuterGateOperator(npc: Npc, dt: number): boolean {
    const side = npc.gateSide
    if (!side) return false
    const state = getOuterGateState(side)
    const watchingClosedGate = state.mode === 'closed'
    if (state.mode !== 'closing' && state.mode !== 'opening' && !watchingClosedGate) {
      this.releaseOuterGateOperator(npc)
      return false
    }
    if (watchingClosedGate) {
      // 拉門完成後的操作員仍在門後警戒，但不能被待命動畫永久攔截戰鬥 AI。
      // 先做一次真實視線判定；看見敵人就解除門務，下一個同幀分支會進入 fightStep。
      const visibleThreat = this.findDetectedThreatForGuard(npc, true)
      if (visibleThreat) {
        this.releaseOuterGateOperator(npc)
        npc.alertedThreat = visibleThreat
        npc.alertTimer = Math.max(npc.alertTimer, 24)
        npc.mind.goal.label = '拉門完成後發現敵人，立即迎擊'
        npc.mind.goal.reason = '城門已完成關閉，視線發現敵人後解除待命並搏鬥'
        npc.mind.nextThinkAt = this.clock + 4
        npc.wait = 0
        return false
      }
    }
    const center = this.outerGateCenter(side)
    const p = state.closeProgress
    const inward = side === 'north' ? { x: 0, z: 1 } : side === 'south' ? { x: 0, z: -1 } : side === 'east' ? { x: -1, z: 0 } : { x: 1, z: 0 }
    const tangent = side === 'north' || side === 'south' ? { x: 1, z: 0 } : { x: 0, z: 1 }
    const roleSign = npc.gateRole === 'left' ? -1 : 1
    // Match the Imperial Palace Gate: operators stand behind the leaf rather
    // than on its hinge, then follow the leaf inward as it closes.
    const distanceAlong = THREE.MathUtils.lerp(3.48, 2.64, p)
    const tangentAlong = THREE.MathUtils.lerp(1.58, 0.92, p) * roleSign
    const gx = center.x + inward.x * distanceAlong + tangent.x * tangentAlong
    const gz = center.z + inward.z * distanceAlong + tangent.z * tangentAlong
    // Once the leaves finish moving, the guards form a visible sentry line
    // in front of the closed gate on the inner side, rather than standing
    // inside the leaf's operating slot.
    const watchDistanceAlong = 4.6
    const watchTangentAlong = 1.35 * roleSign
    const watchX = center.x + inward.x * watchDistanceAlong + tangent.x * watchTangentAlong
    const watchZ = center.z + inward.z * watchDistanceAlong + tangent.z * watchTangentAlong
    const pos = npc.group.position
    const dist = watchingClosedGate ? Math.hypot(watchX - pos.x, watchZ - pos.z) : Math.hypot(gx - pos.x, gz - pos.z)
    if (watchingClosedGate) {
      // A finished gate pull changes the assignment from operator to sentry:
      // move to the inner gate-front line instead of immediately returning
      // the guard to the ordinary patrol planner.
      if (dist > 0.72) {
        const watchTarget = new THREE.Vector3(watchX, 0, watchZ)
        const mv = this.stepToward(pos, watchTarget, 3.65 * dt, `outer-gate-watch:${side}:${npc.gateRole}`)
        if (mv.moved) {
          const moveYaw = Math.atan2(mv.dx, mv.dz)
          const moveDelta = Math.atan2(Math.sin(moveYaw - npc.group.rotation.y), Math.cos(moveYaw - npc.group.rotation.y))
          npc.group.rotation.y += moveDelta * Math.min(1, dt * 10)
        }
        npc.phase += dt * 2.8
        this.applyGuardIdlePose(npc, true, Math.sin(npc.phase) * 0.16, dt, false)
        npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.025
        npc.mind.goal.label = '城門已關閉，前往門前警戒'
        return true
      }
      pos.x += (watchX - pos.x) * Math.min(1, dt * 8)
      pos.z += (watchZ - pos.z) * Math.min(1, dt * 8)
      pos.y = 0
      const outwardYaw = Math.atan2(-inward.x, -inward.z)
      const outwardDelta = Math.atan2(Math.sin(outwardYaw - npc.group.rotation.y), Math.cos(outwardYaw - npc.group.rotation.y))
      npc.group.rotation.y += outwardDelta * Math.min(1, dt * 12)
      npc.phase += dt * 2.2
      const cls = npc.guardClass ?? 'spearman'
      npc.shieldBlock = cls === 'sword_shield'
      if (cls === 'sword_shield') {
        // Front-rank sentry: shield raised, sword held forward, feet braced.
        for (const leg of npc.legs) leg.rotation.x *= 0.85
        npc.body.position.y = 0
        npc.body.rotation.set(0.06, 0, 0)
        npc.arms[0].rotation.set(-1.08, 0, 0.28)
        npc.arms[1].rotation.set(-0.62, 0, -0.14)
        if (npc.weapon) {
          npc.weapon.position.z = 0.04
          npc.weapon.rotation.set(1.12, 0, 0)
        }
      } else if (cls === 'spearman') {
        // Spearmen visibly present a leveled two-handed spear at the approach.
        this.applyForwardSpearPhalanxPose(npc)
      } else {
        // Archers and crossbowmen keep their ranged weapon drawn and ready.
        for (const leg of npc.legs) leg.rotation.x *= 0.85
        npc.body.position.y = 0
        this.applyGuardIdlePose(npc, false, 0, dt, true)
      }
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.018
      if (npc.slashArc) npc.slashArc.visible = false
      npc.mind.goal.label = '城門已關閉，門前警戒待命'
      return true
    }
    if (dist > 0.72) {
      const gateTarget = new THREE.Vector3(gx, 0, gz)
      const gateDepth = (pos.x - center.x) * inward.x + (pos.z - center.z) * inward.z
      // First converge on the clear centre of the gate road, then enter the
      // individual left/right operating slot. This removes diagonal approaches
      // that graze a gatehouse pier and make the generic solver alternate sides.
      const stageDepth = 5.6
      const stageTarget = new THREE.Vector3(
        center.x + inward.x * stageDepth,
        0,
        center.z + inward.z * stageDepth,
      )
      const needsGateStage = gateDepth > stageDepth + 0.7
      const activeDetour = npc.gateDetourGoal && this.clock < npc.gateDetourUntil ? npc.gateDetourGoal : null
      if (!activeDetour && npc.gateDetourGoal) npc.gateDetourGoal = null
      const moveTarget = activeDetour ?? (needsGateStage ? stageTarget : gateTarget)
      const moveKey = needsGateStage ? `outer-gate-stage:${side}` : `outer-gate:${side}:${npc.gateRole}`
      const mv = this.stepToward(pos, moveTarget, 3.65 * dt, moveKey)
      const progress = Math.hypot(pos.x - npc.lastPos.x, pos.z - npc.lastPos.z)
      if (progress >= 0.16) {
        npc.stuckT = 0
        npc.lastPos.copy(pos)
      } else {
        npc.stuckT += dt
      }
      if ((!mv.moved || npc.stuckT >= 0.75) && !activeDetour) {
        // Commit to one short tangent waypoint instead of flipping sides every frame.
        npc.stuckT = 0
        npc.gateDetourSign = npc.gateDetourSign === 1 ? -1 : 1
        npc.gateDetourGoal = new THREE.Vector3(
          pos.x + tangent.x * npc.gateDetourSign * 2.4 + inward.x * 0.35,
          0,
          pos.z + tangent.z * npc.gateDetourSign * 2.4 + inward.z * 0.35,
        )
        npc.gateDetourUntil = this.clock + 1.25
      }
      if (mv.moved) {
        const yaw = Math.atan2(mv.dx, mv.dz)
        const dYaw = Math.atan2(Math.sin(yaw - npc.group.rotation.y), Math.cos(yaw - npc.group.rotation.y))
        npc.group.rotation.y += dYaw * Math.min(1, dt * 10)
      }
      npc.phase += dt * 9
      const swing = Math.sin(npc.phase) * 0.55
      npc.legs[0].rotation.x = -swing * 0.85
      npc.legs[1].rotation.x = swing * 0.85
      this.applyGuardIdlePose(npc, true, swing, dt, false)
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
      npc.mind.goal.label = state.mode === 'closing' ? '趕赴城門拉闔門扇' : '趕赴城門拉開門扇'
      return true
    }
    pos.x += (gx - pos.x) * Math.min(1, dt * 8)
    pos.z += (gz - pos.z) * Math.min(1, dt * 8)
    pos.y = 0
    const faceYaw = Math.atan2(center.x - pos.x, center.z - pos.z)
    const dYaw = Math.atan2(Math.sin(faceYaw - npc.group.rotation.y), Math.cos(faceYaw - npc.group.rotation.y))
    npc.group.rotation.y += dYaw * Math.min(1, dt * 12)
    npc.phase += dt * 5.2
    const heave = Math.sin(npc.phase) * 0.5 + 0.5
    npc.body.rotation.x = 0.22 + heave * 0.14
    npc.body.rotation.y = roleSign * (0.12 - heave * 0.08)
    npc.body.position.y = -0.05 - heave * 0.03
    npc.arms[0].rotation.set(-1.38 - heave * 0.24, 0, 0.18)
    npc.arms[1].rotation.set(-1.38 - heave * 0.24, 0, -0.18)
    npc.legs[0].rotation.x = 0.34 + heave * 0.14
    npc.legs[1].rotation.x = -0.34 - heave * 0.14
    if (npc.slashArc) npc.slashArc.visible = false
    if (npc.weapon && isBackSlingWeapon(npc.guardClass)) stepBackWeaponHolster(npc.guardClass ?? 'archer', npc, npc.weaponHolster, false, dt, false, 0, false)
    const both = !!(this.outerGateOperators[side].left && this.outerGateOperators[side].right)
    const rate = (both ? 1 / 8.4 : 1 / 5.6) / (both ? 2 : 1)
    npc.mind.goal.label = state.mode === 'closing' ? '雙手拉動城門關閉' : '雙手推拉城門開啟'
    state.closeProgress = state.mode === 'closing' ? Math.min(1, p + rate * dt) : Math.max(0, p - rate * dt)
    state.hpBarT = Math.max(state.hpBarT, 5)
    if (state.mode === 'closing' && state.closeProgress >= 1) {
      state.mode = 'closed'
      setOuterGateBlocking(side, true)
      this.announce?.(`士兵已關閉${side === 'north' ? '北' : side === 'south' ? '南' : side === 'east' ? '東' : '西'}城門！`, 'good')
    } else if (state.mode === 'opening' && state.closeProgress <= 0) {
      state.mode = 'open'
      state.orderOverride = null
      setOuterGateBlocking(side, false)
      this.releaseAllOuterGateOperators(side)
    }
    return true
  }

  private nearestOuterGateThreat(side: OuterGateSide): CombatTarget | null {
    const center = this.outerGateCenter(side)
    let best: CombatTarget | null = null
    let bestDistance = 58
    const consider = (target: CombatTarget): void => {
      if (!this.isThreatAlive(target)) return
      const distance = Math.hypot(target.group.position.x - center.x, target.group.position.z - center.z)
      if (distance < bestDistance) {
        best = target
        bestDistance = distance
      }
    }
    for (const raider of this.raiders) consider(raider)
    for (const rebel of this.rebelNpcs) consider(rebel)
    return best
  }

  /** 找出該城門外牆炮位附近最近的四名守軍，作為破門後的炮手追擊隊。 */
  private nearestOuterGateCannonGuards(side: OuterGateSide): Npc[] {
    const cannonPositions = CANNON_POSITIONS.filter(cannon => cannon.side === side)
    const distanceToCannon = (npc: Npc): number => Math.min(
      ...cannonPositions.map(cannon => Math.hypot(npc.group.position.x - cannon.x, npc.group.position.z - cannon.z)),
    )
    return this.npcs
      .filter(npc =>
        npc.kind === 'guard' && !npc.dead && npc.dying === 0 && !npc.gone && npc.hp > 0 &&
        !npc.talking && npc.group.position.y >= WALL_RANGED_ELEVATION_Y - 0.65 &&
        distanceToCannon(npc) <= CANNON_NEARBY_DISTANCE + 5,
      )
      .sort((a, b) => distanceToCannon(a) - distanceToCannon(b))
      .slice(0, 4)
  }

  /** 城門被攻破的第一幀，讓原操作員、門前警戒兵與火炮手立即追擊破門者。 */
  private handleOuterGateBreach(side: OuterGateSide): void {
    if (this.outerGateBreachHandled[side]) return
    this.outerGateBreachHandled[side] = true
    const assigned = [
      this.outerGateOperators[side].left,
      this.outerGateOperators[side].right,
      ...this.outerGateSentries[side],
      ...this.nearestOuterGateCannonGuards(side),
      this.cannonOperator.get(side)?.npc ?? null,
    ].filter((npc): npc is Npc => !!npc)
    const target = this.nearestOuterGateThreat(side)
    this.cannonOperator.delete(side)
    this.releaseAllOuterGateOperators(side)
    this.releaseAllOuterGateSentries(side)
    if (!target) return
    for (const npc of new Set(assigned)) {
      if (npc.dead || npc.dying > 0 || npc.gone || npc.hp <= 0) continue
      npc.gatePost = null
      npc.outerGateRepairSide = null
      npc.alertedThreat = target
      npc.alertTimer = Math.max(npc.alertTimer, 32)
      npc.mind.goal.type = 'investigate'
      npc.mind.goal.label = '外圍城門被攻破，追殺破門敵人'
      npc.mind.goal.reason = '原本負責城門與火炮，城門失守後立即追擊破門者'
      npc.mind.goal.elapsed = 0
      npc.mind.nextThinkAt = this.clock + 3
      npc.wait = 0
      npc.target.copy(target.group.position)
      this.showThought(npc, '城門被攻破了！追上破門的敵人，不能讓他們深入城內！', 4.8, 'thought', false)
      recordMemory(npc.mind, '外圍城門被攻破後追擊破門敵人')
    }
  }

  private updateOuterGateRepairs(dt: number): void {
    const unrest = this.raiding ||
      this.raiders.some(raider => this.isThreatAlive(raider)) ||
      this.rebelNpcs.some(rebel => this.isThreatAlive(rebel))
    if (unrest) {
      for (const side of ['north', 'south', 'east', 'west'] as OuterGateSide[]) {
        const task = this.outerGateRepairs[side]
        if (task.npc) task.npc.outerGateRepairSide = null
        task.npc = null
        task.progress = 0
      }
      return
    }
    for (const side of ['north', 'south', 'east', 'west'] as OuterGateSide[]) {
      const state = getOuterGateState(side)
      const task = this.outerGateRepairs[side]
      if (state.mode !== 'breached') {
        if (task.npc) task.npc.outerGateRepairSide = null
        task.npc = null
        task.progress = 0
        continue
      }
      if (!task.npc) {
        const smith = this.npcs.find(n =>
          n.kind === 'commoner' && n.title === '鐵匠' && !n.dead && n.dying === 0 && !n.gone && n.hp > 0 &&
          !n.talking && !n.chatPartner && !n.inCombat && n.outerGateRepairSide === null && n.commandMode === 'none',
        )
        if (!smith) continue
        const center = this.outerGateCenter(side)
        const inward = side === 'north' ? { x: 0, z: 1 } : side === 'south' ? { x: 0, z: -1 } : side === 'east' ? { x: -1, z: 0 } : { x: 1, z: 0 }
        task.npc = smith
        task.progress = 0
        smith.outerGateRepairSide = side
        smith.target.set(center.x + inward.x * 5.2, 0, center.z + inward.z * 5.2)
        smith.wait = 0
        smith.buildingErrandLeft = 0
        smith.activeBuildingId = null
        this.stopProfessionWork(smith)
        const sideName = side === 'north' ? '北' : side === 'south' ? '南' : side === 'east' ? '東' : '西'
        smith.mind.goal = {
          type: 'patrol_gate',
          landmark: 'barracks',
          label: `${sideName}城門修復`,
          reason: '入侵與叛亂已平息，前往修復被攻破的外圍城門',
          duration: 30,
          elapsed: 0,
          secretTopic: 'outer_gate_repair',
        }
        this.showThought(smith, `賊亂已平息，我得帶工具前往${sideName}城門，把門修好。`, 5.2, 'thought', false)
        recordMemory(smith.mind, `前往${sideName}城門修復城門`)
      }
      if (task.npc) task.npc.mind.goal.elapsed += dt
    }
  }

  private stepOuterGateRepair(npc: Npc, dt: number): boolean {
    const side = npc.outerGateRepairSide
    if (!side) return false
    const task = this.outerGateRepairs[side]
    const state = getOuterGateState(side)
    if (task.npc !== npc || state.mode !== 'breached' || this.raiding) {
      npc.outerGateRepairSide = null
      if (task.npc === npc) {
        task.npc = null
        task.progress = 0
      }
      return false
    }
    const pos = npc.group.position
    const distance = Math.hypot(npc.target.x - pos.x, npc.target.z - pos.z)
    if (distance > 1.25) {
      const move = this.stepToward(pos, npc.target, Math.max(2.5, npc.speed) * dt, `outer-gate-repair:${side}`)
      if (move.moved) this.turnTo(npc, npc.target, dt, 10)
      npc.phase += dt * 8
      const swing = Math.sin(npc.phase) * 0.42
      npc.legs[0].rotation.x = -swing * 0.8
      npc.legs[1].rotation.x = swing * 0.8
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
      return true
    }
    const center = this.outerGateCenter(side)
    const faceTarget = this.tmp.set(center.x, 0, center.z)
    this.turnTo(npc, faceTarget, dt, 8)
    task.progress += dt
    const hammer = Math.sin(this.clock * 7.5)
    npc.arms[0].rotation.x = -0.95 + hammer * 0.75
    npc.arms[1].rotation.x = -0.7 - hammer * 0.28
    npc.body.position.y = Math.abs(hammer) * 0.025
    const sideName = side === 'north' ? '北' : side === 'south' ? '南' : side === 'east' ? '東' : '西'
    npc.mind.goal.label = `${sideName}城門修復中`
    if (task.progress >= 8) {
      if (repairOuterGate(side)) {
        this.outerGateBreachHandled[side] = false
        this.announce?.(`${sideName}城門已由鐵匠修復完成！`, 'good')
        this.showThought(npc, '門扇修好了，城門可以重新守住了。', 4.4, 'thought', false)
        recordMemory(npc.mind, `完成${sideName}城門修復`)
      }
      task.npc = null
      task.progress = 0
      npc.outerGateRepairSide = null
      npc.mind.nextThinkAt = this.clock + 1
      npc.mind.goal.secretTopic = undefined
    }
    return true
  }

  /** Updates the four outer gates: nearby guards close them when hostile raiders approach, then reopen after calm. */
  private updateOuterGates(dt: number): void {
    const centers: Record<OuterGateSide, { x: number; z: number }> = {
      north: { x: 0, z: -120 },
      south: { x: 0, z: 120 },
      east: { x: 120, z: 0 },
      west: { x: -120, z: 0 },
    }
    const sides: OuterGateSide[] = ['north', 'south', 'east', 'west']
    for (const side of sides) {
      const state = getOuterGateState(side)
      if (state.mode === 'breached') {
        this.handleOuterGateBreach(side)
        this.releaseAllOuterGateOperators(side)
      }
      const center = centers[side]
      const threat = this.raiders.some(r => r.group?.position && !r.gone && r.dying === 0 && Math.hypot(r.group.position.x - center.x, r.group.position.z - center.z) < 42)
      const guards = this.npcs
        .filter(n => n.kind === 'guard' && !n.dead && n.dying === 0 && !n.gone && n.hp > 0)
        .sort((a, b) => Math.hypot(a.group.position.x - center.x, a.group.position.z - center.z) - Math.hypot(b.group.position.x - center.x, b.group.position.z - center.z))
      if (threat) {
        state.calmTimer = 0
        state.hpBarT = Math.max(state.hpBarT, 7)
        // 先分配實際拉門士兵，再切換到 closing。否則門牌會立即顯示
        // 「關閉中」，但操作員尚未抵達門扇，closeProgress 仍為 0，
        // 玩家就會看到文字已變更而門葉仍完全敞開。
        this.assignOuterGateOperators(side)
        if ((state.mode === 'open' || state.mode === 'opening') &&
            (this.outerGateOperators[side].left || this.outerGateOperators[side].right)) {
          state.mode = 'closing'
        }
        const ranged = guards.find(n => (n.guardClass === 'archer' || n.guardClass === 'crossbow') && !n.talking && !n.inCombat)
        if (ranged && Math.random() < dt * 0.08) {
          ranged.target.set(center.x, OUTER_WALL_DECK_Y, center.z + (side === 'north' ? 3.2 : side === 'south' ? -3.2 : 0))
          ranged.mind.goal.label = `${side === 'north' ? '北' : side === 'south' ? '南' : side === 'east' ? '東' : '西'}城門上方警戒待命`
        }
      } else {
        state.calmTimer += dt
        if ((state.mode === 'closed' || state.mode === 'closing') && state.calmTimer >= 8) {
          this.assignOuterGateOperators(side)
          // 沒有可操作士兵時保持原狀，不要先顯示「開啟中」
          // 卻讓門葉停在緊閉位置。
          if (this.outerGateOperators[side].left || this.outerGateOperators[side].right) {
            state.mode = 'opening'
          }
        }
      }
      const operators = this.outerGateOperators[side]
      if (state.mode === 'closed' || state.mode === 'closing' || state.mode === 'opening') {
        this.assignOuterGateOperators(side)
        // The actual close/open progress is advanced by stepOuterGateOperator.
        // Keeping it out of this threat loop guarantees a gate cannot move by
        // itself before a guard reaches the door and visibly pulls/pushes it.
        if (!operators.left && !operators.right) {
          state.hpBarT = Math.max(state.hpBarT, 2.5)
        }
      }
      this.assignOuterGateSentries(side)
      // Keep the AABB collider off during the door animation; otherwise a half-open leaf
      // creates a large invisible wall in front of/behind the gate. The solid blocker is
      // authoritative only after the leaves finish and state.mode becomes "closed".
      setOuterGateBlocking(side, state.mode === 'closed' && state.hp > 0)
      if (state.hpBarT > 0) state.hpBarT = Math.max(0, state.hpBarT - dt)
      if (state.hitShake > 0) state.hitShake = Math.max(0, state.hitShake - dt * 1.4)
    }
  }

  getOuterGateSnapshots(): OuterGateSnapshot[] {
    return (['north', 'south', 'east', 'west'] as OuterGateSide[]).map(side => {
      const slots = this.outerGateOperators[side]
      return getOuterGateSnapshot(side, (slots.left ? 1 : 0) + (slots.right ? 1 : 0))
    })
  }

  /** Deals siege damage to one of the four outer gates. The gate opens only after HP reaches zero. */
  hitOuterGate(side: OuterGateSide, damage: number, hitPos: THREE.Vector3, hitKind: 'arrow' | 'bolt' | 'slash' | 'spear' | 'melee' = 'slash'): boolean {
    const state = getOuterGateState(side)
    if (!isOuterGateAttackable(side) || state.mode === 'breached') return false
    const didHit = damageOuterGate(side, Math.max(1, damage - OUTER_GATE_DEFENSE))
    if (didHit) {
      state.hpBarT = Math.max(state.hpBarT, hitKind === 'arrow' || hitKind === 'bolt' ? 4 : 6)
      state.hitShake = Math.max(state.hitShake, hitKind === 'arrow' || hitKind === 'bolt' ? 0.22 : 0.38)
      // Reuse the same spatial combat-audio path as the Imperial South Gate.
      // Stone/wood gates get an impact cue, never a blood effect.
      this.emitWeaponHit(hitKind === 'spear' || hitKind === 'bolt' ? 'spear' : 'melee', hitPos)
    }
    return didHit
  }

  private outerGateSideForGoal(goal: THREE.Vector3): OuterGateSide {
    if (Math.abs(goal.z) >= Math.abs(goal.x)) return goal.z < 0 ? 'north' : 'south'
    return goal.x < 0 ? 'west' : 'east'
  }

  private closedOuterGateSideForRaider(r: Raider): OuterGateSide | null {
    const goal = r.detourGoal
    if (goal && Number.isFinite(goal.x) && Number.isFinite(goal.z)) {
      const side = this.outerGateSideForGoal(goal)
      const state = getOuterGateState(side)
      const collider = OUTER_GATE_COLLIDERS[side]
      const cx = (collider.minX + collider.maxX) * 0.5
      const cz = (collider.minZ + collider.maxZ) * 0.5
      if ((state.mode === 'closed' || state.mode === 'closing') && Math.hypot(goal.x - cx, goal.z - cz) < 15) return side
    }
    let nearest: OuterGateSide | null = null
    let best = Infinity
    for (const side of ['north', 'south', 'east', 'west'] as OuterGateSide[]) {
      const state = getOuterGateState(side)
      if (state.mode !== 'closed' && state.mode !== 'closing') continue
      const collider = OUTER_GATE_COLLIDERS[side]
      const cx = (collider.minX + collider.maxX) * 0.5
      const cz = (collider.minZ + collider.maxZ) * 0.5
      const d = Math.hypot(r.group.position.x - cx, r.group.position.z - cz)
      if (d < best) {
        best = d
        nearest = side
      }
    }
    return best < 18 ? nearest : null
  }

  /**
   * 外圍城門已被攻破後，入侵者可以離開原本的攻門繞行路線。
   * 只有在門已經破損、且敵人位於外城牆範圍內時才啟用，避免尚未破門的敵人
   * 因看見城外 NPC 而放棄攻門或反覆改道。
   */
  private hasBreachedOuterGateEntry(r: Raider): boolean {
    if (Math.max(Math.abs(r.group.position.x), Math.abs(r.group.position.z)) > OUTER_WALL_DECK_OUTER + 8) return false
    if (r.detourGoal && Number.isFinite(r.detourGoal.x) && Number.isFinite(r.detourGoal.z)) {
      if (getOuterGateState(this.outerGateSideForGoal(r.detourGoal)).mode === 'breached') return true
    }
    return (['north', 'south', 'east', 'west'] as OuterGateSide[]).some(side => getOuterGateState(side).mode === 'breached')
  }

  /**
   * True only after a raider has crossed the inner side of a breached outer gate.
   * The wider breach check above intentionally includes the gate approach so an
   * attacker can still finish entering; this narrower check is used to release
   * an old siege detour and resume the Imperial Palace route.
   */
  private hasEnteredBreachedOuterGate(r: Raider): boolean {
    const pos = r.group.position
    return (['north', 'south', 'east', 'west'] as OuterGateSide[]).some(side => {
      const gateX = side === 'east' ? 114 : side === 'west' ? -114 : 0
      const gateZ = side === 'north' ? -114 : side === 'south' ? 114 : 0
      if (getOuterGateState(side).mode !== 'breached') return false
      // Radial proximity alone is wrong here: a raider standing outside the
      // south gate at z≈123 is still within 10m of the inner-mouth marker.
      // Require the body to cross the actual leaf plane, while keeping a small
      // lateral corridor around the gate opening.
      const lateral = side === 'north' || side === 'south' ? Math.abs(pos.x - gateX) : Math.abs(pos.z - gateZ)
      if (lateral > 5.5) return false
      if (side === 'north') return pos.z > -117.35
      if (side === 'south') return pos.z < 117.35
      if (side === 'east') return pos.x < 117.35
      return pos.x > -117.35
    })
  }

  /** Returns an open/breached gate whose approach or inner corridor needs a monotonic hand-off. */
  private breachedOuterGateTransitSide(r: Raider): OuterGateSide | null {
    const pos = r.group.position
    for (const side of ['north', 'south', 'east', 'west'] as OuterGateSide[]) {
      const mode = getOuterGateState(side).mode
      if (mode !== 'open' && mode !== 'breached') continue
      const gateX = side === 'east' ? 114 : side === 'west' ? -114 : 0
      const gateZ = side === 'north' ? -114 : side === 'south' ? 114 : 0
      const lateral = side === 'north' || side === 'south' ? Math.abs(pos.x - gateX) : Math.abs(pos.z - gateZ)
      // Mounted raiders can drift wider than infantry while turning at the
      // broken gate. Keep a generous capture corridor so they are funnelled
      // back to the gate centre instead of oscillating beside the entrance.
      if (lateral > 9.0) continue
      const along = side === 'north' || side === 'south' ? pos.z : pos.x
      const outer = side === 'north' ? -122.6 : side === 'south' ? 122.6 : side === 'west' ? -122.6 : 122.6
      // Transit 必須延伸到牆內安全區 110m；只到 114m 會在碰撞半徑
      // 邊界停於 113.69m，下一幀又失去門洞接管而卡在牆內側。
      const inner = gateX !== 0 ? (side === 'west' ? -110 : 110) : (side === 'north' ? -110 : 110)
      // Include the short outside approach (up to 10m beyond the real outer
      // masonry face). Without this, a raider standing on the 126m approach
      // marker is sent through combatGateWaypoint(), which redirects it back
      // to the same marker instead of letting it cross the open doorway.
      const corridorMin = Math.min(outer, inner) - (side === 'north' || side === 'west' ? 10 : 0)
      const corridorMax = Math.max(outer, inner) + (side === 'south' || side === 'east' ? 10 : 0)
      if (along >= corridorMin && along <= corridorMax) return side
    }
    return null
  }

  /** 開門／破門後沿門洞中心線前進，避免舊 detour 或 anti-stuck 讓敵人卡成攻擊姿態。 */
  private advanceThroughBreachedOuterGate(r: Raider, side: OuterGateSide, dt: number): boolean {
    const mode = getOuterGateState(side).mode
    if (mode !== 'open' && mode !== 'breached') return false
    const pos = r.group.position
    const lateral = side === 'north' || side === 'south' ? Math.abs(pos.x) : Math.abs(pos.z)
    if (lateral > 9.0) return false
    const coord = side === 'north' || side === 'south' ? pos.z : pos.x
    // 114m 是門洞標記點，但牆體碰撞加上 NPC 半徑會讓角色在約
    // 114.7m 停住；真正的 transit 終點要推進到牆內 110m 安全區，
    // 才能確實離開門洞碰撞拓撲並接回皇宮主路線。
    const innerCoord = side === 'north' ? -110 : side === 'south' ? 110 : side === 'west' ? -110 : 110
    const distance = Math.abs(coord - innerCoord)
    // 固定步進與 NPC 半徑碰撞可能讓角色停在 114.7m 左右；若只用
    // 嚴格小於 0.7m，下一幀仍會被門洞 transit 捕捉，永遠無法交回
    // 皇宮主路線。將最後 0.9m 吸附到內側 waypoint，完成一次性狀態交接。
    if (distance <= 0.9) {
      if (side === 'north' || side === 'south') pos.z = innerCoord
      else pos.x = innerCoord
      r.enteredOuterCity = true
      r.detourGoal = null
      r.detourUntil = 0
      r.inCombat = false
      r.attackT = 0
      return false
    }
    const speed = r.isNomad ? NOMAD_GALLOP_SPEED : 3.2 * r.loadout.moveScale
    const step = Math.min(distance, speed * dt)
    const inward = Math.sign(innerCoord - coord)
    // 破門完成的第一個 tick 先停在門扇內側約 0.05m，讓門態、碰撞盒與
    // enteredOuterCity 在同一個固定步進中完成同步；下一個 tick 再繼續
    // 往 114m 內側 waypoint 前進，避免角色從 126m 一次跨過 117m 邊界
    // 後又被舊的外側路徑判定拉回。
    const innerPlane = side === 'north' || side === 'west' ? -117.05 : 117.05
    const candidate = coord + inward * step
    const crossesInnerPlane = side === 'north' || side === 'west'
      ? coord < innerPlane && candidate > innerPlane
      : coord > innerPlane && candidate < innerPlane
    const boundedStep = crossesInnerPlane ? Math.abs(innerPlane - coord) : step
    // Correct lateral drift at the same time as advancing. This is especially
    // important for horses: their larger turning radius can otherwise make
    // them bounce between the gate collider and the wall edge forever.
    const lateralStep = Math.min(lateral, speed * dt * 1.5)
    if (side === 'north' || side === 'south') {
      pos.x -= Math.sign(pos.x) * lateralStep
      pos.z += inward * boundedStep
    } else {
      pos.z -= Math.sign(pos.z) * lateralStep
      pos.x += inward * boundedStep
    }
    r.inCombat = false
    r.attackT = 0
    return true
  }

  /** Returns the outer gate that blocks a raider's direct chase to an opposite-side target. */
  private blockedOuterGateForRaiderChase(r: Raider, target: Npc): OuterGateSide | null {
    const p = r.group.position
    const t = target.group.position
    const isBlocking = (side: OuterGateSide): boolean => {
      const state = getOuterGateState(side)
      return state.mode === 'closed' || (state.mode === 'closing' && state.closeProgress >= 0.42)
    }
    const crossesHorizontalGate = (gateZ: number): boolean => {
      const dz = t.z - p.z
      if (Math.abs(dz) < 0.001) return false
      const f = (gateZ - p.z) / dz
      if (f <= 0 || f >= 1) return false
      const crossingX = p.x + (t.x - p.x) * f
      return Math.abs(crossingX) <= 5.9
    }
    const crossesVerticalGate = (gateX: number): boolean => {
      const dx = t.x - p.x
      if (Math.abs(dx) < 0.001) return false
      const f = (gateX - p.x) / dx
      if (f <= 0 || f >= 1) return false
      const crossingZ = p.z + (t.z - p.z) * f
      return Math.abs(crossingZ) <= 5.9
    }
    if (p.z > 118.0 && t.z < 117.0 && crossesHorizontalGate(118.0) && isBlocking('south')) return 'south'
    if (p.z < -118.0 && t.z > -117.0 && crossesHorizontalGate(-118.0) && isBlocking('north')) return 'north'
    if (p.x > 118.0 && t.x < 117.0 && crossesVerticalGate(118.0) && isBlocking('east')) return 'east'
    if (p.x < -118.0 && t.x > -117.0 && crossesVerticalGate(-118.0) && isBlocking('west')) return 'west'
    return null
  }

  /** 閉合中的皇宮南門擋住 Raider 追向門內目標時，必須把門視為優先攻城目標。 */
  private blockedSouthGateForRaiderChase(r: Raider, target: Npc): boolean {
    if (!this.isSouthGateClosedOrClosing()) return false
    const p = r.group.position
    const t = target.group.position
    if (!r.enteredOuterCity || p.z <= SOUTH_GATE_Z + 0.2 || t.z >= SOUTH_GATE_Z - 0.2) return false
    const dz = t.z - p.z
    if (Math.abs(dz) < 0.001) return false
    const f = (SOUTH_GATE_Z - p.z) / dz
    if (f <= 0 || f >= 1) return false
    const crossingX = p.x + (t.x - p.x) * f
    return Math.abs(crossingX) <= Math.max(Math.abs(SOUTH_GATE_COLLIDER.minX), Math.abs(SOUTH_GATE_COLLIDER.maxX)) + 3.4
  }

  /** True whenever the South Gate is closing or tightly shut (NPCs see it closed and plan alternatives). */
  private isSouthGateClosedOrClosing(): boolean {
    return (
      isSouthGateBlocking() ||
      this.southGate.mode === 'closed' ||
      (this.southGate.mode === 'closing' && this.southGate.closeProgress >= 0.12)
    )
  }

  /** True when a living bandit or rebel is already inside the Imperial City courtyard (behind the South Gate). */
  private hasHostileInsideImperialCity(): boolean {
    for (const r of this.raiders) {
      if (r.gone || r.dying > 0 || r.hp <= 0) continue
      if (Math.abs(r.group.position.x) < 25.5 && r.group.position.z > -25.0 && r.group.position.z < SOUTH_GATE_Z - 0.15) {
        return true
      }
    }
    for (const reb of this.rebelNpcs) {
      if (!reb.isRebel || reb.dead || reb.dying > 0 || reb.gone || reb.hp <= 0) continue
      if (Math.abs(reb.group.position.x) < 25.5 && reb.group.position.z > -25.0 && reb.group.position.z < SOUTH_GATE_Z - 0.15) {
        return true
      }
    }
    return false
  }

  /** Applies the crisp two-handed horizontal forward-pointing spear phalanx pose (槍矛筆直指向前方). */
  private applyForwardSpearPhalanxPose(npc: Npc): void {
    const grip = -0.92
    const rearHandGrip = grip + 0.22
    npc.body.position.y = 0
    npc.body.rotation.set(0.04, 0, 0)
    // Left-side brace: left hand controls the rear and right hand leads the shaft forward.
    npc.arms[0].rotation.set(rearHandGrip, 0, 0.34)
    npc.arms[1].rotation.set(grip, 0, -0.66)
    for (const leg of npc.legs) leg.rotation.x *= 0.85
    if (npc.weapon) {
      npc.weapon.position.z = 0.22
      npc.weapon.rotation.set(Math.PI / 2 - grip, 0, 0)
      alignSpearToBodyForward(npc)
    }
  }

  /**
   * Spawns 20 elite Imperial Spearmen right in front of the Palace Main Entrance in a 2×10 frontal phalanx
   * (z = 5.6 & 4.15, x = -5.175..+5.175) facing due South with all 20 spears leveled horizontally forward!
   */
  private deployPalaceGateSpearmen(): void {
    const existing = this.npcs.filter(n => n.isPalacePhalanxGuard && !n.dead && n.dying === 0 && !n.gone)
    const needed = Math.max(0, PALACE_GATE_PHALANX_COUNT - existing.length)
    // This routine is intentionally idempotent: closed-gate defense runs every frame, so a dead,
    // cleaned-up, or externally removed phalanx member is replaced instead of leaving fewer than
    // the promised 20 guards behind the gate.
    const firstDeployment = !this.southGate.palaceSpearDeployed
    this.southGate.palaceSpearDeployed = true
    if (needed === 0) return
    const cols = 10
    for (let i = 0; i < needed; i += 1) {
      const slotIndex = existing.length + i
      const row = Math.floor(slotIndex / cols)
      const col = slotIndex % cols
      const sx = (col - (cols - 1) / 2) * 1.15
      const sz = 5.6 - row * 1.45
      const guard = this.build('guard', this.nextGuardIndex++, 'spearman')
      guard.isPalacePhalanxGuard = true
      guard.palacePhalanxSlot = { x: sx, z: sz }
      guard.group.position.set(sx, 0, sz)
      guard.target.set(sx, 0, sz)
      guard.lastPos.set(sx, 0, sz)
      guard.group.rotation.y = 0 // Facing straight South toward the South Gate!
      guard.wait = 0
      guard.mind.goal.label = '皇宮門口正面列陣，長矛向前戒備'
      guard.mind.goal.reason = '皇宮大門緊閉，奉令於宮門前列隊護駕'
      this.applyForwardSpearPhalanxPose(guard)
      this.npcs.push(guard)
      if (slotIndex === 4) {
        guard.closedGateThinkAt = this.clock
        this.showThought(guard, '皇宮大門緊閉！二十名御林槍兵宮門正面列陣，長矛向前護駕！', 4.6, 'thought', false)
        recordMemory(guard.mind, '皇宮大門緊閉，於皇宮門口正面列隊舉矛護駕')
      }
    }
    if (firstDeployment) {
      this.announce?.('皇宮大門緊閉！皇宮門口緊急集結 20 名槍兵，正面列隊舉矛戒備！', 'good')
    }
  }

  /** Cleanly withdraws temporary Palace Entrance phalanx spearmen once the gate is open and peace is restored. */
  private standDownPalaceGateSpearmen(): void {
    if (!this.southGate.palaceSpearDeployed) return
    this.southGate.palaceSpearDeployed = false
    const keep: Npc[] = []
    for (const npc of this.npcs) {
      if (npc.isPalacePhalanxGuard && !npc.talking && npc.commandMode === 'none') {
        this.group.remove(npc.group)
        if (!npc.visualActive) {
          this.disposeObject(npc.body)
          this.disposeObject(npc.hpBar)
        }
        this.disposeObject(npc.group, npc.bubbleTex)
        continue
      }
      keep.push(npc)
    }
    this.npcs = keep
  }

  /** Resets South Gate wall-garrison assignments once the gate reopens in peacetime. */
  private clearClosedGateWallAssignments(): void {
    for (const npc of this.npcs) {
      if (npc.kind !== 'guard') continue
      npc.wallDefenseAssigned = false
      npc.wallDefenseSlotX = null
      npc.wallDefenseStandDownEpoch = 0
    }
  }

  /** Once the temporary closed-gate threat is gone, return wall ranged guards to the city floor. */
  private prepareWallRangedStandDown(epoch: number): void {
    if (this.raiding || this.hasHostileInsideImperialCity()) return
    for (const npc of this.npcs) {
      if (
        npc.kind !== 'guard' ||
        (npc.guardClass !== 'archer' && npc.guardClass !== 'crossbow') ||
        npc.dead ||
        npc.dying > 0 ||
        npc.gone ||
        npc.talking ||
        npc.commandMode !== 'none'
      ) continue
      const wasOnWall = npc.group.position.y > 0.5 || npc.wallDefenseAssigned || npc.wallRoute.length > 0
      if (!wasOnWall || npc.wallDefenseStandDownEpoch === epoch) continue
      npc.wallDefenseStandDownEpoch = epoch
      npc.wallDefenseAssigned = false
      npc.wallDefenseSlotX = null
      // Always replace any remaining battlement patrol route. Keeping the old route here can
      // send a descending archer back behind the inner parapet and wedge them against the wall.
      if (npc.group.position.y > 0.5) {
        const stair = nearestWallStair(npc.group.position.x, npc.group.position.z, false)
        npc.wallRoute = planStairDescent(stair)
      }
      const first = npc.wallRoute.shift()
      if (first) npc.target.set(first.x, first.y, first.z)
      npc.wait = 0
      npc.mind.goal.label = '敵軍已退，返回城內恢復正常巡邏'
      npc.mind.nextThinkAt = this.clock + 2.5
    }
  }

  /** Assigns a stable, unoccupied firing embrasure X slot right above the South Gate & flanking south battlements. */
  private assignSouthGateRampartSlot(npc: Npc): number {
    if (npc.wallDefenseSlotX !== null) return npc.wallDefenseSlotX
    const used = new Set<number>()
    for (const other of this.npcs) {
      if (other === npc || other.kind !== 'guard' || other.dead || other.dying > 0 || other.gone) continue
      if (other.wallDefenseSlotX !== null) used.add(other.wallDefenseSlotX)
    }
    const groups = [
      Array.from(SOUTH_GATE_RAMPART_LEFT_SLOTS),
      Array.from(SOUTH_GATE_RAMPART_RIGHT_SLOTS),
      Array.from(SOUTH_GATE_RAMPART_CENTER_SLOTS),
    ]
    // 先補目前人數最少的區域；同數量時依士兵所在側略微偏向同側，
    // 讓門頂中央、左側城牆、右側城牆都能形成可用的交叉射界。
    const preferredSide = npc.group.position.x < -3 ? 0 : npc.group.position.x > 3 ? 1 : -1
    groups.sort((a, b) => {
      const usedA = a.filter(slot => used.has(slot)).length
      const usedB = b.filter(slot => used.has(slot)).length
      if (usedA !== usedB) return usedA - usedB
      if (preferredSide >= 0) {
        const aPreferred = groups.indexOf(a) === preferredSide
        const bPreferred = groups.indexOf(b) === preferredSide
        if (aPreferred !== bPreferred) return aPreferred ? -1 : 1
      }
      return 0
    })
    for (const group of groups) {
      const slotX = group.find(slot => !used.has(slot))
      if (slotX !== undefined) {
        npc.wallDefenseSlotX = slotX
        return slotX
      }
    }
    for (const slotX of SOUTH_GATE_RAMPART_SLOTS) {
      if (!used.has(slotX)) {
        npc.wallDefenseSlotX = slotX
        return slotX
      }
    }
    const fallbackIdx = Math.max(0, this.npcs.indexOf(npc)) % SOUTH_GATE_RAMPART_SLOTS.length
    const fallbackX = SOUTH_GATE_RAMPART_SLOTS[fallbackIdx] ?? 0
    npc.wallDefenseSlotX = fallbackX
    return fallbackX
  }

  /** Returns the nearest outer battlement firing edge on the four-sided city wall. */
  private nearestBattlementPoint(pos: THREE.Vector3): THREE.Vector3 {
    const onOuterWall = Math.max(Math.abs(pos.x), Math.abs(pos.z)) > 80
    const edge = onOuterWall ? OUTER_WALL_DECK_INNER + 0.9 : 27.65
    const span = onOuterWall ? 20.9 : 19.4
    const deckY = onOuterWall ? OUTER_WALL_DECK_Y : WALL_DECK_Y
    const candidates = [
      new THREE.Vector3(THREE.MathUtils.clamp(pos.x, -span, span), deckY, edge),
      new THREE.Vector3(THREE.MathUtils.clamp(pos.x, -span, span), deckY, -edge),
      new THREE.Vector3(-edge, deckY, THREE.MathUtils.clamp(pos.z, -span, span)),
      new THREE.Vector3(edge, deckY, THREE.MathUtils.clamp(pos.z, -span, span)),
    ]
    let best = candidates[0]!
    let bestDist = Math.hypot(best.x - pos.x, best.z - pos.z)
    for (let i = 1; i < candidates.length; i += 1) {
      const candidate = candidates[i]!
      const dist = Math.hypot(candidate.x - pos.x, candidate.z - pos.z)
      if (dist < bestDist) {
        best = candidate
        bestDist = dist
      }
    }
    return best
  }

  /** Makes an elevated ranged guard patrol the wall perimeter instead of standing permanently at one embrasure. */
  private stepWallRangedBattlement(npc: Npc, dt: number): boolean {
    const lo = npc.loadout ?? pickGuardLoadout(0)
    if (npc.kind !== 'guard' || !lo.ranged || !lo.projectileKind || npc.group.position.y < WALL_RANGED_ELEVATION_Y) return false
    // 「待命警戒」不是永久站樁：只要守軍真正看見敵人，就立即交回
    // fightStep，讓弓弩兵依距離射擊，敵人靠近時則拔出副手近戰武器搏鬥。
    const visibleThreat = this.findDetectedThreatForGuard(npc, false)
    if (visibleThreat) {
      npc.alertedThreat = visibleThreat
      npc.alertTimer = Math.max(npc.alertTimer, 18)
      npc.mind.goal.label = '城牆待命發現敵人，立即迎擊'
      npc.mind.goal.reason = '城牆警戒時以視線發現敵人，解除待命並主動戰鬥'
      npc.mind.nextThinkAt = this.clock + 4
      npc.wait = 0
      return false
    }
    // A stand-down route is now driven by the ordinary waypoint mover. Do not let the
    // wall patrol loop select another battlement point while this guard is descending.
    if (npc.wallDefenseStandDownEpoch === this.southGate.closureEpoch && !this.isSouthGateClosedOrClosing()) return false
    const pos = npc.group.position
    const onOuterWall = Math.max(Math.abs(pos.x), Math.abs(pos.z)) > 80
    const patrolSource = onOuterWall ? OUTER_WALL_FORMATION_ROUTE : WALL_PATROL_ROUTE
    const patrolPoints = patrolSource.filter(point =>
      onOuterWall
        ? point.y >= OUTER_WALL_DECK_Y - 0.1 && Math.max(Math.abs(point.x), Math.abs(point.z)) >= OUTER_WALL_DECK_INNER - 0.5
        : point.y >= WALL_DECK_Y - 0.1 && Math.max(Math.abs(point.x), Math.abs(point.z)) >= 25.5,
    )
    if (npc.wallRoute.length === 0 && patrolPoints.length > 0) {
      // Pick the next point in a persistent loop. Each guard starts at a different point,
      // so several archers do not stack together or all stop at the South Gate embrasure.
      const start = npc.wallPatrolIndex % patrolPoints.length
      let chosen = start
      for (let i = 0; i < patrolPoints.length; i += 1) {
        const candidate = patrolPoints[(start + i) % patrolPoints.length]!
        if (Math.hypot(candidate.x - pos.x, candidate.z - pos.z) > 1.2) {
          chosen = (start + i) % patrolPoints.length
          break
        }
      }
      const target = patrolPoints[chosen]!
      npc.wallPatrolIndex = (chosen + 1) % patrolPoints.length
      npc.wallRoute = planWallPerimeterRoute(pos.x, pos.z, target.x, target.z)
    }

    const waypoint = npc.wallRoute[0]
    const dWaypoint = waypoint ? Math.hypot(waypoint.x - pos.x, waypoint.z - pos.z) : 0
    if (waypoint && dWaypoint > 0.78) {
      const mv = this.stepToward(pos, new THREE.Vector3(waypoint.x, waypoint.y, waypoint.z), 1.35 * lo.moveScale * dt)
      if (mv.moved) npc.group.rotation.y = Math.atan2(mv.dx, mv.dz)
      const netProgress = Math.hypot(pos.x - npc.lastPos.x, pos.z - npc.lastPos.z)
      if (netProgress >= 0.12) {
        npc.stuckT = 0
        npc.lastPos.copy(pos)
      } else {
        npc.stuckT += dt
        // Ranged patrols use a separate perimeter loop from ordinary guard
        // movement. If a corner/rail clearance makes one waypoint impossible,
        // do not keep pressing that same point forever: abandon it and replan
        // from the current safe deck position on the next frame.
        if (npc.stuckT >= 1.15) {
          npc.stuckT = 0
          npc.lastPos.copy(pos)
          npc.wallRoute.length = 0
          npc.wallPatrolIndex = (npc.wallPatrolIndex + 1) % Math.max(1, patrolPoints.length)
        }
      }
      npc.phase += dt * 4.5
      const swing = Math.sin(npc.phase) * 0.34
      npc.legs[0].rotation.x = -swing * 0.78
      npc.legs[1].rotation.x = swing * 0.78
      this.applyGuardIdlePose(npc, true, swing, dt, npc.guardClass !== 'crossbow' || npc.rangedNoFireT < 3)
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
    } else {
      if (waypoint) npc.wallRoute.shift()
      npc.body.position.y = 0
      this.applyGuardIdlePose(npc, false, 0, dt, true)
    }
    npc.mind.goal.type = 'patrol_gate'
    npc.mind.goal.label = onOuterWall ? '外圍城牆靠近垛口輪換警戒' : '城牆巡邏，沿垛口輪換警戒'
    npc.mind.goal.reason = '暫無敵情，主動巡視四面城牆'
    if (this.clock - npc.closedGateThinkAt > 12) {
      npc.closedGateThinkAt = this.clock
      this.showThought(npc, onOuterWall ? '目前沒有敵情，我靠近外圍城牆垛口逐段警戒。' : '目前沒有敵情，我沿城牆巡邏，逐段查看各處垛口。', 4.6, 'thought', false)
      recordMemory(npc.mind, onOuterWall ? '暫無敵情，靠近外圍城牆垛口輪換警戒' : '暫無敵情，沿四面城牆巡邏查看垛口')
    }
    return true
  }

  /** 皇宮南門緊閉時，城牆上與城內巡邏的遠程守軍一律前往南門上方城垛。 */
  private stepClosedPalaceRangedBattlement(npc: Npc, dt: number): boolean {
    if (!this.isSouthGateClosedOrClosing()) return false
    const isRanged = npc.guardClass === 'archer' || npc.guardClass === 'crossbow'
    if (
      npc.kind !== 'guard' || !isRanged || npc.dead || npc.dying > 0 || npc.gone || npc.hp <= 0 ||
      npc.talking || npc.inCombat || npc.isPalacePhalanxGuard || npc.gateRole !== 'none' ||
      npc.palaceGateSentryRole !== 'none' || npc.outerGateSentrySide !== null || npc.commandMode !== 'none'
    ) return false

    const pos = npc.group.position
    const onPalaceWall = Math.max(Math.abs(pos.x), Math.abs(pos.z)) < 34 && pos.y >= WALL_RANGED_ELEVATION_Y
    const insidePalace =
      pos.y < WALL_RANGED_ELEVATION_Y && Math.abs(pos.x) < 25.5 && pos.z > -25.0 && pos.z < SOUTH_GATE_Z - 0.15
    if (!onPalaceWall && !insidePalace) return false

    // 先做真正的視線偵測；沒有看到敵人時不設定目標、不射擊，只保持城垛警戒。
    const visibleThreat = this.findDetectedThreatForGuard(npc, true)
    if (visibleThreat) {
      npc.alertedThreat = visibleThreat
      npc.alertTimer = Math.max(npc.alertTimer, 18)
      npc.mind.goal.label = '皇宮城垛警戒發現敵人，立即射擊'
      npc.mind.goal.reason = '只有視線確認敵人後解除待命並交由遠程戰鬥'
      npc.mind.nextThinkAt = this.clock + 4
      npc.wait = 0
      return false
    }

    if (npc.wallDefenseStandDownEpoch === this.southGate.closureEpoch) return false
    if (this.southGate.closureEpoch === 0) this.southGate.closureEpoch = 1
    const lo = npc.loadout ?? pickGuardLoadout(0)
    const slotX = this.assignSouthGateRampartSlot(npc)
    npc.wallDefenseAssigned = true
    npc.wallDefenseEpoch = this.southGate.closureEpoch
    npc.wait = 0
    if (npc.working) this.stopProfessionWork(npc)

    if (!onPalaceWall) {
      this.stepAscendSouthGateWall(npc, dt, 3.85 * lo.moveScale)
      npc.mind.goal.label = '皇宮大門緊閉，弓弩手小跑步登上南門城垛'
      npc.mind.goal.reason = '奉令前往皇宮大門上方城垛，抵達後面向門外警戒'
      return true
    }

    const target = this.npcMoveTarget.set(slotX, WALL_DECK_Y, 27.65)
    const distance = Math.hypot(target.x - pos.x, target.z - pos.z)
    if (distance > 0.48 || Math.abs(target.y - pos.y) > 1.1) {
      const move = this.stepToward(pos, target, 3.85 * lo.moveScale * dt, `palace-ranged-rampart:${slotX}`)
      if (move.moved) npc.group.rotation.y = Math.atan2(move.dx, move.dz)
      npc.phase += dt * 7.2
      const swing = Math.sin(npc.phase) * 0.42
      npc.legs[0].rotation.x = -swing * 0.75
      npc.legs[1].rotation.x = swing * 0.75
      this.applyGuardIdlePose(npc, true, swing, dt, true, false)
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
    } else {
      const delta = Math.atan2(Math.sin(0 - npc.group.rotation.y), Math.cos(0 - npc.group.rotation.y))
      npc.group.rotation.y += delta * Math.min(1, dt * 10)
      npc.body.position.y = 0
      this.applyGuardIdlePose(npc, false, 0, dt, true, false)
    }
    npc.mind.goal.label = '皇宮大門緊閉，中央或左右城牆城垛警戒待命'
    npc.mind.goal.reason = '分散部署於門頂及兩側城垛，面向門外保持視線；未看見敵人前不得射擊'
    if (this.clock - npc.closedGateThinkAt > 12) {
      npc.closedGateThinkAt = this.clock
      this.showThought(npc, '皇宮大門緊閉！我趕到門頂或左右城牆城垛，看到敵人才放箭！', 4.6, 'thought', false)
      recordMemory(npc.mind, '皇宮大門緊閉，已到門頂或左右城牆城垛待命，視線發現敵人才射擊')
    }
    return true
  }

  /**
   * Smoothly guides an inside archer or crossbowman up the nearest South-West / South-East stone staircase
   * onto their dedicated South Gate rampart firing embrasure (z = 27.65) without mid-stair oscillation.
   */
  private stepAscendSouthGateWall(npc: Npc, dt: number, moveSpeed: number): void {
    const pos = npc.group.position
    const slotX = this.assignSouthGateRampartSlot(npc)
    const ramp = sampleStairRampY(pos.x, pos.z, 0.05)
    const landing = isOnStairLanding(pos.x, pos.z, 0.05)

    if (npc.wallRoute.length === 0) {
      if (landing) {
        npc.wallRoute = [
          { ...landing.wallPoint },
          { x: slotX, y: WALL_DECK_Y, z: 26.8 },
          { x: slotX, y: WALL_DECK_Y, z: 27.65 },
        ]
      } else if (ramp) {
        npc.wallRoute = [
          { ...ramp.stair.topPoint },
          { ...ramp.stair.wallPoint },
          { x: slotX, y: WALL_DECK_Y, z: 26.8 },
          { x: slotX, y: WALL_DECK_Y, z: 27.65 },
        ]
      } else {
        const preferWest = slotX < 0 ? true : slotX > 0 ? false : pos.x <= 0
        const stair = preferWest ? WALL_STAIRS[0]! : WALL_STAIRS[1]!
        const route: Point3[] = []
        if (pos.z < 20.6 && Math.abs(pos.x) > 5.0) {
          route.push({ x: Math.sign(stair.entryPoint.x) * 4.4, y: 0, z: 19.6 })
        }
        route.push(
          ...planStairAscent(stair),
          { x: slotX, y: WALL_DECK_Y, z: 26.8 },
          { x: slotX, y: WALL_DECK_Y, z: 27.65 },
        )
        npc.wallRoute = route
      }
    }

    // Skip any route waypoints already behind the guard's current vertical climb progress.
    while (npc.wallRoute.length > 1 && pos.y > npc.wallRoute[0]!.y + 0.9) {
      npc.wallRoute.shift()
    }

    const wp = npc.wallRoute[0]!
    const wGoal = new THREE.Vector3(wp.x, wp.y, wp.z)
    if (Math.hypot(wp.x - pos.x, wp.z - pos.z) < 0.78 && Math.abs(wp.y - pos.y) < 1.25) {
      npc.wallRoute.shift()
    } else {
      const mv = this.stepToward(pos, wGoal, moveSpeed * dt)
      const netProg = Math.hypot(pos.x - npc.lastPos.x, pos.z - npc.lastPos.z)
      if (netProg >= 0.32) {
        npc.stuckT = 0
        npc.lastPos.copy(pos)
      } else {
        npc.stuckT += dt
        if (npc.stuckT >= 2.2) {
          npc.stuckT = 0
          npc.wallRoute.length = 0
        }
      }
      if (mv.moved) {
        const yw = Math.atan2(mv.dx, mv.dz)
        const dY = Math.atan2(Math.sin(yw - npc.group.rotation.y), Math.cos(yw - npc.group.rotation.y))
        npc.group.rotation.y += dY * Math.min(1, dt * 9)
      }
      npc.phase += dt * 8.2
      const sw = Math.sin(npc.phase) * 0.54
      npc.legs[0].rotation.x = -sw * 0.78
      npc.legs[1].rotation.x = sw * 0.78
      this.applyGuardIdlePose(npc, true, sw, dt, false)
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
    }
  }

  /**
   * Whenever the Imperial South Gate is closing or closed, inside guards automatically form a disciplined
   * battle line facing the closed South Gate (and the 20 Palace Entrance Spearmen hold their 2×10 frontal
   * forward-spear phalanx right before the Palace doors!).
   */
  private stepClosedGateGarrisonFormation(npc: Npc, dt: number): boolean {
    if (!this.isSouthGateClosedOrClosing()) return false
    // Closing an outer gate is not, by itself, an order to abandon the outer
    // defence and form up at the Palace. Only reinforce the Palace entrance
    // after the Palace is actually under attack or an enemy has crossed into
    // the Imperial City courtyard.
    const palaceDefenseNeeded = this.palace.alertUntil > this.clock || this.hasHostileInsideImperialCity()
    if (!palaceDefenseNeeded) return false
    if (npc.kind !== 'guard' || npc.dead || npc.dying > 0 || npc.gone || npc.talking) return false
    if (npc.gateRole !== 'none') return false
    const pos = npc.group.position
    const onPalaceWall =
      pos.y >= WALL_RANGED_ELEVATION_Y && Math.max(Math.abs(pos.x), Math.abs(pos.z)) < 34
    // Include the ENTIRE staircase climb (0 <= y < 5.5) inside the city so ascending archers NEVER drop out mid-stairs!
    const insideOrStairs =
      pos.y < WALL_RANGED_ELEVATION_Y &&
      Math.abs(pos.x) < 25.5 &&
      pos.z > -25.0 &&
      pos.z < SOUTH_GATE_Z - 0.15
    // Outer-rampart guards are deliberately excluded: the South Gate alert is
    // an Imperial-City order and must never pull a soldier off the outer wall.
    if (!onPalaceWall && !insideOrStairs) return false
    if (this.southGate.closureEpoch === 0) this.southGate.closureEpoch = 1
    if (this.hasHostileInsideImperialCity()) return false

    if (npc.working) this.stopProfessionWork(npc)
    if (npc.chatPartner) this.clearPeerChat(npc)
    npc.wait = 0

    // 1) The 20 Palace Entrance Phalanx Spearmen hold their exact 2×10 frontal rank in front of the Palace,
    //    facing straight South with every spear leveled horizontally forward!
    if (npc.isPalacePhalanxGuard && npc.palacePhalanxSlot) {
      const slot = new THREE.Vector3(npc.palacePhalanxSlot.x, 0, npc.palacePhalanxSlot.z)
      const dSlot = Math.hypot(slot.x - pos.x, slot.z - pos.z)
      if (dSlot > 0.18) {
        const mv = this.stepToward(pos, slot, 3.2 * dt)
        // Keep frontal discipline facing South (yaw -> 0) whenever within 2.5m of formation slot!
        const targetYaw = dSlot <= 2.5 ? 0 : mv.moved ? Math.atan2(mv.dx, mv.dz) : 0
        const dY = Math.atan2(Math.sin(targetYaw - npc.group.rotation.y), Math.cos(targetYaw - npc.group.rotation.y))
        npc.group.rotation.y += dY * Math.min(1, dt * 10)
        npc.phase += dt * 7.8
        const sw = Math.sin(npc.phase) * 0.5
        npc.legs[0].rotation.x = -sw * 0.75
        npc.legs[1].rotation.x = sw * 0.75
        if (dSlot <= 2.5) this.applyForwardSpearPhalanxPose(npc)
        else this.applyGuardIdlePose(npc, true, sw, dt, true, npc.guardClass === 'spearman')
        npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
      } else {
        const dY = Math.atan2(Math.sin(0 - npc.group.rotation.y), Math.cos(0 - npc.group.rotation.y))
        npc.group.rotation.y += dY * Math.min(1, dt * 10)
        this.applyForwardSpearPhalanxPose(npc)
      }
      npc.mind.goal.label = '皇宮門口正面列陣，長矛向前戒備'
      return true
    }

    const cls = npc.guardClass ?? 'sword_shield'
    const isRanged = cls === 'archer' || cls === 'crossbow'
    // Elevated ranged guards are controlled by stepWallRangedBattlement below,
    // which gives them a real perimeter patrol route instead of a fixed slot.
    if (onPalaceWall && isRanged) return false
    if (isRanged && npc.wallDefenseStandDownEpoch === this.southGate.closureEpoch) return false

    // 2) Wall-top guards line up right above the South Gate & flanking battlements (ranged at front z = 27.65)!
    if (onPalaceWall) {
      const wallPeers = this.npcs.filter(
        g =>
          g.kind === 'guard' &&
          !g.isPalacePhalanxGuard &&
          !g.dead &&
          g.dying === 0 &&
          !g.gone &&
          g.gateRole === 'none' &&
          g.group.position.y >= WALL_RANGED_ELEVATION_Y,
      )
      const idx = Math.max(0, wallPeers.indexOf(npc))
      let slotX: number
      let slotZ: number
      if (isRanged) {
        slotX = this.assignSouthGateRampartSlot(npc)
        slotZ = 27.65
      } else {
        const meleeWallPeers = wallPeers.filter(g => g.guardClass !== 'archer' && g.guardClass !== 'crossbow')
        const mIdx = Math.max(0, meleeWallPeers.indexOf(npc))
        const side = mIdx % 2 === 0 ? -1 : 1
        slotX = THREE.MathUtils.clamp(side * (9.2 + Math.floor(mIdx / 2) * 2.1), -17.5, 17.5)
        slotZ = 26.55
      }
      npc.wallRoute.length = 0
      const slot = new THREE.Vector3(slotX, WALL_DECK_Y, slotZ)
      const dSlot = Math.hypot(slot.x - pos.x, slot.z - pos.z)
      if (dSlot > 0.48) {
        const lo = npc.loadout ?? pickGuardLoadout(0)
        const mv = this.stepToward(pos, slot, 3.25 * lo.moveScale * dt)
        if (mv.moved) {
          const yw = Math.atan2(mv.dx, mv.dz)
          const dY = Math.atan2(Math.sin(yw - npc.group.rotation.y), Math.cos(yw - npc.group.rotation.y))
          npc.group.rotation.y += dY * Math.min(1, dt * 8)
        }
        npc.phase += dt * 7.5
        const sw = Math.sin(npc.phase) * 0.5
        npc.legs[0].rotation.x = -sw * 0.75
        npc.legs[1].rotation.x = sw * 0.75
        this.applyGuardIdlePose(npc, true, sw, dt, isRanged, npc.guardClass === 'spearman')
        npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
      } else {
        // Ranged troops on the South Gate wall keep bows/crossbows drawn and sweep the outer horizon!
        const scanYaw = isRanged ? Math.sin(this.clock * 0.42 + idx * 1.15) * 0.34 : 0
        const dY = Math.atan2(Math.sin(scanYaw - npc.group.rotation.y), Math.cos(scanYaw - npc.group.rotation.y))
        npc.group.rotation.y += dY * Math.min(1, dt * 8)
        for (const leg of npc.legs) leg.rotation.x *= 0.85
        npc.body.position.y = 0
        npc.shieldBlock = cls === 'sword_shield'
        this.applyGuardIdlePose(npc, false, 0, dt, true, npc.guardClass === 'spearman')
      }
      npc.mind.goal.label = isRanged ? '登上皇宮大門城牆居高待命，遠望警戒射敵' : '皇宮大門緊閉，於城牆列陣戒備'
      if (this.clock - npc.closedGateThinkAt > 12) {
        npc.closedGateThinkAt = this.clock
        this.showThought(
          npc,
          isRanged ? '已登皇宮大門城牆居高待命！視野大開，凡見敵蹤立刻放箭！' : '皇宮大門緊閉，城牆列陣警戒，嚴盯門外動靜！',
          4.6,
          'thought',
          false,
        )
        recordMemory(npc.mind, isRanged ? '皇宮大門緊閉，登上皇宮大門城牆居高待命警戒' : '皇宮大門緊閉，於城牆南段列隊警戒')
      }
      return true
    }

    // 3) Whenever the South Gate closes, each inside archer/crossbowman rolls probabilistically
    //    (CLOSED_GATE_WALL_RANGED_CHANCE) to sprint up the stairs onto the South Gate wall to stand ready to fire!
    if (isRanged) {
      const epoch = this.southGate.closureEpoch
      if (npc.wallDefenseStandDownEpoch === epoch) return false
      if (npc.wallDefenseEpoch !== epoch) {
        npc.wallDefenseEpoch = epoch
        const insideRangedPeers = this.npcs.filter(
          g =>
            g.kind === 'guard' &&
            !g.isPalacePhalanxGuard &&
            !g.dead &&
            g.dying === 0 &&
            !g.gone &&
            g.gateRole === 'none' &&
            (g.guardClass === 'archer' || g.guardClass === 'crossbow') &&
            g.group.position.y < WALL_RANGED_ELEVATION_Y &&
            Math.abs(g.group.position.x) < 25.5 &&
            g.group.position.z > -25.0 &&
            g.group.position.z < SOUTH_GATE_Z - 0.15,
        )
        const alreadyAssigned = insideRangedPeers.filter(
          g => g !== npc && g.wallDefenseEpoch === epoch && g.wallDefenseAssigned,
        ).length
        const maxWallAssign = insideRangedPeers.length >= 2 ? insideRangedPeers.length - 1 : 1
        const rolled = alreadyAssigned < maxWallAssign && rollClosedGateWallGarrison()
        npc.wallDefenseAssigned = rolled
        npc.wallDefenseSlotX = null
        npc.wallRoute.length = 0
        if (rolled) this.assignSouthGateRampartSlot(npc)
      }

      if (npc.wallDefenseAssigned || pos.y > 0.5) {
        const lo = npc.loadout ?? pickGuardLoadout(0)
        this.stepAscendSouthGateWall(npc, dt, 3.55 * lo.moveScale)
        npc.mind.goal.label = '皇宮大門緊閉，疾登城門城牆待命攻擊'
        if (this.clock - npc.closedGateThinkAt > 12) {
          npc.closedGateThinkAt = this.clock
          this.showThought(npc, '皇宮大門已緊閉！快上皇宮大門城牆居高待命，準備射擊來敵！', 4.6, 'thought', false)
          recordMemory(npc.mind, '皇宮大門緊閉，依軍情疾登皇宮大門城牆待命攻擊')
        }
        return true
      }
    }

    // 4) Ground 3-rank garrison alert line behind the closed South Gate:
    //    Rank 1 (z = 21.8): sword_shield | Rank 2 (z = 20.1): spearman (forward spears!) | Rank 3 (z = 18.2): archer/crossbow
    const groundPeers = this.npcs.filter(g => {
      if (g.kind !== 'guard' || g.isPalacePhalanxGuard || g.dead || g.dying > 0 || g.gone || g.gateRole !== 'none') return false
      if (g.group.position.y >= 1.2 || g.group.position.z >= SOUTH_GATE_Z - 0.15 || Math.abs(g.group.position.x) >= 25.5) {
        return false
      }
      const gCls = g.guardClass ?? 'sword_shield'
      if (isRanged) return (gCls === 'archer' || gCls === 'crossbow') && !g.wallDefenseAssigned
      return gCls === cls
    })
    const lineIdx = Math.max(0, groundPeers.indexOf(npc))
    const lineTotal = Math.max(1, groundPeers.length)
    const maxPerRow = 7
    const row = Math.floor(lineIdx / maxPerRow)
    const col = lineIdx % maxPerRow
    const colsInRow = Math.min(maxPerRow, lineTotal - row * maxPerRow)
    const spacingX = isRanged ? 1.3 : 1.18
    const baseZ = cls === 'sword_shield' ? 21.8 : cls === 'spearman' ? 20.1 : 18.2
    const slotX = THREE.MathUtils.clamp((col - (colsInRow - 1) / 2) * spacingX, -7.8, 7.8)
    const slotZ = baseZ - row * 1.25
    const slot = new THREE.Vector3(slotX, 0, slotZ)
    const dSlot = Math.hypot(slot.x - pos.x, slot.z - pos.z)

    if (dSlot > 0.55) {
      const lo = npc.loadout ?? pickGuardLoadout(0)
      const mv = this.stepToward(pos, slot, 3.25 * lo.moveScale * dt)
      if (mv.moved) {
        const yw = Math.atan2(mv.dx, mv.dz)
        const dY = Math.atan2(Math.sin(yw - npc.group.rotation.y), Math.cos(yw - npc.group.rotation.y))
        npc.group.rotation.y += dY * Math.min(1, dt * 9)
      }
      npc.phase += dt * 7.8
      const sw = Math.sin(npc.phase) * 0.52
      npc.legs[0].rotation.x = -sw * 0.78
      npc.legs[1].rotation.x = sw * 0.78
      this.applyGuardIdlePose(npc, true, sw, dt, true, npc.guardClass === 'spearman')
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
    } else {
      const dY = Math.atan2(Math.sin(0 - npc.group.rotation.y), Math.cos(0 - npc.group.rotation.y))
      npc.group.rotation.y += dY * Math.min(1, dt * 10)
      npc.shieldBlock = cls === 'sword_shield'
      if (cls === 'sword_shield') {
        for (const leg of npc.legs) leg.rotation.x *= 0.85
        npc.body.position.y = 0
        npc.body.rotation.set(0.06, 0, 0)
        npc.arms[0].rotation.set(-1.08, 0, 0.28)
        npc.arms[1].rotation.set(-0.62, 0, -0.14)
        if (npc.weapon) {
          npc.weapon.position.z = 0.04
          npc.weapon.rotation.set(1.12, 0, 0)
        }
      } else if (cls === 'spearman') {
        this.applyForwardSpearPhalanxPose(npc)
      } else {
        for (const leg of npc.legs) leg.rotation.x *= 0.85
        npc.body.position.y = 0
        this.applyGuardIdlePose(npc, false, 0, dt, true)
      }
    }

    npc.mind.goal.label =
      cls === 'sword_shield'
        ? '皇宮大門緊閉，盾陣前列警戒'
        : cls === 'spearman'
          ? '皇宮大門緊閉，槍陣二列警戒'
          : '皇宮大門緊閉，弓弩後排戒備'
    if (this.clock - npc.closedGateThinkAt > 12) {
      npc.closedGateThinkAt = this.clock
      const callout =
        cls === 'sword_shield'
          ? '皇宮大門緊閉！盾兵前排列隊舉盾，死守門內！'
          : cls === 'spearman'
            ? '城門已閉！長槍兵二列列隊舉矛警戒，待敵破門立斬！'
            : '城門緊閉！弓弩手後排列陣張弦，鎖定門口戒備！'
      this.showThought(npc, callout, 4.6, 'thought', false)
      recordMemory(npc.mind, '見皇宮大門緊閉，依軍紀於門內列隊警戒')
    }
    return true
  }

  /**
   * When a citizen, official, or non-gate-operator guard intends to cross a closed South Gate,
   * they NEVER charge blindly into the shut door: they stop, reflect on what to do next (surfaced in
   * their overhead speech bubble & memory), and replan a sensible route on their own side of the gate!
   */
  private handleClosedSouthGateDetour(npc: Npc, targetOverride?: THREE.Vector3): boolean {
    if (!this.isSouthGateClosedOrClosing()) return false
    if (npc.gateRole !== 'none' || npc.isRebel || npc.dead || npc.dying > 0) return false
    const pos = npc.group.position
    if (pos.y > 2.2 || npc.wallRoute.length > 0) return false
    const isInside = pos.z < SOUTH_GATE_Z - 0.15
    const isOutside = pos.z > SOUTH_GATE_Z + 0.15
    const intendedTarget = targetOverride ?? npc.target
    const wantsOutside = intendedTarget.z > SOUTH_GATE_Z + 0.15
    const wantsInside = intendedTarget.z < SOUTH_GATE_Z - 0.15
    if (!((isInside && wantsOutside) || (isOutside && wantsInside))) return false

    const isRangedGuard = npc.kind === 'guard' && (npc.guardClass === 'archer' || npc.guardClass === 'crossbow')
    const plan = craftClosedGateThought(npc.kind, npc.persona, isInside, this.raiding, isRangedGuard)

    // Stop cleanly, face the closed gate while thinking, and never grind against the door.
    npc.group.rotation.y = Math.atan2(0 - pos.x, SOUTH_GATE_Z - pos.z)
    npc.wait = Math.max(npc.wait, 1.5)
    npc.stuckT = 0
    npc.activeBuildingId = null
    npc.wantSleep = false
    npc.buildingErrandLeft = 0
    if (npc.commandMode === 'task') {
      npc.commandMode = 'none'
      npc.commandUntil = 0
    }
    if (this.clock - npc.closedGateThinkAt > 7.5) {
      npc.closedGateThinkAt = this.clock
      this.showThought(npc, plan.thought, 4.6, 'thought', false)
      recordMemory(npc.mind, plan.memory)
    }
    npc.mind.goal.label = plan.goalLabel
    npc.mind.goal.reason = '皇宮大門緊閉，思量後改採替代去向'
    npc.mind.nextThinkAt = this.clock + 8

    // Replan a concrete, safe destination strictly on the NPC's OWN side of the closed gate!
    if (isInside) {
      if (npc.kind === 'guard' && this.raiding && isRangedGuard) {
        const swStair = WALL_STAIRS[0]!
        npc.wallRoute = [
          ...planStairAscent(swStair),
          { x: -3.2, y: WALL_DECK_Y, z: 26.8 },
        ]
        const first = npc.wallRoute.shift()
        if (first) npc.target.set(first.x, first.y, first.z)
        npc.wait = 0.6
      } else {
        const safeLandmarks: LandmarkId[] =
          npc.kind === 'guard'
            ? ['barracks', 'westWall', 'eastWall']
            : npc.kind === 'official'
              ? ['court', 'academy', 'market']
              : this.raiding
                ? ['homes', 'academy', 'court']
                : ['market', 'homes', 'academy']
        const pick = safeLandmarks[Math.floor(Math.random() * safeLandmarks.length)]!
        const lm = LANDMARKS[pick]
        npc.target.set(lm.x + (Math.random() - 0.5) * 3.5, 0, Math.min(20.2, lm.z + (Math.random() - 0.5) * 3.5))
      }
    } else {
      if (npc.kind === 'commoner') {
        const shelter =
          OUTER_BUILDING_MAP[npc.homeHouseId] ??
          OUTER_BUILDING_MAP[this.raiding ? OUTER_HOUSE_IDS[0]! : 'teahouse']
        if (shelter) {
          this.assignBuildingVisit(npc, shelter, false, false)
          npc.mind.goal.label = plan.goalLabel
          npc.wait = 1.4
          return true
        }
      }
      const sp = randomOuterStreetPoint()
      npc.target.set(sp.x, 0, Math.max(SOUTH_GATE_Z + 9.5, sp.z))
    }
    return true
  }

  /**
   * 外圍四門的共用阻擋反應：NPC 目標若位於已關閉城門另一側，
   * 不再持續把身體推向門扇，而是在自己這一側重新思考巡邏、工作或避難去向。
   * 敵對 rebel／raid 由各自的攻門與戰鬥 AI 處理，不在此處被改成平民行為。
   */
  private handleBlockedOuterGateDetour(npc: Npc, targetOverride?: THREE.Vector3): boolean {
    if (npc.isRebel || npc.gateRole !== 'none' || npc.dead || npc.dying > 0 || npc.gone) return false
    const pos = npc.group.position
    const target = targetOverride ?? npc.target
    if (pos.y > 2.2 || target.y > 2.2) return false
    const posRadius = Math.max(Math.abs(pos.x), Math.abs(pos.z))
    const targetRadius = Math.max(Math.abs(target.x), Math.abs(target.z))
    const posOutside = posRadius > OUTER_WALL_DECK_INNER - 1.0
    const targetOutside = targetRadius > OUTER_WALL_DECK_OUTER + 1.0
    if (posOutside === targetOutside) return false

    const gates = [
      { side: 'north' as OuterGateSide, outerX: 0, outerZ: -126, innerX: 0, innerZ: -114 },
      { side: 'south' as OuterGateSide, outerX: 0, outerZ: 126, innerX: 0, innerZ: 114 },
      { side: 'west' as OuterGateSide, outerX: -126, outerZ: 0, innerX: -114, innerZ: 0 },
      { side: 'east' as OuterGateSide, outerX: 126, outerZ: 0, innerX: 114, innerZ: 0 },
    ]
    let best: (typeof gates)[number] | null = null
    let bestCost = Infinity
    for (const gate of gates) {
      if (!isOuterGateBlocking(gate.side)) continue
      const fromX = posOutside ? gate.outerX : gate.innerX
      const fromZ = posOutside ? gate.outerZ : gate.innerZ
      const toX = posOutside ? gate.innerX : gate.outerX
      const toZ = posOutside ? gate.innerZ : gate.outerZ
      const cost = Math.hypot(fromX - pos.x, fromZ - pos.z) + Math.hypot(toX - target.x, toZ - target.z)
      if (cost < bestCost) {
        best = gate
        bestCost = cost
      }
    }
    if (!best) return false

    const isGuard = npc.kind === 'guard'
    const isRangedGuard = isGuard && (npc.guardClass === 'archer' || npc.guardClass === 'crossbow')
    npc.wait = Math.max(npc.wait, 1.25)
    npc.stuckT = 0
    npc.activeBuildingId = null
    npc.wantSleep = false
    npc.buildingErrandLeft = 0
    npc.alertedThreat = null
    npc.selfDefenseThreat = null
    if (npc.commandMode === 'task') {
      npc.commandMode = 'none'
      npc.commandUntil = 0
    }

    if (posOutside) {
      if (isGuard) {
        const patrol = randomOuterStreetPoint()
        npc.target.set(patrol.x, 0, Math.max(OUTER_WALL_DECK_INNER + 8, patrol.z))
        npc.mind.goal.label = isRangedGuard ? '外圍城門受阻，改在城外高處警戒' : '外圍城門受阻，改巡查城外街道'
      } else {
        const street = randomOuterStreetPoint()
        npc.target.set(street.x, 0, Math.max(OUTER_WALL_DECK_INNER + 8, street.z))
        npc.mind.goal.label = '外圍城門緊閉，改在城外街道活動'
      }
    } else {
      const safeLandmarks: LandmarkId[] = isGuard
        ? ['barracks', 'westWall', 'eastWall']
        : npc.kind === 'official'
          ? ['court', 'academy', 'market']
          : ['market', 'homes', 'academy']
      const pick = safeLandmarks[Math.floor(Math.random() * safeLandmarks.length)]!
      const lm = LANDMARKS[pick]
      npc.target.set(lm.x + (Math.random() - 0.5) * 3.5, 0, THREE.MathUtils.clamp(lm.z + (Math.random() - 0.5) * 3.5, -20.0, 20.2))
      npc.mind.goal.label = isGuard ? '外圍城門受阻，改巡查城內防區' : '外圍城門受阻，改做同側日常事務'
    }
    npc.mind.goal.reason = `外圍${best.side}城門阻擋，改採同側替代路線`
    npc.mind.nextThinkAt = this.clock + 6.5 + Math.random() * 3.5
    if (this.clock - npc.closedGateThinkAt > 7.5) {
      npc.closedGateThinkAt = this.clock
      const sideName = best.side === 'north' ? '北' : best.side === 'south' ? '南' : best.side === 'east' ? '東' : '西'
      this.showThought(npc, `${sideName}側外圍城門受阻，先改做其他事情並等待時機！`, 4.2, 'thought', false)
      recordMemory(npc.mind, `${sideName}側外圍城門緊閉，重新規劃同側行動`)
    }
    return true
  }

  /**
   * 巡邏路點若正好把守門視為前方障礙，不能只依賴單步碰撞滑動；
   * 先建立一個越過門扇平面的側向路點，避免士兵在關門模組前原地踏步。
   * 到達側向路點後重新取得巡邏路點，仍保留城門實體碰撞。
   */
  private handlePatrolOuterGateDetour(npc: Npc): boolean {
    if (
      npc.kind !== 'guard' ||
      npc.mind.goal.type !== 'patrol_gate' ||
      npc.gateRole !== 'none' ||
      npc.outerGateSentrySide !== null ||
      npc.outerGateRepairSide !== null ||
      npc.group.position.y > 2.2 ||
      npc.target.y > 2.2
    ) return false

    const pos = npc.group.position
    const target = npc.target
    const active = npc.gateDetourGoal && this.clock < npc.gateDetourUntil ? npc.gateDetourGoal : null
    if (active) {
      if (Math.hypot(active.x - pos.x, active.z - pos.z) < 0.55) {
        npc.gateDetourGoal = null
        npc.gateDetourUntil = 0
        this.pickTarget(npc)
        return false
      }
      npc.target.copy(active)
      npc.wait = 0
      return true
    }
    if (npc.gateDetourGoal) npc.gateDetourGoal = null

    const gates = [
      { side: 'north' as OuterGateSide, axis: 'z' as const, plane: -118.1, tangent: pos.x, normal: pos.z, targetNormal: target.z },
      { side: 'south' as OuterGateSide, axis: 'z' as const, plane: 118.1, tangent: pos.x, normal: pos.z, targetNormal: target.z },
      { side: 'west' as OuterGateSide, axis: 'x' as const, plane: -118.1, tangent: pos.z, normal: pos.x, targetNormal: target.x },
      { side: 'east' as OuterGateSide, axis: 'x' as const, plane: 118.1, tangent: pos.z, normal: pos.x, targetNormal: target.x },
    ]
    const gate = gates.find(candidate => {
      if (!isOuterGateBlocking(candidate.side)) return false
      const crossing = (candidate.normal - candidate.plane) * (candidate.targetNormal - candidate.plane) <= 0
      const nearGate = Math.abs(candidate.normal - candidate.plane) < 3.2 || Math.abs(candidate.targetNormal - candidate.plane) < 3.2
      const inDoorSpan = Math.abs(candidate.tangent) < 3.4 || Math.abs(candidate.axis === 'z' ? target.x : target.z) < 3.4
      return (crossing || nearGate) && inDoorSpan
    })
    if (!gate) return false

    const direction = Math.sign(gate.targetNormal - gate.plane) || Math.sign(gate.normal - gate.plane) || 1
    const tangentSign = npc.gateDetourSign
    const tangent = 3.65 * tangentSign
    const beyond = gate.plane + direction * 2.25
    npc.gateDetourGoal = gate.axis === 'z'
      ? new THREE.Vector3(tangent, 0, beyond)
      : new THREE.Vector3(beyond, 0, tangent)
    npc.gateDetourUntil = this.clock + 4.5
    npc.gateDetourSign = tangentSign === 1 ? -1 : 1
    npc.mind.goal.label = `${gate.side === 'north' ? '北' : gate.side === 'south' ? '南' : gate.side === 'east' ? '東' : '西'}城門受阻，繞行後繼續巡邏`
    npc.wait = 0
    npc.target.copy(npc.gateDetourGoal)
    return true
  }

  /** Allows the Emperor (or tests) to order the South Gate closed or reopened. */
  setSouthGateOrder(action: 'close' | 'open'): void {
    if (action === 'close') {
      if (this.southGate.mode === 'breached' || this.southGate.hp <= 0) return
      this.southGate.orderOverride = 'close'
      if (this.southGate.mode === 'open' || this.southGate.mode === 'opening') {
        this.southGate.mode = 'closing'
        this.southGate.closureEpoch += 1
        this.southGate.hpBarT = Math.max(this.southGate.hpBarT, 6.0)
      }
      this.assignSouthGateOperators('奉旨即刻緊閉皇宮大門！')
    } else {
      this.southGate.orderOverride = 'open'
      if (this.southGate.mode === 'closed' || this.southGate.mode === 'closing') {
        this.southGate.mode = 'opening'
        this.southGate.hpBarT = Math.max(this.southGate.hpBarT, 5.0)
        this.assignSouthGateOperators('奉旨緩緩開啟皇宮大門！')
      } else if (this.southGate.mode === 'breached') {
        this.southGate.hp = this.southGate.maxHp
        this.southGate.closeProgress = 0
        this.southGate.mode = 'open'
        setSouthGateBlocking(false)
      }
    }
  }

  /** True when the Emperor is standing near a closed/closing South Gate and can press E to open it personally. */
  canEmperorOpenSouthGate(emperorPos: THREE.Vector3): boolean {
    const sg = this.southGate
    if (sg.mode !== 'closed' && sg.mode !== 'closing') return false
    if (emperorPos.y > 2.2) return false
    return Math.abs(emperorPos.x) <= 3.8 && Math.abs(emperorPos.z - SOUTH_GATE_Z) <= 4.6
  }

  /** Emperor presses E at the closed South Gate to unbar and swing it open directly. */
  emperorOpenSouthGate(emperorPos: THREE.Vector3): boolean {
    if (!this.canEmperorOpenSouthGate(emperorPos)) return false
    const sg = this.southGate
    sg.orderOverride = 'open'
    sg.emperorOpenedByKey = true
    sg.emperorOpenedSide = emperorPos.z >= SOUTH_GATE_Z ? 'outside' : 'inside'
    sg.emperorOpenElapsed = 0
    sg.mode = 'opening'
    sg.hpBarT = Math.max(sg.hpBarT, 6.0)
    if (sg.leftOperator) this.releaseGateOperator(sg.leftOperator)
    if (sg.rightOperator) this.releaseGateOperator(sg.rightOperator)
    this.emitWeaponHit('melee', new THREE.Vector3(0, 1.8, SOUTH_GATE_Z))
    this.announce?.('陛下親手拉開門閂，打開皇宮大門！', 'good')
    for (const npc of this.npcs) {
      if (npc.kind === 'guard' && !npc.dead && npc.dying === 0 && !npc.gone) {
        if (Math.hypot(npc.group.position.x, npc.group.position.z - SOUTH_GATE_Z) < 16) {
          this.showThought(npc, '陛下親自開啟皇宮大門了！諸將快列陣護駕！', 4.0, 'thought', false)
          recordMemory(npc.mind, '目睹陛下親手開啟皇宮大門')
        }
      }
    }
    return true
  }

  private releaseGateOperator(npc: Npc): void {
    if (this.southGate.leftOperator === npc) this.southGate.leftOperator = null
    if (this.southGate.rightOperator === npc) this.southGate.rightOperator = null
    npc.gateRole = 'none'
    npc.palaceGateSentryRole = 'none'
    npc.gateSide = null
    npc.gatePost = null
    if (
      npc.kind === 'guard' &&
      !npc.dead &&
      npc.dying === 0 &&
      !npc.gone &&
      !npc.inCombat &&
      !npc.talking &&
      !this.raiding
    ) {
      if (npc.commandMode === 'task' && npc.mind.goal.landmark === 'southGate') {
        npc.commandMode = 'none'
        npc.commandUntil = this.clock
      }
      npc.mind.goal = {
        type: 'patrol_gate',
        landmark: 'barracks',
        label: '城門勤務結束，返回正常巡邏',
        reason: '城門已完成操作，恢復皇城巡防',
        duration: 12,
        elapsed: 0,
      }
      npc.mind.nextThinkAt = this.clock + 0.6
      npc.target.copy(npc.group.position)
      npc.wait = 0
      this.pickTarget(npc)
    }
  }

  /** 關門完成後，保留原左右拉門兵在皇宮門內側擔任警戒，不返回一般巡邏。 */
  private convertGateOperatorToPalaceSentry(npc: Npc): void {
    if (npc === this.southGate.leftOperator) npc.palaceGateSentryRole = 'left'
    else if (npc === this.southGate.rightOperator) npc.palaceGateSentryRole = 'right'
    else return
    npc.gateRole = 'none'
    npc.gateSide = null
    npc.gatePost = null
    npc.gateDetourGoal = null
    npc.gateDetourUntil = 0
    npc.wait = 0
    npc.mind.goal.label = '皇宮大門已關閉，門前警戒待命'
    npc.mind.goal.reason = '親手關閉皇宮大門後留守門內側，發現敵人立即迎戰'
    npc.mind.nextThinkAt = this.clock + 1
  }

  private releasePalaceGateSentry(npc: Npc): void {
    if (this.southGate.leftOperator === npc) this.southGate.leftOperator = null
    if (this.southGate.rightOperator === npc) this.southGate.rightOperator = null
    npc.palaceGateSentryRole = 'none'
    if (!npc.dead && npc.dying === 0 && !npc.gone && !npc.inCombat && !npc.talking && !this.raiding) {
      npc.mind.goal.label = '皇宮門勤務結束，返回正常巡邏'
      npc.mind.nextThinkAt = this.clock + 0.6
      npc.target.copy(npc.group.position)
      npc.wait = 0
      this.pickTarget(npc)
    }
  }

  /** 皇宮門前警戒：無敵時持盾／舉矛待命，看見敵人則交回一般戰鬥 AI。 */
  private stepPalaceGateSentry(npc: Npc, dt: number): boolean {
    const sg = this.southGate
    if (sg.mode !== 'closed' || npc.palaceGateSentryRole === 'none' || npc.dead || npc.dying > 0 || npc.gone || npc.inCombat || npc.talking) {
      if (npc.palaceGateSentryRole !== 'none') this.releasePalaceGateSentry(npc)
      return false
    }
    const visibleThreat = this.findDetectedThreatForGuard(npc, true)
    if (visibleThreat) {
      this.releasePalaceGateSentry(npc)
      npc.alertedThreat = visibleThreat
      npc.alertTimer = Math.max(npc.alertTimer, 24)
      npc.mind.goal.label = '皇宮門前警戒發現敵人，立即迎擊'
      npc.mind.goal.reason = '看見敵人接近皇宮大門，解除待命並與敵人搏鬥'
      npc.mind.nextThinkAt = this.clock + 4
      npc.wait = 0
      return false
    }
    const roleSign = npc.palaceGateSentryRole === 'left' ? -1 : 1
    const watchX = roleSign * 1.22
    const watchZ = SOUTH_GATE_Z - 2.05
    const pos = npc.group.position
    const dist = Math.hypot(watchX - pos.x, watchZ - pos.z)
    if (dist > 0.72) {
      const mv = this.stepToward(pos, new THREE.Vector3(watchX, 0, watchZ), 3.65 * dt, `palace-gate-watch:${npc.palaceGateSentryRole}`)
      if (mv.moved) {
        const yaw = Math.atan2(mv.dx, mv.dz)
        const dYaw = Math.atan2(Math.sin(yaw - npc.group.rotation.y), Math.cos(yaw - npc.group.rotation.y))
        npc.group.rotation.y += dYaw * Math.min(1, dt * 10)
      }
      npc.phase += dt * 2.8
      this.applyGuardIdlePose(npc, true, Math.sin(npc.phase) * 0.16, dt, false)
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.025
      return true
    }
    pos.x += (watchX - pos.x) * Math.min(1, dt * 8)
    pos.z += (watchZ - pos.z) * Math.min(1, dt * 8)
    pos.y = 0
    const outwardDelta = Math.atan2(Math.sin(0 - npc.group.rotation.y), Math.cos(0 - npc.group.rotation.y))
    npc.group.rotation.y += outwardDelta * Math.min(1, dt * 12)
    npc.phase += dt * 2.2
    npc.shieldBlock = npc.guardClass === 'sword_shield'
    if (npc.guardClass === 'spearman') this.applyForwardSpearPhalanxPose(npc)
    else this.applyGuardIdlePose(npc, npc.guardClass === 'sword_shield', 0, dt, false)
    npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.018
    if (npc.slashArc) npc.slashArc.visible = false
    npc.mind.goal.label = '皇宮大門已關閉，門前警戒待命'
    return true
  }

  private isEligibleGateGuard(npc: Npc): boolean {
    if (npc.kind !== 'guard' || npc.dead || npc.dying > 0 || npc.gone || npc.hp <= 0) return false
    if (npc.talking) return false
    if (npc.group.position.y > 2.2) return false
    if (npc.group.position.z > SOUTH_GATE_Z - 0.15) return false
    const busyOrder =
      npc.commandMode === 'follow' ||
      npc.commandMode === 'hold' ||
      npc.commandMode === 'kneel' ||
      npc.commandMode === 'self_execute'
    if (busyOrder && this.clock < npc.commandUntil) return false
    return true
  }

  private assignSouthGateOperators(shout?: string): void {
    const keepValid = (op: Npc | null, role: 'left' | 'right'): Npc | null => {
      if (!op || !this.isEligibleGateGuard(op)) {
        if (op) op.gateRole = 'none'
        return null
      }
      op.gateRole = role
      return op
    }
    this.southGate.leftOperator = keepValid(this.southGate.leftOperator, 'left')
    this.southGate.rightOperator = keepValid(this.southGate.rightOperator, 'right')

    const candidates = this.npcs
      .filter(
        n =>
          n !== this.southGate.leftOperator &&
          n !== this.southGate.rightOperator &&
          n.gateRole === 'none' &&
          n.palaceGateSentryRole === 'none' &&
          n.gateSide === null &&
          this.isEligibleGateGuard(n),
      )
      .sort((a, b) => {
        const da = Math.hypot(a.group.position.x, a.group.position.z - 23.6)
        const db = Math.hypot(b.group.position.x, b.group.position.z - 23.6)
        return da - db
      })

    if (!this.southGate.leftOperator && candidates.length) {
      const g = candidates.shift()!
      g.gatePost = null
      g.gateRole = 'left'
      this.southGate.leftOperator = g
      this.stopProfessionWork(g)
      if (shout) {
        this.showThought(g, shout, 4.4, 'thought', false)
        recordMemory(g.mind, shout)
      }
    }
    if (!this.southGate.rightOperator && candidates.length) {
      const g = candidates.shift()!
      g.gatePost = null
      g.gateRole = 'right'
      this.southGate.rightOperator = g
      this.stopProfessionWork(g)
    }
  }

  /**
   * Autonomous Imperial Guard South Gate management:
   * Guards independently judge approaching outer raiders/rebels and rush to slowly heave the
   * heavy double doors shut; once threats clear, they reopen (and repair breached doors).
   */
  private updateSouthGate(dt: number): void {
    const sg = this.southGate
    if (sg.hpBarT > 0) sg.hpBarT = Math.max(0, sg.hpBarT - dt)
    if (sg.hitShake > 0) sg.hitShake = Math.max(0, sg.hitShake - dt)

    if (sg.leftOperator && sg.leftOperator.palaceGateSentryRole !== 'none' && (sg.leftOperator.dead || sg.leftOperator.dying > 0 || sg.leftOperator.gone)) {
      this.releasePalaceGateSentry(sg.leftOperator)
    }
    if (sg.rightOperator && sg.rightOperator.palaceGateSentryRole !== 'none' && (sg.rightOperator.dead || sg.rightOperator.dying > 0 || sg.rightOperator.gone)) {
      this.releasePalaceGateSentry(sg.rightOperator)
    }
    if (sg.leftOperator && sg.leftOperator.palaceGateSentryRole === 'none' && !this.isEligibleGateGuard(sg.leftOperator)) {
      sg.leftOperator.gateRole = 'none'
      sg.leftOperator = null
    }
    if (sg.rightOperator && sg.rightOperator.palaceGateSentryRole === 'none' && !this.isEligibleGateGuard(sg.rightOperator)) {
      sg.rightOperator.gateRole = 'none'
      sg.rightOperator = null
    }

    // After the Emperor personally opens the South Gate (E), allow safe passage through the doorway,
    // then automatically hand control back to the guards once the Emperor has entered/cleared the gate
    // so soldiers resume judging enemy danger and re-closing the South Gate when needed!
    if (sg.emperorOpenedByKey) {
      sg.emperorOpenElapsed += dt
      if (sg.mode === 'open') {
        const emp = this.emperorPos
        const inDoorway =
          !!emp && Math.abs(emp.x) < 2.8 && Math.abs(emp.z - SOUTH_GATE_Z) < 2.4 && emp.y < 3.0
        const crossedInside =
          !!emp && sg.emperorOpenedSide === 'outside' && emp.z < SOUTH_GATE_Z - 2.6
        const crossedOutside =
          !!emp && sg.emperorOpenedSide === 'inside' && emp.z > SOUTH_GATE_Z + 3.2
        const walkedAway =
          !!emp && Math.hypot(emp.x, emp.z - SOUTH_GATE_Z) > 7.0
        const graceDone = sg.emperorOpenElapsed >= 6.5 && !inDoorway
        if (crossedInside || crossedOutside || walkedAway || graceDone) {
          sg.orderOverride = null
          sg.emperorOpenedByKey = false
          sg.emperorOpenElapsed = 0
          sg.alertedClose = false
        }
      }
    }

    let outerThreatsNearGate = 0
    for (const r of this.raiders) {
      if (r.gone || r.dying > 0 || r.hp <= 0 || r.fleeing) continue
      if (r.group.position.z >= SOUTH_GATE_Z - 0.5) {
        const dGate = Math.hypot(r.group.position.x, r.group.position.z - SOUTH_GATE_Z)
        if (dGate <= 78) outerThreatsNearGate += 1
      }
    }
    for (const reb of this.rebelNpcs) {
      if (reb.dead || reb.dying > 0 || reb.gone || reb.hp <= 0 || !reb.isRebel) continue
      if (reb.group.position.z >= SOUTH_GATE_Z - 0.5) {
        const dGate = Math.hypot(reb.group.position.x, reb.group.position.z - SOUTH_GATE_Z)
        if (dGate <= 68) outerThreatsNearGate += 1
      }
    }

    if (outerThreatsNearGate > 0 && sg.hp > 0 && sg.mode !== 'breached' && sg.orderOverride !== 'open') {
      sg.calmTimer = 0
      if (sg.mode === 'open' || sg.mode === 'opening') {
        const hasCourtyardGuard = this.npcs.some(n => this.isEligibleGateGuard(n))
        if (hasCourtyardGuard) {
          sg.mode = 'closing'
          sg.closureEpoch += 1
          sg.hpBarT = Math.max(sg.hpBarT, 7.0)
          this.assignSouthGateOperators('賊勢逼近皇宮大門！快緊閉皇城城門，守住宮牆！')
          if (!sg.alertedClose) {
            sg.alertedClose = true
            this.announce?.('皇宮大門守軍研判敵勢逼近，正全力推闔皇宮大門！', 'bad')
          }
        }
      } else if (sg.mode === 'closing') {
        this.assignSouthGateOperators()
      }
    } else if (outerThreatsNearGate === 0) {
      sg.alertedClose = false
      if (!this.raiding) {
        sg.calmTimer += dt
        if (sg.mode === 'open' && sg.orderOverride === 'open' && sg.calmTimer >= 6.0) {
          sg.orderOverride = null
        }
        if (sg.mode === 'closed' || sg.mode === 'closing') {
          if (sg.orderOverride !== 'close' && sg.calmTimer >= 6.0) {
            sg.mode = 'opening'
            sg.hpBarT = Math.max(sg.hpBarT, 5.0)
            this.assignSouthGateOperators('城外已平定，緩緩開啟皇宮大門！')
          }
        } else if (sg.mode === 'breached' && sg.calmTimer >= 12.0) {
          sg.hp = sg.maxHp
          sg.closeProgress = 0
          sg.mode = 'open'
          sg.hpBarT = 5.0
          sg.orderOverride = null
          setSouthGateBlocking(false)
          this.announce?.('工匠與禁軍已修繕皇宮大門，城門恢復堅固如初。', 'good')
        }
      } else {
        sg.calmTimer = 0
      }
    }

    if (sg.mode === 'closing' || sg.mode === 'opening') {
      if (sg.mode === 'opening') {
        if (sg.leftOperator?.palaceGateSentryRole !== 'none' && sg.leftOperator) this.releasePalaceGateSentry(sg.leftOperator)
        if (sg.rightOperator?.palaceGateSentryRole !== 'none' && sg.rightOperator) this.releasePalaceGateSentry(sg.rightOperator)
      }
      if (sg.mode === 'opening' && sg.orderOverride === 'open') {
        // When the Emperor personally unbars/orders the South Gate open, it swings smoothly open immediately
        // without requiring a guard to walk over first!
        sg.closeProgress = Math.max(0, sg.closeProgress - dt * 0.52)
        if (sg.closeProgress <= 0) {
          sg.closeProgress = 0
          sg.mode = 'open'
          if (sg.leftOperator) this.releaseGateOperator(sg.leftOperator)
          if (sg.rightOperator) this.releaseGateOperator(sg.rightOperator)
        }
      } else {
        this.assignSouthGateOperators()
        // A guard can be interrupted by nearby combat, die, or be unavailable while the gate is
        // already marked "opening". Never leave the UI saying 開啟中 while both leaves remain shut:
        // keep a slow fail-safe swing moving until operators are assigned again or the gate is open.
        if (sg.mode === 'opening' && !sg.leftOperator && !sg.rightOperator && sg.closeProgress > 0) {
          sg.closeProgress = Math.max(0, sg.closeProgress - dt * 0.18)
          if (sg.closeProgress <= 0) {
            sg.closeProgress = 0
            sg.mode = 'open'
            sg.orderOverride = null
            setSouthGateBlocking(false)
          }
        }
      }
    } else if (sg.mode !== 'closed') {
      if (sg.leftOperator) this.releaseGateOperator(sg.leftOperator)
      if (sg.rightOperator) this.releaseGateOperator(sg.rightOperator)
    }

    // Whenever the South Gate is closing or tightly closed, deploy 20 elite Imperial Spearmen in frontal
    // phalanx right before the Palace doors; cleanly withdraw them once the gate reopens in peacetime!
    if (sg.mode === 'closing' || sg.mode === 'closed') {
      this.deployPalaceGateSpearmen()
    } else if (sg.mode === 'open' && !this.raiding && sg.palaceSpearDeployed) {
      this.standDownPalaceGateSpearmen()
      this.clearClosedGateWallAssignments()
    }
    if (sg.mode === 'open' && !this.raiding && sg.closureEpoch > 0) {
      // Only after the gate is genuinely open should temporary wall defenders
      // replace any stale battlement route with a clean stair descent.
      this.prepareWallRangedStandDown(sg.closureEpoch)
    }

    const blocking = sg.mode !== 'breached' && sg.hp > 0 && sg.closeProgress >= 0.42
    setSouthGateBlocking(blocking)
  }

  /**
   * Moves assigned courtyard guard(s) behind each heavy gate leaf, animates a two-handed pushing/heaving
   * stance, and slowly advances southGate.closeProgress (4.2s with 2 guards, 5.6s with 1 guard).
   */
  private stepGateOperator(npc: Npc, dt: number): boolean {
    const sg = this.southGate
    if (sg.mode !== 'closing' && sg.mode !== 'opening') {
      this.releaseGateOperator(npc)
      return false
    }
    const closeInnerHostile = this.findDetectedThreatForGuard(npc)
    if (
      sg.mode === 'closing' &&
      closeInnerHostile &&
      closeInnerHostile.group.position.z < SOUTH_GATE_Z - 0.6 &&
      Math.hypot(
        closeInnerHostile.group.position.x - npc.group.position.x,
        closeInnerHostile.group.position.z - npc.group.position.z,
      ) < 3.4
    ) {
      this.releaseGateOperator(npc)
      return false
    }

    const side: -1 | 1 = npc.gateRole === 'left' ? -1 : 1
    const p = sg.closeProgress
    const gx = side * THREE.MathUtils.lerp(1.58, 0.92, p)
    const gz = THREE.MathUtils.lerp(23.52, 24.36, p)
    const pos = npc.group.position
    const dist = Math.hypot(gx - pos.x, gz - pos.z)

    const theta = 1.55 * (1 - p)
    const leafFaceX = side * 2.38 - side * 1.48 * Math.cos(theta)
    const leafFaceZ = SOUTH_GATE_Z - 1.48 * Math.sin(theta)

    if (dist > 0.72) {
      const mv = this.stepToward(pos, new THREE.Vector3(gx, 0, gz), 3.65 * dt)
      if (mv.moved) {
        const yaw = Math.atan2(mv.dx, mv.dz)
        const dYaw = Math.atan2(Math.sin(yaw - npc.group.rotation.y), Math.cos(yaw - npc.group.rotation.y))
        npc.group.rotation.y += dYaw * Math.min(1, dt * 10)
      }
      npc.phase += dt * 9
      const swing = Math.sin(npc.phase) * 0.55
      npc.legs[0].rotation.x = -swing * 0.85
      npc.legs[1].rotation.x = swing * 0.85
      this.applyGuardIdlePose(npc, true, swing, dt, false)
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
      npc.mind.goal.label = sg.mode === 'closing' ? '趕赴皇宮大門推闔門扇' : '趕赴皇宮大門重開城門'
      return true
    }

    const follow = Math.min(1, dt * 8)
    pos.x += (gx - pos.x) * follow
    pos.z += (gz - pos.z) * follow
    pos.y = 0
    const faceYaw = Math.atan2(leafFaceX - pos.x, leafFaceZ - pos.z)
    const dYaw = Math.atan2(Math.sin(faceYaw - npc.group.rotation.y), Math.cos(faceYaw - npc.group.rotation.y))
    npc.group.rotation.y += dYaw * Math.min(1, dt * 12)

    npc.phase += dt * 5.2
    const heave = Math.sin(npc.phase) * 0.5 + 0.5
    npc.body.rotation.x = 0.22 + heave * 0.14
    npc.body.rotation.y = side * (0.12 - heave * 0.08)
    npc.body.position.y = -0.05 - heave * 0.03
    npc.arms[0].rotation.set(-1.38 - heave * 0.24, 0, 0.18)
    npc.arms[1].rotation.set(-1.38 - heave * 0.24, 0, -0.18)
    npc.legs[0].rotation.x = 0.34 + heave * 0.14
    npc.legs[1].rotation.x = -0.34 - heave * 0.14
    if (npc.slashArc) npc.slashArc.visible = false
    if (npc.weapon && isBackSlingWeapon(npc.guardClass)) {
      stepBackWeaponHolster(npc.guardClass ?? 'archer', npc, npc.weaponHolster, false, dt, false, 0, false)
    }

    const bothPushing = !!(sg.leftOperator && sg.rightOperator)
    const perGuardRate = bothPushing ? 1 / 8.4 : 1 / 5.6
    sg.hpBarT = Math.max(sg.hpBarT, 5.0)
    npc.mind.goal.label = sg.mode === 'closing' ? '雙手全力推動皇宮大門緊閉' : '雙手推開皇宮大門'

    if (sg.mode === 'closing') {
      sg.closeProgress = Math.min(1, sg.closeProgress + perGuardRate * dt)
      if (sg.closeProgress >= 1) {
        sg.mode = 'closed'
        sg.hpBarT = 7.0
        setSouthGateBlocking(true)
        this.showThought(npc, '皇宮大門已緊閉上閂！賊人休想越雷池一步！', 4.4, 'thought', false)
        recordMemory(npc.mind, '親手將皇宮大門緊閉上閂，攔截城外來敵')
        if (sg.leftOperator) this.convertGateOperatorToPalaceSentry(sg.leftOperator)
        if (sg.rightOperator) this.convertGateOperatorToPalaceSentry(sg.rightOperator)
      }
    } else if (sg.mode === 'opening') {
      sg.closeProgress = Math.max(0, sg.closeProgress - perGuardRate * dt)
      if (sg.closeProgress <= 0) {
        sg.mode = 'open'
        sg.orderOverride = null
        setSouthGateBlocking(false)
        this.showThought(npc, '皇宮大門已重新敞開，通行如常。', 3.6, 'thought', false)
        if (sg.leftOperator) this.releaseGateOperator(sg.leftOperator)
        if (sg.rightOperator) this.releaseGateOperator(sg.rightOperator)
      }
    }
    return true
  }

  /** Deals siege damage to the closed South Gate (3000 HP) from raiders, rebels, or arrows/bolts. */
  hitSouthGate(
    damage: number,
    hitPos: THREE.Vector3,
    hitKind: 'arrow' | 'bolt' | 'slash' | 'spear' | 'melee' = 'slash',
  ): boolean {
    const sg = this.southGate
    if (sg.mode === 'breached' || sg.hp <= 0 || sg.closeProgress < 0.42) return false
    const dmg = Math.max(1, damage - SOUTH_GATE_DEFENSE)
    sg.hp = Math.max(0, sg.hp - dmg)
    sg.hpBarT = 7.5
    sg.hitShake = 0.28
    this.emitWeaponHit(hitKind === 'spear' || hitKind === 'bolt' ? 'spear' : 'melee', hitPos)
    if (sg.hp <= 0) {
      sg.mode = 'breached'
      sg.closeProgress = 0
      sg.orderOverride = null
      setSouthGateBlocking(false)
      if (sg.leftOperator) this.releaseGateOperator(sg.leftOperator)
      if (sg.rightOperator) this.releaseGateOperator(sg.rightOperator)
      this.announce?.('皇宮大門已被攻破！賊兵正湧入城內！', 'bad')
      for (const npc of this.npcs) {
        if (npc.kind === 'guard' && !npc.dead && npc.dying === 0 && !npc.gone) {
          if (Math.hypot(npc.group.position.x, npc.group.position.z - SOUTH_GATE_Z) < 22) {
            this.showThought(npc, '不好！皇宮大門被攻破了，快迎敵護駕！', 4.4, 'thought', false)
            recordMemory(npc.mind, '目睹皇宮大門被敵軍攻破，立即迎戰')
          }
        }
      }
    }
    return true
  }

  /** Returns the current Imperial Palace (1500 HP) health bar snapshot for City 3D rendering and tests. */
  getPalaceHpSnapshot(): PalaceHpSnapshot {
    return {
      hp: this.palace.hp,
      maxHp: this.palace.maxHp,
      hpBarT: this.palace.hpBarT,
      hitShake: this.palace.hitShake,
      destroyed: this.palace.destroyed,
    }
  }

  /** Returns living hostile counts for the first-person HUD. */
  getHostileCount(): { rebels: number; bandits: number; nomads: number; total: number } {
    let rebels = 0
    for (const npc of this.rebelNpcs) {
      if (!npc.dead && npc.dying === 0 && !npc.gone && npc.hp > 0) rebels += 1
    }
    let bandits = 0
    let nomads = 0
    for (const raider of this.raiders) {
      if (raider.gone || raider.dying !== 0 || raider.hp <= 0) continue
      if (raider.isNomad) nomads += 1
      else bandits += 1
    }
    return { rebels, bandits, nomads, total: rebels + bandits + nomads }
  }

  /** Returns the number of soldiers that are genuinely alive; render culling is visual-only. */
  getLivingGuardCount(): number {
    let count = 0
    for (const npc of this.npcs) {
      if (npc.kind === 'guard' && npc.hp > 0 && !npc.dead && npc.dying === 0 && !npc.gone && npc.group.parent === this.group) count += 1
    }
    return count
  }

  /** Resets the Imperial Palace (1500 HP), South Gate (3000 HP), and active enemy waves for a fresh game. */
  resetBattleStructures(): void {
    const outerGateSides: OuterGateSide[] = ['north', 'south', 'east', 'west']
    // 先釋放上一局殘留的拉門、警戒、修復與炮手引用，再重置共用城門狀態；
    // 否則重新開局後門雖然滿血，NPC 仍可能保留上一局的城門勤務旗標。
    for (const side of outerGateSides) {
      this.releaseAllOuterGateOperators(side)
      this.releaseAllOuterGateSentries(side)
      this.cannonOperator.delete(side)
      this.outerGateBreachHandled[side] = false
      const repair = this.outerGateRepairs[side]
      if (repair.npc) repair.npc.outerGateRepairSide = null
      repair.npc = null
      repair.progress = 0
    }
    resetOuterGateStates()

    this.palace.hp = PALACE_MAX_HP
    this.palace.maxHp = PALACE_MAX_HP
    this.palace.hpBarT = 0
    this.palace.hitShake = 0
    this.palace.destroyed = false
    this.palace.warnedFirst = false
    this.palace.warned1000 = false
    this.palace.warned500 = false
    this.palace.alertUntil = 0
    this.palace.alertEpoch = 0

    this.southGate.mode = 'open'
    this.southGate.hp = SOUTH_GATE_MAX_HP
    this.southGate.maxHp = SOUTH_GATE_MAX_HP
    this.southGate.closeProgress = 0
    this.southGate.hpBarT = 0
    this.southGate.hitShake = 0
    this.southGate.calmTimer = 0
    this.southGate.orderOverride = null
    this.southGate.emperorOpenedByKey = false
    this.southGate.emperorOpenedSide = 'outside'
    this.southGate.emperorOpenElapsed = 0
    if (this.southGate.leftOperator) this.releaseGateOperator(this.southGate.leftOperator)
    if (this.southGate.rightOperator) this.releaseGateOperator(this.southGate.rightOperator)
    this.southGate.alertedClose = false
    this.southGate.palaceSpearDeployed = false
    this.southGate.closureEpoch = 0
    this.clearClosedGateWallAssignments()
    setSouthGateBlocking(false)

    for (const r of this.raiders) {
      this.group.remove(r.group)
      this.disposeObject(r.group)
    }
    this.raiders = []
    for (const npc of this.rebelNpcs) {
      npc.isRebel = false
      npc.rebelWeaponBonus = 0
      npc.rebelWeaponKind = 'none'
      if (npc.rebelWeaponMesh) {
        npc.arms[1]?.remove(npc.rebelWeaponMesh)
        this.disposeObject(npc.rebelWeaponMesh)
        npc.rebelWeaponMesh = null
      }
    }
    this.rebelNpcs = []
    this.clearProjectilePool()
    this.clearCannonFireEffects()
    this.banditWaveActive = false
    this.revoltWaveActive = false
    this.nomadWaveActive = false
    this.raiding = false
    this.raidRevolt = false
    this.banditNext = randomBanditInterval()
    this.revoltNext = randomRevoltInterval()
    this.nomadNext = randomNomadInterval()
  }

  /**
   * Deals siege damage to the Imperial Palace (1500 HP) from bandits, mounted nomads, or inner rebels.
   * Strictly produces NO blood splash particles. When HP reaches 0, immediately triggers Game Over Defeat!
   */
  private dispatchPalaceAlert(): void {
    if (this.palace.destroyed || this.palace.hp <= 0) return
    const alertStillActive = this.clock < this.palace.alertUntil
    if (!alertStillActive) this.palace.alertEpoch += 1
    this.palace.alertUntil = this.clock + 18
    let assigned = 0
    for (const npc of this.npcs) {
      const npcPos = npc.group.position
      const isOutsidePalaceWall = npcPos.y > 0.5 || Math.max(Math.abs(npcPos.x), Math.abs(npcPos.z)) > 29.6
      if (
        npc.kind !== 'guard' ||
        npc.dead ||
        npc.dying > 0 ||
        npc.gone ||
        npc.hp <= 0 ||
        npc.isPalacePhalanxGuard ||
        npc.gateRole !== 'none' ||
        npc.palaceGateSentryRole !== 'none' ||
        npc.outerGateSentrySide !== null ||
        npc.gateSide !== null ||
        !isOutsidePalaceWall ||
        npc.palaceAlertEpoch === this.palace.alertEpoch ||
        npc.inCombat ||
        npc.talking ||
        (npc.commandMode !== 'none' && this.clock < npc.commandUntil)
      ) {
        continue
      }
      const rawSlot = palaceAlertFormationSlot(assigned)
      const slot = this.sanitizeGroundTarget(rawSlot.x, rawSlot.z)
      npc.palaceAlertEpoch = this.palace.alertEpoch
      npc.palaceAlertSlot = { x: slot.x, z: slot.z }
      npc.mind.goal = {
        type: 'patrol_gate',
        landmark: null,
        label: '皇宮遇襲，火速前往查看並警戒',
        reason: '皇宮遭受攻擊，奉命前往宮前查明敵情',
        duration: 18,
        elapsed: 0,
        secretTopic: 'palace_alert',
      }
      npc.mind.nextThinkAt = this.palace.alertUntil + 0.2
      npc.target.copy(slot)
      // 皇宮警報只派兵到宮前警戒位置，不直接把最近敵人寫入 alertedThreat；
      // 守軍必須在後續感知更新中真正看見敵人後才追擊。
      npc.alertedThreat = null
      npc.alertTimer = 0
      npc.wait = 0
      // 城牆上的守軍先沿最近樓梯安全下到地面，再走向皇宮南門；不直接穿過垛口或牆體。
      if (npcPos.y > 0.5) {
        npc.wallRoute = planStairDescent(nearestWallStair(npcPos.x, npcPos.z, true))
        const first = npc.wallRoute.shift()
        if (first) npc.target.set(first.x, first.y, first.z)
      } else {
        npc.wallRoute.length = 0
      }
      npc.chatPartner = null
      npc.buildingErrandLeft = 0
      npc.activeBuildingId = null
      npc.buildingFace = null
      this.stopProfessionWork(npc)
      if (assigned === 0) {
        this.showThought(npc, '皇宮遇襲！速往宮前查看敵情，列隊警戒！', 4.6, 'thought', false)
        recordMemory(npc.mind, '皇宮遭襲，奉令前往宮前查看並警戒')
      }
      assigned += 1
    }
  }

  hitPalace(
    damage: number,
    hitPos: THREE.Vector3,
    hitKind: 'arrow' | 'bolt' | 'slash' | 'spear' | 'melee' = 'slash',
  ): boolean {
    const pal = this.palace
    if (pal.destroyed || pal.hp <= 0) return false
    const dmg = Math.max(1, damage)
    pal.hp = Math.max(0, pal.hp - dmg)
    pal.hpBarT = 8.0
    pal.hitShake = 0.26
    this.dispatchPalaceAlert()
    // Weapon impact audio only — NEVER spawnBloodSplash for stone/timber palace architecture!
    this.emitWeaponHit(hitKind === 'spear' || hitKind === 'bolt' ? 'spear' : 'melee', hitPos)
    if (!pal.warnedFirst) pal.warnedFirst = true
    if (!pal.warned1000 && pal.hp <= 1000 && pal.hp > 0) pal.warned1000 = true
    if (!pal.warned500 && pal.hp <= 500 && pal.hp > 0) pal.warned500 = true
    if (pal.hp <= 0) {
      pal.destroyed = true
      this.announce?.('皇宮已被敵軍攻毀，生命值歸零！遊戲結束，失敗！', 'bad')
      this.onPalaceDestroyed?.()
    }
    return true
  }

  /** 外圍城門已破後，關閉中的皇宮南門必須先被攻破，不能直接穿牆追向皇宮。 */
  private stepAttackSouthGate(r: Raider, dt: number): boolean {
    const sg = this.southGate
    if (sg.mode === 'open' || sg.mode === 'opening' || sg.mode === 'breached' || sg.hp <= 0) return false
    if (!this.isSouthGateClosedOrClosing()) return false

    const pos = r.group.position
    // 來自東、西、北外圍城門的敵人可能尚未位於南門 z 範圍，仍要先被導向南門；
    // 只有高度不符（例如城牆上層）才交回原本的牆面／樓梯尋路流程。
    // 旗標通常在穿過外圍破門後設定；若同步邊界延遲，但騎兵已經抵達
    // 皇宮南門前，仍必須視為已到達攻門位置，不能只播放前進動畫。
    const atPalaceGateApproach = Math.abs(pos.x) <= 6.5 && pos.z > SOUTH_GATE_Z - 2.0 && pos.z < SOUTH_GATE_Z + 8.0
    if ((!r.enteredOuterCity && !atPalaceGateApproach) || pos.y > 2.2) return false

    const approach = this.southGateApproach
    // 只在皇宮南門門扇外側的實際近距離攻擊；接近路標不等於已貼到門。
    const atGate =
      Math.abs(pos.x) <= SOUTH_GATE_COLLIDER.maxX + 0.75 &&
      // 南門外側的橋面／門樓碰撞會讓 NPC 實際停在 z≈30.36，
      // 而門扇外緣是 z=25.65；這是可行走的實體門前停靠點，不能
      // 只用門扇 AABB 的 2m 距離判斷，否則角色會永遠走動但無法出手。
      pos.z < SOUTH_GATE_Z + 8.0 &&
      (Math.abs(pos.z - SOUTH_GATE_COLLIDER.maxZ) <= 2.0 || pos.z >= SOUTH_GATE_Z + 5.0)
    if (!atGate) {
      const speed = r.isNomad ? NOMAD_GALLOP_SPEED : 3.2 * r.loadout.moveScale
      const move = this.stepToward(pos, approach, speed * dt)
      const yaw = Math.atan2(move.moved ? move.dx : -pos.x, move.moved ? move.dz : SOUTH_GATE_Z - pos.z)
      const delta = Math.atan2(Math.sin(yaw - r.group.rotation.y), Math.cos(yaw - r.group.rotation.y))
      r.group.rotation.y += delta * Math.min(1, dt * 8)
      r.inCombat = false
      r.attackT = 0
      if (r.isNomad && r.horseRig) {
        this.syncMountedNomadPose(r, move.moved ? move.dx : 0, move.moved ? move.dz : 0, dt)
        applyWeaponIdlePose(r.raiderClass, r, true, Math.sin(r.phase) * 0.3, false)
      } else {
        r.phase += dt * 7.5
        const swing = Math.sin(r.phase) * 0.55
        r.legs[0].rotation.x = -swing * 0.8
        r.legs[1].rotation.x = swing * 0.8
        r.body.position.y = Math.abs(Math.sin(r.phase)) * 0.045
        applyWeaponIdlePose(r.raiderClass, r, true, swing, false)
      }
      return true
    }

    r.inCombat = true
    r.attackT += dt
    const interval = r.loadout.ranged ? r.loadout.attackInterval : 0.9
    // 以南門狀態與 closeProgress 為攻門權威；碰撞旗標在門動畫／同步邊界
    // 短暫不同步時，不能讓 Raider 又回到追門內士兵的錯誤流程。
    if (r.attackT >= interval) {
      r.attackT = 0
      const hitKind =
        r.loadout.projectileKind === 'bolt'
          ? 'bolt'
          : r.loadout.projectileKind === 'arrow'
            ? 'arrow'
            : r.loadout.unitClass === 'spearman'
              ? 'spear'
              : 'melee'
      this.southGateHitPosition.set(pos.x, pos.y + (r.isNomad ? 2.0 : 1.1), pos.z)
      this.hitSouthGate(r.loadout.attackDamage, this.southGateHitPosition, hitKind)
    }
    const gateYaw = Math.atan2(-pos.x, SOUTH_GATE_Z - pos.z)
    const gateDelta = Math.atan2(Math.sin(gateYaw - r.group.rotation.y), Math.cos(gateYaw - r.group.rotation.y))
    r.group.rotation.y += gateDelta * Math.min(1, dt * 10)
    r.phase += dt * 8.5
    if (r.isNomad && r.horseRig) {
      this.syncMountedNomadPose(r, 0, 0, dt)
      applyWeaponCombatPose(r.raiderClass, r, r.attackT / interval, { moving: false })
    } else {
      const swing = Math.sin(r.phase) * 0.48
      r.legs[0].rotation.x = -swing * 0.45
      r.legs[1].rotation.x = swing * 0.45
      r.body.position.y = Math.abs(Math.sin(r.phase * 0.5)) * 0.035
      applyWeaponCombatPose(r.raiderClass, r, r.attackT / interval, { moving: false })
    }
    return true
  }

  /**
   * Drives invading bandits, mounted nomads, or inner rebels who have stormed into the Imperial City
   * to directly attack the 1500-HP Imperial Palace (with zero blood splash).
   * Mounted horse archers keep running along open-ground paths while loosing sideways shots at the Palace!
   */
  private stepAttackPalace(actor: Raider | Npc, dt: number, isRebel: boolean): boolean {
    if (this.palace.destroyed || this.palace.hp <= 0) return false
    const pos = actor.group.position
    const insideImperialCity = Math.abs(pos.x) < 25.5 && pos.z > -25.0 && pos.z < SOUTH_GATE_Z - 0.1
    if (!insideImperialCity) return false

    const palaceAim = new THREE.Vector3(0, 4.4, -10.2)
    const distToPalaceFacade = Math.hypot(pos.x - THREE.MathUtils.clamp(pos.x, -7.2, 7.2), pos.z - PALACE_ASSAULT_Z)

    if (!isRebel && !('kind' in actor)) {
      const r = actor
      const lo = r.loadout
      if (lo.ranged && lo.projectileKind) {
        const canShootPalace =
          pos.z <= 12.5 &&
          distToPalaceFacade <= lo.attackRange + 5.5 &&
          !isRangedSightBlocked(pos.x, pos.y + (r.isNomad ? 2.05 : 1.35), pos.z, 0, 4.4, -9.2)
        if (r.isNomad && r.nomadKind === 'horse_archer' && r.horseRig) {
          if (!canShootPalace) return false
          // Continuous open-ground mounted archery run across the palace plaza while shooting the Palace!
          const mv = this.stepHorseOpenGroundRun(
            r,
            new THREE.Vector3(0, 0, -4.5),
            6.5,
            15.5,
            NOMAD_ARCHER_SKIRMISH_SPEED,
            dt,
          )
          this.updateRaiderAntiStuck(r, dt, true)
          const rideYaw = Math.atan2(mv.moved ? mv.dx : palaceAim.x - pos.x, mv.moved ? mv.dz : palaceAim.z - pos.z)
          const dRide = Math.atan2(Math.sin(rideYaw - r.group.rotation.y), Math.cos(rideYaw - r.group.rotation.y))
          r.group.rotation.y += dRide * Math.min(1, dt * 8)
          const aimYaw = Math.atan2(palaceAim.x - pos.x, palaceAim.z - pos.z)
          const aimRelYaw = Math.atan2(Math.sin(aimYaw - r.group.rotation.y), Math.cos(aimYaw - r.group.rotation.y))
          this.syncMountedNomadPose(r, mv.moved ? mv.dx : 0, mv.moved ? mv.dz : 0, dt)
          const isRunning = (mv.moved && Math.hypot(mv.dx, mv.dz) > 0.012) || r.moveSpeed > 0.55
          if (isRunning) {
            r.inCombat = true
            r.attackT += dt
            if (r.attackT >= lo.attackInterval) {
              r.attackT = 0
              this.hitPalace(lo.attackDamage, new THREE.Vector3(THREE.MathUtils.clamp(pos.x * 0.5, -5, 5), 4.2, -9.6), lo.projectileKind)
            }
            applyMountedHorseArcherPose(r, r.attackT / lo.attackInterval, aimRelYaw, r.phase, r.moveSpeed, dt)
          } else {
            applyWeaponIdlePose('archer', r, true, Math.sin(r.phase) * 0.3, false)
          }
          return true
        }
        if (canShootPalace && pos.z <= 9.0) {
          const yaw = Math.atan2(palaceAim.x - pos.x, palaceAim.z - pos.z)
          const dYaw = Math.atan2(Math.sin(yaw - r.group.rotation.y), Math.cos(yaw - r.group.rotation.y))
          r.group.rotation.y += dYaw * Math.min(1, dt * 8)
          for (const leg of r.legs) leg.rotation.x *= 0.85
          r.body.position.y = 0
          if (stepSideSwordHolster(r, r.sideSwordHolster, false, dt, false, 0, false)) return true
          if (stepBackWeaponHolster(r.raiderClass, r, r.weaponHolster, true, dt, false, 0, false)) return true
          r.inCombat = true
          r.attackT += dt
          if (r.attackT >= lo.attackInterval) {
            r.attackT = 0
            this.hitPalace(lo.attackDamage, new THREE.Vector3(THREE.MathUtils.clamp(pos.x * 0.5, -5, 5), 4.2, -9.6), lo.projectileKind)
          }
          applyWeaponCombatPose(r.raiderClass, r, r.attackT / lo.attackInterval, { moving: false })
          return true
        }
        return false
      }
    }

    // Melee attackers (bandits, saber cavalry, inner rebels): storm up the central stairs to the Palace Hall entrance & strike!
    const inMeleePalaceRange =
      pos.z <= PALACE_ASSAULT_Z && Math.abs(pos.x) <= 9.2 && pos.y >= 2.2

    if (!inMeleePalaceRange) {
      // Always funnel cleanly to the open central marble stair foot BEFORE climbing so cavalry NEVER hits
      // the solid Palace Terrace cliff wall or flanking stone lions / balustrades!
      let stairGoal: THREE.Vector3
      if (pos.y < 1.2 && pos.z < -1.4 && Math.abs(pos.x) > 4.2) {
        stairGoal = new THREE.Vector3(pos.x < 0 ? -16.8 : 16.8, 0, 2.6)
      } else if (pos.y < 1.2 && (pos.z > 2.5 || Math.abs(pos.x) > 2.2)) {
        stairGoal = new THREE.Vector3(THREE.MathUtils.clamp(pos.x * 0.25, -1.0, 1.0), 0, 2.1)
      } else {
        stairGoal = new THREE.Vector3(THREE.MathUtils.clamp(pos.x * 0.3, -1.0, 1.0), 3.45, PALACE_ASSAULT_Z - 0.35)
      }
      const isNomadActor = !('kind' in actor) && actor.isNomad
      const spd = isRebel
        ? 2.55
        : isNomadActor
          ? NOMAD_GALLOP_SPEED
          : 3.1 * (!('kind' in actor) ? actor.loadout.moveScale : 1)
      const mv = this.stepToward(pos, stairGoal, spd * dt)
      if (!('kind' in actor)) this.updateRaiderAntiStuck(actor, dt, true)
      const yaw = Math.atan2(mv.moved ? mv.dx : stairGoal.x - pos.x, mv.moved ? mv.dz : stairGoal.z - pos.z)
      const dYaw = Math.atan2(Math.sin(yaw - actor.group.rotation.y), Math.cos(yaw - actor.group.rotation.y))
      actor.group.rotation.y += dYaw * Math.min(1, dt * 8)
      if (!('kind' in actor) && actor.isNomad && actor.horseRig) {
        this.syncMountedNomadPose(actor, mv.moved ? mv.dx : 0, mv.moved ? mv.dz : 0, dt)
        applyWeaponIdlePose(actor.raiderClass, actor, true, Math.sin(actor.phase) * 0.28, false)
      } else {
        actor.phase += dt * 8
        const swing = Math.sin(actor.phase) * 0.55
        actor.legs[0].rotation.x = -swing * 0.8
        actor.legs[1].rotation.x = swing * 0.8
        actor.body.position.y = Math.abs(Math.sin(actor.phase)) * 0.045
        if (!('kind' in actor)) {
          applyWeaponIdlePose(actor.raiderClass, actor, true, swing, false)
        } else {
          actor.arms[0].rotation.x = -0.4 + swing
          actor.arms[1].rotation.x = -0.4 - swing
        }
      }
      return true
    }

    // In melee strike range of the Imperial Palace: hack & cleave at the Palace pillars/doors (ZERO blood splash)!
    actor.inCombat = true
    const yaw = Math.atan2(0 - pos.x, -14.8 - pos.z)
    const dYaw = Math.atan2(Math.sin(yaw - actor.group.rotation.y), Math.cos(yaw - actor.group.rotation.y))
    actor.group.rotation.y += dYaw * Math.min(1, dt * 10)
    if (!('kind' in actor) && actor.isNomad && actor.horseRig) {
      this.syncMountedNomadPose(actor, 0, 0, dt)
    } else {
      for (const leg of actor.legs) leg.rotation.x *= 0.85
      actor.body.position.y = 0
    }
    if (isRebel && 'kind' in actor) {
      actor.attackT += dt
      if (actor.attackT >= 0.9) {
        actor.attackT = 0
        const atk = BASE_NPC_ATTACK + actor.rebelWeaponBonus
        const hitKind = actor.rebelWeaponKind === 'cleaver' ? 'slash' : 'melee'
        this.hitPalace(atk, new THREE.Vector3(pos.x, pos.y + 1.3, pos.z - 0.8), hitKind)
      }
      const k = actor.attackT / 0.9
      actor.arms[1].rotation.x = k < 0.4 ? -0.45 - 1.75 * (k / 0.4) : -2.2 + 1.95 * ((k - 0.4) / 0.6)
      actor.arms[0].rotation.x = -0.85
      actor.body.rotation.x = k < 0.4 ? -0.06 : 0.16
      return true
    }
    if (!('kind' in actor)) {
      const r = actor
      const lo = r.loadout
      r.attackT += dt
      const interval = lo.ranged ? RANGED_SIDEARM_INTERVAL : lo.attackInterval
      if (r.attackT >= interval) {
        r.attackT = 0
        const dmg = lo.ranged ? RANGED_SIDEARM_DAMAGE : lo.attackDamage
        const hitKind: CombatHit['kind'] = lo.unitClass === 'spearman' ? 'spear' : 'slash'
        this.hitPalace(dmg, new THREE.Vector3(pos.x, pos.y + 1.3, pos.z - 0.8), hitKind)
      }
      if (lo.ranged && r.sideSword) {
        const swordActor = { body: r.body, arms: r.arms, legs: r.legs, weapon: r.sideSword, slashArc: r.slashArc }
        applyWeaponCombatPose('sword', swordActor, r.attackT / interval, { slashOpacityScale: 0.75 })
      } else {
        applyWeaponCombatPose(r.raiderClass, r, r.attackT / interval, { slashOpacityScale: 0.75 })
      }
    }
    return true
  }

  /** Drives an outer raider or outer rebel to the selected closed outer gate and smash/shoot it down. */
  private stepSiegeOuterGate(actor: Raider | Npc, side: OuterGateSide, dt: number, isRebel: boolean): boolean {
    const gateState = getOuterGateState(side)
    if (gateState.mode !== 'closed' && gateState.mode !== 'closing') return false
    const pos = actor.group.position
    const seed = 'kind' in actor ? this.npcs.indexOf(actor) : this.raiders.indexOf(actor)
    // Spread large siege waves across the gate width.  Keep every melee attacker on
    // the same outside face: using rank as a depth offset made the rear ranks stop
    // several metres away and visibly swing at empty air.
    const collider = OUTER_GATE_COLLIDERS[side]
    const verticalGate = side === 'north' || side === 'south'
    const gateX = (collider.minX + collider.maxX) * 0.5
    const gateZ = (collider.minZ + collider.maxZ) * 0.5
    const outward = side === 'south' || side === 'east' ? 1 : -1
    const lane = seed % 7
    const slot = (lane - 3) * 0.56
    const attackCoord = (verticalGate ? gateZ : gateX) + outward * 1.15
    const gateTarget = verticalGate
      ? new THREE.Vector3(slot, 0, attackCoord)
      : new THREE.Vector3(attackCoord, 0, slot)
    const hitCoord = (verticalGate ? gateZ : gateX) + outward * 0.35
    const gateHitPoint = verticalGate
      ? new THREE.Vector3(slot, 1.45, hitCoord)
      : new THREE.Vector3(hitCoord, 1.45, slot)
    const dx = gateTarget.x - pos.x
    const dz = gateTarget.z - pos.z
    const transverse = verticalGate ? pos.x : pos.z
    const along = verticalGate ? pos.z : pos.x
    const minTransverse = verticalGate ? collider.minX : collider.minZ
    const maxTransverse = verticalGate ? collider.maxX : collider.maxZ
    const gateFaceCoord = (verticalGate ? gateZ : gateX) + outward * 0.55
    const distToGateFace = Math.hypot(transverse - THREE.MathUtils.clamp(transverse, minTransverse, maxTransverse), along - gateFaceCoord)

    if (!isRebel && !('kind' in actor)) {
      const r = actor
      const lo = r.loadout
      // Aim sight check just outside the selected gate leaf so the closed
      // gate's own collider does not block the siege line-of-sight.
      // so the closed gate's own solid door box never blocks ranged siege line-of-sight!
      const canSeeGate =
        Math.abs(transverse - (verticalGate ? gateX : gateZ)) <= 5.5 &&
        !isRangedSightBlocked(pos.x, pos.y + 1.35, pos.z, gateTarget.x, 1.8, gateTarget.z - outward * 0.43)
      if (lo.ranged && lo.projectileKind && canSeeGate && distToGateFace <= lo.attackRange + 2 && distToGateFace >= 2.6) {
        if (r.isNomad && r.nomadKind === 'horse_archer' && r.horseRig) {
          // Mounted horse archers seek wide open ground outside the South Gate and keep running while shooting!
          const mv = this.stepHorseOpenGroundRun(
            r,
            gateTarget,
            5.5,
            14.5,
            NOMAD_ARCHER_SKIRMISH_SPEED,
            dt,
          )
          this.updateRaiderAntiStuck(r, dt, true)
          const rideYaw = Math.atan2(mv.moved ? mv.dx : gateTarget.x - pos.x, mv.moved ? mv.dz : gateTarget.z - pos.z)
          const dRide = Math.atan2(Math.sin(rideYaw - r.group.rotation.y), Math.cos(rideYaw - r.group.rotation.y))
          r.group.rotation.y += dRide * Math.min(1, dt * 8)
          const gateAimYaw = Math.atan2(gateTarget.x - pos.x, gateTarget.z - pos.z)
          const aimRelYaw = Math.atan2(Math.sin(gateAimYaw - r.group.rotation.y), Math.cos(gateAimYaw - r.group.rotation.y))
          this.syncMountedNomadPose(r, mv.moved ? mv.dx : 0, mv.moved ? mv.dz : 0, dt)
          const isRiding = (mv.moved && Math.hypot(mv.dx, mv.dz) > 0.012) || r.moveSpeed > 0.55
          if (isRiding) {
            r.inCombat = true
            r.attackT += dt
            if (r.attackT >= lo.attackInterval) {
              r.attackT = 0
              this.hitOuterGate(side, lo.attackDamage, gateHitPoint, lo.projectileKind)
            }
            applyMountedHorseArcherPose(r, r.attackT / lo.attackInterval, aimRelYaw, r.phase, r.moveSpeed, dt)
          } else {
            applyWeaponIdlePose('archer', r, true, Math.sin(r.phase) * 0.35, false)
          }
          return true
        }
        const yaw = Math.atan2(gateTarget.x - pos.x, gateTarget.z - pos.z)
        const dYaw = Math.atan2(Math.sin(yaw - r.group.rotation.y), Math.cos(yaw - r.group.rotation.y))
        r.group.rotation.y += dYaw * Math.min(1, dt * 8)
        {
          for (const leg of r.legs) leg.rotation.x *= 0.85
          r.body.position.y = 0
        }
        if (stepSideSwordHolster(r, r.sideSwordHolster, false, dt, false, 0, false)) return true
        if (stepBackWeaponHolster(r.raiderClass, r, r.weaponHolster, true, dt, false, 0, false)) return true
        r.inCombat = true
        r.attackT += dt
        if (r.attackT >= lo.attackInterval) {
          r.attackT = 0
          this.hitOuterGate(side, lo.attackDamage, gateHitPoint, lo.projectileKind)
        }
        applyWeaponCombatPose(r.raiderClass, r, r.attackT / lo.attackInterval, { moving: false })
        return true
      }
    }

    // Melee units must physically arrive at the door face rather than merely
    // entering weapon range.  This keeps the hands, weapon animation, and hit
    // effect aligned with the same gate panel.
    const attackStationDistance = Math.hypot(pos.x - gateTarget.x, pos.z - gateTarget.z)
    // The gate is a wide two-leaf module. Do not require every raider to reach
    // one exact lane slot before entering combat; otherwise a lateral lane
    // offset can leave it walking beside the door instead of striking it.
    if (attackStationDistance > 2.0 || !this.canStrikeOuterGate(pos, side)) {
      const approachBoost = !isRebel && Math.hypot(pos.x, pos.z) > 48 ? 2.4 : 1.2
      const isNomadActor = !('kind' in actor) && actor.isNomad
      const spd = isRebel
        ? 2.55
        : isNomadActor
          ? NOMAD_GALLOP_SPEED * (Math.hypot(pos.x, pos.z) > 48 ? 1.35 : 1.0)
          : 3.4 * (!('kind' in actor) ? actor.loadout.moveScale : 1) * approachBoost
      const mv = this.stepToward(pos, gateTarget, spd * dt)
      if (!('kind' in actor)) this.updateRaiderAntiStuck(actor, dt, true)
      const yaw = Math.atan2(mv.moved ? mv.dx : dx, mv.moved ? mv.dz : dz)
      const dYaw = Math.atan2(Math.sin(yaw - actor.group.rotation.y), Math.cos(yaw - actor.group.rotation.y))
      actor.group.rotation.y += dYaw * Math.min(1, dt * 8)
      if (!('kind' in actor) && actor.isNomad && actor.horseRig) {
        this.syncMountedNomadPose(actor, mv.moved ? mv.dx : 0, mv.moved ? mv.dz : 0, dt)
      } else {
        actor.phase += dt * 8
        const swing = Math.sin(actor.phase) * 0.55
        actor.legs[0].rotation.x = -swing * 0.8
        actor.legs[1].rotation.x = swing * 0.8
        actor.body.position.y = Math.abs(Math.sin(actor.phase)) * 0.045
      }
      const swing = Math.sin(actor.phase) * 0.55
      if (!('kind' in actor)) {
        applyWeaponIdlePose(actor.raiderClass, actor, true, swing, false)
      } else {
        actor.arms[0].rotation.x = -0.4 + swing
        actor.arms[1].rotation.x = -0.4 - swing
      }
      return true
    }

    actor.inCombat = true
    const yaw = Math.atan2(gateTarget.x - pos.x, gateTarget.z - pos.z)
    const dYaw = Math.atan2(Math.sin(yaw - actor.group.rotation.y), Math.cos(yaw - actor.group.rotation.y))
    actor.group.rotation.y += dYaw * Math.min(1, dt * 10)
    if (!('kind' in actor) && actor.isNomad && actor.horseRig) {
      this.syncMountedNomadPose(actor, 0, 0, dt)
    } else {
      for (const leg of actor.legs) leg.rotation.x *= 0.85
      actor.body.position.y = 0
    }

    if (isRebel && 'kind' in actor) {
      actor.attackT += dt
      if (actor.attackT >= 0.9) {
        actor.attackT = 0
        const atk = BASE_NPC_ATTACK + actor.rebelWeaponBonus
        const hitKind = actor.rebelWeaponKind === 'cleaver' ? 'slash' : 'melee'
        this.hitOuterGate(side, atk, gateHitPoint, hitKind)
      }
      const k = actor.attackT / 0.9
      actor.arms[1].rotation.x = k < 0.4 ? -0.45 - 1.75 * (k / 0.4) : -2.2 + 1.95 * ((k - 0.4) / 0.6)
      actor.arms[0].rotation.x = -0.85
      actor.body.rotation.x = k < 0.4 ? -0.06 : 0.16
      return true
    }

    if (!('kind' in actor)) {
      const r = actor
      const lo = r.loadout
      r.attackT += dt
      const interval = lo.ranged ? RANGED_SIDEARM_INTERVAL : lo.attackInterval
      if (r.attackT >= interval) {
        r.attackT = 0
        const dmg = lo.ranged ? RANGED_SIDEARM_DAMAGE : lo.attackDamage
        const hitKind: CombatHit['kind'] = lo.unitClass === 'spearman' ? 'spear' : 'slash'
        this.hitOuterGate(side, dmg, gateHitPoint, hitKind)
      }
      if (lo.ranged && r.sideSword) {
        const swordActor = { body: r.body, arms: r.arms, legs: r.legs, weapon: r.sideSword, slashArc: r.slashArc }
        applyWeaponCombatPose('sword', swordActor, r.attackT / interval, { slashOpacityScale: 0.75 })
      } else {
        applyWeaponCombatPose(r.raiderClass, r, r.attackT / interval, { slashOpacityScale: 0.75 })
      }
    }
    return true
  }

  private updateBloodParticles(dt: number): void {
    if (!this.activeBloodParticleCount) return
    for (const p of this.bloodParticles) {
      if (!p.active) continue
      p.age += dt
      if (p.age >= p.life) {
        p.active = false
        p.mesh.visible = false
        this.activeBloodParticleCount -= 1
        continue
      }
      if (!p.landed) {
        p.vel.y -= 9.8 * dt
        p.pos.addScaledVector(p.vel, dt)
        if (p.pos.y <= 0.04) {
          p.pos.y = 0.04
          p.vel.set(0, 0, 0)
          p.landed = true
        }
        p.mesh.position.copy(p.pos)
      }
      const remain = Math.max(0.05, 1 - p.age / p.life)
      if (p.landed) {
        p.mesh.scale.set(p.baseScale * 1.35 * remain, p.baseScale * 0.25 * remain, p.baseScale * 1.35 * remain)
      } else {
        p.mesh.scale.setScalar(p.baseScale * remain)
      }
    }
  }

  private emitDeath(role: CombatDeath['role'], gender: Gender, rate: number, pos: THREE.Vector3): void {
    this.onDeath?.({ role, gender, rate, position: pos.clone(), distance: this.listenerDistance(pos) })
  }

  private notifyWitnessesOfDeath(pos: THREE.Vector3, guardFell: boolean): void {
    for (const npc of this.npcs) {
      if (npc.dead || npc.dying > 0 || npc.gone || npc.isRebel) continue
      const d = Math.hypot(npc.group.position.x - pos.x, npc.group.position.z - pos.z)
      if (d > 13) continue
      if (npc.kind === 'guard' && guardFell) {
        recordMemory(npc.mind, '親眼見到同袍陣亡，誓為弟兄報仇')
        if (Math.random() < 0.65) this.showThought(npc, '可惡！替弟兄報仇！', 3.2, 'thought', false)
      } else if (npc.kind !== 'guard') {
        npc.mind.needs.fear = Math.min(100, npc.mind.needs.fear + 35)
        recordMemory(npc.mind, '目睹有人在城中倒地身亡，心有餘悸')
      }
    }
  }

  private lowerCommonerMoodOnHit(npc: Npc): void {
    // Every real hit stacks the same fear and distress penalty, but never lowers a
    // living citizen below the requested minimum mood of 10.
    if (npc.kind === 'commoner') npc.mood = THREE.MathUtils.clamp(npc.mood - 3, 10, 100)
  }

  private hitRaider(
    r: CombatTarget,
    damage = GUARD_ATTACK,
    armorPierce = 0,
    hitKind: CombatHit['kind'] = 'spear',
    source?: Npc,
  ): void {
    if (r.dying > 0 || r.gone || ('dead' in r && r.dead)) return
    r.inCombat = true
    if ('kind' in r && source && source !== r) {
      const newNpcAttacker = r.selfDefenseThreat !== source
      r.selfDefenseThreat = source
      r.alertedThreat = source
      r.alertTimer = 18
      // Rebels and raiders initiate hostile combat; they must not trigger the
      // special civilian/guard self-defense thought bubble on the target.
      if (newNpcAttacker && !source.isRebel) {
        const attackerLabel = source.kind === 'commoner' ? '百姓' : source.kind === 'official' ? '官員' : source.kind === 'guard' ? '禁軍' : '叛民'
        this.showThought(r, `大膽！${attackerLabel}竟敢無故襲擊，接招！`, 4.2, 'thought', false)
        recordMemory(r.mind, `遭${attackerLabel}無故襲擊，準備自衛反擊`)
      }
    }
    this.emitWeaponHit(hitKind, r.group.position)
    const rawDef = 'kind' in r ? REBEL_DEFENSE : r.isRebel ? REBEL_DEFENSE : r.loadout.defense
    const defense = Math.max(0, rawDef - armorPierce)
    // 持槍禁軍以槍尖迎擊騎兵的衝鋒／坐騎，對真正騎馬的敵人額外造成
    // 3 點傷害。只有 guardClass=spearman 且目標具備馬匹 rig 才套用，
    // 不會影響持劍士兵、遠程士兵或步行盜匪。
    const spearVsMountedBonus =
      source?.kind === 'guard' &&
      source.guardClass === 'spearman' &&
      !('kind' in r) &&
      r.isNomad &&
      !!r.horseRig
        ? SPEAR_VS_MOUNTED_BONUS
        : 0
    const prev = r.hp
    r.hp = Math.max(0, r.hp - Math.max(1, damage + spearVsMountedBonus - defense))
    if (r.hp < prev) {
      if ('kind' in r) this.lowerCommonerMoodOnHit(r)
      r.hpBarT = HP_BAR_SHOW_SECONDS
      r.lastHp = r.hp
      this.updateHpBar(r.hpBar, r.hp, r.dying, r.hpBarT)
      this.spawnBloodSplash(r.group.position, hitKind)
    }
    // Critically wounded bandits sometimes panic and try to bolt back toward the south gate!
    if (!('kind' in r) && r.hp > 0 && r.hp <= 18 && !r.fleeing && Math.random() < 0.2) {
      r.fleeing = true
    }
    if (r.hp <= 0) {
      if ('kind' in r) this.killNpc(r)
      else this.killRaider(r)
    }
  }

  private hitGuard(
    npc: Npc,
    kind: CombatHit['kind'] = 'slash',
    attackPower = RAIDER_ATTACK,
    armorPierce = 0,
    source?: CombatTarget,
  ): void {
    if (npc.dead || npc.dying > 0 || npc.gone) return
    npc.inCombat = true
    const attacker = source ?? this.nearestRaider(npc.group.position)
    if (attacker) {
      const newNpcAttacker =
        'kind' in attacker && attacker !== npc && !npc.selfDefenseThoughtTargets.includes(attacker)
      npc.alertedThreat = attacker
      npc.alertTimer = 18
      if ('kind' in attacker && attacker !== npc) npc.selfDefenseThreat = attacker
      const attackerIsRebelOrRaider = !('kind' in attacker) || attacker.isRebel
      if (newNpcAttacker && !attackerIsRebelOrRaider && !npc.isRebel) {
        npc.selfDefenseThoughtTargets.push(attacker)
        const attackerLabel = attacker.kind === 'commoner' ? '百姓' : attacker.kind === 'official' ? '官員' : attacker.kind === 'guard' ? '禁軍' : '叛民'
        this.showThought(npc, `大膽！${attackerLabel}竟敢無故襲擊禁軍，接招！`, 4.2, 'thought', true)
        recordMemory(npc.mind, `遭${attackerLabel}無故襲擊，立即自衛反擊`)
      }
    }
    this.emitWeaponHit(kind, npc.group.position)
    const prev = npc.hp
    // Stack armor defense (+4/+2/+1) + active shield defense (+1 when not stowed for night torch); never double-count!
    const armorDef = npc.loadout ? npc.loadout.armorDefense : GUARD_DEFENSE
    const shieldActive = npc.guardClass === 'sword_shield' && (!npc.offWeapon || npc.offWeapon.visible)
    const shieldBonus = shieldActive ? (npc.loadout?.shieldDefense ?? 1) : 0
    const totalDefense = Math.max(0, armorDef + shieldBonus - armorPierce)
    npc.hp = Math.max(0, npc.hp - Math.max(1, attackPower - totalDefense))
    if (npc.hp < prev) {
      npc.hpBarT = HP_BAR_SHOW_SECONDS
      npc.lastHp = npc.hp
      this.updateHpBar(npc.hpBar, npc.hp, npc.dying, npc.hpBarT)
      this.spawnBloodSplash(npc.group.position, kind)
    }
    if (npc.hp <= 0) this.killNpc(npc)
  }

  /** Deals combat damage to a civilian commoner (defense 0) and triggers immediate self-preservation fleeing. */
  private hitCommoner(
    npc: Npc,
    attacker: Raider,
    damage = RAIDER_ATTACK,
    hitKind: 'arrow' | 'bolt' | 'slash' | 'spear' | 'melee' = 'slash',
  ): void {
    if (npc.dead || npc.dying > 0 || npc.gone) return
    this.stopProfessionWork(npc)
    npc.inCombat = true
    npc.reportGuard = null
    npc.spottedRaider = null
    this.emitWeaponHit(hitKind === 'arrow' || hitKind === 'bolt' ? 'melee' : hitKind, npc.group.position)
    const prev = npc.hp
    npc.hp = Math.max(0, npc.hp - Math.max(1, damage))
    if (npc.hp < prev) {
      this.lowerCommonerMoodOnHit(npc)
      npc.hpBarT = HP_BAR_SHOW_SECONDS
      npc.lastHp = npc.hp
      this.updateHpBar(npc.hpBar, npc.hp, npc.dying, npc.hpBarT)
      this.spawnBloodSplash(npc.group.position, hitKind)
    }
    if (npc.hp <= 0) {
      this.killNpc(npc)
    } else if (npc.commandMode === 'none' || this.clock >= npc.commandUntil) {
      const awayX = npc.group.position.x - attacker.group.position.x
      const awayZ = npc.group.position.z - attacker.group.position.z
      const len = Math.hypot(awayX, awayZ) || 1
      const fx = THREE.MathUtils.clamp(npc.group.position.x + (awayX / len) * 18, -WORLD_BOUND + 6, WORLD_BOUND - 6)
      const fz = THREE.MathUtils.clamp(npc.group.position.z + (awayZ / len) * 18, -WORLD_BOUND + 6, WORLD_BOUND - 6)
      npc.mind.goal.type = 'flee'
      npc.mind.goal.label = '遇賊襲擊，驚慌奔逃自保'
      npc.target.set(fx, 0, fz)
      npc.wait = 0
      this.showThought(npc, '救命啊！強盜殺人啦，快逃！', 3.6, 'thought', false)
    }
  }

  /**
   * Resolves a melee sword slash from the Emperor against EVERY living entity in the front cleave arc
   * (raiders, rebels, guards, commoners, and officials alike — nobody is immune to the Emperor's blade!).
   */
  applyEmperorSwordStrike(
    origin: THREE.Vector3,
    forward: THREE.Vector3,
    damage = EMPEROR_SWORD_DAMAGE,
  ): { hitCount: number; targets: string[] } {
    const fxLen = Math.hypot(forward.x, forward.z)
    const fwdX = fxLen > 1e-4 ? forward.x / fxLen : 0
    const fwdZ = fxLen > 1e-4 ? forward.z / fxLen : 1
    const hitTargets: string[] = []

    const inArc = (pos: THREE.Vector3): { hit: boolean; dirX: number; dirZ: number } => {
      const dx = pos.x - origin.x
      const dz = pos.z - origin.z
      const dy = Math.abs(pos.y - origin.y)
      if (dy > 2.4) return { hit: false, dirX: fwdX, dirZ: fwdZ }
      const dist = Math.hypot(dx, dz)
      if (dist > EMPEROR_SWORD_RANGE) return { hit: false, dirX: fwdX, dirZ: fwdZ }
      const dirX = dist > 1e-4 ? dx / dist : fwdX
      const dirZ = dist > 1e-4 ? dz / dist : fwdZ
      const dot = dirX * fwdX + dirZ * fwdZ
      if (dist > 1.3 && dot < 0.22) return { hit: false, dirX, dirZ }
      // Solid building walls still block melee swings from outside through brick walls.
      if (
        dist > 1.2 &&
        isProjectileBlockedByStructure(origin.x, origin.y + 1.2, origin.z, pos.x, pos.y + 1.2, pos.z)
      ) {
        return { hit: false, dirX, dirZ }
      }
      return { hit: true, dirX, dirZ }
    }

    const pushBack = (pos: THREE.Vector3, dirX: number, dirZ: number, amount: number) => {
      const next = stepGroundedPosition(pos.x, pos.y, pos.z, pos.x + dirX * amount, pos.z + dirZ * amount, 0.35)
      pos.set(next.x, next.y, next.z)
    }

    // 1. Raiders
    for (const r of this.raiders) {
      if (r.gone || r.dying > 0 || r.hp <= 0) continue
      const res = inArc(r.group.position)
      if (!res.hit) continue
      this.hitRaider(r, damage, 1, 'slash')
      if (r.hp > 0 && r.dying === 0) pushBack(r.group.position, res.dirX, res.dirZ, 0.55)
      hitTargets.push(r.isRebel ? '叛民' : '強盜')
    }

    // 2. All NPCs (guards, commoners, officials, and rebel citizens)
    for (const npc of this.npcs) {
      if (npc.dead || npc.gone || npc.dying > 0 || npc.hp <= 0) continue
      const res = inArc(npc.group.position)
      if (!res.hit) continue

      this.wakeUpFromSleep(npc)
      this.stopProfessionWork(npc)
      if (this.talker === npc) this.endTalk()

      if (npc.isRebel) {
        this.hitRaider(npc, damage, 1, 'slash')
      } else if (npc.kind === 'guard') {
        this.hitGuard(npc, 'slash', damage, 1)
      } else {
        npc.inCombat = true
        this.emitWeaponHit('slash', npc.group.position)
        const prev = npc.hp
        npc.hp = Math.max(0, npc.hp - Math.max(1, damage))
        if (npc.hp < prev) {
          this.lowerCommonerMoodOnHit(npc)
          npc.hpBarT = HP_BAR_SHOW_SECONDS
          npc.lastHp = npc.hp
          this.updateHpBar(npc.hpBar, npc.hp, npc.dying, npc.hpBarT)
          this.spawnBloodSplash(npc.group.position, 'slash')
        }
        if (npc.hp <= 0) {
          this.killNpc(npc)
        }
      }

      if (npc.hp > 0 && !npc.dead && npc.dying === 0) {
        pushBack(npc.group.position, res.dirX, res.dirZ, 0.48)
        // Soldiers, officials, and citizens alike form genuine personality-driven thoughts & memories
        // when cut by the Emperor, immediately surfaced in their overhead speech bubble!
        if (!npc.isRebel) {
          npc.emperorHitCount += 1
          npc.emperorHurtAt = this.clock
          npc.mood = THREE.MathUtils.clamp(npc.mood - (npc.kind === 'guard' ? 16 : 22), 0, 100)
          npc.mind.needs.fear = Math.min(100, npc.mind.needs.fear + 34)
          npc.mind.needs.grievance = Math.min(100, npc.mind.needs.grievance + 28)
          const reaction = craftEmperorSlashReaction(npc.kind, npc.persona, npc.hp, npc.emperorHitCount)
          npc.mind.rumor = reaction.rumor
          npc.mind.goal.label = reaction.goalLabel
          recordMemory(npc.mind, reaction.memory)
          this.showThought(npc, reaction.thought, 4.8, 'thought', false)
          const bMat = npc.bubble.material as THREE.SpriteMaterial
          bMat.opacity = 1
          npc.bubble.visible = true
          // Face the Emperor in shock/protest; non-guards panic and pull away.
          npc.group.rotation.y = Math.atan2(origin.x - npc.group.position.x, origin.z - npc.group.position.z)
          if ((npc.kind === 'commoner' || npc.kind === 'official') && (npc.commandMode === 'none' || this.clock >= npc.commandUntil)) {
            const fx = THREE.MathUtils.clamp(npc.group.position.x + res.dirX * 14, -WORLD_BOUND + 6, WORLD_BOUND - 6)
            const fz = THREE.MathUtils.clamp(npc.group.position.z + res.dirZ * 14, -WORLD_BOUND + 6, WORLD_BOUND - 6)
            npc.mind.goal.type = 'flee'
            npc.target.set(fx, 0, fz)
            npc.wait = 0
          }
        }
      }
      hitTargets.push(npc.name)
    }

    // 3. Closed South Gate can also be struck directly by the Emperor's sword.
    if (isSouthGateBlocking() && Math.abs(origin.x) <= 3.2 && Math.abs(origin.z - SOUTH_GATE_Z) <= EMPEROR_SWORD_RANGE + 0.6) {
      const towardGate = Math.sign(SOUTH_GATE_Z - origin.z) * fwdZ
      if (towardGate > 0.15) {
        this.hitSouthGate(damage, new THREE.Vector3(origin.x, origin.y + 1.2, SOUTH_GATE_Z), 'slash')
        hitTargets.push('皇宮大門')
      }
    }

    return { hitCount: hitTargets.length, targets: hitTargets }
  }

  private isThreatAlive(t: CombatTarget | null): t is CombatTarget {
    if (!t || !t.group?.position || t.group.parent !== this.group || t.gone || t.dying > 0 || t.hp <= 0) return false
    // A guard can be explicitly attacked by a living non-rebel NPC. Once that
    // guard records the attacker in alertedThreat, the attacker must remain a
    // valid combat target so the guard can actually strike back and reduce HP.
    if ('dead' in t) return !t.dead
    return true
  }

  /**
   * Distance-based perception LOD. This only spaces expensive threat scans;
   * movement, combat animation, and an already-known target continue every frame.
   * The stable phase prevents a whole crowd from scanning on the same frame.
   */
  private threatScanInterval(npc: Npc): number {
    const observer = this.emperorPos ?? this.listenerPos
    if (!observer) return 0.28 + npc.perceptionPhase * 0.12
    const dx = npc.group.position.x - observer.x
    const dz = npc.group.position.z - observer.z
    const distance = Math.hypot(dx, dz)
    if (distance <= 28) return 0.08 + npc.perceptionPhase * 0.05
    if (distance <= 72) return 0.22 + npc.perceptionPhase * 0.14
    return 0.55 + npc.perceptionPhase * 0.35
  }

  /** 只尋找守軍真正看見的強盜／叛民；未看見時維持警戒，不主動衝出追擊。 */
  private findDetectedThreatForGuard(guard: Npc, allowCloseGateContact = false): CombatTarget | null {
    const gx = guard.group.position.x
    const gy = guard.group.position.y
    const gz = guard.group.position.z
    const carryingTorch = this.isNight || this.lanternStrength > 0.72
    const onWallRanged = isWallTopRangedGuard(guard.guardClass, gy)
    const visionProfile = getGuardVisionProfile({
      unitClass: guard.guardClass,
      gy,
      isNight: this.isNight,
      carryingTorch,
    })

    if (this.isThreatAlive(guard.alertedThreat) && guard.alertTimer > 0) {
      // An already-known target does not need a full candidate scan. Ranged
      // guards still perform their authoritative LOS check later in fightStep.
      // Keeping the target alive here lets pursuit and melee continue smoothly
      // between staggered perception ticks.
      return guard.alertedThreat
    }
    guard.alertedThreat = null
    guard.reportedByCommoner = false

    if (this.clock < guard.perceptionAt) return null
    guard.perceptionAt = this.clock + this.threatScanInterval(guard)

    const broadCull = Math.max(34, Math.ceil(visionProfile.sightRange + 6))
    let best: CombatTarget | null = null
    let bestDist = Infinity

    const consider = (t: CombatTarget) => {
      if (!this.isThreatAlive(t)) return
      if (Math.abs(t.group.position.x - gx) > broadCull || Math.abs(t.group.position.z - gz) > broadCull) return
      const res = evaluateGuardDetection({
        gx,
        gz,
        gy,
        guardYaw: guard.group.rotation.y,
        tx: t.group.position.x,
        tz: t.group.position.z,
        ty: t.group.position.y,
        unitClass: guard.guardClass,
        isNight: this.isNight,
        carryingTorch,
        threatMakingCombatNoise: t.inCombat,
      })
      const score = onWallRanged
        ? res.distance
        : res.distance + Math.abs(t.group.position.y - guard.group.position.y) * 3.5
      // 自動追擊必須由前方視線觸發。聽見戰鬥聲只保留警戒姿態，
      // 不直接把未知位置的敵人當成可追擊目標。
      const closeGateContact = allowCloseGateContact && res.via === 'hearing' && res.distance <= 3.2
      if ((res.via === 'sight' || closeGateContact) && score < bestDist) {
        best = t
        bestDist = score
      }
    }
    const threatCount = this.threatSpatialGrid.query(gx, gz, broadCull)
    for (let threatIndex = 0; threatIndex < threatCount; threatIndex += 1) {
      consider(this.threatSpatialGrid.getItem(this.threatSpatialGrid.getQueryIndex(threatIndex)))
    }

    let found = best as CombatTarget | null
    if (found) {
      guard.alertedThreat = found
      guard.alertTimer = onWallRanged ? 18 : 24
      const allyCount = this.npcSpatialGrid.query(gx, gz, 9)
      for (let allyIndex = 0; allyIndex < allyCount; allyIndex += 1) {
        const ally = this.npcSpatialGrid.getItem(this.npcSpatialGrid.getQueryIndex(allyIndex))
        if (ally === guard || ally.kind !== 'guard' || ally.dead || ally.dying > 0 || ally.gone) continue
        if (ally.alertedThreat && this.isThreatAlive(ally.alertedThreat)) continue
        const d = Math.hypot(ally.group.position.x - gx, ally.group.position.z - gz)
        if (d <= 9) {
          const allyProfile = getGuardVisionProfile({
            unitClass: ally.guardClass,
            gy: ally.group.position.y,
            isNight: this.isNight,
            carryingTorch,
          })
          const allyThreatDist = Math.hypot(
            found.group.position.x - ally.group.position.x,
            found.group.position.z - ally.group.position.z,
          )
          if (allyThreatDist > allyProfile.sightRange + 4) continue
          if (
            !isRangedSightBlocked(
              ally.group.position.x,
              ally.group.position.y + 1.35,
              ally.group.position.z,
              found.group.position.x,
              found.group.position.y + 1.35,
              found.group.position.z,
            )
          ) {
            ally.alertedThreat = found
            ally.alertTimer = 14
          }
        }
      }
    }
    return found
  }

  /** Finds a hostile bandit/rebel within a commoner's own vision cone or hearing range. */
  private findDetectedThreatForCommoner(npc: Npc): CombatTarget | null {
    const cx = npc.group.position.x
    const cy = npc.group.position.y
    const cz = npc.group.position.z
    let best: CombatTarget | null = null
    let bestDist = Infinity
    const consider = (t: CombatTarget) => {
      if (!this.isThreatAlive(t)) return
      if (Math.abs(t.group.position.x - cx) > 34 || Math.abs(t.group.position.z - cz) > 34) return
      const res = evaluateCommonerDetection({
        cx,
        cz,
        cy,
        yaw: npc.group.rotation.y,
        tx: t.group.position.x,
        tz: t.group.position.z,
        ty: t.group.position.y,
        isNight: this.isNight,
        threatMakingCombatNoise: t.inCombat,
      })
      if (res.detected && res.distance < bestDist) {
        best = t
        bestDist = res.distance
      }
    }
    const threatCount = this.threatSpatialGrid.query(cx, cz, 34)
    for (let threatIndex = 0; threatIndex < threatCount; threatIndex += 1) {
      consider(this.threatSpatialGrid.getItem(this.threatSpatialGrid.getQueryIndex(threatIndex)))
    }
    return best
  }

  /** Resolves an Emperor-ordered combat target (raider, rebel, specific named NPC, or nearest NPC by role). */
  private pickOrderedAttackTarget(
    attacker: Npc,
    scope: 'raider' | 'guard' | 'commoner' | 'official' | 'nearest' | 'named',
    query?: string,
  ): CombatTarget | null {
    const pos = attacker.group.position
    if (scope === 'raider') {
      return this.nearestRaider(pos)
    }
    if (scope === 'named' && query) {
      const named = this.npcs.find(
        o =>
          o !== attacker &&
          !o.dead &&
          o.dying === 0 &&
          !o.gone &&
          (o.name.includes(query) || o.title.includes(query)),
      )
      if (named) return named
    }
    if (scope === 'nearest') {
      const r = this.nearestRaider(pos)
      if (r && r.group.position.distanceTo(pos) <= 22) return r
    }
    let best: Npc | null = null
    let bestD = Infinity
    for (const o of this.npcs) {
      if (o === attacker || o.dead || o.dying > 0 || o.gone) continue
      if (scope === 'guard' && o.kind !== 'guard') continue
      if (scope === 'commoner' && o.kind !== 'commoner') continue
      if (scope === 'official' && o.kind !== 'official') continue
      const d = o.group.position.distanceTo(pos)
      if (d < bestD) {
        bestD = d
        best = o
      }
    }
    return best ?? this.nearestRaider(pos)
  }

  private nearestGuard(pos: THREE.Vector3): Npc | null {
    let best: Npc | null = null
    let bestDist = Infinity
    const consider = (npc: Npc): void => {
      if (npc.kind !== 'guard' || npc.dead || npc.dying > 0 || npc.gone || npc.hp <= 0) return
      // Strongly prioritize guards on the same elevation (courtyard vs 7.45m city wall) so melee fighters actually reach each other!
      const score =
        Math.hypot(npc.group.position.x - pos.x, npc.group.position.z - pos.z) +
        Math.abs(npc.group.position.y - pos.y) * 4.5
      if (score < bestDist) {
        best = npc
        bestDist = score
      }
    }
    // 多數威脅回報都發生在近距離，先查詢有界鄰域；只有附近沒有守衛時，
    // 才保留原本的全域行為以維持遠距離警報正確性。
    const candidateCount = this.npcSpatialGrid.query(pos.x, pos.z, 28)
    for (let candidateIndex = 0; candidateIndex < candidateCount; candidateIndex += 1) {
      consider(this.npcSpatialGrid.getItem(this.npcSpatialGrid.getQueryIndex(candidateIndex)))
    }
    if (best) return best
    for (const npc of this.npcs) {
      consider(npc)
    }
    return best
  }

  /** Existing commoners remain in their original place and attack as rebels. */
  private rebelFightStep(npc: Npc, dt: number): boolean {
    const target = this.nearestGuard(npc.group.position)
    const insideImperialCity =
      Math.abs(npc.group.position.x) < 25.5 &&
      npc.group.position.z > -25.0 &&
      npc.group.position.z < SOUTH_GATE_Z - 0.1
    const distToGuard = target
      ? Math.hypot(target.group.position.x - npc.group.position.x, target.group.position.z - npc.group.position.z)
      : Infinity
    // Inner rebels with no nearby guard intercepting storm straight into the Imperial Palace and attack it!
    if (insideImperialCity && (!target || distToGuard > 11.5)) {
      if (this.stepAttackPalace(npc, dt, true)) return true
    }
    if (!target) return false
    // Outer rebels blocked by a closed South Gate besiege and hack at the gate until it breaks!
    if (
      isSouthGateBlocking() &&
      npc.group.position.z >= SOUTH_GATE_Z - 0.1 &&
      (target.group.position.z < SOUTH_GATE_Z - 0.25 || target.group.position.y > 2.4)
    ) {
      return this.stepSiegeOuterGate(npc, 'south', dt, true)
    }
    npc.inCombat = true
    const dy = Math.abs(target.group.position.y - npc.group.position.y)
    const dx = target.group.position.x - npc.group.position.x
    const dz = target.group.position.z - npc.group.position.z
    const dist = Math.hypot(dx, dz) || 0.001
    // Alert the targeted guard once the rebel closes in so both sides genuinely clash!
    if (dist < 10 && dy < 2.5 && (!target.alertedThreat || !this.isThreatAlive(target.alertedThreat))) {
      target.alertedThreat = npc
      target.alertTimer = 18
    }
    if (dist > 1.55 || dy > 2.0) {
      // CRITICAL: ALWAYS navigate via stepToward so rebels obey walls/stairs and NEVER float off the city wall into mid-air!
      const mv = this.stepToward(
        npc.group.position,
        target.group.position,
        2.35 * dt,
        this.combatNavigationKey(target),
      )
      const yaw = Math.atan2(mv.moved ? mv.dx : dx, mv.moved ? mv.dz : dz)
      let delta = yaw - npc.group.rotation.y
      delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      npc.group.rotation.y += delta * Math.min(1, dt * 8)
      // Combat anti-stuck watchdog for rebels
      const netProg = Math.hypot(npc.group.position.x - npc.lastPos.x, npc.group.position.z - npc.lastPos.z)
      if (netProg >= 0.35) {
        npc.stuckT = 0
        npc.lastPos.copy(npc.group.position)
      } else {
        npc.stuckT += dt
        if (npc.stuckT >= 2.0) this.rescueStuckNpc(npc, true)
      }
      npc.phase += dt * 8
      const swing = Math.sin(npc.phase) * 0.65
      npc.arms[0].rotation.x = -0.4 + swing
      npc.arms[1].rotation.x = -0.4 - swing
      npc.arms[0].rotation.z = 0.08
      npc.arms[1].rotation.z = -0.08
      if (npc.rebelWeaponMesh) npc.rebelWeaponMesh.rotation.x = 1.15
      npc.legs[0].rotation.x = -swing * 0.75
      npc.legs[1].rotation.x = swing * 0.75
      npc.body.rotation.x = 0.08
      npc.body.rotation.y = 0
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
    } else {
      target.inCombat = true
      npc.stuckT = 0
      npc.lastPos.copy(npc.group.position)
      const yaw = Math.atan2(dx, dz)
      let delta = yaw - npc.group.rotation.y
      delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      npc.group.rotation.y += delta * Math.min(1, dt * 10)
      npc.attackT += dt
      npc.phase += dt * 10
      if (npc.attackT >= 0.9) {
        npc.attackT = 0
        const atk = BASE_NPC_ATTACK + npc.rebelWeaponBonus
        const hitKind = npc.rebelWeaponKind === 'cleaver' ? 'slash' : 'melee'
        this.hitGuard(target, hitKind, atk, 0, npc)
      }
      // Pronounced two-handed swinging/punching motion for rebel commoners.
      const k = npc.attackT / 0.9
      if (k < 0.34) {
        // Wind up right arm high overhead while bracing with left hand.
        const t = k / 0.34
        npc.arms[1].rotation.x = -0.45 - 1.75 * t
        npc.arms[1].rotation.z = -0.42 * t
        if (npc.rebelWeaponMesh) npc.rebelWeaponMesh.rotation.x = 1.15 + 0.25 * t
        npc.arms[0].rotation.x = -0.65
        npc.arms[0].rotation.z = 0.16
        npc.body.rotation.x = -0.08 * t
        npc.body.rotation.y = -0.32 * t
      } else if (k < 0.68) {
        // Big forward sweeping slap/punch or full outward cleaver/club chop across the opponent!
        const t = (k - 0.34) / 0.34
        const e = 1 - Math.pow(1 - t, 3)
        npc.arms[1].rotation.x = -2.2 + 1.95 * t
        npc.arms[1].rotation.z = -0.42 + 0.78 * t
        if (npc.rebelWeaponMesh) npc.rebelWeaponMesh.rotation.x = 1.4 + 1.62 * e
        npc.arms[0].rotation.x = -0.65 - 0.85 * t
        npc.arms[0].rotation.z = 0.16 + 0.18 * t
        npc.body.rotation.x = -0.08 + 0.26 * t
        npc.body.rotation.y = -0.32 + 0.76 * e
      } else {
        // Follow-through left-hand cross swing while right hand recovers.
        const t = (k - 0.68) / 0.32
        npc.arms[0].rotation.x = -1.5 + 1.25 * t
        npc.arms[0].rotation.z = 0.34 - 0.52 * t
        npc.arms[1].rotation.x = -0.25 - 0.2 * t
        npc.arms[1].rotation.z = 0.36 * (1 - t)
        if (npc.rebelWeaponMesh) npc.rebelWeaponMesh.rotation.x = 3.02 - 1.87 * t
        npc.body.rotation.x = 0.18 * (1 - t)
        npc.body.rotation.y = 0.44 * (1 - t)
      }
      npc.legs[0].rotation.x = Math.sin(k * Math.PI * 2) * 0.24
      npc.legs[1].rotation.x = -Math.sin(k * Math.PI * 2) * 0.24
      npc.body.position.y = Math.sin(k * Math.PI) * 0.03
    }
    return true
  }

  private updateNpcVitals(dt: number, viewPos?: THREE.Vector3): void {
    for (const npc of this.npcs) {
      if (npc.gone) continue
      const dx = viewPos ? npc.group.position.x - viewPos.x : 0
      const dz = viewPos ? npc.group.position.z - viewPos.z : 0
      const nearVisualRange = !viewPos || dx * dx + dz * dz <= 52 * 52
      if (npc.dead || npc.dying > 0) {
        npc.hpBarT = Math.max(0, npc.hpBarT - dt)
        if (npc.visualActive && nearVisualRange) this.updateHpBar(npc.hpBar, 0, npc.dying, npc.hpBarT)
        continue
      }
      const fighting = this.raiding || npc.inCombat
      let changed = npc.hp !== npc.lastHp
      if (fighting) {
        // Strictly no HP regeneration for any NPC while fighting is active.
        npc.regenT = 0
      } else if (npc.hp < MAX_HP) {
        npc.regenT += dt
        if (npc.regenT >= 1) {
          const prev = npc.hp
          npc.hp = Math.min(MAX_HP, npc.hp + 5 * Math.floor(npc.regenT))
          npc.regenT %= 1
          if (npc.hp !== prev) changed = true
        }
      } else {
        npc.regenT = 0
      }
      if (changed) {
        npc.hpBarT = HP_BAR_SHOW_SECONDS
        npc.lastHp = npc.hp
      } else if (npc.hpBarT > 0) {
        npc.hpBarT = Math.max(0, npc.hpBarT - dt)
      }
      if (npc.visualActive && nearVisualRange) this.updateHpBar(npc.hpBar, npc.hp, 0, npc.hpBarT)
      // 遠距離只保留邏輯代理；不可在這裡重新遍歷身體、盔甲與四肢材質。
      if (npc.visualActive) this.restoreLivingCharacterVisibility(npc.group, npc.body)
    }
  }

  private updateRaiderVitals(dt: number): void {
    for (const raider of this.raiders) {
      if (raider.gone) continue
      if (raider.dying > 0) {
        raider.hpBarT = Math.max(0, raider.hpBarT - dt)
        this.updateHpBar(raider.hpBar, 0, raider.dying, raider.hpBarT)
        continue
      }
      const fighting = this.raiding || raider.inCombat
      let changed = raider.hp !== raider.lastHp
      if (fighting) {
        raider.regenT = 0
      } else if (raider.hp < MAX_HP) {
        raider.regenT += dt
        if (raider.regenT >= 1) {
          const prev = raider.hp
          raider.hp = Math.min(MAX_HP, raider.hp + 5 * Math.floor(raider.regenT))
          raider.regenT %= 1
          if (raider.hp !== prev) changed = true
        }
      } else {
        raider.regenT = 0
      }
      if (changed) {
        raider.hpBarT = HP_BAR_SHOW_SECONDS
        raider.lastHp = raider.hp
      } else if (raider.hpBarT > 0) {
        raider.hpBarT = Math.max(0, raider.hpBarT - dt)
      }
      this.updateHpBar(raider.hpBar, raider.hp, 0, raider.hpBarT)
      this.restoreLivingCharacterVisibility(raider.group, raider.horseRig?.root ?? raider.body)
    }
  }

  /** Restores only the living character visual, never HUD sprites attached to its root. */
  private restoreLivingCharacterVisibility(root: THREE.Group, visualRoot: THREE.Object3D): void {
    // Called for every living actor every frame. In normal play the character is
    // already visible and opaque, so traversing all face, armour and limb meshes
    // here is pure CPU overhead. Only restore the hierarchy when it was hidden.
    if (root.visible && visualRoot.visible) return
    root.visible = true
    visualRoot.visible = true
    visualRoot.traverse(obj => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh) return
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const material of materials) {
        if (material && material.opacity < 1) {
          material.opacity = 1
          material.needsUpdate = true
        }
      }
    })
  }

  private faceHpBars(viewPos: THREE.Vector3 | undefined, dt: number): void {
    if (!viewPos) return
    // HP bars are short-lived and only render after damage/healing. Keep them
    // restricted to nearby actors so distant crowds do not fill the view.
    // A 10 Hz refresh is visually identical and keeps billboard work bounded.
    this.hpBarFaceT -= dt
    if (this.hpBarFaceT > 0) return
    this.hpBarFaceT = 0.1
    const maxDistSq = HP_BAR_DISPLAY_DISTANCE * HP_BAR_DISPLAY_DISTANCE
    for (const npc of this.npcs) {
      if (!npc.visualActive) {
        npc.hpBar.visible = false
        continue
      }
      const dx = npc.group.position.x - viewPos.x
      const dz = npc.group.position.z - viewPos.z
      const inRange = dx * dx + dz * dz <= maxDistSq
      const canShow = npc.hpBarT > 0 && (npc.dying === 0 || npc.dying < DEATH_HP_BAR_HIDE)
      npc.hpBar.visible = canShow && inRange
      if (npc.hpBar.visible) npc.hpBar.lookAt(viewPos.x, viewPos.y, viewPos.z)
    }
    for (const raider of this.raiders) {
      if (!raider.group?.position) continue
      const dx = raider.group.position.x - viewPos.x
      const dz = raider.group.position.z - viewPos.z
      const inRange = dx * dx + dz * dz <= maxDistSq
      const canShow = raider.hpBarT > 0 && (raider.dying === 0 || raider.dying < DEATH_HP_BAR_HIDE)
      raider.hpBar.visible = canShow && inRange
      if (raider.hpBar.visible) raider.hpBar.lookAt(viewPos.x, viewPos.y, viewPos.z)
    }
  }

  /** Guards break off their patrol and go at the bandits with the spear. */
  private applyGuardIdlePose(npc: Npc, walking: boolean, swing: number, dt = 0, wantDrawn = false, twoHandedSpear = false): void {
    npc.shieldBlock = false
    npc.meleeMode = false
    const cls = npc.guardClass ?? 'spearman'
    const holdingTorch = !!(npc.torch && npc.torch.root.visible)
    if (stepSideSwordHolster(npc, npc.sideSwordHolster, false, dt, walking, swing, holdingTorch)) {
      return
    }
    if (stepBackWeaponHolster(cls, npc, npc.weaponHolster, wantDrawn, dt, walking, swing, holdingTorch)) {
      return
    }
    applyWeaponIdlePose(cls, npc, walking, swing, holdingTorch, twoHandedSpear)
  }

  /** 外圍城牆守軍只在看見城外敵人且靠近火炮時，才有機率接管火炮。 */
  private stepOuterCannon(npc: Npc, target: CombatTarget, dt: number): boolean {
    const pos = npc.group.position
    if (pos.y < WALL_RANGED_ELEVATION_Y - 0.65 || Math.max(Math.abs(pos.x), Math.abs(pos.z)) < 102) return false
    if (Math.max(Math.abs(target.group.position.x), Math.abs(target.group.position.z)) < CANNON_OUTSIDE_DISTANCE) return false
    const cannon = CANNON_POSITIONS.reduce((best, candidate) => {
      const d = Math.hypot(candidate.x - pos.x, candidate.z - pos.z)
      return d < best.distance ? { candidate, distance: d } : best
    }, { candidate: CANNON_POSITIONS[0]!, distance: Infinity })
    if (cannon.distance > CANNON_NEARBY_DISTANCE) return false
    if (isRangedSightBlocked(cannon.candidate.x, cannon.candidate.y, cannon.candidate.z, target.group.position.x, target.group.position.y + 1.0, target.group.position.z)) return false
    const occupied = this.cannonOperator.get(cannon.candidate.side)
    if (occupied && occupied.until > this.clock && occupied.npc !== npc) return false
    const until = occupied?.npc === npc ? occupied.until : 0
    if (until <= this.clock) {
      if (Math.random() >= CANNON_ASSIGN_CHANCE_PER_SECOND * dt) return false
      this.cannonOperator.set(cannon.candidate.side, { npc, until: this.clock + CANNON_OPERATOR_HOLD })
    }
    if (cannon.distance > 1.5) {
      npc.mind.goal.label = `前往外圍${cannon.candidate.side}門火炮`
      npc.mind.goal.reason = '在外圍城牆看見城外敵人，前往附近炮位接管火炮'
      const move = this.stepToward(pos, new THREE.Vector3(cannon.candidate.x, pos.y, cannon.candidate.z), Math.min(3.2, npc.speed) * dt, `cannon:${cannon.candidate.side}`)
      if (move.moved) {
        npc.phase += dt * 8
        const swing = Math.sin(npc.phase) * 0.45
        npc.legs[0].rotation.x = -swing * 0.8
        npc.legs[1].rotation.x = swing * 0.8
        npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
        npc.group.rotation.y = Math.atan2(move.dx, move.dz)
      }
      this.applyGuardIdlePose(npc, true, Math.sin(npc.phase) * 0.45, dt, false)
      return true
    }
    const nextFire = this.cannonCooldown.get(npc) ?? 0
    if (this.clock >= nextFire) {
      this.cannonCooldown.set(npc, this.clock + CANNON_FIRE_COOLDOWN)
      this.spawnCannonProjectile(cannon.candidate, target)
    }
    npc.mind.goal.label = `操作外圍${cannon.candidate.side}門火炮`
    npc.mind.goal.reason = '已到達炮位，瞄準並射擊城外敵人'
    const dx = target.group.position.x - pos.x
    const dz = target.group.position.z - pos.z
    const yaw = Math.atan2(dx, dz)
    const turn = Math.atan2(Math.sin(yaw - npc.group.rotation.y), Math.cos(yaw - npc.group.rotation.y))
    npc.group.rotation.y += turn * Math.min(1, dt * 7)
    this.applyGuardIdlePose(npc, false, 0, dt, false)
    return true
  }

  /** 實心砲彈命中後對小半徑內的強盜與叛民造成一次範圍傷害。 */
  private applyCannonballAreaDamage(center: THREE.Vector3, projectile: Projectile): void {
    const radiusSq = CANNONBALL_AOE_RADIUS * CANNONBALL_AOE_RADIUS
    const hitTarget = (target: CombatTarget): void => {
      if (!target?.group?.position || target.gone || target.dying > 0 || ('dead' in target && target.dead)) return
      const dx = target.group.position.x - center.x
      const dz = target.group.position.z - center.z
      if (dx * dx + dz * dz > radiusSq || Math.abs(target.group.position.y - center.y) > 2.4) return
      this.hitRaider(target, projectile.damage, projectile.armorPierce, 'melee')
    }
    for (const raider of this.raiders) hitTarget(raider)
    for (const rebel of this.rebelNpcs) hitTarget(rebel)
  }

  private spawnCannonProjectile(cannon: { side: OuterGateSide; x: number; y: number; z: number }, target: CombatTarget): void {
    const projectile = this.acquireProjectile('cannonball')
    const targetPosition = target?.group?.position
    if (!projectile || !targetPosition) return
    const muzzleX = cannon.side === 'east' ? 1 : cannon.side === 'west' ? -1 : 0
    const muzzleZ = cannon.side === 'south' ? 1 : cannon.side === 'north' ? -1 : 0
    const start = this.projectileStart.set(
      cannon.x + muzzleX * CANNON_MUZZLE_OFFSET,
      cannon.y,
      cannon.z + muzzleZ * CANNON_MUZZLE_OFFSET,
    )
    const end = this.projectileEnd.copy(targetPosition)
    end.y += 1.0
    const speed = 34
    const gravity = 8.8
    const horiz = Math.hypot(end.x - start.x, end.z - start.z) || 0.01
    const flight = Math.max(0.08, horiz / speed)
    let vxTarget = 0
    let vzTarget = 0
    let targetSpeed = 0
    if ('velX' in target) {
      vxTarget = target.velX
      vzTarget = target.velZ
      targetSpeed = Math.hypot(vxTarget, vzTarget)
    } else if ('isNomad' in target && target.isNomad) {
      targetSpeed = Math.max(0, target.moveSpeed)
      vxTarget = Math.sin(target.group.rotation.y) * targetSpeed
      vzTarget = Math.cos(target.group.rotation.y) * targetSpeed
    }
    // 多數砲彈瞄準目前位置；較小分支會依水平速度預瞄移動中的敵人。
    if (targetSpeed > RANGED_PREDICTIVE_AIM_MIN_SPEED && Math.random() < 0.42) {
      end.x += THREE.MathUtils.clamp(vxTarget * flight * 0.9, -7, 7)
      end.z += THREE.MathUtils.clamp(vzTarget * flight * 0.9, -7, 7)
    }
    const dx = end.x - start.x
    const dz = end.z - start.z
    const distance = Math.hypot(dx, dz) || 0.01
    projectile.kind = 'cannonball'
    projectile.faction = 'guard'
    projectile.shooterRaider = null
    projectile.pos.copy(start)
    projectile.vel.set((dx / distance) * speed, (end.y - start.y + 0.5 * gravity * flight * flight) / flight, (dz / distance) * speed)
    projectile.gravity = gravity
    projectile.damage = CANNONBALL_DAMAGE
    projectile.armorPierce = 3
    projectile.target = target
    projectile.age = 0
    projectile.done = false
    projectile.mesh.visible = true
    projectile.mesh.position.copy(start)
    projectile.mesh.lookAt(start.x + projectile.vel.x, start.y + projectile.vel.y, start.z + projectile.vel.z)
    this.triggerCannonFireEffect(cannon)
    this.onCannonFire?.({ position: start.clone(), side: cannon.side, target })
  }

  private spawnProjectile(
    shooter: CombatTarget,
    target: CombatTarget,
    kind: 'arrow' | 'bolt',
    damage: number,
    armorPierce: number,
    faction: 'guard' | 'raider' = 'guard',
  ): void {
    // A target can be killed/removed between target selection and the attack tick.
    // Treat that frame as a cancelled shot instead of dereferencing a cleared group.
    const shooterPosition = shooter?.group?.position ?? null
    const targetPosition = target?.group?.position ?? null
    if (!shooterPosition || !targetPosition) return
    const projectile = this.acquireProjectile(kind)
    if (!projectile) return
    const start = this.projectileStart.copy(shooterPosition)
    const mountedBoost = 'isNomad' in shooter && shooter.isNomad ? 0.82 : 0
    start.y = shooterPosition.y + 1.24 + mountedBoost
    const end = this.projectileEnd.copy(targetPosition)
    end.y = targetPosition.y + 1.02
    const fromWallTop = shooterPosition.y >= WALL_RANGED_ELEVATION_Y
    // Wall-top archers lean over the crenellations so plunging arrows aimed right beneath the walls/South Gate
    // launch cleanly outside the stone parapet face instead of colliding with the wall under their boots!
    if (fromWallTop && targetPosition.y < WALL_RANGED_ELEVATION_Y - 1.5) {
      if (start.z >= 24.4 && start.z <= 29.4) {
        if (end.z > start.z + 0.2) start.z = Math.max(start.z, 29.48)
        else if (end.z < start.z - 0.2) start.z = Math.min(start.z, 24.72)
      } else if (start.z <= -24.4 && start.z >= -29.4) {
        if (end.z < start.z - 0.2) start.z = Math.min(start.z, -29.48)
        else if (end.z > start.z + 0.2) start.z = Math.max(start.z, -24.72)
      } else if (start.x <= -24.4 && start.x >= -29.4) {
        if (end.x < start.x - 0.2) start.x = Math.min(start.x, -29.48)
        else if (end.x > start.x + 0.2) start.x = Math.max(start.x, -24.72)
      } else if (start.x >= 24.4 && start.x <= 29.4) {
        if (end.x > start.x + 0.2) start.x = Math.max(start.x, 29.48)
        else if (end.x < start.x - 0.2) start.x = Math.min(start.x, 24.72)
      }
    }
    const isMountedNomad = 'isNomad' in shooter && shooter.isNomad
    const speed = fromWallTop
      ? kind === 'bolt'
        ? 28
        : 23
      : kind === 'bolt'
        ? 22
        : isMountedNomad
          ? 21
          : 16
    const rawHoriz = Math.hypot(end.x - start.x, end.z - start.z) || 0.01
    const estFlight = Math.max(0.08, rawHoriz / speed)
    // Occasionally lead a genuinely moving target instead of always tracking its current position.
    // Mounted nomads do not use the ordinary NPC velocity fields, so derive their horizontal velocity
    // from the horse's current heading and measured gallop speed. Without this branch, horse targets
    // were always aimed at their old position and arrows/bolts visibly trailed behind them.
    const targetIsMountedNomad = 'isNomad' in target && target.isNomad
    let targetVelX = 0
    let targetVelZ = 0
    let targetSpeed = 0
    if ('velX' in target) {
      targetVelX = target.velX
      targetVelZ = target.velZ
      targetSpeed = Math.hypot(targetVelX, targetVelZ)
    } else if (targetIsMountedNomad) {
      targetSpeed = Math.max(0, target.moveSpeed)
      targetVelX = Math.sin(target.group.rotation.y) * targetSpeed
      targetVelZ = Math.cos(target.group.rotation.y) * targetSpeed
    }
    const chance = targetIsMountedNomad ? 0.82 : isMountedNomad ? 0.68 : fromWallTop ? 0.58 : RANGED_PREDICTIVE_AIM_CHANCE
    if (targetSpeed >= RANGED_PREDICTIVE_AIM_MIN_SPEED && Math.random() < chance) {
      const leadFactor = targetIsMountedNomad ? 0.94 : isMountedNomad ? 0.82 : fromWallTop ? 0.72 : 0.62
      let interceptFlight = estFlight
      // Re-estimate flight time after leading once, then refine it again for fast horse targets.
      for (let i = 0; i < (targetIsMountedNomad ? 2 : 1); i += 1) {
        const projectedX = targetPosition.x + targetVelX * interceptFlight * leadFactor
        const projectedZ = targetPosition.z + targetVelZ * interceptFlight * leadFactor
        interceptFlight = Math.max(0.08, Math.hypot(projectedX - start.x, projectedZ - start.z) / speed)
      }
      const maxLead = targetIsMountedNomad ? 9.0 : 4.5
      end.x += THREE.MathUtils.clamp(targetVelX * interceptFlight * leadFactor, -maxLead, maxLead)
      end.z += THREE.MathUtils.clamp(targetVelZ * interceptFlight * leadFactor, -maxLead, maxLead)
    }
    const dx = end.x - start.x
    const dz = end.z - start.z
    const horiz = Math.hypot(dx, dz) || 0.01
    const gravity = kind === 'bolt' ? 1.8 : fromWallTop ? 9.5 : 11.0
    const flightTime = Math.max(0.08, horiz / speed)
    const vx = (dx / horiz) * speed
    const vz = (dz / horiz) * speed
    const vy = (end.y - start.y + 0.5 * gravity * flightTime * flightTime) / flightTime
    const vel = this.projectileVelocity.set(vx, vy, vz)
    projectile.kind = kind
    projectile.faction = faction
    projectile.shooterRaider = faction === 'raider' && !('kind' in shooter) ? shooter : null
    projectile.pos.copy(start)
    projectile.vel.copy(vel)
    projectile.gravity = gravity
    projectile.damage = damage
    projectile.armorPierce = armorPierce
    projectile.target = target
    projectile.age = 0
    projectile.done = false
    projectile.mesh.visible = true
    projectile.mesh.position.copy(start)
    projectile.mesh.lookAt(start.x + vel.x, start.y + vel.y, start.z + vel.z)
  }

  private updateProjectiles(dt: number): void {
    if (!this.activeProjectileCount) return
    for (const p of this.projectiles) {
      if (!p.active || p.done) continue
      // A raid reset can race with the render loop and leave a partially-cleared
      // projectile in the current frame. Drop it instead of reading null.x.
      if (!p.pos || !p.vel || !p.mesh || !p.mesh.position) {
        this.releaseProjectile(p)
        continue
      }
      const prevX = p.pos.x
      const prevY = p.pos.y
      const prevZ = p.pos.z
      p.age += dt
      p.vel.y -= p.gravity * dt
      p.pos.addScaledVector(p.vel, dt)
      p.mesh.position.copy(p.pos)
      p.mesh.lookAt(p.pos.x + p.vel.x, p.pos.y + p.vel.y, p.pos.z + p.vel.z)

      // Solid Outer Town building walls, doorway transoms, roofs & Palace City Walls strictly stop arrows and bolts!
      if (isProjectileBlockedByStructure(prevX, prevY, prevZ, p.pos.x, p.pos.y, p.pos.z)) {
        // Hostile arrows/bolts slamming into the closed South Gate damage the gate!
        if (
          p.faction === 'raider' &&
          isSouthGateBlocking() &&
          p.pos.x >= SOUTH_GATE_COLLIDER.minX - 0.35 &&
          p.pos.x <= SOUTH_GATE_COLLIDER.maxX + 0.35 &&
          p.pos.y <= SOUTH_GATE_HEIGHT + 0.25 &&
          Math.min(prevZ, p.pos.z) <= SOUTH_GATE_COLLIDER.maxZ + 0.35 &&
          Math.max(prevZ, p.pos.z) >= SOUTH_GATE_COLLIDER.minZ - 0.35
        ) {
          this.hitSouthGate(p.damage, p.pos, p.kind === 'cannonball' ? 'bolt' : p.kind)
        }
        this.releaseProjectile(p)
        continue
      }

      const segDx = p.pos.x - prevX
      const segDy = p.pos.y - prevY
      const segDz = p.pos.z - prevZ
      const segLenSq = segDx * segDx + segDz * segDz
      const hitsTarget = (tx: number, ty: number, tz: number): boolean => {
        const t =
          segLenSq > 1e-6
            ? THREE.MathUtils.clamp(((tx - prevX) * segDx + (tz - prevZ) * segDz) / segLenSq, 0, 1)
            : 1
        const cx = prevX + segDx * t
        const cy = prevY + segDy * t
        const cz = prevZ + segDz * t
        const radius = p.kind === 'cannonball' ? 1.2 : 0.92
        const height = p.kind === 'cannonball' ? 1.55 : 1.35
        return Math.hypot(tx - cx, tz - cz) < radius && Math.abs(cy - (ty + 1.0)) < height
      }

      if (p.faction === 'guard') {
        // Check direct hit on intended target or any living raider/rebel along path.
        const candidates: CombatTarget[] = [...(p.target ? [p.target] : []), ...this.raiders, ...this.rebelNpcs]
        for (const c of candidates) {
          if (!c?.group?.position || c.group.parent !== this.group) continue
          if (c.gone || c.dying > 0 || ('dead' in c && c.dead)) continue
          if ('kind' in c && !c.isRebel) continue
          if (hitsTarget(c.group.position.x, c.group.position.y, c.group.position.z)) {
            if (p.kind === 'cannonball') this.applyCannonballAreaDamage(c.group.position, p)
            else this.hitRaider(c, p.damage, p.armorPierce, p.kind === 'bolt' ? 'spear' : 'melee')
            p.done = true
            break
          }
        }
      } else {
        // Raider arrows / crossbow bolts strike guards and non-rebel citizens!
        const targetNpc = p.target?.group?.position && 'kind' in p.target ? [p.target] : []
        const candidates: Npc[] = [...targetNpc, ...this.npcs]
        for (const c of candidates) {
          if (!c?.group?.position || c.group.parent !== this.group) continue
          if (c.gone || c.dead || c.dying > 0 || c.isRebel) continue
          if (hitsTarget(c.group.position.x, c.group.position.y, c.group.position.z)) {
            if (c.kind === 'guard') {
              this.hitGuard(c, p.kind === 'bolt' ? 'spear' : 'melee', p.damage, p.armorPierce)
            } else if (p.shooterRaider) {
              this.hitCommoner(c, p.shooterRaider, p.damage, p.kind === 'cannonball' ? 'bolt' : p.kind)
            }
            p.done = true
            break
          }
        }
      }
      if (!p.done && p.pos.y <= 0.05) {
        if (p.kind === 'cannonball') this.applyCannonballAreaDamage(p.pos, p)
        p.done = true
      } else if (!p.done && p.age > (p.kind === 'cannonball' ? 5.2 : 3.8)) {
        p.done = true
      }
      if (p.done) {
        this.releaseProjectile(p)
      }
    }
  }

  /**
   * 戰鬥中的建築出屋階段：守軍若在外城建築內、敵人在另一個建築或街道，
   * 必須先走到目前建築的門檻／門外，再把目標交回一般戰鬥導航。
   * 這避免守軍只面向屋外敵人，卻持續把身體推向實心側牆而原地踏步。
   */
  private stepGuardOutOfOuterBuilding(npc: Npc, target: CombatTarget, dt: number): boolean {
    const pos = npc.group.position
    const currentBuilding = findContainingOuterBuilding(pos.x, pos.z, 0.18)
    if (!currentBuilding) return false
    const targetBuilding = target.group?.position
      ? findContainingOuterBuilding(target.group.position.x, target.group.position.z, 0.05)
      : null
    if (targetBuilding === currentBuilding) return false

    const planned = planOuterTownStep(pos.x, pos.z, target.group.position.x, target.group.position.z)
    const exitX = planned ? planned.tx : currentBuilding.doorOutside.x
    const exitZ = planned ? planned.tz : currentBuilding.doorOutside.z
    const exitTarget = new THREE.Vector3(exitX, 0, exitZ)
    const move = this.stepToward(pos, exitTarget, Math.max(2.8, npc.speed * 1.15) * dt, `combat-exit:${currentBuilding.id}`)
    const progress = Math.hypot(pos.x - npc.lastPos.x, pos.z - npc.lastPos.z)
    if (progress >= 0.22) {
      npc.stuckT = 0
      npc.lastPos.copy(pos)
    } else {
      npc.stuckT += dt
      if (npc.stuckT >= 1.4) {
        this.rescueStuckNpc(npc, true)
        npc.stuckT = 0
      }
    }
    if (move.moved) {
      const moveYaw = Math.atan2(move.dx, move.dz)
      const moveDelta = Math.atan2(Math.sin(moveYaw - npc.group.rotation.y), Math.cos(moveYaw - npc.group.rotation.y))
      npc.group.rotation.y += moveDelta * Math.min(1, dt * 12)
    }
    npc.phase += dt * 8
    const swing = Math.sin(npc.phase) * 0.55
    npc.legs[0].rotation.x = -swing * 0.8
    npc.legs[1].rotation.x = swing * 0.8
    this.applyGuardIdlePose(npc, true, swing, dt, false)
    npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
    npc.mind.goal.label = `離開「${currentBuilding.name}」追擊敵人`
    return true
  }

  /** Distinct combat behaviors & animations for each soldier class (sword_shield, spearman, crossbow, archer). */
  private fightStep(npc: Npc, dt: number): boolean {
    const target = this.findDetectedThreatForGuard(npc)
    if (!target) return false
    npc.alertTimer = Math.max(npc.alertTimer - dt * 0.35, 6)
    const lo = npc.loadout ?? pickGuardLoadout(0)
    const pos = npc.group.position
    const onOuterRampart =
      pos.y >= WALL_RANGED_ELEVATION_Y && Math.max(Math.abs(pos.x), Math.abs(pos.z)) > 80

    // 外圍城牆發現城外敵人時，炮位接管優先於一般垛口巡邏，避免士兵
    // 因為先被巡邏航點攔截而一直不走向附近火炮。
    if (onOuterRampart && this.stepOuterCannon(npc, target, dt)) return true

    // Do this before melee/ranged combat movement so every ground-level guard
    // leaves a solid Outer Town room through its real doorway instead of
    // repeatedly pressing the shortest vector into an interior wall.
    if (!onOuterRampart && this.stepGuardOutOfOuterBuilding(npc, target, dt)) return true
    // A closed outer gate is also a real tactical boundary. Guards must not
    // chase a visible enemy through a solid gate; replan on their own side.
    if (!onOuterRampart && this.handleBlockedOuterGateDetour(npc, target.group.position)) return true

    // Closed South Gate tactical intelligence: guards NEVER blindly charge into the closed South Gate!
    // Inside ranged guards climb the Palace Wall to fire down; inside melee guards hold a shield/spear wall
    // behind the gate; outside guards stay outside to engage outer hostiles instead of bumping the door!
    const separatedByClosedGate =
      this.isSouthGateClosedOrClosing() &&
      !onOuterRampart &&
      pos.y < WALL_RANGED_ELEVATION_Y &&
      ((pos.z < SOUTH_GATE_Z - 0.15 && target.group.position.z > SOUTH_GATE_Z + 0.15) ||
        (pos.z > SOUTH_GATE_Z + 0.15 && target.group.position.z < SOUTH_GATE_Z - 0.15))

    if (separatedByClosedGate) {
      const isInside = pos.z < SOUTH_GATE_Z
      const isRanged = !!(lo.ranged && lo.projectileKind)
      if (this.clock - npc.closedGateThinkAt > 8) {
        npc.closedGateThinkAt = this.clock
        const plan = craftClosedGateThought('guard', npc.persona, isInside, true, isRanged)
        this.showThought(npc, plan.thought, 4.6, 'thought', false)
        recordMemory(npc.mind, plan.memory)
        npc.mind.goal.label = plan.goalLabel
      }
      if (isInside && isRanged) {
        // Climb the South-West / South-East staircase up to the 7.45m South Rampart to rain fire over the gate!
        npc.wallDefenseAssigned = true
        this.stepAscendSouthGateWall(npc, dt, 3.45 * lo.moveScale)
        return true
      }
      if (isInside) {
        // Melee guards hold a disciplined shield/spear cordon behind the closed South Gate (z ≈ 21.6), ready for a breach!
        const idx = this.npcs.indexOf(npc)
        const holdX = ((idx % 5) - 2) * 1.15
        const holdZ = 21.5 - (idx % 2) * 0.8
        const dHold = Math.hypot(holdX - pos.x, holdZ - pos.z)
        if (dHold > 0.75) {
          const mv = this.stepToward(pos, new THREE.Vector3(holdX, 0, holdZ), 2.9 * lo.moveScale * dt)
          if (mv.moved) {
            const yw = Math.atan2(mv.dx, mv.dz)
            const dY = Math.atan2(Math.sin(yw - npc.group.rotation.y), Math.cos(yw - npc.group.rotation.y))
            npc.group.rotation.y += dY * Math.min(1, dt * 8)
          }
          npc.phase += dt * 7
          const swing = Math.sin(npc.phase) * 0.5
          npc.legs[0].rotation.x = -swing * 0.75
          npc.legs[1].rotation.x = swing * 0.75
          this.applyGuardIdlePose(npc, true, swing, dt, true)
          npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
        } else {
          // Braced facing south toward the closed gate, shield raised / spear ready!
          const faceYaw = Math.atan2(0 - pos.x, SOUTH_GATE_Z - pos.z)
          const dY = Math.atan2(Math.sin(faceYaw - npc.group.rotation.y), Math.cos(faceYaw - npc.group.rotation.y))
          npc.group.rotation.y += dY * Math.min(1, dt * 8)
          for (const leg of npc.legs) leg.rotation.x *= 0.85
          npc.body.position.y = 0
          npc.shieldBlock = lo.unitClass === 'sword_shield'
          this.applyGuardIdlePose(npc, false, 0, dt, true)
        }
        return true
      }
      // Outside guard whose detected target was inside the closed gate: stop bumping the gate and watch outer street.
      npc.alertedThreat = null
      npc.target.set(pos.x, 0, Math.max(SOUTH_GATE_Z + 8.5, pos.z))
      return false
    }

    const carryingTorch = this.isNight || this.lanternStrength > 0.72
    const onWallRanged = !!(lo.ranged && lo.projectileKind) && isWallTopRangedGuard(lo.unitClass, pos.y)
    if (onWallRanged) {
      const battlement = this.nearestBattlementPoint(pos)
      if (Math.hypot(battlement.x - pos.x, battlement.z - pos.z) > 0.78) {
        this.stepWallRangedBattlement(npc, dt)
        return true
      }
    }
    const wallVision = onWallRanged
      ? getGuardVisionProfile({
          unitClass: lo.unitClass,
          gy: pos.y,
          isNight: this.isNight,
          carryingTorch,
        })
      : null
    const heightRatio = lo.ranged ? THREE.MathUtils.clamp(pos.y / WALL_RANGED_ELEVATION_Y, 0, 1) : 0
    const heightAttackBonus = lo.ranged && !onWallRanged ? heightRatio * 8.0 : 0
    const effectiveRange = onWallRanged && wallVision ? wallVision.sightRange : lo.attackRange + heightAttackBonus
    const elevDiff = Math.abs(npc.group.position.y - target.group.position.y)
    const targetHorizDist = Math.hypot(target.group.position.x - pos.x, target.group.position.z - pos.z)
    const wallTopRangedFire = onWallRanged && targetHorizDist <= effectiveRange

    if (!wallTopRangedFire && elevDiff > 2.2) {
      const combatMove = 3.4 * lo.moveScale
      const mv = this.stepToward(
        npc.group.position,
        target.group.position,
        combatMove * dt,
        this.combatNavigationKey(target),
      )
      const netProg = Math.hypot(npc.group.position.x - npc.lastPos.x, npc.group.position.z - npc.lastPos.z)
      if (netProg >= 0.35) {
        npc.stuckT = 0
        npc.lastPos.copy(npc.group.position)
      } else {
        npc.stuckT += dt
        if (npc.stuckT >= 2.2) this.rescueStuckNpc(npc, true)
      }
      if (mv.moved) {
        const yaw = Math.atan2(mv.dx, mv.dz)
        let delta = yaw - npc.group.rotation.y
        delta = Math.atan2(Math.sin(delta), Math.cos(delta))
        npc.group.rotation.y += delta * Math.min(1, dt * 8)
      }
      npc.phase += dt * 8
      const swing = Math.sin(npc.phase) * 0.55
      npc.legs[0].rotation.x = -swing * 0.8
      npc.legs[1].rotation.x = swing * 0.8
      this.applyGuardIdlePose(npc, true, swing, dt, false)
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
      return true
    }
    npc.inCombat = true
    target.inCombat = true
    const dx = target.group.position.x - npc.group.position.x
    const dz = target.group.position.z - npc.group.position.z
    const dist = Math.hypot(dx, dz) || 0.001
    const yaw = Math.atan2(dx, dz)
    let delta = yaw - npc.group.rotation.y
    delta = Math.atan2(Math.sin(delta), Math.cos(delta))
    npc.group.rotation.y += delta * Math.min(1, dt * 10)

    const combatMove = 3.4 * lo.moveScale
    npc.shieldBlock = false

    // ─── Ranged classes: Crossbowman & Light-Armor Archer ─────────────────
    if (lo.ranged && lo.projectileKind) {
      // When an enemy rushes too close, any archer or crossbowman stows their bow/crossbow on their back
      // and draws their waist sidearm sword to fight in close melee!
      if (npc.sideSword) {
        const sameLevelClose = elevDiff <= 2.2
        if (!npc.meleeMode && sameLevelClose && dist <= RANGED_MELEE_ENTER_DIST) npc.meleeMode = true
        else if (npc.meleeMode && (!sameLevelClose || dist >= RANGED_MELEE_EXIT_DIST)) npc.meleeMode = false
      }
      const holdingTorch = !!(npc.torch && npc.torch.root.visible)

      if (npc.meleeMode && npc.sideSword) {
        const sideReach = RANGED_SIDEARM_RANGE + 0.25
        const movingIn = dist > sideReach
        let moveSwing = 0
        if (movingIn) {
          this.stepToward(npc.group.position, target.group.position, combatMove * dt, this.combatNavigationKey(target))
          npc.phase += dt * 9
          moveSwing = Math.sin(npc.phase) * 0.55
          npc.legs[0].rotation.x = -moveSwing * 0.85
          npc.legs[1].rotation.x = moveSwing * 0.85
          npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
        } else {
          for (const leg of npc.legs) leg.rotation.x *= 0.85
          npc.body.position.y = 0
        }
        // 1) Sling bow/crossbow onto back first, 2) Draw waist sword into right hand!
        if (stepBackWeaponHolster(lo.unitClass, npc, npc.weaponHolster, false, dt, movingIn, moveSwing, holdingTorch)) {
          npc.bow = 0
          npc.kneel = 0
          return true
        }
        if (stepSideSwordHolster(npc, npc.sideSwordHolster, true, dt, movingIn, moveSwing, holdingTorch)) {
          npc.bow = 0
          npc.kneel = 0
          return true
        }
        const swordActor = { body: npc.body, arms: npc.arms, legs: npc.legs, weapon: npc.sideSword, slashArc: npc.slashArc }
        if (movingIn) {
          applyWeaponIdlePose('sword', swordActor, true, moveSwing, holdingTorch)
        } else {
          npc.attackT += dt
          if (npc.attackT >= RANGED_SIDEARM_INTERVAL) {
            npc.attackT = 0
            this.hitRaider(target, RANGED_SIDEARM_DAMAGE, 0, 'slash')
          }
          applyWeaponCombatPose('sword', swordActor, npc.attackT / RANGED_SIDEARM_INTERVAL)
        }
        npc.bow = 0
        npc.kneel = 0
        return true
      }

      const tooFar = dist > effectiveRange
      const tooClose = !onWallRanged && dist < lo.minRange
      const losBlocked = isRangedSightBlocked(
        npc.group.position.x,
        npc.group.position.y + 1.35,
        npc.group.position.z,
        target.group.position.x,
        target.group.position.y + 1.15,
        target.group.position.z,
      )
      const needAdvance = tooFar || losBlocked
      if (onWallRanged && needAdvance) {
        // Wall-top archers hold the high ground instead of descending off the rampart when one enemy
        // ducks behind a building or leaves sight — release lock so they immediately engage the next visible foe!
        npc.alertedThreat = null
        npc.alertTimer = 0
        return false
      }
      const wantDrawn = !losBlocked && dist <= effectiveRange + 5.5
      let moveSwing = 0
      if (needAdvance || tooClose) {
        // Retreating while drawing a bow/crossbow must not be faster than this
        // NPC's ordinary run speed; only forward combat approach may use the
        // faster tactical movement value.
        const rangedMove = tooClose && !needAdvance ? Math.min(combatMove, npc.speed) : combatMove
        if (needAdvance) {
          // Route smoothly around outer buildings / city walls until clear line of sight is restored!
          const mv = this.stepToward(
            npc.group.position,
            target.group.position,
            rangedMove * dt,
            this.combatNavigationKey(target),
          )
          if (!mv.moved) {
            const stepGoal = new THREE.Vector3(
              npc.group.position.x + (dx / dist) * 2.5,
              npc.group.position.y,
              npc.group.position.z + (dz / dist) * 2.5,
            )
            this.stepToward(npc.group.position, stepGoal, rangedMove * dt, this.combatNavigationKey(target))
          }
        } else {
          const stepGoal = new THREE.Vector3(
            npc.group.position.x - (dx / dist) * 2.5,
            npc.group.position.y,
            npc.group.position.z - (dz / dist) * 2.5,
          )
          this.stepToward(npc.group.position, stepGoal, rangedMove * dt, this.combatNavigationKey(target))
        }
        npc.phase += dt * (tooClose ? 10 : 8)
        moveSwing = Math.sin(npc.phase) * 0.55
        npc.legs[0].rotation.x = -moveSwing * 0.85
        npc.legs[1].rotation.x = moveSwing * 0.85
        npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
      } else {
        for (const leg of npc.legs) leg.rotation.x *= 0.85
        npc.body.position.y = 0
      }

      // Sheath sidearm sword back to hip before reaching over shoulder for bow/crossbow!
      if (stepSideSwordHolster(npc, npc.sideSwordHolster, false, dt, needAdvance || tooClose, moveSwing, holdingTorch)) {
        npc.bow = 0
        npc.kneel = 0
        return true
      }
      // Reach over shoulder and draw bow/crossbow off back before opening fire!
      if (stepBackWeaponHolster(lo.unitClass, npc, npc.weaponHolster, wantDrawn, dt, needAdvance || tooClose, moveSwing, holdingTorch)) {
        npc.bow = 0
        npc.kneel = 0
        return true
      }
      if (needAdvance) {
        // Never fire arrows or crossbow bolts when an outer building or wall blocks line of sight!
        applyWeaponIdlePose(lo.unitClass, npc, true, moveSwing, holdingTorch)
        npc.bow = 0
        npc.kneel = 0
        npc.body.rotation.x = 0
        return true
      }

      // Attack cycle for crossbow (reload -> flat snap shot) vs archer (full recurve draw -> parabolic volley).
      npc.attackT += dt
      if (npc.attackT >= lo.attackInterval) {
        npc.attackT = 0
        if (npc.kind === 'guard' && lo.unitClass === 'crossbow') npc.rangedNoFireT = 0
        this.spawnProjectile(npc, target, lo.projectileKind, lo.attackDamage, lo.armorPierce, 'guard')
      }
      const k = npc.attackT / lo.attackInterval
      applyWeaponCombatPose(lo.unitClass, npc, k, { moving: tooClose })
      npc.bow = 0
      npc.kneel = 0
      return true
    }

    // ─── Melee classes: Sword & Shield vs Spearman ────────────────────────
    const meleeReach = lo.attackRange + 0.28
    if (dist > meleeReach) {
      const flankSlot = this.npcs.indexOf(npc) % 6
      const flankAngle = flankSlot * (Math.PI / 3)
      const standOff = lo.unitClass === 'spearman' ? 1.55 : 1.05
      const goalX = target.group.position.x + Math.cos(flankAngle) * standOff
      const goalZ = target.group.position.z + Math.sin(flankAngle) * standOff
      // If the flank slot lies inside a wall/terrace/balustrade or fails to advance, step straight toward the target!
      let mv = this.isBlockedSpot(goalX, goalZ, target.group.position.y)
        ? { dx: 0, dz: 0, moved: false }
        : this.stepToward(
            npc.group.position,
            new THREE.Vector3(goalX, target.group.position.y, goalZ),
            combatMove * dt,
            this.combatNavigationKey(target),
          )
      if (!mv.moved) {
        mv = this.stepToward(npc.group.position, target.group.position, combatMove * dt, this.combatNavigationKey(target))
      }
      const netProg = Math.hypot(npc.group.position.x - npc.lastPos.x, npc.group.position.z - npc.lastPos.z)
      if (netProg >= 0.35) {
        npc.stuckT = 0
        npc.lastPos.copy(npc.group.position)
      } else {
        npc.stuckT += dt
        if (npc.stuckT >= 2.0) this.rescueStuckNpc(npc, true)
      }
      npc.phase += dt * 9
      const swing = Math.sin(npc.phase) * 0.6
      npc.legs[0].rotation.x = -swing * 0.8
      npc.legs[1].rotation.x = swing * 0.8
      if (lo.unitClass === 'sword_shield') {
        // Charge forward behind raised shield!
        npc.shieldBlock = true
        npc.body.rotation.y = 0
        npc.body.rotation.x = 0.08
        if (npc.slashArc) npc.slashArc.visible = false
        npc.arms[0].rotation.x = -1.05
        npc.arms[0].rotation.z = 0.26
        npc.arms[1].rotation.x = -0.55 + swing * 0.22
        npc.arms[1].rotation.z = -0.15
        if (npc.weapon) {
          npc.weapon.position.z = 0.04
          npc.weapon.rotation.x = 1.1
        }
      } else {
        this.applyGuardIdlePose(npc, true, swing, dt, true)
      }
      npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.05
    } else {
      npc.stuckT = 0
      npc.lastPos.copy(npc.group.position)
      npc.attackT += dt
      if (npc.attackT >= lo.attackInterval) {
        npc.attackT = 0
        this.hitRaider(target, lo.attackDamage, lo.armorPierce, lo.unitClass === 'sword_shield' ? 'slash' : 'spear')
      }
      const k = npc.attackT / lo.attackInterval
      const poseRes = applyWeaponCombatPose(lo.unitClass, npc, k)
      npc.shieldBlock = poseRes.shieldBlock
      for (const leg of npc.legs) leg.rotation.x *= 0.85
      npc.body.position.y = 0
    }
      npc.bow = 0
      npc.kneel = 0
      if (lo.unitClass !== 'sword_shield') npc.body.rotation.x = 0
      return true
    }

  private updateRaiders(dt: number): void {
    for (const r of this.raiders) {
      if (r.gone) continue
      // Raid cleanup may detach a mounted nomad's group one frame before the
      // gone flag is observed. Drop the invalid actor instead of reading null.x.
      if (!r.group?.position) {
        r.gone = true
        continue
      }
      if (!Number.isFinite(r.group.position.x) || !Number.isFinite(r.group.position.y) || !Number.isFinite(r.group.position.z)) {
        r.gone = true
        this.group.remove(r.group)
        this.disposeObject(r.group)
        continue
      }
      if (r.dying > 0) {
        // Play full multi-phase collapse, rest on the plaza, and fade away at 10 seconds.
        r.dying += dt
        if (r.horseRig) {
          applySteppeHorseDeathPose(r.horseRig, r.fallDir, r.dying)
        }
        const done = this.applyDeathPose(
          r.group,
          r.body,
          r.arms,
          r.legs,
          null,
          r.hpBar,
          r.deathMats,
          r.dying,
          r.deathPose ?? this.captureDeathPose(r.body, r.arms, r.legs, null),
          r.fallDir,
          r.fallRoll,
          r.deathBaseY,
        )
        if (done) {
          r.gone = true
          this.group.remove(r.group)
          this.disposeObject(r.group)
        }
        continue
      }
      // Bandits actively hunt commoners to rob them, turning to fight guards who intercept them!
      r.shieldBlock = false
      // 戰鬥旗標只代表本次 AI tick 的實際攻擊／追擊狀態；若沿用上一幀
      // 的旗標，破門後即使已進入行軍分支仍會被 UI／警戒系統誤判為原地搏鬥。
      r.inCombat = false
      if (r.fleeing) {
        if (!r.entryPoint || !Number.isFinite(r.entryPoint.x) || !Number.isFinite(r.entryPoint.z)) {
          r.gone = true
          this.group.remove(r.group)
          this.disposeObject(r.group)
          continue
        }
        const exit = new THREE.Vector3(r.entryPoint.x, 0, r.entryPoint.z)
        const outerRush = Math.hypot(r.group.position.x, r.group.position.z) > 76 ? 4.4 : 2.65
        const move = this.stepToward(r.group.position, exit, outerRush * dt)
        if (move.moved) {
          const yaw = Math.atan2(move.dx, move.dz)
          let delta = yaw - r.group.rotation.y
          delta = Math.atan2(Math.sin(delta), Math.cos(delta))
          r.group.rotation.y += delta * Math.min(1, dt * 8)
        }
        if (r.isNomad && r.horseRig) {
          r.body.rotation.y *= 0.85
          this.syncMountedNomadPose(r, move.moved ? move.dx : 0, move.moved ? move.dz : 0, dt)
          applyWeaponIdlePose(r.raiderClass, r, true, Math.sin(r.phase) * 0.45, false)
          if (
            Math.abs(r.group.position.x) >= WORLD_BOUND - 6.5 ||
            Math.abs(r.group.position.z) >= WORLD_BOUND - 6.5
          ) {
            r.gone = true
            this.group.remove(r.group)
            this.disposeObject(r.group)
          }
          continue
        }
        r.phase += dt * 10
        const swing = Math.sin(r.phase) * 0.65
        r.legs[0].rotation.x = -swing * 0.9
        r.legs[1].rotation.x = swing * 0.9
        r.meleeMode = false
        if (stepSideSwordHolster(r, r.sideSwordHolster, false, dt, true, swing, false)) {
          r.body.position.y = Math.abs(Math.sin(r.phase)) * 0.06
          continue
        }
        if (!stepBackWeaponHolster(r.raiderClass, r, r.weaponHolster, false, dt, true, swing, false)) {
          applyWeaponIdlePose(r.raiderClass, r, true, swing, false)
        }
        r.body.position.y = Math.abs(Math.sin(r.phase)) * 0.06
        if (
          Math.abs(r.group.position.x) >= WORLD_BOUND - 6.5 ||
          Math.abs(r.group.position.z) >= WORLD_BOUND - 6.5
        ) {
          r.gone = true
          this.group.remove(r.group)
          this.disposeObject(r.group)
        }
        continue
      }
      const lo = r.loadout
      let target: Npc | null = null
      const rx = r.group.position.x
      const rz = r.group.position.z
      const insideImperialCity = Math.abs(rx) < 25.5 && rz > -25.0 && rz < SOUTH_GATE_Z - 0.1
      // 破門後只要跨過內側門口，就視為已進入外城；否則會在東／西／北門
      // 內側再次被派回城門繞行，無法繼續直搗皇城。
      const enteredBreachedGate = this.hasEnteredBreachedOuterGate(r)
      if (enteredBreachedGate && !r.enteredOuterCity) {
        r.enteredOuterCity = true
        r.detourGoal = null
        r.detourUntil = 0
        // 清除攻門殘留姿態，讓下一段流程一定回到行軍或追殺分支。
        r.inCombat = false
        r.attackT = 0
      }
      // 角色一旦跨過門扇平面，仍可能因外環分類、反卡死或門洞邊界的
      // 浮點誤差停在 z≈117.4（南門）而重新取得 z=126 外側 detour。
      // 在已入城旗標成立且仍位於破門門洞深度內時，重新鎖定 inner marker，
      // 直到完全離開門洞；這段接管不能被沿路目標或攻擊狀態打斷。
      if (r.enteredOuterCity) {
        const transitSide = this.breachedOuterGateTransitSide(r)
        if (transitSide) {
          r.detourGoal = transitSide === 'north'
            ? new THREE.Vector3(0, 0, -114)
            : transitSide === 'south'
              ? new THREE.Vector3(0, 0, 114)
              : transitSide === 'east'
                ? new THREE.Vector3(114, 0, 0)
                : new THREE.Vector3(-114, 0, 0)
          r.detourUntil = this.clock + 0.8
          r.robTarget = null
        }
      }
      const insideOuterCity = insideImperialCity || r.enteredOuterCity
      const outsideImperialCity = !insideOuterCity
      // 開啟／破門的外圍門洞是拓撲上的直通路徑，必須在視線搜尋與一般
      // combatGateWaypoint() 之前接管。這同時涵蓋外側 126m waypoint，
      // 防止角色已走到 116～117m 卻被牆體碰撞與通用繞路反覆拉回。
      const earlyTransitSide = this.breachedOuterGateTransitSide(r)
      if (earlyTransitSide && this.advanceThroughBreachedOuterGate(r, earlyTransitSide, dt)) {
        r.phase += dt * 7.5
        const swing = Math.sin(r.phase) * 0.55
        r.legs[0].rotation.x = -swing * 0.8
        r.legs[1].rotation.x = swing * 0.8
        applyWeaponIdlePose(r.raiderClass, r, true, swing, false)
        continue
      }
      // 皇宮南門是入侵路線的硬性攻城節點。盜匪一旦已經抵達門前，
      // 必須先攻擊門扇；不能先掃描附近士兵再把門內目標當成追擊目標，
      // 否則多名盜匪會在門前互相推擠、持續走動卻永遠不扣門的 HP。
      const atSouthPalaceGateApproach =
        !insideImperialCity &&
        this.isSouthGateClosedOrClosing() &&
        (r.enteredOuterCity || (Math.abs(rx) <= 6.5 && rz > SOUTH_GATE_Z - 2.0 && rz < SOUTH_GATE_Z + 8.0)) &&
        Math.abs(rx) <= 6.5 &&
        rz > SOUTH_GATE_Z - 2.0 &&
        rz < SOUTH_GATE_Z + 8.0
      if (atSouthPalaceGateApproach && this.stepAttackSouthGate(r, dt)) continue
      // This is deliberately before target scanning: the final few metres of a
      // breached doorway are a topology hand-off, not combat navigation.  The
      // generic planner probes the wall ring and can choose a lateral rescue
      // step even though the centre passage is open, leaving the raider at
      // z≈117.4 with walking legs but no progress. Continue inward directly.
      const transitSide = r.enteredOuterCity ? this.breachedOuterGateTransitSide(r) : null
      if (transitSide && this.advanceThroughBreachedOuterGate(r, transitSide, dt)) {
        r.phase += dt * 7.5
        const swing = Math.sin(r.phase) * 0.55
        r.legs[0].rotation.x = -swing * 0.8
        r.legs[1].rotation.x = swing * 0.8
        if (r.isNomad && r.horseRig) {
          this.syncMountedNomadPose(r, 0, 0, dt)
          applyWeaponIdlePose(r.raiderClass, r, true, swing, false)
        } else {
          applyWeaponIdlePose(r.raiderClass, r, true, swing, false)
        }
        continue
      }
      const outerSiegeWaypoint = (): THREE.Vector3 => {
        // Guide bandits & mounted nomads arriving from North/East/West boundaries cleanly down wide outer roads
        // to the open South Gate apron (z=31.1) or South Bridge Avenue (z=40.7), strictly clear of walls,
        // bridge railings (z in [32.6, 39.4]), and north-row Outer Town buildings (minZ = 42.2)!
        const inSouthGateCorridor = Math.abs(rx) <= 4.2 && rz >= 24.0
        if (!inSouthGateCorridor && rz < 29.5 && Math.abs(rx) < 34.0) {
          const side = rx >= 0 ? 1 : -1
          return new THREE.Vector3(side * 39.5, 0, Math.min(31.2, rz + 16))
        }
        if (!inSouthGateCorridor && rz < 39.6 && Math.abs(rx) > 5.5) {
          if (rz < 34.0) return new THREE.Vector3(0, 0, 31.1)
          return new THREE.Vector3(0, 0, 40.7)
        }
        // Spread 50 approaching raiders smoothly across the open bridge lanes & let planOuterTownStep route
        // cleanly around both stone bridge railings (x = ±3.65, z in [32.6, 39.4]) without snagging!
        const laneX = ((this.raiders.indexOf(r) % 7) - 3) * 0.52
        return new THREE.Vector3(IMPERIAL_PALACE_ASSAULT_GOAL.x + laneX, 0, IMPERIAL_PALACE_ASSAULT_GOAL.z)
      }
      const innerPalaceWaypoint = (): THREE.Vector3 => {
        // Drive invading bandits deep INSIDE the Imperial Palace (up the central marble stairs into the Golden Hall),
        // never stopping idly at the front gatehouse!
        if (rz > 2.8) {
          return new THREE.Vector3(THREE.MathUtils.clamp(rx * 0.45, -1.35, 1.35), 0, 1.8)
        }
        if (rz > -8.2) {
          return new THREE.Vector3(THREE.MathUtils.clamp(rx * 0.35, -1.2, 1.2), 3.45, -8.8)
        }
        // 進入皇城後繼續登上皇宮台基，終點是金鑾殿本體，不是南側皇宮城門。
        return new THREE.Vector3(IMPERIAL_PALACE_ASSAULT_GOAL.x, 3.45, IMPERIAL_PALACE_ASSAULT_GOAL.z)
      }
      let breachedOuterGate = this.hasBreachedOuterGateEntry(r)
      {
        // Storming toward the Imperial City: BOTH bandits and mounted nomads attack any civilian, official,
        // or soldier they ACTUALLY SEE within their forward vision cone (and unobstructed 3D line-of-sight)!
        const sightRange = r.isNomad ? 22.0 : RAIDER_SIGHT_RADIUS
        const eyeBoost = r.isNomad ? 0.85 : 0
        const curTarget = r.robTarget
        const gateShuttingOrShut = this.isSouthGateClosedOrClosing()
        const keepExisting =
          curTarget &&
          this.npcs.includes(curTarget) &&
          !!curTarget.group?.position &&
          curTarget.group.parent === this.group &&
          !curTarget.dead &&
          curTarget.dying === 0 &&
          !curTarget.gone &&
          !curTarget.isRebel &&
          curTarget.hp > 0 &&
          (!insideImperialCity || curTarget.group.position.z <= SOUTH_GATE_Z + 1.5) &&
          (!outsideImperialCity || !gateShuttingOrShut || curTarget.group.position.z >= SOUTH_GATE_Z + 0.1) &&
          Math.abs(curTarget.group.position.y - r.group.position.y) <= 2.6 &&
          canRaiderSpotTarget(
            rx,
            rz,
            curTarget.group.position.x,
            curTarget.group.position.z,
            RAIDER_CHASE_LEASH,
            r.group.position.y + eyeBoost,
            curTarget.group.position.y,
          )

        let closeInterceptGuard: Npc | null = null
        let bestCloseGuard = r.isNomad ? 10.0 : 9.0
        let nearestSpotted: Npc | null = null
        let bestSpottedDist = sightRange
        for (const npc of this.npcs) {
          // NPC cleanup can clear its scene group before the death/gone flags are
          // observed by this raid tick. Never read a partially detached position.
          if (!npc.group?.position || npc.group.parent !== this.group) continue
          if (npc.dead || npc.dying > 0 || npc.gone || npc.isRebel || npc.hp <= 0) continue
          if (insideImperialCity && npc.group.position.z > SOUTH_GATE_Z + 1.5) continue
          if (outsideImperialCity && gateShuttingOrShut && npc.group.position.z < SOUTH_GATE_Z + 0.1) continue
          if (Math.abs(npc.group.position.y - r.group.position.y) > 2.6) continue
          const d = Math.hypot(npc.group.position.x - rx, npc.group.position.z - rz)
          if (d > bestSpottedDist) continue
          if (
            !canRaiderSpotTarget(
              rx,
              rz,
              npc.group.position.x,
              npc.group.position.z,
              sightRange,
              r.group.position.y + eyeBoost,
              npc.group.position.y,
              r.group.rotation.y,
            )
          ) {
            continue
          }
          if (npc.kind === 'guard' && d < bestCloseGuard) {
            bestCloseGuard = d
            closeInterceptGuard = npc
          }
          if (d < bestSpottedDist) {
            bestSpottedDist = d
            nearestSpotted = npc
          }
        }
        if (closeInterceptGuard) {
          target = closeInterceptGuard
          r.robTarget = closeInterceptGuard
        } else if (nearestSpotted) {
          target = nearestSpotted
          r.robTarget = nearestSpotted
        } else if (keepExisting && curTarget) {
          target = curTarget
        } else {
          r.robTarget = null
          target = null
        }
        if (target && (!target.group || !target.group.position)) {
          target = null
          r.robTarget = null
        }
        breachedOuterGate = this.hasBreachedOuterGateEntry(r)
        if (breachedOuterGate && this.hasEnteredBreachedOuterGate(r)) {
          // 必須先完整穿過破門門洞，再允許沿路目標打斷皇城主路線；
          // 否則入侵者看見門內士兵時會提前清除 detour，直線撞上南門兩側牆體。
          // 穿過門洞後，下一輪仍會先做視線判定，沿路看見士兵／市民就追殺。
          r.detourGoal = null
          r.detourUntil = 0
        }
        // If no spotted roadside target is being engaged and facing a closed/closing South Gate, besiege the gate!
        const nearbySiegeSide = this.closedOuterGateSideForRaider(r)
        if (outsideImperialCity && !target && nearbySiegeSide) {
          // 即使角色已在門外側、尚未經過一般 blocked-chase 分支，也要保留
          // 對應城門的外側路標。這不只是測試狀態：攻門完成後會沿同一座門
          // 轉進內側門洞，不能讓下一幀重新挑選任意最近門或清空路線。
          const gateGoal = nearbySiegeSide === 'north'
            ? new THREE.Vector3(0, 0, -126)
            : nearbySiegeSide === 'south'
              ? new THREE.Vector3(0, 0, 126)
              : nearbySiegeSide === 'east'
                ? new THREE.Vector3(126, 0, 0)
                : new THREE.Vector3(-126, 0, 0)
          const currentGoalMatchesGate = r.detourGoal && this.outerGateSideForGoal(r.detourGoal) === nearbySiegeSide
          if (!currentGoalMatchesGate) {
            r.detourGoal = gateGoal
            r.detourUntil = this.clock + 8
          }
          this.stepSiegeOuterGate(r, nearbySiegeSide, dt, false)
          continue
        }
        // 外圍城門已破後，若皇宮南門仍關閉，先鎖定南門並持續攻擊；
        // 否則直接追向皇宮本體會被南門實體碰撞擋住而在城牆前徘徊。
        if (!insideImperialCity && !target && this.stepAttackSouthGate(r, dt)) continue
        // Once inside the Imperial City with no closer defender/victim spotted, storm and attack the Imperial Palace!
        if (insideImperialCity && !target && !this.palace.destroyed) {
          if (this.stepAttackPalace(r, dt, false)) continue
        }
      }
      // Target state can be invalidated by death cleanup during the same raid
      // tick. Do not enter pursuit/attack code with a cleared position vector.
      if (target && !target.group?.position) {
        r.robTarget = null
        continue
      }
      // Keep one stable position reference for the remainder of this tick. A death/reset
      // can clear an NPC's group between target selection and attack processing; every
      // pursuit/weapon branch below must use this validated snapshot, never dereference
      // target.group.position again as if it were still present.
      const liveTargetPosition = target?.group?.position ?? null
      if (target && (!liveTargetPosition || !Number.isFinite(liveTargetPosition.x) || !Number.isFinite(liveTargetPosition.y) || !Number.isFinite(liveTargetPosition.z))) {
        r.robTarget = null
        continue
      }
      if (target) {
        // 門內士兵即使透過拱門進入視線，也不能讓 Raider 穿著實體閉門追敵；
        // 先攻破擋路的皇宮南門，門破後下一輪才恢復對門內目標的追殺。
        if (this.blockedSouthGateForRaiderChase(r, target)) {
          r.robTarget = null
          target = null
          r.inCombat = false
          r.attackT = 0
          if (this.stepAttackSouthGate(r, dt)) continue
          continue
        }
        const blockedGate = this.blockedOuterGateForRaiderChase(r, target)
        if (blockedGate) {
          const outerGoal = blockedGate === 'north'
            ? new THREE.Vector3(0, 0, -126)
            : blockedGate === 'south'
              ? new THREE.Vector3(0, 0, 126)
              : blockedGate === 'east'
                ? new THREE.Vector3(126, 0, 0)
                : new THREE.Vector3(-126, 0, 0)
          r.robTarget = null
          target = null
          r.inCombat = false
          r.attackT = 0
          r.detourGoal = outerGoal
          r.detourUntil = this.clock + 8
        }
      }
      // Work from an immutable per-tick snapshot. NPC death cleanup can detach
      // or clear group.position during combat callbacks in this same frame.
      const targetPosition = liveTargetPosition
        ? new THREE.Vector3(liveTargetPosition.x, liveTargetPosition.y, liveTargetPosition.z)
        : null
      // Honor any active anti-stuck open-ground detour before resuming march/pursuit!
      const activeDetour = r.detourGoal && Number.isFinite(r.detourGoal.x) && Number.isFinite(r.detourGoal.y) && Number.isFinite(r.detourGoal.z)
        ? r.detourGoal
        : null
      const activeDetourGate = activeDetour ? getOuterGateState(this.outerGateSideForGoal(activeDetour)) : null
      const gateRouteStillLocked = activeDetourGate !== null &&
        (activeDetourGate.mode === 'closed' || activeDetourGate.mode === 'closing' || activeDetourGate.mode === 'breached')
      // 城門攻擊／破門穿越不是一般短暫繞路：抵達門前後即使 detourUntil 逾時，
      // 也必須鎖定同一座門。否則南門破門後會重新選回 z=126 的外側目標，
      // 盜匪持續播放走路動作卻被導回門外，永遠無法直搗皇城。
      if (activeDetour && (this.clock < r.detourUntil || gateRouteStillLocked)) {
        // A closed outer gate is a real siege target, not a waypoint. The raider
        // must attack from the outside face: the closed leaf collider correctly
        // prevents crossing to the inner mouth before the gate is breached.
        const siegeSide = this.outerGateSideForGoal(activeDetour)
        const gate = OUTER_GATE_COLLIDERS[siegeSide]
        const gateState = getOuterGateState(siegeSide)
        const nearGate = this.canStrikeOuterGate(r.group.position, siegeSide)
        // 開啟中的門沒有 breachedOuterGate 旗標，但同樣必須跳過
        // combatGateWaypoint()；否則從外側 126m 前往內側 114m 時，
        // 通用跨牆邏輯會把目標再次改回 126m，造成門口原地抖動。
        if ((gateState.mode === 'open' || breachedOuterGate) && this.advanceThroughBreachedOuterGate(r, siegeSide, dt)) {
          r.phase += dt * 7.5
          const swing = Math.sin(r.phase) * 0.55
          r.legs[0].rotation.x = -swing * 0.8
          r.legs[1].rotation.x = swing * 0.8
          applyWeaponIdlePose(r.raiderClass, r, true, swing, false)
          continue
        }
        // 關門動畫前段可能已讓碰撞擋住前進，但門尚未達到可受擊的幅度；
        // 這時仍要保持攻門姿勢心跳，不能落入「被擋住且完全不更新動畫」的停格狀態。
        const gateNeedsHoldAnimation = nearGate && (gateState.mode === 'closing' || gateState.mode === 'closed')
        if (nearGate && (isOuterGateAttackable(siegeSide) || gateNeedsHoldAnimation)) {
          r.inCombat = true
          r.attackT += dt
          const interval = r.loadout.ranged ? r.loadout.attackInterval : 0.9
          if (r.attackT >= interval && isOuterGateAttackable(siegeSide)) {
            r.attackT = 0
            const hitKind = r.loadout.projectileKind === 'bolt' ? 'bolt' : r.loadout.projectileKind === 'arrow' ? 'arrow' : r.loadout.unitClass === 'spearman' ? 'spear' : 'melee'
            this.hitOuterGate(siegeSide, r.loadout.attackDamage, new THREE.Vector3(r.group.position.x, r.group.position.y + 1.1, r.group.position.z), hitKind)
          }
          // 攻門時保持站位，但不能讓整個角色看起來像死機：持續更新
          // 面向門扇、腿部重心與身體起伏，並讓武器每個 attack interval
          // 重新進入揮擊循環。城門一旦 breached，下一幀不會再進入此分支。
          const gateYaw = Math.atan2(gate.minX + gate.maxX - 2 * r.group.position.x, gate.minZ + gate.maxZ - 2 * r.group.position.z)
          const gateDelta = Math.atan2(Math.sin(gateYaw - r.group.rotation.y), Math.cos(gateYaw - r.group.rotation.y))
          r.group.rotation.y += gateDelta * Math.min(1, dt * 10)
          r.phase += dt * 8.5
          if (r.isNomad && r.horseRig) {
            // 攻門仍然是馬上作戰：不可套用步兵的腿部／地面座高動畫。
            // 馬匹原地踏步維持騎乘視覺，騎士身體保持鞍座高度。
            this.syncMountedNomadPose(r, 0, 0, dt)
            if (r.nomadKind === 'horse_archer') {
              applyMountedHorseArcherPose(r, r.attackT / interval, 0, r.phase, r.moveSpeed, dt)
            } else {
              applyWeaponCombatPose(r.raiderClass, r, r.attackT / interval, { moving: false })
            }
          } else {
            const swing = Math.sin(r.phase) * 0.48
            r.legs[0].rotation.x = -swing * 0.45
            r.legs[1].rotation.x = swing * 0.45
            r.body.position.y = Math.abs(Math.sin(r.phase * 0.5)) * 0.035
            applyWeaponCombatPose(r.raiderClass, r, r.attackT / interval, { moving: false })
          }
          continue
        }
        const dDetour = Math.hypot(activeDetour.x - rx, activeDetour.z - rz)
        if (dDetour < 1.2) {
          // Do not clear the route after reaching the outer side of a gate:
          // immediately selecting the nearest gate again makes raiders reverse
          // and ram the same wall. Advance the same gate to its inner mouth.
          const isOuterMouth = Math.max(Math.abs(activeDetour.x), Math.abs(activeDetour.z)) > OUTER_WALL_DECK_INNER
          if (isOuterMouth) {
            r.detourGoal = activeDetour.x === 0
              ? new THREE.Vector3(0, 0, Math.sign(activeDetour.z) * 114)
              : new THREE.Vector3(Math.sign(activeDetour.x) * 114, 0, 0)
            r.detourUntil = this.clock + 8
          } else {
            r.detourGoal = null
          }
        } else {
          const spd = r.isNomad ? NOMAD_GALLOP_SPEED : 3.2 * lo.moveScale
          let mv: { dx: number; dz: number; moved: boolean }
          if (r.isNomad) {
            const step = Math.min(dDetour, spd * dt)
            const dirX = (activeDetour.x - rx) / dDetour
            const dirZ = (activeDetour.z - rz) / dDetour
            const direct = stepGroundedPosition(rx, r.group.position.y, rz, rx + dirX * step, rz + dirZ * step, 0.34)
            if (direct.moved) {
              r.group.position.set(direct.x, direct.y, direct.z)
              mv = { dx: direct.x - rx, dz: direct.z - rz, moved: true }
            } else {
              mv = this.stepToward(r.group.position, activeDetour, spd * dt)
            }
          } else {
            mv = this.stepToward(r.group.position, activeDetour, spd * dt)
          }
          this.updateRaiderAntiStuck(r, dt, true)
          const yaw = Math.atan2(mv.moved ? mv.dx : activeDetour.x - rx, mv.moved ? mv.dz : activeDetour.z - rz)
          const dY = Math.atan2(Math.sin(yaw - r.group.rotation.y), Math.cos(yaw - r.group.rotation.y))
          r.group.rotation.y += dY * Math.min(1, dt * 8)
          if (r.isNomad && r.horseRig) {
            this.syncMountedNomadPose(r, mv.moved ? mv.dx : 0, mv.moved ? mv.dz : 0, dt)
            applyWeaponIdlePose(r.raiderClass, r, true, Math.sin(r.phase) * 0.28, false)
          } else {
            r.phase += dt * 7.5
            const swing = Math.sin(r.phase) * 0.55
            r.legs[0].rotation.x = -swing * 0.8
            r.legs[1].rotation.x = swing * 0.8
            r.body.position.y = Math.abs(Math.sin(r.phase)) * 0.045
            applyWeaponIdlePose(r.raiderClass, r, true, swing, false)
          }
          continue
        }
      }
      const chasingVictim = target !== null
      const targetIsGuard = target?.kind === 'guard'
      let goal =
        targetPosition ??
        (outsideImperialCity ? outerSiegeWaypoint() : innerPalaceWaypoint())
      // Invaders outside the 240m outer ring must enter through a real gate;
      // never let a direct chase vector repeatedly ram the solid wall body.
      const targetInsideOuterRing =
        !!targetPosition && Math.max(Math.abs(targetPosition.x), Math.abs(targetPosition.z)) < OUTER_WALL_DECK_OUTER + 1.0
      const raiderOutsideOuterRing = !insideImperialCity && Math.max(Math.abs(rx), Math.abs(rz)) > OUTER_WALL_DECK_INNER - 1.0
      const mustEnterOuterGate = raiderOutsideOuterRing && (targetInsideOuterRing || !targetPosition)
      if (mustEnterOuterGate && (!r.detourGoal || this.clock >= r.detourUntil)) {
        const outerGates = [
          { outer: new THREE.Vector3(0, 0, -126), inner: new THREE.Vector3(0, 0, -114) },
          { outer: new THREE.Vector3(0, 0, 126), inner: new THREE.Vector3(0, 0, 114) },
          { outer: new THREE.Vector3(-126, 0, 0), inner: new THREE.Vector3(-114, 0, 0) },
          { outer: new THREE.Vector3(126, 0, 0), inner: new THREE.Vector3(114, 0, 0) },
        ]
        let nearestGate = outerGates[0]
        let nearestGateDist = Infinity
        for (const gate of outerGates) {
          const d = Math.hypot(gate.outer.x - rx, gate.outer.z - rz)
          if (d < nearestGateDist) {
            nearestGate = gate
            nearestGateDist = d
          }
        }
        const gateGoal = nearestGateDist < 3.2 ? nearestGate.inner : nearestGate.outer
        r.detourGoal = gateGoal.clone()
        // Hold the selected gate long enough to pass the wall instead of
        // allowing a frame-by-frame target change to send the raider back.
        r.detourUntil = this.clock + 2.4
        // Do not skip this AI tick: begin moving toward the selected gate now
        // so the raider never appears frozen when an invasion route is created.
        goal = gateGoal
      }
      // 保留已選定的門洞目標，但不可在此提前 continue；否則接下來 2.4 秒會
      // 跳過攻門、馬匹步態與反卡死更新，造成整批敵人同時停格。
      const dx = goal.x - r.group.position.x
      const dz = goal.z - r.group.position.z
      const dist = Math.hypot(dx, dz) || 0.001
      const inSouthGateArchway =
        Math.abs(r.group.position.x) < 4.5 && r.group.position.z > 23.0 && r.group.position.z < 31.5
      const outerApproachBoost = outsideImperialCity
        ? r.isNomad
          ? Math.hypot(r.group.position.x, r.group.position.z) > 48
            ? 1.38
            : 1.05
          : Math.hypot(r.group.position.x, r.group.position.z) > 48
            ? 2.55
            : 1.35
        : 1.0
      // Bandits should pursue victims at a believable human pace.  Previously
      // the victim-chase bonus was multiplied by the outer approach boost too,
      // making them sprint several times faster than ordinary NPCs.
      const victimChaseSpeed = Math.min(3.0, 2.55 * lo.moveScale)

      // ─── Ranged Raiders: Archer & Crossbow Bandit ──────────────────────
      if (lo.ranged && lo.projectileKind && target && targetPosition && !inSouthGateArchway) {
        // ─── Mounted Nomadic Horse Archers (遊牧弓騎兵 — TRUE 騎射: gallop/circle-strafe WHILE firing arrows!) ─
        if (r.isNomad && r.nomadKind === 'horse_archer') {
          const losBlocked = isRangedSightBlocked(
            r.group.position.x,
            r.group.position.y + 2.05,
            r.group.position.z,
            targetPosition.x,
            targetPosition.y + 1.15,
            targetPosition.z,
          )
          const canShootOnMove = dist <= lo.attackRange && !losBlocked
          let gallopStep: { dx: number; dz: number; moved: boolean }
          if (canShootOnMove) {
            // Authentic open-ground mounted archery (騎射): continuously seek wide open-ground paths
            // while circling/skirmishing around the target so the warhorse keeps running smoothly!
            gallopStep = this.stepHorseOpenGroundRun(
              r,
              targetPosition,
              6.8,
              14.0,
              NOMAD_ARCHER_SKIRMISH_SPEED,
              dt,
            )
          } else {
            gallopStep = this.stepToward(
              r.group.position,
              goal,
              NOMAD_GALLOP_SPEED * outerApproachBoost * dt,
            )
          }
          this.updateRaiderAntiStuck(r, dt, true)
          const moveDx = gallopStep.moved ? gallopStep.dx : 0
          const moveDz = gallopStep.moved ? gallopStep.dz : 0
          const actualStepD = Math.hypot(moveDx, moveDz)
          // Horse faces its gallop direction while the rider twists their upper torso to aim at the target!
          const horseYaw = Math.atan2(gallopStep.moved ? gallopStep.dx : dx, gallopStep.moved ? gallopStep.dz : dz)
          let dHorse = horseYaw - r.group.rotation.y
          dHorse = Math.atan2(Math.sin(dHorse), Math.cos(dHorse))
          r.group.rotation.y += dHorse * Math.min(1, dt * 8)

          const aimYaw = Math.atan2(dx, dz)
          const rawTorsoTwist = Math.atan2(Math.sin(aimYaw - r.group.rotation.y), Math.cos(aimYaw - r.group.rotation.y))

          this.syncMountedNomadPose(r, moveDx, moveDz, dt)

          // Mounted horse archers strictly require active riding motion — never stationary turret shots!
          const activelyGalloping = actualStepD > 0.012 || r.moveSpeed > 0.55
          if (!canShootOnMove || !activelyGalloping) {
            const spdN = Math.min(1.25, r.moveSpeed / NOMAD_GALLOP_SPEED)
            r.body.rotation.y *= Math.max(0, 1 - dt * 8)
            r.body.rotation.x += (0.14 * spdN + Math.cos(r.phase) * 0.05 * spdN - r.body.rotation.x) * Math.min(1, dt * 10)
            r.body.rotation.z += (Math.sin(r.phase) * 0.04 * spdN - r.body.rotation.z) * Math.min(1, dt * 10)
            applyWeaponIdlePose('archer', r, true, Math.sin(r.phase) * 0.35, false)
            continue
          }
          r.inCombat = true
          target.inCombat = true
          r.attackT += dt
          if (r.attackT >= lo.attackInterval) {
            r.attackT = 0
            this.spawnProjectile(r, target, 'arrow', lo.attackDamage, lo.armorPierce, 'raider')
          }
          applyMountedHorseArcherPose(r, r.attackT / lo.attackInterval, rawTorsoTwist, r.phase, r.moveSpeed, dt)
          continue
        }

        const yaw = Math.atan2(dx, dz)
        let delta = yaw - r.group.rotation.y
        delta = Math.atan2(Math.sin(delta), Math.cos(delta))
        r.group.rotation.y += delta * Math.min(1, dt * 8)

        // When enemies get too close to a bandit archer or crossbowman, stow ranged weapon & draw waist sword!
        if (r.sideSword) {
          if (!r.meleeMode && dist <= RANGED_MELEE_ENTER_DIST) r.meleeMode = true
          else if (r.meleeMode && dist >= RANGED_MELEE_EXIT_DIST) r.meleeMode = false
        }
        if (r.meleeMode && r.sideSword) {
          r.inCombat = true
          target.inCombat = true
          const sideReach = RANGED_SIDEARM_RANGE + 0.2
          const movingIn = dist > sideReach
          let moveSwing = 0
          if (movingIn) {
            const sidearmMoveSpeed = chasingVictim ? victimChaseSpeed : 3.05 * lo.moveScale
            this.stepToward(r.group.position, targetPosition, sidearmMoveSpeed * dt)
            r.phase += dt * 8.5
            moveSwing = Math.sin(r.phase) * 0.55
            r.legs[0].rotation.x = -moveSwing * 0.85
            r.legs[1].rotation.x = moveSwing * 0.85
            r.body.position.y = Math.abs(Math.sin(r.phase)) * 0.045
          } else {
            for (const leg of r.legs) leg.rotation.x *= 0.85
            r.body.position.y = 0
          }
          if (stepBackWeaponHolster(r.raiderClass, r, r.weaponHolster, false, dt, movingIn, moveSwing, false)) {
            continue
          }
          if (stepSideSwordHolster(r, r.sideSwordHolster, true, dt, movingIn, moveSwing, false)) {
            continue
          }
          const swordActor = { body: r.body, arms: r.arms, legs: r.legs, weapon: r.sideSword, slashArc: r.slashArc }
          if (movingIn) {
            applyWeaponIdlePose('sword', swordActor, true, moveSwing, false)
          } else {
            r.attackT += dt
            const strikeInterval = !targetIsGuard ? Math.max(RANGED_SIDEARM_INTERVAL, 1.0) : RANGED_SIDEARM_INTERVAL
            if (r.attackT >= strikeInterval) {
              r.attackT = 0
              if (!targetIsGuard) this.hitCommoner(target, r, RANGED_SIDEARM_DAMAGE)
              else this.hitGuard(target, 'slash', RANGED_SIDEARM_DAMAGE, 0)
            }
            applyWeaponCombatPose('sword', swordActor, r.attackT / strikeInterval, { slashOpacityScale: 0.75 })
          }
          continue
        }

        const tooFar = dist > lo.attackRange
        const tooClose = dist < lo.minRange
        const losBlocked = isRangedSightBlocked(
          r.group.position.x,
          r.group.position.y + 1.35,
          r.group.position.z,
          targetPosition.x,
          targetPosition.y + 1.15,
          targetPosition.z,
        )
        const needAdvance = tooFar || losBlocked
        const wantDrawn = !losBlocked && dist <= lo.attackRange + 5.5
        let moveSwing = 0
        if (needAdvance || tooClose) {
          const dir = needAdvance ? 1 : -1
          const stepGoal = new THREE.Vector3(
            r.group.position.x + (dx / dist) * dir * 2.4,
            r.group.position.y,
            r.group.position.z + (dz / dist) * dir * 2.4,
          )
          const tacticalMove = chasingVictim ? victimChaseSpeed : 2.25 * lo.moveScale * outerApproachBoost
          // A ranged raider may reposition backward, but must not outrun its
          // ordinary running pace while keeping the bow/crossbow drawn.
          const retreatMove = 3.2 * lo.moveScale
          const chaseStepSpd = (tooClose && !needAdvance ? Math.min(tacticalMove, retreatMove) : tacticalMove) * dt
          const mv = this.stepToward(r.group.position, needAdvance ? goal : stepGoal, chaseStepSpd)
          if (needAdvance && !mv.moved) {
            this.stepToward(r.group.position, stepGoal, chaseStepSpd)
          }
          r.phase += dt * (tooClose ? 9 : 7)
          moveSwing = Math.sin(r.phase) * 0.55
          r.legs[0].rotation.x = -moveSwing * 0.8
          r.legs[1].rotation.x = moveSwing * 0.8
          r.body.position.y = Math.abs(Math.sin(r.phase)) * 0.045
        } else {
          for (const leg of r.legs) leg.rotation.x *= 0.85
          r.body.position.y = 0
        }
        if (stepSideSwordHolster(r, r.sideSwordHolster, false, dt, needAdvance || tooClose, moveSwing, false)) {
          continue
        }
        // Draw bow/crossbow off back with full over-shoulder animation before opening fire!
        if (stepBackWeaponHolster(r.raiderClass, r, r.weaponHolster, wantDrawn, dt, needAdvance || tooClose, moveSwing, false)) {
          continue
        }
        if (needAdvance) {
          applyWeaponIdlePose(r.raiderClass, r, true, moveSwing, false)
          continue
        }
        r.inCombat = true
        target.inCombat = true
        r.attackT += dt
        if (r.attackT >= lo.attackInterval) {
          r.attackT = 0
          this.spawnProjectile(r, target, lo.projectileKind, lo.attackDamage, lo.armorPierce, 'raider')
        }
        applyWeaponCombatPose(r.raiderClass, r, r.attackT / lo.attackInterval, { moving: tooClose })
        continue
      }

      // ─── Melee Raiders (Sword / Sword & Shield / Spearman) & Gate Entry ─
      const meleeReach = lo.ranged ? 1.5 : lo.attackRange + 0.15
      if (!target || dist > meleeReach) {
        const marchSpeed = r.isNomad
          ? NOMAD_GALLOP_SPEED * outerApproachBoost * dt
          : (chasingVictim ? victimChaseSpeed : 2.25 * lo.moveScale * outerApproachBoost) * dt
        const mv = this.stepToward(
          r.group.position,
          goal,
          marchSpeed,
        )
        this.updateRaiderAntiStuck(r, dt, true)
        const yaw = Math.atan2(mv.moved ? mv.dx : dx, mv.moved ? mv.dz : dz)
        let delta = yaw - r.group.rotation.y
        delta = Math.atan2(Math.sin(delta), Math.cos(delta))
        r.group.rotation.y += delta * Math.min(1, dt * (r.isNomad ? 8 : 6))
        if (r.isNomad && r.horseRig) {
          const spdN = Math.min(1.25, r.moveSpeed / NOMAD_GALLOP_SPEED)
          r.body.rotation.y *= Math.max(0, 1 - dt * 8)
          r.body.rotation.x += (0.15 * spdN + Math.cos(r.phase) * 0.05 * spdN - r.body.rotation.x) * Math.min(1, dt * 10)
          r.body.rotation.z += (Math.sin(r.phase) * 0.04 * spdN - r.body.rotation.z) * Math.min(1, dt * 10)
          this.syncMountedNomadPose(r, mv.moved ? mv.dx : 0, mv.moved ? mv.dz : 0, dt)
          applyWeaponIdlePose(r.raiderClass, r, true, Math.sin(r.phase) * 0.28, false)
          continue
        }
        r.phase += dt * 7
        const swing = Math.sin(r.phase) * 0.55
        r.legs[0].rotation.x = -swing * 0.8
        r.legs[1].rotation.x = swing * 0.8
        if (r.raiderClass === 'sword_shield') {
          r.shieldBlock = true
          r.body.rotation.y = 0
          r.body.rotation.x = 0.08
          if (r.slashArc) r.slashArc.visible = false
          r.arms[0].rotation.set(-1.05, 0, 0.26)
          r.arms[1].rotation.set(-0.55 + swing * 0.22, 0, -0.15)
          r.weapon.position.z = 0.04
          r.weapon.rotation.set(1.1, 0, 0)
        } else {
          r.meleeMode = false
          if (!stepSideSwordHolster(r, r.sideSwordHolster, false, dt, true, swing, false)) {
            if (!stepBackWeaponHolster(r.raiderClass, r, r.weaponHolster, chasingVictim, dt, true, swing, false)) {
              applyWeaponIdlePose(r.raiderClass, r, true, swing, false)
            }
          }
        }
        r.body.position.y = Math.abs(Math.sin(r.phase)) * 0.045
      } else {
        this.updateRaiderAntiStuck(r, dt, false)
        r.inCombat = true
        if (target) target.inCombat = true
        const yaw = Math.atan2(dx, dz)
        let delta = yaw - r.group.rotation.y
        delta = Math.atan2(Math.sin(delta), Math.cos(delta))
        r.group.rotation.y += delta * Math.min(1, dt * 10)
        r.swing += dt
        r.attackT += dt
        const strikeInterval = !targetIsGuard ? Math.max(lo.attackInterval, 1.0) : lo.attackInterval
        if (target && r.attackT >= strikeInterval) {
          // 命中後保留極小的攻擊進度，避免固定時間步長下剛好落在
          // 歸零邊界而看起來像停止攻擊；下一幀仍會從零開始累積下一擊。
          r.attackT = 0.0001
          if (!targetIsGuard) {
            this.hitCommoner(target, r, lo.attackDamage)
          } else {
            const hitKind: CombatHit['kind'] = lo.unitClass === 'spearman' ? 'spear' : 'slash'
            this.hitGuard(target, hitKind, lo.attackDamage, lo.armorPierce)
          }
        }
        const k = r.attackT / strikeInterval
        const poseRes = applyWeaponCombatPose(r.raiderClass, r, k, { slashOpacityScale: 0.75 })
        r.shieldBlock = poseRes.shieldBlock
        if (r.isNomad && r.horseRig) {
          r.body.rotation.y *= 0.85
          this.syncMountedNomadPose(r, 0, 0, dt)
        } else {
          for (const leg of r.legs) leg.rotation.x *= 0.85
          r.body.position.y = 0
        }
      }
    }
  }

  private updateRaid(dt: number): void {
    if (!this.raidsEnabled) {
      if (this.raiders.length || this.rebelNpcs.length) {
        for (const r of this.raiders) {
          this.group.remove(r.group)
          this.disposeObject(r.group)
        }
        this.raiders = []
        for (const npc of this.rebelNpcs) {
          npc.isRebel = false
          npc.rebelWeaponBonus = 0
          npc.rebelWeaponKind = 'none'
          if (npc.rebelWeaponMesh) {
            npc.arms[1]?.remove(npc.rebelWeaponMesh)
            this.disposeObject(npc.rebelWeaponMesh)
            npc.rebelWeaponMesh = null
          }
        }
        this.rebelNpcs = []
        this.clearProjectilePool()
        this.clearCannonFireEffects()
        this.banditWaveActive = false
        this.revoltWaveActive = false
        this.nomadWaveActive = false
        this.raiding = false
      }
      return
    }
    if (this.raiders.length) {
      this.updateRaiders(dt)
      this.updateRaiderVitals(dt)
      let raiderWrite = 0
      for (let raiderRead = 0; raiderRead < this.raiders.length; raiderRead += 1) {
        const raider = this.raiders[raiderRead]!
        if (!raider.gone) this.raiders[raiderWrite++] = raider
      }
      this.raiders.length = raiderWrite
    }
    // Clean up any dead/removed rebels from active rebel tracking.
    if (this.rebelNpcs.length) {
      let rebelWrite = 0
      for (let rebelRead = 0; rebelRead < this.rebelNpcs.length; rebelRead += 1) {
        const npc = this.rebelNpcs[rebelRead]!
        if (npc.isRebel && !npc.dead && npc.dying === 0 && !npc.gone && npc.hp > 0) this.rebelNpcs[rebelWrite++] = npc
      }
      this.rebelNpcs.length = rebelWrite
    }
    const hasLivingBandits = this.raiders.some(r => !r.isNomad && !r.gone && r.dying === 0)
    const hasAnyBandits = this.raiders.some(r => !r.isNomad && !r.gone)
    const hasLivingNomads = this.raiders.some(r => r.isNomad && !r.gone && r.dying === 0)
    const hasLivingRebels = this.rebelNpcs.length > 0

    if (this.banditWaveActive && !hasLivingBandits) {
      this.banditWaveActive = false
      this.banditNext = randomBanditInterval()
      this.announce?.('禁軍已平定盜匪，皇城復歸安寧。', 'good')
    } else if (!this.banditWaveActive && !hasLivingBandits && !hasAnyBandits) {
      this.banditNext -= dt
      if (this.banditNext <= 0) {
        this.banditNext = randomBanditInterval()
        const roll = rollBanditTrigger()
        this.lastBanditChance = roll.chance
        if (roll.triggered) {
          this.startRaid(false)
        }
      }
    }
    if (this.nomadWaveActive && !hasLivingNomads) {
      this.nomadWaveActive = false
      this.nomadNext = randomNomadInterval()
      this.announce?.('禁軍已擊退遊牧鐵騎，皇城復歸安寧。', 'good')
    } else if (!this.nomadWaveActive && !hasLivingNomads) {
      this.nomadNext -= dt
      if (this.nomadNext <= 0) {
        this.nomadNext = randomNomadInterval()
        const roll = rollNomadTrigger()
        this.lastNomadChance = roll.chance
        if (roll.triggered) {
          this.triggerNomadInvasion()
        }
      }
    }
    if (this.revoltWaveActive && !hasLivingRebels) {
      this.revoltWaveActive = false
      this.revoltNext = randomRevoltInterval()
      this.announce?.('禁軍已平定叛亂，皇城復歸安寧。', 'good')
    } else if (!this.revoltWaveActive && !hasLivingRebels) {
      this.revoltNext -= dt
      if (this.revoltNext <= 0) {
        this.revoltNext = randomRevoltInterval()
        const roll = rollMoraleRevoltTrigger(this.getCitizenMoodAverage() ?? this.city.morale)
        this.lastRevoltChance = roll.chance
        if (roll.triggered) {
          this.startRaid(true)
        }
      }
    }

    const nowLivingRaiders = this.raiders.some(r => !r.gone && r.dying === 0)
    const nowLivingRebels = this.rebelNpcs.length > 0
    this.raiding = nowLivingRaiders || nowLivingRebels
    this.raidRevolt = nowLivingRebels && !nowLivingRaiders
  }

  /**
   * Restore simulation visibility before the next AI tick. Rendering may hide
   * a root below, but it must never become an AI/gameplay state.
   */
  private restoreRenderVisibility(): void {
    // renderDistanceVisible 舊旗標曾把某個角色在其他流程中暫時設定的
    // visible=false 保存下來，下一幀又還原成 false，造成「模型消失但仍可被攻擊」。
    // 距離剔除是純渲染狀態，對仍在 Crowd scene 的 actor root 一律恢復，
    // 再由 applyRenderDistance 在本幀末重新套用距離隱藏。
    for (const root of this.culledActorRoots) {
      if (root.parent === this.group && root.userData.actorRoot) root.visible = true
      delete root.userData.renderDistanceVisible
    }
    this.culledActorRoots.length = 0
  }

  /**
   * Keep the lightweight simulation proxy in the scene while attaching the
   * expensive character hierarchy only when it is inside the first-person
   * visual range. This avoids traversing hundreds of body/weapon/HP meshes.
   */
  private setNpcVisualActive(npc: Npc, active: boolean): void {
    if (npc.dead || npc.dying > 0 || npc.gone || npc.visualActive === active) return
    if (active) {
      npc.group.add(npc.body, npc.bubble, npc.hpBar)
      npc.visualActive = true
      // 代理期間思想文字可能已更新；重新掛回時只補繪一次最新泡泡。
      npc.bubbleShown = ''
      if (npc.thought) this.drawBubble(npc, npc.thought)
      return
    }
    npc.group.remove(npc.body, npc.bubble, npc.hpBar)
    npc.visualActive = false
  }

  /** Hide actor roots outside the player's first-person render range. */
  applyRenderDistance(viewPos: THREE.Vector3 | null, maxDistance = FIRST_PERSON_VIEW_DISTANCE): void {
    if (!viewPos) return
    const maxDistanceSq = maxDistance * maxDistance
    for (const child of this.group.children) {
      if (!child.userData.actorRoot) continue
      const npc = child.userData.npc as Npc | undefined
      this.renderDistancePos.set(child.position.x, 0, child.position.z)
      const dx = this.renderDistancePos.x - viewPos.x
      const dz = this.renderDistancePos.z - viewPos.z
      if (dx * dx + dz * dz > maxDistanceSq) {
        if (npc) this.setNpcVisualActive(npc, false)
        this.culledActorRoots.push(child)
        child.visible = false
      } else {
        if (npc) this.setNpcVisualActive(npc, true)
        child.visible = true
      }
    }
  }

  private shouldSimulateNpc(npc: Npc, distance: number, hasView: boolean, dt: number): boolean {
    // 沒有第一人稱視點時是純邏輯／測試更新，不延遲既有行為。
    if (!hasView || !Number.isFinite(distance) || distance <= FIRST_PERSON_VIEW_DISTANCE) return true
    if (
      npc.inCombat ||
      npc.attackT > 0 ||
      npc.talking ||
      npc.chatPartner !== null ||
      npc.gatePost !== null ||
      npc.commandMode !== 'none' ||
      npc.isRebel ||
      this.isThreatAlive(npc.selfDefenseThreat) ||
      this.isThreatAlive(npc.alertedThreat)
    ) return true
    // 每名視野外 NPC 使用固定相位，每秒最多執行一次完整 AI／移動／動畫。
    // 這是時間桶而非 setTimeout，因此不會建立計時器，也不會產生 GC 尖峰。
    const previousBucket = Math.floor(this.clock - dt + npc.simulationPhase)
    const currentBucket = Math.floor(this.clock + npc.simulationPhase)
    return currentBucket !== previousBucket
  }

  /** 視野內或正在互動／戰鬥的角色才需要每幀物理校正。 */
  private isNearOrCriticalNpc(npc: Npc, viewPos?: THREE.Vector3): boolean {
    if (!viewPos) return true
    if (
      npc.inCombat ||
      npc.attackT > 0 ||
      npc.talking ||
      npc.chatPartner !== null ||
      npc.gatePost !== null ||
      npc.commandMode !== 'none' ||
      npc.isRebel ||
      this.isThreatAlive(npc.selfDefenseThreat) ||
      this.isThreatAlive(npc.alertedThreat)
    ) return true
    const dx = npc.group.position.x - viewPos.x
    const dz = npc.group.position.z - viewPos.z
    return dx * dx + dz * dz <= FIRST_PERSON_VIEW_DISTANCE * FIRST_PERSON_VIEW_DISTANCE
  }

  private isNearOrCriticalRaider(raider: Raider, viewPos?: THREE.Vector3): boolean {
    if (!viewPos || raider.inCombat) return true
    const dx = raider.group.position.x - viewPos.x
    const dz = raider.group.position.z - viewPos.z
    return dx * dx + dz * dz <= FIRST_PERSON_VIEW_DISTANCE * FIRST_PERSON_VIEW_DISTANCE
  }

  update(dt: number, emperor: THREE.Vector3 | null, active: boolean, viewPos?: THREE.Vector3): void {
    this.profiler.beginFrame()
    const totalStartedAt = this.profiler.begin('crowd/update-total')
    this.restoreRenderVisibility()
    this.clock += dt
    this.emperorPos = emperor
    this.listenerPos = viewPos ?? emperor
    this.city.raiding = this.raiding
    this.city.raidRevolt = this.raidRevolt
    if (this.talker) {
      const talkerPos = this.talker.group.position
      const distance = emperor ? talkerPos.distanceTo(emperor) : Infinity
      const invalid =
        !emperor ||
        this.talker.dead ||
        this.talker.dying > 0 ||
        this.talker.gone ||
        this.talker.hp <= 0 ||
        distance > 4.2
      if (invalid) this.endTalk()
    }
    // Combat is recalculated every frame; only fighters touched by an attack stop regenerating.
    for (const npc of this.npcs) npc.inCombat = false
    for (const raider of this.raiders) raider.inCombat = false
    if (active) {
      const populationStartedAt = this.profiler.begin('global/population')
      this.updatePopulation(dt)
      this.updateGatePostDeployment()
      this.profiler.end('global/population', populationStartedAt)

      const raidGateStartedAt = this.profiler.begin('raid/gate')
      this.updateRaid(dt)
      this.updateSouthGate(dt)
      this.updateOuterGates(dt)
      this.updateOuterGateRepairs(dt)
      if (this.palace.hpBarT > 0) this.palace.hpBarT = Math.max(0, this.palace.hpBarT - dt)
      if (this.palace.hitShake > 0) this.palace.hitShake = Math.max(0, this.palace.hitShake - dt * 1.4)
      this.profiler.end('raid/gate', raidGateStartedAt)

      const effectsStartedAt = this.profiler.begin('projectile/cannon/blood')
      this.updateProjectiles(dt)
      this.updateCannonFireEffects(dt)
      this.updateBloodParticles(dt)
      this.profiler.end('projectile/cannon/blood', effectsStartedAt)

      const squadStartedAt = this.profiler.begin('squad/patrol')
      this.squadSyncT -= dt
      if (this.squadSyncT <= 0) {
        this.squadSyncT = 1.2
        this.reconcileGuardSquads()
      }
      this.stepGuardSquads(dt)
      this.profiler.end('squad/patrol', squadStartedAt)
    }
    const corpsePositions = this.corpsePositions
    corpsePositions.length = 0
    for (const corpse of this.npcs) {
      if (corpse.dead && !corpse.gone) corpsePositions.push(corpse.group.position)
    }
    for (const corpse of this.raiders) {
      if (corpse.dying > 0 && !corpse.gone && corpse.group?.position) corpsePositions.push(corpse.group.position)
    }
    if (this.clock >= this.spatialGridNextRefreshAt) {
      this.spatialGridNextRefreshAt = this.clock + 0.1
      this.npcSpatialGrid.rebuild(this.npcs)
      const threatCandidates = this.threatCandidates
      threatCandidates.length = 0
      for (const raider of this.raiders) {
        if (!raider.gone && raider.dying === 0 && raider.hp > 0) threatCandidates.push(raider)
      }
      for (const rebel of this.rebelNpcs) {
        if (!rebel.gone && !rebel.dead && rebel.dying === 0 && rebel.hp > 0) threatCandidates.push(rebel)
      }
      this.threatSpatialGrid.rebuild(threatCandidates)
    }
    this.aiScheduler.beginFrame(this.npcs.length)
    const aiDeltaScale = this.aiScheduler.getDeltaScale()
    const npcStartedAt = this.profiler.begin('npc/perception-ai')
    for (let npcIndex = 0; npcIndex < this.npcs.length; npcIndex += 1) {
      const npc = this.npcs[npcIndex]!
      const aiSlot = this.aiScheduler.shouldProcess(npcIndex)
      if (!active) continue
      const pos = npc.group.position
      if (dt > 0.001) {
        const rawVx = (pos.x - npc.prevFrameX) / dt
        const rawVz = (pos.z - npc.prevFrameZ) / dt
        if (Math.hypot(rawVx, rawVz) < 12) {
          npc.velX = npc.velX * 0.45 + rawVx * 0.55
          npc.velZ = npc.velZ * 0.45 + rawVz * 0.55
        } else {
          npc.velX = 0
          npc.velZ = 0
        }
      }
      npc.prevFrameX = pos.x
      npc.prevFrameZ = pos.z
      const simulationView = viewPos ?? emperor
      const near = simulationView ? this.tmp.copy(simulationView).sub(pos).setY(0).length() : Infinity
      if (npc.dead || npc.dying > 0) {
        if (!npc.gone) {
          npc.dying += dt
          const done = this.applyDeathPose(
            npc.group,
            npc.body,
            npc.arms,
            npc.legs,
            npc.weapon,
            npc.hpBar,
            npc.deathMats,
            npc.dying,
            npc.deathPose ?? this.captureDeathPose(npc.body, npc.arms, npc.legs, npc.weapon),
            npc.fallDir,
            npc.fallRoll,
            npc.deathBaseY,
          )
          if (done) {
            npc.gone = true
            this.group.remove(npc.group)
            if (!npc.visualActive) {
              this.disposeObject(npc.body)
              this.disposeObject(npc.hpBar)
            }
            this.disposeObject(npc.group, npc.bubbleTex)
          }
        }
        continue
      }

      // Keep the death path and critical gameplay paths frame-synchronous;
      // only the expensive living-actor simulation is cadence-limited.
      if (!this.shouldSimulateNpc(npc, near, viewPos !== undefined, dt)) {
        npc.thoughtAge += dt
        continue
      }

      // A revolt uses the actual commoners already standing in the city. They
      // stop their civilian routine and join the fight from their current spots.
      if (npc.isRebel && this.raiding && this.rebelFightStep(npc, dt)) {
        if (this.clock - npc.emperorHurtAt >= 4.8) npc.thought = null
        continue
      }

      // Decay guard alert memory & update nighttime fire torches (到晚上時 士兵會拿起火把)!
      if (npc.kind === 'guard') {
        if (npc.alertTimer > 0) npc.alertTimer = Math.max(0, npc.alertTimer - dt)
        if (npc.alertTimer <= 0 || !this.isThreatAlive(npc.selfDefenseThreat)) npc.selfDefenseThreat = null
        if (npc.palaceAlertEpoch > 0 && this.clock >= this.palace.alertUntil) {
          npc.palaceAlertEpoch = 0
          npc.palaceAlertSlot = null
          if (npc.mind.goal.secretTopic === 'palace_alert') npc.mind.nextThinkAt = this.clock
        }
        if (!this.isThreatAlive(npc.alertedThreat)) {
          npc.alertedThreat = null
          npc.reportedByCommoner = false
        }
        if (npc.torch && npc.visualActive) {
          const bowOrXbowBusy =
            (npc.guardClass === 'archer' || npc.guardClass === 'crossbow') &&
            (npc.inCombat || npc.weaponHolster.state !== 'stowed' || npc.sideSwordHolster.state !== 'stowed')
          const shieldBusy = npc.guardClass === 'sword_shield' && npc.inCombat
          const nightTorchOn =
            (this.isNight || this.lanternStrength > 0.72) && !bowOrXbowBusy && !shieldBusy
          animateGuardTorch(npc.torch, this.clock, npc.phase, nightTorchOn)
          // Keep the torch mesh visible at night, but do not spend a dynamic
          // point-light pass on distant guards. The flame remains readable while
          // the expensive per-pixel lighting is reserved for the nearby crowd.
          if (npc.torch.light && near > 42) npc.torch.light.intensity = 0
          // Sword-and-shield guards stow their left-hand shield while carrying a nighttime torch!
          if (npc.offWeapon && npc.guardClass === 'sword_shield') {
            npc.offWeapon.visible = !nightTorchOn
          }
        }
      }

      const activeOrderEarly = npc.commandMode !== 'none' && this.clock < npc.commandUntil
      const palaceAlertActive =
        npc.kind === 'guard' &&
        npc.palaceAlertEpoch === this.palace.alertEpoch &&
        npc.palaceAlertEpoch > 0 &&
        this.clock < this.palace.alertUntil &&
        !!npc.palaceAlertSlot &&
        !npc.talking &&
        !npc.inCombat &&
        !activeOrderEarly
      if (palaceAlertActive && npc.palaceAlertSlot) {
        if (npc.wallRoute.length === 0) npc.target.set(npc.palaceAlertSlot.x, 0, npc.palaceAlertSlot.z)
        npc.mind.goal.elapsed = 0
        // 支援途中不盲目前往宮門：分批更新視線，發現敵人即解除支援勤務並由 fightStep 接手。
        if (this.clock >= npc.perceptionAt) {
          const supportThreat = this.findDetectedThreatForGuard(npc, true)
          npc.perceptionAt = this.clock + this.threatScanInterval(npc)
          if (supportThreat) {
            npc.palaceAlertEpoch = 0
            npc.palaceAlertSlot = null
            npc.alertedThreat = supportThreat
            npc.alertTimer = Math.max(npc.alertTimer, 24)
            npc.mind.goal.label = '皇宮支援途中發現敵人，立即迎擊'
            npc.mind.goal.reason = '前往皇宮大門支援時以視線發現敵人，解除支援行軍並搏鬥'
            npc.wait = 0
          }
        }
      }

      // Commoners and court officials use their own vision cone & hearing range to detect nearby
      // raiders, mounted nomads, or rebels and immediately flee away to safety (guard reporting disabled).
      const isCivilianOrOfficial = npc.kind === 'commoner' || npc.kind === 'official'
      if (this.raiding && isCivilianOrOfficial && !npc.isRebel && !npc.talking && !activeOrderEarly) {
        npc.reportGuard = null
        // Civilian perception is intentionally staggered. Combat guards still run their
        // full detection path in fightStep every frame, while peaceful citizens only need
        // a fresh flee decision a few times per second. The phase offset prevents 50+ NPCs
        // from performing the same expensive LOS scans on one render frame.
        if (this.clock >= npc.perceptionAt || !this.isThreatAlive(npc.spottedRaider)) {
          npc.spottedRaider = this.findDetectedThreatForCommoner(npc)
          npc.perceptionAt = this.clock + this.threatScanInterval(npc)
        }
        const seenThreat = npc.spottedRaider
        npc.spottedRaider = seenThreat
        if (seenThreat) {
          const awayX = pos.x - seenThreat.group.position.x
          const awayZ = pos.z - seenThreat.group.position.z
          const len = Math.hypot(awayX, awayZ) || 1
          const needNewFlee =
            npc.mind.goal.type !== 'flee' ||
            Math.hypot(npc.target.x - pos.x, npc.target.z - pos.z) < 2.2 ||
            len < 5.5
          if (needNewFlee) {
            this.stopProfessionWork(npc)
            npc.chatPartner = null
            npc.buildingErrandLeft = 0
            npc.sleeping = false
            const fx = THREE.MathUtils.clamp(pos.x + (awayX / len) * 18, -WORLD_BOUND + 6, WORLD_BOUND - 6)
            const fz = THREE.MathUtils.clamp(pos.z + (awayZ / len) * 18, -WORLD_BOUND + 6, WORLD_BOUND - 6)
            npc.mind.goal.type = 'flee'
            npc.mind.goal.label =
              npc.kind === 'official' ? '察覺賊亂，連忙避險逃離' : '撞見賊人，連忙奔逃避險'
            npc.target.set(fx, 0, fz)
            npc.wait = 0
            if (!npc.thought) {
              const isRebelThreat = 'isRebel' in seenThreat && seenThreat.isRebel
              const line =
                npc.kind === 'official'
                  ? isRebelThreat
                    ? '不好！有叛民作亂，快逃避鋒芒！'
                    : '大事不好！強盜殺過來了，快逃命啊！'
                  : isRebelThreat
                    ? '不好！有人造反了，快逃命啊！'
                    : '不好！有強盜來了，快逃命啊！'
              this.showThought(npc, line, 3.4, 'thought', false)
            }
          }
        }
      } else if (!this.raiding) {
        npc.spottedRaider = null
        npc.reportGuard = null
      }

      // Update autonomous drives and run Utility-AI planning when it's time to rethink.
      const nearestEnemy =
        this.raiding && isCivilianOrOfficial
          ? npc.spottedRaider
          : this.raiding
            ? npc.alertedThreat ?? npc.selfDefenseThreat
            : null
      const nearThreatDist = nearestEnemy ? Math.hypot(nearestEnemy.group.position.x - pos.x, nearestEnemy.group.position.z - pos.z) : Infinity
      if (aiSlot) tickNeeds(npc.mind, npc.kind, dt * aiDeltaScale, this.city, nearThreatDist < 12)
      if (aiSlot && npc.mind.request?.resolved && this.clock >= npc.mind.nextRequestAt && !npc.talking) {
        npc.mind.request = generateNpcRequest(npc.kind, npc.persona, this.city, npc.mind.rumor)
      }
      // Every official independently diagnoses what the empire needs most and goes do the RIGHT thing on their own!
      if (
        npc.kind === 'official' &&
        !this.raiding &&
        !npc.talking &&
        !npc.chatPartner &&
        !activeOrderEarly &&
        aiSlot &&
        this.clock >= npc.mind.nextInitiativeAt &&
        npc.mind.goal.type !== 'petition' &&
        npc.mind.goal.type !== 'investigate'
      ) {
        const plan = planOfficialRightAction(npc.title, npc.persona, this.city, npc.mind.rumor)
        npc.mind.nextInitiativeAt = this.clock + 42 + Math.random() * 20
        this.assignGoal(npc, {
          type: 'inspect',
          landmark: plan.landmark,
          label: plan.label,
          reason: plan.reason,
          duration: 7.5,
          elapsed: 0,
          secretTopic: 'official_initiative',
        })
        this.showThought(npc, plan.bubble, 4.2, 'thought', false)
      }

      // Notice when the Emperor jumps right nearby and react spontaneously!
      // Emergent confrontation: upright investigator catches a shady deal or slacking guard red-handed!
      if (aiSlot && npc.mind.goal.type === 'investigate' && !this.raiding) {
        const suspect = this.findNearestWithGoal(npc, 'secret_deal', 2.6) ?? this.findNearestWithGoal(npc, 'slack_off', 2.6)
        if (suspect) {
          const wasShady = suspect.mind.goal.type === 'secret_deal'
          this.turnTo(npc, suspect.group.position, dt, 12)
          this.turnTo(suspect, pos, dt, 12)
          npc.mind.caughtShadyCount += 1
          suspect.mood = THREE.MathUtils.clamp(suspect.mood - 14, 5, 100)
          if (wasShady) {
            this.showThought(npc, `大膽${suspect.name}！竟敢私下串通舞弊！`, 4.2, 'thought', false)
            this.showThought(suspect, '哎呀，大人誤會！我這就回殿前候著！', 3.8, 'thought', false)
            recordMemory(npc.mind, `當場撞破${suspect.name}在城中暗通私帳`)
            recordMemory(suspect.mind, `私下密會被${npc.name}撞個正著，狼狽脫身`)
            npc.mind.rumor = `${suspect.name}方才企圖私下搞鬼被抓包`
            this.assignGoal(suspect, { type: 'court', landmark: 'court', label: '被撞破後狼狽逃回殿前', reason: '急著撇清嫌疑', duration: 6, elapsed: 0 })
          } else {
            this.showThought(npc, `${suspect.name}！擅離職守偷買燒餅？快歸隊！`, 4.0, 'thought', false)
            this.showThought(suspect, '是、是！這就回營歸隊巡邏！', 3.4, 'thought', false)
            recordMemory(npc.mind, `在市集逮到${suspect.name}偷溜買餅`)
            recordMemory(suspect.mind, `偷溜買餅被${npc.name}喝斥，連忙歸隊`)
            this.assignGoal(suspect, { type: 'patrol_gate', landmark: 'barracks', label: '被喝斥後趕回軍營歸隊', reason: '不敢再偷懶', duration: 5, elapsed: 0 })
          }
          npc.mind.nextThinkAt = this.clock + 2.5
        }
      }

      // Active two-way autonomous peer conversation / debate (NPCs talking to each other!).
      if (npc.chatPartner && !this.raiding && !npc.talking) {
        const partner = npc.chatPartner
        const elevGap = Math.abs(partner.group.position.y - pos.y)
        if (partner.dead || partner.dying > 0 || partner.gone || partner.isRebel || partner.talking || elevGap > 2.0) {
          this.clearPeerChat(npc)
        } else {
          const cdx = partner.group.position.x - pos.x
          const cdz = partner.group.position.z - pos.z
          const cdist = Math.hypot(cdx, cdz)
          const chatReach = npc.working || partner.working ? 2.65 : 2.15
          if (cdist > chatReach && !npc.working) {
            // 士兵聊天時不應跨越城牆、城門或皇宮建築追逐聊天對象。
            // 編隊／站崗／碰撞校正可能在聊天開始後把雙方分開；若仍把
            // partner 當成移動目標，stepToward 會沿著牆面持續推進，形成
            // 「與某某人聊天但一直朝皇宮撞牆」的狀態。士兵在這種情況
            // 直接結束失效對話並停在目前可行位置，下一個 AI 週期再正常
            // 選擇巡邏、站崗或其他路徑；不影響平民短距離靠近交談。
            if (npc.kind === 'guard' && cdist > 3.25) {
              this.clearPeerChat(npc)
              npc.target.copy(pos)
              npc.wait = Math.max(npc.wait, 0.25)
              npc.stuckT = 0
              npc.mind.nextThinkAt = this.clock + 0.45
              this.applyGuardIdlePose(npc, false, 0, dt)
              continue
            }
            const cmv = this.stepToward(pos, partner.group.position, npc.speed * dt)
            this.turnTo(npc, partner.group.position, dt, 8)
            // Always bound chat approach time & abort immediately if blocked so chatting NPCs NEVER deadlock!
            npc.chatTimer -= dt * 0.55
            const netProg = Math.hypot(pos.x - npc.lastPos.x, pos.z - npc.lastPos.z)
            if (netProg >= 0.35) {
              npc.stuckT = 0
              npc.lastPos.copy(pos)
            } else {
              npc.stuckT += dt
            }
            if (npc.chatTimer <= 0 || (!cmv.moved && npc.stuckT > 1.2) || npc.stuckT > 2.0) {
              this.clearPeerChat(npc)
              npc.stuckT = 0
              npc.mind.nextThinkAt = this.clock + 0.4
            }
            npc.phase += dt * 6.5
            const swing = Math.sin(npc.phase) * 0.48
            npc.legs[0].rotation.x = -swing * 0.75
            npc.legs[1].rotation.x = swing * 0.75
            npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
          } else if (cdist > chatReach && npc.working) {
            // Shopkeeper waits at their shop counter facing the approaching customer & doorway!
            this.turnTo(npc, partner.group.position, dt, 8)
            for (const leg of npc.legs) leg.rotation.x *= 0.85
            npc.body.position.y = 0
          } else {
            this.turnTo(npc, partner.group.position, dt, 9)
            npc.chatTimer -= dt
            if (npc.pendingReply && npc.chatTimer < 2.5) {
              this.showThought(npc, npc.pendingReply, 3.4, 'thought', false)
              npc.pendingReply = null
            }
            const gesture = npc.mind.goal.type === 'debate' ? Math.sin(this.clock * 8) * 0.42 : Math.sin(this.clock * 3.5) * 0.14
            npc.arms[0].rotation.x = -0.35 + gesture
            npc.arms[1].rotation.x = npc.weaponArm ? -0.25 : -0.35 - gesture
            for (const leg of npc.legs) leg.rotation.x *= 0.85
            npc.body.position.y = 0
            if (npc.chatTimer <= 0) {
              npc.chatPartner = null
              partner.chatPartner = null
              npc.mind.nextThinkAt = this.clock + 0.4
            }
          }
        }
      }

      // Periodic Utility-AI re-evaluation (except squad guards marching in formation during peace).
      const inPeacetimeSquad =
        npc.kind === 'guard' &&
        ((!!npc.squadId && (!this.raiding || !npc.alertedThreat) && !palaceAlertActive) || npc.gatePost !== null)
      const inOuterGateRepair = npc.outerGateRepairSide !== null
      const pausedForTalk = npc.talking && !npc.orderActiveWhileTalking
      // Both ordinary citizens and civil officials use the same walk-up-to-the-Emperor protocol.
      const canPetition = npc.kind === 'commoner' || npc.kind === 'official'
      const hasPetitionGoal = canPetition && npc.mind.goal.type === 'petition' && !!emperor && !npc.isRebel
      if (npc.commandMode !== 'none' && this.clock >= npc.commandUntil) {
        npc.commandMode = 'none'
        npc.commandEmote = 'none'
        npc.commandEmoteLeft = 0
        npc.commandJumpY = 0
        npc.commandJumpVy = 0
        npc.commandCustomTask = null
        npc.body.position.y = 0
      }
      const underImperialOrder = npc.commandMode !== 'none' && this.clock < npc.commandUntil
      if (npc.working && (pausedForTalk || npc.isRebel || npc.inCombat || this.raiding)) {
        this.stopProfessionWork(npc)
      }
      if (npc.buildingErrandLeft > 0 && (pausedForTalk || npc.isRebel || npc.inCombat || this.raiding)) {
        this.wakeUpFromSleep(npc)
        npc.buildingErrandLeft = 0
        npc.activeBuildingId = null
      }
      if (!hasPetitionGoal && !inOuterGateRepair && !npc.working && !pausedForTalk && !underImperialOrder && !npc.chatPartner && !this.raiding && !npc.isRebel && !inPeacetimeSquad && npc.buildingErrandLeft <= 0 && this.clock >= npc.nextWorkAt && npc.mind.goal.secretTopic !== 'profession_work' && npc.mind.goal.secretTopic !== 'building_visit') {
        const def = npc.workDef
        const workBuilding =
          npc.kind === 'commoner' && Math.random() < 0.82
            ? (def.outerBuilding ? OUTER_BUILDING_MAP[def.outerBuilding] : getOuterBuildingForProfession(npc.title, npc.homeHouseId.length))
            : null
        if (workBuilding) {
          this.assignBuildingVisit(npc, workBuilding, true)
        } else {
        this.assignGoal(npc, {
          type: npc.kind === 'official' ? 'inspect' : npc.kind === 'guard' ? 'patrol_gate' : 'trade',
          landmark: def.landmark,
          label: `準備${def.jobLabel}`,
          reason: `到了${def.title}忙活本職的時候`,
          duration: 18,
          elapsed: 0,
          secretTopic: 'profession_work',
        })
        npc.wait = 0
        }
      }
      if (!hasPetitionGoal && !inOuterGateRepair && !palaceAlertActive && !pausedForTalk && !underImperialOrder && !npc.chatPartner && !inPeacetimeSquad && !npc.working && npc.buildingErrandLeft <= 0) {
        if (npc.wallRoute.length > 0 && !this.raiding) {
          // Continue scenic wall walk waypoint chain without interrupting mid-staircase.
        } else {
        npc.mind.goal.elapsed += dt
        const urgentRaid = this.raiding && npc.kind !== 'guard' && npc.mind.goal.type !== 'flee' && npc.mind.goal.type !== 'warn_guard' && nearThreatDist < 20
        if (urgentRaid || (aiSlot && (this.clock >= npc.mind.nextThinkAt || npc.mind.goal.elapsed >= npc.mind.goal.duration))) {
          let nearCorpseDist = Infinity
          for (const corpse of corpsePositions) {
            nearCorpseDist = Math.min(nearCorpseDist, Math.hypot(corpse.x - pos.x, corpse.z - pos.z))
          }
          const nextGoal = chooseAutonomousGoal(npc.mind, {
            role: npc.kind,
            persona: npc.persona,
            mood: npc.mood,
            hp: npc.hp,
            inCombat: npc.inCombat,
            isRebel: npc.isRebel,
            raiding: this.raiding,
            raidRevolt: this.raidRevolt,
            nearThreatDist,
            nearCorpseDist,
            nearEmperorDist: near,
            hasPeerAvailable: this.clock >= npc.mind.nextChatAt && !!this.findPeerFor(npc),
            hasGuardToWarn: !!this.nearestGuard(pos),
            hasPreacherNearby: !!this.findNearestWithGoal(npc, 'preach', 14),
            hasShadySuspectNearby:
              !!this.findNearestWithGoal(npc, 'secret_deal', 11) || !!this.findNearestWithGoal(npc, 'slack_off', 11),
            city: this.city,
          })
          this.assignGoal(npc, nextGoal)
          npc.mind.nextThinkAt = this.clock + 4.5 + Math.random() * 5.5
          if (
            !this.raiding &&
            (npc.kind === 'commoner' || npc.kind === 'official') &&
            pos.y < 1 &&
            (nextGoal.type === 'rest' || nextGoal.type === 'inspect' || nextGoal.type === 'trade') &&
            Math.random() < 0.14
          ) {
            this.startWallStroll(npc)
          }
          // Record memorable autonomous initiatives and surface an organic thought bubble.
          if (nextGoal.type === 'preach' || nextGoal.type === 'secret_deal' || nextGoal.type === 'petition' || nextGoal.type === 'slack_off' || nextGoal.type === 'flee' || nextGoal.type === 'warn_guard' || nextGoal.type === 'mourn') {
            recordMemory(npc.mind, nextGoal.label)
            const bubble = pickActivityBubble(npc.kind, npc.persona, nextGoal, this.city, npc.mood, npc.mind.rumor)
            this.showThought(npc, bubble, 4.2, 'thought', false)
          }
        }
        }
      }

      const sleepMarker = npc.kind === 'commoner' && npc.sleeping
      if (sleepMarker) {
        // Sleeping villagers use the same canonical overhead Sprite, but it is rendered
        // as a persistent Zzz marker instead of a thought bubble. This also clears a
        // previous thought immediately so no stale speech box remains above the bed.
        npc.thought = null
        npc.thoughtAge = 0
        if (npc.bubbleShown !== 'Zzz') this.drawBubble(npc, 'Zzz')
      } else if (npc.thought) {
        // Thoughts surface now and then; the closer the emperor, the more likely to be seen.
        npc.thoughtAge += dt
        if (npc.thoughtAge > 4.6) {
          npc.thought = null
        }
      } else {
        npc.thoughtNext -= dt
        if (npc.thoughtNext <= 0) {
          if (near < 19 && Math.random() < 0.65) {
            if (Math.random() < 0.58) {
              const line = pickActivityBubble(npc.kind, npc.persona, npc.mind.goal, this.city, npc.mood, npc.mind.rumor)
              this.showThought(npc, line, 4.4, 'thought', false)
            } else {
              this.showThought(npc, this.pickThought(npc, near))
            }
          }
          npc.thoughtNext = 8 + Math.random() * 10
        }
      }
      // Keep the bubble's world scale fixed so the 34px glyphs never change size based on
      // camera distance; only perspective naturally changes its apparent screen size.
      const camDist = viewPos ? pos.distanceTo(viewPos) : near
      const bubbleW = typeof npc.bubble.userData.bubbleWidthScale === 'number' ? npc.bubble.userData.bubbleWidthScale : 2.5
      const bubbleH = typeof npc.bubble.userData.bubbleHeightScale === 'number' ? npc.bubble.userData.bubbleHeightScale : 1.32
      npc.bubble.scale.set(bubbleW, bubbleH, 1)
      const bubbleOn = (sleepMarker || (!!npc.thought && !npc.talking)) && camDist > 0.65 && camDist < 24
      const want = sleepMarker ? (bubbleOn ? 1 : 0) : bubbleOn ? Math.min(1, npc.thoughtAge * 3) * Math.min(1, (4.6 - npc.thoughtAge) * 2) : 0
      const mat = npc.bubble.material as THREE.SpriteMaterial
      mat.opacity += (want - mat.opacity) * Math.min(1, dt * 8)
      npc.bubble.visible = mat.opacity > 0.02
      npc.bubble.position.y = 2.12 - npc.bow * 0.1 - npc.kneel * 0.4

      // Guards assigned to an outer gate physically walk to the leaf and pull/push it first.
      if (npc.kind === 'guard' && npc.gateSide !== null && !npc.talking && this.stepOuterGateOperator(npc, dt)) {
        continue
      }
      // Nearby melee guards not holding a gate leaf form an inner sentry line while the gate is operated.
      if (npc.kind === 'guard' && npc.outerGateSentrySide !== null && !npc.talking && this.stepOuterGateSentry(npc, dt)) {
        continue
      }
      // 皇宮大門關閉後，原左右拉門兵留在門內側警戒；發現敵人時解除待命，
      // 回傳 false 讓下方既有 fightStep() 在同一幀接手搏鬥。
      if (npc.kind === 'guard' && npc.palaceGateSentryRole !== 'none' && !npc.talking && this.stepPalaceGateSentry(npc, dt)) {
        continue
      }
      // Guards assigned to close or reopen the South Gate push the heavy doors with two-handed effort!
      // Gate operators must finish the physical door motion even while nearby guards remain
      // in a palace-alert posture. Otherwise the state can stay "opening" with the leaves
      // still shut because palaceAlertActive skips this branch every frame.
      if (npc.kind === 'guard' && npc.gateSide === null && npc.gateRole !== 'none' && !npc.talking && this.stepGateOperator(npc, dt)) {
        continue
      }

      // During a raid the guards leave the emperor's side to deal with the bandits.
      const blockingOrderMode =
        npc.commandMode === 'follow' ||
        npc.commandMode === 'hold' ||
        npc.commandMode === 'kneel' ||
        npc.commandMode === 'sit' ||
        npc.commandMode === 'crouch' ||
        npc.commandMode === 'prone' ||
        npc.commandMode === 'self_execute' ||
        npc.commandMode === 'attack' ||
        npc.commandMode === 'flee_emperor' ||
        npc.commandMode === 'emote'
      const hasExplicitGuardThreat =
        npc.kind === 'guard' && this.isThreatAlive(npc.selfDefenseThreat) && npc.alertTimer > 0
      // 皇宮大門緊閉時，城牆上與城內巡邏的弓弩手優先小跑步部署到南門上方城垛。
      // 函式若回傳 false 代表已透過 LOS 看見敵人，讓下方既有 fightStep 立即接手射擊。
      if (
        !palaceAlertActive &&
        !blockingOrderMode &&
        npc.kind === 'guard' &&
        !npc.talking &&
        this.stepClosedPalaceRangedBattlement(npc, dt)
      ) {
        continue
      }
      if (
        (this.raiding || this.raiders.length > 0 || this.rebelNpcs.length > 0 || hasExplicitGuardThreat) &&
        npc.kind === 'guard' &&
        !npc.talking &&
        (!blockingOrderMode || hasExplicitGuardThreat) &&
        this.fightStep(npc, dt)
      ) {
        if (!hasExplicitGuardThreat && this.clock - npc.emperorHurtAt >= 4.8 && this.clock - npc.closedGateThinkAt >= 4.6) npc.thought = null
        continue
      }
      if (npc.kind === 'commoner' && this.stepOuterGateRepair(npc, dt)) continue
      if (npc.kind === 'guard' && this.stepGatePost(npc, dt)) continue
      if (npc.kind === 'guard' && npc.guardClass === 'crossbow') {
        if (npc.inCombat) {
          npc.rangedNoFireT = 0
        } else {
          npc.rangedNoFireT += dt
          if (npc.rangedNoFireT >= 3) {
            stepBackWeaponHolster('crossbow', npc, npc.weaponHolster, false, dt, false, 0, false)
          }
        }
      }
      // When the South Gate is closing or shut (and no enemy is already inside), all available inside guards
      // automatically form a disciplined garrison battle line + 20 Palace Entrance forward-spear phalanx!
      if (
        npc.kind === 'guard' &&
        !npc.talking &&
        !blockingOrderMode &&
        !palaceAlertActive &&
        this.stepClosedGateGarrisonFormation(npc, dt)
      ) {
        continue
      }
      if (npc.chatPartner && !this.raiding) continue

      if (!palaceAlertActive && !blockingOrderMode && !npc.talking && !npc.inCombat && this.stepWallRangedBattlement(npc, dt)) {
        continue
      }

      if (npc.working) {
        npc.workLeft -= dt
        npc.workPhase += dt
        if (npc.buildingFace) {
          const faceYaw = Math.atan2(npc.buildingFace.x - pos.x, npc.buildingFace.z - pos.z)
          const dYaw = Math.atan2(Math.sin(faceYaw - npc.group.rotation.y), Math.cos(faceYaw - npc.group.rotation.y))
          npc.group.rotation.y += dYaw * Math.min(1, dt * 6)
        }
        animateProfessionWork(npc.workDef.anim, npc.arms, npc.body, npc.workPhase)
        if (npc.kind === 'guard' && npc.guardClass === 'archer' && npc.weapon) {
          updateArcherBowDraw(npc.weapon, Math.max(0, Math.sin(npc.workPhase * 2.2)), true)
        } else if (npc.kind === 'guard' && npc.guardClass === 'sword_shield' && npc.weapon) {
          // Practice authentic outward sword cleaves during guard drills too!
          const drill = computeSwordSlashPose((npc.workPhase * 0.65) % 1)
          npc.arms[0].rotation.set(-1.05, 0, 0.25)
          npc.arms[1].rotation.set(drill.armRotX, 0, drill.armRotZ)
          npc.body.rotation.y = drill.bodyRotY
          npc.body.rotation.x = drill.bodyRotX
          npc.weapon.position.z = drill.weaponPosZ
          npc.weapon.rotation.x = drill.weaponRotX
          if (npc.slashArc) {
            npc.slashArc.visible = drill.slashAlpha > 0.08
            npc.slashArc.rotation.z = drill.slashSpinZ
            ;(npc.slashArc.material as THREE.MeshBasicMaterial).opacity = drill.slashAlpha * 0.45
          }
        }
        for (const leg of npc.legs) leg.rotation.x *= 0.85
        if (npc.workLeft <= 0) {
          this.stopProfessionWork(npc)
          npc.activeBuildingId = null
          npc.buildingFace = null
          npc.buildingSpotActivity = null
          const [cdMin, cdMax] = npc.workDef.cooldown
          npc.nextWorkAt = this.clock + cdMin + Math.random() * (cdMax - cdMin)
          npc.mind.nextThinkAt = this.clock + 0.5
        }
        continue
      }

      // Indoor visit / errand animation (shopping, drinking tea, studying, resting at home inside an Outer Town building)
      if (npc.buildingErrandLeft > 0) {
        npc.buildingErrandLeft -= dt
        npc.phase += dt * 2.4
        if (npc.sleeping) {
          // Lying comfortably on top of the timber bed & quilt inside the commoner house with calm breathing!
          const breath = Math.sin(this.clock * 1.8 + npc.phase * 0.1) * 0.025
          npc.group.rotation.y = Math.PI / 2
          npc.body.position.set(0, 0.78 + breath, -0.55)
          npc.body.rotation.set(Math.PI / 2, 0, 0)
          npc.arms[0].rotation.set(0.12, 0, 0.1)
          npc.arms[1].rotation.set(0.12, 0, -0.1)
          npc.legs[0].rotation.set(0.05, 0, 0)
          npc.legs[1].rotation.set(-0.04, 0, 0)
          npc.mind.needs.energy = Math.min(100, npc.mind.needs.energy + dt * 16)
          npc.mood = Math.min(100, npc.mood + dt * 0.8)
        } else {
          if (npc.buildingFace) {
            const faceYaw = Math.atan2(npc.buildingFace.x - pos.x, npc.buildingFace.z - pos.z)
            const dYaw = Math.atan2(Math.sin(faceYaw - npc.group.rotation.y), Math.cos(faceYaw - npc.group.rotation.y))
            npc.group.rotation.y += dYaw * Math.min(1, dt * 6)
          }
          const gesture = Math.sin(npc.phase) * 0.22
          npc.arms[0].rotation.x = -0.32 + gesture
          npc.arms[1].rotation.x = -0.32 - gesture * 0.7
          for (const leg of npc.legs) leg.rotation.x *= 0.85
          npc.body.position.y = Math.abs(Math.sin(npc.phase * 0.6)) * 0.015
          // Visiting citizen inside a profession shop also has an ongoing chance to strike up a chat with the shopkeeper!
          if (!this.raiding && npc.kind === 'commoner' && npc.activeBuildingId && !npc.chatPartner && this.clock >= npc.mind.nextChatAt) {
            const visitB = OUTER_BUILDING_MAP[npc.activeBuildingId]
            if (visitB && visitB.category === 'profession' && Math.random() < dt * 0.25) {
              const keeper = this.findActiveShopkeeper(visitB.id, npc)
              if (keeper) {
                this.startShopVisitChat(npc, keeper, visitB)
              }
            }
          }
        }
        if (npc.buildingErrandLeft <= 0) {
          this.wakeUpFromSleep(npc)
          npc.activeBuildingId = null
          npc.buildingFace = null
          npc.buildingSpotActivity = null
          npc.mind.nextThinkAt = this.clock + 0.35
          npc.wait = 0.2
        }
        continue
      }

      // Imperial emote execution (jump / dance / spin / cheer) plays immediately even while chat box is visible!
      // Imperial self-execution decree ("自裁 / 賜死"): brief final kneel/bow, then die with full death animation & voice!
      if (npc.commandMode === 'self_execute') {
        if (emperor) this.turnTo(npc, emperor, dt, 8)
        npc.commandSelfExecT -= dt
        npc.kneel = Math.min(1, npc.kneel + dt * 2.8)
        npc.bow = Math.min(1, npc.bow + dt * 2.2)
        npc.body.position.y = -npc.kneel * 0.32
        npc.body.rotation.x = npc.bow * 0.48
        npc.arms[0].rotation.x = -0.85
        npc.arms[1].rotation.x = -1.15
        if (npc.commandSelfExecT <= 0) {
          npc.commandMode = 'none'
          npc.commandUntil = 0
          this.spawnBloodSplash(npc.group.position, 'slash')
          npc.hp = 0
          this.killNpc(npc)
        }
        continue
      }

      // Imperial kneel decree ("跪下 / 下跪"): hold deep kneeling pose indefinitely until told "平身 / 起來"!
      if (npc.commandMode === 'kneel' && this.clock < npc.commandUntil) {
        if (emperor) this.turnTo(npc, emperor, dt, 7)
        npc.kneel = Math.min(1, npc.kneel + dt * 5)
        npc.bow = Math.min(1, npc.bow + dt * 4)
        npc.body.position.y = -0.34 * npc.kneel
        npc.body.rotation.x = 0.28 * npc.bow
        npc.legs[0].rotation.x = 1.15 * npc.kneel
        npc.legs[1].rotation.x = 1.15 * npc.kneel
        npc.arms[0].rotation.x = -0.55 * npc.kneel
        npc.arms[1].rotation.x = -0.55 * npc.kneel
        continue
      }

      // Imperial posture decrees (sit / crouch / prone-play-dead): hold until told "起來 / 退下"!
      if ((npc.commandMode === 'sit' || npc.commandMode === 'crouch' || npc.commandMode === 'prone') && this.clock < npc.commandUntil) {
        if (npc.commandMode === 'prone') {
          npc.body.position.y = 0.22
          npc.body.rotation.set(Math.PI * 0.48, 0, 0)
          npc.arms[0].rotation.set(0.2, 0, 0.35)
          npc.arms[1].rotation.set(0.2, 0, -0.35)
          npc.legs[0].rotation.set(0.1, 0, 0)
          npc.legs[1].rotation.set(-0.1, 0, 0)
        } else if (npc.commandMode === 'crouch') {
          if (emperor) this.turnTo(npc, emperor, dt, 6)
          npc.body.position.y = -0.36
          npc.body.rotation.set(0.22, 0, 0)
          npc.legs[0].rotation.x = -0.95
          npc.legs[1].rotation.x = -0.95
          npc.arms[0].rotation.x = -0.6
          npc.arms[1].rotation.x = -0.6
        } else {
          if (emperor) this.turnTo(npc, emperor, dt, 6)
          npc.body.position.y = -0.44
          npc.body.rotation.set(-0.08, 0, 0)
          npc.legs[0].rotation.x = -1.45
          npc.legs[1].rotation.x = -1.45
          npc.arms[0].rotation.x = -0.35
          npc.arms[1].rotation.x = -0.35
        }
        continue
      }

      // Imperial attack order ("打他 / 殺了某某 / 打平民 / 打士兵 / 打強盜"): chase and fight the target in real 3D!
      if (npc.commandMode === 'attack' && this.clock < npc.commandUntil) {
        const tgt = npc.commandAttackTarget
        const tgtAlive = !!tgt && !tgt.gone && tgt.dying === 0 && tgt.hp > 0 && (!('dead' in tgt) || !tgt.dead)
        if (!tgtAlive || !tgt) {
          npc.commandMode = 'none'
          npc.commandAttackTarget = null
          npc.commandUntil = 0
          this.showThought(npc, '目標已伏法，謹向陛下覆命！', 3.6, 'thought', false)
          continue
        }
        npc.inCombat = true
        if ('inCombat' in tgt) tgt.inCombat = true
        const tPos = tgt.group.position
        if (this.handleClosedSouthGateDetour(npc, tPos)) {
          npc.commandMode = 'none'
          npc.commandAttackTarget = null
          npc.commandUntil = 0
          continue
        }
        const adx = tPos.x - pos.x
        const adz = tPos.z - pos.z
        const adist = Math.hypot(adx, adz)
        this.turnTo(npc, tPos, dt, 10)
        const reach = npc.kind === 'guard' && npc.loadout && !npc.loadout.ranged ? npc.loadout.attackRange : 1.7
        if (adist > reach) {
          const mv = this.stepToward(pos, tPos, npc.speed * 1.45 * dt, this.combatNavigationKey(tgt))
          // stepToward may choose a stair or wall route whose actual horizontal direction
          // differs from the target vector. Turn after moving so commanded civilians face
          // the direction they are really walking instead of sliding sideways/backwards.
          if (mv.moved) {
            const moveYaw = Math.atan2(mv.dx, mv.dz)
            let moveDelta = moveYaw - npc.group.rotation.y
            moveDelta = Math.atan2(Math.sin(moveDelta), Math.cos(moveDelta))
            npc.group.rotation.y += moveDelta * Math.min(1, dt * 14)
          }
          npc.phase += dt * 9
          const sw = Math.sin(npc.phase) * 0.6
          npc.legs[0].rotation.x = -sw * 0.85
          npc.legs[1].rotation.x = sw * 0.85
          npc.arms[0].rotation.x = sw * 0.6
          npc.arms[1].rotation.x = -sw * 0.6
          npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.05
        } else {
          npc.attackT += dt
          const interval = 0.85
          if (npc.attackT >= interval) {
            npc.attackT = 0
            const dmg =
              npc.kind === 'guard' && npc.loadout
                ? npc.loadout.ranged
                  ? RANGED_SIDEARM_DAMAGE
                  : npc.loadout.attackDamage
                : BASE_NPC_ATTACK + (npc.rebelWeaponBonus || 3)
            const hitSound: 'slash' | 'melee' = npc.kind === 'guard' ? 'slash' : 'melee'
            if ('kind' in tgt && tgt.kind === 'guard') {
              this.hitGuard(tgt, hitSound, dmg, 0, npc)
            } else {
              this.hitRaider(tgt, dmg, 0, hitSound, npc)
            }
          }
          const p = npc.attackT / interval
          const punch = Math.sin(p * Math.PI)
          npc.arms[1].rotation.x = -0.35 - punch * 1.45
          npc.arms[0].rotation.x = -0.25 + punch * 0.45
          npc.body.rotation.y = (0.5 - p) * 0.32
        }
        continue
      }

      // Imperial run-in-circle exercise order ("繞圈 / 跑圈")
      if (npc.commandMode === 'run_circle' && this.clock < npc.commandUntil) {
        npc.commandCircleAngle += dt * 1.45
        const rad = 4.2
        const goalX = npc.commandCircleCenter.x + Math.cos(npc.commandCircleAngle) * rad
        const goalZ = npc.commandCircleCenter.z + Math.sin(npc.commandCircleAngle) * rad
        const mv = this.stepToward(pos, this.npcMoveTarget.set(goalX, pos.y, goalZ), npc.speed * 1.55 * dt)
        if (mv.moved) npc.group.rotation.y = Math.atan2(mv.dx, mv.dz)
        npc.phase += dt * 10
        const sw = Math.sin(npc.phase) * 0.65
        npc.legs[0].rotation.x = -sw * 0.85
        npc.legs[1].rotation.x = sw * 0.85
        npc.arms[0].rotation.x = sw * 0.7
        npc.arms[1].rotation.x = -sw * 0.7
        npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.06
        continue
      }

      // Imperial emote execution (jump / dance / spin / cheer / bow / laugh / cry / sing / heal) plays immediately!
      if (npc.commandMode === 'emote' && npc.commandEmoteLeft > 0) {
        npc.commandEmoteLeft -= dt
        npc.phase += dt * 7.5
        if (npc.commandEmote === 'jump') {
          npc.commandJumpVy -= 14.5 * dt
          npc.commandJumpY += npc.commandJumpVy * dt
          if (npc.commandJumpY <= 0) {
            npc.commandJumpY = 0
            npc.commandJumpVy = npc.commandEmoteLeft > 0.35 ? 4.6 : 0
          }
          npc.body.position.y = npc.commandJumpY
          npc.arms[0].rotation.x = -1.35
          npc.arms[1].rotation.x = -1.35
          npc.legs[0].rotation.x = npc.commandJumpY > 0.08 ? 0.35 : 0
          npc.legs[1].rotation.x = npc.commandJumpY > 0.08 ? -0.35 : 0
        } else if (npc.commandEmote === 'spin') {
          npc.group.rotation.y += dt * 5.2
          npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.09
          npc.arms[0].rotation.set(-0.4, 0, 0.7)
          npc.arms[1].rotation.set(-0.4, 0, -0.7)
        } else if (npc.commandEmote === 'bow') {
          if (emperor) this.turnTo(npc, emperor, dt, 8)
          const depth = Math.sin(Math.min(1, npc.commandEmoteLeft / 2.8) * Math.PI)
          npc.body.rotation.x = 0.65 * depth
          npc.arms[0].rotation.set(-0.55 * depth, 0, 0.22 * depth)
          npc.arms[1].rotation.set(-0.55 * depth, 0, -0.22 * depth)
        } else if (npc.commandEmote === 'laugh') {
          const bob = Math.abs(Math.sin(npc.phase * 2.2))
          npc.body.rotation.x = -0.18 - bob * 0.14
          npc.body.position.y = bob * 0.06
          npc.arms[0].rotation.set(-0.6, 0, 0.4)
          npc.arms[1].rotation.set(-0.6, 0, -0.4)
        } else if (npc.commandEmote === 'cry') {
          const sob = Math.sin(npc.phase * 1.9) * 0.08
          npc.body.rotation.x = 0.25 + sob
          npc.arms[0].rotation.set(-1.45, 0, -0.3)
          npc.arms[1].rotation.set(-1.45, 0, 0.3)
        } else if (npc.commandEmote === 'heal') {
          npc.body.position.y = -0.22
          npc.body.rotation.x = 0.16
          npc.arms[0].rotation.set(-0.85, 0, 0.25)
          npc.arms[1].rotation.set(-0.85, 0, -0.25)
          npc.legs[0].rotation.x = 0.6
          npc.legs[1].rotation.x = 0.6
        } else {
          // dance / cheer / sing
          const wave = Math.sin(npc.phase * 1.4)
          npc.body.position.y = Math.abs(wave) * 0.12
          npc.body.rotation.z = wave * 0.12
          npc.arms[0].rotation.set(-1.35 + wave * 0.45, 0, 0.35)
          npc.arms[1].rotation.set(-1.35 - wave * 0.45, 0, -0.35)
          npc.legs[0].rotation.x = wave * 0.35
          npc.legs[1].rotation.x = -wave * 0.35
        }
        if (npc.commandEmoteLeft <= 0) {
          npc.commandMode = 'none'
          npc.commandEmote = 'none'
          npc.commandJumpY = 0
          npc.commandJumpVy = 0
          npc.body.position.y = 0
          npc.body.rotation.set(0, 0, 0)
          npc.arms[0].rotation.z = 0
          npc.arms[1].rotation.z = 0
          npc.legs[0].rotation.x = 0
          npc.legs[1].rotation.x = 0
        }
        continue
      }

      // Imperial hold-position order: stand alert right on the spot!
      if (npc.commandMode === 'hold' && this.clock < npc.commandUntil) {
        if (emperor) this.turnTo(npc, emperor, dt, 6)
        npc.body.position.y = 0
        npc.body.rotation.x = 0
        if (npc.kind === 'guard') {
          this.applyGuardIdlePose(npc, false, 0, dt)
        } else {
          for (const arm of npc.arms) arm.rotation.x *= 0.85
        }
        for (const leg of npc.legs) leg.rotation.x *= 0.85
        continue
      }

      // Imperial follow-emperor order: actively escort and follow wherever the Emperor goes!
      if (npc.commandMode === 'follow' && this.clock < npc.commandUntil && emperor) {
        const dxEmp = emperor.x - pos.x
        const dzEmp = emperor.z - pos.z
        const distEmp = Math.hypot(dxEmp, dzEmp)
        if (distEmp > 2.6) {
          const followTarget = this.npcFollowTarget.set(
            emperor.x - (dxEmp / distEmp) * 1.9,
            emperor.y > 4 ? WALL_DECK_Y : 0,
            emperor.z - (dzEmp / distEmp) * 1.9,
          )
          const followSpeed = distEmp > 6 ? npc.speed * 1.55 : npc.speed * 1.25
          const moved = this.stepToward(pos, followTarget, followSpeed * dt)
          if (moved.moved) {
            npc.group.rotation.y = Math.atan2(moved.dx, moved.dz)
            npc.phase += dt * 7.5
            const swing = Math.sin(npc.phase) * 0.52
            npc.legs[0].rotation.x = -swing * 0.78
            npc.legs[1].rotation.x = swing * 0.78
            if (npc.kind === 'guard') {
              this.applyGuardIdlePose(npc, true, swing, dt)
            } else {
              npc.arms[0].rotation.x = swing * 0.52
              npc.arms[1].rotation.x = -swing * 0.52
            }
            npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.04
          }
        } else {
          this.turnTo(npc, emperor, dt, 7)
          npc.body.position.y = 0
          for (const leg of npc.legs) leg.rotation.x *= 0.85
          if (npc.kind === 'guard') this.applyGuardIdlePose(npc, false, 0, dt)
        }
        continue
      }

      if (pausedForTalk) {
        if (emperor) this.turnTo(npc, emperor, dt, 8)
        npc.bow = 0
        npc.kneel = 0
        npc.body.rotation.x = 0
        npc.body.position.y = 0
        if (npc.kind === 'guard') {
          this.applyGuardIdlePose(npc, false, 0, dt)
        } else {
          for (const arm of npc.arms) arm.rotation.x = -0.25
        }
        for (const leg of npc.legs) leg.rotation.x = 0
        continue
      }

      // Petitioners are not ordinary wanderers while approaching: they run to the Emperor,
      // then stop at the first close position. They do not follow him after arriving;
      // five seconds later the ordinary Utility-AI takes over again.
      // Combat, orders, raids and conversations above still have priority.
      if (hasPetitionGoal && !underImperialOrder && !npc.chatPartner && !npc.inCombat && !this.raiding) {
        const ex = emperor!.x - pos.x
        const ez = emperor!.z - pos.z
        const emperorDist = Math.hypot(ex, ez)
        const standDist = emperor!.y > 3.5 ? 2.25 : 1.85
        if (emperorDist > standDist + 0.38) {
          const target =
            emperorDist > 0.001
              ? this.sanitizeGroundTarget(
                  emperor!.x - (ex / emperorDist) * standDist,
                  emperor!.z - (ez / emperorDist) * standDist,
                  true,
                )
              : this.sanitizeGroundTarget(pos.x, pos.z, true)
          const mv = this.stepToward(pos, target, Math.max(2.8, npc.speed * 1.8) * dt)
          this.turnTo(npc, target, dt, 12)
          npc.phase += dt * 10
          const swing = Math.sin(npc.phase) * 0.62
          npc.legs[0].rotation.x = -swing
          npc.legs[1].rotation.x = swing
          npc.arms[0].rotation.x = -0.28 - swing * 0.35
          npc.arms[1].rotation.x = -0.28 + swing * 0.35
          npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.055
          if (!mv.moved) npc.stuckT += dt
          else npc.stuckT = 0
        } else {
          this.turnTo(npc, emperor!, dt, 14)
          npc.body.position.y = 0
          for (const leg of npc.legs) leg.rotation.x = 0
          for (const arm of npc.arms) arm.rotation.x *= 0.86
          npc.stuckT = 0
          const activeReq = npc.mind.request && !npc.mind.request.resolved ? npc.mind.request : null
          const pitch =
            npc.kind === 'official'
              ? `陛下，臣進言：${craftOfficialCounsel(npc.title, npc.persona, this.city, npc.mind.rumor).slice(0, 42)}…`
              : activeReq
                ? activeReq.askLine
                : npc.mind.rumor
                  ? `陛下！有急事稟報：${npc.mind.rumor}！`
                  : `陛下留步！${npc.mind.goal.reason}！`
          this.showThought(npc, pitch, 5.0, 'thought', false)
          recordMemory(npc.mind, npc.kind === 'official' ? '主動向陛下進言獻策' : '主動向陛下陳情')
          npc.mind.goal.type = 'rest'
          npc.mind.goal.label = '在陛下面前稟奏後駐足'
          npc.mind.goal.reason = '已向陛下稟奏，駐足片刻後恢復日常'
          npc.mind.goal.duration = 5
          npc.mind.goal.elapsed = 0
          npc.mind.goal.secretTopic = 'petition_arrived'
          npc.mind.nextThinkAt = this.clock + 5
          npc.wait = 5
        }
        continue
      }

      // NPCs no longer stop, bow, or kneel when encountering the Emperor; they freely go about their own lives.
      npc.respect = 0
      npc.bow = 0
      npc.kneel = 0
      npc.body.rotation.x = 0

      if (npc.wait > 0) {
        npc.wait -= dt
        npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.015
        npc.phase += dt
        const preaching = npc.mind.goal.type === 'preach'
        const wave = preaching ? Math.sin(this.clock * 7.5) * 0.55 : 0
        if (npc.kind === 'guard') {
          this.applyGuardIdlePose(npc, false, 0, dt)
        } else {
          for (let i = 0; i < npc.arms.length; i += 1) {
            const arm = npc.arms[i]
            arm.rotation.x = preaching ? -0.65 + (i === 0 ? wave : -wave) : arm.rotation.x * 0.9
          }
        }
        for (const leg of npc.legs) leg.rotation.x *= 0.9
        continue
      }

      const dx = npc.target.x - pos.x
      const dz = npc.target.z - pos.z
      const dist = Math.hypot(dx, dz)
      const insideTargetBuilding =
        npc.wallRoute.length === 0 &&
        npc.activeBuildingId !== null &&
        (npc.mind.goal.secretTopic === 'building_visit' || npc.mind.goal.secretTopic === 'profession_work') &&
        (() => {
          const b = OUTER_BUILDING_MAP[npc.activeBuildingId]
          return !!b && isStrictlyInsideOuterBuilding(pos.x, pos.z, b)
        })()
      const arriveRadius = insideTargetBuilding ? 1.35 : npc.wallRoute.length > 0 ? 0.88 : 0.55
      if (dist < arriveRadius && Math.abs(npc.target.y - pos.y) < 1.8) {
        if (npc.wallRoute.length > 0) {
          const nextPt = npc.wallRoute.shift()!
          npc.target.set(nextPt.x, nextPt.y, nextPt.z)
          npc.wait = nextPt.y > 5 ? 1.8 : 0.05
          continue
        }
        if (npc.kind === 'guard' && npc.wallDefenseStandDownEpoch === this.southGate.closureEpoch && pos.y <= 0.5) {
          // The temporary wall assignment is finished: hand control back to ordinary patrol AI.
          npc.wallDefenseStandDownEpoch = -this.southGate.closureEpoch
          npc.mind.goal.type = 'patrol_gate'
          npc.mind.goal.label = '返回地面，恢復正常巡邏'
          npc.mind.goal.reason = '城牆警戒結束，已安全下城'
          npc.mind.nextThinkAt = this.clock + 3.5
          npc.wait = 0
          this.pickTarget(npc)
          continue
        }
        if (palaceAlertActive) {
          this.turnTo(npc, this.npcPalaceTarget.set(0, pos.y, PALACE_ASSAULT_Z), dt, 10)
          npc.wait = 0.18
          this.applyGuardIdlePose(npc, false, 0, dt)
          continue
        }
        if (npc.mind.goal.type === 'petition' && emperor) {
          this.turnTo(npc, emperor, dt, 10)
          const activeReq = npc.mind.request && !npc.mind.request.resolved ? npc.mind.request : null
          const pitch =
            npc.kind === 'official'
              ? `陛下，臣進言：${craftOfficialCounsel(npc.title, npc.persona, this.city, npc.mind.rumor).slice(0, 42)}…`
              : activeReq
                ? activeReq.askLine
                : npc.mind.rumor
                  ? `陛下！有急事稟報：${npc.mind.rumor}！`
                  : `陛下留步！${npc.mind.goal.reason}！`
          this.showThought(npc, pitch, 5.0, 'thought', false)
          recordMemory(npc.mind, npc.kind === 'official' ? '主動向陛下進言獻策' : '主動向陛下陳情')
          npc.mind.nextThinkAt = this.clock + 4.5
          npc.wait = 3.2
          if (npc.kind === 'commoner' && activeReq) npc.mind.goal.secretTopic = 'petition_arrived'
        } else if (npc.mind.goal.type === 'preach') {
          npc.wait = 4.2
        } else if (inPeacetimeSquad) {
          npc.wait = 0.1
        } else {
          npc.wait = 1.2 + Math.random() * 2.6
          if (npc.kind === 'official' && npc.mind.goal.secretTopic === 'official_initiative') {
            npc.mind.goal.secretTopic = undefined
            const donePlan = planOfficialRightAction(npc.title, npc.persona, this.city, npc.mind.rumor)
            recordMemory(npc.mind, donePlan.memory)
            this.showThought(npc, `已自主辦妥「${donePlan.label}」（${donePlan.effect.summary}）！`, 4.2, 'thought', false)
            this.onOfficialInitiative?.({
              npcName: npc.name,
              npcTitle: npc.title,
              actionLabel: donePlan.label,
              effect: donePlan.effect,
            })
          } else if (npc.mind.goal.secretTopic === 'profession_work') {
            npc.mind.goal.secretTopic = undefined
            // Profession work spots are precise interactions, not loose walk destinations:
            // snap the blacksmith onto the calibrated anvil station before starting the hammer loop.
            if (npc.activeBuildingId === 'blacksmith') {
              npc.group.position.set(npc.target.x, npc.target.y, npc.target.z)
              npc.lastPos.copy(npc.group.position)
            }
            this.beginProfessionWork(npc)
            continue
          } else if (npc.mind.goal.secretTopic === 'building_visit') {
            npc.mind.goal.secretTopic = undefined
            const b = npc.activeBuildingId ? OUTER_BUILDING_MAP[npc.activeBuildingId] : null
            if (b && b.category === 'house' && (npc.wantSleep || this.isNight || npc.mind.needs.energy < 55)) {
              this.beginHouseSleep(npc, b)
            } else {
              npc.buildingErrandLeft = 6.5 + Math.random() * 5.5
              npc.wait = 0
              if (b) {
                const act = npc.buildingSpotActivity ?? b.visitLabel
                npc.mind.goal.label = `${b.name}・${act}`
                recordMemory(npc.mind, `走進「${b.name}」${act}`)
                const keeper =
                  !this.raiding && npc.kind === 'commoner' && b.category === 'profession'
                    ? this.findActiveShopkeeper(b.id, npc)
                    : null
                if (keeper && Math.random() < SHOP_VISIT_CHAT_CHANCE) {
                  this.startShopVisitChat(npc, keeper, b)
                } else {
                  const line = b.visitBubbles[Math.floor(Math.random() * b.visitBubbles.length)]
                  if (line) this.showThought(npc, line, 4.2, 'thought', false)
                }
              }
            }
            continue
          }
          if (npc.commandCustomTask) {
            const doneText = npc.commandCustomTask
            npc.commandCustomTask = null
            if (npc.commandPolicy) {
              const pol = npc.commandPolicy
              npc.commandPolicy = null
              const effect =
                pol === 'tax_cut'
                  ? { summary: '民心 +5，稅率 -1%', mood: 5, taxDelta: -1 }
                  : pol === 'tax_raise'
                    ? { summary: '國庫 +40，民心 -3', treasury: 40, mood: -3 }
                    : pol === 'relief'
                      ? { summary: '糧草賑濟、民心 +6', grain: -20, mood: 6 }
                      : pol === 'repair'
                        ? { summary: '城防軍力 +4', army: 4, treasury: -20 }
                        : pol === 'recruit'
                          ? { summary: '禁軍戰備 +5', army: 5, treasury: -25 }
                          : pol === 'curb_corrupt'
                            ? { summary: '朝綱 +6，國庫追繳 +35', court: 6, treasury: 35 }
                            : { summary: '民心 +4，治安穩固', mood: 4, court: 3 }
              this.onOfficialInitiative?.({
                npcName: npc.name,
                npcTitle: npc.title,
                actionLabel: doneText,
                effect,
              })
            }
            recordMemory(npc.mind, `已遵照陛下口諭完成「${doneText}」`)
            this.showThought(npc, `已遵照陛下旨意辦妥「${doneText}」！`, 4.6, 'thought', false)
          }
          if (npc.mind.goal.landmark) {
            recordMemory(npc.mind, `已到過${LANDMARKS[npc.mind.goal.landmark].name}（${npc.mind.goal.label}）`)
          }
          npc.mind.nextThinkAt = Math.min(npc.mind.nextThinkAt, this.clock + npc.wait)
        }
        continue
      }
      // 皇宮遇襲時，奉命前往支援的士兵必須以小跑步行軍；仍沿用同一套
      // stepToward、城牆樓梯路線與碰撞繞行，不得因加速而穿過門、牆或障礙。
      const speedMul = palaceAlertActive
        ? 1.45
        : npc.mind.goal.type === 'flee'
          ? 1.25
          : npc.mind.goal.type === 'investigate'
            ? 1.3
            : 1
      if (this.handlePatrolOuterGateDetour(npc)) {
        for (const leg of npc.legs) leg.rotation.x *= 0.8
        npc.body.position.y = 0
        continue
      }
      if (this.handleBlockedOuterGateDetour(npc)) {
        for (const leg of npc.legs) leg.rotation.x *= 0.8
        npc.body.position.y = 0
        continue
      }
      if (this.handleClosedSouthGateDetour(npc)) {
        for (const leg of npc.legs) leg.rotation.x *= 0.8
        npc.body.position.y = 0
        continue
      }
      const move = this.stepToward(pos, npc.target, npc.speed * speedMul * dt)
      // Anti-stuck self-debugging watchdog: catches collider clipping, deadlocks, and micro-oscillation loops.
      if (this.isBlockedSpot(pos.x, pos.z, pos.y)) {
        this.rescueStuckNpc(npc)
        continue
      }
      const netProgress = Math.hypot(pos.x - npc.lastPos.x, pos.z - npc.lastPos.z)
      if (netProgress >= 0.45) {
        npc.stuckT = 0
        npc.lastPos.copy(pos)
      } else if (dist > 0.65) {
        npc.stuckT += dt
        if (npc.stuckT >= 2.2) {
          this.rescueStuckNpc(npc)
          continue
        }
      }
      const yaw = Math.atan2(move.moved ? move.dx : dx, move.moved ? move.dz : dz)
      let delta = yaw - npc.group.rotation.y
      delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      npc.group.rotation.y += delta * Math.min(1, dt * 6)
      if (npc.visualActive) {
        npc.phase += dt * (npc.kind === 'guard' ? 3.8 : 7 * speedMul)
        const swing = Math.sin(npc.phase) * 0.55
        if (npc.kind === 'guard') {
          this.applyGuardIdlePose(npc, true, swing, dt)
        } else {
          npc.arms[0].rotation.x = swing
          npc.arms[1].rotation.x = -swing
          npc.arms[0].rotation.z = 0
          npc.arms[1].rotation.z = 0
        }
        npc.legs[0].rotation.x = -swing * 0.8
        npc.legs[1].rotation.x = swing * 0.8
        npc.body.position.y = Math.abs(Math.sin(npc.phase)) * 0.045
      }
    }
    this.profiler.end('npc/perception-ai', npcStartedAt)

    const movementStartedAt = this.profiler.begin('npc/movement-collision')
    const npcCountBeforeCleanup = this.npcs.length
    let npcWrite = 0
    for (let npcRead = 0; npcRead < this.npcs.length; npcRead += 1) {
      const npc = this.npcs[npcRead]!
      if (!npc.gone) this.npcs[npcWrite++] = npc
    }
    this.npcs.length = npcWrite
    if (npcWrite !== npcCountBeforeCleanup) this.spatialGridNextRefreshAt = 0
    // Emperor crowd-parting push: walking or sprinting into any living NPC or bandit smoothly nudges them aside
    // along valid walkable ground/stairs/wall deck (with tangential wall-slide fallback so nobody clips or floats!).
    if (active && emperor) {
      this.pushEntitiesFromEmperor(emperor, dt)
    }
    // Solid NPC-to-NPC & Raider-to-NPC separation so characters never clip through or stack on top of one another!
    if (active) {
      this.resolveNpcSeparation(viewPos)
    }
    // 視野外非關鍵角色在自己的低頻 simulation tick 才做地面校正；
    // 視野內與戰鬥／城門角色仍維持每幀精確碰撞規則。
    if (active) {
      for (const npc of this.npcs) {
        if (this.isNearOrCriticalNpc(npc, viewPos)) this.enforceSurfaceGrounding(npc)
      }
      for (const raider of this.raiders) {
        if (this.isNearOrCriticalRaider(raider, viewPos)) this.enforceRaiderGrounding(raider)
      }
    }
    this.profiler.end('npc/movement-collision', movementStartedAt)
    const visualsStartedAt = this.profiler.begin('npc/animation-visuals')
    this.updateNpcVitals(dt, viewPos)
    this.faceHpBars(viewPos, dt)
    this.profiler.end('npc/animation-visuals', visualsStartedAt)
    this.profiler.end('crowd/update-total', totalStartedAt)
    this.profiler.finishFrame()
  }

  /**
   * Enforces solid body-to-body spacing across all living NPCs and raiders so nobody clips through
   * another person or stands on the exact same coordinate (e.g. coworkers doing business side-by-side).
   */
  private resolveNpcSeparation(viewPos?: THREE.Vector3): void {
    const bodies = this.separationBodies
    const anchoredFlags = this.separationAnchored
    bodies.length = 0
    anchoredFlags.length = 0
    for (const npc of this.npcs) {
      if (npc.dead || npc.dying > 0 || npc.gone || npc.sleeping) continue
      if (!this.isNearOrCriticalNpc(npc, viewPos)) continue
      const anchored =
        npc.talking ||
        npc.working ||
        (npc.isPalacePhalanxGuard && this.isSouthGateClosedOrClosing()) ||
        npc.commandMode === 'hold' ||
        npc.commandMode === 'kneel' ||
        npc.commandMode === 'sit' ||
        npc.commandMode === 'crouch' ||
        npc.commandMode === 'prone'
      bodies.push(npc.group.position)
      anchoredFlags.push(anchored)
    }
    for (const raider of this.raiders) {
      if (raider.dying > 0 || raider.gone) continue
      if (!this.isNearOrCriticalRaider(raider, viewPos)) continue
      bodies.push(raider.group.position)
      anchoredFlags.push(false)
    }
    const n = bodies.length
    if (n < 2) return

    const tryNudge = (pos: THREE.Vector3, nx: number, nz: number, amount: number): number => {
      if (amount <= 0.002) return 0
      for (let direction = 0; direction < 5; direction += 1) {
        let ux = nx
        let uz = nz
        if (direction === 1) {
          ux = nx * 0.72 - nz * 0.69
          uz = nz * 0.72 + nx * 0.69
        } else if (direction === 2) {
          ux = nx * 0.72 + nz * 0.69
          uz = nz * 0.72 - nx * 0.69
        } else if (direction === 3) {
          ux = -nz
          uz = nx
        } else if (direction === 4) {
          ux = nz
          uz = -nx
        }
        const step = stepGroundedPosition(pos.x, pos.y, pos.z, pos.x + ux * amount, pos.z + uz * amount, 0.28)
        if (step.moved) {
          const movedDist = Math.hypot(step.x - pos.x, step.z - pos.z)
          if (movedDist > 0.002) {
            pos.set(step.x, step.y, step.z)
            return movedDist
          }
        }
      }
      return 0
    }

    // Worker 只負責 pair distance／重疊候選；位置仍透過既有 grounded step
    // 套用，確保城牆、樓梯、城門與外部地形的精確碰撞規則不被繞過。
    if (n <= this.separationBufferCapacity) {
      const workerResult = this.simulationWorkers.takeSeparationResult()
      let workerApplied = false
      if (workerResult) {
        this.separationBuffer = workerResult.buffer
      }
      if (workerResult && workerResult.count === n) {
        const values = new Float32Array(workerResult.buffer)
        const outputOffset = n * 4
        for (let i = 0; i < n; i += 1) {
          const correctionX = values[outputOffset + i * 2]!
          const correctionZ = values[outputOffset + i * 2 + 1]!
          const amount = Math.hypot(correctionX, correctionZ)
          if (amount > 0.002) {
            tryNudge(bodies[i]!, correctionX / amount, correctionZ / amount, Math.min(amount, 0.32))
          }
        }
        workerApplied = true
      }
      if (this.simulationWorkers.canSubmit()) {
        const values = new Float32Array(this.separationBuffer)
        for (let i = 0; i < n; i += 1) {
          const body = bodies[i]!
          const offset = i * 4
          values[offset] = body.x
          values[offset + 1] = body.y
          values[offset + 2] = body.z
          values[offset + 3] = anchoredFlags[i] ? 1 : 0
        }
        this.simulationWorkers.submitSeparation(this.separationBuffer, n)
      }
      if (workerApplied) return
    }

    // Worker 尚未回傳時只處理同格與鄰格的實際近鄰，禁止退回全量 O(N²)。
    this.separationGrid.rebuild(bodies)
    const maxFallbackCandidates = 32
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < n; i += 1) {
        const a = bodies[i]!
        const candidateCount = this.separationGrid.query(a.x, a.z, NPC_MIN_SEPARATION + 0.08)
        const boundedCount = Math.min(candidateCount, maxFallbackCandidates)
        for (let candidateIndex = 0; candidateIndex < boundedCount; candidateIndex += 1) {
          const j = this.separationGrid.getQueryIndex(candidateIndex)
          if (j <= i) continue
          const b = bodies[j]!
          if (Math.abs(a.y - b.y) > 1.35) continue
          const dx = b.x - a.x
          const dz = b.z - a.z
          const dist = Math.hypot(dx, dz)
          if (dist >= NPC_MIN_SEPARATION) continue
          let nx: number
          let nz: number
          if (dist > 0.015) {
            nx = dx / dist
            nz = dz / dist
          } else {
            const ang = (i * 1.618 + j * 2.399) % (Math.PI * 2)
            nx = Math.cos(ang)
            nz = Math.sin(ang)
          }
          const overlap = NPC_MIN_SEPARATION - dist + 0.015
          const wA = anchoredFlags[i] && !anchoredFlags[j] ? 0 : !anchoredFlags[i] && anchoredFlags[j] ? 1 : 0.5
          const wB = 1 - wA
          const movedA = tryNudge(a, -nx, -nz, overlap * wA)
          const movedB = tryNudge(b, nx, nz, overlap * wB)
          const rem = overlap - (movedA + movedB)
          if (rem > 0.02) {
            if (movedB >= movedA) tryNudge(b, nx, nz, rem)
            else tryNudge(a, -nx, -nz, rem)
          }
        }
      }
    }
  }

  /** Smoothly shoves nearby living NPCs and raiders out of the Emperor's path while keeping them grounded & outside walls. */
  private pushEntitiesFromEmperor(emperor: THREE.Vector3, dt: number): void {
    const minSep = 0.98
    const shoveSingle = (pos: THREE.Vector3, fallbackAngle: number): boolean => {
      if (Math.abs(pos.y - emperor.y) > 1.35) return false
      const dx = pos.x - emperor.x
      const dz = pos.z - emperor.z
      const dist = Math.hypot(dx, dz)
      if (dist >= minSep) return false
      const nx = dist > 0.04 ? dx / dist : Math.sin(fallbackAngle)
      const nz = dist > 0.04 ? dz / dist : Math.cos(fallbackAngle)
      const overlap = minSep - dist
      const pushDist = Math.min(overlap + 0.16, Math.max(overlap * 1.05, 6.2 * dt))
      for (let direction = 0; direction < 5; direction += 1) {
        let ux = nx
        let uz = nz
        if (direction === 1) {
          ux = nx * 0.65 - nz * 0.76
          uz = nz * 0.65 + nx * 0.76
        } else if (direction === 2) {
          ux = nx * 0.65 + nz * 0.76
          uz = nz * 0.65 - nx * 0.76
        } else if (direction === 3) {
          ux = -nz
          uz = nx
        } else if (direction === 4) {
          ux = nz
          uz = -nx
        }
        const step = stepGroundedPosition(pos.x, pos.y, pos.z, pos.x + ux * pushDist, pos.z + uz * pushDist, 0.28)
        if (step.moved && Math.hypot(step.x - emperor.x, step.z - emperor.z) > dist + 0.02) {
          pos.set(step.x, step.y, step.z)
          return true
        }
      }
      return false
    }

    for (let i = 0; i < this.npcs.length; i += 1) {
      const npc = this.npcs[i]
      if (npc.dead || npc.dying > 0 || npc.gone) continue
      if (this.talker === npc) continue
      if (shoveSingle(npc.group.position, npc.group.rotation.y + i * 0.9)) {
        npc.phase += dt * 7.5
      }
    }
    for (let i = 0; i < this.raiders.length; i += 1) {
      const raider = this.raiders[i]
      if (raider.dying > 0 || raider.gone) continue
      shoveSingle(raider.group.position, raider.group.rotation.y + i * 1.1)
    }
  }
}
export type NpcVoicePosition = THREE.Vector3
/** Number of elite Imperial Spearmen deployed in frontal phalanx before the Palace gate whenever the South Gate closes. */
export const PALACE_GATE_PHALANX_COUNT = 20
