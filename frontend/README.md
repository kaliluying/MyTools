# MyTools

一个实用的在线工具集合，包含视频音频合并、Hash计算器、二维码工具、软件下载链接管理等功能。

## 项目结构

- **前端**：Vue 3 + TypeScript + Vite
- **后端**：Django + Django REST Framework
- **部署**：支持宝塔面板部署，前后端分离架构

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

### Type-Check, Compile and Minify for Production

```sh
npm run build
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```

## 后端开发

### 设置后端环境

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# 编辑 .env 文件，设置 SECRET_KEY 等配置
```

### 初始化数据库

```bash
python manage.py migrate
python manage.py import_software_data
python manage.py createsuperuser
```

### 运行后端开发服务器

```bash
python manage.py runserver
```

后端API将在 `http://localhost:8000` 运行。

### Django Admin

访问 `http://localhost:8000/admin/` 使用超级用户登录，可以管理软件数据。

## 部署

详细的部署指南请参考 [DEPLOYMENT.md](./DEPLOYMENT.md)

### 快速部署步骤

1. **构建前端**：`npm run build`
2. **上传前端**：将 `dist/` 目录上传到宝塔静态网站
3. **部署后端**：在宝塔Python项目管理器中配置Django项目
4. **配置Nginx**：设置反向代理，将 `/api/` 路径代理到Django
5. **初始化数据**：运行 `python manage.py import_software_data`

## 环境变量配置

### 前端

创建 `.env` 文件（可选）：

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

### 后端

创建 `backend/.env` 文件：

```env
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
```

## API文档

- `GET /api/software/` - 获取软件列表
- `GET /api/software/{id}/` - 获取软件详情
- `GET /api/categories/` - 获取分类列表

更多API文档请参考 [backend/README.md](./backend/README.md)
