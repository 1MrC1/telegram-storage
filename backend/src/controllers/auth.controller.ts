import { FastifyRequest, FastifyReply, FastifyInstance } from 'fastify';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { config } from '../config/index.js';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export async function register(
  request: FastifyRequest<{ Body: z.infer<typeof registerSchema> }>,
  reply: FastifyReply
) {
  const result = registerSchema.safeParse(request.body);

  if (!result.success) {
    return reply.status(400).send({ error: 'Invalid input', details: result.error.errors });
  }

  const { email, password } = result.data;

  const existingUser = await prisma.user.findUnique({ where: { email } });

  if (existingUser) {
    return reply.status(409).send({ error: 'Email already registered' });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  // First user becomes admin
  const userCount = await prisma.user.count();
  const role = userCount === 0 ? 'ADMIN' : 'USER';

  const user = await prisma.user.create({
    data: { email, passwordHash, role },
    select: { id: true, email: true, role: true, createdAt: true },
  });

  return reply.status(201).send({ user });
}

export async function login(
  this: FastifyInstance,
  request: FastifyRequest<{ Body: z.infer<typeof loginSchema> }>,
  reply: FastifyReply
) {
  const result = loginSchema.safeParse(request.body);

  if (!result.success) {
    return reply.status(400).send({ error: 'Invalid input', details: result.error.errors });
  }

  const { email, password } = result.data;

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    return reply.status(401).send({ error: 'Invalid credentials' });
  }

  const validPassword = await bcrypt.compare(password, user.passwordHash);

  if (!validPassword) {
    return reply.status(401).send({ error: 'Invalid credentials' });
  }

  const payload = { userId: user.id, email: user.email };

  const accessToken = this.jwt.sign(payload, { expiresIn: config.jwt.accessExpiresIn });
  const refreshToken = this.jwt.sign(payload, {
    expiresIn: config.jwt.refreshExpiresIn,
    key: config.jwt.refreshSecret,
  });

  return reply.send({
    accessToken,
    refreshToken,
    user: { id: user.id, email: user.email, role: user.role },
  });
}

export async function refresh(
  this: FastifyInstance,
  request: FastifyRequest<{ Body: { refreshToken: string } }>,
  reply: FastifyReply
) {
  const { refreshToken } = request.body;

  if (!refreshToken) {
    return reply.status(400).send({ error: 'Refresh token required' });
  }

  try {
    const decoded = this.jwt.verify<{ userId: string; email: string }>(refreshToken, {
      key: config.jwt.refreshSecret,
    });

    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });

    if (!user) {
      return reply.status(401).send({ error: 'User not found' });
    }

    const payload = { userId: user.id, email: user.email };

    const accessToken = this.jwt.sign(payload, { expiresIn: config.jwt.accessExpiresIn });
    const newRefreshToken = this.jwt.sign(payload, {
      expiresIn: config.jwt.refreshExpiresIn,
      key: config.jwt.refreshSecret,
    });

    return reply.send({ accessToken, refreshToken: newRefreshToken });
  } catch {
    return reply.status(401).send({ error: 'Invalid refresh token' });
  }
}

export async function getMe(request: FastifyRequest, reply: FastifyReply) {
  const user = await prisma.user.findUnique({
    where: { id: request.user.userId },
    select: { id: true, email: true, role: true, createdAt: true },
  });

  if (!user) {
    return reply.status(404).send({ error: 'User not found' });
  }

  return reply.send({ user });
}
