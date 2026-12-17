import { brl, competenciaAtual, dataBR, MESES } from "@/lib/format";
import { pct } from "@/lib/format";
import type { ResumoMesDTO } from "@/server/dto/dashboard.dto";

const nomeMes = (c: string) => MESES[Number(c.slice(5, 7)) - 1].toLowerCase();

interface Linha { rotulo: string; valor: number; sinal?: "−"; destaque?: boolean; nota?: string }

/**
 * Cartão principal do mês. O número grande é o que você tem acumulado (saldo, no Pessoal; capital de giro,
 * na Empresa) e o previsto do mês fica logo abaixo, em letra menor.
 */
export function HeroMes({ r, competencia }: { r: ResumoMesDTO; competencia: string }) {
  const aberto = competencia >= competenciaAtual();
  const mes = nomeMes(competencia);
  const { pagamentos } = r;
  let rotulo: string, selo: { texto: string; aviso: boolean }, valor: number, previsto: string | null, linhas: Linha[];
  let progresso: { pct: number; texto: string } | null;

  if (r.escopo === "empresa") {
    const x = r.resultado!;
    const caixa = r.reserva;
    rotulo = "Capital de giro";
    valor = caixa ? (aberto ? caixa.saldoCentavos - caixa.entradasMesCentavos : caixa.saldoCentavos) : 0;
    previsto = caixa && aberto ? `${brl(caixa.saldoCentavos)} com ${mes} previsto` : null;
    selo = x.aReceberCentavos > 0 ? { texto: "Aguardando recebimentos", aviso: true } : { texto: "Tudo recebido", aviso: false };
    linhas = [
      { rotulo: x.aReceberCentavos > 0 ? "Lucro previsto" : "Lucro do mês", valor: x.lucroCentavos, destaque: true },
      { rotulo: x.reservaRegra === "lucro" ? `Reserva (${pct(x.reservaPercentualBp)})` : "Reserva", valor: x.reservaCentavos, sinal: "−" },
      { rotulo: "A dividir entre os sócios", valor: x.restoCentavos },
    ];
    progresso = x.recebimentosCentavos > 0
      ? { pct: Math.round(((x.recebimentosCentavos - x.aReceberCentavos) / x.recebimentosCentavos) * 100), texto: "recebido" }
      : null;
  } else {
    const p = r.pessoal!;
    rotulo = "Saldo acumulado";
    valor = p.previsto ? p.acumuladoFechadoCentavos : p.acumuladoComPrevistoCentavos;
    previsto = p.previsto ? `${brl(p.acumuladoComPrevistoCentavos)} com ${mes} previsto` : null;
    selo = p.previsto ? { texto: "Repasse previsto", aviso: true } : { texto: "Mês fechado", aviso: false };
    linhas = [
      { rotulo: "Entram", valor: p.repasseCentavos + p.receitasCentavos, nota: p.receitasCentavos > 0 ? "repasse + outras receitas" : "repasse da empresa" },
      { rotulo: "Saem", valor: p.despesasCentavos, sinal: "−" },
      { rotulo: p.previsto ? `Previsto sobrar em ${mes}` : `Sobrou em ${mes}`, valor: p.saldoMesCentavos, destaque: true },
    ];
    const total = pagamentos.pagoCentavos + pagamentos.faltaPagarCentavos;
    progresso = total > 0 ? { pct: Math.round((pagamentos.pagoCentavos / total) * 100), texto: "das despesas pagas" } : null;
  }

  const prox = pagamentos.proxima;
  return (
    <section className="hm" aria-label={rotulo}>
      <div className="hm-topo">
        <span>{rotulo}</span>
        <span className={`tag ${selo.aviso ? "warn" : "on"}`}>{selo.texto}</span>
      </div>
      <div className={`hm-valor ${valor < 0 ? "bad" : ""}`}>{brl(valor)}</div>
      <div className="hm-prev">{previsto ?? " "}</div>

      <dl className="hm-linhas">
        {linhas.map((l) => (
          <div key={l.rotulo} className={l.destaque ? "dest" : ""}>
            <dt>{l.rotulo}{l.nota && <small>{l.nota}</small>}</dt>
            <dd className={l.destaque && l.valor < 0 ? "bad" : ""}>{l.sinal ? `${l.sinal} ` : ""}{brl(l.valor)}</dd>
          </div>
        ))}
      </dl>

      <div className="hm-duo">
        <div>
          <small>Falta pagar</small>
          <b>{brl(pagamentos.faltaPagarCentavos)}</b>
          <small>{pagamentos.quantidadePendentes === 0 ? "tudo pago" : `${pagamentos.quantidadePendentes} ${pagamentos.quantidadePendentes === 1 ? "conta" : "contas"}`}</small>
        </div>
        <div>
          <small>Próxima conta</small>
          <b>{prox ? brl(prox.totalCentavos) : "—"}</b>
          <small className={prox?.atrasada ? "warn" : ""}>{prox ? `${prox.descricao} · ${dataBR(prox.data).slice(0, 5)}${prox.atrasada ? " · atrasada" : ""}` : "nenhuma pendente"}</small>
        </div>
      </div>

      {progresso && (
        <div className="hm-prog">
          <div className="barra"><i style={{ width: `${progresso.pct}%` }} /></div>
          <small>{progresso.pct}% {progresso.texto}</small>
        </div>
      )}
    </section>
  );
}
