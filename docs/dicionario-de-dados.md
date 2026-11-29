# Dicionário de dados

Banco: `nucleopsi` · SGBD: MySQL 8 · Charset: `utf8mb4` · Script: [`database/schema.sql`](../database/schema.sql)

Legenda: **PK** chave primária · **FK** chave estrangeira · **UK** valor único · **NN** obrigatório

## User — usuários e credenciais

| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| id | INT | PK, auto incremento | Identificador do usuário. |
| name | VARCHAR(191) | NN | Nome completo. |
| email | VARCHAR(191) | NN, UK | E-mail usado no login. |
| passwordHash | VARCHAR(191) | NN | Hash bcrypt da senha. Nunca exibido nem retornado pela API. |
| role | ENUM | NN | Perfil: `ADMIN`, `PSICOLOGO`, `ATENDENTE`. |
| status | ENUM | NN, padrão `ATIVO` | Situação: `ATIVO`, `INATIVO`, `BLOQUEADO`. Só `ATIVO` autentica. |
| createdAt | DATETIME(3) | NN, padrão agora | Data de criação. |
| updatedAt | DATETIME(3) | NN | Data da última alteração. |

## Psychologist — dados profissionais

| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| id | INT | PK, auto incremento | Identificador do psicólogo. |
| userId | INT | FK → User.id, NN, UK | Usuário de acesso (relação 1:1). |
| crp | VARCHAR(191) | NN, UK | Registro no Conselho Regional de Psicologia. |
| specialty | VARCHAR(191) | — | Área de atuação (clínica, organizacional, hospitalar etc.). |
| phone | VARCHAR(191) | — | Telefone profissional. |
| bio | TEXT | — | Apresentação do profissional. |
| createdAt / updatedAt | DATETIME(3) | NN | Controle de criação e alteração. |

## Patient — clientes/pacientes

| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| id | INT | PK, auto incremento | Identificador do paciente. |
| name | VARCHAR(191) | NN | Nome. |
| email | VARCHAR(191) | — | E-mail de contato. |
| phone | VARCHAR(191) | — | Telefone de contato. |
| birthDate | DATE | — | Data de nascimento. |
| status | ENUM | NN, padrão `ATIVO` | `ATIVO` ou `INATIVO`. Paciente inativo não recebe novos agendamentos. |
| psychologistId | INT | FK → Psychologist.id, NN, índice | Psicólogo responsável (vínculo). |
| createdAt / updatedAt | DATETIME(3) | NN | Controle de criação e alteração. |

## Appointment — agenda e confirmação de atendimentos (inovação)

| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| id | INT | PK, auto incremento | Identificador do atendimento. |
| patientId | INT | FK → Patient.id, NN, índice | Paciente atendido. |
| psychologistId | INT | FK → Psychologist.id, NN | Psicólogo que atende. Índice composto com `startsAt`. |
| startsAt | DATETIME(3) | NN | Início do atendimento. |
| endsAt | DATETIME(3) | NN, `CHECK > startsAt` | Fim do atendimento. |
| status | ENUM | NN, padrão `AGENDADO` | `AGENDADO`, `CONFIRMADO`, `CANCELADO`, `REALIZADO`, `FALTOU`. |
| notes | TEXT | — | Observações administrativas. |
| confirmedById | INT | FK → User.id, `SET NULL` | Usuário (psicólogo) que confirmou. |
| confirmedAt | DATETIME(3) | — | Momento da confirmação. |
| createdAt / updatedAt | DATETIME(3) | NN | Controle de criação e alteração. |

Regras aplicadas na API: sem sobreposição de horários por psicólogo (exceto cancelados); transições válidas `AGENDADO → CONFIRMADO | CANCELADO` e `CONFIRMADO → REALIZADO | FALTOU | CANCELADO`; só o psicólogo responsável confirma.

## AuditLog — registro de ações

| Coluna | Tipo | Restrições | Descrição |
|---|---|---|---|
| id | INT | PK, auto incremento | Identificador do registro. |
| userId | INT | FK → User.id, `SET NULL` | Autor da ação. |
| action | VARCHAR(191) | NN | Código da ação (`LOGIN`, `USER_CREATE`, `APPOINTMENT_STATUS`…). |
| entity | VARCHAR(191) | NN | Entidade afetada (`User`, `Patient`, `Appointment`…). |
| entityId | INT | — | Identificador do registro afetado. Índice composto com `entity`. |
| details | JSON | — | Dados complementares da ação (sem senhas). |
| createdAt | DATETIME(3) | NN, índice | Data e hora da ação. |
