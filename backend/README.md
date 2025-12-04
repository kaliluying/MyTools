# MyTools Backend API

Django REST Framework 后端API，用于管理软件下载链接数据。

## 技术栈

- **Django 5.2 LTS** - 长期支持版本
- **Django REST Framework 3.15+** - RESTful API框架
- **django-cors-headers 4.4+** - CORS支持

## 功能特性

- RESTful API接口
- Django Admin后台管理
- CORS支持（前后端分离）
- 软件分类和链接管理

## 快速开始

### 1. 安装依赖

```bash
cd backend
pip install -r requirements.txt
```

### 2. 配置环境变量

创建 `.env` 文件并配置：

```bash
# 在 backend 目录下创建 .env 文件
```

编辑 `.env` 文件，设置以下配置：

```env
SECRET_KEY=your-secret-key-here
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

### 3. 创建MySQL数据库

在MySQL中创建数据库：

```sql
CREATE DATABASE mytools CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

或者使用宝塔面板创建数据库。

### 4. 安装MySQL客户端库

**Windows系统**：

```bash
# 如果安装mysqlclient失败，可以先安装预编译版本
pip install mysqlclient
```

**Linux系统**：

```bash
# Ubuntu/Debian
sudo apt-get install default-libmysqlclient-dev build-essential
pip install mysqlclient

# CentOS/RHEL
sudo yum install mysql-devel gcc
pip install mysqlclient
```

**macOS系统**：

```bash
brew install mysql
pip install mysqlclient
```

如果 `mysqlclient` 安装失败，可以使用 `PyMySQL` 作为替代：

```bash
pip install PyMySQL
```

然后在 `mytools_api/__init__.py` 中添加：

```python
import pymysql
pymysql.install_as_MySQLdb()
```

### 5. 数据库迁移

```bash
python manage.py migrate
```

### 6. 导入初始数据

```bash
python manage.py import_software_data
```

如果需要清除现有数据后重新导入：

```bash
python manage.py import_software_data --clear
```

### 7. 创建超级用户（用于访问Django Admin）

```bash
python manage.py createsuperuser
```

### 8. 运行开发服务器

```bash
python manage.py runserver
```

API将在 `http://localhost:8000` 运行。

## API端点

### 软件列表

- `GET /api/software/` - 获取所有软件
- `GET /api/software/?category=dev` - 按分类过滤
- `GET /api/software/?search=code` - 搜索软件
- `GET /api/software/{id}/` - 获取单个软件详情

### 分类列表

- `GET /api/categories/` - 获取所有分类

### 管理接口（需要认证）

- `POST /api/software/` - 创建软件
- `PUT /api/software/{id}/` - 更新软件
- `DELETE /api/software/{id}/` - 删除软件

## Django Admin

访问 `http://localhost:8000/admin/` 使用超级用户登录，可以：

- 管理软件分类
- 管理软件项目
- 管理软件下载链接

## 生产环境部署

### 使用Gunicorn

```bash
gunicorn mytools_api.wsgi:application --bind 0.0.0.0:8000
```

### 使用宝塔面板

1. 在宝塔面板中创建Python项目
2. 配置虚拟环境
3. 安装依赖：`pip install -r requirements.txt`
4. 配置数据库（MySQL）
5. 运行迁移：`python manage.py migrate`
6. 导入数据：`python manage.py import_software_data`
7. 配置Nginx反向代理到 `/api/` 路径

### 环境变量配置

在生产环境中，确保设置：

```env
DEBUG=False
SECRET_KEY=your-production-secret-key
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com
```

## 数据库配置

### MySQL（默认，推荐生产环境）

项目默认使用MySQL数据库。配置通过环境变量设置：

```env
DB_ENGINE=mysql
DB_NAME=mytools
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_HOST=localhost
DB_PORT=3306
```

**MySQL配置说明**：

- `DB_ENGINE=mysql`：使用MySQL数据库（默认）
- `DB_NAME`：数据库名称
- `DB_USER`：数据库用户名
- `DB_PASSWORD`：数据库密码
- `DB_HOST`：数据库主机（默认localhost）
- `DB_PORT`：数据库端口（默认3306）

### SQLite（开发环境备选）

如需使用SQLite（仅用于开发测试），设置：

```env
DB_ENGINE=sqlite
```

SQLite数据库文件将保存在 `backend/db.sqlite3`。

### 数据库连接池

MySQL配置中已启用连接池（`CONN_MAX_AGE=600`），连接将保持600秒，提高性能。

## Django 5.2 LTS

本项目使用 Django 5.2 LTS（长期支持版本）。有关升级详情和新特性，请参考 [UPGRADE_DJANGO_5.2.md](./UPGRADE_DJANGO_5.2.md)。

### Python版本要求

Django 5.2 需要 **Python 3.10 或更高版本**。

## MySQL数据库配置

项目默认使用MySQL数据库。详细的配置指南请参考 [MYSQL_SETUP.md](./MYSQL_SETUP.md)。

**快速配置**：

1. 创建MySQL数据库
2. 在 `.env` 文件中配置数据库连接信息
3. 安装MySQL驱动：`pip install mysqlclient`
4. 运行迁移：`python manage.py migrate`
