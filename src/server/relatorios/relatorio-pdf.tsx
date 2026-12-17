import "server-only";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { brl as brlBase, nomeCompetencia } from "@/lib/format";
import type { LancamentoDTO } from "../dto/lancamento.dto";
import type { RelatorioMesDTO } from "../dto/relatorio.dto";
import type { ResultadoMesDTO } from "../dto/resultado.dto";

/**
 * Relatório mensal em PDF (A4). Usa as fontes padrão do PDF (Helvetica), que só têm o alfabeto latino:
 * todo texto passa por `t()`, que troca o que não existe nelas.
 */

const ESCURO = "#1d2330";
const CINZA = "#6b7280";
const CLARO = "#9aa1ad";
const LINHA = "#eceef2";
const BORDA = "#e3e6ec";
const VERDE = "#167a4d";
const VERMELHO = "#c0392b";
const TEAL = "#2dd4bf";
const COR_EMPRESA = "#7c9cff";
const COR_TERCEIRO = "#ffb454";

const WIN_ANSI = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");
const TROCAS: Record<string, string> = { "−": "-", "→": "->", "✓": "", "×": "x" };
/** deixa o texto só com caracteres que a Helvetica do PDF tem */
const t = (s: string) =>
  [...s].map((ch) => (ch.charCodeAt(0) <= 0xff || WIN_ANSI.has(ch) ? ch : (TROCAS[ch] ?? ""))).join("");
const brl = (c: number) => t(brlBase(c));
const pc = (v: number, total: number) =>
  total ? `${((v / total) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "0%";
const pctBp = (bp: number) => `${(bp / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const mesCurto = (c: string) => `${nomeCompetencia(c).slice(0, 3)}/${c.slice(2, 4)}`;
/** mistura a cor com branco (fundo claro da faixa da categoria) */
function tint(hex: string, a = 0.11) {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const mix = (v: number) => Math.round(v * a + 255 * (1 - a)).toString(16).padStart(2, "0");
  return `#${mix((n >> 16) & 255)}${mix((n >> 8) & 255)}${mix(n & 255)}`;
}

const s = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 46, paddingHorizontal: 40, fontFamily: "Helvetica", fontSize: 8.6, color: ESCURO, lineHeight: 1.35 },
  bold: { fontFamily: "Helvetica-Bold" },
  head: { flexDirection: "row", alignItems: "center", borderBottomWidth: 2, borderBottomColor: ESCURO, paddingBottom: 6, marginBottom: 8 },
  logo: { width: 22, height: 22, marginRight: 8 },
  headT: { fontFamily: "Helvetica-Bold", fontSize: 11 },
  headSub: { fontSize: 7.5, color: CINZA },
  headR: { marginLeft: "auto", alignItems: "flex-end" },
  headMes: { fontFamily: "Helvetica-Bold", fontSize: 12 },
  linhaR: { flexDirection: "row", alignItems: "center", fontSize: 7.5, color: CINZA, marginTop: 1 },
  foot: { position: "absolute", left: 40, right: 40, bottom: 20, flexDirection: "row", justifyContent: "space-between", fontSize: 6.8, color: CLARO, borderTopWidth: 1, borderTopColor: LINHA, paddingTop: 4 },
  tag: { fontFamily: "Helvetica-Bold", fontSize: 6.3, paddingVertical: 1, paddingHorizontal: 4, borderRadius: 3, textTransform: "uppercase" },
  secao: { flexDirection: "row", alignItems: "center", marginTop: 12, marginBottom: 5 },
  secaoBarra: { width: 3.5, height: 11, borderRadius: 2, marginRight: 6 },
  secaoT: { fontFamily: "Helvetica-Bold", fontSize: 10.5 },
  secaoD: { marginLeft: "auto", fontSize: 7.5, color: CINZA },
  kRow: { flexDirection: "row", marginBottom: 5 },
  kc: { flex: 1, borderWidth: 1, borderColor: BORDA, borderRadius: 5, paddingVertical: 5, paddingHorizontal: 7, marginRight: 5 },
  kL: { fontSize: 7, color: CINZA },
  kV: { fontFamily: "Helvetica-Bold", fontSize: 11.5, marginTop: 1 },
  kS: { fontSize: 6.8, color: CINZA, marginTop: 1 },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: LINHA, paddingVertical: 3, paddingHorizontal: 4 },
  th: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: ESCURO, paddingVertical: 3, paddingHorizontal: 4 },
  thT: { fontFamily: "Helvetica-Bold", fontSize: 6.6, color: CINZA, textTransform: "uppercase" },
  tot: { flexDirection: "row", borderTopWidth: 1.5, borderTopColor: ESCURO, paddingVertical: 4, paddingHorizontal: 4, fontFamily: "Helvetica-Bold" },
  r: { textAlign: "right" },
  mut: { color: CINZA },
  peq: { fontSize: 6.8, color: CINZA },
  dot: { width: 6, height: 6, borderRadius: 1.5, marginRight: 4 },
  barra: { flexDirection: "row", height: 7, borderRadius: 3.5, overflow: "hidden", marginVertical: 4 },
  box: { borderWidth: 1, borderColor: BORDA, borderRadius: 5, padding: 7 },
  boxT: { flexDirection: "row", alignItems: "center", fontFamily: "Helvetica-Bold", fontSize: 9, marginBottom: 3 },
  fl: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2, borderBottomWidth: 1, borderBottomColor: LINHA, borderBottomStyle: "dashed" },
  nota: { fontSize: 6.8, color: CINZA, marginTop: 4, lineHeight: 1.4 },
  dois: { flexDirection: "row" },
});

/* ---------- peças ---------- */

const Tag = ({ tipo }: { tipo: "previsto" | "fechado" | "a pagar" | "pago" | "pendente" }) => {
  const amarelo = tipo === "previsto" || tipo === "a pagar" || tipo === "pendente";
  return <Text style={[s.tag, { backgroundColor: amarelo ? "#fff4e0" : "#e3f7ee", color: amarelo ? "#b26b00" : VERDE }]}>{tipo}</Text>;
};

const Dot = ({ cor }: { cor: string }) => <View style={[s.dot, { backgroundColor: cor }]} />;

function Barra({ partes, altura = 7 }: { partes: { cor: string; v: number }[]; altura?: number }) {
  const ps = partes.filter((p) => p.v > 0);
  if (!ps.length) return null;
  return (
    <View style={[s.barra, { height: altura }]}>
      {ps.map((p, i) => <View key={i} style={{ flexGrow: p.v, flexBasis: 0, backgroundColor: p.cor, marginLeft: i ? 1 : 0 }} />)}
    </View>
  );
}

function Secao({ titulo, cor = "#4f6bd8", direita, quebra }: { titulo: string; cor?: string; direita?: string; quebra?: boolean }) {
  return (
    <View style={s.secao} break={quebra} minPresenceAhead={60} wrap={false}>
      <View style={[s.secaoBarra, { backgroundColor: cor }]} />
      <Text style={s.secaoT}>{t(titulo)}</Text>
      {direita && <Text style={s.secaoD}>{t(direita)}</Text>}
    </View>
  );
}

type Kpi = { l: string; v: string; cor?: string; sub?: string; destaque?: boolean };
function Kpis({ itens }: { itens: Kpi[] }) {
  const linhas: Kpi[][] = [];
  for (let i = 0; i < itens.length; i += 4) linhas.push(itens.slice(i, i + 4));
  return (
    <>
      {linhas.map((l, i) => (
        <View key={i} style={s.kRow} wrap={false}>
          {[0, 1, 2, 3].map((j) => {
            const k = l[j];
            if (!k) return <View key={j} style={[s.kc, { borderWidth: 0 }, j === 3 ? { marginRight: 0 } : {}]} />;
            return (
              <View key={j} style={[s.kc, j === 3 ? { marginRight: 0 } : {}, k.destaque ? { backgroundColor: "#ecfbf8", borderColor: "#9fe6da" } : {}]}>
                <Text style={s.kL}>{t(k.l)}</Text>
                <Text style={[s.kV, k.cor ? { color: k.cor } : {}]}>{k.v}</Text>
                {k.sub && <Text style={s.kS}>{t(k.sub)}</Text>}
              </View>
            );
          })}
        </View>
      ))}
    </>
  );
}

/** tabela simples: `cols` = [flex, alinhar à direita] */
function Tabela({ cols, cab, linhas, total }: {
  cols: [number, boolean?][]; cab: string[]; linhas: ReactNode[][]; total?: ReactNode[];
}) {
  const cel = (c: ReactNode, j: number) => (
    <View key={j} style={{ flex: cols[j][0], paddingRight: 4 }}>
      {typeof c === "string" ? <Text style={cols[j][1] ? s.r : undefined}>{t(c)}</Text> : c}
    </View>
  );
  return (
    <View>
      <View style={s.th} wrap={false}>
        {cab.map((c, j) => <Text key={j} style={[s.thT, { flex: cols[j][0], paddingRight: 4 }, cols[j][1] ? s.r : {}]}>{t(c)}</Text>)}
      </View>
      {linhas.map((l, i) => <View key={i} style={s.tr} wrap={false}>{l.map(cel)}</View>)}
      {total && <View style={s.tot} wrap={false}>{total.map(cel)}</View>}
    </View>
  );
}

const Fl = ({ l, v, cor, negrito }: { l: ReactNode; v: string; cor?: string; negrito?: boolean }) => (
  <View style={[s.fl, negrito ? s.bold : {}]}>
    {typeof l === "string" ? <Text>{t(l)}</Text> : l}
    <Text style={cor ? { color: cor } : undefined}>{v}</Text>
  </View>
);

const ComDot = ({ cor, texto, sub }: { cor: string; texto: string; sub?: string }) => (
  <View>
    <View style={{ flexDirection: "row", alignItems: "center" }}><Dot cor={cor} /><Text>{t(texto)}</Text></View>
    {sub && <Text style={[s.peq, { marginLeft: 10 }]}>{t(sub)}</Text>}
  </View>
);

/* ---------- lançamentos agrupados por categoria (faixas) ---------- */

type Grupo = { id: string; nome: string; cor: string; itens: LancamentoDTO[]; total: number };
function agrupar(lista: LancamentoDTO[]): Grupo[] {
  const m = new Map<string, Grupo>();
  for (const l of lista) {
    const id = l.categoria?.id ?? "sem";
    const g = m.get(id) ?? { id, nome: l.categoria?.nome ?? "Sem categoria", cor: l.categoria?.cor ?? CLARO, itens: [], total: 0 };
    g.itens.push(l);
    g.total += l.totalCentavos;
    m.set(id, g);
  }
  return [...m.values()].sort((a, b) => b.total - a.total);
}

function LancamentosAgrupados({ lista, projetos }: { lista: LancamentoDTO[]; projetos: Record<string, string> }) {
  const grupos = agrupar(lista);
  const total = lista.reduce((x, l) => x + l.totalCentavos, 0);
  if (!lista.length) return <Text style={s.mut}>Nenhum lançamento.</Text>;
  return (
    <View>
      <View style={[s.th, { borderBottomWidth: 0 }]} wrap={false}>
        <Text style={[s.thT, { width: 46, color: CLARO }]}>Data</Text>
        <Text style={[s.thT, { flex: 1, color: CLARO }]}>{t("Descrição")}</Text>
        <Text style={[s.thT, s.r, { color: CLARO }]}>Valor</Text>
      </View>
      {grupos.map((g, i) => (
        <View key={g.id} style={{ marginTop: i ? 6 : 0 }}>
          <View wrap={false} minPresenceAhead={18}
            style={{ flexDirection: "row", alignItems: "center", backgroundColor: tint(g.cor), borderLeftWidth: 3, borderLeftColor: g.cor, paddingVertical: 5, paddingHorizontal: 7 }}>
            <Text style={[s.bold, { fontSize: 9.5 }]}>{t(g.nome)}</Text>
            <Text style={[s.peq, { marginLeft: 6 }]}>
              {t(`${g.itens.length} ${g.itens.length > 1 ? "lançamentos" : "lançamento"} · ${pc(g.total, total)}`)}
            </Text>
            <Text style={[s.bold, { marginLeft: "auto", fontSize: 10 }]}>{brl(g.total)}</Text>
          </View>
          {g.itens.map((l) => {
            const tags = [l.quantidade > 1 ? `${l.quantidade.toLocaleString("pt-BR")}x` : "", l.recorrente ? "recorrente" : "",
              l.projetoId && projetos[l.projetoId] ? projetos[l.projetoId] : "", l.tipo === "receita" && l.status === "pendente" ? "pendente" : ""].filter(Boolean);
            return (
              <View key={l.id} wrap={false}
                style={{ flexDirection: "row", alignItems: "center", borderLeftWidth: 3, borderLeftColor: tint(g.cor), borderBottomWidth: 1, borderBottomColor: "#f0f1f4", paddingVertical: 3, paddingLeft: 12, paddingRight: 7 }}>
                <Text style={{ width: 37, color: CLARO, fontSize: 7 }}>{dm(l.data)}</Text>
                <Text style={{ flex: 1, color: "#374151" }}>
                  {t(l.descricao)}
                  {tags.length > 0 && <Text style={{ color: CLARO, fontSize: 6.6 }}>{t(`   ${tags.join(" · ")}`)}</Text>}
                </Text>
                <Text style={{ color: "#374151" }}>{brl(l.totalCentavos)}</Text>
              </View>
            );
          })}
        </View>
      ))}
      <View style={[s.tot, { marginTop: 6, fontSize: 9 }]} wrap={false}>
        <Text style={{ flex: 1 }}>{t(`Total · ${lista.length} ${lista.length > 1 ? "lançamentos" : "lançamento"}`)}</Text>
        <Text>{brl(total)}</Text>
      </View>
    </View>
  );
}

/* ---------- cabeçalho e rodapé ---------- */

const CAMINHO_LOGO = path.join(process.cwd(), "public", "logo.png");
const LOGO = existsSync(CAMINHO_LOGO) ? { data: readFileSync(CAMINHO_LOGO), format: "png" as const } : null;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

function Cabecalho({ r }: { r: RelatorioMesDTO }) {
  const g = new Date(r.geradoEm);
  const gerado = `${g.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} ${g.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}`;
  return (
    <View style={s.head} fixed>
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      {LOGO && <Image src={LOGO} style={s.logo} />}
      <View>
        <Text style={s.headT}>{t(`Relatório mensal · ${r.escopo === "empresa" ? "Empresa" : "Pessoal"}`)}</Text>
        <Text style={s.headSub}>{t(`Controle Financeiro · ${r.escopo === "empresa" ? r.empresaNome : r.usuarioNome}`)}</Text>
      </View>
      <View style={s.headR}>
        <Text style={s.headMes}>{t(nomeCompetencia(r.competencia))}</Text>
        <View style={s.linhaR}><Tag tipo={r.previsto ? "previsto" : "fechado"} /><Text>{t(`  gerado em ${gerado}`)}</Text></View>
      </View>
    </View>
  );
}

function Rodape({ r }: { r: RelatorioMesDTO }) {
  return (
    <View style={s.foot} fixed>
      <Text>{t(`Controle Financeiro · relatório ${r.escopo} · ${nomeCompetencia(r.competencia)}${r.previsto ? " · valores previstos até o fechamento do mês" : ""}`)}</Text>
      <Text render={({ pageNumber, totalPages }) => `página ${pageNumber} de ${totalPages}`} />
    </View>
  );
}

/* ---------- de onde vem a renda do sócio ---------- */

function origens(x: ResultadoMesDTO) {
  const eu = x.socios.find((y) => y.voce);
  if (!eu) return null;
  const linhas = [
    { cor: COR_EMPRESA, nome: `${x.empresaNome} · operação própria`, v: eu.operacaoCentavos,
      regra: `${pctBp(eu.percentualBp)} do resto da operação própria (já sem a reserva)` },
    ...eu.porProjeto.map((pp) => {
      const p = x.projetos.find((y) => y.projeto.id === pp.projetoId)!;
      const emp = p?.participantes.find((y) => y.tipo === "empresa");
      return { cor: p?.projeto.cor ?? CLARO, nome: p?.projeto.nome ?? "Projeto", v: pp.valorCentavos,
        regra: `${pctBp(eu.percentualBp)} da parte da ${x.empresaNome} (${brlBase(p?.parteEmpresaCentavos ?? 0)}: ${pctBp(emp?.percentualBp ?? 0)} do lucro de ${brlBase(p?.lucroCentavos ?? 0)})` };
    }),
  ].filter((o) => o.v !== 0);
  return { eu, linhas };
}

/* ---------- relatório da empresa ---------- */

function Empresa({ r }: { r: RelatorioMesDTO }) {
  const e = r.empresa!;
  const x = r.resultado;
  const p = r.pessoal.pessoal;
  const reserva = e.reserva;
  const despesas = r.lancamentosEmpresa.filter((l) => l.tipo === "despesa");
  const receitas = r.lancamentosEmpresa.filter((l) => l.tipo === "receita");
  const projetosRec = x.projetos.reduce((a, y) => a + y.recebidoCentavos, 0);
  const terceiros = x.projetos.flatMap((y) => y.participantes.filter((z) => z.tipo === "terceiro" && z.valorCentavos > 0).map((z) => ({ ...z, projeto: y })));
  const aPagar = terceiros.filter((z) => !z.pagoEm);
  const clientesDistintos = new Set(receitas.map((l) => l.clienteId).filter(Boolean)).size;
  const o = origens(x);
  const sociosTxt = x.socios.map((y) => `${y.nome} ${pctBp(y.percentualBp)}`).join(" · ");
  const reservaTxt = x.reservaRegra === "lucro" ? `${pctBp(x.reservaPercentualBp)} do lucro` : "lançada na categoria de reserva";
  const contagem = (catId: string) => despesas.filter((l) => l.categoria?.id === catId).length;

  return (
    <>
      <Kpis itens={[
        { l: "Recebido", v: brl(x.recebimentosCentavos - x.aReceberCentavos), cor: VERDE,
          sub: [x.aReceberCentavos ? `+ ${brlBase(x.aReceberCentavos)} a receber` : "", projetosRec ? `${brlBase(projetosRec)} de projetos` : ""].filter(Boolean).join(" · ") || undefined },
        { l: "Repasses a terceiros", v: (x.repassesCentavos ? "- " : "") + brl(x.repassesCentavos), cor: x.repassesCentavos ? VERMELHO : undefined,
          sub: terceiros.length ? (aPagar.length ? `${aPagar.length} a pagar` : "todos pagos") : "nenhum no mês" },
        { l: `Receita da ${x.empresaNome}`, v: brl(x.receitaEmpresaCentavos), sub: "recebimentos - repasses" },
        { l: "Despesas", v: brl(x.despesasCentavos), cor: VERMELHO, sub: x.impostosCentavos ? `${brlBase(x.impostosCentavos)} de impostos` : undefined },
        { l: `Lucro da ${x.empresaNome}`, v: brl(x.lucroCentavos), cor: x.lucroCentavos < 0 ? VERMELHO : undefined, sub: x.aReceberCentavos ? "previsto, antes da reserva" : "antes da reserva" },
        { l: "Capital de giro", v: brl(reserva?.saldoCentavos ?? 0), sub: `+ ${brlBase(x.reservaCentavos)} no mês (${reservaTxt})` },
        ...x.socios.map((y) => ({
          l: `${y.nome} (${pctBp(y.percentualBp)})${y.voce ? " · você" : ""}`, v: brl(y.valorCentavos), destaque: true,
          sub: `${brlBase(y.operacaoCentavos)} operação${y.projetosCentavos ? ` · ${brlBase(y.projetosCentavos)} projetos` : ""}`,
        })),
      ]} />

      <Secao titulo="Como o lucro do mês foi dividido" />
      <Cascata linhas={[
        { op: "", nome: "Recebimentos", det: `${plural(receitas.length, "recebimento", "recebimentos")}${clientesDistintos ? ` de ${plural(clientesDistintos, "cliente", "clientes")}` : ""}`, v: x.recebimentosCentavos },
        { op: "-", nome: "Repasses a terceiros", det: terceiros.map((z) => `${z.nome} · ${pctBp(z.percentualBp)} do lucro do ${z.projeto.projeto.nome}`).join("; ") || "nenhum", v: x.repassesCentavos, cor: VERMELHO },
        { op: "=", nome: `Receita da ${x.empresaNome}`, v: x.receitaEmpresaCentavos, res: true },
        { op: "-", nome: "Despesas", det: `impostos ${brlBase(x.impostosCentavos)} · demais ${brlBase(x.despesasCentavos - x.impostosCentavos)}`, v: x.despesasCentavos, cor: VERMELHO },
        { op: "=", nome: `Lucro da ${x.empresaNome}`, v: x.lucroCentavos, res: true },
        { op: "-", nome: "Reserva (capital de giro)", det: `${reservaTxt} (não é despesa)`, v: x.reservaCentavos },
        { op: "=", nome: "A dividir entre os sócios", v: x.restoCentavos, res: true },
        ...x.socios.map((y) => ({
          op: ">", nome: `${y.nome} (${pctBp(y.percentualBp)})${y.voce ? " · você" : ""}`, socio: true, v: y.valorCentavos,
          det: `${brlBase(y.operacaoCentavos)} da operação própria${y.porProjeto.map((pp) => ` · ${brlBase(pp.valorCentavos)} do ${x.projetos.find((z) => z.projeto.id === pp.projetoId)?.projeto.nome ?? "projeto"}`).join("")}`,
        })),
      ]} />

      {o && p && (
        <>
          <Secao titulo={`Sua parte · ${o.eu.nome}`} cor={TEAL} direita={r.previsto ? "prevista até o fechamento do mês" : "mês fechado"} />
          <View style={s.dois} wrap={false}>
            <View style={[s.box, { flex: 1, marginRight: 8 }]}>
              <View style={s.boxT}><Text>De onde vem a sua renda</Text><Text style={[s.peq, { marginLeft: "auto" }]}>{brl(o.eu.valorCentavos)}</Text></View>
              <Barra partes={o.linhas.map((l) => ({ cor: l.cor, v: l.v }))} />
              {o.linhas.map((l, i) => (
                <View key={i} style={[s.fl, { borderBottomStyle: "solid" }]}>
                  <View style={{ flex: 1, paddingRight: 6 }}><ComDot cor={l.cor} texto={l.nome} sub={l.regra} /></View>
                  <View><Text style={s.r}>{brl(l.v)}</Text><Text style={[s.peq, s.r]}>{pc(l.v, o.eu.valorCentavos)}</Text></View>
                </View>
              ))}
            </View>
            <View style={[s.box, { flex: 1 }]}>
              <Text style={s.boxT}>Seu saldo no mês</Text>
              <Fl l={`Repasse da ${x.empresaNome}`} v={`+ ${brl(p.repasseCentavos)}`} cor={VERDE} />
              {p.receitasCentavos > 0 && <Fl l="Outras receitas" v={`+ ${brl(p.receitasCentavos)}`} cor={VERDE} />}
              <Fl l={`Gastos pessoais (${plural(r.lancamentosPessoais.filter((l) => l.tipo === "despesa").length, "lançamento", "lançamentos")})`} v={`- ${brl(p.despesasCentavos)}`} cor={VERMELHO} />
              <Fl l="Saldo do mês" v={brl(p.saldoMesCentavos)} negrito />
              <Fl l={<Text style={s.mut}>Saldo acumulado (meses fechados)</Text>} v={brl(p.acumuladoFechadoCentavos)} />
              {p.previsto && <Fl l={<Text style={s.mut}>{t(`Com ${nomeCompetencia(r.competencia).split(" ")[0].toLowerCase()} previsto`)}</Text>} v={brl(p.acumuladoComPrevistoCentavos)} />}
              <Text style={[s.boxT, { marginTop: 6 }]}>Seus gastos por categoria</Text>
              {r.pessoal.porCategoria.length === 0 && <Text style={s.mut}>Nenhum gasto no mês.</Text>}
              {r.pessoal.porCategoria.map((c) => (
                <Fl key={c.categoria.id} l={<ComDot cor={c.categoria.cor} texto={c.categoria.nome} />} v={`${brl(c.totalCentavos)} (${pc(c.totalCentavos, p.despesasCentavos)})`} />
              ))}
            </View>
          </View>
        </>
      )}

      <Secao titulo="Projetos com terceiros" cor="#b388ff" quebra />
      {x.projetos.length === 0 && <Text style={s.mut}>Nenhum projeto com movimento neste mês.</Text>}
      {x.projetos.map((y) => {
        const clientes = [...new Set(receitas.filter((l) => l.projetoId === y.projeto.id).map((l) => (l.clienteId && r.clientes[l.clienteId]) || l.descricao))];
        const custos = [...new Set(despesas.filter((l) => l.projetoId === y.projeto.id).map((l) => l.descricao))];
        return (
          <View key={y.projeto.id} style={[s.box, { marginBottom: 6 }]} wrap={false}>
            <View style={s.boxT}>
              <Dot cor={y.projeto.cor} /><Text>{t(y.projeto.nome)}</Text>
              <Text style={[s.peq, { marginLeft: "auto" }]}>{t(y.participantes.map((z) => `${z.tipo === "empresa" ? x.empresaNome : z.nome} ${pctBp(z.percentualBp)}`).join(" · "))}</Text>
            </View>
            <View style={s.dois}>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Fl l={`Recebido${clientes.length ? ` (${clientes.join(", ")})` : ""}`} v={brl(y.recebidoCentavos)} />
                <Fl l="- Impostos (proporcionais ao recebido)" v={brl(y.impostosCentavos)} />
                <Fl l={`- Custos do projeto${custos.length ? ` (${custos.join(", ")})` : ""}`} v={brl(y.custosCentavos)} />
                <Fl l="= Lucro do projeto" v={brl(y.lucroCentavos)} negrito cor={y.lucroCentavos < 0 ? VERMELHO : undefined} />
              </View>
              <View style={{ flex: 1 }}>
                <Barra partes={y.participantes.map((z) => ({ cor: z.tipo === "empresa" ? COR_EMPRESA : COR_TERCEIRO, v: z.percentualBp }))} />
                {y.participantes.map((z) => (
                  <View key={z.id} style={s.fl}>
                    <ComDot cor={z.tipo === "empresa" ? COR_EMPRESA : COR_TERCEIRO}
                      texto={z.tipo === "empresa" ? `${x.empresaNome} (${pctBp(z.percentualBp)})` : `${z.nome} (terceiro · ${pctBp(z.percentualBp)})`} />
                    <View style={{ flexDirection: "row", alignItems: "center" }}>
                      <Text>{brl(z.valorCentavos)}  </Text>
                      {z.tipo === "terceiro" && z.valorCentavos > 0 && <Tag tipo={z.pagoEm ? "pago" : "a pagar"} />}
                    </View>
                  </View>
                ))}
                <Text style={s.nota}>{t(`A parte da ${x.empresaNome} entra no faturamento da empresa; depois das despesas e da reserva, o resto é dividido entre os sócios (${sociosTxt}).`)}</Text>
              </View>
            </View>
          </View>
        );
      })}

      <Secao titulo="Repasses a terceiros" cor={COR_TERCEIRO}
        direita={terceiros.length ? `${aPagar.length} a pagar · ${brlBase(aPagar.reduce((a, z) => a + z.valorCentavos, 0))}` : undefined} />
      {terceiros.length === 0 ? <Text style={s.mut}>Nenhum repasse neste mês.</Text> : (
        <Tabela cols={[[2.2], [1.6], [2.6], [1.2, true], [1.1, true]]} cab={["Projeto", "Para", "Base do cálculo", "Valor", "Situação"]}
          linhas={terceiros.map((z) => [
            <ComDot key="p" cor={z.projeto.projeto.cor} texto={z.projeto.projeto.nome} />, z.nome,
            <Text key="b" style={s.mut}>{t(`${pctBp(z.percentualBp)} do lucro de ${brlBase(z.projeto.lucroCentavos)}`)}</Text>,
            brl(z.valorCentavos),
            <View key="s" style={{ alignItems: "flex-end" }}>{z.pagoEm ? <Tag tipo="pago" /> : <Tag tipo="a pagar" />}</View>,
          ])}
          total={["Total", "", "", brl(x.repassesCentavos), ""]} />
      )}

      <Secao titulo="Recebimentos" cor="#3ecf8e" direita={`${receitas.length} · ${brlBase(x.recebimentosCentavos)}`} />
      {receitas.length === 0 ? <Text style={s.mut}>Nenhum recebimento neste mês.</Text> : (
        <Tabela cols={[[0.7], [2.4], [2.4], [1.3, true], [1, true]]} cab={["Data", "Cliente", "Origem", "Valor", "% do total"]}
          linhas={receitas.map((l) => [
            dm(l.data),
            <View key="c"><Text>{t((l.clienteId && r.clientes[l.clienteId]) || l.descricao)}</Text>{l.status === "pendente" && <View style={{ flexDirection: "row" }}><Tag tipo="pendente" /></View>}</View>,
            l.projetoId && r.projetos[l.projetoId]
              ? <ComDot key="o" cor={x.projetos.find((z) => z.projeto.id === l.projetoId)?.projeto.cor ?? "#b388ff"} texto={r.projetos[l.projetoId]} />
              : <Text key="o" style={s.mut}>{t(`${x.empresaNome} · operação própria`)}</Text>,
            brl(l.totalCentavos),
            pc(l.totalCentavos, x.recebimentosCentavos),
          ])}
          total={["Total", "", "", brl(receitas.reduce((a, l) => a + l.totalCentavos, 0)), "100%"]} />
      )}

      <Secao titulo="Despesas por categoria" cor="#ff6b6b" direita={brlBase(x.despesasCentavos)} />
      {e.porCategoria.length === 0 ? <Text style={s.mut}>Nenhuma despesa neste mês.</Text> : (
        <>
          <Barra partes={e.porCategoria.map((c) => ({ cor: c.categoria.cor, v: c.totalCentavos }))} altura={8} />
          <Tabela cols={[[3.5], [1.2, true], [1.4, true], [1.4, true]]} cab={["Categoria", "Lançamentos", "Valor", "% das despesas"]}
            linhas={e.porCategoria.map((c) => [<ComDot key="c" cor={c.categoria.cor} texto={c.categoria.nome} />, String(contagem(c.categoria.id)), brl(c.totalCentavos), pc(c.totalCentavos, x.despesasCentavos)])}
            total={["Total", String(despesas.length), brl(x.despesasCentavos), "100%"]} />
        </>
      )}

      {reserva && (
        <>
          <Secao titulo="Capital de giro" cor="#4dd0e1" />
          <View style={s.dois} wrap={false}>
            <View style={[s.box, { flex: 1, marginRight: 8 }]}>
              <Fl l="Saldo no início do mês" v={brl(r.reservaInicioCentavos)} />
              <Fl l={x.reservaRegra === "lucro" ? `+ Entrada (${pctBp(x.reservaPercentualBp)} do lucro de ${brlBase(x.lucroCentavos)})` : "+ Entrada (lançada na categoria de reserva)"} v={brl(reserva.entradasMesCentavos)} cor={VERDE} />
              <Fl l="- Saídas no mês" v={brl(reserva.saidasMesCentavos)} />
              <Fl l="Saldo no fim do mês" v={brl(reserva.saldoCentavos)} negrito />
            </View>
            <View style={{ flex: 1 }}>
              {reserva.saidasMes.length === 0
                ? <Text style={s.nota}>Nenhuma saída registrada no mês. A reserva não entra nas despesas.</Text>
                : <Tabela cols={[[0.8], [3], [1.3, true]]} cab={["Data", "Motivo", "Valor"]}
                    linhas={reserva.saidasMes.map((z) => [dm(z.data), z.motivo, brl(z.valorCentavos)])} />}
            </View>
          </View>
        </>
      )}

      {r.detalhe && (
        <>
          <Secao titulo="Todos os lançamentos de despesa" quebra direita={`${despesas.length} · ${brlBase(x.despesasCentavos)}`} />
          <LancamentosAgrupados lista={despesas} projetos={r.projetos} />
          {p?.socio && (
            <>
              <Secao titulo="Seus lançamentos pessoais" cor={TEAL} direita={`${r.lancamentosPessoais.filter((l) => l.tipo === "despesa").length} · ${brlBase(p.despesasCentavos)}`} />
              <LancamentosAgrupados lista={r.lancamentosPessoais.filter((l) => l.tipo === "despesa")} projetos={r.projetos} />
            </>
          )}
        </>
      )}
    </>
  );
}

type LinhaCascata = { op: string; nome: string; det?: string; v: number; cor?: string; res?: boolean; socio?: boolean };
function Cascata({ linhas }: { linhas: LinhaCascata[] }) {
  return (
    <View>
      {linhas.map((l, i) => (
        <View key={i} wrap={false}
          style={[s.tr, { paddingVertical: 3.2 }, l.res ? { backgroundColor: "#f5f6f9" } : {}]}>
          <Text style={{ width: 12, color: CINZA, textAlign: "center" }}>{l.op}</Text>
          <Text style={[{ width: 150 }, l.res ? s.bold : {}, l.socio ? { color: "#0f766e" } : {}]}>{t(l.nome)}</Text>
          <Text style={[{ flex: 1, paddingRight: 6 }, l.socio ? { color: "#0f766e" } : s.mut]}>{t(l.det ?? "")}</Text>
          <Text style={[s.r, l.res ? s.bold : {}, l.cor ? { color: l.cor } : {}, l.socio ? { color: "#0f766e" } : {}]}>{brl(l.v)}</Text>
        </View>
      ))}
    </View>
  );
}

/* ---------- relatório pessoal ---------- */

function Pessoal({ r }: { r: RelatorioMesDTO }) {
  const p = r.pessoal.pessoal;
  const despesas = r.lancamentosPessoais.filter((l) => l.tipo === "despesa");
  const receitas = r.lancamentosPessoais.filter((l) => l.tipo === "receita");
  const totalDesp = despesas.reduce((a, l) => a + l.totalCentavos, 0);
  const totalRec = receitas.reduce((a, l) => a + l.totalCentavos, 0);
  const o = origens(r.resultado);

  if (!p?.socio) {
    return (
      <>
        <Kpis itens={[
          { l: "Receitas", v: brl(totalRec), cor: VERDE },
          { l: "Despesas", v: brl(totalDesp), cor: VERMELHO },
          { l: "Saldo do mês", v: brl(totalRec - totalDesp), cor: totalRec - totalDesp >= 0 ? VERDE : VERMELHO },
          { l: "Lançamentos", v: String(r.lancamentosPessoais.length) },
        ]} />
        <Text style={s.nota}>{t("Vincule o seu usuário a um sócio (npm run socio:vincular) para ver aqui o seu repasse da empresa.")}</Text>
        <PessoalCategorias r={r} entrada={totalRec} />
        <PessoalLancamentos r={r} />
      </>
    );
  }

  const entrada = p.repasseCentavos + p.receitasCentavos;
  return (
    <>
      <Kpis itens={[
        { l: `Repasse da ${p.empresaNome}`, v: brl(p.repasseCentavos), cor: VERDE, destaque: true, sub: `${pctBp(p.socio.percentualBp)} do lucro após a reserva` },
        { l: "Despesas pessoais", v: brl(p.despesasCentavos), cor: VERMELHO, sub: entrada ? `${pc(p.despesasCentavos, entrada)} do que entrou` : undefined },
        { l: "Saldo do mês", v: brl(p.saldoMesCentavos), cor: p.saldoMesCentavos >= 0 ? VERDE : VERMELHO, sub: `repasse${p.receitasCentavos ? " + receitas" : ""} - despesas` },
        p.previsto
          ? { l: "Saldo acumulado", v: brl(p.acumuladoFechadoCentavos), sub: `com este mês previsto: ${brlBase(p.acumuladoComPrevistoCentavos)}` }
          : { l: "Saldo acumulado", v: brl(p.acumuladoComPrevistoCentavos), sub: p.desde ? `desde ${p.desde.slice(5)}/${p.desde.slice(0, 4)}` : undefined },
      ]} />

      {o && (
        <>
          <Secao titulo="De onde vem o seu repasse" cor={TEAL} direita={`${p.socio.nome} · ${pctBp(p.socio.percentualBp)} da divisão de lucros`} />
          <Barra partes={o.linhas.map((l) => ({ cor: l.cor, v: l.v }))} />
          <Tabela cols={[[2.3], [4], [1.3, true], [0.8, true]]} cab={["Origem", "Como foi calculado", "Valor", "%"]}
            linhas={o.linhas.map((l) => [<ComDot key="o" cor={l.cor} texto={l.nome} />, <Text key="r" style={s.mut}>{t(l.regra)}</Text>, brl(l.v), pc(l.v, o.eu.valorCentavos)])}
            total={[
              <View key="t" style={{ flexDirection: "row", alignItems: "center" }}><Text style={s.bold}>{"Repasse do mês  "}</Text><Tag tipo={p.previsto ? "previsto" : "fechado"} /></View>,
              "", brl(o.eu.valorCentavos), "100%",
            ]} />
          {p.previsto && <Text style={s.nota}>{t(`O repasse é previsto até o fechamento do mês: pode mudar conforme a ${p.empresaNome} recebe e gasta. Na virada do mês ele passa a fechado.`)}</Text>}
        </>
      )}

      <PessoalCategorias r={r} entrada={entrada} sobra={p.saldoMesCentavos} />

      {r.ultimosMeses.length > 0 && (
        <>
          <Secao titulo={`Últimos ${r.ultimosMeses.length} meses`} />
          <Tabela cols={[[1.3], [3], [1.3, true], [1.3, true], [1.3, true]]} cab={["Mês", "", "Repasse", "Despesas", "Saldo"]}
            linhas={r.ultimosMeses.map((m) => {
              const max = Math.max(...r.ultimosMeses.map((z) => z.repasse + z.receitas), 1);
              return [
                <View key="m" style={{ flexDirection: "row", alignItems: "center" }}><Text>{t(mesCurto(m.competencia))}  </Text>{m.previsto && <Tag tipo="previsto" />}</View>,
                <Barra key="b" altura={6} partes={[{ cor: TEAL, v: m.repasse + m.receitas }, { cor: LINHA, v: max - m.repasse - m.receitas + 1 }]} />,
                brl(m.repasse + m.receitas), brl(m.despesas),
                <Text key="s" style={[s.r, { color: m.saldo >= 0 ? VERDE : VERMELHO }]}>{brl(m.saldo)}</Text>,
              ];
            })} />
        </>
      )}

      <PessoalLancamentos r={r} />
    </>
  );
}

function PessoalCategorias({ r, entrada, sobra }: { r: RelatorioMesDTO; entrada: number; sobra?: number }) {
  const cats = r.pessoal.porCategoria;
  const despesas = r.lancamentosPessoais.filter((l) => l.tipo === "despesa");
  const temRepasse = sobra !== undefined;
  return (
    <>
      <Secao titulo={temRepasse ? "Para onde foi o seu repasse" : "Gastos por categoria"} cor="#ff6b6b" />
      {cats.length === 0 ? <Text style={s.mut}>Nenhum gasto no mês.</Text> : (
        <>
          <Barra altura={9} partes={[...cats.map((c) => ({ cor: c.categoria.cor, v: c.totalCentavos })), { cor: TEAL, v: Math.max(sobra ?? 0, 0) }]} />
          <Tabela cols={[[3.5], [1.2, true], [1.4, true], [1.4, true]]} cab={["Categoria", "Lançamentos", "Valor", temRepasse ? "% do que entrou" : "% das despesas"]}
            linhas={[
              ...cats.map((c) => [<ComDot key="c" cor={c.categoria.cor} texto={c.categoria.nome} />,
                String(despesas.filter((l) => l.categoria?.id === c.categoria.id).length), brl(c.totalCentavos),
                pc(c.totalCentavos, temRepasse ? entrada : r.pessoal.despesasCentavos)]),
              ...(temRepasse ? [[<ComDot key="s" cor={TEAL} texto="Sobrou (saldo do mês)" />, "", brl(sobra!), pc(Math.max(sobra!, 0), entrada)]] : []),
            ]}
            total={temRepasse ? ["Entrou no mês", String(despesas.length), brl(entrada), "100%"] : ["Total", String(despesas.length), brl(r.pessoal.despesasCentavos), "100%"]} />
        </>
      )}
    </>
  );
}

function PessoalLancamentos({ r }: { r: RelatorioMesDTO }) {
  if (!r.detalhe) return null;
  const p = r.pessoal.pessoal;
  const despesas = r.lancamentosPessoais.filter((l) => l.tipo === "despesa");
  const receitas = r.lancamentosPessoais.filter((l) => l.tipo === "receita");
  const totalDesp = despesas.reduce((a, l) => a + l.totalCentavos, 0);
  const temRepasse = !!p?.socio && p.repasseCentavos !== 0;
  const totalRec = receitas.reduce((a, l) => a + l.totalCentavos, 0) + (temRepasse ? p!.repasseCentavos : 0);
  const fim = `${r.competencia}-${new Date(Number(r.competencia.slice(0, 4)), Number(r.competencia.slice(5, 7)), 0).getDate()}`;
  return (
    <>
      <Secao titulo="Todos os lançamentos" quebra direita={`${plural(despesas.length, "despesa", "despesas")} · ${brlBase(totalDesp)}`} />
      {(temRepasse || receitas.length > 0) && (
        <View style={{ marginBottom: 8 }}>
          <View wrap={false} style={{ flexDirection: "row", alignItems: "center", backgroundColor: tint(TEAL), borderLeftWidth: 3, borderLeftColor: TEAL, paddingVertical: 5, paddingHorizontal: 7 }}>
            <Text style={[s.bold, { fontSize: 9.5 }]}>Receitas</Text>
            <Text style={[s.bold, { marginLeft: "auto", fontSize: 10, color: VERDE }]}>{brl(totalRec)}</Text>
          </View>
          {temRepasse && (
            <View wrap={false} style={{ flexDirection: "row", alignItems: "center", borderLeftWidth: 3, borderLeftColor: tint(TEAL), borderBottomWidth: 1, borderBottomColor: "#f0f1f4", paddingVertical: 3, paddingLeft: 12, paddingRight: 7 }}>
              <Text style={{ width: 37, color: CLARO, fontSize: 7 }}>{dm(fim)}</Text>
              <Text style={{ flex: 1, color: "#374151" }}>
                {t(`Repasse da ${p!.empresaNome} (${pctBp(p!.socio!.percentualBp)} do lucro)`)}
                <Text style={{ color: CLARO, fontSize: 6.6 }}>{t(`   automático · ${p!.previsto ? "previsto" : "fechado"}`)}</Text>
              </Text>
              <Text style={{ color: VERDE }}>+ {brl(p!.repasseCentavos)}</Text>
            </View>
          )}
          {receitas.map((l) => (
            <View key={l.id} wrap={false} style={{ flexDirection: "row", alignItems: "center", borderLeftWidth: 3, borderLeftColor: tint(TEAL), borderBottomWidth: 1, borderBottomColor: "#f0f1f4", paddingVertical: 3, paddingLeft: 12, paddingRight: 7 }}>
              <Text style={{ width: 37, color: CLARO, fontSize: 7 }}>{dm(l.data)}</Text>
              <Text style={{ flex: 1, color: "#374151" }}>{t(l.descricao)}</Text>
              <Text style={{ color: VERDE }}>+ {brl(l.totalCentavos)}</Text>
            </View>
          ))}
        </View>
      )}
      <LancamentosAgrupados lista={despesas} projetos={r.projetos} />
    </>
  );
}

/* ---------- documento ---------- */

export function RelatorioMesPdf({ r }: { r: RelatorioMesDTO }) {
  const titulo = `Relatório ${r.escopo} · ${nomeCompetencia(r.competencia)}`;
  return (
    <Document title={t(titulo)} author="Controle Financeiro" creator="Controle Financeiro" language="pt-BR">
      <Page size="A4" style={s.page}>
        <Cabecalho r={r} />
        {r.escopo === "empresa" ? <Empresa r={r} /> : <Pessoal r={r} />}
        <Rodape r={r} />
      </Page>
    </Document>
  );
}
