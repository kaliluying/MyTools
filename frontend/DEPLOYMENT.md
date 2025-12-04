# 部署指南

本文档说明如何在宝塔面板中部署前后端分离的MyTools项目。

## 项目结构

```
MyTools/
├── frontend/          # Vue 3 前端项目
│   ├── src/
│   ├── dist/          # 构建后的静态文件
│   └── package.json
├── backend/           # Django 后端项目
│   ├── apps/
│   ├── mytools_api/
│   └── manage.py
└── DEPLOYMENT.md
```

## 前置要求

- 宝塔面板已安装
- Python 3.8+ 已安装
- Node.js 18+ 已安装（用于构建前端）
- MySQL 数据库（可选，也可使用SQLite）

## 第一部分：前端部署

### 1. 构建前端项目

在本地或服务器上执行：

```bash
cd frontend  # 如果项目结构是 frontend/，否则在项目根目录
npm install
npm run build
```

构建完成后，`dist/` 目录包含所有静态文件。

### 2. 在宝塔面板中部署前端

1. 登录宝塔面板
2. 进入 **网站** → **添加站点**
3. 填写域名（如：`tools.yourdomain.com`）
4. 选择 **纯静态** 网站类型
5. 网站根目录设置为 `/www/wwwroot/tools.yourdomain.com`
6. 上传 `dist/` 目录中的所有文件到网站根目录

### 3. 配置前端环境变量（可选）

如果需要配置API地址，创建 `.env` 文件：

```env
VITE_API_BASE_URL=https://api.yourdomain.com/api
```

然后重新构建项目。

## 第二部分：后端部署

### 1. 上传后端代码

将 `backend/` 目录上传到服务器，建议路径：`/www/wwwroot/api/` 或 `/www/wwwroot/backend/`

### 2. 在宝塔面板中创建Python项目

1. 进入 **软件商店** → 安装 **Python项目管理器**（如果未安装）
2. 进入 **Python** → **项目管理** → **添加项目**
3. 配置如下：
   - **项目名称**：mytools-api
   - **项目路径**：`/www/wwwroot/api/backend`（你的backend目录路径）
   - **Python版本**：选择 3.8 或更高版本
   - **框架**：Django
   - **启动文件**：`mytools_api/wsgi.py`
   - **端口**：8000（或自定义，确保未被占用）

### 3. 配置虚拟环境

1. 在Python项目管理器中，点击项目名称进入项目设置
2. 点击 **模块** → **安装模块**
3. 安装依赖：
   ```bash
   pip install -r requirements.txt
   ```
   或者手动安装：
   ```bash
   pip install Django djangorestframework django-cors-headers Pillow gunicorn python-dotenv
   ```

### 4. 配置环境变量

在项目根目录创建 `.env` 文件：

```env
SECRET_KEY=your-very-long-random-secret-key-here
DEBUG=False
ALLOWED_HOSTS=api.yourdomain.com,yourdomain.com

# 如果使用MySQL
DB_NAME=mytools
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_HOST=localhost
DB_PORT=3306
```

**生成SECRET_KEY**：
```python
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

### 5. 配置数据库

#### 选项A：使用SQLite（简单，适合小项目）

无需额外配置，Django会自动创建 `db.sqlite3` 文件。

#### 选项B：使用MySQL（推荐生产环境）

1. 在宝塔面板中创建MySQL数据库：
   - 进入 **数据库** → **添加数据库**
   - 数据库名：`mytools`
   - 用户名和密码自行设置

2. 修改 `backend/mytools_api/settings.py`，取消注释MySQL配置部分

3. 确保环境变量中的数据库信息正确

### 6. 初始化数据库

在Python项目管理器中，点击 **终端**，执行：

```bash
cd /www/wwwroot/api/backend  # 你的backend目录路径
python manage.py migrate
python manage.py import_software_data
python manage.py createsuperuser
```

### 7. 启动项目

在Python项目管理器中：
1. 点击项目名称
2. 点击 **启动** 或 **重启**
3. 确保状态显示为 **运行中**

### 8. 配置Nginx反向代理

#### 方案A：API使用子域名（推荐）

1. 在宝塔面板中，为API创建新站点：
   - 域名：`api.yourdomain.com`
   - 网站类型：**反向代理**

2. 配置反向代理：
   - 目标URL：`http://127.0.0.1:8000`
   - 发送域名：`api.yourdomain.com`
   - 其他保持默认

3. 修改Nginx配置（可选，添加CORS头）：
   ```nginx
   location / {
       proxy_pass http://127.0.0.1:8000;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```

#### 方案B：API使用路径（同一域名）

1. 编辑前端网站的Nginx配置
2. 添加以下配置：

```nginx
# 前端静态文件
location / {
    root /www/wwwroot/tools.yourdomain.com;
    try_files $uri $uri/ /index.html;
}

# API反向代理
location /api/ {
    proxy_pass http://127.0.0.1:8000/api/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

### 9. 配置CORS

编辑 `backend/mytools_api/settings.py`，修改CORS配置：

```python
# 生产环境CORS配置
CORS_ALLOWED_ORIGINS = [
    "https://tools.yourdomain.com",
    "https://www.yourdomain.com",
]

# 移除开发环境的配置
# if DEBUG:
#     CORS_ALLOW_ALL_ORIGINS = True
```

### 10. 配置前端API地址

如果使用子域名方案，修改前端 `.env` 或构建时设置：

```env
VITE_API_BASE_URL=https://api.yourdomain.com/api
```

如果使用路径方案：

```env
VITE_API_BASE_URL=/api
```

## 第三部分：SSL证书配置

### 1. 为前端网站配置SSL

1. 进入网站设置 → **SSL**
2. 选择 **Let's Encrypt** 免费证书
3. 点击 **申请**，等待完成

### 2. 为API网站配置SSL

如果使用子域名方案，同样为 `api.yourdomain.com` 申请SSL证书。

## 第四部分：测试部署

### 1. 测试前端

访问 `https://tools.yourdomain.com`，应该能看到工具集页面。

### 2. 测试API

访问 `https://api.yourdomain.com/api/categories/` 或 `https://yourdomain.com/api/categories/`，应该返回JSON数据。

### 3. 测试Django Admin

访问 `https://api.yourdomain.com/admin/` 或 `https://yourdomain.com/api/admin/`，使用超级用户登录。

## 常见问题

### 1. API返回404

- 检查Nginx反向代理配置是否正确
- 检查Django项目是否正在运行
- 检查URL路径是否正确（注意末尾的斜杠）

### 2. CORS错误

- 检查 `settings.py` 中的 `CORS_ALLOWED_ORIGINS` 是否包含前端域名
- 检查Nginx是否添加了CORS头（如果需要）

### 3. 数据库连接失败

- 检查MySQL服务是否运行
- 检查数据库用户名和密码是否正确
- 检查数据库用户是否有足够权限

### 4. 静态文件404

- 运行 `python manage.py collectstatic` 收集静态文件
- 检查 `STATIC_ROOT` 配置
- 检查Nginx静态文件配置

### 5. 前端无法加载API数据

- 检查浏览器控制台的错误信息
- 检查API地址是否正确
- 检查网络请求是否成功
- 检查CORS配置

## 维护和更新

### 更新前端

1. 本地构建新版本：`npm run build`
2. 上传新的 `dist/` 文件到服务器
3. 清除浏览器缓存

### 更新后端

1. 上传新的代码文件
2. 在终端执行：
   ```bash
   pip install -r requirements.txt
   python manage.py migrate
   ```
3. 重启Python项目

### 备份数据库

定期备份数据库：
- SQLite：备份 `db.sqlite3` 文件
- MySQL：使用宝塔面板的数据库备份功能

## 性能优化建议

1. **启用Gzip压缩**：在Nginx配置中启用gzip
2. **使用CDN**：将静态资源（图片、JS、CSS）放到CDN
3. **数据库优化**：为常用查询字段添加索引
4. **缓存**：考虑使用Redis缓存API响应
5. **负载均衡**：如果流量大，考虑使用负载均衡

## 安全建议

1. **定期更新依赖**：`pip list --outdated` 检查过期的包
2. **使用强密码**：数据库密码、SECRET_KEY等
3. **限制访问**：使用防火墙限制不必要的端口访问
4. **定期备份**：自动备份数据库和代码
5. **监控日志**：定期检查错误日志

