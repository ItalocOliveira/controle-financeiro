import { z } from "zod";
import type { Lancamento } from "../db/schema";
import type { CategoriaDTO } from "./categoria.dto";
import { centavosSchema, competenciaSchema, dataSchema, escopoSchema, idSchema, tipoSchema } from "./comum.dto";

export const criarLancamentoSchema = z
  .object({
    tipo: tipoSchema.default("despesa"),
    escopo: escopoSchema,
    /** data da compra */
    data: dataSchema,
    /** mês em que o lançamento conta (fatura). Sem informar: mês da data, ou o da fatura se houver cartão */
    competencia: competenciaSchema.optional(),
    cartaoId: idSchema.nullish(),
    categoriaId: idSchema.nullish(),
    clienteId: idSchema.nullish(),
    projetoId: idSchema.nullish(),
    descricao: z.string().trim().min(1, "Informe a descrição.").max(200),
    quantidade: z.number().positive("Quantidade deve ser maior que zero.").default(1),
    valorUnitCentavos: centavosSchema,
    status: z.enum(["pendente", "pago"]).optional(),
    /**
     * nenhuma: lançamento único. mensal: cria também uma recorrência sem fim.
     * parcelado: cria uma recorrência de `parcelas` meses; `parcelaAtual` é o número da parcela deste lançamento
     * e, ao passar da última, a recorrência é excluída
     */
    repeticao: z.enum(["nenhuma", "mensal", "parcelado"]).default("nenhuma"),
    parcelas: z.number().int("Parcelas deve ser inteiro.").min(2, "Informe ao menos 2 parcelas.").max(120).nullish(),
    parcelaAtual: z.number().int().min(1, "A parcela atual começa em 1.").default(1),
  })
  .refine((v) => v.tipo === "receita" || !!v.categoriaId, {
    message: "Despesas precisam de categoria.",
    path: ["categoriaId"],
  })
  .refine((v) => v.repeticao !== "parcelado" || !!v.parcelas, { message: "Informe o número de parcelas.", path: ["parcelas"] })
  .refine((v) => v.repeticao !== "parcelado" || !v.parcelas || v.parcelaAtual <= v.parcelas, {
    message: "A parcela atual não pode passar do total.",
    path: ["parcelaAtual"],
  });
export const atualizarLancamentoSchema = z.object({
  data: dataSchema.optional(),
  /** só muda quando informada: editar a data não move o lançamento de mês */
  competencia: competenciaSchema.optional(),
  cartaoId: idSchema.nullish(),
  categoriaId: idSchema.nullish(),
  clienteId: idSchema.nullish(),
  projetoId: idSchema.nullish(),
  descricao: z.string().trim().min(1).max(200).optional(),
  quantidade: z.number().positive().optional(),
  valorUnitCentavos: centavosSchema.optional(),
  status: z.enum(["pendente", "pago"]).optional(),
});

export type CriarLancamentoDTO = z.infer<typeof criarLancamentoSchema>;
export type AtualizarLancamentoDTO = z.infer<typeof atualizarLancamentoSchema>;

export interface LancamentoDTO {
  id: string;
  tipo: "despesa" | "receita";
  escopo: "pessoal" | "empresa";
  competencia: string;
  data: string;
  categoria: Pick<CategoriaDTO, "id" | "nome" | "cor" | "icone" | "ordem"> | null;
  clienteId: string | null;
  projetoId: string | null;
  cartaoId: string | null;
  descricao: string;
  quantidade: number;
  valorUnitCentavos: number;
  totalCentavos: number;
  recorrente: boolean;
  status: "pendente" | "pago";
  pagoEm: string | null;
}

export const toLancamentoDTO = (
  l: Lancamento,
  categoria: LancamentoDTO["categoria"],
): LancamentoDTO => ({
  id: l.id,
  tipo: l.tipo,
  escopo: l.escopo,
  competencia: l.competencia,
  data: l.data,
  categoria,
  clienteId: l.clienteId,
  projetoId: l.projetoId,
  cartaoId: l.cartaoId,
  descricao: l.descricao,
  quantidade: Number(l.quantidade),
  valorUnitCentavos: l.valorUnitCentavos,
  totalCentavos: l.totalCentavos,
  recorrente: !!l.recorrenciaId,
  status: l.status,
  pagoEm: l.pagoEm,
});
