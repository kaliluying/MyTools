# MyTools

一个实用的在线工具集合，包含视频音频合并、Hash计算器、二维码工具、软件下载链接管理等功能。

## 项目结构

```
MyTools/
├── frontend/          # 前端项目（Vue 3 + TypeScript + Vite）
├── backend/           # 后端项目（Django + Django REST Framework）
└── README.md          # 项目说明文档
```

## 功能特性

- 🎬 **视频音频合并工具**（FFmpeg）- 将视频和音频文件合并
- 🏓 **乒乓球计分工具** - 用于乒乓球比赛的计分工具
- 📦 **软件下载链接管理** - 支持后台动态管理常用软件的官方下载链接
- 🔐 **Hash计算器** - 计算文本和文件的哈希值（SHA-1、SHA-256、SHA-384、SHA-512）
- 📱 **二维码工具** - 生成和解析二维码，支持文本、链接、手机号等多种内容

## 技术栈

### 前端
- **Vue 3** - 渐进式JavaScript框架
- **TypeScript** - 类型安全的JavaScript超集
- **Vite** - 下一代前端构建工具
- **Vue Router** - 官方路由管理器

### 后端
- **Django 5.2 LTS** - Python Web框架（长期支持版本）
- **Django REST Framework** - RESTful API框架
- **MySQL** - 关系型数据库（支持SQLite开发环境）
- **django-cors-headers** - CORS支持

## 快速开始

### 前置要求

- **Node.js** >= 18.0.0
- **Python** >= 3.10
- **MySQL** >= 5.7（或使用SQLite进行开发）

### 安装步骤

#### 1. 克隆项目

```bash
git clone <repository-url>
cd MyTools
```

#### 2. 后端设置

```bash
cd backend
pip install -r requirements.txt
cp env.example .env
# 编辑 .env 文件，设置 SECRET_KEY 和数据库配置
python manage.py migrate
python manage.py import_software_data
python manage.py createsuperuser
python manage.py runserver
```

后端API将在 `http://localhost:8000` 运行。

#### 3. 前端设置

```bash
cd frontend
npm install
npm run dev
```

前端应用将在 `http://localhost:5173` 运行。

## 开发指南

### 前端开发

详细的前端开发指南请参考 [frontend/README.md](./frontend/README.md)

### 后端开发

详细的后端开发指南请参考 [backend/README.md](./backend/README.md)

## API文档

### 软件管理API

- `GET /api/software/` - 获取软件列表
- `GET /api/software/{id}/` - 获取软件详情
- `GET /api/categories/` - 获取分类列表

更多API文档请参考 [backend/README.md](./backend/README.md)

## 环境变量配置

### 前端环境变量

创建 `frontend/.env` 文件（可选）：

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

### 后端环境变量

创建 `backend/.env` 文件：

```env
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

# MySQL 数据库配置（默认）
DB_ENGINE=mysql
DB_NAME=mytools
DB_USER=root
DB_PASSWORD=your-password
DB_HOST=localhost
DB_PORT=3306
```

**注意**：如果使用SQLite（仅用于开发），设置 `DB_ENGINE=sqlite`

## 项目结构说明

### 前端 (`frontend/`)

- `src/components/` - Vue组件
- `src/api/` - API接口封装
- `src/types/` - TypeScript类型定义
- `src/assets/` - 静态资源

### 后端 (`backend/`)

- `apps/software/` - 软件管理应用
- `mytools_api/` - Django项目配置
- `manage.py` - Django管理脚本

## 贡献指南

欢迎提交Issue和Pull Request！

## 许可证

MIT License

