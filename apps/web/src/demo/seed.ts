import type {
  Appointment,
  AuditEntry,
  ManagedUser,
  Patient,
  Psychologist,
} from '../types'
import type { DemoState } from './types'

function isoAtDayOffset(now: Date, dayOffset: number, hour: number, minute = 0) {
  const date = new Date(now)
  date.setHours(hour, minute, 0, 0)
  date.setDate(date.getDate() + dayOffset)
  return date.toISOString()
}

export function createDemoSeed(now = new Date()): DemoState {
  const users: ManagedUser[] = [
    { id: 1, name: 'Administrador Demonstração', email: 'admin.demo@example.com', role: 'ADMIN', status: 'ATIVO' },
    { id: 2, name: 'Atendente Demonstração', email: 'atendente.demo@example.com', role: 'ATENDENTE', status: 'ATIVO' },
    { id: 3, name: 'Lívia Monteiro', email: 'livia.psicologo@example.com', role: 'PSICOLOGO', status: 'ATIVO' },
    { id: 4, name: 'Rafael Nascimento', email: 'rafael.psicologo@example.com', role: 'PSICOLOGO', status: 'ATIVO' },
    { id: 5, name: 'Camila Borges', email: 'camila.psicologo@example.com', role: 'PSICOLOGO', status: 'ATIVO' },
    { id: 6, name: 'André Tavares', email: 'andre.psicologo@example.com', role: 'PSICOLOGO', status: 'INATIVO' },
  ]

  const psychologists: Psychologist[] = [
    {
      id: 10,
      userId: 3,
      crp: 'CRP 99/90001',
      specialty: 'Psicologia Clínica',
      phone: '+55 (11) 90000-0001',
      bio: 'Perfil fictício voltado ao acompanhamento psicológico de adultos.',
      user: { id: 3, name: 'Lívia Monteiro', email: 'livia.psicologo@example.com', status: 'ATIVO' },
    },
    {
      id: 11,
      userId: 4,
      crp: 'CRP 99/90002',
      specialty: 'Neuropsicologia',
      phone: '+55 (11) 90000-0002',
      bio: 'Perfil fictício especializado em avaliação neuropsicológica.',
      user: { id: 4, name: 'Rafael Nascimento', email: 'rafael.psicologo@example.com', status: 'ATIVO' },
    },
    {
      id: 12,
      userId: 5,
      crp: 'CRP 99/90003',
      specialty: 'Terapia Cognitivo-Comportamental',
      phone: '+55 (11) 90000-0003',
      bio: 'Perfil fictício para demonstração de atendimentos individuais.',
      user: { id: 5, name: 'Camila Borges', email: 'camila.psicologo@example.com', status: 'ATIVO' },
    },
    {
      id: 13,
      userId: 6,
      crp: 'CRP 99/90004',
      specialty: 'Psicologia Organizacional',
      phone: '+55 (11) 90000-0004',
      bio: 'Perfil fictício atualmente inativo.',
      user: { id: 6, name: 'André Tavares', email: 'andre.psicologo@example.com', status: 'INATIVO' },
    },
  ]

  const patients: Patient[] = [
    {
      id: 100,
      name: 'Marina Duarte',
      email: 'marina.duarte@example.com',
      phone: '+55 (11) 91000-0100',
      birthDate: '1991-04-12',
      status: 'ATIVO',
      psychologistId: 10,
      psychologist: { id: 10, crp: 'CRP 99/90001', user: { id: 3, name: 'Lívia Monteiro', email: 'livia.psicologo@example.com' } },
    },
    {
      id: 101,
      name: 'Gabriel Moreira',
      email: 'gabriel.moreira@example.com',
      phone: '+55 (11) 91000-0101',
      birthDate: '1988-09-23',
      status: 'ATIVO',
      psychologistId: 10,
      psychologist: { id: 10, crp: 'CRP 99/90001', user: { id: 3, name: 'Lívia Monteiro', email: 'livia.psicologo@example.com' } },
    },
    {
      id: 102,
      name: 'Helena Pires',
      email: 'helena.pires@example.com',
      phone: '+55 (11) 91000-0102',
      birthDate: '2004-01-18',
      status: 'ATIVO',
      psychologistId: 11,
      psychologist: { id: 11, crp: 'CRP 99/90002', user: { id: 4, name: 'Rafael Nascimento', email: 'rafael.psicologo@example.com' } },
    },
    {
      id: 103,
      name: 'Diego Carvalho',
      email: 'diego.carvalho@example.com',
      phone: '+55 (11) 91000-0103',
      birthDate: '1997-11-05',
      status: 'ATIVO',
      psychologistId: 11,
      psychologist: { id: 11, crp: 'CRP 99/90002', user: { id: 4, name: 'Rafael Nascimento', email: 'rafael.psicologo@example.com' } },
    },
    {
      id: 104,
      name: 'Sofia Almeida',
      email: 'sofia.almeida@example.com',
      phone: '+55 (11) 91000-0104',
      birthDate: '2012-06-30',
      status: 'ATIVO',
      psychologistId: 12,
      psychologist: { id: 12, crp: 'CRP 99/90003', user: { id: 5, name: 'Camila Borges', email: 'camila.psicologo@example.com' } },
    },
    {
      id: 105,
      name: 'Lucas Ferreira',
      email: 'lucas.ferreira@example.com',
      phone: '+55 (11) 91000-0105',
      birthDate: '1985-03-14',
      status: 'ATIVO',
      psychologistId: 12,
      psychologist: { id: 12, crp: 'CRP 99/90003', user: { id: 5, name: 'Camila Borges', email: 'camila.psicologo@example.com' } },
    },
    {
      id: 106,
      name: 'Beatriz Ramos',
      email: 'beatriz.ramos@example.com',
      phone: '+55 (11) 91000-0106',
      birthDate: '1978-08-09',
      status: 'INATIVO',
      psychologistId: 10,
      psychologist: { id: 10, crp: 'CRP 99/90001', user: { id: 3, name: 'Lívia Monteiro', email: 'livia.psicologo@example.com' } },
    },
  ]

  function appointment(
    id: number,
    patientId: number,
    psychologistId: number,
    startsAt: string,
    endsAt: string,
    status: Appointment['status'] = 'AGENDADO',
  ): Appointment {
    const patient = patients.find((item) => item.id === patientId)!
    const psychologist = psychologists.find((item) => item.id === psychologistId)!
    const confirmed = status === 'CONFIRMADO' || status === 'REALIZADO'
    return {
      id,
      patientId,
      psychologistId,
      startsAt,
      endsAt,
      status,
      notes: id % 3 === 0 ? 'Observação fictícia da demonstração.' : null,
      confirmedById: confirmed ? psychologist.userId : null,
      confirmedAt: confirmed ? isoAtDayOffset(now, -1, 16, 30) : null,
      patient: {
        id: patient.id,
        name: patient.name,
        status: patient.status,
        psychologistId: patient.psychologistId,
      },
      psychologist: {
        id: psychologist.id,
        crp: psychologist.crp,
        user: { id: psychologist.userId, name: psychologist.user.name, email: psychologist.user.email },
      },
    }
  }

  const appointments: Appointment[] = [
    appointment(500, 100, 10, isoAtDayOffset(now, -14, 9), isoAtDayOffset(now, -14, 10), 'REALIZADO'),
    appointment(501, 101, 10, isoAtDayOffset(now, -7, 14), isoAtDayOffset(now, -7, 15), 'FALTOU'),
    appointment(502, 102, 11, isoAtDayOffset(now, -2, 11), isoAtDayOffset(now, -2, 12), 'CANCELADO'),
    appointment(503, 100, 10, isoAtDayOffset(now, 0, 9), isoAtDayOffset(now, 0, 10), 'AGENDADO'),
    appointment(504, 101, 10, isoAtDayOffset(now, 0, 14), isoAtDayOffset(now, 0, 15), 'CONFIRMADO'),
    appointment(505, 102, 11, isoAtDayOffset(now, 0, 16), isoAtDayOffset(now, 0, 17), 'AGENDADO'),
    appointment(506, 104, 12, isoAtDayOffset(now, 1, 9), isoAtDayOffset(now, 1, 10), 'CONFIRMADO'),
    appointment(507, 103, 11, isoAtDayOffset(now, 2, 14), isoAtDayOffset(now, 2, 15), 'AGENDADO'),
    appointment(508, 105, 12, isoAtDayOffset(now, 4, 10), isoAtDayOffset(now, 4, 11), 'CANCELADO'),
    appointment(509, 100, 10, isoAtDayOffset(now, 7, 11), isoAtDayOffset(now, 7, 12), 'AGENDADO'),
    appointment(510, 104, 12, isoAtDayOffset(now, 14, 15), isoAtDayOffset(now, 14, 16), 'CONFIRMADO'),
  ]

  const auditEntries: AuditEntry[] = [
    { id: 900, userId: 1, action: 'LOGIN', entity: 'User', entityId: 1, createdAt: isoAtDayOffset(now, 0, 8), user: { name: users[0].name, email: users[0].email } },
    { id: 901, userId: 1, action: 'PATIENT_CREATE', entity: 'Patient', entityId: 100, createdAt: isoAtDayOffset(now, -2, 15), user: { name: users[0].name, email: users[0].email } },
    { id: 902, userId: 3, action: 'APPOINTMENT_STATUS', entity: 'Appointment', entityId: 503, createdAt: isoAtDayOffset(now, -1, 18), user: { name: users[2].name, email: users[2].email } },
    { id: 903, userId: 2, action: 'APPOINTMENT_CREATE', entity: 'Appointment', entityId: 506, createdAt: isoAtDayOffset(now, 0, 10), user: { name: users[1].name, email: users[1].email } },
    { id: 904, userId: 1, action: 'PSYCHOLOGIST_UPDATE', entity: 'Psychologist', entityId: 10, createdAt: isoAtDayOffset(now, -5, 13), user: { name: users[0].name, email: users[0].email } },
  ]

  return { users, psychologists, patients, appointments, auditEntries }
}
