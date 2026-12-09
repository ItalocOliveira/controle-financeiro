import { z } from "zod";
import { COMPETENCIA_RE } from "../lib/competencia";

export const escopoSchema = z.enum(["pessoal", "empresa"]);
export const tipoSchema = z.enum(["despesa", "receita"]);
export const idSchema = z.uuid({ error: "Id inválido." });
export const competenciaSchema = z.string().regex(COMPETENCIA_RE, "Use o formato AAAA-MM.");
export const dataSchema = z.iso.date({ error: "Data inválida (AAAA-MM-DD)." });
export const centavosSchema = z.number().int("Valor em centavos deve ser inteiro.").min(0);
export const corSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor deve ser #rrggbb.");

export const filtroMesSchema = z.object({
  competencia: competenciaSchema,
  escopo: escopoSchema.optional(),
});
export type FiltroMesDTO = z.infer<typeof filtroMesSchema>;

export type Escopo = z.infer<typeof escopoSchema>;
export type Tipo = z.infer<typeof tipoSchema>;
