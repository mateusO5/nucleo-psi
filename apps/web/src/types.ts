export type Role = 'ADMIN' | 'PSICOLOGO' | 'ATENDENTE'

export type User = { id: number; name: string; email: string; role: Role }

export const roleLabels: Record<Role, string> = {
  ADMIN: 'Administrador',
  PSICOLOGO: 'Psicólogo',
  ATENDENTE: 'Atendente',
}
