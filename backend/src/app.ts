import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync, readFileSync } from 'fs';
import { config } from './config/index.js';
import { authRoutes } from './routes/auth.routes.js';
import { fileRoutes, fileProgressRoutes } from './routes/file.routes.js';
import { folderRoutes } from './routes/folder.routes.js';
import { adminRoutes } from './routes/admin.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export async function buildApp() {
  const fastify = Fastify({
    logger: true,
  });

  // CORS - more restrictive in production
  await fastify.register(cors, {
    origin: process.env.NODE_ENV === 'production' ? false : true,
    credentials: true,
  });

  await fastify.register(jwt, {
    secret: config.jwt.secret,
  });

  await fastify.register(multipart, {
    limits: {
      fileSize: config.upload.chunkSize + 1024 * 1024,
    },
  });

  // Health check
  fastify.get('/health', async () => ({ status: 'ok' }));

  // API routes
  await fastify.register(authRoutes, { prefix: '/api/auth' });
  await fastify.register(fileProgressRoutes, { prefix: '/api/files' });
  await fastify.register(fileRoutes, { prefix: '/api/files' });
  await fastify.register(folderRoutes, { prefix: '/api/folders' });
  await fastify.register(adminRoutes, { prefix: '/api/admin' });

  // Serve frontend static files in production
  const frontendPath = join(__dirname, '../../frontend/dist');

  if (existsSync(frontendPath)) {
    const indexHtml = readFileSync(join(frontendPath, 'index.html'), 'utf-8');

    await fastify.register(fastifyStatic, {
      root: frontendPath,
      prefix: '/',
      decorateReply: false,
    });

    // SPA fallback - serve index.html for non-API routes
    fastify.setNotFoundHandler(async (request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.status(404).send({ error: 'Not found' });
      }
      return reply.type('text/html').send(indexHtml);
    });

    fastify.log.info(`Serving frontend from ${frontendPath}`);
  } else {
    fastify.log.warn(`Frontend not found at ${frontendPath}. Run 'npm run build' in frontend directory.`);
  }

  return fastify;
}
