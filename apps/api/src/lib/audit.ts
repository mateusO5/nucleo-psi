import type { Prisma } from '@prisma/client'
import { prisma } from './prisma.js'

type AuditEntry = {
  userId?: number | null
  action: string
  entity: string
  entityId?: number | null
  details?: Prisma.InputJsonValue
}

// Registra uma operação relevante com o usuário responsável.
export async function audit(entry: AuditEntry) {
  await prisma.auditLog.create({ data: entry })
}
