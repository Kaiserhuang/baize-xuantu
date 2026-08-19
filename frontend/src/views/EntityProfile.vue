<template>
  <div class="page">
    <header class="page-head">
      <h2>实体档案</h2>
      <p>目标档案（Target Dossier）：融合多源情报，生成唯一实体视图。</p>
    </header>

    <el-row :gutter="16">
      <el-col :span="10">
        <el-card class="bx-card" shadow="never">
          <template #header>实体清单</template>
          <el-table :data="store.entities" size="small" style="width: 100%">
            <el-table-column prop="name" label="名称" />
            <el-table-column label="类型" width="90">
              <template #default="{ row }">{{ ENTITY_META[row.type].label }}</template>
            </el-table-column>
            <el-table-column label="置信度" width="90">
              <template #default="{ row }">{{ Math.round(row.confidence * 100) }}%</template>
            </el-table-column>
            <el-table-column prop="src" label="来源" width="80" />
          </el-table>
        </el-card>
      </el-col>
      <el-col :span="14">
        <el-card class="bx-card" shadow="never">
          <template #header>功能规划</template>
          <ul class="plan">
            <li>跨源实体融合（deduplication / 实体消解），自动归并同一目标</li>
            <li>属性卡：基础属性、别名、关联实体、时间线片段</li>
            <li>证据链：每条属性可溯源到原始情报（PROV-O）</li>
            <li>置信度融合与冲突标注（conflicts 模块接入）</li>
          </ul>
          <el-alert
            type="info"
            :closable="false"
            title="脚手架占位：实体数据当前为示例，后续由 Semantica /api/entities 接入。"
          />
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { useIntelStore, ENTITY_META } from '../store/intel'
const store = useIntelStore()
</script>

<style scoped>
@import './page-common.css';
</style>
