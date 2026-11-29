import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middlewares/auth.js'

// Lembretes internos: atendimentos de hoje (a partir de agora) e de amanhã que ainda
// estão AGENDADOS, ou seja, sem a confirmação manual do psicólogo.
// O psicólogo vê apenas os próprios; administrador e atendente veem todos.
export function createRemindersRouter() {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const now = new Date()
    const startOfTomorrow = new Date(now)
    startOfTomorrow.setHours(0, 0, 0, 0)
    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1)
    const endOfTomorrow = new Date(startOfTomorrow)
    endOfTomorrow.setDate(endOfTomorrow.getDate() + 1)

    const items = await prisma.appointment.findMany({
      where: {
        status: 'AGENDADO',
        startsAt: { gte: now, lt: endOfTomorrow },
        ...(req.user!.role === 'PSICOLOGO' && { psychologist: { userId: req.user!.id } }),
      },
      select: {
        id: true,
        startsAt: true,
        endsAt: true,
        patient: { select: { name: true } },
        psychologist: { select: { user: { select: { name: true } } } },
      },
      orderBy: { startsAt: 'asc' },
      take: 100,
    })

    const today = items.filter((item) => item.startsAt < startOfTomorrow).length
    res.json({ items, today, tomorrow: items.length - today, total: items.length })
  })

  return router
}
