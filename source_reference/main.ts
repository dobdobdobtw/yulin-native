import './styles/main.css'
import { Audio } from './engine/audio'
import { Assets } from './engine/assets'
import { GameLoop } from './engine/loop'
import { SAVE_KEY, SaveStore, type SaveData } from './engine/save'
import { VoiceBank } from './engine/voice'
import { CombatAudio } from './game/combatAudio'
import { TITLE_BGM_TRACKS } from './game/titleAudio'
import type { Game } from './game/game'
import { Ui } from './ui/ui'

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const firstRun = safeGet(SAVE_KEY) === null
  const save = new SaveStore()
  const audio = new Audio()
  const voice = new VoiceBank(audio)
  const combatAudio = new CombatAudio(audio)
  let game: Game | undefined

  const applySettings = (d: SaveData) => {
    audio.setVolumes(d.musicVolume, d.sfxVolume, d.voiceVolume, d.muted)
  }

  const ui = new Ui(save, audio, {
    newGame: () => {
      audio.unlock()
      audio.stopTitleMusic()
      audio.startMusic()
      ui.setExplore(true)
      game?.startNew()
      ui.show('hud')
      game?.capturePointer()
      ui.toast('以皇帝之眼走覽皇城：滑鼠轉頭、WASD 行走、Shift 疾走、空白鍵跳躍、1 拔/收劍、左鍵揮劍、E 交談、ESC 選單', 'gold')
    },
    continueGame: () => {
      audio.unlock()
      if (!game?.continueGame()) {
        ui.toast('沒有可續的朝局。', 'neutral')
        return false
      }
      audio.stopTitleMusic()
      audio.startMusic()
      ui.setExplore(true)
      ui.show(game.mode === 'ended' ? 'ending' : 'hud')
      if (game.mode === 'playing') game.capturePointer()
      return true
    },
    quitToTitle: () => {
      audio.stopMusic()
      ui.setExplore(false)
      game?.toTitle()
      ui.show('title')
      audio.startTitleMusic(TITLE_BGM_TRACKS)
    },
    restart: () => {
      audio.stopTitleMusic()
      audio.startMusic()
      ui.setExplore(true)
      game?.startNew()
      ui.show('hud')
      game?.capturePointer()
    },
    settings: patch => {
      const qualityChanged = patch.quality !== undefined && patch.quality !== save.data.quality
      save.update(patch)
      applySettings(save.data)
      if (patch.firstPersonViewDistance !== undefined) game?.setFirstPersonViewDistance(save.data.firstPersonViewDistance)
      if (qualityChanged) {
        game?.setQuality()
      }
    },
  })
  ui.show('boot')
  applySettings(save.data)

  let loaded = 0
  const track = <T>(p: Promise<T>): Promise<T> => p.then(v => (ui.setBootProgress(++loaded, 3), v))
  ui.setBootProgress(0, 3)
  const [{ Game: GameClass }, { Renderer, suggestQuality }] = await Promise.all([track(import('./game/game')), track(import('./engine/renderer'))])
  if (firstRun) save.update({ quality: suggestQuality() })

  const renderer = new Renderer(canvas, save.data.quality)
  const assets = new Assets()
  const g = new GameClass(renderer, assets, audio, save, {
    onChange: state => ui.refresh(state),
    onEvent: () => undefined,
    onEnding: state => ui.refresh(state),
    onSelect: () => undefined,
    onToast: (text, tone) => ui.toast(text, tone),
    onBoot: (done, total) => ui.setBootProgress(2 + done / Math.max(1, total), 3),
    onPrompt: text => ui.setPrompt(text),
    onTalk: view => ui.openTalk(view),
    onTalkEnded: () => ui.cancelTalk(),
    onSpeak: (text, speaker, channel) => {
      // Recorded lines in the speaker's own voice with 3D distance attenuation, air lowpass, and stereo pan!
      if (voice.play(text, speaker.gender, speaker.rate, speaker.distance, speaker.pan, speaker.position)) return
      // Never substitute browser speech synthesis: only pre-recorded natural voice clips are voiced.
      if (channel === 'talk' && !voice.ready) audio.play('ui')
    },
    onWeaponHit: hit => {
      combatAudio.playWeapon(hit)
    },
    onDeath: death => {
      combatAudio.playDeath(death)
    },
    onSpatialListener: listener => {
      voice.updateSpatial(listener)
      combatAudio.updateSpatial(listener)
    },
    onTimeChange: (label, isNight) => {
      ui.setTimeLabel(label, isNight)
    },
    onCitizenMorale: morale => ui.setCitizenMorale(morale),
    onHostileCount: count => ui.setHostileCount(count),
    onLivingGuardCount: count => ui.setLivingGuardCount(count),
    onMapMarkers: markers => ui.setMapMarkers(markers),
  })
  game = g
  game.setFirstPersonViewDistance(save.data.firstPersonViewDistance)
  ui.bind(g)
  applySettings(save.data)

  await track(g.boot())
  ui.setBootProgress(3, 3)
  // Decode the recorded voices in the background so the first line starts instantly.
  window.setTimeout(() => {
    void voice.warm()
    void combatAudio.warm()
  }, 400)

  const loop = new GameLoop({
    step: () => g.step(),
    render: (alpha, frameSeconds) => g.render(alpha, frameSeconds),
  })
  loop.start()

  // If browser autoplay blocks initial title BGM, unlock and begin on the first gesture while still on title.
  const unlockPendingTitleMusic = (ev: Event) => {
    if (!audio.titleMusicState.pendingUnlock) return
    const target = ev.target instanceof Element ? ev.target : null
    if (target?.closest('[data-action="new"], [data-action="continue"]')) return
    audio.unlock()
    audio.resumeTitleMusic()
  }
  window.addEventListener('pointerdown', unlockPendingTitleMusic, true)
  window.addEventListener('keydown', unlockPendingTitleMusic, true)

  window.setTimeout(() => {
    ui.refreshTitle()
    ui.show('title')
    audio.startTitleMusic(TITLE_BGM_TRACKS)
  }, 280)

  ;(window as unknown as { __game: unknown }).__game = { game: g, ui, save, audio, voice, combatAudio }
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

boot().catch(err => {
  console.error(err)
  const el = document.getElementById('ui')
  if (el) el.innerHTML = `<div class="fatal">無法啟動：${String((err as Error)?.message ?? err).replace(/[<>&]/g, '')}</div>`
})
