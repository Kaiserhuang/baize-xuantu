import { defineStore } from 'pinia'
import { getGraphNodes, getGraphEdges, importGraph } from '../api/semantica'
import { mapGraph } from '../api/adapter'
import seedIntel from '../assets/seed-intel.json'

// 实体类型元数据抽到独立模块（避免与 adapter 形成循环依赖）
export { ENTITY_META } from '../constants/entityMeta'

// 实时同步计时器（置于模块作用域，避免挂在 Pinia 响应式状态上）
let _liveTimer = null

// 示例数据：后端不可用时作为降级展示
const SAMPLE_ENTITIES = [
  { id: 'org-001', name: '某国际组织', type: 'org', lng: 116.4, lat: 39.9, height: 0, confidence: 0.86, src: 'OSINT' },
  { id: 'person-001', name: '关键人员 A', type: 'person', lng: 121.47, lat: 31.23, height: 0, confidence: 0.74, src: 'HUMINT' },
  { id: 'person-002', name: '关键人员 B', type: 'person', lng: 113.26, lat: 23.13, height: 0, confidence: 0.61, src: 'OSINT' },
  { id: 'facility-001', name: '设施 X', type: 'facility', lng: 104.07, lat: 30.67, height: 0, confidence: 0.92, src: 'GEOINT' },
  { id: 'platform-001', name: '平台 Y', type: 'platform', lng: 114.3, lat: 30.59, height: 0, confidence: 0.69, src: 'SIGINT' },
  { id: 'event-001', name: '情报事件 E1', type: 'event', lng: 118.78, lat: 32.06, height: 0, confidence: 0.8, src: 'OSINT' },
]

const SAMPLE_LINKS = [
  { source: 'org-001', target: 'person-001', relation: '隶属' },
  { source: 'org-001', target: 'facility-001', relation: '控制' },
  { source: 'person-001', target: 'platform-001', relation: '指挥' },
  { source: 'person-002', target: 'org-001', relation: '关联' },
  { source: 'event-001', target: 'facility-001', relation: '涉及' },
]

export const useIntelStore = defineStore('intel', {
  state: () => ({
    entities: SAMPLE_ENTITIES,
    links: SAMPLE_LINKS,
    selectedId: null,
    // 数据源状态
    apiConnected: false, // 是否成功连到 Semantica 后端
    loading: false,
    lastError: null,
    dataSource: 'sample', // 'sample' | 'api'
    // 实时同步状态
    live: false, // 实时同步开关
    lastSyncAt: null, // 最后同步时间（Date）
    revision: 0, // 数据版本号，驱动地图增量刷新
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
  },
  actions: {
    select(id) {
      this.selectedId = id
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
        await importGraph(seedIntel)
        await this.loadFromApi()
      } catch (e) {
        this.lastError = e.message || String(e)
      } finally {
        this.loading = false
      }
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
