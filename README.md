# WhatsApp Crawler -> Excel (TypeScript)

Projeto em TypeScript para entrar no WhatsApp Web via QR Code, varrer conversas diretas (1:1), coletar nome, numero de telefone e mensagens dos ultimos dias, e gerar um Excel profissional com duas abas:

- `Contatos`
- `Mensagens`

## Requisitos

- Node.js 20+
- Google Chrome/Chromium instalado
- Opcional: definir `PUPPETEER_EXECUTABLE_PATH` se o Chromium nao estiver no path padrao

## Instalar dependencias

```bash
npm install
```

## Rodar

```bash
npm run dev
```

Por padrao o projeto roda com `headless=true`.
No primeiro run, sera exibido o QR no terminal para autenticar.

## Parametros opcionais

```bash
npm run dev -- --days 15 --out ./output --headless true --max-per-chat 5000 --session default
```

- `--days` quantidade de dias para buscar (default: `15`)
- `--out` pasta de saida do arquivo Excel (default: `./output`)
- `--headless` `true` ou `false` (default: `true`)
- `--max-per-chat` limite maximo de mensagens carregadas por conversa (default: `Infinity`, sem limite)
- `--session` identificador da sessao local do WhatsApp (default: `default`)

## Testes

```bash
npm test
```

## Build TypeScript

```bash
npm run build
```

## Estrutura

- `src/index.ts`: fluxo principal (auth + coleta + export)
- `src/domain.ts`: regras de negocio e transformacao
- `src/excel.ts`: montagem e estilo da planilha
- `src/cli.ts`: parsing de argumentos de linha de comando
- `test/domain.test.ts`: testes unitarios
