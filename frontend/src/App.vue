<template>
  <el-container class="app-shell">
    <el-header class="app-header">
      <div class="brand">
        <span class="brand-mark">◈</span>
        <div class="brand-text">
          <span class="brand-cn">白泽玄图</span>
          <span class="brand-en">Baize Xuantu</span>
        </div>
        <span class="brand-tag">综合情报分析系统</span>
      </div>
      <div class="header-right">
        <el-tag size="small" effect="dark" type="info" class="powered-tag">
          Powered by Semantica
        </el-tag>
        <el-tag
          v-if="store.dataSource === 'api'"
          size="small"
          effect="dark"
          type="success"
          :loading="store.loading"
        >
          后端已连接
        </el-tag>
        <el-tag
          v-else
          size="small"
          effect="dark"
          type="warning"
        >
          示例数据
        </el-tag>
        <el-button
          size="small"
          :loading="store.loading"
          @click="store.seedDemo()"
        >
          导入示例情报
        </el-button>
        <el-tooltip content="当前态势：演练环境" placement="bottom">
          <el-tag size="small" effect="dark" type="warning">演练</el-tag>
        </el-tooltip>
        <el-avatar :size="30" class="user-avatar">K</el-avatar>
      </div>
    </el-header>

    <el-container class="app-body">
      <el-aside width="220px" class="app-aside">
        <el-menu
          :default-active="activeMenu"
          router
          class="app-menu"
          background-color="transparent"
          text-color="#b9c7df"
          active-text-color="#22d3ee"
        >
          <el-menu-item v-for="m in menus" :key="m.path" :index="m.path">
            <el-icon><component :is="m.icon" /></el-icon>
            <span>{{ m.title }}</span>
          </el-menu-item>
        </el-menu>
        <div class="aside-foot">
          <span>v0.1.0 · 脚手架</span>
        </div>
      </el-aside>

      <el-main class="app-main">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useIntelStore } from './store/intel'

const route = useRoute()
const store = useIntelStore()

const menus = [
  { path: '/situation', title: '态势图', icon: 'MapLocation' },
  { path: '/entities', title: '实体档案', icon: 'Postcard' },
  { path: '/relations', title: '关系网络', icon: 'Share' },
  { path: '/timeline', title: '时序态势', icon: 'Clock' },
  { path: '/workbench', title: '研判工作台', icon: 'EditPen' },
  { path: '/sources', title: '数据源', icon: 'Coin' },
  { path: '/settings', title: '系统设置', icon: 'Setting' },
]

const activeMenu = computed(() => route.path)

onMounted(() => {
  // 挂载即尝试从 Semantica 后端 /api 拉取图谱数据
  store.loadFromApi()
})
</script>

<style scoped>
.app-shell {
  height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-header {
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--bx-panel);
  border-bottom: 1px solid var(--bx-border);
  padding: 0 18px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
}
.brand-mark {
  font-size: 24px;
  color: var(--bx-accent);
  text-shadow: 0 0 12px rgba(34, 211, 238, 0.6);
}
.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.1;
}
.brand-cn {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 2px;
}
.brand-en {
  font-size: 11px;
  color: var(--bx-sub);
  letter-spacing: 1px;
}
.brand-tag {
  font-size: 12px;
  color: var(--bx-sub);
  border-left: 1px solid var(--bx-border);
  padding-left: 10px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}
.powered-tag {
  border-color: #2a3a5c;
}
.user-avatar {
  background: var(--bx-accent);
  color: #06202a;
  font-weight: 700;
}

.app-body {
  flex: 1;
  min-height: 0;
}

.app-aside {
  background: var(--bx-panel);
  border-right: 1px solid var(--bx-border);
  display: flex;
  flex-direction: column;
}
.app-menu {
  border-right: none;
  flex: 1;
  padding-top: 8px;
}
.aside-foot {
  padding: 12px 18px;
  font-size: 11px;
  color: var(--bx-sub);
  border-top: 1px solid var(--bx-border);
}

.app-main {
  padding: 0;
  background: var(--bx-bg);
  overflow: hidden;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
