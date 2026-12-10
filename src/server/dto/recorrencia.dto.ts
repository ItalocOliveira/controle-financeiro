import { z } from "zod";
import type { Recorrencia } from "../db/schema";
import type { CategoriaDTO } from "./categoria.dto";
import { centavosSchema, competenciaSchema, escopoSchema, idSchema, tipoSchema } from "./comum.dto";

const base = z.object({
  tipo: tipoSchema,
  escopo: escopoSchema,
  categoriaId: idSchema.nullish(),
  clienteId: idSchema.nullish(),
  projetoId: idSchema.nullish(),
  cartaoId: idSchema.nullish(),
  descricao: z.string().trim().min(1, "Informe a descrição.").max(200),
  modo: z.enum(["fixo", "percentual"]).default("fixo"),
  valorCentavos: centavosSchema.default(0),
  /** 600 = 6% */
  percentualBp: z.number().int().min(1).max(10_000).nullish(),
  dia: z.number().int().min(1).max(31),
  inicio: competenciaSchema,
  fim: competenciaSchema.nullish(),
  /** total de parcelas; depois da última a recorrência é excluída */
  parcelas: z.number().int().min(1).nullish(),
  /** número da parcela do mês de início (4 de 5 começa em 4) */
  parcelaInicial: z.number().int().min(1).nullish(),
  ativa: z.boolean().default(true),
});

export const criarRecorrenciaSchema = base
  .refine((v) => v.tipo !== "despesa" || !!v.categoriaId, {
    message: "Despesas recorrentes precisam de categoria.",
    path: ["categoriaId"],
  })
  .refine((v) => v.tipo !== "receita" || !!v.clienteId, {
    message: "Recebimentos recorrentes precisam de cliente.",
    path: ["clienteId"],
  })
  .refine((v) => v.modo !== "percentual" || (v.tipo === "despesa" && !!v.percentualBp), {
    message: "Percentual só vale para despesas e precisa do valor em %.",
    path: ["percentualBp"],
  })
  .refine((v) => !v.fim || v.fim >= v.inicio, { message: "Fim antes do início.", path: ["fim"] })
  .refine((v) => !v.parcelaInicial || (!!v.parcelas && v.parcelaInicial <= v.parcelas), {
    message: "A parcela inicial precisa estar dentro do total de parcelas.",
    path: ["parcelaInicial"],
  });

export const atualizarRecorrenciaSchema = base.partial();

export type CriarRecorrenciaDTO = z.infer<typeof criarRecorrenciaSchema>;
export type AtualizarRecorrenciaDTO = z.infer<typeof atualizarRecorrenciaSchema>;

export interface RecorrenciaDTO {
  id: string;
  tipo: "despesa" | "receita";
  escopo: "pessoal" | "empresa";
  categoria: Pick<CategoriaDTO, "id" | "nome" | "cor" | "icone" | "ordem"> | null;
  cliente: { id: string; nome: string } | null;
  projetoId: string | null;
  cartaoId: string | null;
  descricao: string;
  modo: "fixo" | "percentual";
  valorCentavos: number;
  percentualBp: number | null;
  dia: number;
  inicio: string;
  fim: string | null;
  parcelas: number | null;
  parcelaInicial: number;
  ativa: boolean;
}

export const toRecorrenciaDTO = (
  r: Recorrencia,
  categoria: RecorrenciaDTO["categoria"],
  cliente: RecorrenciaDTO["cliente"],
): RecorrenciaDTO => ({
  id: r.id,
  tipo: r.tipo,
  escopo: r.escopo,
  categoria,
  cliente,
  projetoId: r.projetoId,
  cartaoId: r.cartaoId,
  descricao: r.descricao,
  modo: r.modo,
  valorCentavos: r.valorCentavos,
  percentualBp: r.percentualBp,
  dia: r.dia,
  inicio: r.inicio,
  fim: r.fim,
  parcelas: r.parcelas,
  parcelaInicial: r.parcelaInicial,
  ativa: r.ativa,
});
