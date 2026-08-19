// 将 Semantica 图谱数据适配为前端 store 结构
import { ENTITY_META } from '../constants/entityMeta'

const KNOWN_TYPES = Object.keys(ENTITY_META)

function num(v) {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : null
}

// Semantica 节点 -> 前端实体
// Semantica 节点：{ id, type, content, properties:{ name?, lng?, lat?, confidence?, src?, ... } }
function toEntity(node) {
  const p = node.properties || {}
  const lng = num(p.lng ?? p.longitude ?? p.lon)
  const lat = num(p.lat ?? p.latitude)
  const name = p.name || p.label || node.content || node.id
  const type = KNOWN_TYPES.includes(node.type) ? node.type : 'event'
  return {
    id: String(node.id),
    name: String(name),
    type,
    lng: lng ?? 0,
    lat: lat ?? 0,
    height: num(p.height) ?? 0,
    confidence: num(p.confidence) ?? 0.7,
    src: p.src || p.source || 'Semantica',
  }
}

// Semantica 边 -> 前端关系
function toLink(edge) {
  return {
    source: String(edge.source || edge.source_id),
    target: String(edge.target || edge.target_id),
    relation: edge.type || 'related',
  }
}

export function mapGraph(nodes = [], edges = []) {
  const entities = nodes.map(toEntity)
  const links = edges
    .map(toLink)
    .filter((l) => l.source && l.target)
  return { entities, links }
}
