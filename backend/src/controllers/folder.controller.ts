import { FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { prisma } from '../config/database.js';

const createFolderSchema = z.object({
  name: z.string().min(1).max(255),
  parentId: z.string().nullable().optional(),
});

const updateFolderSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  parentId: z.string().nullable().optional(),
});

export async function listFolders(request: FastifyRequest, reply: FastifyReply) {
  const folders = await prisma.folder.findMany({
    where: { userId: request.user.userId },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      parentId: true,
      createdAt: true,
      _count: { select: { files: true, children: true } },
    },
  });

  const foldersWithCount = folders.map((f) => ({
    id: f.id,
    name: f.name,
    parentId: f.parentId,
    createdAt: f.createdAt,
    fileCount: f._count.files,
    childCount: f._count.children,
  }));

  return reply.send({ folders: foldersWithCount });
}

export async function createFolder(
  request: FastifyRequest<{ Body: z.infer<typeof createFolderSchema> }>,
  reply: FastifyReply
) {
  const result = createFolderSchema.safeParse(request.body);

  if (!result.success) {
    return reply.status(400).send({ error: 'Invalid input', details: result.error.errors });
  }

  const { name, parentId } = result.data;

  if (parentId) {
    const parent = await prisma.folder.findUnique({ where: { id: parentId } });

    if (!parent || parent.userId !== request.user.userId) {
      return reply.status(404).send({ error: 'Parent folder not found' });
    }
  }

  const folder = await prisma.folder.create({
    data: {
      name,
      parentId: parentId || null,
      userId: request.user.userId,
    },
    select: {
      id: true,
      name: true,
      parentId: true,
      createdAt: true,
    },
  });

  return reply.status(201).send({ folder });
}

export async function updateFolder(
  request: FastifyRequest<{
    Params: { id: string };
    Body: z.infer<typeof updateFolderSchema>;
  }>,
  reply: FastifyReply
) {
  const { id } = request.params;
  const result = updateFolderSchema.safeParse(request.body);

  if (!result.success) {
    return reply.status(400).send({ error: 'Invalid input', details: result.error.errors });
  }

  const folder = await prisma.folder.findUnique({ where: { id } });

  if (!folder || folder.userId !== request.user.userId) {
    return reply.status(404).send({ error: 'Folder not found' });
  }

  const { name, parentId } = result.data;

  if (parentId !== undefined && parentId !== null) {
    if (parentId === id) {
      return reply.status(400).send({ error: 'Cannot move folder into itself' });
    }

    const parent = await prisma.folder.findUnique({ where: { id: parentId } });

    if (!parent || parent.userId !== request.user.userId) {
      return reply.status(404).send({ error: 'Parent folder not found' });
    }

    let current = parent;
    while (current.parentId) {
      if (current.parentId === id) {
        return reply.status(400).send({ error: 'Cannot move folder into its descendant' });
      }
      const nextParent = await prisma.folder.findUnique({ where: { id: current.parentId } });
      if (!nextParent) break;
      current = nextParent;
    }
  }

  const updated = await prisma.folder.update({
    where: { id },
    data: {
      ...(name !== undefined && { name }),
      ...(parentId !== undefined && { parentId }),
    },
    select: {
      id: true,
      name: true,
      parentId: true,
      createdAt: true,
    },
  });

  return reply.send({ folder: updated });
}

export async function deleteFolder(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const { id } = request.params;

  const folder = await prisma.folder.findUnique({
    where: { id },
    include: { children: true, files: true },
  });

  if (!folder || folder.userId !== request.user.userId) {
    return reply.status(404).send({ error: 'Folder not found' });
  }

  if (folder.children.length > 0 || folder.files.length > 0) {
    return reply.status(400).send({
      error: 'Folder is not empty. Delete or move contents first.',
      childFolders: folder.children.length,
      files: folder.files.length,
    });
  }

  await prisma.folder.delete({ where: { id } });

  return reply.send({ success: true });
}

export async function getFolder(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply
) {
  const { id } = request.params;

  const folder = await prisma.folder.findUnique({
    where: { id },
    include: {
      children: {
        select: { id: true, name: true, createdAt: true },
        orderBy: { name: 'asc' },
      },
      files: {
        where: { uploadStatus: 'COMPLETED' },
        select: {
          id: true,
          name: true,
          mimeType: true,
          size: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!folder || folder.userId !== request.user.userId) {
    return reply.status(404).send({ error: 'Folder not found' });
  }

  return reply.send({
    folder: {
      id: folder.id,
      name: folder.name,
      parentId: folder.parentId,
      createdAt: folder.createdAt,
    },
    children: folder.children,
    files: folder.files.map((f) => ({ ...f, size: f.size.toString() })),
  });
}
