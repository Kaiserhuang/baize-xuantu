// Semantica 后端 REST API 客户端
// 所有请求走 /api 前缀（开发环境经 Vite 代理转发到 Semantica Explorer 服务）
const BASE = '/api'

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`Semantica API ${res.status}: ${text.slice(0, 200)}`)
  }
  if (res.status === 204) return null
  return res.json()
}

// 后端健康检查
export async function getHealth() {
  try {
    const r = await request('/health')
    return r && r.status === 'ok'
  } catch {
    return false
  }
}

// 分页列出节点（实体）
export async function getGraphNodes(params = {}) {
  const qs = new URLSearchParams()
  if (params.type) qs.set('type', params.type)
  if (params.search) qs.set('search', params.search)
  if (params.limit) qs.set('limit', String(params.limit))
  const q = qs.toString()
  const r = await request(`/graph/nodes${q ? '?' + q : ''}`)
  return r && r.nodes ? r.nodes : []
}

// 分页列出边（关系）
export async function getGraphEdges(params = {}) {
  const qs = new URLSearchParams()
  if (params.limit) qs.set('limit', String(params.limit))
  const q = qs.toString()
  const r = await request(`/graph/edges${q ? '?' + q : ''}`)
  return r && r.edges ? r.edges : []
}

// 图谱统计
export async function getGraphStats() {
  try {
    return await request('/graph/stats')
  } catch {
    return null
  }
}

// 导入图谱：multipart/form-data，字段名 file（支持 .json / .csv）
export async function importGraph(payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  })
  const form = new FormData()
  form.append('file', blob, 'intel.json')
  const res = await fetch(`${BASE}/import`, { method: 'POST', body: form })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`导入失败 ${res.status}: ${text.slice(0, 200)}`)
  }
  return res.json()
}
