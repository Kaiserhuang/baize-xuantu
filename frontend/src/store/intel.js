import { defineStore } from 'pinia'
import { getGraphNodes, getGraphEdges, importGraph } from '../api/semantica'
import { mapGraph } from '../api/adapter'
import { buildSeedPayload } from '../utils/bitemporalSeed'

// 实体类型元数据抽到独立模块（避免与 adapter 形成循环依赖）
export { ENTITY_META } from '../constants/entityMeta'

// 实时同步计时器（置于模块作用域，避免挂在 Pinia 响应式状态上）
let _liveTimer = null
// 双时态回放推进计时器
let _playTimer = null

// 时间锚点：以"现在"为基准生成有历史跨度的双时态数据
const NOW = Date.now()
const DAY = 86400000
// 相对天数 -> ISO 字符串（便于构造 "N 天前" 的有效/入库时间）
const ago = (d) => new Date(NOW - d * DAY).toISOString()

// 示例数据：后端不可用时作为降级展示；附带双时态时间字段
// validFrom / validTo：有效时间（情报描述对象在现实中有效的时间区间，validTo=null 表示持续至今）
// txnAt：事务时间（系统记录/观测到该情报的时间，常晚于 validFrom —— 体现"事后补录"的盲区）
const SAMPLE_ENTITIES = [
  { id: 'org-001', name: '某国际组织', type: 'org', lng: 116.40, lat: 39.90, height: 0, confidence: 0.86, src: 'OSINT', validFrom: ago(60), validTo: null, txnAt: ago(58) },
  { id: 'org-002', name: '某区域机构', type: 'org', lng: -0.13, lat: 51.50, height: 0, confidence: 0.70, src: 'OSINT', validFrom: ago(55), validTo: null, txnAt: ago(50) },
  { id: 'person-001', name: '关键人员 A', type: 'person', lng: 121.47, lat: 31.23, height: 0, confidence: 0.74, src: 'HUMINT', validFrom: ago(48), validTo: null, txnAt: ago(46) },
  { id: 'person-002', name: '关键人员 B', type: 'person', lng: 113.26, lat: 23.13, height: 0, confidence: 0.61, src: 'OSINT', validFrom: ago(40), validTo: null, txnAt: ago(38) },
  { id: 'person-003', name: '联络人 C', type: 'person', lng: 2.35, lat: 48.85, height: 0, confidence: 0.58, src: 'HUMINT', validFrom: ago(35), validTo: null, txnAt: ago(33) },
  { id: 'facility-001', name: '设施 X', type: 'facility', lng: 104.07, lat: 30.67, height: 0, confidence: 0.92, src: 'GEOINT', validFrom: ago(70), validTo: null, txnAt: ago(67) },
  { id: 'facility-002', name: '关键设施 Z', type: 'facility', lng: 139.69, lat: 35.68, height: 0, confidence: 0.78, src: 'GEOINT', validFrom: ago(52), validTo: null, txnAt: ago(49) },
  { id: 'platform-001', name: '平台 Y', type: 'platform', lng: 114.30, lat: 30.59, height: 0, confidence: 0.69, src: 'SIGINT', validFrom: ago(30), validTo: null, txnAt: ago(28) },
  { id: 'event-001', name: '情报事件 E1', type: 'event', lng: 118.78, lat: 32.06, height: 0, confidence: 0.80, src: 'OSINT', validFrom: ago(10), validTo: ago(3), txnAt: ago(9) },
]

const SAMPLE_LINKS = [
  { source: 'org-001', target: 'person-001', relation: '隶属', validFrom: ago(47), txnAt: ago(45) },
  { source: 'org-001', target: 'facility-001', relation: '控制', validFrom: ago(62), txnAt: ago(60) },
  { source: 'person-001', target: 'platform-001', relation: '指挥', validFrom: ago(29), txnAt: ago(27) },
  { source: 'person-002', target: 'org-001', relation: '关联', validFrom: ago(39), txnAt: ago(37) },
  { source: 'event-001', target: 'facility-001', relation: '涉及', validFrom: ago(10), txnAt: ago(9) },
  { source: 'org-002', target: 'org-001', relation: '协作', validFrom: ago(44), txnAt: ago(41) },
  { source: 'person-003', target: 'org-002', relation: '隶属', validFrom: ago(34), txnAt: ago(32) },
  { source: 'facility-002', target: 'org-001', relation: '供应', validFrom: ago(51), txnAt: ago(48) },
]

// 双时态判定：某实体在时刻 t 是否"有效"（真实存在）
function isEntityValidAt(e, t) {
  const vf = new Date(e.validFrom).getTime()
  const vt = e.validTo ? new Date(e.validTo).getTime() : Infinity
  return vf <= t && vt >= t
}
function isEntityRecordedAt(e, t) {
  return new Date(e.txnAt).getTime() <= t
}

export const useIntelStore = defineStore('intel', {
  state: () => ({
    entities: SAMPLE_ENTITIES,
    links: SAMPLE_LINKS,
    selectedId: null,
    // 悬停态（清单 hover / 地图 hover 共用，用于轻量高亮，不触发飞行）
    hoveredId: null,
    // 数据源状态
    apiConnected: false,
    loading: false,
    lastError: null,
    dataSource: 'sample', // 'sample' | 'api'
    // 实时同步状态
    live: false,
    lastSyncAt: null,
    revision: 0, // 数据版本号，驱动地图增量刷新
    // 双时态回放状态
    asOf: null, // 回放时刻（Date | null，null = 实时/最新）
    playing: false, // 是否正在回放
  }),
  getters: {
    countsByType: (s) => {
      const m = {}
      s.entities.forEach((e) => {
        m[e.type] = (m[e.type] || 0) + 1
      })
      return m
    },
    total: (s) => s.entities.length,
    selectedEntity: (s) => s.entities.find((e) => e.id === s.selectedId) || null,
    // 时间跨度：取所有有效/入库时间的最小值到"现在"
    timeRange: (s) => {
      const times = []
      s.entities.forEach((e) => {
        times.push(new Date(e.validFrom).getTime())
        if (e.validTo) times.push(new Date(e.validTo).getTime())
      })
      s.links.forEach((l) => times.push(new Date(l.validFrom).getTime()))
      if (!times.length) return { start: NOW - 60 * DAY, end: NOW }
      return { start: Math.min(...times), end: NOW }
    },
    // 截至 asOf 真实存在的实体（按有效时间过滤）
    visibleEntities: (s) => {
      if (!s.asOf) return s.entities
      const t = new Date(s.asOf).getTime()
      return s.entities.filter((e) => isEntityValidAt(e, t))
    },
    // 截至 asOf 有效的关系（两端实体均有效 + 关系本身已成立）
    visibleLinks: (s) => {
      if (!s.asOf) return s.links
      const t = new Date(s.asOf).getTime()
      const visibleIds = new Set(
        s.entities.filter((e) => isEntityValidAt(e, t)).map((e) => e.id)
      )
      return s.links.filter(
        (l) =>
          new Date(l.validFrom).getTime() <= t &&
          visibleIds.has(l.source) &&
          visibleIds.has(l.target)
      )
    },
    // 双时态计数：valid=截至 asOf 真实存在；txn=截至 asOf 已入库；
    // gap=真实存在但尚未入库的实体数（与 blindZoneEntities 同口径，不会为负）
    asOfCounts: (s) => {
      if (!s.asOf) return { valid: s.entities.length, txn: s.entities.length, gap: 0 }
      const t = new Date(s.asOf).getTime()
      let valid = 0
      let txn = 0
      let gap = 0
      s.entities.forEach((e) => {
        const v = isEntityValidAt(e, t)
        const r = isEntityRecordedAt(e, t)
        if (v) valid++
        if (r) txn++
        if (v && !r) gap++
      })
      return { valid, txn, gap }
    },
    // 双时态盲区：截至 asOf 真实存在但尚未被记录的实体（validFrom < txnAt 且尚未入库）
    blindZoneEntities: (s) => {
      if (!s.asOf) return []
      const t = new Date(s.asOf).getTime()
      return s.entities.filter(
        (e) => isEntityValidAt(e, t) && !isEntityRecordedAt(e, t)
      )
    },
    // 时间线事件流（按有效时间排序，含实体"出生"与事件结束）
    timelineItems: (s) =>
      s.entities
        .map((e) => ({
          id: e.id,
          kind: 'entity',
          type: e.type,
          name: e.name,
          validFrom: e.validFrom,
          validTo: e.validTo,
          txnAt: e.txnAt,
          src: e.src,
        }))
        .sort((a, b) => new Date(a.validFrom) - new Date(b.validFrom)),
    // 某实体的关联实体（用于档案页）
    relatedOf: (s) => (id) => {
      const out = []
      s.links.forEach((l) => {
        if (l.source === id) {
          const t = s.entities.find((e) => e.id === l.target)
          if (t) out.push({ ...t, relation: l.relation, direction: 'out' })
        } else if (l.target === id) {
          const t = s.entities.find((e) => e.id === l.source)
          if (t) out.push({ ...t, relation: l.relation, direction: 'in' })
        }
      })
      return out
    },
  },
  actions: {
    select(id) {
      this.selectedId = id
    },
    setHover(id) {
      this.hoveredId = id
    },
    setEntities(list) {
      this.entities = list
      this.revision++
    },
    setLinks(list) {
      this.links = list
      this.revision++
    },
    // 从 Semantica 后端拉取图谱并刷新 store（失败则保留示例数据）
    async loadFromApi() {
      this.loading = true
      this.lastError = null
      try {
        const [nodes, edges] = await Promise.all([
          getGraphNodes({ limit: 2000 }),
          getGraphEdges({ limit: 2000 }),
        ])
        const { entities, links } = mapGraph(nodes, edges)
        this.apiConnected = true
        this.dataSource = 'api'
        if (entities.length) {
          this.entities = entities
          this.links = links
        }
        this.revision++
      } catch (e) {
        this.apiConnected = false
        this.dataSource = 'sample'
        this.lastError = e.message || String(e)
      } finally {
        this.loading = false
      }
    },
    // 导入示例情报到后端，然后重新拉取
    async seedDemo() {
      this.loading = true
      this.lastError = null
      try {
        // 打上双时态时间戳后再灌库，否则后端 valid_from/valid_until 全为 null，时序回放失效
        await importGraph(buildSeedPayload())
        await this.loadFromApi()
      } catch (e) {
        this.lastError = e.message || String(e)
      } finally {
        this.loading = false
      }
    },
    // —— 双时态回放控制 ——
    setAsOf(t) {
      this.asOf = t ? new Date(t) : null
    },
    resetToNow() {
      this.pause()
      this.asOf = null
    },
    // 自动推进 asOf：从当前时刻（或起点）按速度回放到现在
    play(opts = {}) {
      if (this.playing) return
      const { start, end } = this.timeRange
      let cur = this.asOf ? new Date(this.asOf).getTime() : start
      if (cur >= end) cur = start
      this.asOf = new Date(cur)
      this.playing = true
      const stepMs = opts.stepMs || 200 // 每帧间隔
      const speed = opts.speed || 7 * DAY // 每帧推进的有效时间
      _playTimer = setInterval(() => {
        cur += speed
        if (cur >= end) {
          this.asOf = new Date(end)
          this.pause()
          return
        }
        this.asOf = new Date(cur)
      }, stepMs)
    },
    pause() {
      if (_playTimer) clearInterval(_playTimer)
      _playTimer = null
      this.playing = false
    },
    // —— 实时同步（双模式）——
    // 后端在线则轮询 /api 拉取真实数据；离线则降级为模拟实时动效
    startLiveSync(intervalMs = 4000) {
      this.stopLiveSync()
      this.live = true
      _liveTimer = setInterval(() => {
        if (this.dataSource === 'api' && this.apiConnected) {
          this.loadFromApi()
            .catch(() => {})
            .finally(() => {
              this.lastSyncAt = new Date()
            })
        } else {
          this._simulateTick()
          this.lastSyncAt = new Date()
        }
      }, intervalMs)
    },
    stopLiveSync() {
      if (_liveTimer) clearInterval(_liveTimer)
      _liveTimer = null
      this.live = false
    },
    // 模拟实时：置信度小幅波动 + 偶发新事件，让态势图持续"活着"
    _simulateTick() {
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
      const nowIso = new Date().toISOString()
      this.entities = this.entities.map((e) => ({
        ...e,
        confidence: clamp(e.confidence + (Math.random() - 0.5) * 0.04, 0.3, 0.99),
      }))
      if (Math.random() < 0.4 && this.entities.length) {
        const base = this.entities[Math.floor(Math.random() * this.entities.length)]
        const ne = {
          id: 'event-live-' + Date.now(),
          name: '实时事件 ' + new Date().toLocaleTimeString('zh-CN', { hour12: false }),
          type: 'event',
          lng: base.lng + (Math.random() - 0.5) * 4,
          lat: base.lat + (Math.random() - 0.5) * 4,
          height: 0,
          confidence: 0.7,
          src: 'LIVE',
          validFrom: nowIso,
          validTo: null,
          txnAt: nowIso,
        }
        let next = [...this.entities, ne]
        // 控制总量，移除最早的模拟事件
        const liveCount = next.filter((e) => e.id.startsWith('event-live-')).length
        if (liveCount > 8) {
          const firstLive = next.findIndex((e) => e.id.startsWith('event-live-'))
          next.splice(firstLive, 1)
        }
        this.entities = next
      }
      this.revision++
    },
  },
})
