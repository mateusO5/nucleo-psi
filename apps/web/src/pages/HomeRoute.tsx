import { RemindersBanner } from '../components/reminders/RemindersBanner'
import HomePage from './HomePage'

// Página inicial: aviso de lembretes (quando houver) acima do painel de cada perfil.
export default function HomeRoute() {
  return (
    <div className="space-y-6">
      <RemindersBanner />
      <HomePage />
    </div>
  )
}
