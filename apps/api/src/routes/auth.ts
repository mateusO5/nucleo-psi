import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { env } from '../config/env.js'
import { audit } from '../lib/audit.js'
import { prisma } from '../lib/prisma.js'
import { COOKIE_NAME, requireAuth, signToken } from '../middlewares/auth.js'
import { HttpError } from '../middlewares/error-handler.js'

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
})

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(72),
})

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
} as const

export function createAuthRouter() {
  const router = Router()

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    handler: (_req, _res, next) =>
      next(new HttpError(429, 'TOO_MANY_REQUESTS', 'Muitas tentativas. Tente novamente mais tarde')),
  })

  router.post('/login', loginLimiter, async (req, res) => {
    const { email, password } = loginSchema.parse(req.body)

    const user = await prisma.user.findUnique({ where: { email } })
    const passwordOk = user ? await bcrypt.compare(password, user.passwordHash) : false
    if (!user || !passwordOk) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos')
    }
    if (user.status !== 'ATIVO') {
      throw new HttpError(403, 'USER_NOT_ACTIVE', 'Usuário inativo ou bloqueado')
    }

    res.cookie(COOKIE_NAME, signToken(user.id), { ...cookieOptions, maxAge: 8 * 60 * 60 * 1000 })
    await audit({ userId: user.id, action: 'LOGIN', entity: 'User', entityId: user.id })
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } })
  })

  router.post('/logout', requireAuth, async (req, res) => {
    res.clearCookie(COOKIE_NAME, cookieOptions)
    await audit({ userId: req.user!.id, action: 'LOGOUT', entity: 'User', entityId: req.user!.id })
    res.status(204).end()
  })

  // O próprio usuário troca a senha informando a atual. A nova senha é guardada apenas como hash.
  router.post('/change-password', requireAuth, async (req, res) => {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body)

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } })
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw new HttpError(400, 'INVALID_CURRENT_PASSWORD', 'Senha atual incorreta')
    }
    if (currentPassword === newPassword) {
      throw new HttpError(400, 'SAME_PASSWORD', 'A nova senha deve ser diferente da atual')
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(newPassword, 10) },
    })
    await audit({ userId: user.id, action: 'PASSWORD_CHANGE', entity: 'User', entityId: user.id })
    res.status(204).end()
  })

  router.get('/me', requireAuth, (req, res) => {
    res.json({ user: req.user })
  })

  return router
}
