import { z } from "zod";
import type { Cartao } from "../db/schema";

export const criarCartaoSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome do cartão.").max(60),
  diaFechamento: z.number().int("Dia inválido.").min(1, "O dia de fechamento vai de 1 a 31.").max(31, "O dia de fechamento vai de 1 a 31."),
});
export const atualizarCartaoSchema = criarCartaoSchema.partial();

export type CriarCartaoDTO = z.infer<typeof criarCartaoSchema>;
export type AtualizarCartaoDTO = z.infer<typeof atualizarCartaoSchema>;

export interface CartaoDTO {
  id: string;
  nome: string;
  diaFechamento: number;
}

export const toCartaoDTO = (c: Cartao): CartaoDTO => ({ id: c.id, nome: c.nome, diaFechamento: c.diaFechamento });
