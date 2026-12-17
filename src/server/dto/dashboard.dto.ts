import type { CategoriaDTO } from "./categoria.dto";
import type { LancamentoDTO } from "./lancamento.dto";
import type { ReservaDTO } from "./reserva.dto";
import type { PessoalMesDTO, ResultadoMesDTO } from "./resultado.dto";

export interface TotalCategoriaDTO {
  categoria: Pick<CategoriaDTO, "id" | "nome" | "cor" | "icone">;
  totalCentavos: number;
  percentualBp: number;
}

/** o que já foi pago e o que falta pagar das despesas do mês */
export interface PagamentosMesDTO {
  pagoCentavos: number;
  faltaPagarCentavos: number;
  quantidadePendentes: number;
  /** a conta pendente mais próxima; compras do mesmo cartão juntas viram a fatura ("fatura:<cartaoId>") */
  proxima: { id: string; descricao: string; data: string; totalCentavos: number; atrasada: boolean } | null;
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
  /** despesas e recebimentos do mês por data (sem a reserva): base da aba Contas */
  contas: LancamentoDTO[];
  pagamentos: PagamentosMesDTO;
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
