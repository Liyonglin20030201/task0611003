# 地下管网巡检三维可视化系统

## 技术栈
- **前端**: Vue 3 + Vite + Three.js + Pinia + Element Plus + ECharts
- **后端**: Node.js + Express + Socket.io + Knex
- **数据库**: PostgreSQL + PostGIS
- **实时通信**: WebSocket (Socket.io)

## 本地启动

### 前置要求
- Node.js >= 18
- Docker & Docker Compose
- npm >= 9

### 1. 启动数据库
```bash
docker-compose up -d
```
等待 PostgreSQL 就绪（init.sql 会自动执行建表和灌入种子数据）。

### 2. 安装依赖
```bash
cd server && npm install && cd ../client && npm install
```

### 3. 启动后端（开发模式）
```bash
cd server && npx tsx watch src/index.ts
```
后端运行在 http://localhost:3000

### 4. 启动前端（开发模式）
```bash
cd client && npx vite
```
前端运行在 http://localhost:5173，API请求自动代理到后端。

### 5. 默认账号
- 用户名: `admin`
- 密码: `admin123`

## 项目结构

```
├── packages/shared/     # 共享类型、常量、工具函数
├── client/              # Vue 3 前端
│   ├── src/components/three/   # Three.js 三维组件
│   ├── src/composables/        # 组合函数 (useThreeScene, useWebSocket, useTimeline)
│   ├── src/stores/             # Pinia 状态管理
│   ├── src/views/              # 页面视图
│   └── src/workers/            # Web Worker (几何体计算)
├── server/              # Node.js 后端
│   ├── src/routes/             # RESTful API 路由
│   ├── src/middleware/         # 认证、RBAC、性能日志中间件
│   └── src/websocket/         # WebSocket 事件处理
├── database/            # SQL 初始化脚本
└── tests/               # 单元/集成/E2E 测试
```

## 核心功能
1. **三维管线展示** - LOD分级渲染、按类型分层（供水/燃气/排污/排水/通信）
2. **实时告警** - 传感器阈值检测、WebSocket推送、去重过滤
3. **巡检管理** - 路线规划、轨迹记录、时间轴回放
4. **协作标注** - 悲观锁机制、版本控制、多人实时同步
5. **数据导入** - CSV解析、事务批量插入、进度推送
6. **报表导出** - PDF/Excel格式
7. **权限控制** - JWT + RBAC（角色/权限矩阵）
8. **性能监控** - API耗时日志、前端FPS统计

## 关键技术方案

| 问题 | 解决方案 |
|------|----------|
| 模型加载卡顿 | LOD三级细节 + Web Worker几何体构建 + InstancedMesh |
| 坐标对不齐 | 统一CRS管道 (WGS84→投影→局部坐标) |
| 重复告警 | MD5(sensor_id + type + 5min时间窗) 去重键 |
| 标注冲突 | 悲观锁(60s TTL) + WebSocket锁状态广播 + 版本号 |
| 越权访问 | JWT认证 + RBAC中间件 + 路由级权限校验 |
| 导入失败 | 行级校验 + 事务批量插入 + 自动回滚 + 进度事件 |

## 测试

```bash
# 单元测试
npm test

# E2E测试 (需先启动前后端)
npx playwright test
```
