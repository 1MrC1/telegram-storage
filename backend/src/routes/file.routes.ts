import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import {
  listFiles,
  uploadFile,
  initChunkedUpload,
  uploadChunk,
  completeUpload,
  downloadFile,
  initDownload,
  getDownloadBuffer,
  deleteFile,
  updateFile,
} from '../controllers/file.controller.js';
import { authMiddleware } from '../middleware/auth.js';
import { progressService, DownloadProgress } from '../services/progress.service.js';
import { settingsService } from '../services/settings.service.js';

// SSE progress endpoint - registered separately without auth middleware
export async function fileProgressRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/upload/:id/progress',
    async (
      request: FastifyRequest<{ Params: { id: string }; Querystring: { token?: string } }>,
      reply: FastifyReply
    ) => {
      const { id: uploadId } = request.params;
      const { token } = request.query;

      // Verify token manually from query param
      if (!token) {
        return reply.status(401).send({ error: 'No token provided' });
      }

      try {
        // Set the authorization header so jwtVerify can find it
        request.headers.authorization = `Bearer ${token}`;
        await request.jwtVerify();
      } catch {
        return reply.status(401).send({ error: 'Invalid token' });
      }

      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });

      const sendEvent = (data: unknown) => {
        reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      // Send current progress if available
      const current = progressService.getProgress(uploadId);
      if (current.server) sendEvent(current.server);
      if (current.telegram) sendEvent(current.telegram);

      // Listen for progress updates
      const onProgress = (data: { uploadId: string }) => {
        if (data.uploadId === uploadId) {
          sendEvent(data);
        }
      };

      progressService.on('progress', onProgress);

      // Cleanup on close
      request.raw.on('close', () => {
        progressService.off('progress', onProgress);
      });
    }
  );

  // Download progress SSE endpoint
  fastify.get(
    '/download/:id/progress',
    async (
      request: FastifyRequest<{ Params: { id: string }; Querystring: { token?: string } }>,
      reply: FastifyReply
    ) => {
      const { id: downloadId } = request.params;
      const { token } = request.query;

      if (!token) {
        return reply.status(401).send({ error: 'No token provided' });
      }

      try {
        request.headers.authorization = `Bearer ${token}`;
        await request.jwtVerify();
      } catch {
        return reply.status(401).send({ error: 'Invalid token' });
      }

      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });

      const sendEvent = (data: unknown) => {
        reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      // Send current progress if available
      const current = progressService.getDownloadProgress(downloadId);
      if (current) sendEvent(current);

      // Listen for progress updates
      const onProgress = (data: DownloadProgress) => {
        if (data.downloadId === downloadId) {
          sendEvent(data);
        }
      };

      progressService.on('download-progress', onProgress);

      // Cleanup on close
      request.raw.on('close', () => {
        progressService.off('download-progress', onProgress);
      });
    }
  );
}

export async function fileRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authMiddleware);

  // Get upload settings (for frontend to determine upload method)
  fastify.get('/upload-settings', async (_request, reply) => {
    const settings = await settingsService.getSettings();
    return reply.send({
      uploadMethod: settings.uploadMethod,
      chunkSize: settings.chunkSize.toString(),
      maxFileSize: settings.maxFileSize.toString(),
    });
  });

  fastify.get('/', listFiles);
  fastify.post('/upload', uploadFile);
  fastify.post('/upload/init', initChunkedUpload);
  fastify.post('/upload/:id/chunk', uploadChunk);
  fastify.post('/upload/:id/complete', completeUpload);
  fastify.get('/:id/download', downloadFile);
  fastify.post('/:id/download/init', initDownload);
  fastify.get('/download/:downloadId/buffer', getDownloadBuffer);
  fastify.delete('/:id', deleteFile);
  fastify.put('/:id', updateFile);
}
