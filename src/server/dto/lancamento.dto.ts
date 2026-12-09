import { z } from "zod";
import type { Lancamento } from "../db/schema";
import type { CategoriaDTO } from "./categoria.dto";
import { centavosSchema, dataSchema, escopoSchema, idSchema, tipoSchema } from "./comum.dto";

export const criarLancamentoSchema = z
  .object({
    tipo: tipoSchema.default("despesa"),
    escopo: escopoSchema,
    data: dataSchema,
    categoriaId: idSchema.nullish(),
    clienteId: idSchema.nullish(),
    projetoId: idSchema.nullish(),
    descricao: z.string().trim().min(1, "Informe a descrição.").max(200),
    quantidade: z.number().positive("Quantidade deve ser maior que zero.").default(1),
    valorUnitCentavos: centavosSchema,
    status: z.enum(["pendente", "pago"]).optional(),
    /** cria também uma recorrência mensal a partir deste lançamento */
    repetirTodoMes: z.boolean().default(false),
  })
  .refine((v) => v.tipo === "receita" || !!v.categoriaId, {
    message: "Despesas precisam de categoria.",
    path: ["categoriaId"],
  });
export const atualizarLancamentoSchema = z.object({
  data: dataSchema.optional(),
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
  descricao: l.descricao,
  quantidade: Number(l.quantidade),
  valorUnitCentavos: l.valorUnitCentavos,
  totalCentavos: l.totalCentavos,
  recorrente: !!l.recorrenciaId,
  status: l.status,
  pagoEm: l.pagoEm,
});
