import { PrismaClient, type AppointmentStatus, type PatientStatus } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function createUser(name: string, email: string, role: 'ADMIN' | 'PSICOLOGO' | 'ATENDENTE') {
  const passwordHash = await bcrypt.hash('senha123', 10)
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, role, passwordHash },
  })
}

async function createPsychologist(
  name: string,
  email: string,
  crp: string,
  specialty: string,
  phone: string,
  bio: string,
) {
  const user = await createUser(name, email, 'PSICOLOGO')
  return prisma.psychologist.upsert({
    where: { userId: user.id },
    update: { crp, specialty, phone, bio },
    create: { userId: user.id, crp, specialty, phone, bio },
  })
}

async function createPatient(data: {
  name: string
  email: string
  phone: string
  birthDate: string
  status: PatientStatus
  psychologistId: number
}) {
  const patientData = {
    name: data.name,
    email: data.email,
    phone: data.phone,
    birthDate: new Date(`${data.birthDate}T00:00:00.000Z`),
    status: data.status,
    psychologistId: data.psychologistId,
  }
  const existing = await prisma.patient.findFirst({ where: { email: data.email } })
  if (existing) {
    return prisma.patient.update({ where: { id: existing.id }, data: patientData })
  }
  return prisma.patient.create({ data: patientData })
}

function atBusinessDay(daysFromNow: number, hour: number) {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  let weekdaysAdded = 0

  while (weekdaysAdded < daysFromNow || date.getDay() === 0 || date.getDay() === 6) {
    date.setDate(date.getDate() + 1)
    if (date.getDay() !== 0 && date.getDay() !== 6) weekdaysAdded += 1
  }

  date.setHours(hour, 0, 0, 0)
  return date
}

async function createAppointment(
  patientId: number,
  psychologistId: number,
  daysFromNow: number,
  hour: number,
  status: AppointmentStatus,
  confirmedById?: number,
) {
  for (let dayOffset = daysFromNow; dayOffset < daysFromNow + 45; dayOffset += 1) {
    const startsAt = atBusinessDay(dayOffset, hour)
    const endsAt = new Date(startsAt.getTime() + 50 * 60 * 1000)
    const conflict = await prisma.appointment.findFirst({
      where: {
        psychologistId,
        status: { not: 'CANCELADO' },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      select: { id: true },
    })
    if (conflict) continue

    await prisma.appointment.create({
      data: {
        patientId,
        psychologistId,
        startsAt,
        endsAt,
        status,
        ...(confirmedById && { confirmedById, confirmedAt: new Date() }),
      },
    })
    return
  }

  throw new Error(`Não foi possível encontrar horário livre para o paciente ${patientId}`)
}

async function seedAppointments(
  patients: Array<{ id: number; status: PatientStatus; psychologistId: number }>,
  psychologistUserIds: Map<number, number>,
) {
  const slotsByPsychologist = new Map<number, number>()

  for (const [index, patient] of patients.entries()) {
    if (patient.status !== 'ATIVO') continue

    const existingCount = await prisma.appointment.count({ where: { patientId: patient.id } })
    if (existingCount >= 2) continue

    const slotIndex = slotsByPsychologist.get(patient.psychologistId) ?? 0
    slotsByPsychologist.set(patient.psychologistId, slotIndex + 1)
    const confirmingUserId = psychologistUserIds.get(patient.psychologistId)
    if (!confirmingUserId) {
      throw new Error(`Não foi possível encontrar o usuário do psicólogo ${patient.psychologistId}`)
    }
    const sessions = [
      {
        daysFromNow: slotIndex,
        hour: slotIndex % 2 === 0 ? 9 : 14,
        status: index % 2 === 0 ? 'AGENDADO' : 'CONFIRMADO',
      },
      {
        daysFromNow: slotIndex + 14,
        hour: slotIndex % 2 === 0 ? 14 : 9,
        status: index % 5 === 0 ? 'CANCELADO' : 'AGENDADO',
      },
    ] satisfies Array<{ daysFromNow: number; hour: number; status: AppointmentStatus }>

    for (const session of sessions.slice(existingCount)) {
      await createAppointment(
        patient.id,
        patient.psychologistId,
        session.daysFromNow,
        session.hour,
        session.status,
        session.status === 'CONFIRMADO' ? confirmingUserId : undefined,
      )
    }
  }
}

async function main() {
  await createUser('Administrador', 'admin@nucleopsi.com', 'ADMIN')
  await createUser('Atendente Demo', 'atendente@nucleopsi.com', 'ATENDENTE')

  const psychologists = await Promise.all([
    createPsychologist(
      'Ana Souza',
      'ana@nucleopsi.com',
      'CRP 06/11111',
      'Psicologia Clínica',
      '+55 (11) 00000-0001',
      'Atuação em psicoterapia para adultos, com foco em autoconhecimento, saúde emocional e desenvolvimento de estratégias para o cotidiano.',
    ),
    createPsychologist(
      'Bruno Lima',
      'bruno@nucleopsi.com',
      'CRP 06/22222',
      'Neuropsicologia',
      '+55 (11) 00000-0002',
      'Experiência em avaliação neuropsicológica e acompanhamento de pessoas em diferentes fases da vida, com atenção às necessidades individuais.',
    ),
    createPsychologist(
      'Camila Nogueira',
      'camila.nogueira.demo@example.com',
      'CRP 06/90001',
      'Terapia Cognitivo-Comportamental',
      '+55 (11) 00000-0003',
      'Atendimento psicológico para adultos, com abordagem cognitivo-comportamental e planejamento colaborativo dos objetivos terapêuticos.',
    ),
    createPsychologist(
      'Rafael Martins',
      'rafael.martins.demo@example.com',
      'CRP 06/90002',
      'Psicologia Infantil',
      '+55 (11) 00000-0004',
      'Atuação com crianças e orientação familiar, valorizando o desenvolvimento, a escuta e a colaboração com a rede de cuidado.',
    ),
    createPsychologist(
      'Mariana Costa',
      'mariana.costa.demo@example.com',
      'CRP 06/90003',
      'Psicologia Organizacional',
      '+55 (11) 00000-0005',
      'Trabalho com desenvolvimento profissional, relações no ambiente de trabalho e promoção de práticas organizacionais saudáveis.',
    ),
    createPsychologist(
      'Felipe Andrade',
      'felipe.andrade.demo@example.com',
      'CRP 06/90004',
      'Terapia de Casal e Família',
      '+55 (11) 00000-0006',
      'Atendimento a casais e famílias, com foco em comunicação, convivência e construção conjunta de acordos e recursos.',
    ),
    createPsychologist(
      'Larissa Ribeiro',
      'larissa.ribeiro.demo@example.com',
      'CRP 06/90005',
      'Psicologia Hospitalar',
      '+55 (11) 00000-0007',
      'Atuação em contextos de saúde, oferecendo acolhimento psicológico e suporte emocional a pacientes e familiares.',
    ),
    createPsychologist(
      'Eduardo Ferreira',
      'eduardo.ferreira.demo@example.com',
      'CRP 06/90006',
      'Psicologia do Esporte',
      '+55 (11) 00000-0008',
      'Acompanhamento psicológico de pessoas envolvidas com atividade física e esporte, com atenção ao bem-estar e à preparação mental.',
    ),
  ])
  const [ana, bruno, camila, rafael, mariana, felipe, larissa, eduardo] = psychologists

  const patientSeeds = [
    { name: 'Carla Mendes', email: 'carla@example.com', phone: '+55 (11) 00000-0101', birthDate: '1992-04-18', status: 'ATIVO', psychologistId: ana.id },
    { name: 'Diego Alves', email: 'diego@example.com', phone: '+55 (11) 00000-0102', birthDate: '1987-09-03', status: 'ATIVO', psychologistId: ana.id },
    { name: 'Elisa Rocha', email: 'elisa@example.com', phone: '+55 (11) 00000-0103', birthDate: '1998-12-21', status: 'ATIVO', psychologistId: bruno.id },
    { name: 'Marina Costa', email: 'marina.costa.demo@example.com', phone: '+55 (11) 00000-0104', birthDate: '1990-06-11', status: 'ATIVO', psychologistId: camila.id },
    { name: 'Pedro Henrique', email: 'pedro.henrique.demo@example.com', phone: '+55 (11) 00000-0105', birthDate: '1984-02-27', status: 'ATIVO', psychologistId: rafael.id },
    { name: 'Beatriz Almeida', email: 'beatriz.almeida.demo@example.com', phone: '+55 (11) 00000-0106', birthDate: '2014-08-09', status: 'ATIVO', psychologistId: rafael.id },
    { name: 'Lucas Carvalho', email: 'lucas.carvalho.demo@example.com', phone: '+55 (11) 00000-0107', birthDate: '1995-11-14', status: 'ATIVO', psychologistId: mariana.id },
    { name: 'Sofia Oliveira', email: 'sofia.oliveira.demo@example.com', phone: '+55 (11) 00000-0108', birthDate: '2017-03-25', status: 'ATIVO', psychologistId: rafael.id },
    { name: 'Gabriel Santos', email: 'gabriel.santos.demo@example.com', phone: '+55 (11) 00000-0109', birthDate: '1989-07-06', status: 'ATIVO', psychologistId: felipe.id },
    { name: 'Isabela Fernandes', email: 'isabela.fernandes.demo@example.com', phone: '+55 (11) 00000-0110', birthDate: '1993-10-30', status: 'ATIVO', psychologistId: ana.id },
    { name: 'Matheus Rodrigues', email: 'matheus.rodrigues.demo@example.com', phone: '+55 (11) 00000-0111', birthDate: '1982-01-19', status: 'ATIVO', psychologistId: larissa.id },
    { name: 'Valentina Barros', email: 'valentina.barros.demo@example.com', phone: '+55 (11) 00000-0112', birthDate: '2012-05-02', status: 'ATIVO', psychologistId: camila.id },
    { name: 'Thiago Monteiro', email: 'thiago.monteiro.demo@example.com', phone: '+55 (11) 00000-0113', birthDate: '1997-03-16', status: 'ATIVO', psychologistId: eduardo.id },
    { name: 'Renata Carvalho', email: 'renata.carvalho.demo@example.com', phone: '+55 (11) 00000-0114', birthDate: '1986-12-08', status: 'ATIVO', psychologistId: bruno.id },
    { name: 'Andréa Lima', email: 'andrea.lima.demo@example.com', phone: '+55 (11) 00000-0115', birthDate: '1979-04-23', status: 'ATIVO', psychologistId: felipe.id },
    { name: 'João Pedro Silva', email: 'joao.pedro.demo@example.com', phone: '+55 (11) 00000-0116', birthDate: '2000-09-12', status: 'INATIVO', psychologistId: mariana.id },
  ] satisfies Array<{
    name: string
    email: string
    phone: string
    birthDate: string
    status: PatientStatus
    psychologistId: number
  }>

  const patients = await Promise.all(patientSeeds.map((patient) => createPatient(patient)))
  const psychologistUserIds = new Map(
    psychologists.map(({ id, userId }) => [id, userId] as const),
  )
  await seedAppointments(patients, psychologistUserIds)
}

main()
  .then(() => console.log('Seed concluído'))
  .catch((err) => {
    console.error(err)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
