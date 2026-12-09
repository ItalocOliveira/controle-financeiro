import { z } from "zod";
import { centavosSchema, dataSchema } from "./comum.dto";

export const registrarSaidaSchema = z.object({
  data: dataSchema,
  valorCentavos: centavosSchema.refine((v) => v > 0, "Informe um valor maior que zero."),
  motivo: z.string().trim().min(1, "Informe o motivo.").max(200),
});
export type RegistrarSaidaDTO = z.infer<typeof registrarSaidaSchema>;

export interface SaidaReservaDTO {
  id: string;
  data: string;
  valorCentavos: number;
  motivo: string;
}

export interface ReservaDTO {
  competencia: string;
  /** "lucro" = % do lucro da empresa; "lancamentos" = regra antiga (lançamentos da categoria de reserva) */
  regra: "lucro" | "lancamentos";
  percentualBp: number;
  saldoCentavos: number;
  entradasMesCentavos: number;
  saidasMesCentavos: number;
  saidasMes: SaidaReservaDTO[];
}
