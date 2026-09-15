// 示例情报的双时态时间戳生成器
// Semantica Explorer 只持久化 valid_from / valid_until；事务时间 txn_at 没有对应概念，
// 因此写进 properties（normalize 后原样保留），由 adapter 读回。
import seedIntel from '../assets/seed-intel.json'

const DAY = 86400000

// 各实体"在现实中开始有效"距今天数（与 store 内置示例保持一致）
const VALID_FROM_DAYS = {
  'org-001': 60,
  'org-002': 55,
  'person-001': 48,
  'person-002': 40,
  'person-003': 35,
  'facility-001': 70,
  'facility-002': 52,
  'platform-001': 30,
  'event-001': 10,
}
// 结束有效距今天数（未列出 = 持续至今）
const VALID_UNTIL_DAYS = {
  'event-001': 3,
}
// 关系开始成立距今天数（键：来源>目标）
const EDGE_VALID_DAYS = {
  'org-001>person-001': 47,
  'org-001>facility-001': 62,
  'person-001>platform-001': 29,
  'person-002>org-001': 39,
  'event-001>facility-001': 10,
  'org-002>org-001': 44,
  'person-003>org-002': 34,
  'facility-002>org-001': 51,
}
// 入库滞后：事务时间比有效时间晚的天数（体现"事后补录"造成的认知盲区）
const TXN_LAG_DAYS = 2

const ago = (d) => new Date(Date.now() - d * DAY).toISOString()

// 给种子数据打上双时态字段，返回可直接 POST /api/import 的 payload
export function buildSeedPayload(base = seedIntel) {
  const nodes = (base.nodes || []).map((n) => {
    const vf = VALID_FROM_DAYS[n.id] ?? 30
    const vu = VALID_UNTIL_DAYS[n.id]
    const validFrom = ago(vf)
    const validUntil = vu ? ago(vu) : null
    const txnAt = ago(Math.max(vf - TXN_LAG_DAYS, 0))
    return {
      ...n,
      valid_from: validFrom,
      valid_until: validUntil,
      properties: { ...(n.properties || {}), valid_from: validFrom, valid_until: validUntil, txn_at: txnAt },
    }
  })

  const edges = (base.edges || []).map((e) => {
    const vf = EDGE_VALID_DAYS[`${e.source}>${e.target}`] ?? 30
    const validFrom = ago(vf)
    const txnAt = ago(Math.max(vf - TXN_LAG_DAYS, 0))
    return {
      ...e,
      valid_from: validFrom,
      properties: { ...(e.properties || {}), valid_from: validFrom, txn_at: txnAt },
    }
  })

  return { nodes, edges }
}
