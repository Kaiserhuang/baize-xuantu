<template>
  <div ref="container" class="cesium-container"></div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import * as Cesium from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'
import { useIntelStore, ENTITY_META } from '../store/intel'

const store = useIntelStore()
const container = ref(null)
let viewer = null

function colorFor(type) {
  const hex = (ENTITY_META[type] && ENTITY_META[type].color) || '#ffffff'
  return Cesium.Color.fromCssColorString(hex)
}

function buildEntities() {
  store.entities.forEach((e) => {
    viewer.entities.add({
      id: e.id,
      name: e.name,
      position: Cesium.Cartesian3.fromDegrees(e.lng, e.lat, e.height || 0),
      point: {
        pixelSize: 13,
        color: colorFor(e.type),
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      },
      label: {
        text: e.name,
        font: '13px "PingFang SC", sans-serif',
        pixelOffset: new Cesium.Cartesian2(0, -24),
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 3,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        scaleByDistance: new Cesium.NearFarScalar(1.5e6, 1.1, 1.2e7, 0.35),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
      properties: { ...e },
    })
  })
}

function buildLinks() {
  store.links.forEach((l) => {
    const a = viewer.entities.getById(l.source)
    const b = viewer.entities.getById(l.target)
    if (!a || !b) return
    viewer.entities.add({
      id: `link-${l.source}-${l.target}`,
      polyline: {
        positions: new Cesium.CallbackProperty(() => {
          const t = Cesium.JulianDate.now()
          return [a.position.getValue(t), b.position.getValue(t)]
        }, false),
        width: 2,
        material: new Cesium.PolylineDashMaterialProperty({
          color: Cesium.Color.fromCssColorString('#5b7bb0').withAlpha(0.7),
          dashLength: 12,
        }),
        arcType: Cesium.ArcType.GEODESIC,
      },
    })
  })
}

function flyToEntity(id) {
  if (!viewer) return
  const e = viewer.entities.getById(id)
  if (e) viewer.flyTo(e, { duration: 1.2 })
}

function useDarkBasemap() {
  // 无 Token 的暗色底图（CARTO Dark Matter），贴合情报态势风格
  viewer.imageryLayers.addImageryProvider(
    new Cesium.UrlTemplateImageryProvider({
      url: 'https://basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png',
      credit: '© OpenStreetMap contributors © CARTO',
      maximumLevel: 18,
    })
  )
}

onMounted(() => {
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
  viewer.scene.globe.enableLighting = false
  viewer.scene.skyAtmosphere.show = true
  viewer.scene.globe.baseColor = Cesium.Color.fromCssColorString('#0b1020')
  viewer.cesiumWidget.creditContainer.style.display = 'none'

  buildEntities()
  buildLinks()
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(110, 32, 1.2e7),
    duration: 0,
  })
})

onBeforeUnmount(() => {
  if (viewer && !viewer.isDestroyed()) {
    viewer.destroy()
  }
  viewer = null
})

defineExpose({ flyToEntity })
</script>

<style scoped>
.cesium-container {
  width: 100%;
  height: 100%;
}
</style>
