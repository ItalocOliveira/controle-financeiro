/** Resultado da empresa num mês: recebimentos → repasses a terceiros → despesas → lucro → reserva → divisão entre os sócios. */

export interface ParticipanteMesDTO {
  id: string;
  nome: string;
  tipo: "empresa" | "terceiro";
  percentualBp: number;
  valorCentavos: number;
  pagoEm: string | null;
  valorPagoCentavos: number | null;
}

export interface ProjetoMesDTO {
  projeto: { id: string; nome: string; cor: string; icone: string };
  recebidoCentavos: number;
  /** parte do projeto nos impostos sobre recebimentos (recorrências percentuais) */
  impostosCentavos: number;
  /** despesas lançadas no projeto (infra etc.) */
  custosCentavos: number;
  lucroCentavos: number;
  parteEmpresaCentavos: number;
  repasseCentavos: number;
  participantes: ParticipanteMesDTO[];
}

export interface SocioMesDTO {
  id: string;
  nome: string;
  percentualBp: number;
  valorCentavos: number;
  operacaoCentavos: number;
  projetosCentavos: number;
  porProjeto: { projetoId: string; valorCentavos: number }[];
  /** é o usuário logado */
  voce: boolean;
}

export interface ResultadoMesDTO {
  competencia: string;
  empresaNome: string;
  /** todos os recebimentos lançados no mês, recebidos ou não (base do lucro previsto) */
  recebimentosCentavos: number;
  /** parte dos recebimentos que ainda não foi marcada como recebida */
  aReceberCentavos: number;
  repassesCentavos: number;
  /** recebimentos − repasses a terceiros */
  receitaEmpresaCentavos: number;
  /** despesas, sem a reserva */
  despesasCentavos: number;
  impostosCentavos: number;
  /** recebimentos − repasses − despesas (antes da reserva) */
  lucroCentavos: number;
  /** contribuição da operação própria (sem projeto) no lucro */
  operacaoCentavos: number;
  reservaCentavos: number;
  /** "lucro" = % sobre o lucro; "lancamentos" = regra antiga (lançamentos da categoria de reserva) */
  reservaRegra: "lucro" | "lancamentos";
  reservaPercentualBp: number;
  /** lucro − reserva: o que é dividido entre os sócios */
  restoCentavos: number;
  projetos: ProjetoMesDTO[];
  socios: SocioMesDTO[];
}

export interface PessoalMesDTO {
  socio: { nome: string; percentualBp: number } | null;
  empresaNome: string;
  repasseCentavos: number;
  operacaoCentavos: number;
  projetosCentavos: number;
  /** o mês ainda não fechou: o repasse pode mudar */
  previsto: boolean;
  receitasCentavos: number;
  despesasCentavos: number;
  saldoMesCentavos: number;
  /** soma dos meses fechados até a competência */
  acumuladoFechadoCentavos: number;
  /** soma incluindo meses ainda previstos até a competência */
  acumuladoComPrevistoCentavos: number;
  desde: string | null;
}

export interface PessoaHistoricoDTO {
  chave: string;
  nome: string;
  tipo: "socio" | "terceiro";
  voce: boolean;
}

export interface EntradaHistoricoDTO {
  competencia: string;
  origem: { id: string; nome: string; cor: string };
  valorCentavos: number;
  regra: string;
  pendente: boolean;
}

export interface HistoricoDTO {
  pessoas: PessoaHistoricoDTO[];
  pessoa: PessoaHistoricoDTO | null;
  meses: string[];
  entradas: EntradaHistoricoDTO[];
}
