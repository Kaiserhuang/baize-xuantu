import { createRouter, createWebHistory } from 'vue-router'
import SituationMap from '../views/SituationMap.vue'

const routes = [
  { path: '/', redirect: '/situation' },
  {
    path: '/situation',
    name: 'situation',
    component: SituationMap,
    meta: { title: '态势图', icon: 'MapLocation' },
  },
  {
    path: '/entities',
    name: 'entities',
    component: () => import('../views/EntityProfile.vue'),
    meta: { title: '实体档案', icon: 'Postcard' },
  },
  {
    path: '/relations',
    name: 'relations',
    component: () => import('../views/RelationGraph.vue'),
    meta: { title: '关系网络', icon: 'Share' },
  },
  {
    path: '/timeline',
    name: 'timeline',
    component: () => import('../views/Timeline.vue'),
    meta: { title: '时序态势', icon: 'Clock' },
  },
  {
    path: '/workbench',
    name: 'workbench',
    component: () => import('../views/AnalysisWorkbench.vue'),
    meta: { title: '研判工作台', icon: 'EditPen' },
  },
  {
    path: '/sources',
    name: 'sources',
    component: () => import('../views/DataSource.vue'),
    meta: { title: '数据源', icon: 'Coin' },
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('../views/Settings.vue'),
    meta: { title: '系统设置', icon: 'Setting' },
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router
