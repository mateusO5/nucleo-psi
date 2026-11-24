# NúcleoPsi

Plataforma de gestão administrativa e de atendimentos para organizações de Psicologia. Veja o [PRD](./.docs/prd.md).

## Estrutura

- `apps/web` — React + TypeScript + Vite + Tailwind
- `apps/api` — Node.js + TypeScript (Express) + Prisma + MySQL

## Como rodar

1. Instale as dependências: `npm install`
2. Suba o MySQL: `docker compose up -d`
3. Configure a API: copie `apps/api/.env.example` para `apps/api/.env`
4. Crie as tabelas e os dados de exemplo: `npm run db:migrate` e `npm run db:seed`
5. Inicie web e API: `npm run dev` (web em `http://localhost:5173`, API em `http://localhost:3333`)

### Variáveis de ambiente

`apps/api/.env.example` documenta as variáveis obrigatórias:

- `PORT`: porta HTTP da API (padrão do exemplo: `3333`).
- `WEB_ORIGIN`: origem permitida para o front-end (padrão: `http://localhost:5173`).
- `DATABASE_URL`: URL de conexão do MySQL.
- `JWT_SECRET`: segredo aleatório com pelo menos 16 caracteres; use um valor próprio fora de ambientes locais.
- `NODE_ENV`: `development`, `test` ou `production`.

Não use as credenciais de demonstração nem o segredo de exemplo em produção. O seed cria dados apenas para desenvolvimento/demonstração: oito psicólogos, dezesseis pacientes e agendamentos distribuídos entre hoje e as próximas semanas. Nomes e biografias são fictícios; e-mails usam `example.com` e os telefones são números de teste não discáveis. Não use esses dados para contato.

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
6. Use `/health` para verificar a disponibilidade da API.

Os testes automatizados verificam os fluxos HTTP da API com persistência simulada, além de regras, permissões e componentes do front-end. Para uma demonstração ponta a ponta com MySQL, execute os passos de configuração e o roteiro acima.

## Scripts (raiz)

| Script | Descrição |
|---|---|
| `npm run dev` | Web e API em paralelo |
| `npm run build` | Build dos dois apps |
| `npm run lint` | Oxlint |
| `npm test` | Vitest nos dois apps |
| `npm run db:migrate` / `db:seed` | Migrations e seed do banco |

## Qualidade

`npm test` executa as suítes de API e web; `npm run build` verifica tipos e gera os builds de produção; `npm run lint` executa Oxlint.

### Observações de segurança

O `npm audit fix` sem `--force` atualiza dependências vulneráveis dentro dos intervalos compatíveis. No momento, `npm audit` ainda aponta o advisory de `deepmerge-ts` transitivo do Prisma 6; a correção sugerida pelo npm exige migrar para Prisma 7, uma alteração major que não foi aplicada nesta fase. Reavalie a atualização do Prisma antes de publicar em produção.
