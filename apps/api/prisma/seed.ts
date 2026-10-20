import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

// Idempotente: pode ser executado várias vezes sem duplicar registros.
async function createUser(name: string, email: string, role: 'ADMIN' | 'PSICOLOGO' | 'ATENDENTE') {
  const passwordHash = await bcrypt.hash('senha123', 10)
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, role, passwordHash },
  })
}

async function createPsychologist(name: string, email: string, crp: string, specialty: string) {
  const user = await createUser(name, email, 'PSICOLOGO')
  return prisma.psychologist.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id, crp, specialty },
  })
}

function at(daysFromNow: number, hour: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  date.setHours(hour, 0, 0, 0)
  return date
}

async function main() {
  await createUser('Administrador', 'admin@nucleopsi.com', 'ADMIN')
  await createUser('Atendente Demo', 'atendente@nucleopsi.com', 'ATENDENTE')

  const ana = await createPsychologist('Ana Souza', 'ana@nucleopsi.com', 'CRP 06/11111', 'Psicologia Clínica')
  const bruno = await createPsychologist('Bruno Lima', 'bruno@nucleopsi.com', 'CRP 06/22222', 'Neuropsicologia')

  if ((await prisma.patient.count()) > 0) return

  const patients = [
    { name: 'Carla Mendes', email: 'carla@example.com', psychologistId: ana.id },
    { name: 'Diego Alves', email: 'diego@example.com', psychologistId: ana.id },
    { name: 'Elisa Rocha', email: 'elisa@example.com', psychologistId: bruno.id },
  ]
  const [carla, diego, elisa] = await Promise.all(patients.map((data) => prisma.patient.create({ data })))

  await prisma.appointment.createMany({
    data: [
      { patientId: carla.id, psychologistId: ana.id, startsAt: at(1, 9), endsAt: at(1, 10) },
      { patientId: diego.id, psychologistId: ana.id, startsAt: at(1, 10), endsAt: at(1, 11), status: 'CONFIRMADO' },
      { patientId: elisa.id, psychologistId: bruno.id, startsAt: at(2, 14), endsAt: at(2, 15) },
    ],
  })
}

main()
  .then(() => console.log('Seed concluído'))
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
