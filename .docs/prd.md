# PRD — NúcleoPsi

Plataforma web de gestão administrativa e de atendimentos para organizações com vários profissionais de Psicologia. Base: [brain-dump.md](./brain-dump.md).

## 1. Visão geral

**Problema:** planilhas, agendas pessoais e mensageiros dispersam informações, geram retrabalho e dificultam controle de acesso e rastreabilidade.

**Objetivo:** centralizar cadastros, usuários, agenda e auditoria em uma única plataforma segura, com acesso por perfil.

**Proposta de valor:** agenda com **confirmação manual** de atendimentos pelo psicólogo, com foco em segurança e simplicidade.

## 2. Público-alvo e perfis

| Perfil | Descrição |
|---|---|
| Administrador | Gestão geral: usuários, perfis, situação de acesso, cadastros, auditoria. |
| Psicólogo | Gerencia o próprio perfil, vê apenas seus pacientes e sua agenda, confirma atendimentos. |
| Atendente | Operações administrativas limitadas (cadastro de pacientes, agendamento). |

## 3. Decisões técnicas

- **Estrutura:** monorepo com `apps/web` (front) e `apps/api` (back). O projeto atual (Vite + Tailwind já configurados) será movido para `apps/web`.
- **Front-end:** React + TypeScript + Vite + Tailwind CSS.
- **Back-end:** Node.js + TypeScript (Express ou Fastify), validação com Zod.
- **Banco:** MySQL com **Prisma** (migrations + seed).
- **Autenticação:** JWT em **cookie httpOnly** (SameSite, Secure em produção), senhas com bcrypt/argon2.
- **Autorização:** 3 perfis fixos, regras fixas aplicadas no back-end (middleware) e refletidas no front-end (rotas protegidas).
- **Testes:** Vitest (unitários/serviços e integração da API; componentes críticos no front).
- **Idioma da interface:** português (pt-BR).

## 4. Modelo de dados (inicial)

- **User:** id, nome, e-mail (único), senhaHash, perfil (`ADMIN | PSICOLOGO | ATENDENTE`), situação (`ATIVO | INATIVO | BLOQUEADO`), timestamps.
- **Psychologist:** id, userId (1:1 com User), CRP (único), especialidade/área, telefone, bio opcional.
- **Patient:** id, nome, e-mail, telefone, data de nascimento, situação (`ATIVO | INATIVO`), psicólogoResponsávelId (1 psicólogo por paciente), timestamps.
- **Appointment:** id, pacienteId, psicólogoId, início, fim, status (`AGENDADO | CONFIRMADO | CANCELADO | REALIZADO | FALTOU`), observação, confirmadoPorId/confirmadoEm, timestamps.
- **AuditLog:** id, usuárioId, ação, entidade, entidadeId, detalhes (JSON), data/hora.

## 5. Regras de negócio e permissões

| Recurso | Admin | Psicólogo | Atendente |
|---|---|---|---|
| Usuários (CRUD, perfil, situação) | ✔ | ✘ | ✘ |
| Psicólogos (cadastro/edição) | ✔ | Somente o próprio perfil | Consulta |
| Pacientes | ✔ todos | Somente os vinculados a ele (leitura/edição) | Cadastro, edição e vinculação |
| Agenda | ✔ todos | Somente a própria | Criar/reagendar/cancelar para qualquer psicólogo |
| Confirmar atendimento | ✘ | ✔ somente os próprios | ✘ |
| Auditoria | ✔ | ✘ | ✘ |

Regras:
1. Usuário `INATIVO` ou `BLOQUEADO` não consegue autenticar.
2. Acesso a registro não autorizado retorna 403/404 (sem vazar existência).
3. Não pode haver dois agendamentos sobrepostos para o mesmo psicólogo (exceto cancelados).
4. Só o psicólogo responsável confirma o atendimento; transições válidas: `AGENDADO → CONFIRMADO | CANCELADO`; `CONFIRMADO → REALIZADO | FALTOU | CANCELADO`.
5. Paciente inativo não pode receber novos agendamentos.
6. Operações relevantes (login, logout, criação/edição/inativação, mudança de perfil/situação, agendamento, confirmação, cancelamento) geram `AuditLog`.
7. Pelo menos um administrador ativo deve existir (não permitir inativar/rebaixar o último).

## 6. Funcionalidades

1. **Autenticação e controle de acesso:** login, logout, sessão atual, rotas protegidas por perfil.
2. **Painel administrativo:** indicadores (usuários por situação, pacientes ativos, agendamentos do dia/pendentes de confirmação) e gestão de usuários/perfis/situação.
3. **Gestão de psicólogos:** cadastro, consulta (busca/filtro) e atualização.
4. **Gestão de pacientes:** cadastro, consulta, edição, ativar/inativar, vincular ao psicólogo responsável.
5. **Área do psicólogo:** perfil próprio, pacientes vinculados, agenda e atendimentos.
6. **Agenda:** visualização por dia/semana, por profissional e paciente; criação, reagendamento e cancelamento.
7. **Confirmação de atendimentos:** confirmação manual pelo psicólogo e acompanhamento do status.
8. **Histórico e auditoria:** listagem filtrável (usuário, ação, entidade, período).

## 7. Requisitos não funcionais

- Segurança: hash de senha, cookies httpOnly, validação de entrada, CORS restrito, rate limit no login, sem dados sensíveis em logs.
- Responsividade (desktop prioritário, usável em mobile) e acessibilidade básica (labels, foco, contraste).
- Paginação nas listagens.
- Erros padronizados na API (`{ code, message }`).

## 8. Direção visual (proposta)

Interface limpa e acolhedora: tons calmos (azul/verde-água suaves) sobre fundo claro, tipografia legível, bom espaçamento, cartões e tabelas simples, badges coloridos para status (ativo/inativo/bloqueado; agendado/confirmado/cancelado/realizado/faltou), feedback claro (toasts, estados vazios e de carregamento). Navegação lateral por perfil. Detalhes poderão ser refinados.

## 9. Fora do escopo inicial

Prontuário psicológico completo, IA para análise de pacientes, teleconsulta, pagamentos, integrações externas de mensagens e portal independente para pacientes.

## 10. Critérios de sucesso (demonstração)

- [ ] Login/logout e acesso conforme perfil.
- [ ] Admin gerencia usuários, perfis e situação de acesso.
- [ ] Cadastro e consulta de psicólogos e pacientes.
- [ ] Psicólogo não acessa registros de pacientes/agendas de terceiros.
- [ ] Agenda organizada e confirmação manual funcionando.
- [ ] Auditoria registra e exibe operações relevantes.
- [ ] Front-end, API e MySQL integrados de ponta a ponta.

## 11. Plano de implementação (tarefas em ordem progressiva)

Cada tarefa deve terminar com build/lint/testes verdes.

### Fase 1 — Fundação
1. [x] **Monorepo:** criar workspaces npm (`apps/web`, `apps/api`), mover o projeto Vite atual para `apps/web`, scripts raiz (`dev`, `build`, `lint`, `test`), `.gitignore`, `.env.example`.
2. [x] **API base:** Node + TS, servidor HTTP, config via env (Zod), healthcheck, tratamento global de erros, logger, CORS.
3. [x] **Banco e Prisma:** MySQL local (ex.: Docker Compose), `schema.prisma` com o modelo da seção 4, primeira migration.
4. [x] **Seed:** admin inicial e dados de exemplo (psicólogos, atendente, pacientes, agendamentos).
5. [x] **Vitest:** configurar nos dois apps, com teste de fumaça em cada.

### Fase 2 — Autenticação e autorização
6. [x] **Auth na API:** `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`; JWT em cookie httpOnly; bloqueio de inativos/bloqueados; rate limit no login.
7. [x] **Middlewares:** `requireAuth` e `requireRole`; testes de integração (perfis × rotas).
8. [x] **Auditoria (infra):** serviço `audit.log()` e registro de login/logout.
9. [x] **Front – base:** layout, roteamento (React Router), cliente HTTP com credenciais, contexto de autenticação, rotas protegidas por perfil, tela de login, componentes UI base (botão, input, tabela, badge, toast, modal).

### Fase 3 — Administração
10. [x] **API de usuários:** CRUD, alteração de perfil e situação, regra do último admin; auditoria.
11. [x] **Front – gestão de usuários:** listagem com busca/filtro/paginação, formulário, alteração de situação.
12. [x] **Painel administrativo:** endpoint de indicadores e dashboard.

### Fase 4 — Cadastros
13. [x] **API de psicólogos:** CRUD (admin), edição do próprio perfil, consulta para atendente.
14. [x] **Front – psicólogos:** listagem, detalhe, formulário e tela "Meu perfil".
15. [x] **API de pacientes:** CRUD, ativar/inativar, vínculo ao psicólogo; filtro de escopo por perfil (psicólogo só os seus); testes de acesso não autorizado.
16. [x] **Front – pacientes:** listagem, formulário, vínculo, ativação/inativação.

### Fase 5 — Agenda
17. [x] **API de agendamentos:** CRUD, validação de conflito de horário, regras de paciente ativo e escopo por perfil.
18. [x] **API de confirmação:** transições de status e restrição ao psicólogo responsável; testes das transições.
19. [x] **Front – agenda:** visão dia/semana, filtros por psicólogo/paciente, criação/reagendamento/cancelamento.
20. [x] **Front – área do psicólogo:** meus pacientes, minha agenda, confirmar/registrar realizado ou falta.

### Fase 6 — Auditoria e acabamento
21. [x] **Auditoria completa:** garantir registro em todas as operações relevantes; endpoint de consulta com filtros.
22. [x] **Front – auditoria:** tela filtrável (somente admin).
23. [x] **Refinamento de UX:** estados vazios/carregando/erro, responsividade, acessibilidade, navegação por perfil.
24. [x] **Segurança e QA:** revisão de permissões, headers de segurança (helmet), validação de entradas, teste E2E do fluxo principal.
25. [x] **Documentação:** README (setup, variáveis de ambiente, scripts, usuários de demonstração) e roteiro de demonstração dos critérios de sucesso.
