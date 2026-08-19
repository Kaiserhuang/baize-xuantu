<template>
  <div class="situation">
    <div class="map-wrap">
      <CesiumViewer ref="viewerRef" />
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
        <div class="entity-list">
          <div
            v-for="e in store.entities"
            :key="e.id"
            class="entity-item"
            :class="{ active: e.id === store.selectedId }"
            @click="onSelect(e.id)"
          >
            <span class="dot" :style="{ background: ENTITY_META[e.type].color }"></span>
            <span class="e-name">{{ e.name }}</span>
            <span class="e-conf">置信 {{ Math.round(e.confidence * 100) }}%</span>
          </div>
        </div>
      </el-card>
    </aside>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import CesiumViewer from '../components/CesiumViewer.vue'
import { useIntelStore, ENTITY_META } from '../store/intel'

const store = useIntelStore()
const viewerRef = ref(null)

function onSelect(id) {
  store.select(id)
  viewerRef.value?.flyToEntity(id)
}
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
.entity-item.active {
  background: rgba(34, 211, 238, 0.16);
}
.e-name {
  flex: 1;
}
.e-conf {
  font-size: 11px;
  color: var(--bx-sub);
}
</style>
