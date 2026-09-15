# 白泽玄图 · 前端 (Baize Xuantu Frontend)

综合情报分析应用系统的前端工程。基于 **Vue 3 + Vite + CesiumJS**，通过 REST / MCP 调用
Semantica 后端引擎，负责态势可视化与研判交互。

## 技术栈

| 层 | 选型 |
|---|---|
| 框架 | Vue 3 (`<script setup>`) |
| 构建 | Vite 5 + `vite-plugin-cesium` |
| 数字地球 | CesiumJS（暗色 CARTO 底图，无需 Ion Token） |
| UI 组件 | Element Plus（暗色主题） |
| 路由 | Vue Router 4 |
| 状态 | Pinia |

## 目录结构

```
frontend/
├── index.html
├── vite.config.js          # 含 /api、/mcp 代理到 Semantica 后端
├── public/favicon.svg
└── src/
    ├── main.js
    ├── App.vue             # 应用外壳（顶栏 + 侧栏 + 路由出口）
    ├── router/             # 路由（态势图/实体/关系/时序/研判/数据源/设置）
    ├── store/intel.js      # 情报实体/关系状态（挂载时从 /api 拉取，失败时回退示例数据）
    ├── api/semantica.js     # 后端 REST 客户端（health/nodes/edges/stats/import）
    ├── api/adapter.js       # 后端 Graph 模型 -> 前端态势模型映射
    ├── utils/bitemporalSeed.js # 导入前给示例情报打双时态时间戳（valid_from/valid_until/txn_at）
    ├── assets/seed-intel.json # 示例情报（节点+边，供 /api/import 灌库）
    ├── components/
    │   ├── CesiumViewer.vue   # Cesium 态势图核心组件
    │   └── RelationGraphCanvas.vue # G6 关系网络画布
    ├── views/
    │   ├── SituationMap.vue   # 态势图（含实体清单侧栏）
    │   ├── EntityProfile.vue  # 实体档案
    │   ├── RelationGraph.vue  # 关系网络
    │   ├── Timeline.vue       # 时序态势
    │   ├── AnalysisWorkbench.vue # 研判工作台
    │   ├── DataSource.vue     # 数据源
    │   └── Settings.vue       # 系统设置
    └── styles/global.css
```

## 开发

```bash
# 安装依赖
npm install

# 启动开发服务器（默认 http://localhost:5173）
npm run dev

# 生产构建
npm run build

# 预览构建产物
npm run preview
```

## 接入后端

编辑 `.env`（参考 `.env.example`）：

```
VITE_API_TARGET=http://localhost:8000   # Semantica 后端地址
VITE_CESIUM_ION_TOKEN=                  # 可选，留空用开源暗色底图
```

`vite.config.js` 已将 `/api` 与 `/mcp` 代理到后端，前端代码中直接请求 `/api/...` 即可。

## 快速启动（前后端联调）

后端（Semantica Explorer）需先启动并灌入示例情报：

```bash
# 1) 启动后端（Git Bash / WSL）
bash ../scripts/start-backend.sh
#   或 Windows 直接双击 scripts/start-backend.bat

# 2) 灌入示例情报（另一终端）
bash ../scripts/seed-intel.sh

# 3) 启动前端
npm install   # 首次
npm run dev   # http://localhost:5173
```

启动后打开 `http://localhost:5173`，顶栏「数据源」状态应为「已连接」，态势图自动渲染后端返回的
9 个情报实体（含经纬度标绘）与 8 条关系。也可在「数据源」页点「导入示例情报」按钮自助灌库。

> 后端说明：Semantica 引擎较重（含 torch/transformers 等），本地仅安装运行 Explorer API
> 所需的最小依赖到 `D:\workspace\semantica\.deps`（通过 `PYTHONPATH` 引入），未污染全局。
> `semantica/context/__init__.py` 有本地演示补丁（把重依赖包进 try/except），**未提交**，pull
> 上游后需重新应用。详细见 `../scripts/start-backend.sh` 注释。

## 当前进度

- [x] 工程脚手架与六页面路由
- [x] Cesium 态势图核心组件（暗色底图 + 实体/关系渲染 + 飞行定位）
- [x] `/api` 数据管线打通（health/nodes/edges/stats/import 客户端 + 适配器 + store 接入）
- [x] 数据源页：连接状态、导入示例情报、刷新
- [x] 实体档案详情对接（关联实体 + 双时态字段展示）
- [x] 关系图可视化（@antv/g6 力导向图）
- [x] 时序轴与双时态回放（valid/txn 双轨 + 盲区计算）
- [x] 研判工作台联调（与态势图/档案/关系图全局联动）
- [x] 双时态字段适配后端蛇形命名（valid_from / valid_until / txn_at）
- [ ] RBAC / 密级 / 审计

> Powered by Semantica
