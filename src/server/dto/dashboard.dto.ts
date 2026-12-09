import type { CategoriaDTO } from "./categoria.dto";
import type { LancamentoDTO } from "./lancamento.dto";
import type { ReservaDTO } from "./reserva.dto";
import type { PessoalMesDTO, ResultadoMesDTO } from "./resultado.dto";

export interface TotalCategoriaDTO {
  categoria: Pick<CategoriaDTO, "id" | "nome" | "cor" | "icone">;
  totalCentavos: number;
  percentualBp: number;
}

export interface ResumoMesDTO {
  competencia: string;
  escopo: "pessoal" | "empresa";
  despesasCentavos: number;
  recebimentosCentavos: number;
  restoCentavos: number;
  recorrentesCentavos: number;
  quantidadeLancamentos: number;
  porCategoria: TotalCategoriaDTO[];
  ultimos: LancamentoDTO[];
  socios: { nome: string; percentualBp: number; valorCentavos: number }[];
  reserva: ReservaDTO | null;
  /** empresa: recebimentos → repasses → despesas → lucro → reserva → sócios */
  resultado: ResultadoMesDTO | null;
  /** pessoal: a parte do usuário no lucro da empresa entra como receita */
  pessoal: PessoalMesDTO | null;
}

export interface ResumoAnoDTO {
  ano: number;
  escopo: "pessoal" | "empresa";
  meses: { competencia: string; despesasCentavos: number; recebimentosCentavos: number }[];
  porCategoria: { categoria: TotalCategoriaDTO["categoria"]; meses: number[]; totalCentavos: number }[];
  totalDespesasCentavos: number;
  totalRecebimentosCentavos: number;
}
