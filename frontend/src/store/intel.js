import { defineStore } from 'pinia'
import { getGraphNodes, getGraphEdges, importGraph } from '../api/semantica'
import { mapGraph } from '../api/adapter'
import seedIntel from '../assets/seed-intel.json'

// 情报域实体类型 -> 颜色 / 中文标签
export const ENTITY_META = {
  person: { label: '人员', color: '#ff4d4f' },
  org: { label: '组织', color: '#409eff' },
  facility: { label: '设施', color: '#67c23a' },
  platform: { label: '平台', color: '#e6a23c' },
  event: { label: '事件', color: '#b37feb' },
}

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
    },
    setLinks(list) {
      this.links = list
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
  },
})
