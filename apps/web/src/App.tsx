import { Navigate, Route, Routes } from 'react-router-dom'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { Layout } from './components/layout/Layout'
import AccountPage from './pages/AccountPage'
import ForbiddenPage from './pages/ForbiddenPage'
import HomeRoute from './pages/HomeRoute'
import LoginPage from './pages/LoginPage'
import AgendaPage from './pages/appointments/AgendaPage'
import PsychologistPracticePage from './pages/appointments/PsychologistPracticePage'
import AuditPage from './pages/audit/AuditPage'
import PatientsPage from './pages/patients/PatientsPage'
import PsychologistProfilePage from './pages/psychologists/PsychologistProfilePage'
import PsychologistsPage from './pages/psychologists/PsychologistsPage'
import UsersPage from './pages/users/UsersPage'

// Rotas de cada perfil entram dentro de <ProtectedRoute roles={[...]} /> nas próximas fases.
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<HomeRoute />} />
          <Route path="acesso-negado" element={<ForbiddenPage />} />
          <Route path="minha-conta" element={<AccountPage />} />
          <Route element={<ProtectedRoute roles={['ADMIN']} />}>
            <Route path="usuarios" element={<UsersPage />} />
            <Route path="auditoria" element={<AuditPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['ADMIN', 'ATENDENTE']} />}>
            <Route path="psicologos" element={<PsychologistsPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['PSICOLOGO']} />}>
            <Route path="meu-perfil" element={<PsychologistProfilePage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['ADMIN', 'ATENDENTE', 'PSICOLOGO']} />}>
            <Route path="pacientes" element={<PatientsPage />} />
            <Route path="agenda" element={<AgendaPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['PSICOLOGO']} />}>
            <Route path="minha-agenda" element={<PsychologistPracticePage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}