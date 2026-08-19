<template>
  <div class="page">
    <header class="page-head">
      <h2>研判工作台</h2>
      <p>分析员研判：记录理由、置信度、因果链，并支持先例检索（Decision Intelligence）。</p>
    </header>

    <el-row :gutter="16">
      <el-col :span="16">
        <el-card class="bx-card" shadow="never">
          <template #header>研判草稿（占位）</template>
          <el-input
            type="textarea"
            :rows="8"
            placeholder="输入研判结论、依据与推理链…（后续由 CrewAI/Agno 自动生成草稿，分析员修订）"
          />
          <div class="wb-actions">
            <el-button type="primary" disabled>提交研判</el-button>
            <el-button disabled>关联证据</el-button>
            <el-button disabled>生成报告</el-button>
          </div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card class="bx-card" shadow="never">
          <template #header>功能规划</template>
          <ul class="plan">
            <li>研判记录作为一等公民对象（context.Decision）</li>
            <li>因果链接与先例检索</li>
            <li>导出可审计结论（JSON/CSV/RDF）</li>
            <li>接入自动化分析 Agent 生成初稿</li>
          </ul>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup></script>

<style scoped>
@import './page-common.css';
.wb-actions {
  margin-top: 12px;
  display: flex;
  gap: 10px;
}
</style>
