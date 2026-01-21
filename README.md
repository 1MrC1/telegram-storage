# Telegram Storage

English | [简体中文](README.zh-CN.md)

A file storage system that uses Telegram as the storage backend. Upload files through a web interface and store them in a private Telegram channel with support for files up to 2GB.

> **⚠️ Disclaimer**
>
> This project is for **educational and learning purposes only**. Using Telegram as a file storage backend may violate [Telegram's Terms of Service](https://telegram.org/tos). Excessive or automated use of the Telegram API can result in:
> - Temporary or permanent ban of your Telegram account
> - Revocation of your bot token
> - Restriction of your API credentials
>
> **Use at your own risk.** The authors are not responsible for any account restrictions, data loss, or other consequences resulting from the use of this software.

## Demo

See [demo videos](https://github.com/1MrC1/telegram-storage/issues/1)

## Features

- **Unlimited Storage**: Store files in Telegram's cloud (up to 2GB per file)
- **Single Server Deployment**: Backend serves both API and frontend
- **Web Interface**: Modern React dashboard with drag-and-drop upload
- **Folder Organization**: Create folders to organize your files
- **File Management**: Rename, move, delete, and download files
- **Dual Progress Tracking**: See upload progress to server and Telegram separately
- **Mobile Responsive**: Works on desktop, tablet, and mobile
- **Multi-User Support**: User registration with admin panel
- **Drag & Drop**: Drag files to upload or move between folders

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Single Server                          │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                    Fastify                           │   │
│  │  ┌──────────────┐    ┌──────────────────────────┐   │   │
│  │  │  API Routes  │    │  Static Files (React)    │   │   │
│  │  │   /api/*     │    │  /* (SPA fallback)       │   │   │
│  │  └──────────────┘    └──────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────┘   │
│                           │                                 │
│                    ┌──────┴──────┐                         │
│                    │   SQLite    │                         │
│                    │  (Metadata) │                         │
│                    └─────────────┘                         │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
                ┌─────────────────────┐
                │  Telegram Channel   │
                │   (File Storage)    │
                └─────────────────────┘
```

## Tech Stack

### Backend
- Node.js + TypeScript
- Fastify (web framework)
- Prisma (database ORM)
- gramjs (Telegram MTProto API)
- SQLite (metadata storage)

### Frontend
- React 18 + TypeScript
- Vite (build tool)
- Tailwind CSS (styling)
- TanStack Query (data fetching)
- Zustand (state management)

## Prerequisites

- Node.js 18+ (20+ recommended)
- A Telegram account
- Telegram API credentials (API ID and API Hash)

## Quick Start

### 1. Clone and install

```bash
git clone https://github.com/yourusername/telegram-storage.git
cd telegram-storage

# Install all dependencies
npm run install:all
```

### 2. Get Telegram API credentials

1. Go to [https://my.telegram.org](https://my.telegram.org)
2. Log in with your phone number
3. Go to "API development tools"
4. Create a new application
5. Note your `api_id` and `api_hash`

### 3. Create a Telegram bot and channel

1. Create a bot via [@BotFather](https://t.me/BotFather) and save the token
2. Create a new private channel in Telegram
3. Add your bot as an **administrator** to the channel
4. Get the channel ID by forwarding a message to [@userinfobot](https://t.me/userinfobot)
5. The ID starts with `-100`

### 4. Configure environment

```bash
cd backend
cp .env.example .env
```

Edit `.env` with your values:
```env
TELEGRAM_API_ID=your_api_id
TELEGRAM_API_HASH=your_api_hash
TELEGRAM_BOT_TOKEN=your_bot_token_from_botfather
TELEGRAM_CHANNEL_ID=-100xxxxxxxxxx
JWT_SECRET=random-32-character-string-here
JWT_REFRESH_SECRET=another-random-32-char-string
```

### 5. Generate Telegram session

```bash
cd backend
npx ts-node --esm src/generate-session.ts
```

Follow the prompts to log in with your Telegram account. The session will be saved to `.telegram-session` file automatically.

### 6. Initialize database

```bash
npm run db:migrate
```

### 7. Build and run

```bash
# From project root
npm run build
npm start
```

The application will be available at **http://localhost:38000**

## Development Mode

For development with hot-reload:

```bash
# Terminal 1 - Backend
cd backend && npm run dev

# Terminal 2 - Frontend
cd frontend && npm run dev
```

- Backend: http://localhost:38000
- Frontend: http://localhost:5173

## Environment Variables

### Backend (.env)

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | SQLite path (default: `file:./dev.db`) | No |
| `TELEGRAM_API_ID` | From my.telegram.org | Yes |
| `TELEGRAM_API_HASH` | From my.telegram.org | Yes |
| `TELEGRAM_BOT_TOKEN` | From @BotFather | Yes |
| `TELEGRAM_CHANNEL_ID` | Private channel ID | Yes |
| `JWT_SECRET` | Access token secret (32+ chars) | Yes |
| `JWT_REFRESH_SECRET` | Refresh token secret (32+ chars) | Yes |
| `PORT` | Server port (default: 38000) | No |

## Admin Panel

The first registered user automatically becomes admin. Access at `/admin`:

- **Settings**: Upload method, chunk size, max file size
- **Users**: Manage users, change roles, delete accounts
- **Statistics**: Total users, files, storage used

## Production Deployment

### Option 1: Direct (Recommended for single server)

```bash
# Build everything
npm run build

# Set production environment
export NODE_ENV=production

# Start server
npm start
```

### Option 2: With PM2

```bash
npm install -g pm2

# Build
npm run build

# Start with PM2
cd backend
pm2 start dist/index.js --name telegram-storage

# Save and enable startup
pm2 save
pm2 startup
```

### Option 3: With Docker

```dockerfile
# Dockerfile
FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY backend/package*.json ./backend/
COPY frontend/package*.json ./frontend/

# Install dependencies
RUN npm run install:all

# Copy source
COPY . .

# Build
RUN npm run build

# Run database migrations
RUN cd backend && npx prisma migrate deploy

EXPOSE 38000

CMD ["npm", "start"]
```

```bash
docker build -t telegram-storage .
docker run -d -p 38000:38000 --env-file backend/.env telegram-storage
```

### Reverse Proxy (nginx)

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:38000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_cache_bypass $http_upgrade;

        # For large file uploads
        client_max_body_size 2G;
        proxy_read_timeout 600s;
    }
}
```

## API Reference

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/refresh` | Refresh access token |
| GET | `/api/auth/me` | Get current user |

### Files
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/files` | List files |
| POST | `/api/files/upload` | Upload file |
| GET | `/api/files/:id/download` | Download file |
| PUT | `/api/files/:id` | Update file |
| DELETE | `/api/files/:id` | Delete file |

### Folders
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/folders` | List folders |
| POST | `/api/folders` | Create folder |
| PUT | `/api/folders/:id` | Update folder |
| DELETE | `/api/folders/:id` | Delete folder |

### Admin (requires admin role)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/settings` | Get settings |
| PUT | `/api/admin/settings` | Update settings |
| GET | `/api/admin/users` | List all users |
| PUT | `/api/admin/users/:id/role` | Change user role |
| DELETE | `/api/admin/users/:id` | Delete user |
| GET | `/api/admin/stats` | Get statistics |

## File Size Limits

| Feature | Limit |
|---------|-------|
| MTProto single file | 2 GB |
| Chunked upload (configurable) | Unlimited* |
| Default chunk size | 1.5 GB |

*Limited by available disk space during upload

## Troubleshooting

### "Session expired" error
Regenerate the session string:
```bash
cd backend
npx ts-node --esm src/generate-session.ts
```

### Large file upload fails
- Check `client_max_body_size` in nginx
- Increase timeout settings
- Use chunked upload mode in admin settings

### Database locked
Stop all instances and run:
```bash
cd backend
rm prisma/dev.db-journal
```

## License

MIT License - see [LICENSE](LICENSE)

## Contributing

Pull requests welcome! Please read the contributing guidelines first.

## Acknowledgments

- [gramjs](https://github.com/gram-js/gramjs) - Telegram MTProto library
- [Fastify](https://www.fastify.io/) - Web framework
- [Prisma](https://www.prisma.io/) - Database ORM
