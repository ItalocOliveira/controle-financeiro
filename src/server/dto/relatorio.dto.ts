import type { ResumoMesDTO } from "./dashboard.dto";
import type { LancamentoDTO } from "./lancamento.dto";
import type { ResultadoMesDTO } from "./resultado.dto";

export interface MesPessoalDTO {
  competencia: string;
  repasse: number;
  receitas: number;
  despesas: number;
  saldo: number;
  previsto: boolean;
}

/** Tudo o que o PDF do mês precisa, já calculado (valores em centavos). */
export interface RelatorioMesDTO {
  competencia: string;
  escopo: "pessoal" | "empresa";
  empresaNome: string;
  usuarioNome: string;
  geradoEm: string;
  /** o mês ainda não fechou */
  previsto: boolean;
  detalhe: boolean;
  /** resumo da empresa (só no relatório da empresa) */
  empresa: ResumoMesDTO | null;
  /** resultado da empresa no mês, do ponto de vista do usuário (sócio "você") */
  resultado: ResultadoMesDTO;
  /** resumo pessoal do usuário (nos dois relatórios) */
  pessoal: ResumoMesDTO;
  /** lançamentos da empresa no mês, sem os da categoria de reserva */
  lancamentosEmpresa: LancamentoDTO[];
  /** lançamentos pessoais do mês */
  lancamentosPessoais: LancamentoDTO[];
  /** últimos 6 meses do pessoal (com o repasse) */
  ultimosMeses: MesPessoalDTO[];
  /** saldo da reserva no início do mês */
  reservaInicioCentavos: number;
  clientes: Record<string, string>;
  projetos: Record<string, string>;
}
