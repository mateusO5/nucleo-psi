# DER — Diagrama Entidade-Relacionamento

Diagrama em [Mermaid](https://mermaid.js.org/): é exibido automaticamente no GitHub/GitLab e pode ser exportado como imagem em <https://mermaid.live> para a documentação final.

```mermaid
erDiagram
    User ||--o| Psychologist : "tem perfil profissional (1:1)"
    Psychologist ||--o{ Patient : "é responsável por"
    Psychologist ||--o{ Appointment : "atende"
    Patient ||--o{ Appointment : "participa de"
    User |o--o{ Appointment : "confirma"
    User |o--o{ AuditLog : "executa"

    User {
        int id PK
        varchar name
        varchar email UK
        varchar passwordHash
        enum role "ADMIN | PSICOLOGO | ATENDENTE"
        enum status "ATIVO | INATIVO | BLOQUEADO"
        datetime createdAt
        datetime updatedAt
    }
    Psychologist {
        int id PK
        int userId FK,UK
        varchar crp UK
        varchar specialty
        varchar phone
        text bio
        datetime createdAt
        datetime updatedAt
    }
    Patient {
        int id PK
        varchar name
        varchar email
        varchar phone
        date birthDate
        enum status "ATIVO | INATIVO"
        int psychologistId FK
        datetime createdAt
        datetime updatedAt
    }
    Appointment {
        int id PK
        int patientId FK
        int psychologistId FK
        datetime startsAt
        datetime endsAt
        enum status "AGENDADO | CONFIRMADO | CANCELADO | REALIZADO | FALTOU"
        text notes
        int confirmedById FK
        datetime confirmedAt
        datetime createdAt
        datetime updatedAt
    }
    AuditLog {
        int id PK
        int userId FK
        varchar action
        varchar entity
        int entityId
        json details
        datetime createdAt
    }
```

## Correspondência com o modelo mínimo da AV3

| Entidade da AV3 | Tabela no projeto | Observação |
|---|---|---|
| `usuarios` | `User` | Credenciais, nome, e-mail, situação (`status`) e perfil (`role`). |
| `perfis` | coluna `User.role` (ENUM) | Três perfis fixos; regras de permissão aplicadas no back-end. |
| `psicologos` | `Psychologist` | CRP, área de atuação (`specialty`), telefone e bio. |
| `clientes_pacientes` | `Patient` | Dados administrativos e situação. |
| `vinculos` | `Patient.psychologistId` | Vínculo direto (um psicólogo responsável por paciente), permitido pela AV3. |
| `logs_acoes` | `AuditLog` | Ação, autor, entidade afetada, detalhes em JSON e data/hora. |
| `entidade_inovacao` | `Appointment` | Agenda com confirmação manual do atendimento. |

## Integridade referencial

- `ON DELETE RESTRICT` em todas as FKs de negócio: não é possível apagar um usuário, psicólogo ou paciente que tenha dependentes. A aplicação usa **inativação** em vez de exclusão.
- `ON DELETE SET NULL` em `Appointment.confirmedById` e `AuditLog.userId`: o histórico é preservado mesmo se o usuário deixar de existir.
- `CHECK (endsAt > startsAt)` em `Appointment` (no `schema.sql`).
