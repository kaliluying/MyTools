# AGENTS.md

## 项目定位与目录结构

- **架构**：纯前端静态单页应用（Vue 3 + TypeScript + Vite + Naive UI + PWA），构建产物输出到 `dist/`。
- **运行环境**：仓库根目录即为前端工程（Node.js `^20.19.0 || >=22.12.0`，包管理器 `pnpm@12.29.0`）。

## 关键实现与项目约定

- **工具与路由**：`src/data/tools.ts` 定义工具清单并按需懒加载，`src/router/index.ts` 使用 HTML5 History 模式（静态部署需配置 SPA 回退到 `/index.html`，见 `DEPLOYMENT.md`）。
- **软件目录数据**：静态软件与分类数据维护在 `src/data/software-data.ts`，图标资源放在 `src/assets/icons/` 并通过 `src/utils/iconResolver.ts` 解析。
- **持久化与备份**：健康计算器（`health-calculator`）、财务规划（`finance-planner`）及工具偏好（`tool-preferences`）使用 `src/modules/` 下的版本化存储，全站 JSON 备份（v2）导入/导出由 `src/modules/core/backup.ts` 处理，导入后通过根视图 `backupRevision` 无刷新实时生效。
- **离线 PWA 与 CI**：通过 `vite-plugin-pwa` 生成 Service Worker 与 Web Manifest（`dist/sw.js`、`dist/manifest.webmanifest`），预缓存核心静态资源并对 `.wasm` 采用运行时 `CacheFirst` 缓存；`.github/workflows/ci.yml` 负责提交前校验，`.github/workflows/check-links.yml` 每周巡检软件外链。
- **Naive UI 按需注册**：`src/main.ts` 通过 `create({ components: [...] })` 注册全局组件，模板新增 Naive UI 组件需同步加入注册列表；子组件统一使用 `useMessage()`，根组件 `App.vue` 使用 `src/utils/discreteMessage.ts`。
- **公共工具**：截图导出复用 `src/utils/exportImage.ts`，剪贴板反馈复用 `src/utils/clipboard.ts`，动效降级判断使用 `src/utils/motion.ts`。
- **FFmpeg WebAssembly**：`FFmpegTool.vue` 优先加载本地打包的 `@ffmpeg/core` 资源，开发、预览与生产环境均需保留 `Cross-Origin-Opener-Policy: same-origin` 与 `Cross-Origin-Embedder-Policy: require-corp` 响应头（见 `vite.config.ts`）。
- **代码风格**：统一使用 `<script setup lang="ts">` 与 `@/` 路径别名，格式与校验遵循 `.prettierrc.json` 和 `eslint.config.ts`；版本更新记录维护在 `src/data/changelog.ts`。

## 常用命令（在仓库根目录执行）

```bash
pnpm install
pnpm run dev
pnpm run type-check
pnpm run lint
pnpm run lint:fix
pnpm run format
pnpm run test
pnpm run check:links
pnpm run build
pnpm run preview
```

### 单元测试（Vitest + jsdom）

测试配置文件为 `vitest.config.ts`，用例位于 `src/tests/`：

```bash
# 全量测试
pnpm run test

# 单个测试文件
pnpm exec vitest run src/tests/backup.test.ts

# 按测试名过滤
pnpm exec vitest run src/tests/backup.test.ts -t "test name"
```

## 改动验证

完成改动后，在仓库根目录依次通过以下检查：

```bash
pnpm run type-check && pnpm run lint && pnpm run test && pnpm run build
```
