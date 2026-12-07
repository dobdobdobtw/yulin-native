import type { Audio } from '../engine/audio'
import type { Quality, SaveData, SaveStore } from '../engine/save'
import { BUILDINGS, ENDINGS, MAX_TURNS, POLICIES, SEASONS } from '../game/data'
import type { MapMarker, TalkChoice, TalkView } from '../game/crowd'
import type { NpcRequest } from '../game/npcAi'
import type { Game } from '../game/game'
import {
  buildingCost,
  cnNumber,
  currentEvent,
  effectSummary,
  levelEffects,
  reignLabel,
  seasonName,
} from '../game/rules'
import type { BuildingId, Effects, EndingId, GameState } from '../game/types'
import {
  STRATEGIC_MAP_BASE_LEFT_EXTENT,
  STRATEGIC_MAP_BASE_RIGHT_EXTENT,
  STRATEGIC_MAP_BASE_VERTICAL_EXTENT,
  STRATEGIC_MAP_CAMERA_X,
  STRATEGIC_MAP_ZOOM,
} from '../game/map'

export type Screen = 'boot' | 'title' | 'hud' | 'talk' | 'pause' | 'settings' | 'help' | 'title-music' | 'build' | 'policy' | 'memorial' | 'outcome' | 'ending' | 'confirm' | 'platform'

export type UiActions = {
  newGame(): void
  continueGame(): boolean
  quitToTitle(): void
  settings(patch: Partial<SaveData>): void
  restart(): void
}

const STATS: { key: 'gold' | 'morale' | 'army' | 'economy'; seal: string; label: string; cls: string }[] = [
  { key: 'gold', seal: '國庫', label: '國庫', cls: 'gold' },
  { key: 'morale', seal: '民心', label: '民心', cls: 'morale' },
  { key: 'army', seal: '兵力', label: '兵力', cls: 'army' },
  { key: 'economy', seal: '經濟', label: '經濟', cls: 'economy' },
]

const WINDOWS_PORTABLE_DOWNLOAD_URL = '/manus-storage/public/game/sha256/194ea8eb0eea53d40a3d46d4203e1a90cc978258cc72cb846f3c1da7acd9867f.mp4'
const WINDOWS_PORTABLE_DOWNLOAD_NAME = 'YulinTianxia.exe'

const economyValue = (s: GameState): number =>
  Math.max(
    0,
    Math.round(
      s.population * s.tax * 0.4 +
        Object.values(BUILDINGS).reduce((n, d) => n + (levelEffects(d, s.buildings[d.id]).gold ?? 0), 0),
    ),
  )

const TUTORIAL = [
  {
    title: '新君臨朝',
    body: '你已是九五之尊，此刻正立於太和殿前。用 WASD 或方向鍵在皇城走動、Shift 疾走，拖曳畫面轉頭，滾輪調視野。頂部四枚玉印是你的國力：國庫、民心、軍力、經濟，任何一項見底，江山便有傾覆之危。',
    hint: '先走走看看，再批閱第一份奏摺。',
  },
  {
    title: '批閱奏摺',
    body: '點右上的「奏摺」，逐份批閱。每個選擇都會即時改變國力，並在往後季節留下餘波。紅色數字代表損失，金色代表所得。',
    hint: '奏摺未批完，無法下詔入下一季。',
  },
  {
    title: '營建皇城',
    body: '點「營建」打開工部名冊，或直接點擊皇城中的工地。市集生財、民居添丁、軍營強兵、書院興文，建設會即時拔地而起。',
    hint: '每季只可頒一道詔令，慎用國庫。',
  },
  {
    title: '下詔入季',
    body: '處理完奏摺後，按底部的「下詔」推進一季。每季結算稅收與開支；撐過十二載，史官便會為你蓋棺論定。',
    hint: '目標：開創盛世，避免亡國。',
  },
]

const TALK_COMMAND_GROUPS = [
  {
    label: '跟隨與待命',
    items: [
      ['跟我走', '命 NPC 跟隨皇帝'],
      ['取消跟隨', '解除跟隨與目前命令'],
      ['別動', '原地待命'],
      ['走開', '退遠或離開皇帝身邊'],
      ['停手', '停止攻擊並收兵'],
    ],
  },
  {
    label: '姿勢與互動',
    items: [
      ['跪下', '原地跪安'],
      ['起立', '解除跪下、坐下或趴下'],
      ['坐下', '席地而坐'],
      ['蹲下', '原地蹲伏'],
      ['趴下', '伏地趴下'],
      ['跳一下', '原地起跳'],
      ['跳舞', '起舞助興'],
      ['轉圈', '原地轉身'],
      ['歡呼', '歡呼或揮手致意'],
      ['鞠躬', '行禮謝恩'],
      ['大笑', '開懷大笑'],
      ['唱歌', '吟詩高歌'],
    ],
  },
  {
    label: '前往建築',
    items: [
      ['去鐵匠鋪工作', '前往百煉鐵匠鋪打鐵'],
      ['去茶館', '前往茶館歇息或品茶'],
      ['去市集', '前往市集做生意或採買'],
      ['去私塾', '前往學堂讀書授課'],
      ['去農舍', '前往農舍照料菜圃'],
      ['去織坊', '前往織坊工作'],
      ['去花房', '前往花房打理花圃'],
      ['回民房睡覺', '回屋上床休息'],
    ],
  },
  {
    label: '職務與軍務',
    items: [
      ['去工作', '依照本職上工'],
      ['療傷', '自行療傷恢復體力'],
      ['集合', '召集附近人員'],
      ['上城牆', '前往城牆巡防'],
      ['下城牆', '離開城牆回到地面'],
      ['抓強盜', '追捕附近強盜'],
      ['攻擊士兵', '與附近禁軍交手'],
      ['開城門', '執行開啟城門命令'],
      ['關城門', '執行關閉城門命令'],
    ],
  },
]

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export class Ui {
  screen: Screen = 'boot'
  explore = false
  private readonly root: HTMLElement
  private game?: Game
  private toastFadeCursor = 0
  private stack: Screen[] = []
  private pendingOutcome: { title: string; label: string; outcome: string; effects: Effects } | null = null
  private confirmAction: (() => void) | null = null
  private pendingStart: 'new' | 'continue' | null = null
  private lastReportKey = ''
  private promptText: string | null = null
  private citizenMorale: number | null = null
  private livingGuardCount: number | null = null
  private lastHostileCountKey = ''
  private mapOpen = false

  constructor(
    private readonly save: SaveStore,
    private readonly audio: Audio,
    private readonly actions: UiActions,
  ) {
    this.root = document.getElementById('ui')!
    this.root.innerHTML = this.template()
    this.root.addEventListener('click', e => this.onClick(e))
    this.root.addEventListener('input', e => this.onInput(e))
    this.root.addEventListener('change', e => this.onChange(e))
    this.root.addEventListener('submit', e => this.onSubmit(e))
    window.addEventListener('keydown', e => this.onKey(e))
    this.refreshSettings()
    this.renderEndingGallery()
  }

  bind(game: Game): void {
    this.game = game
    this.bindTouchControls()
  }

  setCitizenMorale(morale: number | null): void {
    if (morale === this.citizenMorale) return
    this.citizenMorale = morale
    if (this.screen === 'hud' && this.game) this.updateHud(this.game.state)
  }

  setHostileCount(count: { rebels: number; bandits: number; nomads: number; total: number }): void {
    const key = `${count.rebels},${count.bandits},${count.nomads},${count.total}`
    if (key === this.lastHostileCountKey) return
    this.lastHostileCountKey = key
    const el = this.q<HTMLElement>('.hostile-count')
    if (!el) return
    el.classList.toggle('is-hidden', count.total === 0)
    this.q('.hostile-count-total').textContent = String(count.total)
    this.q('.hostile-count-detail').textContent = `叛民 ${count.rebels} · 強盜 ${count.bandits} · 遊牧盜匪 ${count.nomads}`
  }

  setLivingGuardCount(count: number): void {
    if (count === this.livingGuardCount) return
    this.livingGuardCount = count
    if (this.screen === 'hud' && this.game) this.updateHud(this.game.state)
  }

  setMapMarkers(markers: readonly MapMarker[]): void {
    const map = this.q<HTMLElement>('.strategic-map')
    if (!map || !this.mapOpen) return
    const layer = map.querySelector<HTMLElement>('.map-markers')
    if (!layer) return
    const field = map.querySelector<HTMLElement>('.map-field')
    const fieldRect = field?.getBoundingClientRect()
    const aspect = fieldRect && fieldRect.height > 0 ? fieldRect.width / fieldRect.height : 1
    // renderTopDown 使用單一等比例範圍；標記必須使用相同投影，才能和底圖完全重合。
    const leftExtent = (STRATEGIC_MAP_BASE_LEFT_EXTENT / STRATEGIC_MAP_ZOOM) * aspect
    const rightExtent = (STRATEGIC_MAP_BASE_RIGHT_EXTENT / STRATEGIC_MAP_ZOOM) * aspect
    const halfHeight = STRATEGIC_MAP_BASE_VERTICAL_EXTENT / STRATEGIC_MAP_ZOOM
    layer.innerHTML = markers.map(marker => {
      const left = Math.max(1.5, Math.min(98.5, ((marker.x - STRATEGIC_MAP_CAMERA_X + leftExtent) / (leftExtent + rightExtent)) * 100))
      // 世界座標的北方是 Z 軸負值；俯視相機已將 -Z 對應到畫面上方，標記也必須使用同一方向。
      const top = Math.max(1.5, Math.min(98.5, ((marker.z + halfHeight) / (halfHeight * 2)) * 100))
      const className = marker.faction === 'ally' ? 'is-ally' : marker.faction === 'enemy' ? 'is-enemy' : 'is-player'
      const rotation = marker.faction === 'player' ? `;transform:translate(-50%, -50%) rotate(${((marker.heading ?? 0) * 180) / Math.PI}deg)` : ''
      return `<i class="map-marker ${className}" style="left:${left.toFixed(3)}%;top:${top.toFixed(3)}%${rotation}" aria-hidden="true"></i>`
    }).join('')
  }

  private toggleStrategicMap(): void {
    if (this.screen !== 'hud') return
    this.mapOpen = !this.mapOpen
    const map = this.q<HTMLElement>('.strategic-map')
    map?.classList.toggle('is-hidden', !this.mapOpen)
    map?.setAttribute('aria-hidden', String(!this.mapOpen))
    this.game?.setStrategicMapOpen(this.mapOpen)
    if (this.mapOpen && this.game) this.setMapMarkers(this.game.getMapMarkers())
  }

  private async downloadWindowsPortable(): Promise<void> {
    try {
      // 從同源 Webdev storage 抓成 Blob，再由物件網址固定桌面程式檔名。
      const response = await fetch(WINDOWS_PORTABLE_DOWNLOAD_URL, { credentials: 'omit' })
      if (!response.ok) throw new Error(`download failed: ${response.status}`)
      const blobUrl = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = WINDOWS_PORTABLE_DOWNLOAD_NAME
      link.rel = 'noopener'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000)
    } catch {
      this.toast('下載準備失敗，請確認網路連線後再試。', 'bad')
    }
  }

  private bindTouchControls(): void {
    const joystick = this.q<HTMLElement>('.touch-joystick')
    const knob = this.q<HTMLElement>('.touch-stick')
    const lookPad = this.q<HTMLElement>('.touch-look')
    if (!joystick || !knob || !lookPad || !this.game) return

    const resetMove = () => {
      this.game?.setTouchMove(0, 0)
      knob.style.transform = 'translate(-50%, -50%)'
    }
    const moveJoystick = (e: PointerEvent) => {
      const rect = joystick.getBoundingClientRect()
      const radius = Math.max(1, Math.min(rect.width, rect.height) * 0.36)
      const dx = e.clientX - (rect.left + rect.width / 2)
      const dy = e.clientY - (rect.top + rect.height / 2)
      const length = Math.hypot(dx, dy)
      const scale = Math.min(1, radius / Math.max(radius, length))
      const x = (dx * scale) / radius
      const y = -(dy * scale) / radius
      knob.style.transform = `translate(calc(-50% + ${dx * scale}px), calc(-50% + ${dy * scale}px))`
      this.game?.setTouchMove(x, y)
    }
    joystick.addEventListener('pointerdown', e => {
      e.preventDefault()
      joystick.setPointerCapture?.(e.pointerId)
      moveJoystick(e)
    })
    joystick.addEventListener('pointermove', e => {
      if (joystick.hasPointerCapture?.(e.pointerId)) moveJoystick(e)
    })
    joystick.addEventListener('pointerup', resetMove)
    joystick.addEventListener('pointercancel', resetMove)

    let lookPointer = -1
    let lastLook = { x: 0, y: 0 }
    lookPad.addEventListener('pointerdown', e => {
      e.preventDefault()
      lookPointer = e.pointerId
      lastLook = { x: e.clientX, y: e.clientY }
      lookPad.setPointerCapture?.(e.pointerId)
    })
    lookPad.addEventListener('pointermove', e => {
      if (e.pointerId !== lookPointer) return
      this.game?.touchLook(e.clientX - lastLook.x, e.clientY - lastLook.y)
      lastLook = { x: e.clientX, y: e.clientY }
    })
    const endLook = (e: PointerEvent) => {
      if (e.pointerId === lookPointer) lookPointer = -1
    }
    lookPad.addEventListener('pointerup', endLook)
    lookPad.addEventListener('pointercancel', endLook)

    for (const button of this.qa<HTMLElement>('[data-touch]')) {
      const action = button.dataset.touch
      button.addEventListener('pointerdown', e => {
        e.preventDefault()
        button.setPointerCapture?.(e.pointerId)
        if (action === 'sprint') this.game?.setTouchSprint(true)
        else if (action === 'jump') this.game?.touchJump()
        else if (action === 'attack') this.game?.touchAttack()
        else if (action === 'interact') this.game?.interact()
        else if (action === 'sword') this.game?.toggleSword()
      })
      if (action === 'sprint') {
        const stopSprint = () => this.game?.setTouchSprint(false)
        button.addEventListener('pointerup', stopSprint)
        button.addEventListener('pointercancel', stopSprint)
      }
    }
  }

  /** Walk-around mode: keep the world and view controls, hide the governance panels. */
  setExplore(on: boolean): void {
    this.explore = on
    this.root.classList.toggle('explore', on)
    if (on) this.q('.tutorial').classList.remove('is-active')
    if (!on) this.closeTalk()
    this.renderPrompt()
  }

  // ─── talking to the crowd ──────────────────────────────────────────────

  setPrompt(text: string | null): void {
    this.promptText = text
    this.renderPrompt()
  }

  setTimeLabel(label: string, isNight: boolean): void {
    const el = this.q<HTMLElement>('.reign-time')
    if (!el) return
    el.textContent = label
    el.classList.toggle('is-night', isNight)
  }

  private renderPrompt(): void {
    const el = this.q('.talk-hint')
    const on = !!this.promptText && this.explore && this.screen === 'hud'
    el.classList.toggle('is-active', on)
    if (on) this.q('.talk-hint span').textContent = this.promptText!
  }

  openTalk(view: TalkView): void {
    this.q('.talk-name').textContent = view.name
    this.q('.talk-title').textContent = view.title
    this.q('.talk-seal').textContent = view.kind === 'official' ? '臣' : view.kind === 'guard' ? '衛' : '民'
    this.q('.talk-persona').textContent = `性格 · ${view.persona}`
    this.q('.talk-line').textContent = view.line
    this.renderTalkRequest(view.showRequest ? view.request : null)
    const askBtn = this.q('[data-action="talk-ask"]')
    if (askBtn) {
      askBtn.innerHTML =
        view.kind === 'official'
          ? '<b>聽取進言</b><small>聽取官員針對國政的獨立建言</small>'
          : '<b>聊近況</b><small>聽聽他眼下在忙什麼</small>'
    }
    this.renderTalkMind(view.activity, view.memories, view.rumor, view.squadName, null)
    const input = this.q<HTMLInputElement>('.talk-input')
    if (input) input.value = ''
    const commandSelect = this.q<HTMLSelectElement>('.talk-command-select')
    if (commandSelect) commandSelect.value = ''
    this.setMood(view.mood)
    this.show('talk')
  }

  private renderTalkRequest(req: NpcRequest | null | undefined): void {
    const el = this.q('.talk-request')
    if (!el) return
    if (!req) {
      el.classList.remove('is-active', 'is-resolved')
      el.innerHTML = ''
      return
    }
    el.classList.add('is-active')
    el.classList.toggle('is-resolved', req.resolved)
    if (req.resolved) {
      const label = req.outcome === 'approved' ? '已解決所請' : '已暫緩所請'
      const detail = req.outcome === 'approved' ? req.approveEffect.summary : '暫維持現狀'
      el.innerHTML = `
        <div class="req-row">
          <span class="req-badge ${req.outcome === 'approved' ? 'is-ok' : 'is-no'}">${label}</span>
          <b class="req-title">${esc(req.title)}</b>
          <small class="req-effect">${esc(detail)}</small>
        </div>
      `
      return
    }
    el.innerHTML = `
      <div class="req-row">
        <span class="req-badge">待解所請</span>
        <b class="req-title">${esc(req.title)}</b>
        <small class="req-effect">效應：${esc(req.approveEffect.summary)}</small>
      </div>
      <div class="req-actions">
        <small class="req-hint">可直接打字答覆（如「准了」「去辦吧」「暫緩」），或點選裁決：</small>
        <button data-nav class="req-btn is-approve" data-action="talk-approve">准予解決</button>
        <button data-nav class="req-btn is-decline" data-action="talk-decline">暫緩婉拒</button>
      </div>
    `
  }

  private renderTalkMind(
    activity: string | undefined,
    memories: string[] | undefined,
    rumor: string | null | undefined,
    squadName: string | null | undefined,
    decision: string | null | undefined,
  ): void {
    const el = this.q('.talk-mind')
    if (!el) return
    const bits: string[] = []
    if (squadName) bits.push(`<span class="mind-tag is-squad">${esc(squadName)}</span>`)
    if (activity) bits.push(`<span class="mind-tag">自主動向：${esc(activity)}</span>`)
    if (decision) bits.push(`<span class="mind-tag is-decision">自主決定：${esc(decision)}</span>`)
    if (rumor) bits.push(`<span class="mind-tag is-rumor">風聲：${esc(rumor)}</span>`)
    const mem = memories && memories.length ? `<small class="mind-mem">近期記憶：${esc(memories[0])}</small>` : ''
    el.innerHTML = `<div class="mind-tags">${bits.join('')}</div>${mem}`
  }

  private chooseTalk(choice: TalkChoice): void {
    const reply = this.game?.talkChoice(choice)
    if (!reply) return
    this.q('.talk-line').textContent = reply.line
    this.renderTalkRequest(reply.showRequest ? reply.request : null)
    this.renderTalkMind(reply.activity, reply.memories, reply.rumor, null, reply.decision)
    this.setMood(reply.mood)
    this.audio.play('ui')
  }

  private handleTalkRequest(decision: 'approved' | 'declined'): void {
    const reply = this.game?.resolveTalkRequest(decision)
    if (!reply) return
    this.q('.talk-line').textContent = reply.line
    this.renderTalkRequest(reply.showRequest ? reply.request : null)
    this.renderTalkMind(reply.activity, reply.memories, reply.rumor, null, reply.decision)
    this.setMood(reply.mood)
    this.audio.play('ui')
  }

  private onSubmit(e: Event): void {
    const form = e.target as HTMLElement
    if (!form.matches('.talk-form')) return
    e.preventDefault()
    const input = this.q<HTMLInputElement>('.talk-input')
    const text = input.value.trim()
    if (!text) return
    const reply = this.game?.talkFree(text)
    if (!reply) return
    input.value = ''
    const commandSelect = this.q<HTMLSelectElement>('.talk-command-select')
    if (commandSelect) commandSelect.value = ''
    this.q('.talk-line').textContent = reply.line
    this.renderTalkRequest(reply.showRequest ? reply.request : null)
    this.renderTalkMind(reply.activity, reply.memories, reply.rumor, null, reply.decision)
    this.setMood(reply.mood)
    this.audio.play('ui')
  }

  private setMood(mood: number): void {
    const el = this.q('.talk-mood')
    el.classList.toggle('is-low', mood < 40)
    this.q('.talk-mood b').textContent = `心情 ${Math.round(mood)}`
    this.q<HTMLElement>('.talk-mood i em').style.transform = `scaleX(${Math.min(1, Math.max(0.04, mood / 100))})`
  }

  private closeTalk(): void {
    this.game?.endTalk()
    if (this.screen === 'talk') this.show('hud')
  }

  /** Closes a conversation invalidated by the game world without calling back into Game. */
  cancelTalk(): void {
    if (this.screen === 'talk') this.show('hud')
  }

  // ─── screens ───────────────────────────────────────────────────────────

  show(screen: Screen): void {
    this.stack.length = 0
    this.setScreen(screen)
  }

  push(screen: Screen): void {
    this.stack.push(this.screen)
    this.setScreen(screen)
  }

  back(): void {
    const prev = this.stack.pop()
    this.setScreen(prev ?? 'hud')
  }

  private setScreen(screen: Screen): void {
    this.screen = screen
    const overlays: Screen[] = ['talk', 'pause', 'settings', 'help', 'build', 'policy', 'memorial', 'outcome', 'ending', 'confirm', 'platform']
    const fromTitle = this.stack[this.stack.length - 1] === 'title'
    for (const el of this.root.querySelectorAll<HTMLElement>('[data-screen]')) {
      const name = el.dataset.screen as Screen
      const active =
        name === screen ||
        (name === 'title' && (screen === 'title-music' || (fromTitle && screen === 'settings'))) ||
        (name === 'hud' && overlays.includes(screen) && !fromTitle)
      el.classList.toggle('is-active', active)
      el.setAttribute('aria-hidden', String(!active))
    }
    this.root.dataset.activeScreen = screen
    this.q('.talk').classList.toggle('is-active', screen === 'talk')
    this.renderPrompt()
    this.game?.setDrawer(screen === 'build')
    this.game?.setInputLocked(screen !== 'hud')
    if (screen === 'hud' && this.game) this.refresh(this.game.state)
    if (screen === 'title') this.refreshTitle()
    if (screen === 'build') this.renderBuild()
    if (screen === 'policy') this.renderPolicies()
    if (screen === 'help') this.renderHelp()
    requestAnimationFrame(() => {
      const screenEl = this.q(`[data-screen="${screen}"]`)
      const first = screenEl?.querySelector<HTMLElement>('[data-nav]')
      first?.focus({ preventScroll: true })
    })
  }

  setBootProgress(done: number, total: number): void {
    const p = total > 0 ? done / total : 0
    this.q<HTMLElement>('.boot-bar i').style.transform = `scaleX(${Math.max(0.04, p)})`
    this.q('.boot-label').textContent = p >= 1 ? '皇城已備' : `營造皇城 ${Math.round(p * 100)}%`
  }

  // ─── state refresh ─────────────────────────────────────────────────────

  refresh(state: GameState): void {
    this.updateHud(state)
    if (this.screen === 'build') this.renderBuild()
    if (this.screen === 'policy') this.renderPolicies()
    if (this.screen === 'memorial') this.renderMemorial()
    this.renderSelection(state)
    if (state.ending && this.screen !== 'ending') this.showEnding(state)
  }

  private updateHud(s: GameState): void {
    this.q('.reign-year').textContent = reignLabel(s)
    this.q('.reign-season').textContent = seasonName(s)
    this.q('.reign-progress i').style.transform = `scaleX(${Math.min(1, s.turn / MAX_TURNS)})`
    this.q('.reign-count').textContent = `第 ${Math.min(s.turn + 1, MAX_TURNS)} / ${MAX_TURNS} 季`

    for (const stat of STATS) {
      const el = this.q(`.stat[data-stat="${stat.key}"]`)
      const value =
        stat.key === 'economy'
          ? economyValue(s)
          : stat.key === 'morale' && this.citizenMorale !== null
            ? Math.round(this.citizenMorale)
            : stat.key === 'army' && this.livingGuardCount !== null
              ? this.livingGuardCount
              : Math.round(s[stat.key])
      const label = stat.key === 'gold' ? value.toLocaleString('zh-Hant') : String(value)
      el.querySelector('.stat-value')!.textContent = label
      const barMax = stat.key === 'economy' ? 1000 : 100
      ;(el.querySelector('.stat-bar em') as HTMLElement | null)?.style.setProperty('transform', `scaleX(${Math.min(1, value / barMax)})`)
      const delta =
        stat.key === 'economy'
          ? s.lastReport
            ? Math.round(s.lastReport.income - s.lastReport.upkeep)
            : 0
          : s.lastReport
            ? Math.round((s.lastReport as unknown as Record<string, number>)[stat.key] ?? 0)
            : 0
      const dEl = el.querySelector('.stat-delta')!
      dEl.textContent = delta === 0 ? '' : `${delta > 0 ? '+' : ''}${delta}`
      dEl.className = `stat-delta ${delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : ''}`
      el.classList.toggle('is-low', stat.key === 'economy' ? value <= 100 : stat.key !== 'gold' && value <= 25)
    }

    const event = currentEvent(s)
    const badge = this.q<HTMLElement>('.memorial-count')
    badge.textContent = String(s.queue.length)
    badge.classList.toggle('is-hidden', s.queue.length === 0)
    this.q('.btn-memorial').classList.toggle('is-urgent', s.queue.length > 0)
    this.q('.btn-memorial').setAttribute('aria-label', `奏摺，${s.queue.length} 份待批`)

    this.q('.tax-value').textContent = `${s.tax}%`
    const estimate = Math.round(s.population * s.tax * 0.4 + Object.values(BUILDINGS).reduce((n, d) => n + (levelEffects(d, s.buildings[d.id]).gold ?? 0), 0))
    this.q('.tax-hint').textContent = `每季約 +${estimate.toLocaleString('zh-Hant')} 兩`

    const nextSeason = SEASONS[(s.season + 1) % 4]
    const advance = this.q<HTMLButtonElement>('.btn-advance')
    advance.disabled = s.queue.length > 0 || !!s.ending
    this.q('.btn-advance .advance-main').textContent = s.ending ? '朝局已定' : s.queue.length > 0 ? '尚有奏摺待批' : `下詔 · 入${nextSeason}`
    this.q('.btn-advance .advance-sub').textContent = s.ending ? '請看史官評語' : s.queue.length > 0 ? `奏摺 ${s.queue.length} 份未批` : '結算歲入，推進一季'

    const log = this.q('.log-list')
    const entries = s.log.slice(-4).reverse()
    log.innerHTML = entries.map(l => `<li class="log-${l.tone}"><span>${esc(l.text)}</span></li>`).join('') || '<li class="log-neutral">朝堂之上，靜待聖裁。</li>'

    const eventTitle = event ? event.title : ''
    if (eventTitle !== this.lastReportKey) {
      this.lastReportKey = eventTitle
    }

    if (!this.explore && s.tutorial > 0 && s.tutorial < 5 && this.screen === 'hud') this.renderTutorial(s)
    else this.q('.tutorial').classList.remove('is-active')
  }

  // ─── selection ─────────────────────────────────────────────────────────

  private renderSelection(s: GameState): void {
    const id = this.game?.selected
    const panel = this.q('.selection')
    if (!id) {
      panel.classList.remove('is-active')
      return
    }
    const def = BUILDINGS[id]
    const level = s.buildings[id]
    const cost = buildingCost(s, id)
    const effects = level > 0 ? effectSummary(levelEffects(def, level)) : '尚未興建'
    const next = level < def.max ? effectSummary(levelEffects(def, level + 1)) : ''
    panel.innerHTML = /* html */ `
      <button class="sel-close" data-action="close-selection" aria-label="關閉">×</button>
      <div class="sel-head"><span class="seal">${def.icon}</span><div><h3>${def.name}</h3><small>第 ${level} / ${def.max} 級</small></div></div>
      <p class="sel-desc">${def.desc}</p>
      <dl class="sel-stats">
        <div><dt>現有</dt><dd>${effects}</dd></div>
        ${next ? `<div><dt>升級後</dt><dd class="is-next">${next}</dd></div>` : ''}
        ${def.upkeep[level - 1] ? `<div><dt>維護</dt><dd>每季 ${def.upkeep[level - 1]} 兩</dd></div>` : ''}
      </dl>
      ${cost !== null ? `<button data-nav class="btn btn-build" data-build="${id}" ${s.gold < cost ? 'disabled' : ''}><span>${level === 0 ? '興建' : '擴建'} · ${cost.toLocaleString('zh-Hant')} 兩</span></button>` : '<div class="sel-max">已臻極致</div>'}
    `
    panel.classList.add('is-active')
  }

  // ─── memorials ─────────────────────────────────────────────────────────

  openMemorial(): void {
    if (!this.game) return
    const event = this.game.event()
    if (!event) {
      this.toast('暫無奏摺，可安心下詔。', 'neutral')
      return
    }
    this.renderMemorial()
    this.show('memorial')
    this.audio.play('page')
  }

  private renderMemorial(): void {
    const s = this.game?.state
    const event = s ? currentEvent(s) : null
    if (!s || !event) return
    const card = this.q('.memorial-scroll')
    card.innerHTML = /* html */ `
      <div class="memorial-head">
        <span class="memorial-seal">${event.seal}</span>
        <div><small>奏 摺</small><h2>${event.title}</h2></div>
      </div>
      <p class="memorial-body">${event.body}</p>
      <div class="memorial-options">
        ${event.options
          .map((opt, i) => {
            const met = !opt.requires || opt.requires(s)
            const shown = met ? opt.effects : opt.fail?.effects ?? opt.effects
            const req = opt.requires && !met ? `<span class="opt-req">條件不足：${opt.fail ? '將招致惡果' : '風險極高'}</span>` : ''
            return `<button data-nav class="memorial-option ${met ? '' : 'is-risky'}" data-option="${i}">
              <span class="opt-label">${opt.label}</span>
              <span class="opt-detail">${opt.detail}</span>
              <span class="opt-effects">${chips(shown)}</span>
              ${req}
            </button>`
          })
          .join('')}
      </div>
      <p class="memorial-foot">批紅之後，立即生效。第 ${s.turn + 1} 季 · 待批 ${s.queue.length} 份</p>
    `
  }

  private chooseOption(index: number): void {
    if (!this.game) return
    const event = this.game.event()
    const result = this.game.choose(index)
    if (!result.ok || !event) {
      this.toast(result.reason ?? '無法批閱', 'bad')
      return
    }
    const option = event.options[index]
    this.pendingOutcome = { title: event.title, label: option.label, outcome: result.outcome ?? option.outcome, effects: (result.effects ?? option.effects) as Effects }
    this.renderOutcome()
    this.show('outcome')
  }

  private renderOutcome(): void {
    const o = this.pendingOutcome
    if (!o) return
    this.q('.outcome-title').textContent = o.title
    this.q('.outcome-label').textContent = `御批：${o.label}`
    this.q('.outcome-text').textContent = o.outcome
    this.q('.outcome-effects').innerHTML = chips(o.effects)
    this.q('.outcome-next').textContent = this.game?.event() ? '繼續批閱下一份' : '收起奏摺'
  }

  private closeOutcome(): void {
    this.pendingOutcome = null
    if (this.game?.event()) this.openMemorial()
    else this.show('hud')
  }

  // ─── build panel ───────────────────────────────────────────────────────

  openBuild(): void {
    if (!this.game) return
    this.renderBuild()
    this.show('build')
  }

  private renderBuild(): void {
    const s = this.game?.state
    if (!s) return
    this.q('.drawer-gold').textContent = `${s.gold.toLocaleString('zh-Hant')} 兩`
    const list = this.q('.build-list')
    list.innerHTML = (Object.keys(BUILDINGS) as BuildingId[])
      .map(id => {
        const def = BUILDINGS[id]
        const level = s.buildings[id]
        const cost = buildingCost(s, id)
        const now = level > 0 ? effectSummary(levelEffects(def, level)) : '空置工地'
        const pips = Array.from({ length: def.max }, (_, i) => `<i class="${i < level ? 'is-on' : ''}"></i>`).join('')
        return /* html */ `
          <div class="build-row ${this.game?.selected === id ? 'is-selected' : ''}" data-focus="${id}">
            <span class="b-icon">${def.icon}</span>
            <div class="b-main">
              <div class="b-title"><b>${def.name}</b><span class="pips">${pips}</span></div>
              <small class="b-effect">${now}</small>
            </div>
            <button data-nav class="btn-mini" data-build="${id}" ${cost === null || s.gold < cost ? 'disabled' : ''}>
              ${cost === null ? '已滿' : `${cost.toLocaleString('zh-Hant')} 兩`}
            </button>
          </div>`
      })
      .join('')
  }

  // ─── policies ──────────────────────────────────────────────────────────

  openPolicy(): void {
    if (!this.game) return
    this.renderPolicies()
    this.show('policy')
  }

  private renderPolicies(): void {
    const s = this.game?.state
    if (!s) return
    this.q('.policy-status').textContent = s.policyUsed ? '本季已頒詔令，待下季再議。' : '每季可頒一道詔令。'
    this.q('.policy-status').classList.toggle('is-used', s.policyUsed)
    const list = this.q('.policy-list')
    list.innerHTML = POLICIES.map(p => {
      const disabled = s.policyUsed || s.gold < p.cost || !!s.ending
      return /* html */ `
        <button data-nav class="policy-card" data-policy="${p.id}" ${disabled ? 'disabled' : ''}>
          <span class="policy-seal">${p.seal}</span>
          <span class="policy-main"><b>${p.name}</b><small>${p.desc}</small><span class="policy-eff">${chips(p.effects)}</span></span>
          <span class="policy-cost">${p.cost ? `${p.cost} 兩` : '免費'}</span>
        </button>`
    }).join('')
  }

  // ─── tutorial ──────────────────────────────────────────────────────────

  private renderTutorial(s: GameState): void {
    const step = TUTORIAL[Math.min(s.tutorial, TUTORIAL.length) - 1]
    if (!step) return
    const el = this.q('.tutorial')
    el.innerHTML = /* html */ `
      <div class="tut-head"><span class="seal">${s.tutorial}</span><b>${step.title}</b><small>${s.tutorial} / ${TUTORIAL.length}</small></div>
      <p>${step.body}</p>
      <div class="tut-foot"><span>${step.hint}</span><button data-nav class="btn btn-small" data-action="tutorial-next">${s.tutorial >= TUTORIAL.length ? '開始治國' : '朕知道了'}</button></div>
    `
    el.classList.add('is-active')
  }

  // ─── ending ────────────────────────────────────────────────────────────

  private showEnding(s: GameState): void {
    if (!s.ending) return
    const def = ENDINGS[s.ending]
    const el = this.q('[data-screen="ending"]')
    el.dataset.tone = def.tone
    this.q('.ending-seal').textContent = def.seal
    this.q('.ending-title').textContent = def.title
    this.q('.ending-epitaph').textContent = def.epitaph
    const years = Math.max(1, Math.min(12, Math.ceil((s.turn + 1) / 4)))
    const stats: [string, string][] = [
      ['在位', `${cnNumber(years)}年`],
      ['民心', String(Math.round(s.morale))],
      ['文教', String(Math.round(s.culture))],
      ['軍力', String(Math.round(s.army))],
      ['朝臣', String(Math.round(s.court))],
      ['國庫', `${s.gold.toLocaleString('zh-Hant')} 兩`],
      ['人口', `${s.population.toFixed(1)} 萬`],
      ['建設', `${Object.values(s.buildings).reduce((a, b) => a + b, 0)} 級`],
      ['批閱奏摺', `${s.stats.decisions} 份`],
    ]
    this.q('.ending-stats').innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    this.q('.ending-score').textContent = s.score.toLocaleString('zh-Hant')
    const best = this.save.data.bestScore
    this.q('.ending-best').textContent = s.score >= best && s.score > 0 ? '新朝最高' : `歷代最高 ${best.toLocaleString('zh-Hant')}`
    this.q('.ending-best').classList.toggle('is-new', s.score >= best && s.score > 0)
    this.renderEndingGallery()
    this.show('ending')
    this.audio.play('gong')
  }

  private renderEndingGallery(): void {
    const seen = this.save.data.endingsSeen
    const list = this.q('.ending-gallery')
    if (!list) return
    list.innerHTML = (Object.keys(ENDINGS) as EndingId[])
      .map(id => {
        const def = ENDINGS[id]
        const known = seen.includes(id)
        return `<li class="${known ? 'is-known' : 'is-locked'}"><span class="seal ${def.tone}">${known ? def.seal : '？'}</span><span>${known ? def.title : '未解之局'}</span></li>`
      })
      .join('')
  }

  // ─── title / help ──────────────────────────────────────────────────────

  refreshTitle(): void {
    const has = !!this.save.data.run
    this.q<HTMLButtonElement>('[data-action="continue"]').disabled = !has
    this.renderEndingGallery()
  }

  private renderHelp(): void {
    // The handbook intentionally stays focused on the core rules and palace-fall failure rule.
  }

  // ─── settings ──────────────────────────────────────────────────────────

  refreshSettings(): void {
    const d = this.save.data
    this.q<HTMLInputElement>('[name="musicVolume"]').value = String(d.musicVolume)
    this.q<HTMLInputElement>('[name="sfxVolume"]').value = String(d.sfxVolume)
    this.q<HTMLInputElement>('[name="voiceVolume"]').value = String(d.voiceVolume)
    this.q<HTMLInputElement>('[name="firstPersonViewDistance"]').value = String(d.firstPersonViewDistance)
    for (const t of this.qa<HTMLButtonElement>('.toggle')) {
      const on = d[t.dataset.setting as 'muted' | 'reducedMotion' | 'invasionsEnabled'] === true
      t.setAttribute('aria-pressed', String(on))
      t.querySelector('span')!.textContent = on ? '開' : '關'
    }
    for (const b of this.qa<HTMLButtonElement>('.seg button')) {
      b.setAttribute('aria-pressed', String(b.dataset.value === d.quality))
    }
    for (const r of this.qa<HTMLInputElement>('input[type="range"]')) {
      r.style.setProperty('--fill', `${((Number(r.value) - Number(r.min)) / (Number(r.max) - Number(r.min))) * 100}%`)
      const output = this.q<HTMLOutputElement>(`[data-range-output="${r.name}"]`)
      if (output) output.value = r.name === 'firstPersonViewDistance' ? `${Math.round(Number(r.value))} 公尺` : ''
    }
  }

  // ─── toast ─────────────────────────────────────────────────────────────

  toast(text: string, tone: 'good' | 'bad' | 'gold' | 'neutral' = 'neutral'): void {
    const wrap = this.q('.toasts')
    const el = document.createElement('div')
    el.className = `toast toast-${tone}`
    el.textContent = text
    wrap.append(el)

    const fadeOutAndRemove = (node: HTMLElement) => {
      if (node.dataset.fading === '1' || !node.isConnected) return
      node.dataset.fading = '1'
      node.classList.add('is-out')
      window.setTimeout(() => node.remove(), 1100)
    }

    // If a rapid burst pushes more than 6 active toasts, gently fade out the oldest one first.
    const activeToasts = Array.from(wrap.querySelectorAll<HTMLElement>('.toast:not(.is-out)'))
    while (activeToasts.length > 6) {
      const oldest = activeToasts.shift()
      if (oldest) fadeOutAndRemove(oldest)
    }

    // Schedule every toast independently so consecutive notifications slowly fade away one by one
    // in exact arrival order and can NEVER remain stuck on screen!
    const now = Date.now()
    const fadeAt = Math.max(now + 2800, this.toastFadeCursor + 650)
    this.toastFadeCursor = fadeAt
    const delay = Math.max(400, fadeAt - now)
    window.setTimeout(() => fadeOutAndRemove(el), delay)
    el.addEventListener('animationend', () => {
      if (el.classList.contains('is-out')) el.remove()
    })
  }

  // ─── events ────────────────────────────────────────────────────────────

  private onClick(e: MouseEvent): void {
    if (this.screen === 'title-music' && (e.target as HTMLElement)?.dataset?.screen === 'title-music') {
      this.audio.play('ui')
      this.back()
      return
    }
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action], [data-build], [data-focus], [data-option], [data-policy], .toggle, .seg button')
    if (!target) return
    this.audio.unlock()
    if (target.matches('.toggle')) {
      const key = target.dataset.setting as 'muted' | 'reducedMotion' | 'invasionsEnabled'
      this.actions.settings({ [key]: !this.save.data[key] })
      this.refreshSettings()
      this.audio.play('ui')
      return
    }
    if (target.matches('.seg button')) {
      this.actions.settings({ quality: target.dataset.value as Quality })
      this.refreshSettings()
      this.audio.play('ui')
      return
    }
    if (target.dataset.option !== undefined) {
      this.chooseOption(Number(target.dataset.option))
      return
    }
    if (target.dataset.policy) {
      this.game?.applyPolicy(target.dataset.policy)
      this.renderPolicies()
      this.audio.play('seal')
      return
    }
    if (target.dataset.build) {
      this.game?.build(target.dataset.build as BuildingId)
      if (this.screen === 'build') this.renderBuild()
      this.audio.play('ui')
      return
    }
    if (target.dataset.focus) {
      this.game?.select(target.dataset.focus as BuildingId)
      this.renderSelection(this.game!.state)
      return
    }
    const action = target.dataset.action
    if (!action) return
    switch (action) {
      case 'new':
        this.openPlatformPicker('new')
        break
      case 'continue':
        this.openPlatformPicker('continue')
        break
      case 'platform-pc':
        this.launchOnPlatform('pc')
        break
      case 'platform-mobile':
        this.launchOnPlatform('mobile')
        break
      case 'help':
        this.push('help')
        break
      case 'title-music':
        this.push('title-music')
        break
      case 'settings':
        this.push('settings')
        break
      case 'download-windows':
        void this.downloadWindowsPortable()
        break
      case 'back':
        this.back()
        break
      case 'pause':
        this.openPause()
        break
      case 'resume':
        this.resumeExplore()
        break
      case 'unstuck':
        this.game?.unstuckEmperor()
        this.resumeExplore()
        this.toast('聖駕已傳送回皇城中央御道空地。', 'gold')
        break
      case 'save':
        this.game?.persist()
        this.toast('起居注已封存，隨時可續。', 'good')
        break
      case 'build':
        this.openBuild()
        break
      case 'policy':
        this.openPolicy()
        break
      case 'memorial':
        this.openMemorial()
        break
      case 'close-selection':
        this.game?.select(null)
        break
      case 'advance':
        this.advance()
        break
      case 'skip-time':
        this.game?.advanceDayTime(0.125)
        this.audio.play('ui')
        break
      case 'tax-down':
        this.game?.changeTax((this.game.state.tax ?? 0) - 1)
        break
      case 'tax-up':
        this.game?.changeTax((this.game.state.tax ?? 0) + 1)
        break
      case 'tutorial-next':
        this.game?.setTutorial(Math.min(5, (this.game.state.tutorial ?? 1) + 1))
        break
      case 'tutorial-skip':
        this.game?.setTutorial(5)
        break
      case 'outcome-next':
        this.closeOutcome()
        break
      case 'restart':
        this.confirm('重啟新朝', '此舉將抹去當前朝局，另立新君。確定要重來嗎？', () => this.actions.restart())
        break
      case 'quit':
        this.confirm('返回標題', '當前朝局會自動封存，來日可再續。確定離開嗎？', () => this.actions.quitToTitle())
        break
      case 'confirm-yes':
        this.confirmAction?.()
        this.confirmAction = null
        break
      case 'confirm-no':
        this.confirmAction = null
        this.back()
        break
      case 'close-build':
        this.show('hud')
        break
      case 'zoom-in':
        this.game?.zoom(-120)
        break
      case 'zoom-out':
        this.game?.zoom(120)
        break
      case 'reset-view':
        this.game?.resetView()
        break
      case 'talk-praise':
        this.chooseTalk('praise')
        break
      case 'talk-ask':
        this.chooseTalk('ask')
        break
      case 'talk-scold':
        this.chooseTalk('scold')
        break
      case 'talk-approve':
        this.handleTalkRequest('approved')
        break
      case 'talk-decline':
        this.handleTalkRequest('declined')
        break
      case 'talk-close':
        this.closeTalk()
        break
    }
  }

  private onInput(e: Event): void {
    const el = e.target as HTMLInputElement
    if (el.type !== 'range') return
    el.style.setProperty('--fill', `${((Number(el.value) - Number(el.min)) / (Number(el.max) - Number(el.min))) * 100}%`)
    const output = this.q<HTMLOutputElement>(`[data-range-output="${el.name}"]`)
    if (output) output.value = el.name === 'firstPersonViewDistance' ? `${Math.round(Number(el.value))} 公尺` : ''
    this.actions.settings({ [el.name]: Number(el.value) } as Partial<SaveData>)
  }

  private onChange(e: Event): void {
    const select = e.target as HTMLSelectElement
    if (!select.matches('.talk-command-select')) return
    if (!select.value) return
    const input = this.q<HTMLInputElement>('.talk-input')
    if (!input) return
    input.value = select.value
    input.focus()
  }

  private onKey(e: KeyboardEvent): void {
    if (e.code === 'KeyM' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      this.toggleStrategicMap()
      e.preventDefault()
      return
    }
    if (e.code !== 'Escape') return
    const s = this.screen
    if (s === 'boot' || s === 'title') return
    e.preventDefault()
    if (s === 'pause') {
      this.resumeExplore()
    } else if (s === 'talk') {
      this.closeTalk()
    } else if (s === 'hud') {
      this.openPause()
    } else if (s === 'settings' || s === 'help' || s === 'title-music' || s === 'build' || s === 'policy' || s === 'confirm' || s === 'platform') {
      this.back()
    } else if (s === 'memorial') {
      this.toast('奏摺未批，不得退朝。', 'bad')
    } else if (s === 'outcome') {
      this.closeOutcome()
    }
  }

  private advance(): void {
    if (!this.game) return
    const result = this.game.advance()
    if (!result.ok) return
    this.audio.play('season')
    if (result.nextEvent) window.setTimeout(() => this.openMemorial(), 500)
    else this.toast('四時流轉，朝局更新。', 'good')
  }

  /** Back to walking the city with the mouse captured again. */
  private resumeExplore(): void {
    this.game?.resume()
    this.show('hud')
    window.setTimeout(() => this.game?.capturePointer(), 0)
  }

  private openPause(): void {
    if (!this.game || this.game.mode !== 'playing') return
    this.game.pause()
    this.show('pause')
  }

  private openPlatformPicker(kind: 'new' | 'continue'): void {
    this.pendingStart = kind
    this.push('platform')
  }

  private launchOnPlatform(platform: 'pc' | 'mobile'): void {
    const kind = this.pendingStart
    this.pendingStart = null
    this.root.dataset.platform = platform
    if (platform === 'mobile') {
      void this.enterMobileFullscreen()
    }
    if (kind === 'new') this.actions.newGame()
    else if (kind === 'continue' && !this.actions.continueGame()) this.show('title')
  }

  private async enterMobileFullscreen(): Promise<void> {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.()
    } catch {
      // Fullscreen is optional: some browsers require an installed PWA or deny the request.
    }
    const orientation = window.screen.orientation as ScreenOrientation & {
      lock?: (value: 'landscape') => Promise<void>
    }
    if (orientation?.lock) await orientation.lock('landscape').catch(() => undefined)
  }

  private confirm(title: string, body: string, action: () => void): void {
    this.confirmAction = action
    this.q('.confirm-title').textContent = title
    this.q('.confirm-body').textContent = body
    this.push('confirm')
  }

  // ─── helpers ───────────────────────────────────────────────────────────

  private q<T extends HTMLElement = HTMLElement>(sel: string): T {
    return this.root.querySelector<T>(sel)!
  }

  private qa<T extends HTMLElement = HTMLElement>(sel: string): T[] {
    return [...this.root.querySelectorAll<T>(sel)]
  }

  private template(): string {
    const stat = (key: string, seal: string, label: string, cls: string) => /* html */ `
      <div class="stat stat-${cls}" data-stat="${key}">
        <span class="stat-seal">${seal}</span>
        <div class="stat-body">
          <span class="stat-label">${label}</span>
          <b class="stat-value">0</b>
          <span class="stat-delta"></span>
          <i class="stat-bar"><em></em></i>
        </div>
      </div>`
    const range = (name: string, label: string, min = 0, max = 1, step = 0.05) =>
      `<label class="row"><span>${label}</span><input data-nav type="range" name="${name}" min="${min}" max="${max}" step="${step}"><output data-range-output="${name}"></output></label>`
    return /* html */ `
<section class="screen screen-boot is-active" data-screen="boot">
  <div class="boot-seal">御</div>
  <div class="boot-title">御臨天下</div>
  <div class="boot-bar"><i></i></div>
  <div class="boot-label">營造皇城 0%</div>
</section>

<section class="screen screen-title" data-screen="title">
  <div class="title-shade"></div>
  <p class="title-notice">目前遊戲僅測試階段，不會有好體驗</p>
  <div class="title-inner">
    <div class="title-seal">御</div>
    <p class="title-kicker">承 平 十 二 載</p>
    <h1 class="title-name">御臨天下</h1>
    <p class="tagline">一念之間，天下興亡。</p>
    <nav class="menu">
      <button data-nav class="btn btn-primary" data-action="new"><span>開始遊戲</span></button>
      <button data-nav class="btn" data-action="continue"><span>繼續治國</span></button>
      <button data-nav class="btn" data-action="title-music"><span>標題音樂</span></button>
      <button data-nav class="btn" data-action="settings"><span>設 定</span></button>
      <button data-nav class="btn btn-download" data-action="download-windows"><span>下載 Windows 免安裝版</span></button>
    </nav>
  </div>
  <footer class="title-foot"><span>繁體中文</span></footer>
</section>

<section class="screen screen-hud" data-screen="hud">
  <header class="topbar">
    <div class="reign">
      <div class="reign-row"><b class="reign-year">承平元年</b><span class="reign-season">春季</span><button class="reign-time" data-action="skip-time" title="日夜每三分鐘交替（點擊可快進時辰）">日 辰時 · 清晨</button></div>
      <div class="reign-progress"><i></i></div>
      <small class="reign-count">第 1 / 48 季</small>
    </div>
    <div class="stats national-power" aria-label="國力：國庫、民心、軍力、經濟">${STATS.map(s => stat(s.key, s.seal, s.label, s.cls)).join('')}</div>
    <div class="hostile-count is-hidden" aria-live="polite"><b class="hostile-count-total">0</b><span>敵對人數</span><small class="hostile-count-detail">叛民 0 · 強盜 0 · 遊牧盜匪 0</small></div>
    <div class="toolbar">
      <button data-nav class="tool btn-memorial is-hidden" data-action="memorial" aria-hidden="true"><span class="tool-icon">奏</span><span class="tool-label">奏摺</span><b class="memorial-count is-hidden">0</b></button>
      <button data-nav class="tool" data-action="build"><span class="tool-icon">建</span><span class="tool-label">營建</span></button>
      <button data-nav class="tool" data-action="policy"><span class="tool-icon">詔</span><span class="tool-label">詔令</span></button>
      <button data-nav class="tool btn-menu" data-action="pause"><span class="tool-icon">選</span><span class="tool-label">選單</span></button>
    </div>
  </header>

  <div class="view-tools">
    <span class="move-hint">拖曳轉頭 · WASD 行走 · Shift 疾走 · M 地圖 · 1 拔/收劍 · 左鍵揮劍</span>
  </div>

  <div class="strategic-map is-hidden" aria-hidden="true">
    <div class="strategic-map-card">
      <div class="strategic-map-head"><div><b>軍情地圖</b><small>即時兵力位置</small></div><span>M 關閉</span></div>
      <div class="map-legend"><span><i class="map-marker is-player"></i>皇上玩家</span><span><i class="map-marker is-ally"></i>我方士兵</span><span><i class="map-marker is-enemy"></i>敵人士兵</span></div>
      <div class="map-field" aria-label="皇城軍情地圖">
        <div class="map-grid-lines"></div>
        <div class="map-inner-wall"></div><div class="map-outer-wall"></div>
        <div class="map-markers"></div>
        <span class="map-direction map-direction-n">北</span><span class="map-direction map-direction-s">南</span>
        <span class="map-direction map-direction-w">西</span><span class="map-direction map-direction-e">東</span>
      </div>
      <p class="strategic-map-note">正上方俯視地面 · 上北下南 · 綠色箭頭為皇上玩家及目前面向，藍點為我方禁軍，紅點為目前存活的敵軍。</p>
    </div>
  </div>

  <div class="mobile-controls" aria-label="手機操作">
    <div class="touch-joystick" aria-label="虛擬搖桿"><i class="touch-stick"></i></div>
    <div class="touch-look" aria-label="拖曳轉向"><span>拖曳轉向</span></div>
    <div class="touch-actions">
      <button class="touch-action touch-sprint" data-touch="sprint">疾走</button>
      <button class="touch-action" data-touch="jump">跳躍</button>
      <button class="touch-action touch-attack" data-touch="attack">揮劍</button>
      <button class="touch-action" data-touch="interact">交談</button>
      <button class="touch-action" data-touch="sword">拔劍</button>
    </div>
  </div>
  <div class="orientation-hint" aria-live="polite">請將手機旋轉為橫向，享受完整皇城視野</div>

  <aside class="log-panel">
    <h4>起居注</h4>
    <ul class="log-list"></ul>
  </aside>

  <aside class="selection"></aside>

  <div class="talk" aria-hidden="true">
    <div class="talk-head">
      <span class="talk-seal">臣</span>
      <div class="talk-id"><b class="talk-name"></b><small class="talk-title"></small></div>
      <span class="talk-persona"></span>
      <span class="talk-mood"><b>心情 60</b><i><em></em></i></span>
      <button data-nav class="talk-x" data-action="talk-close" aria-label="結束交談">×</button>
    </div>
    <p class="talk-line"></p>
    <div class="talk-request"></div>
    <div class="talk-mind"></div>
    <form class="talk-form">
      <select class="talk-command-select" aria-label="選擇有效下旨命令">
        <option value="">選擇下旨命令…</option>
        ${TALK_COMMAND_GROUPS.map(
          group => `<optgroup label="${esc(group.label)}">${group.items.map(([value, hint]) => `<option value="${esc(value)}">${esc(value)} · ${esc(hint)}</option>`).join('')}</optgroup>`,
        ).join('')}
      </select>
      <input class="talk-input" type="text" maxlength="60" placeholder="隨意對話或直接下旨（如：跟我走／取消跟隨／去茶館／回民房睡覺／上城牆／跳起來…）" />
      <button type="submit" class="talk-send">開 口</button>
    </form>
    <div class="talk-choices">
      <button data-nav class="talk-choice" data-action="talk-ask"><b>聊近況</b><small>聽聽他眼下在忙什麼</small></button>
      <button data-nav class="talk-choice" data-action="talk-praise"><b>慰 問</b><small>寬慰兩句，暖暖人心</small></button>
      <button data-nav class="talk-choice" data-action="talk-scold"><b>敲 打</b><small>直言問責，看他反應</small></button>
    </div>
  </div>
  <div class="talk-hint" aria-hidden="true"><span></span></div>

  <div class="tutorial"></div>
  <div class="toasts"></div>

  <footer class="action-bar">
    <div class="tax">
      <span class="tax-label">賦稅</span>
      <button data-nav class="tax-btn" data-action="tax-down" aria-label="減稅">－</button>
      <b class="tax-value">12%</b>
      <button data-nav class="tax-btn" data-action="tax-up" aria-label="加稅">＋</button>
      <small class="tax-hint">每季約 +0 兩</small>
    </div>
    <button data-nav class="btn-advance" data-action="advance">
      <span class="advance-main">下詔 · 入夏</span>
      <small class="advance-sub">結算歲入，推進一季</small>
    </button>
  </footer>
</section>

<section class="screen screen-modal" data-screen="platform">
  <div class="modal platform-modal">
    <p class="modal-kicker">選擇行走方式</p>
    <h2 class="modal-title">以何種平台入朝？</h2>
    <p class="modal-body">皇帝視角固定為第一人稱。請選擇本次使用的操作介面，之後可在遊戲中直接使用對應控制。</p>
    <nav class="menu platform-menu">
      <button data-nav class="btn btn-primary" data-action="platform-pc"><span>PC 版</span><small>滑鼠轉頭 · WASD 行走 · 鍵盤操作</small></button>
      <button data-nav class="btn" data-action="platform-mobile"><span>手機版</span><small>虛擬搖桿 · 觸控轉向 · 觸控按鈕</small></button>
    </nav>
  </div>
</section>

<section class="screen screen-modal" data-screen="pause">
  <div class="modal">
      <h2 class="modal-title">暫 停 朝 會</h2>
      <nav class="menu">
        <button data-nav class="btn btn-primary" data-action="resume"><span>繼續理政</span></button>
        <button data-nav class="btn" data-action="unstuck"><span>卡住脫離（傳回御道）</span></button>
        <button data-nav class="btn" data-action="settings"><span>設 定</span></button>
      <button data-nav class="btn" data-action="help"><span>帝王手札</span></button>
      <button data-nav class="btn" data-action="restart"><span>重啟新朝</span></button>
      <button data-nav class="btn" data-action="quit"><span>返回標題</span></button>
    </nav>
  </div>
</section>

<section class="screen screen-modal" data-screen="settings">
  <div class="modal modal-wide">
    <h2 class="modal-title">設 定</h2>
    <div class="settings-grid">
      <fieldset><legend>聲 音</legend>
        ${range('musicVolume', '樂聲')}
        ${range('sfxVolume', '音效')}
        ${range('voiceVolume', 'NPC 語音')}
        <div class="row"><span>靜音</span><button data-nav class="toggle" data-setting="muted" aria-pressed="false"><i></i><span>關</span></button></div>
      </fieldset>
      <fieldset><legend>畫 面</legend>
        <div class="row"><span>畫質</span><div class="seg" data-setting="quality">
          <button data-nav data-value="low">低</button><button data-nav data-value="medium">中</button><button data-nav data-value="high">高</button>
        </div></div>
        <div class="row"><span>減少動態</span><button data-nav class="toggle" data-setting="reducedMotion" aria-pressed="false"><i></i><span>關</span></button></div>
        ${range('firstPersonViewDistance', '第一人稱視野距離（公尺）', 50, 300, 1)}
      </fieldset>
      <fieldset><legend>局 勢</legend>
        <div class="row"><span>叛亂與外敵入侵</span><button data-nav class="toggle" data-setting="invasionsEnabled" aria-pressed="true"><i></i><span>開</span></button></div>
        <p class="settings-note">關閉後皇城進入太平模式，不會生成外敵或觸發平民叛亂。</p>
      </fieldset>
    </div>
    <nav class="menu menu-row"><button data-nav class="btn" data-action="back"><span>返 回</span></button></nav>
  </div>
</section>

<section class="screen screen-modal" data-screen="help">
  <div class="modal modal-help">
    <h2 class="modal-title">帝 王 手 札</h2>
    <div class="help-body">
      <section><h3>失敗條件</h3><p>皇宮淪陷時，生命值歸零，遊戲立即失敗。</p></section>
    </div>
    <nav class="menu menu-row"><button data-nav class="btn" data-action="back"><span>返 回</span></button></nav>
  </div>
</section>

<section class="screen screen-drawer" data-screen="build">
  <div class="drawer-backdrop" data-action="close-build"></div>
  <aside class="drawer">
    <header class="drawer-head"><div><small>工 部 名 冊</small><h2>營建皇城</h2></div><span class="drawer-gold">0 兩</span></header>
    <p class="drawer-note">點擊工地可將鏡頭移近；擴建後建築會在皇城中拔地而起。</p>
    <div class="build-list"></div>
    <footer class="drawer-foot"><button data-nav class="btn btn-small" data-action="close-build"><span>收 起</span></button></footer>
  </aside>
</section>

<section class="screen screen-drawer" data-screen="policy">
  <div class="drawer-backdrop" data-action="close-build"></div>
  <aside class="drawer drawer-left">
    <header class="drawer-head"><div><small>中 書 省</small><h2>頒 詔</h2></div></header>
    <p class="policy-status">每季可頒一道詔令。</p>
    <div class="policy-list"></div>
    <footer class="drawer-foot"><button data-nav class="btn btn-small" data-action="close-build"><span>收 起</span></button></footer>
  </aside>
</section>

<section class="screen screen-modal screen-memorial" data-screen="memorial">
  <div class="memorial-scroll"></div>
</section>

<section class="screen screen-modal" data-screen="outcome">
  <div class="modal outcome">
    <div class="outcome-seal">批</div>
    <small class="outcome-label"></small>
    <h2 class="outcome-title modal-title"></h2>
    <p class="outcome-text"></p>
    <div class="outcome-effects"></div>
    <button data-nav class="btn btn-primary" data-action="outcome-next"><span class="outcome-next">收起奏摺</span></button>
  </div>
</section>

<section class="screen screen-modal screen-ending" data-screen="ending" data-tone="neutral">
  <div class="ending-panel">
    <span class="ending-seal">盛</span>
    <p class="ending-kicker">史 官 曰</p>
    <h2 class="ending-title"></h2>
    <p class="ending-epitaph"></p>
    <dl class="ending-stats"></dl>
    <div class="ending-score-row"><span>功業評分</span><b class="ending-score">0</b><small class="ending-best"></small></div>
    <nav class="menu menu-row">
      <button data-nav class="btn btn-primary" data-action="restart"><span>再啟新朝</span></button>
      <button data-nav class="btn" data-action="quit"><span>返回標題</span></button>
    </nav>
  </div>
</section>

<section class="screen screen-modal" data-screen="confirm">
  <div class="modal">
    <h2 class="modal-title confirm-title">重啟新朝</h2>
    <p class="confirm-body"></p>
    <nav class="menu menu-row">
      <button data-nav class="btn btn-primary" data-action="confirm-yes"><span>確 定</span></button>
      <button data-nav class="btn" data-action="confirm-no"><span>取 消</span></button>
    </nav>
  </div>
</section>

<section class="screen screen-modal" data-screen="title-music">
  <div class="modal modal-compact">
    <h2 class="modal-title">標 題 音 樂</h2>
    <p class="title-music-body">主選單音樂請搜尋遊戲作者YT(JayLeeBro)上傳的北門和冬殤</p>
    <nav class="menu menu-row">
      <button data-nav class="btn btn-primary" data-action="back"><span>確 定</span></button>
    </nav>
  </div>
</section>`
  }
}

function chips(effects: Effects): string {
  const labels: Record<string, string> = { gold: '國庫', morale: '民心', army: '軍力', culture: '文教', court: '朝臣', population: '人口', tax: '稅率' }
  return Object.entries(effects)
    .filter(([, v]) => !!v)
    .map(([k, v]) => `<span class="chip ${v! > 0 ? 'is-up' : 'is-down'}">${labels[k] ?? k} ${v! > 0 ? '+' : ''}${v}${k === 'tax' ? '厘' : ''}</span>`)
    .join('')
}
