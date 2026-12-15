# MyTools

实用的在线工具集合，纯前端单页应用，构建后只需部署静态文件即可运行。

## 项目结构

```text
MyTools/
├── frontend/          # 前端项目（Vue 3 + TypeScript + Vite）
│   ├── src/
│   ├── dist/          # 构建后的静态文件（构建生成，不提交）
│   └── package.json
├── backend/           # 原 Django 后端（仅作历史参考，部署不再需要）
└── README.md
```

## 功能特性

- 🎬 **视频音频合并** - 使用 FFmpeg WebAssembly 在浏览器中合并视频和音频
- 🏓 **乒乓球计分** - 用于乒乓球比赛的计分工具
- 📦 **软件下载链接** - 常用软件的官方下载链接集合（数据内置在前端）
- 🔐 **Hash 计算器** - 计算文本和文件的哈希值（SHA-1、SHA-256、SHA-384、SHA-512）
- 📱 **二维码工具** - 生成和解析二维码，支持文本、链接、手机号等多种内容
- 📝 **文本对比** - 逐行对比两段文本的差异
- 💰 **退休计算器** - FIRE 退休计算器，计算退休所需资金和达到目标所需时间
- 📊 **资产分配** - 根据财富管理规则计算资产分配方案
- 💪 **健康计算器** - BMI、体脂率、卡路里需求、饮水量等健康指标计算
- 📋 **更新日志** - 自动检测版本更新并显示更新内容

## 技术栈

- Vue 3
- TypeScript
- Vite
- Vue Router
- Naive UI
- Pinia
- @ffmpeg/ffmpeg（浏览器端 WASM）

所有工具逻辑、软件与分类数据都在前端内，不依赖 Python/Django、Go 后端或数据库。

## 快速开始

### 前置要求

- Node.js >= 20.19.0 或 >= 22.12.0

### 安装与开发

```bash
cd frontend
npm install
npm run dev
```

开发服务器默认运行在 `http://localhost:5173`。

### 构建静态文件

```bash
cd frontend
npm run build
```

构建产物位于 `frontend/dist/`，将该目录中的所有文件部署到任意静态站点即可。

### 本地预览构建产物

```bash
cd frontend
npm run preview
```

### 检查

```bash
cd frontend
npm run type-check
npm run lint
```

## 软件数据维护

软件与分类数据位于 `frontend/src/data/software-data.ts`：

- `staticCategories`：分类列表（`id`、`name`、`icon`）
- `staticSoftwareList`：软件列表，每项包含 `id`、`name`、`icon`、`description`、`fullDescription`、`category`、`links`
- 图标文件放在 `frontend/src/assets/icons/`，在数据中写文件名即可自动解析
- 修改数据后重新执行 `npm run build` 并部署新的 `frontend/dist/`

## 部署

纯静态部署说明见 `frontend/DEPLOYMENT.md`。部署时注意：

- 配置 SPA 回退，将未匹配路径回退到 `/index.html`
- 为页面响应设置 `Cross-Origin-Opener-Policy: same-origin` 和 `Cross-Origin-Embedder-Policy: require-corp`，以保证 FFmpeg WebAssembly 可用
- 无需配置 API 反向代理

## 许可证

MIT License
