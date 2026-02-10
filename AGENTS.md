# AGENTS.md

本文件给在 `D:\Code\MyTools` 仓库中工作的 agent 使用。
目标：快速、安全、可复现地完成改动，并保持与现有代码风格一致。

## 1. 仓库结构与技术栈

- 根目录：前后端分离项目。
- 前端：`frontend/`，Vue 3 + TypeScript + Vite + Naive UI + Pinia。
- 后端：`backend/`，Django 5.2 + DRF + MySQL/SQLite。
- 运行环境：
  - Node.js: `^20.19.0 || >=22.12.0`
  - Python: `>=3.12`（`backend/.python-version` 为 `3.12`）

## 2. 常用命令（必须优先使用项目内已定义脚本）

### 2.1 前端命令（在 `frontend/` 下执行）

```bash
npm install
npm run dev
npm run type-check
npm run lint
npm run format
npm run build
npm run preview
```

脚本来源：`frontend/package.json`

- `dev`: `vite`
- `build`: `run-p type-check "build-only {@}" --`
- `build-only`: `vite build`
- `type-check`: `vue-tsc --build`
- `lint`: `eslint . --fix`
- `format`: `prettier --write src/`

### 2.2 后端命令（在 `backend/` 下执行）

```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
python manage.py createsuperuser
python manage.py import_software_data
python manage.py import_software_data --clear
```

命令来源：`backend/README.md`、`backend/manage.py`、自定义管理命令目录。

## 3. 测试与“单测”执行指南（重点）

### 3.1 当前实际状态

- 前端当前未配置 Vitest/Jest/Playwright（无对应依赖与配置文件）。
- 后端未发现现成测试文件，但 Django 原生命令可直接用于单测选择执行。

### 3.2 后端单测命令（Django）

```bash
# 全量
python manage.py test

# 运行某个 app
python manage.py test apps.software

# 运行某个 TestCase
python manage.py test apps.software.tests.SomeTestCase

# 运行某个测试方法（单测粒度）
python manage.py test apps.software.tests.SomeTestCase.test_some_behavior
```

### 3.3 前端单测说明

- 当前仓库无前端测试框架，不能直接执行“单个前端测试”。
- 如后续引入 Vitest，推荐单测命令模式：

```bash
npx vitest run src/path/to/file.test.ts
npx vitest run src/path/to/file.test.ts:42
npx vitest run -t "test name"
```

## 4. 代码风格与约束（按现有实现提炼）

## 4.1 通用

- 优先小改、局部改，不做无关重构。
- 注释风格允许中文，且现有代码存在较多解释性注释；新增注释应只用于非显然逻辑。
- 保持现有命名与目录语义，不随意迁移文件。

## 4.2 前端（Vue + TS）

- 使用 `<script setup lang="ts">`。
- 组合式 API 为主：`ref`、`computed`、`watch`、`onMounted`。
- import 顺序遵循现有习惯：第三方库 -> 本地模块 -> 类型导入穿插但需清晰。
- 路径别名统一使用 `@/`（见 `vite.config.ts` 与 `tsconfig.app.json`）。
- 组件和类型命名：
  - 组件：PascalCase（如 `SoftwareDownloadLinks.vue`）
  - 变量/函数：camelCase
  - 接口/类型：PascalCase（如 `SoftwareItem`）
- 格式化规则（`frontend/.prettierrc.json`）：
  - `semi: false`
  - `singleQuote: true`
  - `printWidth: 100`
- ESLint（`frontend/eslint.config.ts`）：
  - 基于 `eslint-plugin-vue` + `@vue/eslint-config-typescript`
  - 忽略目录：`dist`、`dist-ssr`、`coverage`

## 4.3 后端（Django + DRF）

- 遵循 Django 常规组织：`models.py`、`serializers.py`、`views.py`、`management/commands/`。
- 模型与序列化器使用清晰的字段验证与 `Meta` 配置。
- API 层已体现“输入校验 + 安全兜底”：
  - 查询参数合法性检查
  - 长度限制
  - 链接结构校验
- 错误处理不要静默吞错；若要回退需明确注释意图。

## 4.4 错误处理约定（从现有代码抽象）

- 前端：
  - API 失败时记录 `console.error`。
  - 可接受带业务语义的降级返回（如返回空数组）。
- 后端：
  - 输入不合法时返回空结果或验证错误，不抛未处理异常给用户。
  - 环境变量缺失（如 `SECRET_KEY`）应启动即失败（fail fast）。

## 5. 安全与配置要求

- 后端必须通过环境变量提供 `SECRET_KEY`（`settings.py` 已强制）。
- CORS 必须使用显式白名单，禁止 `CORS_ALLOW_ALL_ORIGINS=True`。
- 数据库默认 MySQL，字符集与 SQL mode 已在配置中限制。
- 前端涉及 FFmpeg WebAssembly 时，需保留 COOP/COEP 响应头配置（见 `vite.config.ts`）。

## 6. Cursor / Copilot 规则整合

已发现 Cursor 规则：`.cursor/rules/rule.mdc`（alwaysApply）。

该规则要求：

1. 对生成代码做 Semgrep 安全扫描。
2. 回答前说明使用的模型类型，并具体到模型号。
3. 使用 context7 获取最新文档。
4. 涉及前端功能时，需要实际运行程序并检查控制台错误。

未发现 Copilot 规则文件：`.github/copilot-instructions.md`。

## 7. Agent 执行清单（提交前）

1. 只改与任务直接相关的文件。
2. 前端改动至少执行：

```bash
npm run type-check
npm run lint
npm run build
```

3. 后端改动至少执行：

```bash
python manage.py check
```

4. 如果新增/修改测试，补充对应“单测粒度”命令到任务说明中。
5. 在说明中写明是否存在“仓库原有问题”与“本次引入问题”。

## 8. 非目标与禁止事项

- 不要无依据引入新依赖。
- 不要在一次任务里顺手大规模重构。
- 不要改动密钥、生产配置策略或安全基线，除非需求明确要求。
- 不要假设前端已有测试框架；先确认再执行。
