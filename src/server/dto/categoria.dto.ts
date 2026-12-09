import { z } from "zod";
import type { Categoria } from "../db/schema";
import { ICONES_CATEGORIA } from "@/lib/icones";
import { corSchema, escopoSchema, tipoSchema } from "./comum.dto";

export const criarCategoriaSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(60),
  cor: corSchema,
  icone: z.enum(ICONES_CATEGORIA, { error: "Ícone fora da biblioteca." }),
  escopo: escopoSchema,
  tipo: tipoSchema.default("despesa"),
  ehReserva: z.boolean().default(false),
});
export const atualizarCategoriaSchema = criarCategoriaSchema.partial();
export const reordenarCategoriasSchema = z.object({ ids: z.array(z.uuid()).min(1) });

export type CriarCategoriaDTO = z.infer<typeof criarCategoriaSchema>;
export type AtualizarCategoriaDTO = z.infer<typeof atualizarCategoriaSchema>;

export interface CategoriaDTO {
  id: string;
  nome: string;
  cor: string;
  icone: string;
  escopo: "pessoal" | "empresa";
  tipo: "despesa" | "receita";
  ordem: number;
  ehReserva: boolean;
}

export const toCategoriaDTO = (c: Categoria): CategoriaDTO => ({
  id: c.id,
  nome: c.nome,
  cor: c.cor,
  icone: c.icone,
  escopo: c.escopo,
  tipo: c.tipo,
  ordem: c.ordem,
  ehReserva: c.ehReserva,
});
