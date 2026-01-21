import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../config/database.js';

export async function adminMiddleware(request: FastifyRequest, reply: FastifyReply) {
  try {
    await request.jwtVerify();

    const user = await prisma.user.findUnique({
      where: { id: request.user.userId },
      select: { role: true },
    });

    if (!user || user.role !== 'ADMIN') {
      return reply.status(403).send({ error: 'Admin access required' });
    }
  } catch {
    return reply.status(401).send({ error: 'Unauthorized' });
  }
}
