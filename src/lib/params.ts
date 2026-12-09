import { COMPETENCIA_RE } from "@/server/lib/competencia";
import { competenciaAtual } from "./format";

export type SP = Promise<Record<string, string | string[] | undefined>>;

/** lê ?c=AAAA-MM e ?e=pessoal|empresa com valores padrão */
export async function lerFiltros(searchParams: SP) {
  const sp = await searchParams;
  const c = typeof sp.c === "string" && COMPETENCIA_RE.test(sp.c) ? sp.c : competenciaAtual();
  const e = sp.e === "pessoal" ? "pessoal" : "empresa";
  return { competencia: c, escopo: e as "pessoal" | "empresa", sp };
}
