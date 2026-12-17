import { sql } from "drizzle-orm";
import {
  boolean,
  char,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* Valores monetários são sempre guardados em centavos (integer). */

export const escopoEnum = pgEnum("escopo", ["pessoal", "empresa"]);
export const tipoEnum = pgEnum("tipo_lancamento", ["despesa", "receita"]);
export const modoValorEnum = pgEnum("modo_valor", ["fixo", "percentual"]);
export const statusEnum = pgEnum("status_lancamento", ["pendente", "pago"]);
export const tipoParticipanteEnum = pgEnum("tipo_participante", ["empresa", "terceiro"]);

const timestamps = {
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
};

export const usuarios = pgTable("usuarios", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  email: text("email").notNull().unique(),
  senhaHash: text("senha_hash").notNull(),
  ...timestamps,
});

export const categorias = pgTable(
  "categorias",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nome: text("nome").notNull(),
    cor: char("cor", { length: 7 }).notNull(), // #rrggbb
    icone: text("icone").notNull(),
    escopo: escopoEnum("escopo").notNull(),
    tipo: tipoEnum("tipo").notNull().default("despesa"),
    /** posição usada para ordenar listas (lançamentos e recorrências ficam agrupados por categoria) */
    ordem: integer("ordem").notNull().default(0),
    /** categoria cujos lançamentos alimentam a Reserva em caixa */
    ehReserva: boolean("eh_reserva").notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex("categorias_escopo_nome_uq").on(t.escopo, t.nome)],
);

/**
 * Projeto com participantes: o lucro de cada recebimento do projeto (recebido − impostos − custos do projeto)
 * é dividido entre os participantes. A parte "empresa" entra no faturamento da empresa; cada terceiro vira um repasse.
 * Lançamentos sem projeto são da operação própria da empresa (100% empresa).
 */
export const projetos = pgTable("projetos", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  cor: char("cor", { length: 7 }).notNull(),
  icone: text("icone").notNull(),
  inicio: char("inicio", { length: 7 }).notNull(), // YYYY-MM
  ativo: boolean("ativo").notNull().default(true),
  ...timestamps,
});

export const projetoParticipantes = pgTable("projeto_participantes", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id")
    .notNull()
    .references(() => projetos.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  tipo: tipoParticipanteEnum("tipo").notNull(),
  percentualBp: integer("percentual_bp").notNull(), // 5000 = 50%
  ordem: integer("ordem").notNull().default(0),
});

/** pagamento do repasse de um terceiro numa competência (o valor devido é calculado; aqui fica o que foi pago) */
export const repassesPagos = pgTable(
  "repasses_pagos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    participanteId: uuid("participante_id")
      .notNull()
      .references(() => projetoParticipantes.id, { onDelete: "cascade" }),
    competencia: char("competencia", { length: 7 }).notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    pagoEm: date("pago_em", { mode: "string" }).notNull(),
    ...timestamps,
  },
  (t) => [uniqueIndex("repasses_pagos_participante_competencia_uq").on(t.participanteId, t.competencia)],
);

export const clientes = pgTable("clientes", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  documento: text("documento"),
  contato: text("contato"),
  ativo: boolean("ativo").notNull().default(true),
  desde: date("desde", { mode: "string" }).notNull().default(sql`current_date`),
  projetoId: uuid("projeto_id").references(() => projetos.id, { onDelete: "set null" }),
  ...timestamps,
});

/**
 * Cartão de crédito: só o nome e o dia de fechamento da fatura. As compras feitas depois do
 * fechamento entram na fatura (competência) do mês seguinte.
 */
export const cartoes = pgTable(
  "cartoes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nome: text("nome").notNull(),
    diaFechamento: integer("dia_fechamento").notNull(),
    /** dia em que a fatura vence; sem ele, o app usa o dia de fechamento como referência */
    diaVencimento: integer("dia_vencimento"),
    ...timestamps,
  },
  (t) => [uniqueIndex("cartoes_nome_uq").on(t.nome)],
);

export const recorrencias = pgTable("recorrencias", {
  id: uuid("id").primaryKey().defaultRandom(),
  tipo: tipoEnum("tipo").notNull(),
  escopo: escopoEnum("escopo").notNull(),
  categoriaId: uuid("categoria_id").references(() => categorias.id, { onDelete: "restrict" }),
  cartaoId: uuid("cartao_id").references(() => cartoes.id, { onDelete: "set null" }),
  clienteId: uuid("cliente_id").references(() => clientes.id, { onDelete: "cascade" }),
  projetoId: uuid("projeto_id").references(() => projetos.id, { onDelete: "set null" }),
  descricao: text("descricao").notNull(),
  modo: modoValorEnum("modo").notNull().default("fixo"),
  valorCentavos: integer("valor_centavos").notNull().default(0),
  /** percentual em pontos-base (600 = 6%) quando modo = percentual (base: recebimentos do mês) */
  percentualBp: integer("percentual_bp"),
  dia: integer("dia").notNull(),
  inicio: char("inicio", { length: 7 }).notNull(), // YYYY-MM
  fim: char("fim", { length: 7 }),
  /** total de parcelas; ao passar da última, a recorrência é excluída (os lançamentos ficam) */
  parcelas: integer("parcelas"),
  /** número da parcela do mês de `inicio` (compra já em andamento: 4 de 5 começa em 4) */
  parcelaInicial: integer("parcela_inicial").notNull().default(1),
  ativa: boolean("ativa").notNull().default(true),
  ...timestamps,
});

export const lancamentos = pgTable(
  "lancamentos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tipo: tipoEnum("tipo").notNull(),
    escopo: escopoEnum("escopo").notNull(),
    competencia: char("competencia", { length: 7 }).notNull(), // YYYY-MM
    data: date("data", { mode: "string" }).notNull(),
    categoriaId: uuid("categoria_id").references(() => categorias.id, { onDelete: "restrict" }),
    clienteId: uuid("cliente_id").references(() => clientes.id, { onDelete: "set null" }),
    projetoId: uuid("projeto_id").references(() => projetos.id, { onDelete: "restrict" }),
    cartaoId: uuid("cartao_id").references(() => cartoes.id, { onDelete: "set null" }),
    descricao: text("descricao").notNull(),
    quantidade: numeric("quantidade", { precision: 10, scale: 2, mode: "number" }).notNull().default(1),
    valorUnitCentavos: integer("valor_unit_centavos").notNull(),
    totalCentavos: integer("total_centavos").notNull(),
    recorrenciaId: uuid("recorrencia_id").references(() => recorrencias.id, { onDelete: "set null" }),
    /** lançamento gerado por recorrência e alterado à mão: não é recalculado */
    editadoManualmente: boolean("editado_manualmente").notNull().default(false),
    status: statusEnum("status").notNull().default("pago"),
    pagoEm: date("pago_em", { mode: "string" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("lancamentos_recorrencia_competencia_uq").on(t.recorrenciaId, t.competencia),
    index("lancamentos_competencia_idx").on(t.competencia, t.escopo),
  ],
);

/** competências em que o lançamento de uma recorrência foi excluído à mão: não é gerado de novo */
export const recorrenciaExcecoes = pgTable(
  "recorrencia_excecoes",
  {
    recorrenciaId: uuid("recorrencia_id")
      .notNull()
      .references(() => recorrencias.id, { onDelete: "cascade" }),
    competencia: char("competencia", { length: 7 }).notNull(),
  },
  (t) => [uniqueIndex("recorrencia_excecoes_uq").on(t.recorrenciaId, t.competencia)],
);

export const reservaSaidas = pgTable("reserva_saidas", {
  id: uuid("id").primaryKey().defaultRandom(),
  data: date("data", { mode: "string" }).notNull(),
  valorCentavos: integer("valor_centavos").notNull(),
  motivo: text("motivo").notNull(),
  ...timestamps,
});

export const socios = pgTable("socios", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  percentualBp: integer("percentual_bp").notNull(), // 5200 = 52%
  ordem: integer("ordem").notNull().default(0),
  /** sócio que é o usuário do app: a parte dele no lucro vira a receita do Pessoal */
  usuarioId: uuid("usuario_id").references(() => usuarios.id, { onDelete: "set null" }),
});

export type Usuario = typeof usuarios.$inferSelect;
export type Categoria = typeof categorias.$inferSelect;
export type NovaCategoria = typeof categorias.$inferInsert;
export type Cartao = typeof cartoes.$inferSelect;
export type NovoCartao = typeof cartoes.$inferInsert;
export type Cliente = typeof clientes.$inferSelect;
export type NovoCliente = typeof clientes.$inferInsert;
export type Recorrencia = typeof recorrencias.$inferSelect;
export type NovaRecorrencia = typeof recorrencias.$inferInsert;
export type Lancamento = typeof lancamentos.$inferSelect;
export type NovoLancamento = typeof lancamentos.$inferInsert;
export type ReservaSaida = typeof reservaSaidas.$inferSelect;
export type Socio = typeof socios.$inferSelect;
export type Projeto = typeof projetos.$inferSelect;
export type ProjetoParticipante = typeof projetoParticipantes.$inferSelect;
export type RepassePago = typeof repassesPagos.$inferSelect;
