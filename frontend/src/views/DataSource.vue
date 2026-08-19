<template>
  <div class="page">
    <header class="page-head">
      <h2>数据源</h2>
      <p>白泽玄图通过 Semantica 后端 /api 接入多源情报（OSINT / GEOINT / SIGINT / 文档），融合为知识图谱。</p>
    </header>

    <el-card class="bx-card" shadow="never">
      <template #header>
        <div class="hd">
          <span>Semantica 后端连接</span>
          <el-button
            size="small"
            :loading="store.loading"
            @click="store.loadFromApi()"
          >
            重新连接
          </el-button>
        </div>
      </template>

      <el-descriptions :column="2" border size="small">
        <el-descriptions-item label="后端地址">/api → {{ apiTarget }}</el-descriptions-item>
        <el-descriptions-item label="连接状态">
          <el-tag :type="store.apiConnected ? 'success' : 'warning'" size="small">
            {{ store.apiConnected ? '已连接' : '未连接（使用示例数据）' }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="当前数据源">{{ store.dataSource === 'api' ? 'Semantica 后端' : '本地示例' }}</el-descriptions-item>
        <el-descriptions-item label="实体 / 关系">
          {{ store.total }} / {{ store.links.length }}
        </el-descriptions-item>
      </el-descriptions>

      <div class="acts">
        <el-button type="primary" :loading="store.loading" @click="store.seedDemo()">
          导入示例情报到后端
        </el-button>
        <span v-if="store.lastError" class="err">⚠ {{ store.lastError }}</span>
      </div>
    </el-card>

    <el-card class="bx-card mt" shadow="never">
      <template #header>接入管线</template>
      <el-steps :active="3" align-center finish-status="success">
        <el-step title="采集" description="OSINT/GEOINT/SIGINT" />
        <el-step title="抽取" description="实体/关系/事件" />
        <el-step title="融合" description="知识图谱" />
        <el-step title="服务" description="REST /api" />
      </el-steps>
      <el-alert
        class="mt"
        type="info"
        :closable="false"
        title="前端经 Vite 代理 /api 调用 Semantica Explorer；生产环境由反向代理注入鉴权（SEMANTICA_API_KEY）。"
      />
    </el-card>
  </div>
</template>

<script setup>
import { useIntelStore } from '../store/intel'
import { ref } from 'vue'

const store = useIntelStore()
const apiTarget = ref(import.meta.env.VITE_API_TARGET || 'http://localhost:8000')
</script>

<style scoped>
@import './page-common.css';
.hd {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.acts {
  margin-top: 14px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.err {
  color: #f56c6c;
  font-size: 12px;
}
.mt {
  margin-top: 14px;
}
</style>
