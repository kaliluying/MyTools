---
name: 整合 Steam_to_Notion 功能（缓存版本）
overview: 将 Steam_to_Notion 功能整合到 MyTools 网站中，使用本地缓存文件存储游戏数据（不存数据库），支持超时重试，导入完成后自动删除缓存。
todos:
  - id: backend-app
    content: 创建 Steam app（不需要 models.py 和 admin.py）
    status: pending
  - id: backend-cache-service
    content: 创建 CacheService 管理缓存文件的读写和清理
    status: pending
    dependencies:
      - backend-app
  - id: backend-steam-service
    content: 创建 SteamService 实现 Steam API 调用和超时重试机制（最多 3 次）
    status: pending
    dependencies:
      - backend-app
  - id: backend-notion-service
    content: 创建 NotionService 处理 Notion API 调用
    status: pending
    dependencies:
      - backend-app
  - id: backend-import-service
    content: 创建 GameImportService 协调导入流程，写入缓存文件
    status: pending
    dependencies:
      - backend-steam-service
      - backend-cache-service
  - id: backend-api
    content: 创建 API 接口（导入、列表、详情、导出、删除缓存）
    status: pending
    dependencies:
      - backend-import-service
      - backend-notion-service
  - id: backend-dependencies
    content: 更新 requirements.txt 添加必要依赖
    status: pending
  - id: frontend-types
    content: 创建前端 TypeScript 类型定义
    status: pending
  - id: frontend-api
    content: 创建前端 API 客户端（支持 session_id）
    status: pending
    dependencies:
      - frontend-types
  - id: frontend-component
    content: 创建 SteamToNotionTool 组件（表单、导入、列表展示、导出）
    status: pending
    dependencies:
      - frontend-api
  - id: frontend-integration
    content: 将工具集成到 App.vue 主应用
    status: pending
    dependencies:
      - frontend-component
---

# 整合 Steam_to_Notion 功能到 MyTools 网站（缓存版本）

## 项目概述

将 [Steam_to_Notion](https://github.com/kaliluying/Steam_to_Notion) 的核心功能整合到 MyTools 网站中，作为前端工具让用户：

1. 输入 Steam 和 Notion 凭证
2. 从 Steam 获取游戏库数据并缓存到本地 JSON 文件
3. 在前端展示游戏列表（从缓存文件读取）
4. 支持将游戏数据导出到 Notion 数据库
5. 导入完成后自动删除缓存文件

## 核心设计变更

- **不使用数据库**：游戏数据仅存储在临时缓存文件中
- **缓存文件位置**：`backend/cache/steam/{session_id}_games.json`
- **超时重试机制**：Steam API 请求超时时自动重试（最多 3 次）
- **自动清理**：导入完成后或缓存过期后自动删除缓存文件

## 实现步骤

### 1. 后端开发

#### 1.1 创建新的 Django App

- 在 `backend/apps/` 下创建 `steam` app
- 创建必要的目录结构：`views.py`, `serializers.py`, `urls.py`
- **不需要** `models.py` 和 `admin.py`（不使用数据库）

#### 1.2 缓存文件管理

创建 `backend/apps/steam/services/cache_service.py`：

- **缓存目录**：`backend/cache/steam/`（需要确保目录存在）
- **文件命名**：使用 UUID 生成 `session_id`，格式为 `{session_id}_games.json`
- **缓存结构**：
  ```json
  {
    "session_id": "uuid",
    "created_at": "2025-01-XX...",
    "total_games": 100,
    "games": [
      {
        "app_id": "123456",
        "name": "游戏名称",
        "icon_url": "...",
        "header_image_url": "...",
        "release_date": "2020-01-01",
        "playtime_forever": 120,
        "playtime_2weeks": 10,
        "description": "...",
        "genres": [...],
        "platforms": [...]
      }
    ]
  }
  ```
- **缓存清理**：
  - 导入完成后立即删除
  - 或设置过期时间（如 24 小时），定期清理过期缓存
  - 提供手动清理接口

#### 1.3 集成 Steam_to_Notion 核心功能

将 Steam_to_Notion 的 `src/` 目录核心代码复制到 `backend/apps/steam/services/`：

- **SteamService** (`steam_service.py`):
  - 处理 Steam API 调用，获取游戏库和游戏详情
  - **超时重试机制**：
    - 使用 `requests` 库，设置 `timeout=30` 秒
    - 捕获 `requests.Timeout` 异常
    - 自动重试最多 3 次，每次重试间隔递增（1s, 2s, 3s）
    - 记录重试次数和失败原因
  - 支持从游戏库获取基础信息（快速模式）
  - 支持从 Steam Store API 获取详细信息（完整模式）

- **NotionService** (`notion_service.py`):
  - 处理 Notion API 调用，创建/更新数据库和页面
  - 使用官方 `notion-client` SDK
  - 支持创建新数据库或连接到已有数据库

- **GameImportService** (`import_service.py`):
  - 协调导入流程：
    1. 验证 Steam 凭证
    2. 获取游戏库列表
    3. 逐个获取游戏详情（带超时重试）
    4. 将数据写入缓存文件
    5. 返回 session_id 供前端使用
  - 处理导入过程中的错误和异常
  - 提供导入进度信息

#### 1.4 API 接口开发

在 `backend/apps/steam/views.py` 中创建 API 视图：

- **POST `/api/steam/import/`**: 导入 Steam 游戏库
  - 请求参数：
    ```json
    {
      "steam_token": "string",
      "steam_user": "string",
      "notion_token": "string",
      "notion_page_id": "string (可选)",
      "notion_database_id": "string (可选)",
      "use_only_library": "boolean (可选, 默认 false)",
      "skip_free_steam": "boolean (可选, 默认 false)"
    }
    ```
  - 返回：
    ```json
    {
      "session_id": "uuid",
      "total_games": 100,
      "success": true,
      "message": "导入成功"
    }
    ```
  - 流程：调用 `GameImportService`，生成 session_id，写入缓存文件

- **GET `/api/steam/games/?session_id={session_id}`**: 获取游戏列表
  - 从缓存文件读取数据
  - 支持分页、搜索、筛选（前端实现）
  - 如果缓存文件不存在或已过期，返回错误

- **GET `/api/steam/games/{app_id}/?session_id={session_id}`**: 获取单个游戏详情
  - 从缓存文件中查找指定游戏

- **POST `/api/steam/export-to-notion/`**: 导出到 Notion
  - 请求参数：
    ```json
    {
      "session_id": "uuid",
      "notion_token": "string",
      "notion_page_id": "string (可选)",
      "notion_database_id": "string (可选)",
      "update_mode": "boolean (可选, 默认 false)"
    }
    ```
  - 从缓存文件读取游戏数据
  - 调用 `NotionService` 导出到 Notion
  - **导出完成后删除缓存文件**

- **DELETE `/api/steam/cache/{session_id}/`**: 手动删除缓存
  - 清理指定的缓存文件

#### 1.5 依赖管理

更新 `backend/requirements.txt`，添加依赖：

- `requests>=2.31.0`: HTTP 请求（带超时支持）
- `notion-client>=2.2.1`: Notion 官方 Python SDK
- `python-dateutil>=2.8.2`: 日期解析
- `dateparser>=1.2.0`: 智能日期解析（支持多语言）

#### 1.6 配置更新

- 在 `backend/mytools_api/settings.py` 的 `INSTALLED_APPS` 中添加 `apps.steam`
- 在 `backend/mytools_api/urls.py` 中添加 steam app 的路由
- 添加缓存目录配置（如需要）

### 2. 前端开发

#### 2.1 创建工具组件

在 `frontend/src/components/` 下创建 `SteamToNotionTool.vue`：

- **表单区域**：输入 Steam 和 Notion 凭证
  - Steam API Key（必填）
  - Steam User ID（必填，支持数字 ID 或用户名）
  - Notion Token（必填）
  - Notion Page ID 或 Database ID（可选）
  - 选项：仅从游戏库获取（快速模式）、跳过免费游戏

- **导入功能**：
  - 导入按钮
  - 进度显示（使用 session_id 轮询获取进度）
  - 显示导入结果（总数、成功数、失败数）

- **游戏列表展示**：
  - 卡片式布局展示游戏
  - 显示游戏图标、名称、时长、发行日期等
  - 支持搜索和筛选（前端实现）
  - 显示当前使用的 session_id

- **导出功能**：
  - 导出到 Notion 按钮
  - 导出进度显示
  - 导出完成后提示并清理本地状态

#### 2.2 API 客户端

在 `frontend/src/api/` 下创建 `steam.ts`：

- `importSteamGames(params)`: 调用导入接口，返回 session_id
- `getSteamGames(sessionId, params?)`: 获取游戏列表（从缓存）
- `getSteamGame(sessionId, appId)`: 获取单个游戏详情
- `exportToNotion(sessionId, params)`: 导出到 Notion
- `deleteCache(sessionId)`: 删除缓存

#### 2.3 类型定义

在 `frontend/src/types/` 下创建 `steam.ts`：

- `SteamGame`: 游戏数据类型
- `ImportRequest`: 导入请求参数
- `ImportResponse`: 导入响应（包含 session_id）
- `ExportRequest`: 导出请求参数

#### 2.4 集成到主应用

在 `frontend/src/App.vue` 中：

- 在 `tools` 数组中添加 Steam_to_Notion 工具项
- 添加对应的组件渲染

### 3. 安全考虑

- **凭证验证**：在 API 层面验证 Steam 和 Notion 凭证的有效性
- **错误处理**：完善的错误处理和用户友好的错误提示
- **速率限制**：对 Steam API 调用实施速率限制（每 5 分钟 200 次）
- **数据验证**：验证用户输入的数据格式
- **不存储凭证**：凭证仅在请求时使用，不持久化存储
- **缓存文件安全**：缓存文件仅包含游戏数据，不包含用户凭证

### 4. 用户体验优化

- **超时重试提示**：当发生超时重试时，在前端显示提示信息
- **进度反馈**：显示导入进度（已处理/总数），支持取消操作
- **响应式设计**：确保移动端体验良好
- **错误恢复**：导入失败时提供重试选项
- **自动清理**：导出完成后自动清理前端状态和提示用户

## 文件结构

```
backend/
├── apps/
│   └── steam/
│       ├── __init__.py
│       ├── serializers.py     # API 序列化器
│       ├── views.py           # API 视图
│       ├── urls.py            # 路由配置
│       └── services/
│           ├── __init__.py
│           ├── cache_service.py    # 缓存文件管理
│           ├── steam_service.py    # Steam API 服务（带超时重试）
│           ├── notion_service.py   # Notion API 服务
│           └── import_service.py  # 导入协调服务
├── cache/
│   └── steam/                 # 缓存文件目录
│       └── {session_id}_games.json

frontend/
├── src/
│   ├── components/
│   │   └── SteamToNotionTool.vue
│   ├── api/
│   │   └── steam.ts
│   └── types/
│       └── steam.ts
```

## 注意事项

1. **Steam API 限制**：Steam Store API 有速率限制（每 5 分钟 200 次请求），大量游戏时使用 `USE_ONLY_LIBRARY` 模式
2. **超时处理**：网络不稳定时，超时重试机制确保数据完整性
3. **缓存清理**：确保导入完成后或异常情况下都能正确清理缓存文件
4. **并发控制**：同一用户同时发起多个导入请求时，使用不同的 session_id
5. **文件系统权限**：确保应用有权限创建和删除缓存目录中的文件

## 测试计划

1. **单元测试**：测试 Steam 和 Notion 服务的各个方法，特别是超时重试逻辑
2. **集成测试**：测试完整的导入和导出流程
3. **前端测试**：测试用户界面的交互和错误处理
4. **缓存测试**：测试缓存文件的创建、读取和删除
5. **超时测试**：模拟网络超时情况，验证重试机制

