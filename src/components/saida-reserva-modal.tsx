"use client";

import { useState } from "react";
import type { ReservaDTO } from "@/server/dto/reserva.dto";
import { brl, dataBR, hojeISO, paraCentavos } from "@/lib/format";
import { api } from "./api";
import { Campo, Modal, useAcao } from "./ui";

export function SaidaReservaModal({ aberto, onFechar, reserva }: { aberto: boolean; onFechar: () => void; reserva: ReservaDTO }) {
  const { executar, erro, setErro, ocupado } = useAcao();
  const [valor, setValor] = useState("");
  const [data, setData] = useState(hojeISO());
  const [motivo, setMotivo] = useState("");

  function salvar() {
    const v = paraCentavos(valor);
    if (!v) return setErro("Informe um valor maior que zero.");
    executar(() => api("/api/reserva/saidas", "POST", { valorCentavos: v, data, motivo }), () => {
      setValor("");
      setMotivo("");
      onFechar();
    });
  }

  return (
    <Modal
      titulo="Registrar saída da reserva"
      aberto={aberto}
      onFechar={onFechar}
      acoes={<><button className="btn" onClick={onFechar}>Cancelar</button><button className="btn primary" onClick={salvar} disabled={ocupado}>Registrar saída</button></>}
    >
      <p className="hint" style={{ textAlign: "left" }}>Saldo disponível: <b>{brl(reserva.saldoCentavos)}</b></p>
      <div className="two">
        <Campo rotulo="Valor (R$)"><input className="input" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0,00" autoFocus /></Campo>
        <Campo rotulo="Data"><input className="input" type="date" value={data} onChange={(e) => setData(e.target.value)} /></Campo>
      </div>
      <Campo rotulo="Motivo"><input className="input" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: conserto do notebook" /></Campo>
      {reserva.saidasMes.length > 0 && (
        <div className="panel" style={{ marginTop: 16, padding: 12 }}>
          <h2 style={{ marginBottom: 8, fontSize: 13 }}>Saídas deste mês</h2>
          <table><tbody>
            {reserva.saidasMes.map((s) => (
              <tr key={s.id}><td>{dataBR(s.data)}</td><td>{s.motivo}</td><td className="r" style={{ color: "var(--bad)" }}>− {brl(s.valorCentavos)}</td></tr>
            ))}
          </tbody></table>
        </div>
      )}
      {erro && <div className="erro-box">{erro}</div>}
    </Modal>
  );
}
