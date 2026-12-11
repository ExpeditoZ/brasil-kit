import { useEffect, useState } from "react";
import { BoletoSection, CepSection, CnpjSection, CpfSection, ExtensoSection, PixSection, QrSection, TelefoneSection } from "./sections";
import { Code } from "./ui";

const NAV = [
  ["inicio", "Começando"],
  ["cpf", "CPF"],
  ["cnpj", "CNPJ"],
  ["cep", "CEP"],
  ["telefone", "Telefone"],
  ["pix", "PIX + QR"],
  ["boleto", "Boleto"],
  ["extenso", "Por extenso"],
  ["qrcode", "QR Code"],
];

export default function App() {
  const [ativo, setAtivo] = useState("inicio");
  // O conteúdo é renderizado pelo React depois do carregamento: rola até a âncora do link.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(
      (es) => {
        const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setAtivo(vis.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    document.querySelectorAll("section[id]").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);

  const base = `${location.origin}${import.meta.env.BASE_URL}`;
  return (
    <div className="layout">
      <aside className="side">
        <a className="brand" href="#inicio">
          <span className="logo" aria-hidden>bk</span> brasil-kit
        </a>
        <nav aria-label="Seções">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className={ativo === id ? "on" : ""} aria-current={ativo === id ? "true" : undefined}>
              {label}
            </a>
          ))}
        </nav>
        <a className="gh" href="https://github.com/ExpeditoZ/brasil-kit" target="_blank" rel="noreferrer">
          Código no GitHub ↗
        </a>
      </aside>
      <main className="content">
        <section id="inicio" className="hero section">
          <p className="eyebrow">Biblioteca TypeScript · zero dependências · MIT</p>
          <h1>Utilitários brasileiros que cabem em qualquer projeto</h1>
          <p className="lead">
            CPF, CNPJ (inclusive o novo <strong>alfanumérico</strong>), CEP, telefone, <strong>PIX copia-e-cola com QR Code</strong>, boleto e valor por extenso. Tudo em funções pequenas, testadas e
            sem nenhuma dependência: até o gerador de QR Code foi escrito do zero.
          </p>
          <div className="badges">
            <span>65 testes</span>
            <span>0 dependências</span>
            <span>Navegador e Node</span>
            <span>Tipos incluídos</span>
          </div>
          <h3>Instalar pelo GitHub (npm)</h3>
          <Code>{`npm install github:ExpeditoZ/brasil-kit`}</Code>
          <h3>Ou importar direto no navegador, sem instalar nada</h3>
          <Code>{`
<script type="module">
  import { cpf, pix, qrcode } from "${base}brasil-kit.js";

  console.log(cpf.validar("529.982.247-25"));  // true
</script>`}</Code>
        </section>
        <CpfSection />
        <CnpjSection />
        <CepSection />
        <TelefoneSection />
        <PixSection />
        <BoletoSection />
        <ExtensoSection />
        <QrSection />
        <footer className="foot muted small">
          Feito por <a href="https://expeditoz.github.io/portfolio/">Expedito Farias de Melo</a> · Licença MIT · Os exemplos usam dados fictícios.
        </footer>
      </main>
    </div>
  );
}
