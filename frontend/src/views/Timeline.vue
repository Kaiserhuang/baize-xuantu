<template>
  <div class="page">
    <header class="page-head">
      <h2>时序态势 · 双时态回放</h2>
      <p>BiTemporal 时间旅行：主轴为有效时间（情报描述对象真实存在/发生的时间），◇ 标记为入库事务时间。两者之间的"盲区"即真实存在但系统尚未知晓的时段。</p>
    </header>

    <!-- 回放控制条 -->
    <el-card class="bx-card ctrl-bar" shadow="never">
      <div class="ctrl-row">
        <el-button
          size="small"
          type="primary"
          :icon="playing ? VideoPause : VideoPlay"
          @click="togglePlay"
        >
          {{ playing ? '暂停' : '回放' }}
        </el-button>
        <el-select v-model="speedKey" size="small" style="width: 110px">
          <el-option label="慢速" value="slow" />
          <el-option label="中速" value="mid" />
          <el-option label="快速" value="fast" />
        </el-select>
        <el-button size="small" :icon="RefreshRight" @click="resetNow">回到最新</el-button>

        <div class="asof">
          <span class="asof-label">回放时刻</span>
          <span class="asof-val" :class="{ live: isRealtime }">
            {{ isRealtime ? '实时 / 最新' : asOfLabel }}
          </span>
        </div>

        <el-tag size="small" effect="dark" :type="isRealtime ? 'success' : 'warning'" class="mode-tag">
          {{ isRealtime ? 'LIVE' : 'REPLAY' }}
        </el-tag>
      </div>

      <!-- as-of 滑块 -->
      <input
        class="scrub"
        type="range"
        :min="range.start"
        :max="range.end"
        :step="DAY"
        :value="asOfTime"
        @input="onScrub"
      />
    </el-card>

    <el-row :gutter="16">
      <!-- 双时态时间轴 -->
      <el-col :span="16">
        <el-card class="bx-card" shadow="never">
          <template #header>双时态泳道（有效时间 × 入库时间）</template>
          <svg class="tl-svg" viewBox="0 0 1040 270" preserveAspectRatio="xMidYMid meet">
            <!-- 泳道底色线 -->
            <line
              v-for="(type, i) in lanes"
              :key="'lane-' + type"
              :x1="60" :x2="1000" :y1="laneY(i)" :y2="laneY(i)"
              :stroke="ENTITY_META[type].color" stroke-opacity="0.12" stroke-width="1"
            />
            <!-- 刻度 -->
            <g>
              <template v-for="(tk, i) in ticks" :key="'tk-' + i">
                <line :x1="tk.x" :x2="tk.x" :y1="14" :y2="232" stroke="#1f2a44" stroke-width="1" />
                <text :x="tk.x" :y="250" fill="#8aa0c0" font-size="11" text-anchor="middle">{{ tk.label }}</text>
              </template>
            </g>

            <!-- 实体/事件标记 -->
            <g v-for="it in items" :key="it.id">
              <!-- 存活区间 -->
              <line
                :x1="xOf(it.validFrom)"
                :x2="xOf(it.validTo || range.end)"
                :y1="laneYOf(it.type)"
                :y2="laneYOf(it.type)"
                :stroke="ENTITY_META[it.type].color"
                stroke-opacity="0.35"
                stroke-width="3"
                stroke-linecap="round"
              />
              <!-- 有效时间圆点 -->
              <circle
                :cx="xOf(it.validFrom)"
                :cy="laneYOf(it.type)"
                r="5.5"
                :fill="ENTITY_META[it.type].color"
                :stroke="'#0b1020'"
                stroke-width="1.5"
              >
                <title>{{ it.name }} · 有效 {{ fmtDate(it.validFrom) }}</title>
              </circle>
              <!-- 盲区：有效时间 → 入库时间 的虚线 + 入库方块 -->
              <template v-if="txnAfterValid(it)">
                <line
                  :x1="xOf(it.validFrom)"
                  :x2="xOf(it.txnAt)"
                  :y1="laneYOf(it.type)"
                  :y2="laneYOf(it.type)"
                  stroke="#f5a623"
                  stroke-opacity="0.7"
                  stroke-width="1"
                  stroke-dasharray="3 3"
                />
                <rect
                  :x="xOf(it.txnAt) - 4"
                  :y="laneYOf(it.type) - 4"
                  width="8" height="8"
                  fill="none"
                  stroke="#f5a623"
                  stroke-width="1.5"
                >
                  <title>{{ it.name }} · 入库 {{ fmtDate(it.txnAt) }}（盲区 {{ blindDays(it) }} 天）</title>
                </rect>
              </template>
            </g>

            <!-- as-of 游标 -->
            <g>
              <line
                :x1="asOfX" :x2="asOfX" :y1="6" :y2="232"
                :stroke="'#22d3ee'" stroke-width="2"
              />
              <polygon
                :points="`${asOfX - 6},6 ${asOfX + 6},6 ${asOfX},14`"
                fill="#22d3ee"
              />
              <text
                :x="Math.min(Math.max(asOfX, 60), 960)"
                :y="2"
                fill="#22d3ee"
                font-size="11"
                text-anchor="middle"
              >{{ isRealtime ? 'NOW' : asOfLabel }}</text>
            </g>

            <!-- 泳道标签 -->
            <text
              v-for="(type, i) in lanes"
              :key="'lab-' + type"
              :x="10" :y="laneY(i) + 4"
              :fill="ENTITY_META[type].color"
              font-size="12"
              text-anchor="start"
            >{{ ENTITY_META[type].label }}</text>
          </svg>
          <p class="tl-hint">● 圆点=有效时间　◇ 橙框=入库时间　橙虚线="盲区"（真实存在但未被记录）</p>
        </el-card>
      </el-col>

      <!-- as-of 态势摘要 -->
      <el-col :span="8">
        <el-card class="bx-card" shadow="never">
          <template #header>截至回放时刻的态势</template>
          <div class="stat-grid">
            <div class="s-cell">
              <div class="s-num">{{ counts.valid }}</div>
              <div class="s-lab">有效实体（真实存在）</div>
            </div>
            <div class="s-cell">
              <div class="s-num">{{ counts.txn }}</div>
              <div class="s-lab">已入库实体（已知）</div>
            </div>
            <div class="s-cell gap">
              <div class="s-num">{{ counts.gap }}</div>
              <div class="s-lab">双时态盲区（未知）</div>
            </div>
          </div>

          <div v-if="blind.length" class="blind-box">
            <div class="blind-title">⚠ 真实存在但尚未被记录</div>
            <div v-for="e in blind" :key="e.id" class="blind-item" @click="store.select(e.id)">
              <span class="dot" :style="{ background: ENTITY_META[e.type].color }"></span>
              <span class="b-name">{{ e.name }}</span>
              <span class="b-days">盲区 {{ blindDays(e) }} 天</span>
            </div>
          </div>
          <el-empty v-else description="当前时刻无盲区" :image-size="60" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 内嵌态势地图：随回放时刻同步过滤（时间旅行） -->
    <el-card class="bx-card map-card" shadow="never">
      <template #header>
        <span>时间旅行 · 同步态势地图</span>
        <span class="map-sub">{{ isRealtime ? '显示全部最新实体' : '仅显示截至回放时刻有效的实体' }}</span>
      </template>
      <div class="map-box">
        <CesiumViewer />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import { VideoPlay, VideoPause, RefreshRight } from '@element-plus/icons-vue'
import { useIntelStore, ENTITY_META } from '../store/intel'
import CesiumViewer from '../components/CesiumViewer.vue'

const store = useIntelStore()
const DAY = 86400000

const speedMap = { slow: 3 * DAY, mid: 7 * DAY, fast: 15 * DAY }
const speedKey = ref('mid')

const lanes = Object.keys(ENTITY_META) // person / org / facility / platform / event

const range = computed(() => store.timeRange)
const items = computed(() => store.timelineItems)
const counts = computed(() => store.asOfCounts)
const blind = computed(() => store.blindZoneEntities)
const playing = computed(() => store.playing)
const isRealtime = computed(() => !store.asOf)

const asOfTime = computed(() =>
  store.asOf ? store.asOf.getTime() : range.value.end
)
const asOfX = computed(() => xOf(asOfTime.value))
const asOfLabel = computed(() =>
  store.asOf ? fmtDate(store.asOf.getTime()) : ''
)

// 时间 -> x 坐标（60..1000）
function xOf(t) {
  const { start, end } = range.value
  const r = (new Date(t).getTime() - start) / (end - start || 1)
  return 60 + Math.max(0, Math.min(1, r)) * 940
}
function laneY(i) {
  return 30 + i * 42
}
function laneYOf(type) {
  const i = lanes.indexOf(type)
  return laneY(i < 0 ? 0 : i)
}
function txnAfterValid(it) {
  return new Date(it.txnAt).getTime() > new Date(it.validFrom).getTime()
}
function blindDays(e) {
  return Math.max(0, Math.round((new Date(e.txnAt) - new Date(e.validFrom)) / DAY))
}
function fmtDate(t) {
  const d = new Date(t)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// 底部刻度
const ticks = computed(() => {
  const { start, end } = range.value
  const out = []
  for (let i = 0; i <= 5; i++) {
    const t = start + (i * (end - start)) / 5
    out.push({ x: xOf(t), label: fmtDate(t) })
  }
  return out
})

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

onBeforeUnmount(() => store.pause())
</script>

<style scoped>
@import './page-common.css';
.ctrl-bar {
  margin-bottom: 16px;
}
.ctrl-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.asof {
  margin-left: auto;
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.asof-label {
  font-size: 12px;
  color: var(--bx-sub);
}
.asof-val {
  font-size: 15px;
  font-weight: 700;
  color: var(--bx-accent-2);
  font-variant-numeric: tabular-nums;
}
.asof-val.live {
  color: var(--bx-accent);
}
.mode-tag {
  font-weight: 700;
}
.scrub {
  width: 100%;
  margin-top: 14px;
  accent-color: #22d3ee;
}
.tl-svg {
  width: 100%;
  height: auto;
  display: block;
  background: rgba(11, 16, 32, 0.4);
  border-radius: 6px;
}
.tl-hint {
  margin: 10px 0 0;
  font-size: 12px;
  color: var(--bx-sub);
}
.stat-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 10px;
}
.s-cell {
  background: var(--bx-panel-2);
  border: 1px solid var(--bx-border);
  border-radius: 8px;
  padding: 12px 14px;
}
.s-cell.gap {
  border-color: rgba(245, 166, 35, 0.5);
}
.s-num {
  font-size: 28px;
  font-weight: 800;
  color: var(--bx-accent);
  font-variant-numeric: tabular-nums;
}
.s-cell.gap .s-num {
  color: var(--bx-accent-2);
}
.s-lab {
  font-size: 12px;
  color: var(--bx-sub);
  margin-top: 2px;
}
.blind-box {
  margin-top: 12px;
  border-top: 1px dashed var(--bx-border);
  padding-top: 10px;
}
.blind-title {
  font-size: 12px;
  color: var(--bx-accent-2);
  margin-bottom: 8px;
}
.blind-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  padding: 5px 6px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
}
.blind-item:hover {
  background: rgba(245, 166, 35, 0.1);
}
.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex: none;
}
.b-name {
  flex: 1;
}
.b-days {
  font-size: 11px;
  color: var(--bx-sub);
}
.map-card {
  margin-top: 16px;
}
.map-sub {
  font-size: 12px;
  color: var(--bx-sub);
  margin-left: 10px;
  font-weight: 400;
}
.map-box {
  height: 440px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--bx-border);
}
</style>
