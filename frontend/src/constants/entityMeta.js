// 情报域实体类型 -> 颜色 / 中文标签（独立常量，避免与 store 形成循环依赖）
export const ENTITY_META = {
  person: { label: '人员', color: '#ff4d4f' },
  org: { label: '组织', color: '#409eff' },
  facility: { label: '设施', color: '#67c23a' },
  platform: { label: '平台', color: '#e6a23c' },
  event: { label: '事件', color: '#b37feb' },
}
