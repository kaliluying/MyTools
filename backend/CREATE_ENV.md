# 如何创建 .env 文件

`.env` 文件用于存储敏感配置信息（如数据库密码），不会被提交到Git仓库。

## 创建步骤

### 方法一：复制模板文件（推荐）

1. 在 `backend` 目录下，复制 `env.example` 文件：
   ```bash
   # Windows PowerShell
   Copy-Item env.example .env
   
   # 或者直接复制文件
   # 在文件管理器中复制 env.example 并重命名为 .env
   ```

2. 编辑 `.env` 文件，填入你的实际配置：
   ```env
   # Django Settings
   SECRET_KEY=your-actual-secret-key-here
   DEBUG=True
   ALLOWED_HOSTS=localhost,127.0.0.1
   
   # Database Configuration
   DB_ENGINE=mysql
   DB_NAME=mytools
   DB_USER=root
   DB_PASSWORD=176294955ll
   DB_HOST=localhost
   DB_PORT=3306
   ```

### 方法二：手动创建

1. 在 `backend` 目录下创建新文件，命名为 `.env`（注意前面有点）

2. 将以下内容复制到文件中：
   ```env
   # Django Settings
   SECRET_KEY=your-secret-key-here
   DEBUG=True
   ALLOWED_HOSTS=localhost,127.0.0.1
   
   # Database Configuration
   DB_ENGINE=mysql
   DB_NAME=mytools
   DB_USER=root
   DB_PASSWORD=your-password
   DB_HOST=localhost
   DB_PORT=3306
   ```

3. 修改其中的配置值

### 方法三：使用命令行（Windows）

```powershell
cd backend
New-Item -Path ".env" -ItemType File
# 然后编辑文件，填入配置
```

## 重要提示

1. **`.env` 文件已在 `.gitignore` 中**，不会被提交到Git
2. **不要将密码硬编码在 `settings.py` 中**，应该使用环境变量
3. **生产环境**：确保使用强密码和安全的SECRET_KEY

## 验证配置

创建 `.env` 文件后，运行：

```bash
python manage.py check
```

如果配置正确，应该不会报错。

## 生成 SECRET_KEY

如果需要生成新的SECRET_KEY：

```python
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

将输出的密钥复制到 `.env` 文件的 `SECRET_KEY` 中。

