import { z } from "zod";
import { centavosSchema, competenciaSchema, dataSchema, idSchema } from "./comum.dto";

export const criarClienteSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome.").max(120),
  documento: z.string().trim().max(20).nullish(),
  contato: z.string().trim().max(120).nullish(),
  desde: dataSchema.optional(),
  /** projeto ao qual os recebimentos do cliente pertencem (vazio = operação própria) */
  projetoId: idSchema.nullish(),
  /** se informado, cria o recebimento recorrente do cliente */
  valorMensalCentavos: centavosSchema.optional(),
  diaRecebimento: z.number().int().min(1).max(31).optional(),
});
export const atualizarClienteSchema = z.object({
  nome: z.string().trim().min(1).max(120).optional(),
  documento: z.string().trim().max(20).nullish(),
  contato: z.string().trim().max(120).nullish(),
  ativo: z.boolean().optional(),
  projetoId: idSchema.nullish(),
});
export const marcarRecebidoSchema = z.object({
  clienteId: idSchema,
  competencia: competenciaSchema,
  pagoEm: dataSchema.optional(),
});

export type CriarClienteDTO = z.infer<typeof criarClienteSchema>;
export type AtualizarClienteDTO = z.infer<typeof atualizarClienteSchema>;
export type MarcarRecebidoDTO = z.infer<typeof marcarRecebidoSchema>;

export type SituacaoRecebimento = "pago" | "pendente" | "hoje" | "atraso" | "sem_cobranca";

export interface ClienteDTO {
  id: string;
  nome: string;
  documento: string | null;
  contato: string | null;
  ativo: boolean;
  desde: string;
  projetoId: string | null;
}

export interface ClienteSituacaoDTO extends ClienteDTO {
  valorMensalCentavos: number;
  diaRecebimento: number | null;
  vencimento: string | null;
  situacao: SituacaoRecebimento;
  /** dias até o vencimento (negativo = atraso) */
  dias: number | null;
  pagoEm: string | null;
  percentualReceitaBp: number;
}

export interface AtrasoDTO {
  cliente: { id: string; nome: string };
  competencia: string;
  vencimento: string;
  diasAtraso: number;
  valorCentavos: number;
}

export interface PainelClientesDTO {
  competencia: string;
  clientes: ClienteSituacaoDTO[];
  previstoCentavos: number;
  recebidoCentavos: number;
  aReceberCentavos: number;
  atrasoMesCentavos: number;
  atrasoAnterioresCentavos: number;
  atrasosAnteriores: AtrasoDTO[];
}
