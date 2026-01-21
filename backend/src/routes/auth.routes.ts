import { FastifyInstance } from 'fastify';
import { register, login, refresh, getMe } from '../controllers/auth.controller.js';
import { authMiddleware } from '../middleware/auth.js';

export async function authRoutes(fastify: FastifyInstance) {
  fastify.post('/register', register);
  fastify.post('/login', login.bind(fastify));
  fastify.post('/refresh', refresh.bind(fastify));
  fastify.get('/me', { preHandler: authMiddleware }, getMe);
}
