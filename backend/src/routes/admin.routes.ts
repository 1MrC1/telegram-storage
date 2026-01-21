import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { adminMiddleware } from '../middleware/admin.js';
import { settingsService } from '../services/settings.service.js';

const updateSettingsSchema = z.object({
  uploadMethod: z.enum(['auto', 'simple', 'chunked']).optional(),
  chunkSize: z.number().min(1024 * 1024).optional(), // Min 1MB
  maxFileSize: z.number().min(1024 * 1024).optional(), // Min 1MB
});

const updateUserRoleSchema = z.object({
  role: z.enum(['ADMIN', 'USER']),
});

export async function adminRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', adminMiddleware);

  // Get settings
  fastify.get('/settings', async (_request: FastifyRequest, reply: FastifyReply) => {
    const settings = await settingsService.getSettings();
    return reply.send({
      settings: {
        uploadMethod: settings.uploadMethod,
        chunkSize: settings.chunkSize.toString(),
        maxFileSize: settings.maxFileSize.toString(),
      },
    });
  });

  // Update settings
  fastify.put(
    '/settings',
    async (
      request: FastifyRequest<{ Body: z.infer<typeof updateSettingsSchema> }>,
      reply: FastifyReply
    ) => {
      const result = updateSettingsSchema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({ error: 'Invalid input', details: result.error.errors });
      }

      const settings = await settingsService.updateSettings(result.data);
      return reply.send({
        settings: {
          uploadMethod: settings.uploadMethod,
          chunkSize: settings.chunkSize.toString(),
          maxFileSize: settings.maxFileSize.toString(),
        },
      });
    }
  );

  // List all users
  fastify.get('/users', async (_request: FastifyRequest, reply: FastifyReply) => {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        email: true,
        role: true,
        createdAt: true,
        _count: {
          select: { files: true, folders: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({
      users: users.map((u) => ({
        id: u.id,
        email: u.email,
        role: u.role,
        createdAt: u.createdAt,
        fileCount: u._count.files,
        folderCount: u._count.folders,
      })),
    });
  });

  // Update user role
  fastify.put(
    '/users/:id/role',
    async (
      request: FastifyRequest<{
        Params: { id: string };
        Body: z.infer<typeof updateUserRoleSchema>;
      }>,
      reply: FastifyReply
    ) => {
      const { id } = request.params;
      const result = updateUserRoleSchema.safeParse(request.body);

      if (!result.success) {
        return reply.status(400).send({ error: 'Invalid input', details: result.error.errors });
      }

      // Prevent demoting yourself
      if (id === request.user.userId && result.data.role !== 'ADMIN') {
        return reply.status(400).send({ error: 'Cannot demote yourself' });
      }

      const user = await prisma.user.update({
        where: { id },
        data: { role: result.data.role },
        select: {
          id: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });

      return reply.send({ user });
    }
  );

  // Delete user
  fastify.delete(
    '/users/:id',
    async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const { id } = request.params;

      // Prevent deleting yourself
      if (id === request.user.userId) {
        return reply.status(400).send({ error: 'Cannot delete yourself' });
      }

      await prisma.user.delete({ where: { id } });
      return reply.send({ success: true });
    }
  );

  // Get storage stats
  fastify.get('/stats', async (_request: FastifyRequest, reply: FastifyReply) => {
    const [userCount, fileCount, totalSize] = await Promise.all([
      prisma.user.count(),
      prisma.file.count({ where: { uploadStatus: 'COMPLETED' } }),
      prisma.file.aggregate({
        where: { uploadStatus: 'COMPLETED' },
        _sum: { size: true },
      }),
    ]);

    return reply.send({
      stats: {
        userCount,
        fileCount,
        totalSize: (totalSize._sum.size || BigInt(0)).toString(),
      },
    });
  });
}
