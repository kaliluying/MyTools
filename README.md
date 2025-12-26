# MyTools

实用的在线工具集合。

## 项目结构

```text
MyTools/
├── frontend/          # 前端项目（Vue 3 + TypeScript + Vite）
├── backend/           # 后端项目（Django + Django REST Framework）
└── README.md
```

## 功能特性

- 🎬 **视频音频合并** - 使用 FFmpeg 将视频和音频文件合并
- 🏓 **乒乓球计分** - 用于乒乓球比赛的计分工具
- 📦 **软件下载链接** - 常用软件的官方下载链接集合
- 🔐 **Hash 计算器** - 计算文本和文件的哈希值（SHA-1、SHA-256、SHA-384、SHA-512）
- 📱 **二维码工具** - 生成和解析二维码，支持文本、链接、手机号等多种内容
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

### 后端

- Django 5.2
- Django REST Framework
- django-simpleui
- MySQL / SQLite
- django-cors-headers

## 快速开始

### 前置要求

- Node.js >= 20.19.0 或 >= 22.12.0
- Python >= 3.12
- MySQL >= 5.7（或使用 SQLite 开发）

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

后端 API 将在 `http://localhost:8000` 运行。

#### 3. 前端设置

```bash
cd frontend
npm install
npm run dev
```

前端应用将在 `http://localhost:5173` 运行。

## API 文档

### 软件管理 API

- `GET /api/software/` - 获取软件列表
- `GET /api/software/{id}/` - 获取软件详情
- `GET /api/categories/` - 获取分类列表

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

**注意**：如果使用 SQLite（仅用于开发），设置 `DB_ENGINE=sqlite`

## 许可证

MIT License
