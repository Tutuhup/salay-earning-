# 工资计时（今日已赚）

根据**日薪或月工资**与**上下班时间**，按当前时间实时估算「今天这段班」已赚多少；可选展示**本月粗略累计**（工作日简化模型，未扣法定节假日）。

本仓库采用 **Vite + TypeScript**，数据通过**存储抽象层**写入浏览器缓存，并**预留 Supabase** 作为云端后端，便于后续 SaaS 化。

## 运行方式

### 开发（热更新）

```bash
npm install
npm run dev
```

浏览器访问终端里打印的本地地址（一般为 `http://127.0.0.1:5173`）。

### 构建后可离线打开 `index.html`

```bash
npm install
npm run build
```

用浏览器打开 **`dist/index.html`**。

构建会把 **CSS 和 JS 内联进同一个 HTML**（不再依赖 `assets` 文件夹里的 `.css`）。若页面仍是白底无样式，说明还在用旧构建，请删掉 `dist` 文件夹后重新执行上面的命令。

**Windows 提示**：资源管理器若只显示 `index-xxxxx.js`、看不到 `.css`，可在「查看」里勾选「文件扩展名」；新版本构建后通常只需打开 `dist/index.html` 一个文件即可。

> 说明：仓库根目录的 `index.html` 需通过 `npm run dev` 或先 `npm run build` 再打开 `dist/index.html`。**每次改样式或代码后都要重新执行 `npm run build`。**

### GitHub Pages

将 Pages 源设为 **`/ (root)`** 分支上的 **`/dist`** 目录（若你选择在 `gh-pages` 分支只放 `dist` 内容，则根目录即站点根）。也可使用 Action 在推送时执行 `npm ci && npm run build` 再发布 `dist`。

## 数据存储方式

| 模式 | 说明 |
|------|------|
| **本地缓存（默认）** | 使用 `localStorage`（键名 `salary-earning-agent-doc-v2`），离线优先、首屏快。 |
| **云端（可选）** | 配置 `VITE_SUPABASE_URL` 与 `VITE_SUPABASE_ANON_KEY` 后，应用会创建 Supabase 客户端；用户**登录**后，`HybridStorage` 会尝试读写表 **`user_data`**，并与本地缓存按 **`updatedAt`** 合并。 |
| **降级** | 未配置环境变量、未登录、网络或 RLS 错误时，**自动退回仅本地**，不阻塞主流程。 |

### 数据模型（标准化）

所有持久化文档均包含：

- `id`：UUID  
- `createdAt` / `updatedAt`：ISO 8601 时间戳  
- `version`：结构版本号（便于迁移）  
- `form`：`{ monthly, daily, start, end }`  

实现位置：`src/types.ts`、`src/storage/*.ts`。

### 从旧版迁移

若浏览器中仍存在旧键 `salary-earning-agent-v1`（扁平 JSON），首次启动时会**自动迁移**为新文档并写入 `salary-earning-agent-doc-v2`。

## 导出 / 导入 JSON

- **导出**：点击「导出 JSON」，下载当前**本地缓存快照**（与 `Storage.exportData()` 一致）。  
- **导入**：选择 JSON 文件，校验后写入本地，并在已登录 Supabase 时**尽力推送**到云端。

用于备份、换机或脱离浏览器存储迁移数据。

## 升级到 Supabase（跨设备同步）

1. 在 [Supabase](https://supabase.com/) 创建项目，拿到 **Project URL** 与 **anon public key**。  
2. 在本仓库根目录复制 `.env.example` 为 `.env`，填写：

   ```env
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

3. 在 Supabase SQL 编辑器中创建表与 RLS（示例见 `src/storage/supabase.ts` 文件内注释）。核心表名：**`user_data`**，列至少包含：`user_id`（关联 `auth.users`）、`data`（jsonb，存完整文档）、`updated_at`。  
4. `npm run dev` 或 `npm run build` 重新构建，使环境变量进入前端包。  
5. 在页面中使用 **邮箱验证码登录**；登录后编辑表单或点击「从云端拉取」即可触发与云端的合并逻辑。

后续 SaaS 化可在同一抽象层上增加：多租户表结构、服务端校验、订阅计费、审计日志等，而无需让业务组件直接依赖 `localStorage`。

## 项目结构（节选）

```text
src/
  main.ts              # UI 与定时刷新、导入导出、登录入口
  salary.ts            # 纯计算逻辑
  types.ts             # 文档与表单类型
  style.css
  storage/
    storage.ts         # Storage 接口 + HybridStorage + createAppStorage
    localStorage.ts    # 本地实现
    supabase.ts        # Supabase 客户端与 user_data 读写
```

## 许可

按你的组织策略自行添加 LICENSE。
