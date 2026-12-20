# NúcleoPsi

Plataforma de gestão administrativa e de atendimentos para organizações de Psicologia. Veja o [PRD](./.docs/prd.md).

## Estrutura

- `apps/web` — React + TypeScript + Vite + Tailwind
- `apps/api` — Node.js + TypeScript (Express) + Prisma + MySQL

## Como rodar

1. Instale as dependências: `npm install`
2. Suba o MySQL: `docker compose up -d`
3. Configure a API: copie `apps/api/.env.example` para `apps/api/.env`
4. Crie as tabelas e os dados de exemplo, por **uma** destas opções:
   - Prisma: `npm run db:migrate` e `npm run db:seed`; ou
   - Script SQL puro (sem Prisma): `docker compose exec -T mysql mysql -uroot -proot < database/schema.sql` e depois `docker compose exec -T mysql mysql -uroot -proot < database/seed.sql`
   - Com o SQL puro, rode também `npm run db:generate -w @nucleopsi/api` para gerar o cliente do Prisma.
5. Inicie web e API: `npm run dev` (web em `http://localhost:5173`, API em `http://localhost:3333`)

### Executar somente a demonstração frontend

Na raiz do monorepo:

```bash
VITE_DEMO_MODE=true npm run dev:web
```

O modo DEMO não utiliza a API, o Prisma ou o MySQL. Os dados são fictícios e ficam no navegador no namespace
`nucleopsi-demo:state`; a sessão DEMO usa `nucleopsi-demo:session`.

A tela de login oferece acesso direto como Administrador, Psicólogo ou Atendente. A senha fictícia é `demo123`.
Quando estiver conectado, use o botão **Restaurar demonstração** no menu para recuperar os dados iniciais.

Para executar a aplicação com a API real:

```bash
VITE_DEMO_MODE=false npm run dev:web
```

Ausência de `VITE_DEMO_MODE` também mantém o modo real desativado.

### Variáveis de ambiente

`apps/api/.env.example` documenta as variáveis obrigatórias:

- `PORT`: porta HTTP da API (padrão do exemplo: `3333`).
- `WEB_ORIGIN`: origem permitida para o front-end (padrão: `http://localhost:5173`).
- `DATABASE_URL`: URL de conexão do MySQL.
- `JWT_SECRET`: segredo aleatório com pelo menos 16 caracteres; use um valor próprio fora de ambientes locais.
- `NODE_ENV`: `development`, `test` ou `production`.

Não use as credenciais de demonstração nem o segredo de exemplo em produção. O seed cria dados apenas para desenvolvimento/demonstração: oito psicólogos, dezesseis pacientes e agendamentos distribuídos entre hoje e as próximas semanas. Nomes e biografias são fictícios; e-mails usam `example.com` e os telefones são números de teste não discáveis. Não use esses dados para contato.

## Banco de dados

- [`database/schema.sql`](./database/schema.sql): cria o banco, tabelas, chaves, índices e restrições.
- [`database/seed.sql`](./database/seed.sql): dados fictícios (usuários, 8 psicólogos, 16 pacientes, agenda e auditoria).
- [`docs/DER.md`](./docs/DER.md): diagrama entidade-relacionamento e correspondência com o modelo da AV3.
- [`docs/dicionario-de-dados.md`](./docs/dicionario-de-dados.md): dicionário de dados completo.

## API

Todas as rotas ficam sob o prefixo `/api` (ex.: `POST /api/auth/login`). O front-end usa `VITE_API_URL` (padrão `http://localhost:3333/api`).

| Método | Rota | Objetivo |
|---|---|---|
| POST | `/api/auth/login` · `/api/auth/logout` · `/api/auth/change-password` · GET `/api/auth/me` | Sessão e troca da própria senha |
| GET/POST/PATCH | `/api/users`, `/api/users/:id` | Usuários (administrador) |
| GET/POST/PATCH | `/api/psychologists`, `/api/psychologists/:id` | Psicólogos |
| GET/POST/PATCH | `/api/patients`, `/api/patients/:id` | Pacientes |
| GET/POST | `/api/appointments`, `/api/appointments/:id/status` | Agenda e confirmação |
| GET | `/api/audit-logs` | Auditoria (administrador) |
| GET | `/api/reminders` | Lembretes: atendimentos de hoje e amanhã ainda sem confirmação |
| GET | `/api/dashboard`, `/api/psychologist-dashboard`, `/api/attendant-dashboard` | Indicadores por perfil |

## Acessibilidade

O botão **Acessibilidade** (menu lateral e tela de login) permite escolher o tamanho do texto (normal, grande, muito grande) e ativar o modo de **alto contraste**. As preferências ficam salvas no navegador. Há também link "Ir para o conteúdo", foco visível, fechamento por `Esc` em menus e diálogos e respeito a `prefers-reduced-motion`.

## Usuários de demonstração

Após executar `npm run db:seed`, os usuários abaixo usam a senha `senha123`:

| Perfil | E-mail |
|---|---|
| Administrador | `admin@nucleopsi.com` |
| Atendente | `atendente@nucleopsi.com` |
| Psicóloga | `ana@nucleopsi.com` |
| Psicólogo | `bruno@nucleopsi.com` |
| Psicóloga | `camila.nogueira.demo@example.com` |
| Psicólogo | `rafael.martins.demo@example.com` |
| Psicóloga | `mariana.costa.demo@example.com` |
| Psicólogo | `felipe.andrade.demo@example.com` |
| Psicóloga | `larissa.ribeiro.demo@example.com` |
| Psicólogo | `eduardo.ferreira.demo@example.com` |

## Roteiro de demonstração

1. Entre como `admin@nucleopsi.com`; crie ou consulte psicólogos e pacientes.
2. Na Agenda, crie um agendamento para paciente ativo; tente reservar um horário sobreposto para o mesmo profissional e confirme que a API rejeita o conflito.
3. Entre como o psicólogo responsável; confira que só aparecem os pacientes vinculados a ele, confirme o atendimento e registre como realizado ou falta.
4. Entre como atendente; crie/reagende/cancele um atendimento e confirme que ações restritas ao psicólogo não ficam disponíveis.
5. Retorne ao administrador e consulte Auditoria, filtrando por usuário, ação, entidade e período.
6. Use `/health` (ou `/api/health`) para verificar a disponibilidade da API.

Os testes automatizados verificam os fluxos HTTP da API com persistência simulada, além de regras, permissões e componentes do front-end. Para uma demonstração ponta a ponta com MySQL, execute os passos de configuração e o roteiro acima.

## Scripts (raiz)

| Script | Descrição |
|---|---|
| `npm run dev` | Web e API em paralelo |
| `npm run build` | Build dos dois apps |
| `npm run lint` | Oxlint |
| `npm test` | Vitest nos dois apps |
| `npm run db:migrate` / `db:seed` | Migrations e seed do banco |

## Publicação frontend no Cloudflare Pages

Para publicar somente a demonstração frontend:

- Root directory: raiz do repositório.
- Build command: `npm run build -w @nucleopsi/web`
- Output directory: `apps/web/dist`
- Variável: `VITE_DEMO_MODE=true`

O Vite gera `apps/web/dist/index.html`. O frontend não importa módulos do backend nem exige MySQL ou API
conectada quando o modo DEMO está ativo.

Como o aplicativo usa `BrowserRouter`, as rotas internas precisam ser resolvidas pelo fallback SPA do
Cloudflare Pages. A publicação não precisa criar `_redirects` quando o diretório não contém `404.html`.
Não adicione `404.html` ao output, pois isso pode desativar o fallback automático.

## Qualidade

`npm test` executa as suítes de API e web; `npm run build` verifica tipos e gera os builds de produção; `npm run lint` executa Oxlint.

### Observações de segurança

O `npm audit fix` sem `--force` atualiza dependências vulneráveis dentro dos intervalos compatíveis. No momento, `npm audit` ainda aponta o advisory de `deepmerge-ts` transitivo do Prisma 6; a correção sugerida pelo npm exige migrar para Prisma 7, uma alteração major que não foi aplicada nesta fase. Reavalie a atualização do Prisma antes de publicar em produção.
