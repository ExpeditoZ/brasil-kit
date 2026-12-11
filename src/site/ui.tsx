import { useState, type ReactNode } from "react";

export function Code({ children }: { children: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="code">
      <pre>
        <code>{children.trim()}</code>
      </pre>
      <button
        className="copy"
        onClick={() => {
          navigator.clipboard?.writeText(children.trim());
          setCopiado(true);
          setTimeout(() => setCopiado(false), 1500);
        }}
      >
        {copiado ? "Copiado ✓" : "Copiar"}
      </button>
    </div>
  );
}

export function Section({ id, title, lead, children }: { id: string; title: string; lead: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="section">
      <h2>
        <a href={`#${id}`} className="anchor" aria-hidden tabIndex={-1}>
          #
        </a>
        {title}
      </h2>
      <p className="lead">{lead}</p>
      {children}
    </section>
  );
}

export function Playground({ children }: { children: ReactNode }) {
  return (
    <div className="play">
      <span className="play-tag">Experimente</span>
      {children}
    </div>
  );
}

/** Resultado: verde para válido, vermelho para inválido, sempre com ícone e texto (não só cor). */
export function Status({ ok, children }: { ok: boolean | null; children: ReactNode }) {
  if (ok === null) return <div className="status idle">{children}</div>;
  return (
    <div className={`status ${ok ? "ok" : "bad"}`} role="status">
      <span aria-hidden>{ok ? "✓" : "✗"}</span> {children}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

export function Table({ rows }: { rows: [string, string][] }) {
  return (
    <table className="api">
      <tbody>
        {rows.map(([a, b]) => (
          <tr key={a}>
            <td>
              <code>{a}</code>
            </td>
            <td>{b}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
