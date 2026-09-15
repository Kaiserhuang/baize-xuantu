<template>
  <div class="cesium-wrap">
    <div ref="container" class="cesium-container"></div>

    <!-- 选中实体的图上信息卡：跟随实体屏幕坐标，随镜头移动实时跟随 -->
    <div v-if="sel" class="map-info-card" :class="{ flip: isFlip }" :style="cardStyle">
      <div class="mi-head">
        <span class="mi-dot" :style="{ background: metaColor }"></span>
        <span class="mi-name">{{ sel.name }}</span>
        <button class="mi-close" title="关闭" @click="store.select(null)">×</button>
      </div>
      <div class="mi-row">
        <span class="k">类型</span><span class="v">{{ metaLabel }}</span>
      </div>
      <div class="mi-row">
        <span class="k">置信度</span><span class="v">{{ pct }}%</span>
      </div>
      <div class="mi-bar"><i :style="{ width: pct + '%', background: metaColor }"></i></div>
      <div class="mi-row">
        <span class="k">来源</span><span class="v">{{ sel.src || '—' }}</span>
      </div>
      <div class="mi-row">
        <span class="k">坐标</span
        ><span class="v">{{ coordText }}</span>
      </div>
      <div class="mi-row">
        <span class="k">有效</span
        ><span class="v">{{ fmt(sel.validFrom) }} → {{ sel.validTo ? fmt(sel.validTo) : '至今' }}</span>
      </div>
      <div class="mi-row">
        <span class="k">入库</span><span class="v">{{ fmt(sel.txnAt) }}</span>
      </div>
      <div class="mi-row">
        <span class="k">关联</span><span class="v">{{ relatedCount }} 个实体</span>
      </div>
      <div class="mi-tip">
        <span>已在地图标注定位 · 关联目标已高亮</span>
        <button class="mi-relocate" title="重新定位到该实体" @click="relocate">定位</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted, onBeforeUnmount, watch } from 'vue'
import * as Cesium from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import { useIntelStore, ENTITY_META } from '../store/intel'

const store = useIntelStore()
const container = ref(null)
let viewer = null
let hoverHandler = null
// 最近一次由"地图点击"产生的选中 id。用于区分选中来源：
// 地图点选时用户已经看到目标，不再重复飞行；清单点选则自动定位过去
let mapPickId = null

// 可选 Cesium Ion Token（地形/卫星），默认无 Token 优雅降级
const ION_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN
if (ION_TOKEN) Cesium.Ion.defaultAccessToken = ION_TOKEN

// id -> { lng, lat, h, type, seed }，用于平滑呼吸位移、增量更新与高亮取色
const basePos = new Map()
const entityIds = new Set()
const linkIds = new Set()
// linkId -> { source, target }（实体 id 自身含连字符，不能靠切字符串还原）
const linkMeta = new Map()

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

// 选中位置标注：屏幕尺寸固定的准星（不随缩放变小，永远看得见"标在了哪"）
let reticleCache = null
function reticleIcon() {
  if (reticleCache) return reticleCache
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const R = 52
  ctx.strokeStyle = '#22d3ee'
  ctx.lineWidth = 5
  // 外环
  ctx.beginPath()
  ctx.arc(64, 64, R, 0, Math.PI * 2)
  ctx.stroke()
  // 四个方向臂（中心留空，避免遮住实体图标）
  const gap = 22
  ;[0, 90, 180, 270].forEach((deg) => {
    const a = (deg * Math.PI) / 180
    ctx.beginPath()
    ctx.moveTo(64 + gap * Math.sin(a), 64 - gap * Math.cos(a))
    ctx.lineTo(64 + R * Math.sin(a), 64 - R * Math.cos(a))
    ctx.stroke()
  })
  // 中心小十字
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(64, 64 - 9)
  ctx.lineTo(64, 64 + 9)
  ctx.moveTo(64 - 9, 64)
  ctx.lineTo(64 + 9, 64)
  ctx.stroke()
  reticleCache = c.toDataURL()
  return reticleCache
}

function colorFor(type) {
  const hex = (ENTITY_META[type] && ENTITY_META[type].color) || '#ffffff'
  return Cesium.Color.fromCssColorString(hex)
}

// —— 图上信息卡 ——
const CARD_W = 236
const CARD_H = 190
const cardPos = reactive({ x: 0, y: 0 })

const sel = computed(() => store.selectedEntity)
const meta = computed(() => ENTITY_META[sel.value ? sel.value.type : ''] || { label: '未知', color: '#ffffff' })
const metaColor = computed(() => meta.value.color)
const metaLabel = computed(() => meta.value.label)
const pct = computed(() => Math.round((sel.value ? sel.value.confidence : 0) * 100))
const coordText = computed(() => {
  if (!sel.value) return '—'
  const lng = Number(sel.value.lng || 0)
  const lat = Number(sel.value.lat || 0)
  return `${lng.toFixed(2)}, ${lat.toFixed(2)}`
})
const relatedCount = computed(() => (sel.value ? store.relatedOf(sel.value.id).length : 0))

function relocate() {
  if (store.selectedId) flyToEntity(store.selectedId)
}

// 卡片贴着实体放；右侧空间不够时翻到左边，顶部不出界
const isFlip = computed(() => {
  const cw = (container.value && container.value.clientWidth) || 0
  return cardPos.x > cw - (CARD_W + 40)
})
const cardStyle = computed(() => {
  const left = isFlip.value ? cardPos.x - CARD_W - 24 : cardPos.x + 24
  const top = Math.max(12, cardPos.y - 70)
  return { left: `${Math.max(12, left)}px`, top: `${top}px`, width: `${CARD_W}px` }
})

const fmt = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// 每帧把实体的世界坐标投影成屏幕坐标，让卡片跟着实体与镜头走
function updateCardPos() {
  if (!viewer || !store.selectedId) return
  const ent = viewer.entities.getById(store.selectedId)
  if (!ent || !ent.position) return
  const p = ent.position.getValue(viewer.clock.currentTime)
  if (!p) return
  const win = Cesium.SceneTransforms.worldToWindowCoordinates(viewer.scene, p)
  if (!win) return
  cardPos.x = win.x
  cardPos.y = win.y
}

// 平滑呼吸位移：让实体随时钟轻微漂动，营造"活着"的实时感（纯视觉，不改数据）
function jitterDeg(id) {
  const b = basePos.get(id)
  if (!b) return null
  const t = performance.now() / 1000
  return {
    lng: b.lng + 0.05 * Math.sin(t * 0.6 + b.seed),
    lat: b.lat + 0.035 * Math.cos(t * 0.5 + b.seed * 1.3),
    h: b.h || 0,
  }
}
function jitter(id) {
  const d = jitterDeg(id)
  if (!d) return Cesium.Cartesian3.ZERO
  return Cesium.Cartesian3.fromDegrees(d.lng, d.lat, d.h)
}

// 经纬度偏移：按方位角 bearing（0=正北）与角距 rDeg 求目标点，带纬度收敛修正
function offsetDeg(lng, lat, bearingDeg, rDeg) {
  const k = 1 / Math.max(0.2, Math.cos(Cesium.Math.toRadians(lat)))
  const a = Cesium.Math.toRadians(bearingDeg)
  return [lng + rDeg * k * Math.sin(a), lat + rDeg * Math.cos(a)]
}

// 脉冲光环半径：随时间由内向外扩散
function pulseR() {
  const phase = (performance.now() % 2200) / 2200
  return 90000 * (0.45 + 0.55 * phase)
}

function addEntity(e) {
  basePos.set(e.id, {
    lng: e.lng,
    lat: e.lat,
    h: e.height || 0,
    type: e.type,
    seed: Math.random() * 6.28,
  })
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
  linkMeta.set(id, { source: l.source, target: l.target })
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

// 修改 polyline 材质颜色（Glow/Dash 材质的 color 可能是 Property 或裸 Color）
function setPolyColor(polyline, color) {
  const m = polyline && polyline.material
  if (!m || !m.color) return
  if (typeof m.color.setValue === 'function') m.color.setValue(color)
  else m.color = color
}

const CYAN = Cesium.Color.fromCssColorString('#22d3ee')
const DIM_LINK = Cesium.Color.fromCssColorString('#22d3ee').withAlpha(0.18)

// —— 选中位置的地图标注 ——
// 准星（屏幕尺寸固定）+ 地面定位环 + 四向刻度臂 + 垂直悬挂线 + 坐标文字
// 全部走 CallbackProperty 跟随实体的呼吸位移，实体动标注跟着动
const MARKER_IDS = ['mk-reticle', 'mk-ring', 'mk-arm-n', 'mk-arm-e', 'mk-arm-s', 'mk-arm-w', 'mk-drop', 'mk-coord']
const MARK_R = 1.15 // 地面标注半径（度），约 128km
const MARK_H = 320000 // 悬挂线高度（米）

function clearMarker() {
  if (!viewer) return
  MARKER_IDS.forEach((id) => viewer.entities.removeById(id))
}

// 地面圆环：按纬度收敛修正，保证屏幕上是个正圆
function ringProp(posFn, rDeg) {
  return new Cesium.CallbackProperty(() => {
    const d = posFn()
    if (!d) return []
    const k = 1 / Math.max(0.2, Math.cos(Cesium.Math.toRadians(d.lat)))
    const pts = []
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2
      pts.push(
        Cesium.Cartesian3.fromDegrees(d.lng + rDeg * k * Math.cos(a), d.lat + rDeg * Math.sin(a), 0)
      )
    }
    return pts
  }, false)
}

// 单个方向刻度臂：从 r0 到 r1 的一段（中心留空，不压住实体图标）
function armProp(posFn, bearing, r0, r1) {
  return new Cesium.CallbackProperty(() => {
    const d = posFn()
    if (!d) return []
    const a = offsetDeg(d.lng, d.lat, bearing, r0)
    const b = offsetDeg(d.lng, d.lat, bearing, r1)
    return [
      Cesium.Cartesian3.fromDegrees(a[0], a[1], 0),
      Cesium.Cartesian3.fromDegrees(b[0], b[1], 0),
    ]
  }, false)
}

function updateMarker() {
  if (!viewer) return
  clearMarker()
  const e = store.selectedEntity
  if (!e) return
  const id = e.id
  // 实体已在图上（带呼吸位移）时跟随抖动；否则退回 store 原始坐标，保证一定标得出来
  const posFn = () => {
    const d = jitterDeg(id)
    if (d) return d
    return { lng: Number(e.lng) || 0, lat: Number(e.lat) || 0, h: Number(e.height) || 0 }
  }
  const ground = new Cesium.CallbackProperty(() => {
    const d = posFn()
    return Cesium.Cartesian3.fromDegrees(d.lng, d.lat, d.h)
  }, false)
  const d = posFn()

  // 准星：永远正对屏幕、尺寸固定
  viewer.entities.add({
    id: 'mk-reticle',
    position: ground,
    billboard: {
      image: reticleIcon(),
      width: 62,
      height: 62,
      verticalOrigin: Cesium.VerticalOrigin.CENTER,
      horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
  })
  // 地面定位环
  viewer.entities.add({
    id: 'mk-ring',
    polyline: {
      positions: ringProp(posFn, MARK_R),
      width: 2,
      material: new Cesium.PolylineDashMaterialProperty({
        color: Cesium.Color.fromCssColorString('#22d3ee').withAlpha(0.9),
        dashLength: 14,
      }),
      arcType: Cesium.ArcType.GEODESIC,
    },
  })
  // 四向刻度臂
  const arms = [
    ['mk-arm-n', 0],
    ['mk-arm-e', 90],
    ['mk-arm-s', 180],
    ['mk-arm-w', 270],
  ]
  arms.forEach(([mid, bearing]) => {
    viewer.entities.add({
      id: mid,
      polyline: {
        positions: armProp(posFn, bearing, MARK_R * 0.42, MARK_R * 1.35),
        width: 2,
        material: Cesium.Color.fromCssColorString('#22d3ee').withAlpha(0.95),
        arcType: Cesium.ArcType.GEODESIC,
      },
    })
  })
  // 垂直悬挂线：从地面拉起，远处也能一眼看到"这个点在哪"
  viewer.entities.add({
    id: 'mk-drop',
    polyline: {
      positions: new Cesium.CallbackProperty(() => {
        const p = posFn()
        if (!p) return []
        return [
          Cesium.Cartesian3.fromDegrees(p.lng, p.lat, 0),
          Cesium.Cartesian3.fromDegrees(p.lng, p.lat, MARK_H),
        ]
      }, false),
      width: 1.5,
      material: new Cesium.PolylineDashMaterialProperty({
        color: Cesium.Color.fromCssColorString('#22d3ee').withAlpha(0.55),
        dashLength: 10,
      }),
    },
  })
  // 坐标文字：贴地标注精确经纬度
  const lngTxt = `${Math.abs(d.lng).toFixed(2)}°${d.lng >= 0 ? 'E' : 'W'}`
  const latTxt = `${Math.abs(d.lat).toFixed(2)}°${d.lat >= 0 ? 'N' : 'S'}`
  viewer.entities.add({
    id: 'mk-coord',
    position: ground,
    label: {
      text: `◎ ${lngTxt}  ${latTxt}`,
      font: 'bold 12px "PingFang SC", sans-serif',
      pixelOffset: new Cesium.Cartesian2(0, 42),
      fillColor: Cesium.Color.fromCssColorString('#22d3ee'),
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 3,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      verticalOrigin: Cesium.VerticalOrigin.TOP,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
  })
}

// —— 清单 <-> 地图 联动高亮 ——
// 选中/悬停：主实体放大加粗；一跳关联实体次之；其余与无关关系边变暗（聚焦模式）
function applyHighlight() {
  if (!viewer) return
  const active = store.selectedId || store.hoveredId
  const related = new Set()
  if (active) {
    store.visibleLinks.forEach((l) => {
      if (l.source === active) related.add(l.target)
      else if (l.target === active) related.add(l.source)
    })
  }

  entityIds.forEach((id) => {
    const ent = viewer.entities.getById(id)
    if (!ent) return
    const isSel = id === active
    const isRel = related.has(id)
    const dim = !!active && !isSel && !isRel
    const alpha = dim ? 0.35 : 1
    const b = basePos.get(id)
    const col = colorFor(b ? b.type : 'event')

    if (ent.billboard) {
      ent.billboard.scale = isSel ? 1.75 : isRel ? 1.25 : 1
      ent.billboard.color = Cesium.Color.WHITE.withAlpha(alpha)
    }
    if (ent.label) {
      ent.label.fillColor = Cesium.Color.WHITE.withAlpha(dim ? 0.4 : 1)
      ent.label.scale = isSel ? 1.15 : 1
    }
    if (ent.ellipse && ent.ellipse.material) {
      ent.ellipse.material.color.setValue(
        col.withAlpha(isSel ? 0.5 : dim ? 0.05 : isRel ? 0.3 : 0.22)
      )
    }
  })

  linkIds.forEach((id) => {
    const meta = linkMeta.get(id)
    const glow = viewer.entities.getById(id + '-glow')
    const flow = viewer.entities.getById(id + '-flow')
    const on = !!active && meta && (meta.source === active || meta.target === active)
    const dim = !!active && !on
    if (glow && glow.polyline) {
      glow.polyline.width = on ? 6 : dim ? 1.5 : 3
      setPolyColor(glow.polyline, on ? CYAN.withAlpha(1) : dim ? DIM_LINK : CYAN.withAlpha(0.85))
    }
    if (flow && flow.polyline) {
      flow.polyline.width = on ? 3 : 1.5
      setPolyColor(flow.polyline, Cesium.Color.WHITE.withAlpha(dim ? 0.25 : 0.9))
    }
  })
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
        b.type = e.type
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
  applyHighlight()
  updateMarker() // 实体重建后重画选中标注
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
      linkMeta.delete(id)
    }
  }
}

// 飞行定位：优先跟随 Cesium 实体；实体缺失时退回 store 坐标，保证一定标得出来
function flyToEntity(id) {
  if (!viewer) return
  const ent = viewer.entities.getById(id)
  if (ent) {
    mapPickId = null // flyTo 会触发 selectedEntityChanged，那不算"地图点击"
    viewer.selectedEntity = ent
    viewer.flyTo(ent, {
      duration: 1.2,
      offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(-58), 780000),
    })
    return
  }
  const e = store.entities.find((x) => x.id === id)
  if (!e) return
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(e.lng, e.lat, 780000),
    orientation: { heading: 0, pitch: Cesium.Math.toRadians(-58), roll: 0 },
    duration: 1.2,
  })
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
    infoBox: false, // 关闭原生 InfoBox（会暴露原始英文字段），改用自定义图上信息卡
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
    if (!entity || entity.id == null) {
      // 点空白处取消选中 -> 同步清空 store，信息卡随之关闭
      if (store.selectedId) store.select(null)
      return
    }
    const id = String(entity.id)
    if (id.startsWith('mk-')) return // 选中位置标注自身，不参与选中逻辑
    mapPickId = id
    if (store.entities.some((e) => e.id === id)) store.select(id)
  })

  // 信息卡跟随：每帧把实体世界坐标投影到屏幕坐标
  viewer.scene.postRender.addEventListener(updateCardPos)

  // 悬停地图实体 -> 回写 hoveredId（清单与地图同时高亮；辅助线实体被过滤掉）
  hoverHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
  hoverHandler.setInputAction((movement) => {
    const picked = viewer.scene.pick(movement.endPosition)
    const raw = picked && picked.id ? String(picked.id.id ?? '') : ''
    // 标注准星盖在实体图标上方，命中它等同于命中当前选中实体
    const effId = raw.startsWith('mk-') ? store.selectedId : raw
    const hit = store.entities.find((e) => e.id === effId)
    store.setHover(hit ? hit.id : null)
    viewer.scene.canvas.style.cursor = hit ? 'pointer' : ''
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)

  // 选中态 / 悬停态变化 -> 刷新地图高亮
  watch(() => [store.selectedId, store.hoveredId], () => applyHighlight())
  // 选中态变化 -> 重画位置标注；选中若来自清单（非地图点击）则自动飞行定位
  watch(
    () => store.selectedId,
    (id) => {
      updateMarker()
      if (!id) return
      if (id !== mapPickId) flyToEntity(id)
      mapPickId = null
    }
  )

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
  clearMarker()
  if (hoverHandler && !hoverHandler.isDestroyed()) hoverHandler.destroy()
  hoverHandler = null
  if (viewer && !viewer.isDestroyed()) viewer.destroy()
  viewer = null
  basePos.clear()
  entityIds.clear()
  linkIds.clear()
  linkMeta.clear()
})

defineExpose({ flyToEntity })
</script>

<style scoped>
.cesium-wrap {
  position: relative;
  width: 100%;
  height: 100%;
}
.cesium-container {
  width: 100%;
  height: 100%;
}
.map-info-card {
  position: absolute;
  z-index: 6;
  pointer-events: auto;
  padding: 10px 12px 8px;
  border-radius: 10px;
  background: rgba(11, 16, 32, 0.86);
  border: 1px solid var(--bx-border);
  backdrop-filter: blur(8px);
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
  font-size: 12px;
  color: var(--bx-text);
}
.map-info-card::before {
  content: '';
  position: absolute;
  left: -6px;
  top: 66px;
  width: 10px;
  height: 10px;
  transform: rotate(45deg);
  background: rgba(11, 16, 32, 0.86);
  border-left: 1px solid var(--bx-border);
  border-bottom: 1px solid var(--bx-border);
}
.map-info-card.flip::before {
  left: auto;
  right: -6px;
  border-left: none;
  border-bottom: none;
  border-right: 1px solid var(--bx-border);
  border-top: 1px solid var(--bx-border);
}
.mi-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-bottom: 6px;
  margin-bottom: 6px;
  border-bottom: 1px solid var(--bx-border);
}
.mi-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex: none;
}
.mi-name {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mi-close {
  flex: none;
  background: transparent;
  border: none;
  color: var(--bx-sub);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  padding: 0 2px;
}
.mi-close:hover {
  color: var(--bx-accent);
}
.mi-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  line-height: 1.9;
}
.mi-row .k {
  color: var(--bx-sub);
  flex: none;
}
.mi-row .v {
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.mi-bar {
  height: 3px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
  margin: 2px 0 4px;
}
.mi-bar i {
  display: block;
  height: 100%;
  transition: width 0.25s;
}
.mi-tip {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--bx-border);
  font-size: 11px;
  color: var(--bx-accent);
  display: flex;
  align-items: center;
  gap: 8px;
}
.mi-tip span {
  flex: 1;
}
.mi-relocate {
  flex: none;
  padding: 2px 8px;
  border-radius: 10px;
  border: 1px solid var(--bx-accent);
  background: rgba(34, 211, 238, 0.12);
  color: var(--bx-accent);
  font-size: 11px;
  cursor: pointer;
}
.mi-relocate:hover {
  background: rgba(34, 211, 238, 0.24);
}
</style>
