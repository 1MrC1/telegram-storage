import { FastifyInstance } from 'fastify';
import {
  listFolders,
  createFolder,
  updateFolder,
  deleteFolder,
  getFolder,
} from '../controllers/folder.controller.js';
import { authMiddleware } from '../middleware/auth.js';

export async function folderRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', authMiddleware);

  fastify.get('/', listFolders);
  fastify.post('/', createFolder);
  fastify.get('/:id', getFolder);
  fastify.put('/:id', updateFolder);
  fastify.delete('/:id', deleteFolder);
}
