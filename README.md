# MyTools

实用的在线工具集合。后端已用 Go 重写，前端构建产物通过 `go:embed` 内嵌，`go build` 产出的单个二进制即可独立运行，不再依赖 Python/Django 或外部数据库。

## 项目结构

```text
MyTools/
├── main.go                # 程序入口、静态资源嵌入与 SPA 回退
├── internal/
│   ├── api/               # HTTP API 与中间件（COOP/COEP、CORS）
│   ├── calculators/       # 退休、健康、资产分配计算
│   ├── data/              # 内嵌的 categories.json / software.json
│   ├── ffmpeg/            # 服务端 FFmpeg 合并
│   ├── hashutil/          # SHA-1/256/384/512
│   ├── model/             # 数据模型
│   ├── qr/                # 二维码生成与解析
│   └── store/             # 软件/分类内存存储与校验
├── scripts/build.sh       # 构建前端并编译 Go 二进制
├── frontend/              # 前端项目（Vue 3 + TypeScript + Vite）
├── backend/               # 原 Django 后端（仅保留作参考，运行不再需要）
└── README.md
```

## 功能特性

- 🎬 **视频音频合并** - 使用 FFmpeg 将视频和音频文件合并（前端保留浏览器 WASM 合并，Go 后端同时提供 `/api/ffmpeg/merge`）
- 🏓 **乒乓球计分** - 用于乒乓球比赛的计分工具
- 📦 **软件下载链接** - 常用软件的官方下载链接集合（数据内嵌于 Go 二进制）
- 🔐 **Hash 计算器** - 计算文本和文件的哈希值（SHA-1、SHA-256、SHA-384、SHA-512）
- 📱 **二维码工具** - 生成和解析二维码，支持文本、链接、手机号等多种内容
- 📝 **文本对比** - 逐行对比两段文本的差异
- 💰 **退休计算器** - FIRE 退休计算器，计算退休所需资金和达到目标所需时间
- 📊 **资产分配** - 根据财富管理规则计算资产分配方案
- 💪 **健康计算器** - BMI、体脂率、卡路里需求、饮水量等健康指标计算
- 📋 **更新日志** - 自动检测版本更新并显示更新内容

## 技术栈

### 前端

- Vue 3
- TypeScript
- Vite
- Vue Router
- Naive UI
- Pinia
- @ffmpeg/ffmpeg

### 后端（Go）

- Go 1.23+（仅使用标准库 + `go-qrcode` + `gozxing`）
- 内嵌 Vue 构建产物与软件数据
- 单二进制运行，无外部数据库
- 可选本机 `ffmpeg`（仅服务端合并接口使用；缺失时接口返回 503）

## 快速开始

### 前置要求

- Go >= 1.23
- Node.js >= 20.19.0 或 >= 22.12.0（仅构建前端时需要）
- FFmpeg（可选，服务端音视频合并需要）

### 构建与运行

```bash
# 构建前端并编译单二进制，产物为 bin/mytools
./scripts/build.sh

# 运行（默认监听 :8080）
./bin/mytools

# 自定义监听地址
ADDR=:9000 ./bin/mytools
```

打开 `http://localhost:8080` 即可使用全部工具。前端与 API 同源，构建时 `frontend/.env` 使用 `VITE_API_BASE_URL=/api`。

如果只需重新编译 Go（`frontend/dist` 已存在）：

```bash
go build -trimpath -o bin/mytools .
```

> 干净检出时 `frontend/dist/` 只有占位文件 `.gitkeep`，请先运行 `./scripts/build.sh` 或 `npm --prefix frontend run build` 生成真实前端资源再 `go build`。

### 测试

```bash
# 全部 Go 测试（FFmpeg 集成测试在本机没有 ffmpeg 时自动跳过）
go test ./...

# 仅某个包或测试
go test ./internal/calculators
go test ./internal/api -run TestFFmpegMergeIntegration -v
```

### 前端开发

```bash
# 终端 1：启动 Go 后端（:8080）
./bin/mytools

# 终端 2：启动 Vite 开发服务器（:5173，/api 已代理到 :8080）
npm --prefix frontend install
npm --prefix frontend run dev
```

前端检查命令：

```bash
npm --prefix frontend run type-check
npm --prefix frontend run lint
npm --prefix frontend run build
```

## API 文档

所有接口与前端同源，路径保持与原 Django 版一致（末尾斜杠可选）。软件/分类接口返回 DRF 风格分页结构：

```json
{ "count": 22, "next": null, "previous": null, "results": [] }
```

### 软件管理 API

- `GET /api/software/` - 获取软件列表，支持 `category`、`search`、`page` 查询参数
- `POST /api/software/` - 新增软件
- `GET /api/software/{id}/` - 获取软件详情
- `PUT /api/software/{id}/` - 更新软件
- `PATCH /api/software/{id}/` - 部分更新软件
- `DELETE /api/software/{id}/` - 删除软件
- `GET /api/software/categories/` - 获取所有分类（不分页数组）
- `GET /api/categories/` - 获取分类列表（分页）
- `GET /api/categories/{id}/` - 获取分类详情

软件对象字段：`id`、`name`、`icon`、`description`、`fullDescription`、`category`（分类 ID 数组）、`links`（`[{label, url}]`）。初始数据来自内嵌的 `internal/data/categories.json` 与 `internal/data/software.json`；通过 API 的增删改仅保存在进程内存中，重启后恢复为内嵌数据。

### 工具 API

- `GET /api/health` - 健康检查
- `POST /api/hash` - Hash 计算
  - JSON：`{"algorithm":"SHA-256","text":"abc"}` 或 `{"algorithm":"SHA-256","dataBase64":"YWJj"}`
  - multipart：字段 `algorithm` + `text` 或 `file`
  - `GET /api/hash?text=abc&algorithm=sha1` 也可用
  - 支持 `SHA-1` / `SHA-256` / `SHA-384` / `SHA-512`，缺省 `SHA-256`
- `POST /api/qrcode/generate` - 生成二维码
  - JSON：`{"text":"hello","size":256}`，返回 `dataUrl`（PNG base64）；`?format=png` 或 `?raw=1` 直接返回 PNG
  - `GET /api/qrcode/generate?text=hello&size=256` 也可用
  - `size` 范围 64–2048，默认 256；文本上限 4096 字符
- `POST /api/qrcode/decode` - 解析二维码
  - JSON：`{"imageBase64":"..."}` 或 `{"dataUrl":"data:image/png;base64,..."}`
  - multipart：字段 `file`
  - 返回 `{"text":"..."}`
- `POST /api/calculators/retirement` - 退休计算
- `POST /api/calculators/health` - 健康计算
- `POST /api/calculators/asset-allocation` - 资产分配计算
- `POST /api/ffmpeg/merge` - 服务端音视频合并
  - multipart：字段 `video`、`audio`
  - 成功返回 `video/mp4` 文件；缺少文件或空文件返回 400，ffmpeg 不可用返回 503

计算器请求字段与前端表单一致：

```json
// 退休
{"expenses":{"housing":0,"food":1000,"daily":0,"medical":0,"transport":0,"electronic":0,"subscription":0},"returnRate":0,"withdrawalRate":4,"annualIncome":0}
// 健康
{"gender":"male","age":30,"height":175,"weight":70,"activityLevel":"moderate","neck":38,"waist":85,"hip":95}
// 资产分配
{"totalAmount":10000,"categories":[{"id":1,"name":"生活开支","percentage":50,"color":"#4facfe","children":[]}]}
```

## 环境变量配置

### 后端环境变量

- `ADDR` - 监听地址，默认 `:8080`
- `CORS_ALLOWED_ORIGINS` - 逗号分隔的允许跨域来源白名单；默认不开启跨域（同源部署无需配置）

### 前端环境变量

`frontend/.env`：

```env
VITE_API_BASE_URL=/api
```

## 与 Django 版的差异

- 移除了 Django admin、MySQL/SQLite 依赖与 `backend/` 运行流程；`backend/` 目录保留作历史参考。
- 软件/分类 API 兼容原路径、字段与分页格式；分类筛选修复为支持字符串分类 ID（如 `dev`），未知分类返回空列表。
- 软件数据初始来自内嵌 JSON，API 增删改为进程内内存存储，重启后回到内嵌初始数据。
- 前端工具（乒乓球计分、文本对比、退休/健康/资产计算等）继续在浏览器端运行，UI 与交互保持不变；Hash、二维码、计算器与 FFmpeg 合并同时提供 Go API。

## 许可证

MIT License
