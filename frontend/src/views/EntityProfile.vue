<template>
  <div class="page">
    <header class="page-head">
      <h2>实体档案 · 目标档案（Target Dossier）</h2>
      <p>融合多源情报生成唯一实体视图：基础属性、双时态、关联实体、时间线片段与 PROV-O 证据链。与态势图 / 时序轴联动。</p>
    </header>

    <el-row :gutter="16">
      <!-- 实体清单 -->
      <el-col :span="9">
        <el-card class="bx-card" shadow="never">
          <template #header>实体清单（点击查看档案）</template>
          <div class="e-list">
            <div
              v-for="e in store.entities"
              :key="e.id"
              class="e-item"
              :class="{ active: e.id === store.selectedId }"
              @click="store.select(e.id)"
            >
              <span class="dot" :style="{ background: ENTITY_META[e.type].color }"></span>
              <span class="e-name">{{ e.name }}</span>
              <span class="e-type">{{ ENTITY_META[e.type].label }}</span>
            </div>
          </div>
        </el-card>
      </el-col>

      <!-- 档案详情 -->
      <el-col :span="15">
        <el-card v-if="selected" class="bx-card dossier" shadow="never">
          <!-- 头部 -->
          <div class="d-head">
            <div class="badge" :style="{ background: ENTITY_META[selected.type].color }">
              {{ glyph(selected.type) }}
            </div>
            <div class="d-title">
              <div class="d-name">{{ selected.name }}</div>
              <div class="d-id">{{ selected.id }}</div>
            </div>
            <div class="d-tags">
              <el-tag size="small" effect="dark" :style="typeTagStyle(selected.type)">
                {{ ENTITY_META[selected.type].label }}
              </el-tag>
              <el-tag size="small" effect="dark" :style="srcTagStyle(selected.src)">
                {{ selected.src }}
              </el-tag>
            </div>
            <el-button size="small" :icon="Clock" class="d-tl-btn" @click="goTimeline">
              在时间轴查看
            </el-button>
          </div>

          <!-- 基础属性 -->
          <div class="card-sub">基础属性</div>
          <div class="prop-grid">
            <div class="prop">
              <div class="p-lab">经度</div>
              <div class="p-val">{{ selected.lng.toFixed(3) }}</div>
            </div>
            <div class="prop">
              <div class="p-lab">纬度</div>
              <div class="p-val">{{ selected.lat.toFixed(3) }}</div>
            </div>
            <div class="prop conf">
              <div class="p-lab">置信度</div>
              <el-progress
                :percentage="Math.round(selected.confidence * 100)"
                :color="confColor(selected.confidence)"
                :stroke-width="10"
              />
            </div>
          </div>

          <!-- 双时态 -->
          <div class="card-sub">双时态（BiTemporal）</div>
          <div class="prop-grid">
            <div class="prop">
              <div class="p-lab">有效开始</div>
              <div class="p-val">{{ fmtDate(selected.validFrom) }}</div>
            </div>
            <div class="prop">
              <div class="p-lab">有效结束</div>
              <div class="p-val">{{ selected.validTo ? fmtDate(selected.validTo) : '至今（持续有效）' }}</div>
            </div>
            <div class="prop">
              <div class="p-lab">入库时间（事务时间）</div>
              <div class="p-val">{{ fmtDate(selected.txnAt) }}</div>
            </div>
          </div>
          <el-alert
            v-if="blindDays(selected) > 0"
            class="bt-alert"
            type="warning"
            :closable="false"
            :title="`双时态盲区：${blindDays(selected)} 天（真实存在但 ${fmtDate(selected.txnAt)} 才被记录）`"
          />

          <!-- 关联实体 -->
          <div class="card-sub">
            关联实体（{{ related.length }}）
            <span class="sub-hint">点击跳转</span>
          </div>
          <div v-if="related.length" class="rel-list">
            <div
              v-for="r in related"
              :key="r.id"
              class="rel-item"
              @click="store.select(r.id)"
            >
              <span class="dot" :style="{ background: ENTITY_META[r.type].color }"></span>
              <span class="r-dir">{{ r.direction === 'out' ? '→' : '←' }}</span>
              <span class="r-rel">{{ r.relation }}</span>
              <span class="r-name">{{ r.name }}</span>
              <span class="r-type">{{ ENTITY_META[r.type].label }}</span>
            </div>
          </div>
          <el-empty v-else description="无关联实体" :image-size="50" />

          <!-- 时间线片段 -->
          <div class="card-sub">时间线片段</div>
          <div class="tl-frag">
            <div class="frag-item">
              <span class="frag-dot v"></span>
              <span class="frag-t">出现</span>
              <span class="frag-d">{{ fmtDate(selected.validFrom) }}</span>
            </div>
            <div class="frag-item">
              <span class="frag-dot t"></span>
              <span class="frag-t">入库</span>
              <span class="frag-d">{{ fmtDate(selected.txnAt) }}</span>
            </div>
            <div v-if="selected.validTo" class="frag-item">
              <span class="frag-dot e"></span>
              <span class="frag-t">结束</span>
              <span class="frag-d">{{ fmtDate(selected.validTo) }}</span>
            </div>
          </div>

          <!-- PROV-O 证据链 -->
          <div class="card-sub">证据链（PROV-O）</div>
          <div class="prov">
            <div class="prov-item">
              <span class="prov-node src">源</span>
              <span class="prov-text">原始情报源 <b>{{ selected.src }}</b> 于 {{ fmtDate(selected.txnAt) }} 被采集</span>
            </div>
            <div class="prov-arrow">↓</div>
            <div class="prov-item">
              <span class="prov-node ent">实体</span>
              <span class="prov-text">融合生成实体属性（置信度 <b>{{ Math.round(selected.confidence * 100) }}%</b>）</span>
            </div>
            <div class="prov-arrow">↓</div>
            <div class="prov-item">
              <span class="prov-node dossier">档</span>
              <span class="prov-text">归入目标档案 <b>{{ selected.id }}</b>，可供研判与回溯</span>
            </div>
          </div>
        </el-card>

        <el-card v-else class="bx-card" shadow="never">
          <el-empty description="请从左侧清单或态势图选择一个实体" />
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Clock } from '@element-plus/icons-vue'
import { useIntelStore, ENTITY_META } from '../store/intel'

const store = useIntelStore()
const route = useRoute()
const router = useRouter()
const DAY = 86400000

const GLYPH = { person: '人', org: '组', facility: '设', platform: '台', event: '事' }
const SRC_COLOR = {
  OSINT: '#409eff',
  HUMINT: '#ff4d4f',
  GEOINT: '#67c23a',
  SIGINT: '#e6a23c',
  LIVE: '#b37feb',
  Semantica: '#8aa0c0',
}

const selected = computed(() => store.selectedEntity)
const related = computed(() =>
  selected.value ? store.relatedOf(selected.value.id) : []
)

function glyph(type) {
  return GLYPH[type] || '?'
}
function confColor(v) {
  if (v >= 0.8) return '#22d3ee'
  if (v >= 0.6) return '#f5a623'
  return '#ff4d4f'
}
function typeTagStyle(type) {
  return { background: ENTITY_META[type].color, borderColor: ENTITY_META[type].color, color: '#0b1020' }
}
function srcTagStyle(src) {
  const c = SRC_COLOR[src] || '#8aa0c0'
  return { background: c, borderColor: c, color: '#0b1020' }
}
function blindDays(e) {
  return Math.max(0, Math.round((new Date(e.txnAt) - new Date(e.validFrom)) / DAY))
}
function fmtDate(t) {
  const d = new Date(t)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
function goTimeline() {
  router.push('/timeline')
}

onMounted(() => {
  if (route.query.id) store.select(String(route.query.id))
})
watch(
  () => route.query.id,
  (id) => {
    if (id) store.select(String(id))
  }
)
</script>

<style scoped>
@import './page-common.css';
.e-list {
  max-height: 560px;
  overflow-y: auto;
}
.e-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
  font-size: 13px;
}
.e-item:hover {
  background: rgba(34, 211, 238, 0.08);
}
.e-item.active {
  background: rgba(34, 211, 238, 0.16);
}
.e-name {
  flex: 1;
}
.e-type {
  font-size: 11px;
  color: var(--bx-sub);
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex: none;
}
.dossier {
  min-height: 560px;
}
.d-head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--bx-border);
  margin-bottom: 14px;
}
.badge {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #0b1020;
  font-size: 22px;
  font-weight: 700;
  flex: none;
  box-shadow: 0 0 14px rgba(34, 211, 238, 0.4);
}
.d-title {
  flex: 1;
}
.d-name {
  font-size: 18px;
  font-weight: 700;
}
.d-id {
  font-size: 12px;
  color: var(--bx-sub);
  font-family: monospace;
}
.d-tags {
  display: flex;
  gap: 6px;
}
.d-tl-btn {
  flex: none;
}
.card-sub {
  font-size: 13px;
  font-weight: 600;
  color: var(--bx-accent);
  letter-spacing: 1px;
  margin: 16px 0 10px;
}
.sub-hint {
  font-size: 11px;
  color: var(--bx-sub);
  font-weight: 400;
  margin-left: 6px;
}
.prop-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.prop {
  background: var(--bx-panel-2);
  border: 1px solid var(--bx-border);
  border-radius: 8px;
  padding: 10px 12px;
}
.prop.conf {
  grid-column: span 3;
}
.p-lab {
  font-size: 11px;
  color: var(--bx-sub);
  margin-bottom: 4px;
}
.p-val {
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.bt-alert {
  margin-top: 10px;
}
.rel-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rel-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--bx-panel-2);
  border: 1px solid var(--bx-border);
  cursor: pointer;
  transition: background 0.15s;
}
.rel-item:hover {
  background: rgba(34, 211, 238, 0.1);
}
.r-dir {
  color: var(--bx-accent);
  font-weight: 700;
}
.r-rel {
  color: var(--bx-accent-2);
}
.r-name {
  flex: 1;
}
.r-type {
  font-size: 11px;
  color: var(--bx-sub);
}
.tl-frag {
  display: flex;
  gap: 18px;
  flex-wrap: wrap;
}
.frag-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
}
.frag-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.frag-dot.v {
  background: var(--bx-accent);
}
.frag-dot.t {
  background: var(--bx-accent-2);
}
.frag-dot.e {
  background: #ff4d4f;
}
.frag-t {
  color: var(--bx-sub);
}
.frag-d {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.prov {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.prov-item {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}
.prov-node {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #0b1020;
  flex: none;
}
.prov-node.src {
  background: #409eff;
}
.prov-node.ent {
  background: #22d3ee;
}
.prov-node.dossier {
  background: #f5a623;
}
.prov-text b {
  color: var(--bx-text);
}
.prov-arrow {
  color: var(--bx-sub);
  padding-left: 10px;
  font-size: 12px;
}
</style>
