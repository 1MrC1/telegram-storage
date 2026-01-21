import 'dotenv/config';

export const config = {
  port: parseInt(process.env.PORT || '38000', 10),
  database: {
    url: process.env.DATABASE_URL || 'file:./dev.db',
  },
  telegram: {
    apiId: parseInt(process.env.TELEGRAM_API_ID || '0', 10),
    apiHash: process.env.TELEGRAM_API_HASH || '',
    botToken: process.env.TELEGRAM_BOT_TOKEN || '',
    channelId: process.env.TELEGRAM_CHANNEL_ID || '',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change',
    accessExpiresIn: '15m',
    refreshExpiresIn: '7d',
  },
  upload: {
    maxFileSize: 4 * 1024 * 1024 * 1024, // 4GB max
    chunkSize: 1.5 * 1024 * 1024 * 1024, // 1.5GB chunks (MTProto supports up to 2GB)
  },
};
