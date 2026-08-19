<template>
  <div class="page">
    <header class="page-head">
      <h2>时序态势</h2>
      <p>双时态（BiTemporal）态势回放：某时间点战场/目标状态、趋势与变化检测。</p>
    </header>

    <el-card class="bx-card" shadow="never">
      <template #header>时间轴（占位）</template>
      <div class="tl-placeholder">
        <el-icon :size="48" color="#22d3ee"><Clock /></el-icon>
        <p>时序轴 + 事件流 — 后续接入 Cesium 时间轴 / 自绘时间轴组件，支持「时间旅行」回放</p>
      </div>
      <el-alert
        type="info"
        :closable="false"
        title="脚手架占位：依赖 Semantica kg.BiTemporalFact / TemporalGraphQuery 提供双时态查询能力。"
      />
    </el-card>
  </div>
</template>

<script setup></script>

<style scoped>
@import './page-common.css';
.tl-placeholder {
  height: 240px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--bx-sub);
  margin-bottom: 14px;
}
</style>
