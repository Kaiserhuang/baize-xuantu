<template>
  <div class="situation">
    <div class="map-wrap">
      <CesiumViewer ref="viewerRef" />
      <div class="live-bar">
        <span class="live-dot" :class="{ on: store.live }"></span>
        <span class="live-text">
          {{ store.live ? '实时同步中' : '已暂停' }}
          <template v-if="store.lastSyncAt">
            · 最后更新 {{ syncText }}
          </template>
        </span>
        <span class="live-src" :class="store.dataSource">
          {{ store.dataSource === 'api' ? '数据源：后端 /api' : '数据源：模拟实时' }}
        </span>
      </div>
    </div>

    <aside class="side">
      <el-card class="side-card" shadow="never">
        <template #header>
          <span class="card-title">态势概览</span>
        </template>
        <div class="stat-row">
          <div class="stat">
            <div class="stat-num">{{ store.total }}</div>
            <div class="stat-label">实体总数</div>
          </div>
          <div class="stat">
            <div class="stat-num">{{ store.links.length }}</div>
            <div class="stat-label">关系边数</div>
          </div>
        </div>
      </el-card>

      <el-card class="side-card" shadow="never">
        <template #header><span class="card-title">实体类型</span></template>
        <div
          v-for="(meta, type) in ENTITY_META"
          :key="type"
          class="legend-item"
        >
          <span class="dot" :style="{ background: meta.color }"></span>
          <span class="legend-label">{{ meta.label }}</span>
          <span class="legend-count">{{ store.countsByType[type] || 0 }}</span>
        </div>
      </el-card>

      <el-card class="side-card entity-card" shadow="never">
        <template #header><span class="card-title">实体清单</span></template>
        <div class="entity-list" ref="listRef">
          <div
            v-for="e in store.entities"
            :key="e.id"
            class="entity-item"
            :class="{ active: e.id === store.selectedId, hovered: e.id === store.hoveredId }"
            @click="onSelect(e.id)"
            @mouseenter="store.setHover(e.id)"
            @mouseleave="store.setHover(null)"
          >
            <span class="dot" :style="{ background: ENTITY_META[e.type].color }"></span>
            <span class="e-name">{{ e.name }}</span>
            <span class="e-conf">置信 {{ Math.round(e.confidence * 100) }}%</span>
            <button class="e-go" title="查看档案" @click.stop="goProfile(e.id)">
              <el-icon><Postcard /></el-icon>
            </button>
          </div>
        </div>
      </el-card>
    </aside>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { Postcard } from '@element-plus/icons-vue'
import CesiumViewer from '../components/CesiumViewer.vue'
import { useIntelStore, ENTITY_META } from '../store/intel'

const store = useIntelStore()
const router = useRouter()
const viewerRef = ref(null)
const listRef = ref(null)

const syncText = computed(() =>
  store.lastSyncAt
    ? store.lastSyncAt.toLocaleTimeString('zh-CN', { hour12: false })
    : '—'
)

function onSelect(id) {
  store.select(id)
  viewerRef.value?.flyToEntity(id)
}
function goProfile(id) {
  store.select(id)
  router.push('/entities?id=' + id)
}

// 选中态变化（无论来自清单还是地图点击）-> 清单自动滚动到该项，保持两侧可见一致
watch(
  () => store.selectedId,
  (id) => {
    if (!id) return
    nextTick(() => {
      const el = listRef.value && listRef.value.querySelector('.entity-item.active')
      if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }
)

onMounted(() => store.startLiveSync())
onBeforeUnmount(() => {
  store.setHover(null)
  store.stopLiveSync()
})
</script>

<style scoped>
.situation {
  display: flex;
  height: 100%;
  width: 100%;
}
.map-wrap {
  flex: 1;
  min-width: 0;
  position: relative;
}
.live-bar {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 12px;
  background: rgba(11, 16, 32, 0.72);
  border: 1px solid var(--bx-border);
  border-radius: 20px;
  backdrop-filter: blur(6px);
  font-size: 12px;
  color: var(--bx-sub);
}
.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #64748b;
  flex: none;
}
.live-dot.on {
  background: #22d3ee;
  box-shadow: 0 0 8px #22d3ee;
  animation: livePulse 1.4s ease-in-out infinite;
}
@keyframes livePulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
.live-text {
  color: var(--bx-text);
  white-space: nowrap;
}
.live-src {
  padding: 2px 8px;
  border-radius: 10px;
  white-space: nowrap;
}
.live-src.api {
  background: rgba(34, 211, 238, 0.16);
  color: #22d3ee;
}
.live-src.sample {
  background: rgba(251, 191, 36, 0.16);
  color: #fbbf24;
}
.side {
  width: 300px;
  padding: 12px;
  overflow-y: auto;
  background: var(--bx-panel);
  border-left: 1px solid var(--bx-border);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.side-card {
  background: var(--bx-panel-2);
  border: 1px solid var(--bx-border);
  border-radius: 8px;
}
.side-card :deep(.el-card__header) {
  padding: 10px 14px;
  border-bottom: 1px solid var(--bx-border);
}
.side-card :deep(.el-card__body) {
  padding: 12px 14px;
}
.card-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--bx-text);
  letter-spacing: 1px;
}
.stat-row {
  display: flex;
  gap: 12px;
}
.stat {
  flex: 1;
  text-align: center;
}
.stat-num {
  font-size: 26px;
  font-weight: 700;
  color: var(--bx-accent);
}
.stat-label {
  font-size: 12px;
  color: var(--bx-sub);
  margin-top: 2px;
}
.legend-item,
.entity-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  padding: 4px 0;
}
.legend-label {
  flex: 1;
}
.legend-count {
  color: var(--bx-sub);
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
  flex: none;
}
.entity-card {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.entity-card :deep(.el-card__body) {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
}
.entity-list {
  flex: 1;
  overflow-y: auto;
  width: 100%;
}
.entity-item {
  cursor: pointer;
  border-radius: 6px;
  padding: 7px 8px;
  transition: background 0.15s;
}
.entity-item:hover {
  background: rgba(34, 211, 238, 0.08);
}
.entity-item.hovered {
  background: rgba(34, 211, 238, 0.1);
}
.entity-item.active {
  background: rgba(34, 211, 238, 0.16);
  box-shadow: inset 2px 0 0 var(--bx-accent);
}
.e-name {
  flex: 1;
}
.e-conf {
  font-size: 11px;
  color: var(--bx-sub);
}
.e-go {
  flex: none;
  background: transparent;
  border: none;
  color: var(--bx-sub);
  cursor: pointer;
  display: flex;
  align-items: center;
  padding: 2px;
  border-radius: 4px;
  transition: color 0.15s, background 0.15s;
}
.e-go:hover {
  color: var(--bx-accent);
  background: rgba(34, 211, 238, 0.12);
}
</style>
