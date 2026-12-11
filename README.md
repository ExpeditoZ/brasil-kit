# brasil-kit 🇧🇷

**Utilitários brasileiros em TypeScript, sem nenhuma dependência.**
CPF, CNPJ (inclusive o novo **alfanumérico**), CEP, telefone, **PIX copia-e-cola com QR Code**, boleto e valor por extenso. Até o gerador de QR Code foi escrito do zero.

👉 **Documentação interativa:** https://expeditoz.github.io/brasil-kit/

![Testes e deploy](https://github.com/ExpeditoZ/brasil-kit/actions/workflows/deploy.yml/badge.svg)

| PIX + QR Code | CNPJ alfanumérico | Boleto |
|---|---|---|
| ![Gerador de PIX com QR Code](docs/pix.png) | ![Validação de CNPJ alfanumérico](docs/cnpj.png) | ![Leitura de linha digitável](docs/boleto.png) |

## Por que fiz este projeto

Quase todo sistema brasileiro precisa validar CPF e CNPJ, formatar telefone, gerar PIX ou ler boleto, e cada projeto acaba copiando funções soltas da internet, sem testes. Eu quis reunir isso numa biblioteca pequena, tipada e testada contra os **documentos oficiais** (manual do PIX do Banco Central, exemplo do CNPJ alfanumérico da Receita, especificação dos boletos da Febraban). Escrever o gerador de QR Code do zero foi a parte mais difícil: envolve aritmética em corpo finito, Reed-Solomon e as regras de máscara da norma ISO/IEC 18004.

## Instalação

```bash
npm install github:ExpeditoZ/brasil-kit
```

Ou direto no navegador, sem instalar nada (o arquivo é servido pelo GitHub Pages):

```html
<script type="module">
  import { cpf, pix, qrcode } from "https://expeditoz.github.io/brasil-kit/brasil-kit.js";
</script>
```

## Uso

```ts
import { cpf, cnpj, cep, telefone, pix, boleto, qrcode, extenso } from "brasil-kit";

// Documentos
cpf.validar("529.982.247-25");           // true
cpf.formatar("5299822");                 // "529.982.2"  (serve como máscara de input)
cnpj.validar("12.ABC.345/01DE-35");      // true  (formato alfanumérico, válido desde jul/2026)
cnpj.gerar({ alfanumerico: true });      // CNPJ de teste
cep.uf("60110-001");                     // "CE"  (sem internet)
await cep.buscar("01001-000");           // endereço pelo ViaCEP
telefone.info("(85) 99999-8888");        // { uf: "CE", tipo: "celular", e164: "+5585999998888", ... }

// PIX
const codigo = pix.gerar({ chave: "529.982.247-25", nome: "Maria Souza", cidade: "Fortaleza", valor: 49.9 });
pix.ler(codigo);                         // { chave, nome, valor, txid, crcValido: true, ... }
qrcode.svg(codigo, { tamanhoPx: 240 });  // "<svg ...>"

// Boleto e valores
boleto.ler("00190.00009 02900.015831 40021.017187 1 16660000015990");
// { valido: true, banco: "001", valorCentavos: 15990, vencimento: "2026-12-20", ... }
extenso(1234.56);  // "mil duzentos e trinta e quatro reais e cinquenta e seis centavos"
```

## API

| Módulo | Funções |
|---|---|
| `cpf` | `validar`, `formatar`, `limpar`, `gerar`, `regiao` |
| `cnpj` | `validar`, `formatar`, `limpar`, `gerar`, `tipo` (matriz/filial), `alfanumerico` |
| `cep` | `validar`, `formatar`, `limpar`, `uf`, `buscar` (ViaCEP) |
| `telefone` | `info`, `validar`, `formatar`, `DDDS` |
| `pix` | `gerar`, `ler`, `validarChave`, `crc16`, `campos` |
| `boleto` | `ler`, `validar`, `formatar`, `fatorParaData`, `dataParaFator`, `montarBancario`, `modulo10` |
| `qrcode` | `gerar` (matriz), `svg` |
| — | `extenso`, `numeroPorExtenso` |

## Decisões técnicas

| Decisão | Por quê |
|---|---|
| **Zero dependências** | Instala rápido, não traz vulnerabilidades de terceiros e funciona igual no navegador e no Node. |
| **QR Code próprio** (ISO/IEC 18004) | Modo byte (UTF-8), versões 1 a 40, níveis L/M/Q/H com Reed-Solomon sobre GF(2⁸) e escolha da máscara pela penalidade da norma. Os testes desenham cada código como imagem e conferem o texto com um leitor independente (jsQR). |
| **CNPJ alfanumérico** | A Receita Federal passou a emitir CNPJs com letras em julho de 2026. No cálculo, cada caractere vale o código ASCII menos 48, o que mantém os CNPJs numéricos válidos. Testado com o exemplo oficial (`12.ABC.345/01DE-35`). |
| **PIX no padrão EMV do Banco Central** | Campos ID-tamanho-valor com CRC16-CCITT. Testado com o exemplo do manual do BR Code. Nome e cidade são normalizados (sem acento, no tamanho máximo) para os apps de banco aceitarem. |
| **Fator de vencimento de boleto** | O fator chegou a 9999 em 21/02/2025 e recomeçou em 1000. Como um mesmo fator tem duas datas possíveis, a biblioteca escolhe a mais próxima da data de referência. |
| **Valor por extenso com as regras do português** | “mil e cem” mas “mil duzentos e trinta”; “um milhão **de** reais”; feminino (“duzentas e uma”). Aceita centavos inteiros para evitar erros de ponto flutuante. |
| **Formatação que aceita entrada parcial** | `formatar` funciona enquanto a pessoa digita, então serve direto como máscara de input. |
| **Namespaces** (`cpf.validar`) | Nomes curtos e previsíveis, autocompletar ajuda a descobrir a API, e cada módulo pode ser importado separadamente. |

## Alternativas que descartei

| Alternativa | Por que não usei |
|---|---|
| Biblioteca pronta de QR Code (`qrcode`, `qrcode-generator`) | Traria uma dependência só para isso, e eu queria entender e controlar o algoritmo. O resultado tem só o que o PIX precisa (modo byte), em poucos KB. |
| Publicar no registro do npm | Exige conta e token de publicação. A instalação direto do GitHub (`npm install github:ExpeditoZ/brasil-kit`) funciona com tipos, e o script `prepare` compila na instalação. |
| Validar CNPJ só com regex | Regex confere o formato, não os dígitos verificadores. A biblioteca calcula os dois dígitos (módulo 11), inclusive com letras. |
| Classes (`new CPF("...")`) | Funções puras em namespaces (`cpf.validar`) são mais simples de testar, importar em partes e usar como máscara de input. |

## Problemas que enfrentei e como resolvi

- **O primeiro commit foi sem o código da biblioteca.** A linha `lib` no `.gitignore`, criada para ignorar a pasta compilada, também ignorava `src/lib`, onde fica o código-fonte. Percebi pelo repositório no GitHub e corrigi para `/lib/`, que só vale para a pasta da raiz.
- **Telefone com zero e operadora na frente.** Números como `0 21 85 99999-9999` (zero, código da operadora, DDD e número) e `0 85 99999-9999` não eram reconhecidos. A normalização passou a remover esses prefixos pelo tamanho do número antes de validar o DDD.
- **Data de vencimento ambígua no boleto.** O fator de vencimento chegou a 9999 em 21/02/2025 e recomeçou em 1000, então um mesmo fator corresponde a duas datas. A biblioteca escolhe a mais próxima de uma data de referência (por padrão, hoje).
- **A documentação ficava mais larga que a tela do celular.** Num grid CSS, a coluna `1fr` não encolhe abaixo do conteúdo, e os blocos de código largos esticavam a página para ~880 px. Troquei por `minmax(0, 1fr)`.
- **Testes de ponta a ponta instáveis no celular.** A rolagem suave (`scroll-behavior: smooth`) fazia o clique acontecer com o elemento ainda em movimento. A rolagem suave passou a valer só para quem não pediu menos movimento (`prefers-reduced-motion`), e os testes rodam com movimento reduzido.

## Limitações conhecidas

- O QR Code usa só o modo byte, suficiente para PIX e textos em geral, mas gera códigos um pouco maiores que os modos numérico e alfanumérico da norma.
- A consulta de endereço pelo CEP depende do ViaCEP, um serviço externo gratuito. A validação do formato e da faixa do estado funciona sem internet.
- Valida a estrutura e os dígitos dos documentos, não se eles existem de fato na Receita.

## Testes

- **65 testes unitários** (Vitest): dígitos verificadores, formatos parciais, geradores, faixas de CEP, DDDs, CRC16, ida e volta do PIX, exemplo oficial do Banco Central, boletos bancários e de arrecadação, fator de vencimento, extenso e QR Code decodificado por leitor independente em várias versões, níveis e máscaras.
- **5 cenários de ponta a ponta** (Playwright) no site de documentação, em **desktop e celular** (10 execuções), incluindo o `brasil-kit.js` publicado importado direto no navegador.

O GitHub Actions roda tudo a cada push e só publica no GitHub Pages se todos os testes passarem.

## Rodando localmente

```bash
npm install
npm test            # testes unitários
npm run dev         # site de documentação em http://localhost:5173/brasil-kit/
npm run build:lib   # compila a biblioteca para lib/ (com tipos .d.ts)
npx playwright install chromium
npm run test:e2e    # testes de ponta a ponta
```

## Estrutura

```
src/lib/     a biblioteca (sem dependências)
  cpf.ts  cnpj.ts  cep.ts  telefone.ts  pix.ts  boleto.ts  qrcode.ts  extenso.ts
  *.test.ts
src/site/    site de documentação interativo (React)
e2e/         testes Playwright
```

## Próximos passos

- Modos numérico e alfanumérico no QR Code, escolhidos automaticamente para gerar o menor código.
- Ler o QR Code do PIX a partir de uma imagem.
- Validação de inscrição estadual por UF.

---

Feito por **Expedito Farias de Melo** · [Portfólio](https://expeditoz.github.io/portfolio/) · [LinkedIn](https://www.linkedin.com/in/expedito-farias-de-melo-259b55342/)

Desenvolvido com apoio do Claude Code como par de programação.

Licença MIT.
