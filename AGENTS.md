<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

# Controle Financeiro: guia para agentes

PWA de gastos e recebimentos **pessoais** e da **empresa**. Funcionalidades em [ESCOPO.md](ESCOPO.md); setup e API em [README.md](README.md).

## Arquitetura (respeite as camadas)

```
app/api/**/route.ts e páginas (RSC)  →  server/controllers  →  server/services  →  server/repositories  →  server/db
```

- **Controllers** só validam a entrada com os schemas Zod de `server/dto` e delegam. Não leva regra de negócio.
- **Services** têm as regras (recorrências, resultado do mês, reserva, projetos, histórico, relatórios).
- **Repositories** só fazem consultas Drizzle, sem regra de negócio.
- **`server/compor.ts`** é a raiz de composição: toda dependência nova é ligada ali. O `container.ts` só aplica `compor` ao banco do processo, e os testes de integração usam a mesma função com um banco em memória.
- As rotas da API usam o adaptador `rota()` de `server/lib/http.ts` (sessão, JSON, `AppError` → status). As páginas chamam o controller direto.
- A UI que tem interação fica em arquivos `cliente.tsx` (`"use client"`) ao lado da `page.tsx`.

## Convenções

- **Dinheiro em centavos** (inteiros) e **percentuais em pontos-base** (600 = 6%). Formate só na UI (`src/lib/format.ts`).
- **Competência** é `AAAA-MM`.
- Código, nomes, textos e mensagens em **português**.
- Recorrências geram lançamentos de forma preguiçosa (`RecorrenciaService.gerarAte`), sem duplicar: a chave única é `(recorrencia_id, competencia)`.

## Regras de negócio que não são óbvias

- O resultado da empresa no mês fica em `ResultadoService`:
  - recebimentos − repasses a terceiros − despesas = lucro;
  - lucro − reserva = resto, dividido entre os sócios pelo percentual de cada um.
- **Projetos:**
  - lucro do projeto = recebido − impostos rateados − custos do projeto;
  - terceiros recebem o seu % do lucro do projeto;
  - a parte da empresa entra no faturamento dela.
  - A divisão entre os sócios é **sempre** a divisão de lucros cadastrada, nunca por projeto.
- **Reserva:**
  - não é despesa;
  - a partir de `RESERVA_SOBRE_LUCRO_DESDE`, é `RESERVA_PERCENTUAL` do lucro;
  - antes disso, vale o que foi lançado na categoria de reserva.
- **Pessoal:** a parte do sócio vinculado ao usuário entra como receita. Fica **prevista** enquanto o mês está aberto e **fechada** depois da virada.
- Os valores de repasse são calculados; só o pagamento é gravado (`repasses_pagos`).

## Repositório público: privacidade

- **Nunca** coloque nomes reais de pessoas ou da empresa no código, no seed, nos testes ou nos docs. Use as variáveis de ambiente (`NOME_EMPRESA`) e nomes genéricos ("Sócio A", "Cliente Exemplo").
- Ficam só na máquina e são ignorados pelo git:
  - `.env.local`, com segredos e a `DATABASE_URL`;
  - `scripts/seed.local.ts`, com os dados reais;
  - `.data/`, `TAREFAS.md` e `prototipo/`.
- Nunca mostre nem copie valores do `.env.local`.

## Banco de dados

- Sem `DATABASE_URL`, o app usa **PGlite** em `./.data/pglite`, que só aceita **um processo por vez**: pare o dev server antes de rodar scripts.
- **Atenção:** o `.env.local` pode apontar para o **Neon** (banco real). Para testar sem escrever nele, use a configuração `app-pglite` de `.claude/launch.json` ou rode os scripts com `DATABASE_URL=""`.
- Mudou `src/server/db/schema.ts`? Rode `npm run db:generate` e depois `npm run db:migrate`. As migrations em `drizzle/` são versionadas.

## Comandos

| Comando | Para quê |
| --- | --- |
| `npm run dev` / `npm run build` | desenvolvimento / build de produção |
| `npm run lint` | checagem de tipos (`tsc --noEmit`), inclusive dos testes |
| `npm test` / `npm run test:watch` | testes (Vitest): uma vez / reexecutando ao salvar |
| `npm run check` | tudo o que o CI roda: `lint` + `test` + `build` |
| `npm run db:generate` / `npm run db:migrate` | gerar / aplicar migrations |
| `npm run db:migrate:prod` | migrations em produção (pre-deploy do Railway, sem tsx) |
| `npm run db:seed` | dados fictícios de demonstração (banco vazio) |
| `npm run user:create -- --nome ... --email ...` | criar o usuário (senha pedida no terminal) |
| `npm run socio:vincular -- --email ... --socio "Nome"` | ligar o usuário a um sócio |

Antes de entregar, rode `npm run check` (tipos, testes e build). Se a mudança aparece na tela, confira no navegador.

## Testes

- **Vitest**, em `tests/`: `unidade/` (funções puras e schemas Zod) e `integracao/` (serviços reais sobre **PGlite em memória**, com as migrations de `drizzle/`). Eles não usam o `.env.local`, o `.data/` nem o Neon.
- `tests/helpers/banco.ts` cria o banco de teste (`criarBanco`), limpa as tabelas entre os testes (`limpar`) e tem os atalhos de dados (`categoria`, `dtoLancamento`, `dtoRecorrencia`, `socios`, `usuario`).
- Mudou uma regra de negócio (competência, recorrência, resultado, reserva)? Escreva o teste junto. Achou um bug? Escreva primeiro o teste que falha e depois corrija.
- Valores sempre em centavos e competências em `AAAA-MM`, como no resto do código. Para testar "hoje", use `vi.useFakeTimers({ toFake: ["Date"] })`.
- O CI (`.github/workflows/ci.yml`) roda `lint`, `test` e `build` em todo push na `main` e em todo pull request.

## PDF do mês

- O relatório é gerado em `src/server/relatorios/relatorio-pdf.tsx` com `@react-pdf/renderer` e baixado por `/api/relatorios/mes`.
- A fonte é a Helvetica padrão, que só tem o alfabeto latino: passe todo texto por `t()`.
