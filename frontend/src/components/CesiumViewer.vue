<template>
  <div ref="container" class="cesium-container"></div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import * as Cesium from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import { useIntelStore, ENTITY_META } from '../store/intel'

const store = useIntelStore()
const container = ref(null)
let viewer = null

// 可选 Cesium Ion Token（地形/卫星），默认无 Token 优雅降级
const ION_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN
if (ION_TOKEN) Cesium.Ion.defaultAccessToken = ION_TOKEN

// id -> { lng, lat, h, seed }，用于平滑呼吸位移与增量更新
const basePos = new Map()
const entityIds = new Set()
const linkIds = new Set()

const ICON_GLYPH = { person: '人', org: '组', facility: '设', platform: '台', event: '事' }
const iconCache = {}
function iconFor(type) {
  if (iconCache[type]) return iconCache[type]
  const meta = ENTITY_META[type] || { color: '#ffffff' }
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  ctx.beginPath()
  ctx.arc(32, 32, 22, 0, Math.PI * 2)
  ctx.fillStyle = meta.color
  ctx.fill()
  ctx.lineWidth = 4
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.stroke()
  ctx.fillStyle = '#0b1020'
  ctx.font = 'bold 26px "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(ICON_GLYPH[type] || '?', 32, 35)
  const url = c.toDataURL()
  iconCache[type] = url
  return url
}

function colorFor(type) {
  const hex = (ENTITY_META[type] && ENTITY_META[type].color) || '#ffffff'
  return Cesium.Color.fromCssColorString(hex)
}

// 平滑呼吸位移：让实体随时钟轻微漂动，营造"活着"的实时感（纯视觉，不改数据）
function jitter(id) {
  const b = basePos.get(id)
  if (!b) return Cesium.Cartesian3.ZERO
  const t = performance.now() / 1000
  const dx = 0.05 * Math.sin(t * 0.6 + b.seed)
  const dy = 0.035 * Math.cos(t * 0.5 + b.seed * 1.3)
  return Cesium.Cartesian3.fromDegrees(b.lng + dx, b.lat + dy, b.h || 0)
}

// 脉冲光环半径：随时间由内向外扩散
function pulseR() {
  const phase = (performance.now() % 2200) / 2200
  return 90000 * (0.45 + 0.55 * phase)
}

function addEntity(e) {
  basePos.set(e.id, { lng: e.lng, lat: e.lat, h: e.height || 0, seed: Math.random() * 6.28 })
  const col = colorFor(e.type)
  viewer.entities.add({
    id: e.id,
    name: e.name,
    position: new Cesium.CallbackProperty(() => jitter(e.id), false),
    billboard: {
      image: iconFor(e.type),
      width: 30,
      height: 30,
      verticalOrigin: Cesium.VerticalOrigin.CENTER,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
    label: {
      text: e.name,
      font: '13px "PingFang SC", sans-serif',
      pixelOffset: new Cesium.Cartesian2(0, -26),
      fillColor: Cesium.Color.WHITE,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 3,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      scaleByDistance: new Cesium.NearFarScalar(1.5e6, 1.1, 1.2e7, 0.35),
      translucencyByDistance: new Cesium.NearFarScalar(1.2e7, 1.0, 2.0e7, 0.0),
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
    ellipse: {
      semiMajorAxis: new Cesium.CallbackProperty(() => pulseR(), false),
      semiMinorAxis: new Cesium.CallbackProperty(() => pulseR(), false),
      material: new Cesium.ColorMaterialProperty(col.withAlpha(0.22)),
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      outline: false,
    },
    properties: { ...e },
  })
  entityIds.add(e.id)
}

function addLink(l) {
  const id = `link-${l.source}-${l.target}`
  if (linkIds.has(id)) return
  const cb = new Cesium.CallbackProperty(() => {
    const a = viewer.entities.getById(l.source)
    const b = viewer.entities.getById(l.target)
    if (!a || !b) return []
    const t = Cesium.JulianDate.now()
    return [a.position.getValue(t), b.position.getValue(t)]
  }, false)
  // 发光底线
  viewer.entities.add({
    id: id + '-glow',
    polyline: {
      positions: cb,
      width: 3,
      material: new Cesium.PolylineGlowMaterialProperty({
        glowPower: 0.25,
        color: Cesium.Color.fromCssColorString('#22d3ee').withAlpha(0.85),
      }),
      arcType: Cesium.ArcType.GEODESIC,
    },
  })
  // 流动虚线（数据流向感）
  viewer.entities.add({
    id: id + '-flow',
    polyline: {
      positions: cb,
      width: 1.5,
      material: new Cesium.PolylineDashMaterialProperty({
        color: Cesium.Color.WHITE.withAlpha(0.9),
        dashLength: 18,
        dashOffset: new Cesium.CallbackProperty(() => -(performance.now() / 40) % 18, false),
      }),
      arcType: Cesium.ArcType.GEODESIC,
    },
  })
  linkIds.add(id)
}

function syncEntities(list) {
  if (!viewer) return
  const seen = new Set()
  list.forEach((e) => {
    seen.add(e.id)
    if (!entityIds.has(e.id)) {
      addEntity(e)
    } else {
      const b = basePos.get(e.id)
      if (b) {
        b.lng = e.lng
        b.lat = e.lat
        b.h = e.height || 0
      }
      const ent = viewer.entities.getById(e.id)
      if (ent) ent.name = e.name
    }
  })
  for (const id of [...entityIds]) {
    if (!seen.has(id)) {
      viewer.entities.removeById(id)
      basePos.delete(id)
      entityIds.delete(id)
    }
  }
}

function syncLinks(list) {
  if (!viewer) return
  const seen = new Set()
  list.forEach((l) => {
    const id = `link-${l.source}-${l.target}`
    seen.add(id)
    const a = viewer.entities.getById(l.source)
    const b = viewer.entities.getById(l.target)
    if (a && b && !linkIds.has(id)) addLink(l)
  })
  for (const id of [...linkIds]) {
    if (!seen.has(id)) {
      viewer.entities.removeById(id + '-glow')
      viewer.entities.removeById(id + '-flow')
      linkIds.delete(id)
    }
  }
}

function flyToEntity(id) {
  if (!viewer) return
  const e = viewer.entities.getById(id)
  if (e) viewer.flyTo(e, { duration: 1.2 })
}

function useDarkBasemap() {
  viewer.imageryLayers.addImageryProvider(
    new Cesium.UrlTemplateImageryProvider({
      url: 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
      credit: '© OpenStreetMap contributors © CARTO',
      maximumLevel: 18,
    })
  )
  // 仅在放大时显形的标注层
  const labels = viewer.imageryLayers.addImageryProvider(
    new Cesium.UrlTemplateImageryProvider({
      url: 'https://basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}.png',
      maximumLevel: 18,
    })
  )
  labels.brightness = 1.0
}

onMounted(async () => {
  viewer = new Cesium.Viewer(container.value, {
    baseLayer: false, // 不加载 Ion 默认底图，避免依赖 Token
    baseLayerPicker: false,
    geocoder: false,
    homeButton: true,
    sceneModePicker: true,
    navigationHelpButton: false,
    animation: false,
    timeline: false,
    fullscreenButton: true,
    infoBox: true,
    selectionIndicator: true,
  })

  useDarkBasemap()

  // —— 场景氛围 ——
  const scene = viewer.scene
  scene.globe.enableLighting = true // 太阳产生昼夜分界，随时钟流动
  scene.globe.showGroundAtmosphere = true
  if ('atmosphereLightIntensity' in scene.globe) scene.globe.atmosphereLightIntensity = 12.0
  scene.globe.baseColor = Cesium.Color.fromCssColorString('#0b1020')
  scene.skyAtmosphere.show = true
  scene.skyAtmosphere.brightnessShift = 0.05
  scene.fog.enabled = true
  scene.fog.density = 0.00012
  scene.highDynamicRange = true

  // —— 辉光后处理（情报 HUD 质感）——
  const bloom = Cesium.PostProcessStageLibrary.createBloomStage()
  bloom.enabled = true
  bloom.uniforms.glowOnly = false
  bloom.uniforms.contrast = 120
  bloom.uniforms.brightness = -0.35
  bloom.uniforms.delta = 1.0
  bloom.uniforms.sigma = 3.0
  bloom.uniforms.stepSize = 1.0
  scene.postProcessStages.add(bloom)

  // —— 时钟驱动（实时感）——
  viewer.clock.shouldAnimate = true
  viewer.clock.multiplier = 60 // 加速太阳移动，昼夜分界可见流动

  // —— 可选：Ion Token 时开启地形起伏 ——
  if (ION_TOKEN) {
    Cesium.createWorldTerrainAsync()
      .then((t) => {
        viewer.terrainProvider = t
      })
      .catch(() => {})
  }

  viewer.cesiumWidget.creditContainer.style.display = 'none'

  // 点击地图实体 -> 回写选中态（过滤发光底线/流动线等辅助实体），打通地图→联动
  viewer.selectedEntityChanged.addEventListener((entity) => {
    if (!entity || entity.id == null) return
    const id = String(entity.id)
    if (store.entities.some((e) => e.id === id)) store.select(id)
  })

  syncEntities(store.visibleEntities)
  syncLinks(store.visibleLinks)
  // 数据版本变化 / 回放时刻变化 -> 增量刷新地图（asOf=null 时显示全量）
  watch(
    () => [store.revision, store.asOf],
    () => {
      syncEntities(store.visibleEntities)
      syncLinks(store.visibleLinks)
    }
  )

  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(110, 32, 1.2e7),
    duration: 0,
  })
})

onBeforeUnmount(() => {
  if (viewer && !viewer.isDestroyed()) viewer.destroy()
  viewer = null
  basePos.clear()
  entityIds.clear()
  linkIds.clear()
})

defineExpose({ flyToEntity })
</script>

<style scoped>
.cesium-container {
  width: 100%;
  height: 100%;
}
</style>
