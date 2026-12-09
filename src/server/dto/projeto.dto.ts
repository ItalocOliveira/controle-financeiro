import { z } from "zod";
import type { ProjetoComParticipantes } from "../repositories/projeto.repository";
import { competenciaSchema, corSchema, dataSchema, idSchema } from "./comum.dto";

const participanteSchema = z.object({
  id: idSchema.optional(),
  nome: z.string().trim().min(1, "Informe o nome do participante.").max(80),
  tipo: z.enum(["empresa", "terceiro"]),
  /** 5000 = 50% */
  percentualBp: z.number().int().min(1, "Percentual deve ser maior que zero.").max(10_000),
});

const participantesSchema = z
  .array(participanteSchema)
  .min(1)
  .refine((ps) => ps.reduce((s, p) => s + p.percentualBp, 0) === 10_000, "Os percentuais precisam somar 100%.")
  .refine((ps) => ps.filter((p) => p.tipo === "empresa").length === 1, "O projeto precisa de exatamente um participante do tipo empresa.");

export const criarProjetoSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(80),
  cor: corSchema,
  icone: z.string().min(1).max(40),
  inicio: competenciaSchema,
  ativo: z.boolean().default(true),
  participantes: participantesSchema,
});
export const atualizarProjetoSchema = criarProjetoSchema.partial();

export const repasseSchema = z.object({
  participanteId: idSchema,
  competencia: competenciaSchema,
  pagoEm: dataSchema.optional(),
});

export type CriarProjetoDTO = z.infer<typeof criarProjetoSchema>;
export type AtualizarProjetoDTO = z.infer<typeof atualizarProjetoSchema>;
export type RepasseInputDTO = z.infer<typeof repasseSchema>;

export interface ParticipanteDTO {
  id: string;
  nome: string;
  tipo: "empresa" | "terceiro";
  percentualBp: number;
}

export interface ProjetoDTO {
  id: string;
  nome: string;
  cor: string;
  icone: string;
  inicio: string;
  ativo: boolean;
  participantes: ParticipanteDTO[];
}

export const toProjetoDTO = (p: ProjetoComParticipantes): ProjetoDTO => ({
  id: p.id,
  nome: p.nome,
  cor: p.cor,
  icone: p.icone,
  inicio: p.inicio,
  ativo: p.ativo,
  participantes: p.participantes.map((x) => ({ id: x.id, nome: x.nome, tipo: x.tipo, percentualBp: x.percentualBp })),
});

/** linha da tabela de repasses (um terceiro, um projeto, uma competência) */
export interface RepasseDTO {
  competencia: string;
  projeto: { id: string; nome: string; cor: string; icone: string };
  participante: { id: string; nome: string; percentualBp: number };
  lucroProjetoCentavos: number;
  valorCentavos: number;
  pagoEm: string | null;
  valorPagoCentavos: number | null;
}

export interface ProjetoResumoAnoDTO {
  projeto: ProjetoDTO;
  recebidoCentavos: number;
  custosCentavos: number;
  lucroCentavos: number;
  parteEmpresaCentavos: number;
  repassadoCentavos: number;
  aRepassarCentavos: number;
}

export interface PainelProjetosDTO {
  ano: number;
  empresaNome: string;
  operacao: { recebidoCentavos: number; socios: { nome: string; percentualBp: number }[] };
  projetos: ProjetoResumoAnoDTO[];
  recebidoCentavos: number;
  repassadoCentavos: number;
  aRepassarCentavos: number;
  repassesPendentes: number;
  parteEmpresaCentavos: number;
  repasses: RepasseDTO[];
}
