# ⬡ 白泽玄图 · Baize Xuantu

> 基于图原生的综合情报分析应用系统
> Graph-Native Comprehensive Intelligence Analysis Application System

**白泽玄图（Baize Xuantu）** 是笃行白泽（北京）科技有限公司「白泽」产品家族的新成员，定位为**综合情报分析应用系统**。系统以 [Semantica](https://github.com/semantica-agi/semantica) 图原生基础设施为引擎，将多源情报融合为知识图谱，提供实体融合研判、关系/路径分析、时序态势、决策预警与全程溯源能力。

---

## 品牌归属 / Brand Lineage

| 仓库 | 中文名 | 英文 | 定位 |
|---|---|---|---|
| baize-dongjian | 白泽洞鉴 | Baize Dongjian | 全球开源情报与侦察一体化平台（实时采集与态势仪表盘） |
| gotham-simulatio | 哥谭模拟 | Gotham Simulation | 模仿 Palantir Gotham 的情报分析模拟系统（场景训练） |
| **baize-xuantu** | **白泽玄图** | **Baize Xuantu** | **图原生综合情报分析系统（融合·推理·溯源·研判）** |

- **公司**：笃行白泽（北京）科技有限公司 / Duxing Baize (Beijing) Technology Co., Ltd.
- **品牌主张**：开源情报分析（OSINT）与威胁仿真，为企业级用户提供态势感知与决策推演能力。
- **命名规范**：白泽 + 双字意象词（洞鉴 / 哥谭 / 玄图）。

---

## 定位与差异化 / Positioning

- **洞鉴**负责"广"——实时采集与全局态势仪表盘（16+ 数据图层、RECON 工具包、AI 情报分析）。
- **玄图**负责"深"——把采集来的多源情报融合成图谱，做推理、研判与可问责溯源。
- 底层引擎 **Semantica** 提供确定性图谱构建、决策智能与 W3C PROV-O 溯源，**不依赖 LLM 即可完成图谱构建与推理**。

三者关系：**洞鉴采集 → 玄图融合/推理/研判 → 哥谭模拟用于场景化训练推演**。

---

## 核心能力 / Capabilities

1. **多源情报接入** — OSINT / GEOINT / SIGINT / 文档情报（文件、Web、数据库、Kafka 流）。
2. **实体抽取与融合研判** — 跨源去重、冲突告警、置信度融合，生成目标档案。
3. **关系与路径分析** — 指控链、最短路径、社区发现（组织/派系识别）。
4. **时序态势** — 双时态事实、时间轴、变化检测、时间点态势回放。
5. **决策与预警** — 规则引擎（SHACL / PolicyEngine）、阈值告警。
6. **全程溯源与审计** — W3C PROV-O 溯源，每条结论可追溯到原始情报，满足可问责要求。

---

## 技术架构 / Architecture

六层架构，数据自顶向下流动：

```
情报数据源 → 采集处理 → 知识层 → 情报能力 → 应用层 → 安全治理
(OSINT/GEOINT/  (接入/解析/  (KG/情报本体/  (融合研判/关系路径/  (Vue3+Vite+   (分级权限/
 SIGINT/文档)   实体抽取)    双时态·溯源)    时序态势/决策预警)   Cesium 前端)   审计 PROV-O)
                                                  ↑
                                   Semantica REST / MCP 后端引擎
```

- **后端引擎**：Semantica（Python + FastAPI），保留原样，新逻辑以插件/新增模块方式挂载，便于同步上游。
- **前端应用**：Vue 3 + Vite + CesiumJS（态势地球 + 关系网络 + 时间轴 + 研判工作台）。
- **集成方式**：Semantica REST API / MCP Server 供数，前端职责分离、独立演进。

---

## 目录结构 / Repositories

| 路径 | 说明 |
|---|---|
| `D:\workspace\semantica` | 上游引擎（Semantica 原仓库克隆，v0.6.5, MIT） |
| `D:\workspace\baize-xuantu` | 本应用层（品牌、命名、前端工程与文档） |
| `D:\workspace\baize-xuantu/frontend` | 前端工程（Vue 3 + Vite + CesiumJS，详见 `frontend/README.md`） |

### 前端目录

```
frontend/
├── vite.config.js          # /api、/mcp 代理到 Semantica 后端
├── src/
│   ├── App.vue             # 应用外壳（顶栏 + 侧栏 + 路由出口）
│   ├── components/CesiumViewer.vue  # Cesium 态势图核心组件
│   ├── store/intel.js      # 情报实体/关系状态
│   └── views/              # 态势图/实体档案/关系网络/时序/研判/数据源/设置
└── public/favicon.svg
```

---

## 许可 / License

MIT（与白泽产品家族一致）。底层 Semantica 亦为 MIT。
