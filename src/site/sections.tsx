import { useMemo, useState } from "react";
import { boleto, cep, cnpj, cpf, extenso, pix, qrcode, telefone } from "../lib";
import type { Endereco } from "../lib/cep";
import type { NivelCorrecao } from "../lib/qrcode";
import { Code, Field, Playground, Section, Status, Table } from "./ui";

const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBR = (iso: string) => iso.split("-").reverse().join("/");

export function CpfSection() {
  const [v, setV] = useState("529.982.247-25");
  const ok = cpf.limpar(v).length === 11 ? cpf.validar(v) : null;
  return (
    <Section id="cpf" title="CPF" lead="Valida, formata (inclusive enquanto a pessoa digita), gera CPFs de teste e informa a região fiscal de emissão.">
      <Playground>
        <Field label="CPF">
          <input value={v} onChange={(e) => setV(cpf.formatar(e.target.value))} inputMode="numeric" aria-label="CPF" />
        </Field>
        <div className="row">
          <button className="btn" onClick={() => setV(cpf.gerar({ formatado: true }))}>
            Gerar CPF válido
          </button>
        </div>
        <Status ok={ok}>{ok === null ? "Digite os 11 dígitos" : ok ? `CPF válido · emitido em ${cpf.regiao(v)}` : "CPF inválido: dígito verificador não confere"}</Status>
      </Playground>
      <Code>{`
import { cpf } from "brasil-kit";

cpf.validar("529.982.247-25");    // true
cpf.formatar("52998224725");      // "529.982.247-25"
cpf.formatar("5299822");          // "529.982.2"  (máscara de input)
cpf.gerar({ formatado: true });   // CPF aleatório válido, para testes
cpf.regiao("529.982.247-25");     // "ES e RJ"`}</Code>
    </Section>
  );
}

export function CnpjSection() {
  const [v, setV] = useState("12.ABC.345/01DE-35");
  const ok = cnpj.limpar(v).length === 14 ? cnpj.validar(v) : null;
  return (
    <Section
      id="cnpj"
      title="CNPJ (numérico e alfanumérico)"
      lead={
        <>
          Desde julho de 2026 a Receita Federal emite CNPJs com <strong>letras</strong> nas 12 primeiras posições. A validação aceita os dois formatos: cada caractere vale o seu código ASCII menos 48 no cálculo do
          dígito verificador.
        </>
      }
    >
      <Playground>
        <Field label="CNPJ">
          <input value={v} onChange={(e) => setV(cnpj.formatar(e.target.value))} aria-label="CNPJ" autoCapitalize="characters" />
        </Field>
        <div className="row">
          <button className="btn" onClick={() => setV(cnpj.gerar({ formatado: true }))}>
            Gerar numérico
          </button>
          <button className="btn" onClick={() => setV(cnpj.gerar({ formatado: true, alfanumerico: true }))}>
            Gerar alfanumérico
          </button>
        </div>
        <Status ok={ok}>
          {ok === null
            ? "Digite os 14 caracteres"
            : ok
              ? `CNPJ válido · ${cnpj.alfanumerico(v) ? "formato alfanumérico (novo)" : "formato numérico"} · ${cnpj.tipo(v)}`
              : "CNPJ inválido: dígito verificador não confere"}
        </Status>
      </Playground>
      <Code>{`
import { cnpj } from "brasil-kit";

cnpj.validar("11.222.333/0001-81");   // true  (numérico)
cnpj.validar("12.ABC.345/01DE-35");   // true  (alfanumérico)
cnpj.formatar("12abc34501de35");      // "12.ABC.345/01DE-35"
cnpj.tipo("11.222.333/0001-81");      // "matriz"
cnpj.gerar({ alfanumerico: true });   // CNPJ de teste no formato novo`}</Code>
    </Section>
  );
}

export function CepSection() {
  const [v, setV] = useState("01001-000");
  const [end, setEnd] = useState<Endereco | null | "carregando" | "erro">(null);
  const valido = cep.validar(v);
  async function buscar() {
    setEnd("carregando");
    try {
      setEnd((await cep.buscar(v)) ?? "erro");
    } catch {
      setEnd("erro");
    }
  }
  return (
    <Section id="cep" title="CEP" lead="Valida, formata e descobre o estado pela faixa do CEP sem internet. Para o endereço completo, consulta a API gratuita do ViaCEP.">
      <Playground>
        <Field label="CEP">
          <input
            value={v}
            onChange={(e) => {
              setV(cep.formatar(e.target.value));
              setEnd(null);
            }}
            inputMode="numeric"
            aria-label="CEP"
          />
        </Field>
        <div className="row">
          <button className="btn" onClick={buscar} disabled={!valido || end === "carregando"}>
            {end === "carregando" ? "Buscando…" : "Buscar endereço (ViaCEP)"}
          </button>
        </div>
        <Status ok={cep.limpar(v).length === 8 ? valido : null}>{valido ? `CEP válido · estado ${cep.uf(v) ?? "?"} (pela faixa, sem internet)` : "Digite os 8 dígitos"}</Status>
        {end && end !== "carregando" && (
          <div className="result-box" aria-live="polite">
            {end === "erro" ? "CEP não encontrado ou sem conexão." : `${end.logradouro || "(sem logradouro)"}, ${end.bairro} · ${end.cidade}/${end.uf} · DDD ${end.ddd}`}
          </div>
        )}
      </Playground>
      <Code>{`
import { cep } from "brasil-kit";

cep.validar("60110-001");   // true
cep.formatar("60110001");   // "60110-001"
cep.uf("60110-001");        // "CE"  (sem internet)

await cep.buscar("01001-000");
// { logradouro: "Praça da Sé", bairro: "Sé", cidade: "São Paulo", uf: "SP", ddd: "11", ... }`}</Code>
    </Section>
  );
}

export function TelefoneSection() {
  const [v, setV] = useState("(85) 99999-8888");
  const i = telefone.info(v);
  return (
    <Section id="telefone" title="Telefone" lead="Confere o DDD na lista da Anatel, diferencia celular de fixo, formata e devolve o formato internacional (+55…) usado no WhatsApp e em chaves PIX.">
      <Playground>
        <Field label="Telefone">
          <input value={v} onChange={(e) => setV(telefone.formatar(e.target.value))} inputMode="tel" aria-label="Telefone" />
        </Field>
        <Status ok={v.replace(/\D/g, "").length >= 10 ? !!i : null}>
          {i ? `${i.tipo === "celular" ? "Celular" : "Fixo"} · DDD ${i.ddd} (${i.uf}) · ${i.e164}` : v.replace(/\D/g, "").length >= 10 ? "Telefone inválido (DDD inexistente ou número fora do padrão)" : "Digite DDD + número"}
        </Status>
      </Playground>
      <Code>{`
import { telefone } from "brasil-kit";

telefone.info("(85) 99999-8888");
// { ddd: "85", uf: "CE", tipo: "celular", e164: "+5585999998888", ... }
telefone.validar("(20) 99999-8888");  // false (DDD 20 não existe)
telefone.formatar("8533334444");      // "(85) 3333-4444"`}</Code>
    </Section>
  );
}

export function PixSection() {
  const [d, setD] = useState({ chave: "529.982.247-25", nome: "Maria Souza", cidade: "Fortaleza", valor: "49,90", txid: "", descricao: "" });
  const [nivel, setNivel] = useState<NivelCorrecao>("M");
  const [leitura, setLeitura] = useState("");
  const set = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value });

  const r = useMemo(() => {
    try {
      const valor = d.valor.trim() ? Number(d.valor.replace(/\./g, "").replace(",", ".")) : undefined;
      const codigo = pix.gerar({ ...d, valor, txid: d.txid || undefined, descricao: d.descricao || undefined });
      return { codigo, svg: qrcode.svg(codigo, { nivel, aumentarNivel: false }) };
    } catch (e) {
      return { erro: (e as Error).message };
    }
  }, [d, nivel]);
  const tipo = pix.validarChave(d.chave)?.tipo;

  let lido: ReturnType<typeof pix.ler> | string | null = null;
  if (leitura.trim()) {
    try {
      lido = pix.ler(leitura);
    } catch (e) {
      lido = (e as Error).message;
    }
  }

  return (
    <Section
      id="pix"
      title="PIX copia-e-cola + QR Code"
      lead="Gera o código PIX (BR Code no padrão EMV do Banco Central, com CRC16) e o QR Code, sem servidor e sem biblioteca externa. Também lê um código e mostra o que tem dentro."
    >
      <Playground>
        <div className="pix-grid">
          <div className="pix-form">
            <Field label="Chave PIX" hint={tipo ? `Tipo detectado: ${tipo}` : "CPF, CNPJ, e-mail, telefone (+55…) ou chave aleatória"}>
              <input value={d.chave} onChange={set("chave")} aria-label="Chave PIX" />
            </Field>
            <div className="two">
              <Field label="Nome de quem recebe">
                <input value={d.nome} onChange={set("nome")} maxLength={40} aria-label="Nome de quem recebe" />
              </Field>
              <Field label="Cidade">
                <input value={d.cidade} onChange={set("cidade")} aria-label="Cidade" />
              </Field>
            </div>
            <div className="two">
              <Field label="Valor (R$)" hint="Vazio: quem paga digita">
                <input value={d.valor} onChange={set("valor")} inputMode="decimal" aria-label="Valor" />
              </Field>
              <Field label="Identificador (opcional)">
                <input value={d.txid} onChange={set("txid")} aria-label="Identificador" />
              </Field>
            </div>
            <Field label="Mensagem (opcional)">
              <input value={d.descricao} onChange={set("descricao")} aria-label="Mensagem" />
            </Field>
          </div>
          <div className="pix-out">
            {"erro" in r ? (
              <Status ok={false}>{r.erro}</Status>
            ) : (
              <>
                <div className="qr" dangerouslySetInnerHTML={{ __html: r.svg }} aria-label="QR Code do PIX" role="img" />
                <div className="seg" role="radiogroup" aria-label="Nível de correção">
                  {(["L", "M", "Q", "H"] as NivelCorrecao[]).map((n) => (
                    <button key={n} role="radio" aria-checked={nivel === n} className={nivel === n ? "on" : ""} onClick={() => setNivel(n)} title={`Correção ${n}`}>
                      {n}
                    </button>
                  ))}
                </div>
                <textarea readOnly value={r.codigo} rows={4} aria-label="Código PIX copia e cola" onFocus={(e) => e.target.select()} />
                <button className="btn primary" onClick={() => navigator.clipboard?.writeText(r.codigo)}>
                  Copiar código
                </button>
              </>
            )}
          </div>
        </div>
      </Playground>
      <Code>{`
import { pix, qrcode } from "brasil-kit";

const codigo = pix.gerar({
  chave: "529.982.247-25",      // CPF, CNPJ, e-mail, telefone ou aleatória
  nome: "Maria Souza",
  cidade: "Fortaleza",
  valor: 49.9,                  // opcional
});
// "00020126330014br.gov.bcb.pix0111529982247255204000053039865405..."

document.querySelector("#qr").innerHTML = qrcode.svg(codigo, { tamanhoPx: 240 });

pix.ler(codigo);   // { chave, nome, cidade, valor, txid, crcValido: true, ... }`}</Code>

      <h3>Ler um PIX copia-e-cola</h3>
      <Playground>
        <Field label="Cole um código PIX">
          <textarea value={leitura} onChange={(e) => setLeitura(e.target.value)} rows={3} placeholder="00020126..." aria-label="Código PIX para ler" />
        </Field>
        <div className="row">
          <button className="btn" onClick={() => setLeitura("00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D")}>
            Usar o exemplo do Banco Central
          </button>
        </div>
        {lido &&
          (typeof lido === "string" ? (
            <Status ok={false}>{lido}</Status>
          ) : (
            <>
              <Status ok={lido.crcValido}>{lido.crcValido ? "CRC confere: o código está íntegro" : "CRC não confere: o código foi alterado ou digitado errado"}</Status>
              <Table
                rows={[
                  ["Recebedor", `${lido.nome} · ${lido.cidade}`],
                  ["Chave", `${lido.chave || "—"}${lido.tipoChave ? ` (${lido.tipoChave})` : ""}`],
                  ["Valor", lido.valor !== undefined ? brl(Math.round(lido.valor * 100)) : "aberto (quem paga digita)"],
                  ["Identificador", lido.txid || "—"],
                  ...(lido.descricao ? [["Mensagem", lido.descricao] as [string, string]] : []),
                  ...(lido.url ? [["Cobrança dinâmica", lido.url] as [string, string]] : []),
                ]}
              />
            </>
          ))}
      </Playground>
    </Section>
  );
}

const BOLETO_EXEMPLO = boleto.formatar(boleto.montarBancario({ banco: "001", vencimento: "2026-12-20", valorCentavos: 15990, campoLivre: "0000002900015834002101718" }));

export function BoletoSection() {
  const [v, setV] = useState(BOLETO_EXEMPLO);
  let r: ReturnType<typeof boleto.ler> | string | null = null;
  if (v.replace(/\D/g, "").length >= 47) {
    try {
      r = boleto.ler(v);
    } catch (e) {
      r = (e as Error).message;
    }
  }
  return (
    <Section
      id="boleto"
      title="Boleto"
      lead="Valida a linha digitável (módulos 10 e 11), aponta qual campo tem dígito errado e extrai valor, vencimento e código de barras. Funciona com boletos bancários (47 dígitos) e contas de consumo e tributos (48 dígitos)."
    >
      <Playground>
        <Field label="Linha digitável" hint="Exemplo fictício gerado pela própria biblioteca">
          <textarea value={v} onChange={(e) => setV(e.target.value)} rows={2} aria-label="Linha digitável" />
        </Field>
        {r === null ? (
          <Status ok={null}>Cole uma linha digitável</Status>
        ) : typeof r === "string" ? (
          <Status ok={false}>{r}</Status>
        ) : (
          <>
            <Status ok={r.valido}>{r.valido ? "Linha digitável válida" : r.erros.join(" ")}</Status>
            <Table
              rows={[
                ["Tipo", r.tipo === "bancario" ? `Bancário · banco ${r.banco}` : `Arrecadação · ${r.segmento}`],
                ["Valor", r.valorCentavos ? brl(r.valorCentavos) : "não informado"],
                ["Vencimento", r.vencimento ? dataBR(r.vencimento) : "sem vencimento"],
                ["Código de barras", r.codigoBarras],
              ]}
            />
          </>
        )}
      </Playground>
      <Code>{`
import { boleto } from "brasil-kit";

boleto.ler("00190.00009 02900.015831 40021.017187 1 16660000015990");
// { tipo: "bancario", valido: true, banco: "001", valorCentavos: 15990,
//   vencimento: "2026-12-20", codigoBarras: "00191166600000159900000002900015834002101718", erros: [] }

boleto.validar(linha);   // true / false`}</Code>
      <p className="muted small">
        O fator de vencimento chegou a 9999 em 21/02/2025 e recomeçou em 1000. A biblioteca escolhe a data mais próxima de hoje (ou da data de referência que você passar).
      </p>
    </Section>
  );
}

export function ExtensoSection() {
  const [v, setV] = useState("1.234,56");
  const n = Number(v.replace(/\./g, "").replace(",", "."));
  let texto = "";
  try {
    texto = v.trim() && Number.isFinite(n) ? extenso(n) : "";
  } catch (e) {
    texto = (e as Error).message;
  }
  return (
    <Section id="extenso" title="Valor por extenso" lead="Para recibos, cheques e contratos. Segue as regras do português: “mil e cem”, “um milhão de reais”, “duzentas e uma” no feminino.">
      <Playground>
        <Field label="Valor (R$)">
          <input value={v} onChange={(e) => setV(e.target.value)} inputMode="decimal" aria-label="Valor para escrever por extenso" />
        </Field>
        <div className="result-box big" aria-live="polite">
          {texto || "—"}
        </div>
      </Playground>
      <Code>{`
import { extenso, numeroPorExtenso } from "brasil-kit";

extenso(1234.56);                        // "mil duzentos e trinta e quatro reais e cinquenta e seis centavos"
extenso(123456, { centavos: true });     // mesmo resultado, sem ponto flutuante
extenso(1_000_000);                      // "um milhão de reais"
numeroPorExtenso(201, { feminino: true }); // "duzentas e uma"`}</Code>
    </Section>
  );
}

export function QrSection() {
  const [t, setT] = useState("https://expeditoz.github.io/brasil-kit/");
  const [nivel, setNivel] = useState<NivelCorrecao>("M");
  let info: ReturnType<typeof qrcode.gerar> | null = null;
  let svg = "";
  let erro = "";
  try {
    if (t) {
      info = qrcode.gerar(t, { nivel, aumentarNivel: false });
      svg = qrcode.svg(t, { nivel, aumentarNivel: false });
    }
  } catch (e) {
    erro = (e as Error).message;
  }
  return (
    <Section
      id="qrcode"
      title="QR Code (escrito do zero)"
      lead="Implementação própria da norma ISO/IEC 18004: modo byte (UTF-8), versões 1 a 40, quatro níveis de correção com Reed-Solomon e escolha automática da máscara de menor penalidade. Os testes conferem cada código com um leitor independente."
    >
      <Playground>
        <div className="pix-grid">
          <div>
            <Field label="Texto ou link">
              <textarea value={t} onChange={(e) => setT(e.target.value)} rows={3} aria-label="Texto do QR Code" />
            </Field>
            <div className="seg" role="radiogroup" aria-label="Nível de correção">
              {(["L", "M", "Q", "H"] as NivelCorrecao[]).map((n) => (
                <button key={n} role="radio" aria-checked={nivel === n} className={nivel === n ? "on" : ""} onClick={() => setNivel(n)}>
                  {n} · {{ L: "7%", M: "15%", Q: "25%", H: "30%" }[n]}
                </button>
              ))}
            </div>
            {info && (
              <p className="muted small">
                Versão {info.versao} · {info.tamanho}×{info.tamanho} módulos · máscara {info.mascara} · {new TextEncoder().encode(t).length} bytes
              </p>
            )}
            {erro && <Status ok={false}>{erro}</Status>}
          </div>
          <div className="pix-out">{svg && <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label="QR Code gerado" />}</div>
        </div>
      </Playground>
      <Code>{`
import { qrcode } from "brasil-kit";

qrcode.svg("https://exemplo.com.br", { nivel: "Q", tamanhoPx: 200 });  // string <svg>…</svg>

const qr = qrcode.gerar("Olá!");  // { versao, tamanho, nivel, mascara, matriz: boolean[][] }
// desenhe a matriz como quiser: canvas, terminal, PDF...`}</Code>
    </Section>
  );
}
