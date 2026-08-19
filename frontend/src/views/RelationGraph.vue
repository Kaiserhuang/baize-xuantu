<template>
  <div class="page">
    <header class="page-head">
      <h2>关系网络</h2>
      <p>实体关系图谱：指控链、最短路径、社区发现（组织/派系识别）。</p>
    </header>

    <el-row :gutter="16">
      <el-col :span="14">
        <el-card class="bx-card graph-ph" shadow="never">
          <template #header>关系图（占位）</template>
          <div class="graph-placeholder">
            <el-icon :size="48" color="#22d3ee"><Share /></el-icon>
            <p>关系可视化区 — 后续接入 G6 / Cytoscape / ECharts 力导向图</p>
          </div>
        </el-card>
      </el-col>
      <el-col :span="10">
        <el-card class="bx-card" shadow="never">
          <template #header>关系边（示例）</template>
          <el-table :data="store.links" size="small">
            <el-table-column prop="source" label="源" />
            <el-table-column prop="relation" label="关系" width="80" />
            <el-table-column prop="target" label="目标" />
          </el-table>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { useIntelStore } from '../store/intel'
const store = useIntelStore()
</script>

<style scoped>
@import './page-common.css';
.graph-ph { height: 420px; }
.graph-placeholder {
  height: 340px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--bx-sub);
}
</style>
