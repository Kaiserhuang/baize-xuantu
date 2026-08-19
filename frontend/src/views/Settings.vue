<template>
  <div class="page">
    <header class="page-head">
      <h2>系统设置</h2>
      <p>权限、密级、审计与后端连接配置（情报系统刚需）。</p>
    </header>

    <el-card class="bx-card" shadow="never">
      <template #header>后端连接</template>
      <el-form label-width="120px" size="small" class="cfg">
        <el-form-item label="API 地址">
          <el-input v-model="apiTarget" placeholder="http://localhost:8000" />
        </el-form-item>
        <el-form-item label="Cesium Ion Token">
          <el-input v-model="ionToken" placeholder="留空使用开源暗色底图" show-password />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" disabled>保存</el-button>
        </el-form-item>
      </el-form>
      <el-alert
        type="warning"
        :closable="false"
        title="安全与治理：需叠加 RBAC + 密级标记（need-to-know）、全程 PROV-O 审计与水印，方可用于生产。"
      />
    </el-card>
  </div>
</template>

<script setup>
import { ref } from 'vue'
const apiTarget = ref('http://localhost:8000')
const ionToken = ref('')
</script>

<style scoped>
@import './page-common.css';
.cfg { max-width: 480px; }
</style>
