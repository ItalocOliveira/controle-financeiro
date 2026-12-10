# Controle Financeiro

PWA para controlar gastos e recebimentos **pessoais** e da **empresa**. O escopo funcional está em [ESCOPO.md](ESCOPO.md).

## Como o dinheiro da empresa é dividido

```
Recebimentos − repasses a terceiros − despesas = lucro da empresa
lucro da empresa − reserva (RESERVA_PERCENTUAL do lucro) = resto → dividido entre os sócios
```

- **Projetos**: um recebimento pode pertencer a um projeto com participantes (a empresa e terceiros, somando 100%).
  O lucro do projeto é `recebido − impostos (proporcionais) − custos do projeto`; cada terceiro recebe o seu % como **repasse**
  (a pagar/pago), e a parte da empresa entra no faturamento dela. Sem projeto, o recebimento é 100% da empresa (operação própria).
- **Sócios**: dividem o resto sempre pela divisão de lucros cadastrada, qualquer que seja a origem do dinheiro.
  A tela **Histórico** mostra de onde veio cada parte (operação própria ou cada projeto), mês a mês.
- **Pessoal**: vinculando o seu usuário a um sócio (`npm run socio:vincular`), a sua parte do lucro aparece como receita no
  escopo pessoal: **prevista** enquanto o mês está aberto e **fechada** a partir da virada do mês.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL + Drizzle ORM · Zod (DTOs) · Recharts · Lucide · sessão JWT (jose) + argon2 · PWA (manifest + service worker)

## Arquitetura em camadas

```
Requisição HTTP ─► app/api/**/route.ts  (adaptador HTTP: sessão, JSON, erros → status)
Página (RSC)    ─► chama o controller direto (mesma camada de entrada, sem salto HTTP)
                        │
                        ▼
              server/controllers   valida a entrada contra o DTO (Zod) e chama o service
                        │
                        ▼
              server/services      regras de negócio (recorrências, reserva, atrasos, totais)
                        │
                        ▼
              server/repositories  acesso a dados com Drizzle (sem regra de negócio)
                        │
                        ▼
              server/db            schema + conexão (Postgres/Neon ou PGlite local)
```

| Pasta | Conteúdo |
| --- | --- |
| `src/server/dto` | DTOs de entrada (schemas Zod + tipos inferidos) e de saída (interfaces + mapeadores `toXDTO`) |
| `src/server/controllers` | Um controller por recurso. Só validam a entrada e delegam |
| `src/server/services` | `RecorrenciaService` (gera lançamentos), `ResultadoService` (lucro, repasses, reserva e sócios do mês), `ProjetoService`, `HistoricoService`, `ReservaService`, `ClienteService`, `DashboardService` etc. |
| `src/server/repositories` | Consultas Drizzle. As listas saem ordenadas por categoria, para que lançamentos da mesma categoria fiquem juntos |
| `src/server/compor.ts` | Raiz de composição (injeção de dependências manual); `container.ts` a aplica ao banco do processo |
| `src/server/lib` | Erros de domínio, competência (AAAA-MM), dinheiro (centavos), validação, adaptador HTTP |
| `src/app/(app)` | Telas autenticadas: Mês, Ano, Lançamentos, Recorrências, Clientes, Projetos, Histórico, Categorias |
| `src/proxy.ts` | Barra quem não tem sessão: páginas vão para `/login` e a API responde 401 |

Valores monetários trafegam e são gravados em **centavos** (inteiros). Percentuais usam **pontos-base** (600 = 6%).

## Rodando localmente

```powershell
npm install
copy .env.example .env.local   # preencha AUTH_SECRET (32+ caracteres)
npm run db:migrate
npm run db:seed                # dados fictícios de demonstração (mês atual e anterior)
npm run user:create -- --nome "Seu Nome" --email voce@exemplo.com
npm run socio:vincular -- --email voce@exemplo.com --socio "Sócio A"   # opcional: sua parte vira receita no Pessoal
npm run dev
```

Variáveis de regra (opcionais, veja `.env.example`): `NOME_EMPRESA` (nome exibido para a empresa), `RESERVA_PERCENTUAL`
(padrão 5, % do lucro que vai para a reserva) e `RESERVA_SOBRE_LUCRO_DESDE` (competência a partir da qual vale essa regra;
antes dela, a reserva é o que foi lançado na categoria de reserva).

Sem `DATABASE_URL`, o app usa **PGlite** (Postgres embutido) em `./.data/pglite`. O PGlite só aceita um processo por vez: pare o `npm run dev` antes de rodar `db:migrate`, `db:seed` ou `user:create`.

## Testes

```powershell
npm test            # roda a suíte uma vez (unitários + integração)
npm run test:watch  # reexecuta ao salvar
npm run check       # lint (tipos) + testes + build: o mesmo que o CI roda
```

Os testes de integração sobem um Postgres em memória (PGlite), aplicam as migrations de `drizzle/` e exercitam os serviços reais
(competência e fatura do cartão, recorrências e parcelas, resultado da empresa, projetos, reserva e saldo pessoal).
Não precisam de `.env.local`, de banco nem de segredos, e não tocam o `.data/` nem o Neon. O workflow
`.github/workflows/ci.yml` roda `lint`, `test` e `build` em todo push na `main` e em todo pull request.

## Produção (Vercel + Neon)

1. Crie o banco no Neon e defina `DATABASE_URL`, `AUTH_SECRET` e `CRON_SECRET` nas variáveis de ambiente da Vercel.
2. Rode `npm run db:migrate` apontando para o Neon, e depois crie o usuário com `npm run user:create`.
3. O `vercel.json` agenda `/api/cron/recorrencias` uma vez por dia (a Vercel envia `Authorization: Bearer <CRON_SECRET>`).

## API REST

Todas as rotas exigem sessão, exceto `POST /api/auth/login` e o cron.

| Método | Rota | |
| --- | --- | --- |
| POST | `/api/auth/login`, `/api/auth/logout` | sessão |
| GET | `/api/dashboard/mes?competencia=&escopo=` · `/api/dashboard/ano?ano=&escopo=` | resumos |
| GET/POST | `/api/lancamentos` · PATCH/DELETE `/api/lancamentos/:id` | lançamentos |
| GET/POST | `/api/recorrencias` · PATCH/DELETE `/api/recorrencias/:id` | recorrências |
| GET/POST | `/api/categorias` · PATCH/DELETE `/api/categorias/:id` · PUT `/api/categorias/ordem` | categorias |
| GET/POST | `/api/clientes` · PATCH/DELETE `/api/clientes/:id` · GET `/api/clientes/painel?competencia=` | clientes |
| POST/DELETE | `/api/clientes/recebimentos` | marcar/desfazer recebido |
| GET | `/api/reserva?competencia=` · POST `/api/reserva/saidas` · DELETE `/api/reserva/saidas/:id` | reserva em caixa |
| GET/POST | `/api/projetos` · PATCH/DELETE `/api/projetos/:id` · GET `/api/projetos/painel?ano=` | projetos e participantes |
| POST/DELETE | `/api/projetos/repasses` | marcar/desfazer repasse pago |
| GET | `/api/relatorios/mes?competencia=&escopo=pessoal\|empresa&detalhe=0\|1` | relatório do mês em PDF (download) |
| GET | `/api/historico?pessoa=socio:<id>\|terceiro:<nome>` | de onde vem o dinheiro de cada pessoa |

Erros respondem `{ erro, codigo, detalhes }`. Validação devolve 422 com a lista de campos.
