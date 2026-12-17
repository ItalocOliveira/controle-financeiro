# Controle Financeiro — Escopo

Nome provisório: **Controle Financeiro**. Logo: `public/logo.png` (transparente, 512px; setas azul e verde em ciclo).

Dashboard PWA para controle de gastos e recebimentos **pessoais** e **empresariais**.
Origem: planilhas "Fatura do Cartão por Categoria" (pessoal) e "Folha de Pagamento" (empresa).

## Stack
- Next.js (App Router) + TypeScript
- Tailwind CSS + estilos do protótipo · Recharts · Lucide (ícones)
- PostgreSQL (Neon) + Drizzle ORM
- Sessão própria: JWT assinado (jose) em cookie httpOnly + senha com argon2, usuário único; `proxy.ts` protege todas as rotas
  (o Auth.js v5 ainda está em beta; a troca é isolada em `src/server/auth`)
- PWA com manifest + service worker próprio (`public/sw.js`) · Zod (DTOs)
- Deploy na Vercel + Vercel Cron (geração das recorrências)

## Funcionalidades
1. **Login** — nenhuma página acessível sem sessão; sem cadastro público.
2. **Dashboard mensal** — seletor de mês/ano, abas Pessoal / Empresa, cards por categoria com cor e ícone, total geral, gráfico.
   - Empresa: recebimentos → repasses a terceiros → receita da empresa → despesas (com impostos) → **lucro da empresa** → reserva → resto dividido entre os sócios (cards dos sócios em destaque, com "de onde vem": operação própria × projetos).
   - Empresa: card **Capital de giro** (a reserva em caixa) — entrada do mês = `RESERVA_PERCENTUAL` (5%) do lucro da empresa, depois de repasses e despesas e antes da divisão entre os sócios. Até `RESERVA_SOBRE_LUCRO_DESDE`, vale a regra antiga (lançamentos da categoria "Reserva em caixa"). Saldo = Σ entradas até o mês − saídas registradas. A reserva não é despesa.
   - Empresa: painel **Projetos com terceiros** — por projeto: recebido − impostos − custos = lucro do projeto, a parte de cada terceiro (com "Marcar como pago") e a parte da empresa.
   - Pessoal: com o usuário vinculado a um sócio, a parte dele no lucro da empresa entra como receita (**prevista** até a virada do mês, depois **fechada**), com saldo do mês, saldo acumulado e "para onde vai o seu repasse".
3. **Visão anual** — 12 meses por categoria, despesas × recebimentos.
4. **Lançamentos** — CRUD de despesas e recebimentos (qtd × valor unitário). Coluna Categoria antes da Descrição; a lista é sempre ordenada por categoria, deixando lançamentos da mesma categoria um embaixo do outro, independente da ordem de inserção (`ORDER BY categoria, data`). A mesma regra vale para a lista de Recorrências.
   - Empresa: bloco próprio "Saídas da reserva", abaixo da lista principal, com as saídas do mês (data, motivo, valor), total e saldo da reserva. Não soma nas despesas.
5. **Recorrências** — regras que geram lançamentos todo mês, sem duplicar:
   - **Despesas** (Claude, Render, Contador…), valor fixo ou % do faturamento, parcelas opcionais.
   - **Recebimentos** vinculados a um cliente.
6. **Clientes** — lista de clientes ativos/inativos, quanto cada um paga por mês, dia de recebimento e total mensal recebido.
7. **Categorias** — CRUD com escolha de **cor** e **ícone** de uma biblioteca curada (abaixo).
8. **Projetos** — projetos com participantes (a empresa e terceiros, somando 100%). Lançamentos, recorrências e clientes podem pertencer a um projeto; sem projeto = operação própria (100% empresa). Lucro do projeto = recebido − impostos (rateados pelo recebido) − custos do projeto; cada terceiro recebe o seu % do lucro como repasse (a pagar/pago). A parte da empresa entra no faturamento dela e só depois é dividida entre os sócios, sempre pela divisão de lucros cadastrada.
9. **Histórico** — por pessoa (sócios e terceiros) e período: total, média, principal origem, rosca "de onde vem o dinheiro", barras mês a mês e extrato com o cálculo de cada valor.
10. **Relatório do mês em PDF**: botão "PDF" na tela Mês, com a escolha entre Pessoal e Empresa e a opção de incluir todos os lançamentos. O PDF Pessoal traz o repasse e a origem dele, os gastos por categoria, o saldo, os últimos 6 meses e os lançamentos. O PDF Empresa traz o resultado e a divisão do lucro, a sua parte (renda por projeto, saldo e gastos), os projetos e repasses, os recebimentos, as despesas por categoria, a reserva e os lançamentos. Gerado no servidor com `@react-pdf/renderer`.

## Biblioteca de ícones (Lucide)
Moradia `house` · Mercado `shopping-cart` · Alimentação `utensils` · Transporte `car` · Combustível `fuel` ·
Saúde `heart-pulse` · Lazer `clapperboard` · Jogos `gamepad-2` · Beleza/Barbearia `scissors` · Viagem `plane` ·
Educação `graduation-cap` · Mentoria `lightbulb` · Assinaturas `repeat` · Telefone/Internet `wifi` · Energia `zap` ·
Ferramentas/Software `code` · Infraestrutura `server` · IA `sparkles` · Equipamentos `laptop` · Trabalho `briefcase` ·
Impostos `receipt` · Contador `calculator` · Dívidas `hand-coins` · Reserva `piggy-bank` · Banco `landmark` ·
Cartão `credit-card` · Parcelamento `calendar-clock` · Presentes `gift` · Pets `paw-print` · Outros `circle-ellipsis`

## Modelo de dados
- `categoria` (nome, cor, icone, escopo, tipo: despesa|receita)
- `cliente` (nome, documento?, contato?, ativo)
- `lancamento` (data, competencia, escopo, tipo, categoria, cliente?, descricao, qtd, valor_unit, total, recorrencia_id?)
- `recorrencia` (tipo, escopo, categoria, cliente?, descricao, modo: fixo|percentual, valor, dia, inicio, fim?, parcelas?, ativa)
- `socio` (nome, percentual, usuario?) — o usuário vinculado vê a sua parte como receita no Pessoal
- `projeto` (nome, cor, icone, inicio, ativo) · `projeto_participante` (projeto, nome, tipo: empresa|terceiro, percentual)
- `repasse_pago` (participante, competencia, valor, pago_em) — os valores dos repasses são calculados; só o pagamento é gravado
- `projeto_id` opcional em `cliente`, `recorrencia` e `lancamento`
- `reserva_saida` (data, valor, motivo) — saldo da reserva = Σ entradas mensais − Σ saídas
- Chave única `(recorrencia_id, competencia)` evita duplicar lançamentos gerados.

## Próximo passo
Protótipo aprovado e implementado na stack (o HTML do protótipo foi removido do repositório).
