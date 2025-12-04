# MySQL 数据库配置指南

本项目默认使用MySQL数据库，支持通过环境变量灵活配置。

## 快速开始

### 1. 创建数据库

在MySQL中创建数据库：

```sql
CREATE DATABASE mytools CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

或者使用宝塔面板：
1. 进入 **数据库** → **添加数据库**
2. 数据库名：`mytools`
3. 字符集选择：`utf8mb4`

### 2. 配置环境变量

在 `backend/.env` 文件中配置：

```env
# 数据库引擎（mysql 或 sqlite）
DB_ENGINE=mysql

# MySQL配置
DB_NAME=mytools
DB_USER=root
DB_PASSWORD=your_password
DB_HOST=localhost
DB_PORT=3306
```

### 3. 安装MySQL驱动

#### 方式一：mysqlclient（推荐，性能更好）

**Windows**：
```bash
# 如果直接安装失败，可以下载预编译的wheel文件
pip install mysqlclient
```

**Linux (Ubuntu/Debian)**：
```bash
sudo apt-get update
sudo apt-get install default-libmysqlclient-dev build-essential python3-dev
pip install mysqlclient
```

**Linux (CentOS/RHEL)**：
```bash
sudo yum install mysql-devel gcc python3-devel
pip install mysqlclient
```

**macOS**：
```bash
brew install mysql
pip install mysqlclient
```

#### 方式二：PyMySQL（备选，纯Python实现）

如果 `mysqlclient` 安装失败，可以使用 `PyMySQL`：

1. 在 `requirements.txt` 中取消注释：
   ```
   PyMySQL>=1.1.0
   ```

2. 安装：
   ```bash
   pip install PyMySQL
   ```

3. 在 `mytools_api/__init__.py` 中添加：
   ```python
   from .pymysql_support import use_pymysql
   use_pymysql()
   ```

### 4. 运行迁移

```bash
cd backend
python manage.py migrate
```

### 5. 导入初始数据

```bash
python manage.py import_software_data
```

## 配置说明

### 环境变量

| 变量名 | 说明 | 默认值 | 必需 |
|--------|------|--------|------|
| `DB_ENGINE` | 数据库引擎 (`mysql` 或 `sqlite`) | `mysql` | 否 |
| `DB_NAME` | 数据库名称 | `mytools` | 是（MySQL） |
| `DB_USER` | 数据库用户名 | `root` | 是（MySQL） |
| `DB_PASSWORD` | 数据库密码 | - | 是（MySQL） |
| `DB_HOST` | 数据库主机 | `localhost` | 否 |
| `DB_PORT` | 数据库端口 | `3306` | 否 |

### 数据库连接池

配置中已启用连接池（`CONN_MAX_AGE=600`），连接将保持600秒，减少连接开销，提高性能。

### 字符集配置

- 使用 `utf8mb4` 字符集，支持完整的UTF-8编码（包括emoji）
- 排序规则：`utf8mb4_unicode_ci`

## 常见问题

### 1. mysqlclient 安装失败

**错误**：`fatal error: Python.h: No such file or directory`

**解决**：安装Python开发头文件
```bash
# Ubuntu/Debian
sudo apt-get install python3-dev

# CentOS/RHEL
sudo yum install python3-devel
```

### 2. 连接被拒绝

**错误**：`Can't connect to MySQL server`

**检查**：
- MySQL服务是否运行：`sudo systemctl status mysql`
- 用户名和密码是否正确
- 主机和端口是否正确
- 防火墙是否允许连接

### 3. 字符编码问题

确保数据库使用 `utf8mb4` 字符集：

```sql
ALTER DATABASE mytools CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 4. 权限问题

确保数据库用户有足够权限：

```sql
GRANT ALL PRIVILEGES ON mytools.* TO 'your_user'@'localhost';
FLUSH PRIVILEGES;
```

## 切换到SQLite（仅开发环境）

如果暂时不想使用MySQL，可以切换到SQLite：

在 `.env` 文件中设置：
```env
DB_ENGINE=sqlite
```

SQLite数据库文件将保存在 `backend/db.sqlite3`。

**注意**：SQLite仅适用于开发环境，生产环境请使用MySQL。

## 性能优化建议

1. **使用连接池**：已默认启用（`CONN_MAX_AGE=600`）
2. **添加索引**：为常用查询字段添加索引
3. **定期优化**：定期运行 `OPTIMIZE TABLE`
4. **监控慢查询**：启用MySQL慢查询日志

## 备份和恢复

### 备份数据库

```bash
mysqldump -u root -p mytools > mytools_backup.sql
```

### 恢复数据库

```bash
mysql -u root -p mytools < mytools_backup.sql
```

## 宝塔面板配置

1. **创建数据库**：
   - 进入 **数据库** → **添加数据库**
   - 数据库名：`mytools`
   - 用户名和密码自行设置

2. **配置环境变量**：
   - 在 `.env` 文件中使用宝塔创建的数据库信息

3. **测试连接**：
   ```bash
   python manage.py dbshell
   ```

