/** esqueleto mostrado na hora em que se troca de página, enquanto o servidor monta a nova */
export default function Carregando() {
  return (
    <div aria-busy="true" aria-label="Carregando">
      <div className="esq-top">
        <div className="esq" style={{ width: 200, height: 34 }} />
        <div className="esq" style={{ width: 170, height: 34 }} />
      </div>
      <div className="grid kpis">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="esq" style={{ height: 96 }} />)}
      </div>
      <div className="esq" style={{ height: 260, marginTop: 18 }} />
    </div>
  );
}
