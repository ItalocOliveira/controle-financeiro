/**
 * Dados de demonstração (fictícios) para explorar o app.
 * Gera o mês atual e o anterior. Para usar dados próprios, crie scripts/seed.local.ts
 * (ignorado pelo git) e rode: npx tsx scripts/seed.local.ts
 */
import "./env";
import { createDb } from "../src/server/db/client";
import { categorias, clientes, lancamentos, projetoParticipantes, projetos, recorrencias, socios } from "../src/server/db/schema";
import { competenciaDe, somarMeses } from "../src/server/lib/competencia";

const db = createDb();
if ((await db.select().from(categorias).limit(1)).length) {
  console.log("Banco já tem dados; seed ignorado.");
  process.exit(0);
}

const atual = competenciaDe();
const anterior = somarMeses(atual, -1);
const dia = (c: string, d: number) => `${c}-${String(d).padStart(2, "0")}`;

const cat = async (escopo: "pessoal" | "empresa", ordem: number, nome: string, cor: string, icone: string, ehReserva = false) =>
  (await db.insert(categorias).values({ escopo, ordem, nome, cor, icone, ehReserva }).returning())[0].id;

// empresa
const ferramentas = await cat("empresa", 0, "Ferramentas e infraestrutura", "#7c9cff", "server");
const contador = await cat("empresa", 1, "Contador", "#3ecf8e", "calculator");
const impostos = await cat("empresa", 2, "Impostos", "#ffb454", "receipt");
await cat("empresa", 3, "Reserva em caixa", "#4dd0e1", "piggy-bank", true);
const aprendizado = await cat("empresa", 4, "Aprendizado e mentoria", "#b388ff", "lightbulb");
// pessoal
const mercado = await cat("pessoal", 0, "Mercado", "#3ecf8e", "shopping-cart");
const lazer = await cat("pessoal", 1, "Lazer e bem-estar", "#4dd0e1", "clapperboard");
const transporte = await cat("pessoal", 2, "Transporte", "#ffb454", "car");
const estudos = await cat("pessoal", 3, "Estudos", "#b388ff", "graduation-cap");

await db.insert(socios).values([
  { nome: "Sócio A", percentualBp: 5000, ordem: 0 },
  { nome: "Sócio B", percentualBp: 5000, ordem: 1 },
]);

// projeto com um terceiro: o lucro do projeto é dividido 50% empresa / 50% parceiro
const [projeto] = await db
  .insert(projetos)
  .values({ nome: "Projeto Exemplo", cor: "#b388ff", icone: "laptop", inicio: anterior })
  .returning();
await db.insert(projetoParticipantes).values([
  { projetoId: projeto.id, nome: "Empresa", tipo: "empresa", percentualBp: 5000, ordem: 0 },
  { projetoId: projeto.id, nome: "Parceiro Exemplo", tipo: "terceiro", percentualBp: 5000, ordem: 1 },
]);

const [clienteA, clienteB, clienteC] = await db
  .insert(clientes)
  .values([
    { nome: "Cliente Exemplo A", desde: dia(anterior, 1) },
    { nome: "Cliente Exemplo B", desde: dia(anterior, 1) },
    { nome: "Cliente Exemplo C", desde: dia(anterior, 1), projetoId: projeto.id },
  ])
  .returning();

const receita = (clienteId: string, valor: number, d: number, projetoId: string | null = null) => ({
  tipo: "receita" as const, escopo: "empresa" as const, clienteId, projetoId, descricao: "Mensalidade", modo: "fixo" as const,
  valorCentavos: valor * 100, dia: d, inicio: anterior,
});
const despesa = (descricao: string, categoriaId: string, valor: number, d = 5) => ({
  tipo: "despesa" as const, escopo: "empresa" as const, categoriaId, descricao, modo: "fixo" as const,
  valorCentavos: Math.round(valor * 100), dia: d, inicio: anterior,
});
await db.insert(recorrencias).values([
  receita(clienteA.id, 800, 5),
  receita(clienteB.id, 450, 20),
  receita(clienteC.id, 250, 3, projeto.id),
  despesa("Assistente de IA", ferramentas, 110),
  despesa("Servidor de aplicação", ferramentas, 45),
  despesa("Hospedagem e domínio", ferramentas, 40),
  despesa("Honorários do contador", contador, 150),
  { ...despesa("Simples Nacional (6% dos recebimentos)", impostos, 0, 20), modo: "percentual" as const, percentualBp: 600 },
  { ...despesa("Outros impostos (4% dos recebimentos)", impostos, 0, 20), modo: "percentual" as const, percentualBp: 400 },
  { ...despesa("Servidor do projeto", ferramentas, 30), projetoId: projeto.id },
  { ...despesa("Streaming", lazer, 25), escopo: "pessoal" as const },
]);

type L = [string, string, string, number, number?]; // data, categoriaId, descrição, valor unit, qtd
const lanc = (escopo: "pessoal" | "empresa", itens: L[]) =>
  itens.map(([data, categoriaId, descricao, unit, qtd = 1]) => ({
    tipo: "despesa" as const, escopo, competencia: data.slice(0, 7), data, categoriaId, descricao,
    quantidade: qtd, valorUnitCentavos: Math.round(unit * 100), totalCentavos: Math.round(unit * 100 * qtd),
  }));

await db.insert(lancamentos).values([
  ...lanc("empresa", [
    [dia(anterior, 12), ferramentas, "Cabo e adaptadores", 65],
    [dia(atual, 8), aprendizado, "Curso online", 50],
  ]),
  ...lanc("pessoal", [
    [dia(anterior, 4), mercado, "Compras do mês", 380],
    [dia(anterior, 9), transporte, "Combustível", 120, 2],
    [dia(anterior, 15), lazer, "Cinema", 30],
    [dia(anterior, 22), estudos, "Livro", 60],
    [dia(atual, 3), mercado, "Compras do mês", 410],
    [dia(atual, 6), transporte, "Aplicativo de transporte", 18, 3],
  ]),
]);

console.log(`Seed de demonstração concluído (${anterior} e ${atual}).`);
process.exit(0);
