# OMR Campanha

Aplicacao para gerar folhas OMR de contatos de campanha, receber fotos das folhas preenchidas pelo WhatsApp, interpretar as marcacoes e atualizar uma Table do Pipefy.

## Fluxo Principal

1. Uma planilha `.xlsx` e colocada em `data/entrada`.
2. O sistema gera PDFs das folhas em `data/folhas/pdf`.
3. Para cada folha gerada, o sistema salva um mapa JSON em `data/mapas`.
4. A folha impressa e preenchida manualmente.
5. A foto da folha e enviada pelo WhatsApp.
6. O sistema le o QR Code, detecta os marcadores, corrige a perspectiva e le as bolinhas.
7. O JSON da folha e atualizado com o tipo de contato lido.
8. Os contatos atualizados sao sincronizados com uma Table do Pipefy.

O telefone e usado como chave unica para encontrar o registro na Table do Pipefy.

## Requisitos

- Node.js
- npm
- Conta no Pipefy com token de API
- WhatsApp conectado via `whatsapp-web.js`

## Instalacao

Instale as dependencias:

```bash
npm install
```

Instale o Chromium usado pelo Playwright:

```bash
npx playwright install chromium
```

Dependencias usadas no projeto:

```bash
npm install playwright xlsx qrcode
npm install chokidar
npm install whatsapp-web.js qrcode-terminal
npm install puppeteer
npm install sharp
npm install pdf-poppler
npm install dotenv
npm install zxing-wasm
```

## Configuracao

Crie um arquivo `.env` na raiz do projeto:

```env
PIPEFY_TOKEN=seu_token_pipefy
PIPEFY_TABLE_ID=id_da_table
PIPEFY_FIELD_ID_TELEFONE=id_do_campo_telefone
PIPEFY_FIELD_ID_TIPO_CONTATO=id_do_campo_tipo_contato
```

O arquivo `.env` deve ficar fora do versionamento.

## Como Rodar

```bash
npm start
```

Ao iniciar, a aplicacao sobe:

- watcher da pasta `data/entrada`
- cliente WhatsApp

Na primeira conexao do WhatsApp, leia o QR Code exibido no terminal.

## Estrutura De Pastas

```txt
data/
  entrada/              Planilhas XLSX de entrada
  controle/             Controle de arquivos ja processados
  folhas/pdf/           PDFs gerados
  mapas/                JSONs das folhas geradas
  recebidos/whatsapp/   Fotos recebidas pelo WhatsApp

generator/
  services/             Servicos de geracao de folha, PDF, QR Code e mapa
  templates/            Template HTML/CSS da folha

reader/
  arquivos/             Validacao e salvamento de midia recebida
  bolinhas/             Leitura OMR das bolinhas
  folha/                QR Code, marcadores, normalizacao e processamento da folha
  mapas/                Atualizacao do JSON da folha com a leitura
  pipefy/               Integracao com Pipefy Table
  whatsapp/             Inicializacao e manipulacao de mensagens WhatsApp

watchers/
  entrada-xlsx-watcher.js
```

## Planilha De Entrada

A planilha deve ter contatos com nome e telefone.

Colunas aceitas para nome:

```txt
Nome
nome
NOME
Nome completo
nome completo
```

Colunas aceitas para telefone:

```txt
Telefone
telefone
TELEFONE
Celular
celular
CELULAR
Whatsapp
whatsapp
WHATSAPP
```

Cada folha gerada contem ate 17 contatos.

## Geracao Das Folhas

Quando um `.xlsx` e detectado em `data/entrada`, o sistema:

1. Le os contatos da planilha.
2. Divide os contatos em grupos de 17.
3. Gera um PDF por folha.
4. Gera um QR Code com o numero da folha.
5. Salva um mapa JSON correspondente em `data/mapas`.

O controle de arquivos ja processados fica em:

```txt
data/controle/processados.json
```

## Leitura Da Foto

Quando uma imagem chega pelo WhatsApp, o sistema:

1. Verifica se o arquivo e uma imagem suportada.
2. Le o QR Code da folha.
3. Extrai o numero da folha.
4. Detecta os marcadores pretos.
5. Corrige a perspectiva da imagem.
6. Le as bolinhas.
7. Avalia a qualidade da leitura.
8. Atualiza o mapa JSON da folha.
9. Sincroniza os contatos atualizados com o Pipefy.

Linhas sem marcacao sao aceitas. Isso permite enviar uma folha com apenas um contato marcado sem invalidar a foto.

## Tipos De Contato

Valores internos usados no JSON:

```txt
apoiador
indeciso
naoApoia
```

Valores enviados para o Pipefy:

```txt
Apoiador(a) 2026
Indeciso(a) 2026
Nao apoia 2026
```

## Pipefy

A integracao com o Pipefy usa uma Table.

O sistema procura o registro da Table pelo telefone e atualiza o campo de tipo de contato.

Configuracoes usadas:

```env
PIPEFY_TABLE_ID
PIPEFY_FIELD_ID_TELEFONE
PIPEFY_FIELD_ID_TIPO_CONTATO
```

O telefone do JSON da folha deve ser o mesmo telefone armazenado no Pipefy.

## Testes

Rodar todos os testes:

```bash
npm test
```

Validar sintaxe de arquivos especificos:

```bash
node --check reader/folha/processar-folha-recebida.js
node --check reader/bolinhas/ler-bolinhas-folha-normalizada.js
node --check reader/bolinhas/avaliar-qualidade-leitura-bolinhas.js
node --check reader/pipefy/pipefy-client.js
node --check reader/pipefy/sincronizar-contatos-pipefy-service.js
```

## Observacoes

- A leitura da imagem nao conhece o Pipefy.
- O Pipefy recebe apenas contatos ja resolvidos pelo mapa JSON.
- O mapa JSON e a camada intermediaria entre folha lida e CRM.
- Fotos com linhas vazias continuam validas.
- Fotos com multiplas marcacoes ou baixa confianca podem ser recusadas.

## Gitignore Recomendado

```gitignore
node_modules/
.env
data/recebidos/
```

Avalie se `data/mapas` e `data/folhas/pdf` devem ser versionados ou tratados como arquivos gerados localmente.
