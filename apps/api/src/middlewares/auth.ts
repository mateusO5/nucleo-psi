import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import type { Role } from '@prisma/client'
import { env } from '../config/env.js'
import { prisma } from '../lib/prisma.js'
import { HttpError } from './error-handler.js'

export type AuthUser = { id: number; name: string; email: string; role: Role }

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

export const COOKIE_NAME = 'token'

export function signToken(userId: number) {
  return jwt.sign({}, env.JWT_SECRET, { subject: String(userId), expiresIn: '8h' })
}

const unauthorized = () => new HttpError(401, 'UNAUTHORIZED', 'Não autenticado')

// Exige sessão válida e usuário ainda ativo (reconsultado a cada requisição).
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = req.cookies?.[COOKIE_NAME]
  if (!token) throw unauthorized()

  let userId: number
  try {
    userId = Number(jwt.verify(token, env.JWT_SECRET).sub)
  } catch {
    throw unauthorized()
  }

  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || user.status !== 'ATIVO') throw unauthorized()

  req.user = { id: user.id, name: user.name, email: user.email, role: user.role }
  next()
}

// Deve ser usado depois de requireAuth.
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Sem permissão para este recurso')
    }
    next()
  }
}
