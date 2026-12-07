import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'
import type { Quality } from './save'
import { FIRST_PERSON_VIEW_DISTANCE } from '../game/camera'
import {
  STRATEGIC_MAP_BASE_LEFT_EXTENT,
  STRATEGIC_MAP_BASE_RIGHT_EXTENT,
  STRATEGIC_MAP_BASE_VERTICAL_EXTENT,
  STRATEGIC_MAP_ZOOM,
} from '../game/map'

type Preset = { pixelRatio: number; shadows: boolean; shadowMap: number; bloom: boolean; antialias: boolean; smaa: boolean }
export const QUALITY_PRESETS: Record<Quality, Preset> = {
  low: { pixelRatio: 1, shadows: false, shadowMap: 512, bloom: false, antialias: false, smaa: false },
  medium: { pixelRatio: 1.5, shadows: false, shadowMap: 1024, bloom: false, antialias: true, smaa: false },
  high: { pixelRatio: 2, shadows: false, shadowMap: 2048, bloom: true, antialias: true, smaa: true },
}

/** Pick a starting quality from device hints; the player can override it in Settings. */
export function suggestQuality(): Quality {
  const coarse = matchMedia('(pointer: coarse)').matches
  const cores = navigator.hardwareConcurrency ?? 4
  if (coarse || cores <= 4) return 'medium'
  return 'high'
}

/**
 * Owns the WebGL renderer, the optional post-processing chain and resize handling.
 * Scenes call `render(scene, camera)`; they never touch the composer directly.
 */
export class Renderer {
  readonly gl: THREE.WebGLRenderer
  readonly backend: 'webgl2' | 'webgl'
  private composer?: EffectComposer
  private bloom?: UnrealBloomPass
  private smaa?: SMAAPass
  private preset: Preset
  private scene?: THREE.Scene
  private camera?: THREE.PerspectiveCamera
  private appliedPixelRatio = 0

  constructor(readonly canvas: HTMLCanvasElement, quality: Quality) {
    this.preset = QUALITY_PRESETS[quality]
    // 先明確取得 WebGL2，避免瀏覽器因預設 context 選擇而退回舊 WebGL 1。
    // 不使用 preserveDrawingBuffer，避免額外的 framebuffer 複製與主執行緒同步成本。
    const webgl2 = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      depth: true,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    })
    this.backend = webgl2 ? 'webgl2' : 'webgl'
    this.gl = new THREE.WebGLRenderer({
      canvas,
      context: webgl2 ?? undefined,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
      preserveDrawingBuffer: false,
    })
    this.gl.outputColorSpace = THREE.SRGBColorSpace
    this.gl.toneMapping = THREE.ACESFilmicToneMapping
    this.gl.toneMappingExposure = 1
    this.gl.shadowMap.type = THREE.PCFSoftShadowMap
    this.applyQuality(quality)
    window.addEventListener('resize', () => this.resize())
  }

  get shadowMapSize(): number {
    return this.preset.shadowMap
  }

  applyQuality(quality: Quality): void {
    this.preset = QUALITY_PRESETS[quality]
    this.gl.shadowMap.enabled = this.preset.shadows
    this.appliedPixelRatio = window.devicePixelRatio || 1
    this.gl.setPixelRatio(this.appliedPixelRatio)
    this.bloom?.dispose()
    this.smaa?.dispose()
    this.composer?.dispose()
    this.composer = undefined
    this.bloom = undefined
    this.smaa = undefined
    this.resize()
  }

  private ensureComposer(scene: THREE.Scene, camera: THREE.PerspectiveCamera): EffectComposer | undefined {
    if (!this.preset.bloom) return undefined
    if (this.composer && this.scene === scene && this.camera === camera) return this.composer
    this.scene = scene
    this.camera = camera
    const size = this.gl.getSize(new THREE.Vector2())
    this.composer = new EffectComposer(this.gl)
    this.composer.addPass(new RenderPass(scene, camera))
    this.bloom = new UnrealBloomPass(size, 0.45, 0.3, 1.6)
    this.composer.addPass(this.bloom)
    if (this.preset.smaa) {
      // SMAA 必須放在 OutputPass 前；第一人稱不走 composer，直接使用 context MSAA。
      this.smaa = new SMAAPass()
      this.composer.addPass(this.smaa)
    }
    this.composer.addPass(new OutputPass())
    this.composer.setSize(size.x, size.y)
    return this.composer
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    this.gl.setSize(w, h, false)
    this.composer?.setSize(w, h)
    if (this.camera) {
      this.camera.aspect = w / h
      this.camera.updateProjectionMatrix()
    }
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    // 使用螢幕原生解析度，讓高效能 GPU 能處理完整像素；品質預設仍控制
    // Bloom、SMAA 與其他後處理，不再額外壓低 renderer 的像素比例。
    const pixelRatio = window.devicePixelRatio || 1
    if (Math.abs(pixelRatio - this.appliedPixelRatio) > 1e-3) {
      this.appliedPixelRatio = pixelRatio
      this.gl.setPixelRatio(pixelRatio)
    }
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    if (Math.abs(camera.aspect - w / h) > 1e-3) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    // Shadows remain disabled globally for the current performance profile.
    this.gl.shadowMap.enabled = false
    this.gl.shadowMap.autoUpdate = false
    this.gl.shadowMap.needsUpdate = false
    const firstPerson = camera.userData.firstPerson === true || camera.far <= FIRST_PERSON_VIEW_DISTANCE
    const composer = firstPerson ? undefined : this.ensureComposer(scene, camera)
    if (composer) composer.render()
    else this.gl.render(scene, camera)
  }

  renderTopDown(scene: THREE.Scene, camera: THREE.OrthographicCamera, target: HTMLElement): void {
    const canvasRect = this.canvas.getBoundingClientRect()
    const targetRect = target.getBoundingClientRect()
    const ratio = this.gl.getPixelRatio()
    const x = Math.max(0, Math.round((targetRect.left - canvasRect.left) * ratio))
    const y = Math.max(0, Math.round((canvasRect.bottom - targetRect.bottom) * ratio))
    const width = Math.min(this.gl.domElement.width - x, Math.round(targetRect.width * ratio))
    const height = Math.min(this.gl.domElement.height - y, Math.round(targetRect.height * ratio))
    if (width <= 0 || height <= 0) return
    const aspect = width / height
    camera.left = -STRATEGIC_MAP_BASE_LEFT_EXTENT * aspect
    camera.right = STRATEGIC_MAP_BASE_RIGHT_EXTENT * aspect
    camera.top = STRATEGIC_MAP_BASE_VERTICAL_EXTENT
    camera.bottom = -STRATEGIC_MAP_BASE_VERTICAL_EXTENT
    camera.zoom = STRATEGIC_MAP_ZOOM
    camera.updateProjectionMatrix()
    const oldColor = this.gl.getClearColor(new THREE.Color())
    const oldAlpha = this.gl.getClearAlpha()
    this.gl.setScissorTest(true)
    this.gl.setViewport(x, y, width, height)
    this.gl.setScissor(x, y, width, height)
    this.gl.setClearColor('#10231d', 1)
    this.gl.clear(true, true, true)
    this.gl.render(scene, camera)
    this.gl.setClearColor(oldColor, oldAlpha)
    this.gl.setScissorTest(false)
    this.gl.setViewport(0, 0, this.gl.domElement.width, this.gl.domElement.height)
  }
}
