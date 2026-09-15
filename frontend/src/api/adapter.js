// 将 Semantica 图谱数据适配为前端 store 结构
import { ENTITY_META } from '../constants/entityMeta'

const KNOWN_TYPES = Object.keys(ENTITY_META)

function num(v) {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : null
}

// 双时态字段取值：Semantica Explorer 用蛇形命名（valid_from / valid_until），
// 既可能出现在节点顶层，也可能被 normalize 回写进 properties；同时兼容驼峰写法。
function pick(obj, ...keys) {
  for (const k of keys) {
    const v = obj?.[k]
    if (v !== undefined && v !== null && v !== '') return v
  }
  return null
}

// Semantica 节点 -> 前端实体
// Semantica 节点：{ id, type, content, valid_from, valid_until,
//                   properties:{ name?, lng?, lat?, confidence?, src?, txn_at?, ... } }
function toEntity(node) {
  const p = node.properties || {}
  const lng = num(p.lng ?? p.longitude ?? p.lon)
  const lat = num(p.lat ?? p.latitude)
  const name = p.name || p.label || node.content || node.id
  const type = KNOWN_TYPES.includes(node.type) ? node.type : 'event'
  const nowIso = new Date().toISOString()

  // 有效时间：后端缺失时退回"现在"，保证实体至少可见
  const validFrom =
    pick(node, 'valid_from', 'validFrom') ?? pick(p, 'valid_from', 'validFrom') ?? nowIso
  const validTo = pick(node, 'valid_until', 'validTo') ?? pick(p, 'valid_until', 'validTo')
  // 事务时间：后端无该概念，优先取自 properties.txn_at，退回"生效即入库"
  const txnAt = pick(node, 'txn_at', 'txnAt') ?? pick(p, 'txn_at', 'txnAt') ?? validFrom

  return {
    id: String(node.id),
    name: String(name),
    type,
    lng: lng ?? 0,
    lat: lat ?? 0,
    height: num(p.height) ?? 0,
    confidence: num(p.confidence) ?? 0.7,
    src: p.src || p.source || 'Semantica',
    validFrom,
    validTo: validTo || null,
    txnAt,
  }
}

// Semantica 边 -> 前端关系
function toLink(edge) {
  const p = edge.properties || {}
  const nowIso = new Date().toISOString()
  const validFrom =
    pick(edge, 'valid_from', 'validFrom') ?? pick(p, 'valid_from', 'validFrom') ?? nowIso
  const txnAt = pick(edge, 'txn_at', 'txnAt') ?? pick(p, 'txn_at', 'txnAt') ?? validFrom
  return {
    source: String(edge.source || edge.source_id),
    target: String(edge.target || edge.target_id),
    relation: edge.type || 'related',
    weight: num(edge.weight) ?? 1,
    validFrom,
    txnAt,
  }
}

export function mapGraph(nodes = [], edges = []) {
  const entities = nodes.map(toEntity)
  const links = edges
    .map(toLink)
    .filter((l) => l.source && l.target)
  return { entities, links }
}
