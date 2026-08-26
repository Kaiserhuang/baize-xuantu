<template>
  <div class="workbench">
    <!-- 顶栏：双时态回放控制 + 紧凑时间轴 -->
    <section class="wb-top panel">
      <div class="wb-head">
        <div class="wb-title">
          <h3>研判工作台</h3>
          <span class="wb-sub">态势地图 × 关系网络 × 时序回放 × 目标档案 · 全局联动</span>
        </div>
        <div class="wb-ctrl">
          <el-button
            size="small"
            type="primary"
            :icon="playing ? VideoPause : VideoPlay"
            @click="togglePlay"
          >{{ playing ? '暂停' : '回放' }}</el-button>
          <el-select v-model="speedKey" size="small" style="width: 96px">
            <el-option label="慢速" value="slow" />
            <el-option label="中速" value="mid" />
            <el-option label="快速" value="fast" />
          </el-select>
          <el-button size="small" :icon="RefreshRight" @click="resetNow">最新</el-button>
          <div class="wb-asof">
            <span class="lbl">回放时刻</span>
            <span class="val" :class="{ live: isRealtime }">{{ isRealtime ? '实时 / 最新' : asOfLabel }}</span>
          </div>
          <span class="wb-counts">
            <i class="c-valid">有效 {{ counts.valid }}</i>
            <i class="c-txn">入库 {{ counts.txn }}</i>
            <i class="c-gap" v-if="counts.gap > 0">盲区 {{ counts.gap }}</i>
          </span>
        </div>
      </div>

      <!-- 紧凑时间轴：实体有效区间 + 入库标记 + as-of 游标 -->
      <svg class="wb-strip" viewBox="0 0 1000 64" preserveAspectRatio="none">
        <defs>
          <pattern id="wbGrid" width="200" height="64" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="64" stroke="#1f2a44" stroke-width="1" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="1000" height="64" fill="url(#wbGrid)" />
        <g v-for="it in stripItems" :key="it.id">
          <line
            :x1="xOf(it.validFrom)" :x2="xOf(it.validTo || range.end)"
            :y1="it.y" :y2="it.y"
            :stroke="it.color" stroke-opacity="0.5" stroke-width="4" stroke-linecap="round"
          />
          <circle :cx="xOf(it.validFrom)" :cy="it.y" r="3.5" :fill="it.color">
            <title>{{ it.name }} · 有效 {{ fmtDate(it.validFrom) }}</title>
          </circle>
          <rect
            v-if="txnAfterValid(it)"
            :x="xOf(it.txnAt) - 3" :y="it.y - 3" width="6" height="6"
            fill="none" stroke="#f5a623" stroke-width="1.5"
          >
            <title>{{ it.name }} · 入库 {{ fmtDate(it.txnAt) }}</title>
          </rect>
        </g>
        <line :x1="asOfX" :x2="asOfX" :y1="0" :y2="64" stroke="#22d3ee" stroke-width="2" />
        <text :x="Math.min(Math.max(asOfX, 40), 960)" y="12" fill="#22d3ee" font-size="10" text-anchor="middle">
          {{ isRealtime ? 'NOW' : asOfLabel }}
        </text>
      </svg>

      <input
        class="wb-scrub"
        type="range"
        :min="range.start"
        :max="range.end"
        :step="DAY"
        :value="asOfTime"
        @input="onScrub"
      />
    </section>

    <!-- 左列：态势地图 + 关系网络 -->
    <section class="wb-left">
      <div class="wb-map panel">
        <CesiumViewer ref="mapRef" />
        <div class="wb-map-tip">点击地图/关系图实体 → 全局联动 · 地图随回放时刻过滤（时间旅行）</div>
      </div>
      <div class="wb-graph panel">
        <div class="panel-head">
          关系网络 · 力导向
          <span class="head-sub">点击节点高亮邻居</span>
        </div>
        <div class="wb-graph-body">
          <RelationGraphCanvas
            v-if="graphMounted"
            :entities="store.entities"
            :links="store.links"
            :meta="ENTITY_META"
            :selected-id="store.selectedId"
            @select="onGraphSelect"
          />
        </div>
      </div>
    </section>

    <!-- 右列：实体清单 + 目标档案 -->
    <section class="wb-right panel">
      <div class="wb-right-head">实体清单</div>
      <div class="wb-list">
        <div
          v-for="e in store.entities"
          :key="e.id"
          class="wb-li"
          :class="{ active: e.id === store.selectedId }"
          @click="store.select(e.id)"
        >
          <span class="dot" :style="{ background: ENTITY_META[e.type].color }"></span>
          <span class="li-name">{{ e.name }}</span>
          <span class="li-type">{{ ENTITY_META[e.type].label }}</span>
        </div>
      </div>

      <div class="panel-head wb-dossier-head">
        目标档案
        <span class="head-sub">{{ selected ? selected.name : '未选择' }}</span>
      </div>
      <div class="wb-dossier">
        <div v-if="selected" class="dossier">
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
            <el-button size="small" :icon="LocationFilled" class="d-loc-btn" @click="locate(selected.id)">
              定位
            </el-button>
          </div>

          <div class="card-sub">基础属性</div>
          <div class="prop-grid">
            <div class="prop"><div class="p-lab">经度</div><div class="p-val">{{ selected.lng.toFixed(3) }}</div></div>
            <div class="prop"><div class="p-lab">纬度</div><div class="p-val">{{ selected.lat.toFixed(3) }}</div></div>
            <div class="prop conf">
              <div class="p-lab">置信度</div>
              <el-progress
                :percentage="Math.round(selected.confidence * 100)"
                :color="confColor(selected.confidence)"
                :stroke-width="10"
              />
            </div>
          </div>

          <div class="card-sub">双时态（BiTemporal）</div>
          <div class="prop-grid">
            <div class="prop"><div class="p-lab">有效开始</div><div class="p-val">{{ fmtDate(selected.validFrom) }}</div></div>
            <div class="prop"><div class="p-lab">有效结束</div><div class="p-val">{{ selected.validTo ? fmtDate(selected.validTo) : '至今' }}</div></div>
            <div class="prop"><div class="p-lab">入库时间</div><div class="p-val">{{ fmtDate(selected.txnAt) }}</div></div>
          </div>
          <el-alert
            v-if="blindDays(selected) > 0"
            class="bt-alert"
            type="warning"
            :closable="false"
            :title="`双时态盲区：${blindDays(selected)} 天（真实存在但 ${fmtDate(selected.txnAt)} 才被记录）`"
          />

          <div class="card-sub">关联实体（{{ related.length }}<span class="sub-hint">点击跳转</span>）</div>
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
          <el-empty v-else description="无关联实体" :image-size="48" />

          <div class="card-sub">时间线片段</div>
          <div class="tl-frag">
            <div class="frag-item"><span class="frag-dot v"></span><span class="frag-t">出现</span><span class="frag-d">{{ fmtDate(selected.validFrom) }}</span></div>
            <div class="frag-item"><span class="frag-dot t"></span><span class="frag-t">入库</span><span class="frag-d">{{ fmtDate(selected.txnAt) }}</span></div>
            <div v-if="selected.validTo" class="frag-item"><span class="frag-dot e"></span><span class="frag-t">结束</span><span class="frag-d">{{ fmtDate(selected.validTo) }}</span></div>
          </div>

          <div class="card-sub">证据链（PROV-O）</div>
          <div class="prov">
            <div class="prov-item"><span class="prov-node src">源</span><span class="prov-text">原始情报源 <b>{{ selected.src }}</b> 于 {{ fmtDate(selected.txnAt) }} 采集</span></div>
            <div class="prov-arrow">↓</div>
            <div class="prov-item"><span class="prov-node ent">实体</span><span class="prov-text">融合生成属性（置信度 <b>{{ Math.round(selected.confidence * 100) }}%</b>）</span></div>
            <div class="prov-arrow">↓</div>
            <div class="prov-item"><span class="prov-node dossier">档</span><span class="prov-text">归入目标档案 <b>{{ selected.id }}</b></span></div>
          </div>
        </div>
        <el-empty v-else description="在地图或关系图中选择一个实体" />
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { VideoPlay, VideoPause, RefreshRight, LocationFilled } from '@element-plus/icons-vue'
import { useIntelStore, ENTITY_META } from '../store/intel'
import CesiumViewer from '../components/CesiumViewer.vue'
import RelationGraphCanvas from '../components/RelationGraphCanvas.vue'

const store = useIntelStore()
const DAY = 86400000

const mapRef = ref(null)
const graphMounted = ref(false)

const speedMap = { slow: 3 * DAY, mid: 7 * DAY, fast: 15 * DAY }
const speedKey = ref('mid')

const range = computed(() => store.timeRange)
const counts = computed(() => store.asOfCounts)
const blind = computed(() => store.blindZoneEntities)
const playing = computed(() => store.playing)
const isRealtime = computed(() => !store.asOf)

const selected = computed(() => store.selectedEntity)
const related = computed(() => (selected.value ? store.relatedOf(selected.value.id) : []))

const asOfTime = computed(() => (store.asOf ? store.asOf.getTime() : range.value.end))
const asOfX = computed(() => xOf(asOfTime.value))
const asOfLabel = computed(() => (store.asOf ? fmtDate(store.asOf.getTime()) : ''))

// 紧凑时间轴：将实体按类型分配到若干细泳道
const stripLanes = Object.keys(ENTITY_META)
const stripItems = computed(() => {
  const lanes = {}
  stripLanes.forEach((t, i) => (lanes[t] = 12 + i * 10))
  return store.timelineItems.map((it) => ({
    id: it.id,
    name: it.name,
    validFrom: it.validFrom,
    validTo: it.validTo,
    txnAt: it.txnAt,
    color: (ENTITY_META[it.type] && ENTITY_META[it.type].color) || '#fff',
    y: lanes[it.type] || 30,
  }))
})

function xOf(t) {
  const { start, end } = range.value
  const r = (new Date(t).getTime() - start) / (end - start || 1)
  return Math.max(0, Math.min(1, r)) * 1000
}
function txnAfterValid(it) {
  return new Date(it.txnAt).getTime() > new Date(it.validFrom).getTime()
}
function fmtDate(t) {
  const d = new Date(t)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
function blindDays(e) {
  return Math.max(0, Math.round((new Date(e.txnAt) - new Date(e.validFrom)) / DAY))
}

function onScrub(e) {
  store.pause()
  store.setAsOf(Number(e.target.value))
}
function togglePlay() {
  if (store.playing) store.pause()
  else store.play({ speed: speedMap[speedKey.value] })
}
function resetNow() {
  store.resetToNow()
}
function onGraphSelect(id) {
  store.select(id)
}
function locate(id) {
  mapRef.value?.flyToEntity(id)
}

// 选中态 -> 地图飞行定位
watch(
  () => store.selectedId,
  (id) => {
    if (id) locate(id)
  }
)

// 档案页辅助
const GLYPH = { person: '人', org: '组', facility: '设', platform: '台', event: '事' }
const SRC_COLOR = {
  OSINT: '#409eff', HUMINT: '#ff4d4f', GEOINT: '#67c23a',
  SIGINT: '#e6a23c', LIVE: '#b37feb', Semantica: '#8aa0c0',
}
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

onMounted(() => {
  graphMounted.value = true
})
onBeforeUnmount(() => store.pause())
</script>

<style scoped>
.workbench {
  display: grid;
  grid-template-columns: 1fr 400px;
  grid-template-rows: auto 1fr;
  gap: 12px;
  height: 100%;
  padding: 12px;
  box-sizing: border-box;
}
.panel {
  background: var(--bx-panel);
  border: 1px solid var(--bx-border);
  border-radius: 10px;
  overflow: hidden;
}
.wb-top {
  grid-column: 1 / -1;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.wb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.wb-title h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 1px;
}
.wb-sub {
  font-size: 12px;
  color: var(--bx-sub);
  margin-left: 2px;
}
.wb-ctrl {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.wb-asof {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-left: 4px;
}
.wb-asof .lbl {
  font-size: 12px;
  color: var(--bx-sub);
}
.wb-asof .val {
  font-size: 14px;
  font-weight: 700;
  color: var(--bx-accent-2);
  font-variant-numeric: tabular-nums;
}
.wb-asof .val.live {
  color: var(--bx-accent);
}
.wb-counts {
  display: flex;
  gap: 10px;
  font-style: normal;
  font-size: 12px;
}
.wb-counts i {
  font-style: normal;
  padding: 2px 8px;
  border-radius: 10px;
  background: var(--bx-panel-2);
  border: 1px solid var(--bx-border);
}
.c-valid { color: var(--bx-accent); }
.c-txn { color: var(--bx-sub); }
.c-gap { color: var(--bx-accent-2); }
.wb-strip {
  width: 100%;
  height: 64px;
  display: block;
  background: rgba(11, 16, 32, 0.4);
  border-radius: 6px;
}
.wb-scrub {
  width: 100%;
  accent-color: #22d3ee;
}
.wb-left {
  grid-column: 1;
  grid-row: 2;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}
.wb-map {
  flex: 1.35;
  min-height: 0;
  position: relative;
}
.wb-map-tip {
  position: absolute;
  bottom: 10px;
  left: 12px;
  z-index: 5;
  font-size: 11px;
  color: var(--bx-sub);
  background: rgba(11, 16, 32, 0.72);
  border: 1px solid var(--bx-border);
  padding: 4px 10px;
  border-radius: 14px;
  backdrop-filter: blur(6px);
}
.wb-graph {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.panel-head {
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--bx-text);
  border-bottom: 1px solid var(--bx-border);
  letter-spacing: 1px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.head-sub {
  font-size: 11px;
  font-weight: 400;
  color: var(--bx-sub);
}
.wb-graph-body {
  flex: 1;
  min-height: 0;
}
.wb-right {
  grid-column: 2;
  grid-row: 2;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.wb-right-head {
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--bx-text);
  border-bottom: 1px solid var(--bx-border);
  letter-spacing: 1px;
}
.wb-list {
  max-height: 168px;
  overflow-y: auto;
  border-bottom: 1px solid var(--bx-border);
}
.wb-li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s;
}
.wb-li:hover { background: rgba(34, 211, 238, 0.08); }
.wb-li.active { background: rgba(34, 211, 238, 0.16); }
.li-name { flex: 1; }
.li-type { font-size: 11px; color: var(--bx-sub); }
.wb-dossier-head {
  border-top: none;
}
.wb-dossier {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 14px 16px;
}
.dot {
  width: 10px; height: 10px; border-radius: 50%; flex: none; display: inline-block;
}
/* 档案（复用 EntityProfile 视觉语言） */
.dossier { padding-top: 6px; }
.d-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--bx-border);
  margin-bottom: 12px;
}
.badge {
  width: 44px; height: 44px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  color: #0b1020; font-size: 20px; font-weight: 700; flex: none;
  box-shadow: 0 0 14px rgba(34, 211, 238, 0.4);
}
.d-title { flex: 1; }
.d-name { font-size: 17px; font-weight: 700; }
.d-id { font-size: 12px; color: var(--bx-sub); font-family: monospace; }
.d-tags { display: flex; gap: 6px; }
.d-loc-btn { flex: none; }
.card-sub {
  font-size: 13px; font-weight: 600; color: var(--bx-accent);
  letter-spacing: 1px; margin: 14px 0 8px;
}
.sub-hint { font-size: 11px; color: var(--bx-sub); font-weight: 400; margin-left: 6px; }
.prop-grid {
  display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
}
.prop {
  background: var(--bx-panel-2);
  border: 1px solid var(--bx-border);
  border-radius: 8px; padding: 8px 10px;
}
.prop.conf { grid-column: span 3; }
.p-lab { font-size: 11px; color: var(--bx-sub); margin-bottom: 4px; }
.p-val { font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; }
.bt-alert { margin-top: 8px; }
.rel-list { display: flex; flex-direction: column; gap: 6px; }
.rel-item {
  display: flex; align-items: center; gap: 8px; font-size: 13px;
  padding: 6px 10px; border-radius: 6px;
  background: var(--bx-panel-2); border: 1px solid var(--bx-border);
  cursor: pointer; transition: background 0.15s;
}
.rel-item:hover { background: rgba(34, 211, 238, 0.1); }
.r-dir { color: var(--bx-accent); font-weight: 700; }
.r-rel { color: var(--bx-accent-2); }
.r-name { flex: 1; }
.r-type { font-size: 11px; color: var(--bx-sub); }
.tl-frag { display: flex; gap: 18px; flex-wrap: wrap; }
.frag-item { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.frag-dot { width: 10px; height: 10px; border-radius: 50%; }
.frag-dot.v { background: var(--bx-accent); }
.frag-dot.t { background: var(--bx-accent-2); }
.frag-dot.e { background: #ff4d4f; }
.frag-t { color: var(--bx-sub); }
.frag-d { font-weight: 600; font-variant-numeric: tabular-nums; }
.prov { display: flex; flex-direction: column; gap: 4px; }
.prov-item { display: flex; align-items: center; gap: 10px; font-size: 13px; }
.prov-node {
  width: 24px; height: 24px; border-radius: 6px;
  display: flex; align-items: center; justify-content: center;
  font-size: 12px; font-weight: 700; color: #0b1020; flex: none;
}
.prov-node.src { background: #409eff; }
.prov-node.ent { background: #22d3ee; }
.prov-node.dossier { background: #f5a623; }
.prov-text b { color: var(--bx-text); }
.prov-arrow { color: var(--bx-sub); padding-left: 10px; font-size: 12px; }
</style>
