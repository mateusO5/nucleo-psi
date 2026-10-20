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

Usuários de exemplo (senha `senha123`): `admin@nucleopsi.com`, `atendente@nucleopsi.com`, `ana@nucleopsi.com`, `bruno@nucleopsi.com`.

## Scripts (raiz)

| Script | Descrição |
|---|---|
| `npm run dev` | Web e API em paralelo |
| `npm run build` | Build dos dois apps |
| `npm run lint` | Oxlint |
| `npm test` | Vitest nos dois apps |
| `npm run db:migrate` / `db:seed` | Migrations e seed do banco |
