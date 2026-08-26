<template>
  <div ref="container" class="g6-canvas"></div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import G6 from '@antv/g6'

const props = defineProps({
  entities: { type: Array, default: () => [] },
  links: { type: Array, default: () => [] },
  meta: { type: Object, default: () => ({}) },
  // 外部选中态（来自 store.selectedId）：变化时高亮该节点及其邻居、淡化其余
  selectedId: { type: String, default: null },
})
const emit = defineEmits(['select'])

const container = ref(null)
let graph = null
let ro = null

// 实体 -> G6 节点：按类型着色，按置信度控制尺寸
function buildNodes() {
  return props.entities.map((e) => {
    const m = props.meta[e.type] || {}
    const color = m.color || '#b37feb'
    const size = 24 + (Number(e.confidence) || 0.5) * 28
    return {
      id: e.id,
      label: e.name,
      dataType: e.type,
      size,
      style: { fill: color, stroke: '#ffffff', lineWidth: 2 },
      labelCfg: { style: { fill: '#e5eaf3', fontSize: 11 } },
    }
  })
}

// 关系 -> G6 边：仅保留两端实体都在当前集合内的边
function buildEdges() {
  const ids = new Set(props.entities.map((e) => e.id))
  return props.links
    .filter((l) => ids.has(l.source) && ids.has(l.target))
    .map((l, i) => ({
      id: `e-${i}`,
      source: l.source,
      target: l.target,
      label: l.relation,
      style: { stroke: '#5a6b8c', lineWidth: 1.5, endArrow: true, opacity: 0.85 },
      labelCfg: {
        autoRotate: true,
        style: {
          fill: '#8a9bbd',
          fontSize: 10,
          background: { fill: '#1a2030', padding: [2, 4, 2, 4], radius: 2 },
        },
      },
    }))
}

function refresh() {
  if (!graph) return
  graph.changeData({ nodes: buildNodes(), edges: buildEdges() })
  // changeData 会重置状态，重放当前选中高亮
  if (props.selectedId) applyHighlight(props.selectedId)
}

// 外部选中态高亮：点亮选中节点 + 其邻居，淡化其余节点/边
function applyHighlight(id) {
  if (!graph) return
  const nb = new Set()
  graph.getEdges().forEach((e) => {
    const m = e.getModel()
    if (m.source === id) nb.add(m.target)
    if (m.target === id) nb.add(m.source)
  })
  graph.getNodes().forEach((n) => {
    const m = n.getModel()
    graph.setItemState(n, 'active', m.id === id)
    graph.setItemState(n, 'inactive', !(m.id === id || nb.has(m.id)))
  })
  graph.getEdges().forEach((e) => {
    const m = e.getModel()
    const on = m.source === id || m.target === id
    graph.setItemState(e, 'active', on)
    graph.setItemState(e, 'inactive', !on)
  })
}

function clearHighlight() {
  if (!graph) return
  graph.getNodes().forEach((n) => {
    graph.setItemState(n, 'active', false)
    graph.setItemState(n, 'inactive', false)
  })
  graph.getEdges().forEach((e) => {
    graph.setItemState(e, 'active', false)
    graph.setItemState(e, 'inactive', false)
  })
}

function init() {
  if (!container.value) return
  const width = container.value.clientWidth || 800
  const height = container.value.clientHeight || 520
  graph = new G6.Graph({
    container: container.value,
    width,
    height,
    fitView: true,
    fitViewPadding: 24,
    layout: {
      type: 'force',
      preventOverlap: true,
      linkDistance: 130,
      nodeStrength: -80,
      edgeStrength: 0.6,
      collideStrength: 0.85,
    },
    defaultNode: {
      type: 'circle',
      labelCfg: { style: { fill: '#e5eaf3', fontSize: 11 } },
    },
    defaultEdge: {
      type: 'line',
      labelCfg: { autoRotate: true, style: { fill: '#8a9bbd', fontSize: 10 } },
    },
    modes: {
      default: [
        'drag-node',
        'drag-canvas',
        'zoom-canvas',
        { type: 'activate-relations', trigger: 'click' },
      ],
    },
    nodeStateStyles: {
      active: { lineWidth: 3, shadowColor: '#22d3ee', shadowBlur: 14 },
      inactive: { opacity: 0.15 },
    },
    edgeStateStyles: {
      active: { stroke: '#22d3ee', lineWidth: 2.5, opacity: 1 },
      inactive: { opacity: 0.08 },
    },
  })
  // 点击节点 -> 高亮邻居（activate-relations 行为处理）+ 通知父组件
  graph.on('node:click', (evt) => {
    emit('select', evt.item.getModel().id)
  })
  refresh()
}

onMounted(() => {
  nextTick(init)
  ro = new ResizeObserver(() => {
    if (graph && container.value) {
      graph.changeSize(container.value.clientWidth, container.value.clientHeight)
    }
  })
  ro.observe(container.value)
})

watch(
  () => [props.entities, props.links],
  () => refresh(),
  { deep: true }
)

// 外部选中态 -> 高亮联动
watch(
  () => props.selectedId,
  (id) => (id ? applyHighlight(id) : clearHighlight())
)

onBeforeUnmount(() => {
  if (ro) ro.disconnect()
  if (graph) {
    graph.destroy()
    graph = null
  }
})
</script>

<style scoped>
.g6-canvas {
  width: 100%;
  height: 100%;
  background: #0d1117;
  border-radius: 8px;
}
</style>
