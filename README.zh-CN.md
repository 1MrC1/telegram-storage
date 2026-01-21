# Telegram Storage

[English](README.md) | 简体中文

一个使用 Telegram 作为存储后端的文件存储系统。通过 Web 界面上传文件并存储到私有 Telegram 频道，支持最大 2GB 的文件。

> **⚠️ 免责声明**
>
> 本项目仅供**学习和教育目的**。使用 Telegram 作为文件存储后端可能违反 [Telegram 服务条款](https://telegram.org/tos)。过度或自动化使用 Telegram API 可能导致：
> - 您的 Telegram 账号被临时或永久封禁
> - 您的 Bot Token 被撤销
> - 您的 API 凭证被限制
>
> **使用风险自负。** 作者不对因使用本软件而导致的任何账号限制、数据丢失或其他后果承担责任。

## 演示

查看[演示视频](https://github.com/1MrC1/telegram-storage/issues/1)

## 功能特性

- **无限存储**：在 Telegram 云端存储文件（单文件最大 2GB）
- **单服务器部署**：后端同时提供 API 和前端服务
- **Web 界面**：现代化 React 仪表板，支持拖拽上传
- **文件夹管理**：创建文件夹整理文件
- **文件管理**：重命名、移动、删除和下载文件
- **双重进度追踪**：分别显示上传到服务器和 Telegram 的进度
- **移动端适配**：支持桌面、平板和手机
- **多用户支持**：用户注册与管理员面板
- **拖拽操作**：拖拽文件上传或在文件夹间移动

## 架构

```
┌─────────────────────────────────────────────────────────────┐
│                        单服务器                              │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                     Fastify                          │   │
│  │  ┌──────────────┐    ┌──────────────────────────┐   │   │
│  │  │  API 路由    │    │  静态文件 (React)        │   │   │
│  │  │   /api/*     │    │  /* (SPA 回退)           │   │   │
│  │  └──────────────┘    └──────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────┘   │
│                           │                                 │
│                    ┌──────┴──────┐                         │
│                    │   SQLite    │                         │
│                    │  (元数据)   │                         │
│                    └─────────────┘                         │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
                ┌─────────────────────┐
                │   Telegram 频道     │
                │    (文件存储)       │
                └─────────────────────┘
```

## 技术栈

### 后端
- Node.js + TypeScript
- Fastify (Web 框架)
- Prisma (数据库 ORM)
- gramjs (Telegram MTProto API)
- SQLite (元数据存储)

### 前端
- React 18 + TypeScript
- Vite (构建工具)
- Tailwind CSS (样式)
- TanStack Query (数据获取)
- Zustand (状态管理)

## 环境要求

- Node.js 18+（推荐 20+）
- Telegram 账号
- Telegram API 凭证（API ID 和 API Hash）

## 快速开始

### 1. 克隆并安装

```bash
git clone https://github.com/yourusername/telegram-storage.git
cd telegram-storage

# 安装所有依赖
npm run install:all
```

### 2. 获取 Telegram API 凭证

1. 访问 [https://my.telegram.org](https://my.telegram.org)
2. 使用手机号登录
3. 进入 "API development tools"
4. 创建新应用
5. 记录 `api_id` 和 `api_hash`

### 3. 创建 Telegram Bot 和频道

1. 通过 [@BotFather](https://t.me/BotFather) 创建 Bot 并保存 Token
2. 在 Telegram 中创建新的私有频道
3. 将 Bot 添加为频道**管理员**
4. 转发频道消息到 [@userinfobot](https://t.me/userinfobot) 获取频道 ID
5. ID 以 `-100` 开头

### 4. 配置环境变量

```bash
cd backend
cp .env.example .env
```

编辑 `.env` 填入您的配置：
```env
TELEGRAM_API_ID=your_api_id
TELEGRAM_API_HASH=your_api_hash
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
TELEGRAM_CHANNEL_ID=-100xxxxxxxxxx
JWT_SECRET=random-32-character-string-here
JWT_REFRESH_SECRET=another-random-32-char-string
```

### 5. 生成 Telegram 会话

```bash
cd backend
npx ts-node --esm src/generate-session.ts
```

按提示使用 Telegram 账号登录。会话将自动保存到 `.telegram-session` 文件。

### 6. 初始化数据库

```bash
npm run db:migrate
```

### 7. 构建并运行

```bash
# 在项目根目录
npm run build
npm start
```

应用将在 **http://localhost:38000** 运行

## 开发模式

热重载开发：

```bash
# 终端 1 - 后端
cd backend && npm run dev

# 终端 2 - 前端
cd frontend && npm run dev
```

- 后端: http://localhost:38000
- 前端: http://localhost:5173

## 环境变量

### 后端 (.env)

| 变量 | 说明 | 必填 |
|------|------|------|
| `DATABASE_URL` | SQLite 路径（默认：`file:./dev.db`） | 否 |
| `TELEGRAM_API_ID` | 从 my.telegram.org 获取 | 是 |
| `TELEGRAM_API_HASH` | 从 my.telegram.org 获取 | 是 |
| `TELEGRAM_BOT_TOKEN` | 从 @BotFather 获取 | 是 |
| `TELEGRAM_CHANNEL_ID` | 私有频道 ID | 是 |
| `JWT_SECRET` | 访问令牌密钥（32+ 字符） | 是 |
| `JWT_REFRESH_SECRET` | 刷新令牌密钥（32+ 字符） | 是 |
| `PORT` | 服务器端口（默认：38000） | 否 |

## 管理员面板

首个注册用户自动成为管理员。访问 `/admin`：

- **设置**：上传方式、分块大小、最大文件大小
- **用户**：管理用户、更改角色、删除账号
- **统计**：总用户数、文件数、已用存储

## 生产部署

### 方式 1：直接部署（推荐单服务器）

```bash
# 构建
npm run build

# 设置生产环境
export NODE_ENV=production

# 启动服务
npm start
```

### 方式 2：使用 PM2

```bash
npm install -g pm2

# 构建
npm run build

# 使用 PM2 启动
cd backend
pm2 start dist/index.js --name telegram-storage

# 保存并设置开机启动
pm2 save
pm2 startup
```

### 方式 3：使用 Docker

```bash
docker build -t telegram-storage .
docker run -d -p 38000:38000 --env-file backend/.env telegram-storage
```

## 文件大小限制

| 功能 | 限制 |
|------|------|
| MTProto 单文件 | 2 GB |
| 分块上传（可配置） | 无限制* |
| 默认分块大小 | 1.5 GB |

*受上传期间可用磁盘空间限制

## 故障排除

### "Session expired" 错误
重新生成会话字符串：
```bash
cd backend
npx ts-node --esm src/generate-session.ts
```

### 大文件上传失败
- 检查 nginx 的 `client_max_body_size`
- 增加超时设置
- 在管理设置中使用分块上传模式

### 数据库锁定
停止所有实例并运行：
```bash
cd backend
rm prisma/dev.db-journal
```

## 许可证

MIT License - 详见 [LICENSE](LICENSE)

## 致谢

- [gramjs](https://github.com/gram-js/gramjs) - Telegram MTProto 库
- [Fastify](https://www.fastify.io/) - Web 框架
- [Prisma](https://www.prisma.io/) - 数据库 ORM
