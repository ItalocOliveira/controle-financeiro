import "server-only";
import { COMPETENCIA_RE } from "./competencia";

/** Regras de negócio configuráveis por ambiente (ver .env.example). */
const desde = process.env.RESERVA_SOBRE_LUCRO_DESDE?.trim();

export const REGRAS = {
  nomeEmpresa: process.env.NOME_EMPRESA?.trim() || "Empresa",
  /** reserva em caixa, em pontos-base, sobre o lucro da empresa (500 = 5%) */
  reservaBp: Math.round(Number(process.env.RESERVA_PERCENTUAL ?? 5) * 100),
  /** competência a partir da qual a reserva é calculada sobre o lucro (antes: lançamentos da categoria de reserva) */
  reservaSobreLucroDesde: desde && COMPETENCIA_RE.test(desde) ? desde : "2000-01",
};

export const reservaSobreLucro = (competencia: string) => competencia >= REGRAS.reservaSobreLucroDesde;
