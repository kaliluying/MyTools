# MyTools Frontend

MyTools 项目的前端应用，使用 Vue 3 + TypeScript + Vite 构建。

## 技术栈

- **Vue 3** - 渐进式JavaScript框架
- **TypeScript** - 类型安全的JavaScript超集
- **Vite** - 下一代前端构建工具
- **Vue Router** - 官方路由管理器

## 功能特性

- 🎬 视频音频合并工具（FFmpeg）
- 🏓 乒乓球计分工具
- 📦 软件下载链接管理（支持后台动态管理）
- 🔐 Hash计算器（SHA-1, SHA-256, SHA-384, SHA-512）
- 📱 二维码生成和解析工具

## Recommended IDE Setup

[VSCode](https://code.visualstudio.com/) + [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Type Support for `.vue` Imports in TS

TypeScript cannot handle type information for `.vue` imports by default, so we replace the `tsc` CLI with `vue-tsc` for type checking. In editors, we need [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) to make the TypeScript language service aware of `.vue` types.

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

前端应用将在 `http://localhost:5173` 运行。

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```

## 环境变量配置

创建 `.env` 文件（可选）：

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

## 项目结构

```
frontend/
├── src/
│   ├── components/     # Vue组件
│   ├── api/            # API接口封装
│   ├── types/          # TypeScript类型定义
│   ├── assets/         # 静态资源
│   ├── stores/         # 状态管理
│   └── styles/         # 样式文件
├── public/             # 公共静态资源
└── package.json        # 项目依赖配置
```

## 开发说明

### 组件开发

所有工具组件位于 `src/components/` 目录下，每个工具都是独立的Vue组件。

### API调用

API接口封装在 `src/api/` 目录下，使用TypeScript类型定义确保类型安全。

### 类型定义

TypeScript类型定义位于 `src/types/` 目录下，为API响应和组件props提供类型支持。
