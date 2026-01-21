import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { telegramService } from '../services/telegram.service.js';
import { progressService } from '../services/progress.service.js';
import { config } from '../config/index.js';

const listFilesSchema = z.object({
  folderId: z.string().optional(),
  search: z.string().optional(),
});

const updateFileSchema = z.object({
  name: z.string().optional(),
  folderId: z.string().nullable().optional(),
});

export async function listFiles(
  request: FastifyRequest<{ Querystring: z.infer<typeof listFilesSchema> }>,
  reply: FastifyReply
) {
  const { folderId, search } = request.query;

  const files = await prisma.file.findMany({
    where: {
      userId: request.user.userId,
      uploadStatus: 'COMPLETED',
      ...(folderId ? { folderId } : {}),
      ...(search ? { name: { contains: search } } : {}),
    },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      mimeType: true,
      size: true,
      folderId: true,
      isChunked: true,
      createdAt: true,
    },
  });

  const formattedFiles = files.map((f) => ({
    ...f,
    size: f.size.toString(),
  }));

  return reply.send({ files: formattedFiles });
}

export async function uploadFile(request: FastifyRequest, reply: FastifyReply) {
  const data = await request.file();

  if (!data) {
    return reply.status(400).send({ error: 'No file uploaded' });
  }

  const buffer = await data.toBuffer();
  const filename = data.filename;
  const mimeType = data.mimetype;
  const size = buffer.length;

  if (size > config.upload.chunkSize) {
    return reply.status(400).send({
      error: 'File too large for simple upload. Use chunked upload.',
      maxSize: config.upload.chunkSize,
    });
  }

  const folderId = (data.fields.folderId as { value?: string })?.value || null;

  const file = await prisma.file.create({
    data: {
      name: filename,
      mimeType,
      size: BigInt(size),
      userId: request.user.userId,
      folderId,
      isChunked: false,
      uploadStatus: 'UPLOADING',
    },
  });

  // Server upload complete
  progressService.complete(file.id, 'server');

  // Return immediately so frontend can subscribe to progress
  // Upload to Telegram asynchronously
  reply.status(202).send({
    uploadId: file.id,
    status: 'uploading',
    message: 'File received, uploading to storage...',
  });

  // Async upload to Telegram (after response is sent)
  setImmediate(async () => {
    try {
      const { messageId, fileId } = await telegramService.uploadFile(
        buffer,
        `${file.id}_${filename}`,
        file.id
      );

      await prisma.fileChunk.create({
        data: {
          fileId: file.id,
          chunkIndex: 0,
          telegramMsgId: messageId,
          telegramFileId: fileId,
        },
      });

      await prisma.file.update({
        where: { id: file.id },
        data: { uploadStatus: 'COMPLETED' },
      });

      // Signal completion via progress service
      progressService.complete(file.id, 'telegram');

      // Cleanup after a delay
      setTimeout(() => progressService.cleanup(file.id), 5000);
    } catch (error) {
      console.error('Telegram upload failed:', error);
      progressService.error(file.id, 'telegram', String(error));
      await prisma.file.delete({ where: { id: file.id } }).catch(() => {});
    }
  });
}

export async function initChunkedUpload(
  request: FastifyRequest<{
    Body: { filename: string; mimeType: string; size: number; totalChunks: number; folderId?: string };
  }>,
  reply: FastifyReply
) {
  const { filename, mimeType, size, totalChunks, folderId } = request.body;

  if (size > config.upload.maxFileSize) {
    return reply.status(400).send({
      error: 'File too large',
      maxSize: config.upload.maxFileSize,
    });
  }

  const file = await prisma.file.create({
    data: {
      name: filename,
      mimeType,
      size: BigInt(size),
      userId: request.user.userId,
      folderId: folderId || null,
      isChunked: true,
      uploadStatus: 'UPLOADING',
    },
  });

  await prisma.uploadSession.create({
    data: {
      fileId: file.id,
      totalChunks,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    },
  });

  return reply.status(201).send({
    uploadId: file.id,
    totalChunks,
  });
}

export async function uploadChunk(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const { id: uploadId } = request.params;

  // Parse multipart - iterate through all parts
  let chunkIndex = 0;
  let buffer: Buffer | null = null;

  const parts = request.parts();
  for await (const part of parts) {
    if (part.type === 'field' && part.fieldname === 'chunkIndex') {
      chunkIndex = parseInt(part.value as string, 10);
    } else if (part.type === 'file') {
      buffer = await part.toBuffer();
    }
  }

  if (!buffer) {
    return reply.status(400).send({ error: 'No chunk data' });
  }

  console.log(`Uploading chunk ${chunkIndex + 1} for file ${uploadId}`);

  const session = await prisma.uploadSession.findUnique({
    where: { fileId: uploadId },
  });

  if (!session) {
    return reply.status(404).send({ error: 'Upload session not found' });
  }

  const file = await prisma.file.findUnique({ where: { id: uploadId } });

  if (!file || file.userId !== request.user.userId) {
    return reply.status(404).send({ error: 'File not found' });
  }

  // Server received chunk, now uploading to telegram
  progressService.complete(uploadId, 'server');

  try {
    const { messageId, telegramFileId } = await telegramService.uploadChunk(
      buffer,
      uploadId,
      chunkIndex,
      session.totalChunks,
      uploadId
    );

    await prisma.fileChunk.create({
      data: {
        fileId: uploadId,
        chunkIndex,
        telegramMsgId: messageId,
        telegramFileId,
      },
    });

    await prisma.uploadSession.update({
      where: { fileId: uploadId },
      data: { uploadedChunks: { increment: 1 } },
    });

    return reply.send({
      chunkIndex,
      uploaded: session.uploadedChunks + 1,
      total: session.totalChunks,
    });
  } catch (error) {
    progressService.error(uploadId, 'telegram', String(error));
    console.error('Chunk upload failed:', error);
    return reply.status(500).send({ error: 'Failed to upload chunk' });
  }
}

export async function completeUpload(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const { id: uploadId } = request.params;

  const session = await prisma.uploadSession.findUnique({
    where: { fileId: uploadId },
  });

  if (!session) {
    return reply.status(404).send({ error: 'Upload session not found' });
  }

  const file = await prisma.file.findUnique({ where: { id: uploadId } });

  if (!file || file.userId !== request.user.userId) {
    return reply.status(404).send({ error: 'File not found' });
  }

  const chunks = await prisma.fileChunk.count({ where: { fileId: uploadId } });

  if (chunks !== session.totalChunks) {
    return reply.status(400).send({
      error: 'Not all chunks uploaded',
      uploaded: chunks,
      expected: session.totalChunks,
    });
  }

  await prisma.file.update({
    where: { id: uploadId },
    data: { uploadStatus: 'COMPLETED' },
  });

  await prisma.uploadSession.delete({ where: { fileId: uploadId } });

  return reply.send({
    file: {
      id: file.id,
      name: file.name,
      mimeType: file.mimeType,
      size: file.size.toString(),
      folderId: file.folderId,
      isChunked: file.isChunked,
      createdAt: file.createdAt,
    },
  });
}

export async function downloadFile(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const { id } = request.params;
  console.log(`Download request for file ${id}`);

  try {
    const file = await prisma.file.findUnique({
      where: { id },
      include: { chunks: { orderBy: { chunkIndex: 'asc' } } },
    });

    console.log(`File found:`, file ? { id: file.id, name: file.name, chunks: file.chunks.length, status: file.uploadStatus } : 'null');

    if (!file || file.userId !== request.user.userId) {
      console.log(`File not found or wrong user`);
      return reply.status(404).send({ error: 'File not found' });
    }

    if (file.uploadStatus !== 'COMPLETED') {
      console.log(`File upload not completed: ${file.uploadStatus}`);
      return reply.status(400).send({ error: 'File upload not completed' });
    }

    if (file.chunks.length === 0) {
      console.error(`No chunks found for file ${id}`);
      return reply.status(500).send({ error: 'No chunks found for this file' });
    }

    console.log(`Downloading file ${id} with ${file.chunks.length} chunks`);

    const buffers: Buffer[] = [];

    for (const chunk of file.chunks) {
      console.log(`Downloading chunk ${chunk.chunkIndex + 1} (telegramFileId: ${chunk.telegramFileId})`);
      const buffer = await telegramService.downloadFile(chunk.telegramFileId);
      buffers.push(buffer);
    }

    const fullBuffer = Buffer.concat(buffers);

    reply.header('Content-Type', file.mimeType);
    reply.header('Content-Disposition', `attachment; filename="${file.name}"`);
    reply.header('Content-Length', fullBuffer.length);

    return reply.send(fullBuffer);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Download failed:', error);
    return reply.status(500).send({ error: 'Failed to download file', details: errorMessage });
  }
}

// Initiate download with progress tracking
export async function initDownload(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const { id } = request.params;
  const downloadId = `${id}-${Date.now()}`;

  try {
    const file = await prisma.file.findUnique({
      where: { id },
      include: { chunks: { orderBy: { chunkIndex: 'asc' } } },
    });

    if (!file || file.userId !== request.user.userId) {
      return reply.status(404).send({ error: 'File not found' });
    }

    if (file.uploadStatus !== 'COMPLETED') {
      return reply.status(400).send({ error: 'File upload not completed' });
    }

    if (file.chunks.length === 0) {
      return reply.status(500).send({ error: 'No chunks found for this file' });
    }

    // Initialize download progress
    progressService.initDownload(
      downloadId,
      file.id,
      file.name,
      file.size.toString(),
      file.chunks.length
    );

    // Return immediately, start download in background
    reply.status(202).send({
      downloadId,
      fileId: file.id,
      fileName: file.name,
      fileSize: file.size.toString(),
      totalChunks: file.chunks.length,
    });

    // Download chunks asynchronously - delay to allow SSE connection
    setTimeout(async () => {
      try {
        const buffers: Buffer[] = [];
        let bytesDownloaded = 0;

        for (let i = 0; i < file.chunks.length; i++) {
          const chunk = file.chunks[i];
          const chunkStartBytes = bytesDownloaded;
          progressService.updateDownloadProgress(downloadId, i + 1, bytesDownloaded);

          const buffer = await telegramService.downloadFile(chunk.telegramFileId, (downloaded, total) => {
            const currentBytes = chunkStartBytes + downloaded;
            progressService.updateDownloadProgress(downloadId, i + 1, currentBytes);
          });
          buffers.push(buffer);
          bytesDownloaded += buffer.length;

          progressService.updateDownloadProgress(downloadId, i + 1, bytesDownloaded);
        }

        // Assembling
        progressService.setDownloadAssembling(downloadId);
        const fullBuffer = Buffer.concat(buffers);

        // Ready for download
        progressService.setDownloadReady(downloadId, fullBuffer);

        // Cleanup after 5 minutes
        setTimeout(() => progressService.cleanupDownload(downloadId), 5 * 60 * 1000);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        progressService.downloadError(downloadId, errorMessage);
      }
    }, 100); // 100ms delay to allow SSE connection to establish
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return reply.status(500).send({ error: 'Failed to initiate download', details: errorMessage });
  }
}

// Get the download buffer once ready
export async function getDownloadBuffer(
  request: FastifyRequest<{ Params: { downloadId: string } }>,
  reply: FastifyReply
) {
  const { downloadId } = request.params;

  const progress = progressService.getDownloadProgress(downloadId);
  if (!progress) {
    return reply.status(404).send({ error: 'Download not found' });
  }

  if (progress.status !== 'ready') {
    return reply.status(400).send({ error: 'Download not ready', status: progress.status });
  }

  const buffer = progressService.getDownloadBuffer(downloadId);
  if (!buffer) {
    return reply.status(500).send({ error: 'Buffer not found' });
  }

  // Get file info from database
  const file = await prisma.file.findUnique({ where: { id: progress.fileId } });
  if (!file) {
    return reply.status(404).send({ error: 'File not found' });
  }

  reply.header('Content-Type', file.mimeType);
  reply.header('Content-Disposition', `attachment; filename="${file.name}"`);
  reply.header('Content-Length', buffer.length);

  // Cleanup after sending
  setImmediate(() => progressService.cleanupDownload(downloadId));

  return reply.send(buffer);
}

export async function deleteFile(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const { id } = request.params;

  const file = await prisma.file.findUnique({
    where: { id },
    include: { chunks: true },
  });

  if (!file || file.userId !== request.user.userId) {
    return reply.status(404).send({ error: 'File not found' });
  }

  for (const chunk of file.chunks) {
    await telegramService.deleteMessage(chunk.telegramMsgId);
  }

  await prisma.file.delete({ where: { id } });

  return reply.send({ success: true });
}

export async function updateFile(
  request: FastifyRequest<{
    Params: { id: string };
    Body: z.infer<typeof updateFileSchema>;
  }>,
  reply: FastifyReply
) {
  const { id } = request.params;
  const result = updateFileSchema.safeParse(request.body);

  if (!result.success) {
    return reply.status(400).send({ error: 'Invalid input', details: result.error.errors });
  }

  const file = await prisma.file.findUnique({ where: { id } });

  if (!file || file.userId !== request.user.userId) {
    return reply.status(404).send({ error: 'File not found' });
  }

  const updated = await prisma.file.update({
    where: { id },
    data: result.data,
    select: {
      id: true,
      name: true,
      mimeType: true,
      size: true,
      folderId: true,
      createdAt: true,
    },
  });

  return reply.send({
    file: { ...updated, size: updated.size.toString() },
  });
}
