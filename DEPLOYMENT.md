# 部署指南

本文档说明如何将 MyTools 以纯静态网站方式部署到宝塔面板或其他静态服务器。部署只需要 `dist/` 中的静态文件，不需要后端、数据库或 API 反向代理。

## 项目结构

```text
MyTools/
├── src/               # 前端源码（Vue 3 + TypeScript + Vite）
├── public/            # 公共静态资源
├── dist/              # 构建后的静态文件
├── package.json
└── README.md
```

## 前置要求

- Node.js >= 20.19.0 或 >= 22.12.0（仅构建时需要）
- pnpm 12.29.0（仅构建时需要，可通过 Corepack 启用）
- 宝塔面板或其他静态站点服务器（部署时需要）

## 构建前端

在本地或服务器上执行：

```bash
pnpm install
pnpm run build
```

构建完成后，`dist/` 目录包含所有静态文件。

## 宝塔面板部署

1. 登录宝塔面板
2. 进入 **网站** → **添加站点**
3. 填写域名（如 `tools.yourdomain.com`）
4. 网站类型选择 **纯静态**
5. 网站根目录设置为 `/www/wwwroot/tools.yourdomain.com`
6. 将 `dist/` 目录中的所有文件上传到网站根目录
7. 在网站设置中配置伪静态 / Nginx 配置：

```nginx
location / {
    root /www/wwwroot/tools.yourdomain.com;
    try_files $uri $uri/ /index.html;

    # FFmpeg WebAssembly 需要跨源隔离响应头
    add_header Cross-Origin-Opener-Policy same-origin always;
    add_header Cross-Origin-Embedder-Policy require-corp always;
}

location /assets/ {
    root /www/wwwroot/tools.yourdomain.com;
    add_header Cache-Control "public, max-age=31536000, immutable";
    add_header Cross-Origin-Opener-Policy same-origin always;
    add_header Cross-Origin-Embedder-Policy require-corp always;
}

location = /sw.js {
    root /www/wwwroot/tools.yourdomain.com;
    add_header Cache-Control "no-cache, no-store, must-revalidate";
    add_header Cross-Origin-Opener-Policy same-origin always;
    add_header Cross-Origin-Embedder-Policy require-corp always;
}

location = /manifest.webmanifest {
    root /www/wwwroot/tools.yourdomain.com;
    add_header Cache-Control "no-cache";
    add_header Cross-Origin-Opener-Policy same-origin always;
    add_header Cross-Origin-Embedder-Policy require-corp always;
}
```

`try_files` 用于支持 Vue Router 的 history 路由，例如直接访问 `/tool/hash-calculator` 时回退到 `index.html`。

## 其他静态服务器

将 `dist/` 上传到静态服务器根目录，并配置：

- SPA 回退：未命中的路径返回 `/index.html`
- 响应头：
  - `Cross-Origin-Opener-Policy: same-origin`
  - `Cross-Origin-Embedder-Policy: require-corp`

使用 Nginx 的配置示例：

```nginx
server {
    listen 80;
    server_name tools.yourdomain.com;
    root /var/www/mytools/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
        add_header Cross-Origin-Opener-Policy same-origin always;
        add_header Cross-Origin-Embedder-Policy require-corp always;
    }

    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header Cross-Origin-Opener-Policy same-origin always;
        add_header Cross-Origin-Embedder-Policy require-corp always;
    }

    location = /sw.js {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
        add_header Cross-Origin-Opener-Policy same-origin always;
        add_header Cross-Origin-Embedder-Policy require-corp always;
    }

    location = /manifest.webmanifest {
        add_header Cache-Control "no-cache";
        add_header Cross-Origin-Opener-Policy same-origin always;
        add_header Cross-Origin-Embedder-Policy require-corp always;
    }
}
```

## SSL 证书配置

在宝塔面板中进入网站设置 → **SSL**，选择 **Let's Encrypt** 申请证书即可。HTTPS 也有助于剪贴板等浏览器能力正常工作。

## 测试部署

访问 `https://tools.yourdomain.com`，应能看到工具集首页。点击任意工具进入详情页，刷新页面后仍应正常显示（验证 SPA 回退配置正确）。

## 更新部署

1. 本地修改代码或 `src/data/software-data.ts` 中的数据
2. 执行 `pnpm run build`
3. 将新的 `dist/` 内容覆盖上传到服务器网站根目录（推荐使用增量同步：`rsync -avz --delete dist/ user@server:/www/wwwroot/tools.yourdomain.com/`）
4. 按需清除浏览器缓存

## 常见问题

### 1. 刷新工具页面出现 404

检查 Nginx 是否配置了 `try_files $uri $uri/ /index.html;`。

### 2. FFmpeg 工具无法加载或报 SharedArrayBuffer 相关错误

检查页面响应是否包含：

```text
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

修改 Nginx 配置后重载 Nginx。FFmpeg WASM 核心默认优先从本地打包资源加载，加载失败时自动回退到公共 CDN（若本地资源被阻断，浏览器需可访问外网 CDN）。

### 3. 软件图标不显示

确认图标文件位于 `src/assets/icons/`，并且 `software-data.ts` 中填写的文件名大小写一致；修改后需要重新构建。

### 4. 软件列表不是最新

确认部署的是最新一次 `pnpm run build` 生成的 `dist/`，并清除浏览器缓存。

## 维护和更新

- 更新软件或下载链接：编辑 `src/data/software-data.ts` 后重新构建并上传 `dist/`
- 更新工具页面：修改 `src/` 后执行 `pnpm run type-check`、`pnpm run lint`、`pnpm run build` 并部署
- 无需维护数据库或后端进程
