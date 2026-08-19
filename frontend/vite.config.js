import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import cesium from 'vite-plugin-cesium'

// 白泽玄图前端构建配置
// 后端 Semantica REST / MCP 服务走 /api、/mcp 代理（默认 8000 端口）
export default defineConfig({
  plugins: [vue(), cesium()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_TARGET || 'http://localhost:8000',
        changeOrigin: true,
      },
      '/mcp': {
        target: process.env.VITE_API_TARGET || 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    // Cesium 体积较大，放宽分片告警阈值
    chunkSizeWarningLimit: 2500,
    sourcemap: false,
  },
})
