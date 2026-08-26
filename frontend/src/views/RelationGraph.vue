<template>
  <div class="page rel-page">
    <header class="page-head">
      <h2>关系网络</h2>
      <p>
        实体关系图谱：指控链、最短路径、社区发现（组织 / 派系识别）。
        点击节点可高亮其关联实体与关系，左侧按类型筛选与查看选中实体详情。
      </p>
    </header>

    <el-row :gutter="16" class="rel-row">
      <!-- 左：筛选 + 图例 + 统计 + 详情 -->
      <el-col :span="7" class="rel-side">
        <el-card class="bx-card" shadow="never">
          <template #header>实体类型筛选</template>
          <el-checkbox-group v-model="activeTypes">
            <el-checkbox
              v-for="(m, key) in meta"
              :key="key"
              :label="key"
              class="rel-check"
            >
              <span class="dot" :style="{ background: m.color }"></span>
              <span class="lbl">{{ m.label }}</span>
              <span class="cnt">{{ store.countsByType[key] || 0 }}</span>
            </el-checkbox>
          </el-checkbox-group>
        </el-card>

        <el-card class="bx-card" shadow="never">
          <template #header>统计</template>
          <div class="stat-grid">
            <div><b>{{ filteredEntities.length }}</b><span>实体</span></div>
            <div><b>{{ visibleLinks }}</b><span>关系</span></div>
          </div>
        </el-card>

        <el-card class="bx-card" shadow="never" v-if="selected">
          <template #header>选中实体</template>
          <div class="ent-detail">
            <div class="ent-title" :style="{ color: meta[selected.type]?.color }">
              {{ selected.name }}
            </div>
            <el-descriptions :column="1" size="small" border>
              <el-descriptions-item label="类型">
                {{ meta[selected.type]?.label || selected.type }}
              </el-descriptions-item>
              <el-descriptions-item label="置信度">
                {{ (selected.confidence * 100).toFixed(0) }}%
              </el-descriptions-item>
              <el-descriptions-item label="来源">{{ selected.src }}</el-descriptions-item>
              <el-descriptions-item label="坐标">
                {{ Number(selected.lng).toFixed(2) }}, {{ Number(selected.lat).toFixed(2) }}
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </el-card>
      </el-col>

      <!-- 右：G6 画布 -->
      <el-col :span="17">
        <el-card class="bx-card rel-canvas-card" shadow="never">
          <template #header>
            关系图 · 力导向布局 · 点击节点高亮邻居
          </template>
          <div class="rel-canvas-wrap">
            <RelationGraphCanvas
              v-if="mounted"
              :entities="filteredEntities"
              :links="store.links"
              :meta="meta"
              @select="onSelect"
            />
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useIntelStore } from '../store/intel'
import { ENTITY_META } from '../constants/entityMeta'
import RelationGraphCanvas from '../components/RelationGraphCanvas.vue'

const store = useIntelStore()
const meta = ENTITY_META
const mounted = ref(false)

const activeTypes = ref(Object.keys(meta))
const countByType = computed(() => store.countsByType)
const filteredEntities = computed(() =>
  store.entities.filter((e) => activeTypes.value.includes(e.type))
)
const visibleLinks = computed(() => {
  const ids = new Set(filteredEntities.value.map((e) => e.id))
  return store.links.filter((l) => ids.has(l.source) && ids.has(l.target)).length
})
const selected = computed(() => store.selectedEntity)

function onSelect(id) {
  store.select(id)
}

onMounted(() => {
  mounted.value = true
})
</script>

<style scoped>
@import './page-common.css';
.rel-row {
  height: calc(100vh - 190px);
}
.rel-side {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  overflow: auto;
}
.rel-check {
  display: flex !important;
  align-items: center;
  width: 100%;
  height: 30px;
  margin-right: 0 !important;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 8px;
}
.lbl {
  flex: 1;
}
.cnt {
  color: var(--bx-sub);
  font-size: 12px;
}
.stat-grid {
  display: flex;
  gap: 16px;
}
.stat-grid div {
  flex: 1;
  text-align: center;
  background: var(--bx-panel-2);
  border-radius: 8px;
  padding: 12px;
}
.stat-grid b {
  font-size: 24px;
  color: var(--bx-accent);
}
.stat-grid span {
  display: block;
  color: var(--bx-sub);
  font-size: 12px;
  margin-top: 4px;
}
.rel-canvas-card {
  height: 100%;
}
.rel-canvas-wrap {
  height: calc(100vh - 300px);
  min-height: 440px;
}
.ent-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 10px;
}
</style>
