# Ferramentas do projeto

## Auditoria SEO — repetível a cada lote

```
npm run build && npx next start -p 3111 &
node docs/ferramentas/auditoria-rastrear.mjs        # rastreia e grava paginas.json
node docs/ferramentas/auditoria-analisar.mjs        # inventário + problemas + schema
node docs/ferramentas/auditoria-canibalizacao.mjs   # sobreposição semântica + âncoras
```

O rastreador segue links a partir da home em navegador real, então mede a
profundidade de clique de verdade — não a que o sitemap sugere. Separa links
internos por região (cabeçalho, rodapé, trilha, corpo) porque só o link de
corpo sinaliza importância; menu e rodapé apontam para tudo e não dizem nada.

A análise de canibalização usa similaridade de cosseno sobre title, H1 e
headings com peso maior que o corpo. Acima de 0,8 é disputa real; entre 0,55 e
0,7 é padrão a vigiar.

O inventário de setembro de 2026 está em `auditoria-2026-09-inventario.txt`,
para comparação depois de cada lote.

## Extração de vetor

- `cff.py` — interpretador de charstrings CFF Type 2. Extrai contornos de
  glifos de fontes embutidas em PDF/AI.
- `selo.py` — converte o content stream do `.ai` do logo em SVG, com formas e
  degradês. Ver `docs/04-design-system.md`.

## Materiais para baixar

- `gerar-modelo-ficha-epi.py` — gera `public/modelos/ficha-de-entrega-de-epi.pdf`
  e `.xlsx`, o modelo para baixar do artigo da ficha. Lê o termo do próprio
  artigo e o domínio de `src/config/empresa.ts`: mudou o termo, rodar de novo.
  Precisa de `pip install openpyxl reportlab`. Os arquivos saem com
  `X-Robots-Tag: noindex` (ver `next.config.ts`).

## Auditoria de title/description e CTR

```
node docs/ferramentas/auditoria-ctr.mjs    # score 0-100 por URL, precisa de paginas.json
```

Seis das dez dimensões são calculadas por regra e quatro são julgamento
declarado no próprio arquivo. O score NÃO é CTR medido — é heurística, e
existe para comparar antes e depois de uma alteração, não para prever clique.

`marco-zero-2026-09-titles.txt` é o estado das 43 URLs em setembro de 2026:
title, H1 e description com os comprimentos. É a linha de base da segunda
auditoria, que só faz sentido quando houver amostra no Search Console.

## Teste de navegador (regra dos seis passos)

```
npm run build && npx next start -p 3000
node docs/ferramentas/qa-navegador.mjs
```

Roda em toda mudança no site (CLAUDE.md, "Toda mudança no site passa por
estes seis passos"). Percorre todas as rotas do sitemap em 1280px e num
celular emulado (Pixel 7): status 200, um H1, nenhum erro de JavaScript nem
console.error, nenhuma requisição do site com erro, nenhuma imagem quebrada,
todo link de WhatsApp para wa.me com o número de `empresa.ts`, e, no
celular, o menu abre, tem links e fecha. Depois confere cada link interno
único e usa o formulário de orçamento: escolhe uma categoria, toca em
"Enviar pelo WhatsApp" e lê o link que o botão abriria. Sai com código 1 se
achar qualquer problema.

Também acusa código HTML aparecendo como texto na página (`<a href...>` escrito
na tela). Foi criado depois de achar, em 26/11/2026, o bloco "Em uma frase"
da ficha de EPI e uma célula de tabela de "botina, bota ou sapato" mostrando
o código do link: os dois campos são texto puro.

Falso positivo corrigido em 26/11/2026: a âncora `#whatsapp` dos termos de
uso era lida como link de WhatsApp; o teste agora olha o domínio do link.

## Foco visível pelo teclado

```
npm run build && npx next start -p 3000
node docs/ferramentas/qa-foco.mjs [rota ...]
```

Aperta Tab em cada rota (padrão: home, as três ferramentas, orçamento e um
artigo) e mede, a cada parada, se há contorno de pelo menos 2px e o contraste
dele contra o fundo **no ponto onde ele é desenhado**, mínimo 3:1 (WCAG 2.4.7 e
1.4.11). Rádio `sr-only` é medido pela label que o envolve. Criado na QA das
ferramentas de 26/11/2026, que achou contorno vermelho sobre grafite (2,33:1),
sobre o degradê do cabeçalho (1:1) e opções sem contorno nenhum.

Três armadilhas que o próprio teste já tropeçou e corrigiu: o fundo de
referência não é o do pai, é o do ponto fora da caixa (um cartão claro numa
grade escura mostra o contorno sobre o vizinho claro); a rolagem suave do site
deixa o elemento fora do lugar na hora da medição (o teste desliga); e
elemento em barra fixa não pode ser rolado nem medido durante a transição.
Desde 04/12 o teste também desliga as transições na página: cartão com
`transition-colors` anima a cor do contorno por 150ms, e a medida logo depois
do Tab pegava a cor intermediária (falso "1:1" no cartão de /ferramentas/).

## Barra contextual

```
npm run build && npx next start -p 3000
node docs/ferramentas/qa-barra.mjs
```

Percorre todas as rotas do sitemap e monta a matriz do que a barra mostra em
cada página: frase, rótulo do botão, mensagem que vai para o WhatsApp e em que
ponto da rolagem ela aparece. **O gatilho é medido, não lido de
`barra-contextual.ts`** — se a regra e o comportamento divergirem, é o
comportamento que aparece na tabela.

Acusa três defeitos que não se veem olhando uma página por vez: frase repetida
em páginas diferentes, página que aparece sem rolagem e página onde a barra
nunca aparece.

Desde 22/12/2026 acusa mais dois, e sai com código 1 quando qualquer defeito
aparece (antes só imprimia): frase que fala em "EPI" quando a mensagem é só
de calçado (cozinha e enfermagem passavam desde 16/12, porque a regra testava
uma mensagem vazia nas profissões), e barra herdada na navegação por link —
de `/` para `/protecao/maos/` e de `/a-tower/helano/` para
`/calcados/seguranca/`, com a barra da página anterior à vista, conta os
quadros em que a barra nova aparece com a página no topo (aparecia inteira e
descia, 20 de 20). Os dois falhavam no código anterior.

O rótulo do botão é lido sem o "(abre em nova aba)": desde 28/11 o link da
barra termina nesse texto só para leitor de tela, e a coluna "Botão" passou a
mostrá-lo nas 121 páginas (falso positivo achado na QA de 04/12, corrigido no
teste). Desde 10/12, a partir de 640 px, o texto é "(WhatsApp, abre em nova
aba)", e o falso positivo voltou nas 121 rotas; a expressão agora aceita as
duas formas (QA de 13/12).

A espera de 400ms por passo não é folga. A barra entra com transição de 300ms
disparada por `requestAnimationFrame`; uma versão anterior deste script
esperava 60ms, leu a barra no meio do caminho e reportou gatilho de 78% onde o
real era 30%, além de "nunca apareceu" em dez páginas onde ela aparece.
Medição rápida demais mede o próprio atraso.

## Troca de página pelo cliente

```
node docs/ferramentas/qa-troca-de-pagina.mjs      # site em :3000
```

Clica em links do próprio site entre rotas com e sem barra contextual, nos
dois sentidos, em 1280 e 390 px, e confere que a página de destino não
quebra. Existe pela QA de 11/12/2026: um hook declarado depois de `return
null` na barra derrubava a página ("This page couldn't load", erro React
#310) ao sair das ferramentas, do orçamento ou das políticas. Os outros
testes abrem cada rota do zero e não viam. Rodado contra o build com o
defeito, acusa dezenas de pares; com a correção, 103 pares e TUDO OK.

## Privacidade e consentimento

Todas as ferramentas desta pasta rodam a partir da raiz do repositório: o
`qa-navegador` lê `src/config/empresa.ts` por caminho relativo e falha com
ENOENT se rodado de outra pasta (QA de 10/12/2026).

```
npm run build && npx next start -p 3000
node docs/ferramentas/qa-privacidade.mjs        # site sem medição
NEXT_PUBLIC_GA_ID=G-XXXXXXX npm run build       # e de novo, com medição
```

Percorre nove rotas em navegador real e mede o que sobra no navegador. Com
`NEXT_PUBLIC_GA_ID` definida ele roda **três trilhas**, porque uma só mente:

1. **sem responder ao banner** — tem de ser zero cookie e zero host externo;
2. **depois de recusar** — idem, senão a recusa não é recusa;
3. **depois de aceitar** — o `gtag.js` tem de ser pedido, com o ID certo.

As trilhas 1 e 2 são as que sustentam o que `/politica-de-cookies/` afirma por
escrito. Se qualquer uma delas acusar cookie ou host externo, **o defeito é do
código, não do texto** — o texto está certo e o site é que parou de cumpri-lo.

A trilha 3 sai como INCONCLUSIVA em ambiente sem saída para o Google (sandbox,
CI fechado): o pedido é feito e morre no proxy. O script separa esse caso de
uma falha real, e nesse caso afirma só o que mediu — que o pedido só existiu
depois do aceite e usou o ID configurado. O cookie em si precisa ser conferido
com saída para a internet, ou no relatório de tempo real da propriedade.

Desde a QA das ferramentas de 28/11/2026, mais duas trilhas, porque os
especialistas acharam o que as três não viam:

4. **aceitar e depois recusar sem recarregar**, na política de cookies — a
   recusa só apagava os cookies, e o gtag.js continuava na página com o
   consentimento concedido. Confere `consent update` negado e `ga-disable-<id>`;
5. **link compartilhado da calculadora (`?pe=26.3`) com aceite** — o
   `page_view` levava a URL inteira, com a medida do pé. Confere que nenhum
   item do `dataLayer` contém o valor do link.
6. **duas abas: aceitar na A, apagar a resposta na B** — a escolha guardada
   em memória (para navegador sem armazenamento) religava o GA4 na aba A
   depois do "Apagar" na B (QA de 10/12/2026). Confere que a A não manda
   page_view, fica com o consentimento negado e mostra o banner.
7. **armazenamento cheio: aceitar, encher o localStorage, recusar e
   recarregar** — o `setItem` da recusa falhava e o "aceito" antigo ficava
   gravado: o GA4 voltava no recarregamento (QA de 13/12/2026). Confere que,
   depois de recarregar, o gtag.js não é pedido e não há registro "aceito".
   Falhava no build anterior à correção (1 pedido, registro "aceito").

`BASE=http://localhost:3001` aponta o script para outro servidor (o build com
medição, por exemplo), sem precisar editar o arquivo.

### A variável

`NEXT_PUBLIC_GA_ID` é lida no build e inlinada. **Sem ela, não existe banner,
não existe cookie e nada é enviado ao Google** — e as páginas legais mostram
sozinhas um aviso dizendo que a medição descrita ainda não está ligada.
Defina-a apenas no ambiente de produção da Vercel: em prévia e em
desenvolvimento ela deve ficar em branco, para não sujar a propriedade com
tráfego que não é de visitante.

## FAQ dos artigos

```
npm run build && npx next start -p 3000
node docs/ferramentas/qa-faq.mjs
```

**Todo artigo tem FAQ, e essa regra é cobrada pelo compilador**: `perguntas` é
campo obrigatório do tipo `Artigo`, então artigo novo sem FAQ não compila
(`error TS2741`). Isso garante que o campo existe — não que o conteúdo preste.

Este script cuida da outra metade: confere que todo artigo emite `FAQPage` com
pelo menos três perguntas, que **a resposta do schema é exatamente a que está
visível na página** — exigência do dado estruturado, e o motivo de o
componente usar `<details>` com o texto já no HTML — e que nenhuma pergunta se
repete entre páginas diferentes.

A última checagem existe por um defeito real: na primeira leva de FAQ nos
artigos, quatro perguntas saíram idênticas a perguntas que já existiam em
outras páginas. Duas páginas do mesmo site disputando o mesmo resultado é o
pior uso possível de FAQPage, e passou despercebido porque cada página, lida
sozinha, estava correta.

As páginas de cidade são exceção declarada: "a Tower atende empresas em X?"
é a mesma forma de pergunta sobre lugares diferentes, e não conta como
repetição.

## Ferramenta "Qual calçado usar"

- `qa-qual-calcado.mjs` — percorre a conversa inteira em navegador real, 8
  caminhos em 360, 390, 412 e 1280 px. Confere foco na pergunta a cada tela,
  resultado dentro da tela ao concluir, mensagem do WhatsApp com o perfil
  (inclusive o texto livre do "Outro"), link compartilhado reproduzindo o
  resultado, console sem erro e ausência de scroll horizontal. Precisa do
  site no ar em :3000. Espera 600 ms em cada tela (a dos incômodos ignora
  toque nos primeiros 550 ms) e confere quantos incômodos ficaram marcados:
  com 500 ms o primeiro se perdia e o teste dava TUDO OK assim mesmo (falso
  negativo achado em 09/12/2026).
- `qa-qual-calcado-logica.mjs` — não abre navegador: transpila
  `src/lib/qual-calcado.ts` e avalia as 1,7 milhão de combinações de
  resposta contra as regras que o resultado nunca pode quebrar. Roda em
  segundos, sem site no ar. É a que pegou o caso "pé dentro de líquido com
  impacto 'não sei'" que nenhuma amostra tinha alcançado.
  Desde 12/12/2026 também reprova frase do resultado que contradiz o
  formato ou as respostas: conforto pedindo "cano baixo" com bota de cano
  alto ou botina, sapato justificado por "jornada longa e calor" sem essas
  respostas, "pesa contra cano alto" com pé dentro de líquido e "o resto do
  perfil já dá para montar" no caso insuficiente (as cinco falhavam no código
  anterior, de 3.960 a 261.360 combinações cada).
  Desde 15/12/2026, mais três: insuficiente com pé dentro de líquido, frase
  da leveza da biqueira citando resposta não dada e "turno molhado" com piso
  seco (as três falhavam no código anterior).
  Desde 18/12/2026, mais duas: eletricidade "não sei" não libera aço, e piso
  molhado não cai no cabedal padrão de couro; as duas falhavam no código
  anterior (76.545 e 19.368 combinações).
  Desde 21/12/2026, mais duas: biqueira "Depende…" ou "A confirmar" com
  eletricidade "sim" precisa citar biqueira sem metal, e com "não sei" a
  ressalva do risco elétrico; falhavam no código anterior.
- `qa-orcamento-logica.mjs` — não abre navegador: transpila
  `src/lib/whatsapp.ts` e confere a leitura das quantidades, a grade com
  valores inválidos e 5.000 orçamentos sorteados (semente 20261127) contra a
  mensagem. Desde 12/12/2026 confere a unidade no singular com quantidade 1
  ("1 par", "1 peça", "1 unidade") e compara a linha inteira: antes,
  "Quantidade: 1 par" passava dentro de "Quantidade: 1 pares". Desde 15/12/2026,
  também milhar em cada número da grade ("40x1.200"), zeros à esquerda
  ("000001" vale 1) e nome ou observação só com caractere invisível, que não
  pode criar seção vazia. Desde 18/12/2026, oito caracteres de preenchimento
  e invisíveis (U+3164, U+2800, U+034F, U+180E, U+115F, U+1160, U+FFA0,
  U+061C) em nome, empresa, cidade, observação e descrição do item; falhavam
  no código anterior. Desde 21/12/2026, mais cinco (U+FE0F, U+E0020, U+E0001,
  U+1D173, U+1BCA0), que a lista antiga deixava passar. Desde 24/12/2026,
  controle e acento solto colados sozinhos (U+0007, U+0001, U+001B, U+0085,
  U+009F, U+0301) e o aparo de "Ana ❤️", "☀️", "Obra ⚠️" e "Equipe 👷🏽‍♀️",
  que não pode arrancar o seletor de variação nem a cor de pele do fim
  (11 falhas no código anterior; o aparo passou a ser por grafema).
  Desde 24/12/2026 também reprova eletricidade "sim" fora do "por que": quando
  a eletricidade não decidia a biqueira (sem impacto, impacto "não sei" fora
  das atividades de impacto, pé dentro de líquido), o "por que" não a citava
  (320.760 combinações no código anterior).

- Desde 27/11/2026 a ferramenta ignora resposta dada menos de 450ms depois da
  anterior (trava de duplo clique). O `qa-qual-calcado.mjs` espera 500ms entre
  respostas; com 150ms, como antes, ele mesmo passava por duplo clique e falhava.
  Desde 18/12/2026 a trava vale 1,2 s depois de cada resposta, do Voltar e do
  Refazer, e a tela de incômodos ignora toque no primeiro 1,2 s: o teste
  espera 1.300ms entre respostas. Desde 21/12/2026 a trava é de 1,6 s (também
  no "Outro") e o teste espera 1.700ms.

## Calculadora de tamanho de botina

A página tem **trava de publicação**: só existe quando a referência de
numeração em `src/content/tabelas-numeracao.json` está com `verificada: true`.
Para testar antes disso, gerar o build de prévia:
`PREVIA_FERRAMENTAS=1 npm run build && npx next start -p 3000`.

- `qa-tamanho-botina-logica.mjs` — sem navegador. Confere a leitura da medida
  (vírgula, ponto, "cm", milímetro sem vírgula, 5 e 80 recusados), toda
  medida de 18 a 34 cm de décimo em décimo, que a tabela da página e a
  calculadora não se contradizem, o link compartilhado, a URL adulterada e o
  tamanho da mensagem. Reprova a versão que soma 1 cm de folga ao pé.
  Desde 11/12/2026, também o texto colado: "264 mm" sugere 26,4 cm, ponto
  final e espaço invisível (U+200B, U+FEFF) não recusam a medida.
  Desde 14/12/2026: marcas de direção (U+200E/F, U+202A–E, U+2066–9) e hífen
  invisível, vírgula no fim ("26,") e milímetro com decimal ("274,2" sugere
  27,42 cm).
  Desde 01/01/2027: "2640" (número com quatro ou mais algarismos) espera o
  erro de faixa, não o de formato: a mensagem de formato mandava "digitar só
  o número" para quem já tinha digitado só o número (auditoria de cálculo).
- `qa-tamanho-botina.mjs` — navegador real, os cinco casos do briefing (só
  26 cm; dois pés diferentes; pé largo; modelo sem tabela; equipe) mais erros
  de digitação e chegada pelo teste de calçado, em 360, 390, 412 e 1280 px.
  Confere número, foco no campo e no resultado, resultado na tela, mensagem,
  recarregar, duplo clique, alvos de 44 px, console e scroll horizontal.
  Precisa do build de prévia no ar em :3000.
  A ferramenta engole toque, clique e Enter por 650 ms depois de cada troca
  de etapa, de cada erro e da caixa "dois pés" (trava contra duplo toque); o
  teste espera 700 ms nesses pontos. Sem a espera, o clique seguinte do
  Playwright é engolido e o teste falha sem defeito no site (08/12/2026).
  Desde 17/12/2026 espera 1,4 s entre um erro e o próximo toque: a trava
  depois do erro passou a 1,3 s, e com a espera antiga de 700 ms o segundo
  "Calcular" era ignorado de propósito (falso positivo do teste, não do site).
  Desde 20/12/2026 a trava de troca de etapa passou a 1,6 s e a de erro a
  1,7 s: o teste espera 1,7 s e 1,8 s nesses pontos, inclusive antes de
  abrir "Quero melhorar a estimativa" no resultado.

## Calculadora de grade de numeração da equipe

- `qa-grade-equipe-logica.mjs` — sem navegador. Os casos de uso do briefing
  (30 pessoas sem reserva; 100 pessoas, 2 pares e 5%; equipe de 50 com 48 na
  grade; só três números), arredondamento da reserva de 1 a 3.000 pares, 20
  mil grades sorteadas conferindo soma, multiplicação e a distribuição pelos
  maiores restos, importação de lista colada, e que nenhum nome de
  colaborador sai na mensagem, no texto, no CSV ou no que fica salvo.
  Totais com separador de milhar ("5.300 pares"). Desde 14/12/2026 também
  "Pessoas com numeração: 1.215" e cada linha da grade ("40 — 1.200") na
  mensagem e no texto; falhava no código anterior. Desde 11/12/2026: com
  "Grupo" e "Setor" no cabeçalho, vale Setor em qualquer ordem; linha curta
  com tabulação sem a célula do nome vira nome inteira. "Equipe" sozinha no
  título é nome (pedido do Renato, 06/12); o caso antigo "Equipe é grupo"
  saiu do teste. Desde 17/12/2026: "Por setor" com milhar (1.200 e 1.001
  pessoas, inclusive nos pendentes) e o texto da grade com o tipo de calçado
  do teste quando não há modelo; os dois falhavam no código anterior.
  Desde 20/12/2026, lista colada com "nº 41", "N° 43" e "número 44" na
  célula, com ponto e vírgula e com tabulação: cada pessoa entra com número e
  setor (no código anterior a linha virava cabeçalho e as seguintes perdiam
  nome e setor).
  Reprova a reserva calculada sobre pessoas e o arredondamento para baixo.
  Desde 26/12/2026 também confere que `calcado` com chave herdada do objeto
  ("__proto__", "constructor", "toString", "hasOwnProperty", "valueOf") não
  chega à mensagem nem sobrevive ao salvo — "__proto__" derrubava a página —
  e que "não sei", "a confirmar", "sem número" e "(não sei)" depois do nome
  viram pendente na lista colada (12 falhas no código anterior).
- `qa-grade-equipe.mjs` — navegador real, 34 percursos em 360, 390, 412 e
  1280 px: os mesmos casos, lista por pessoa com duplicado e linha fora da
  faixa, grade vazia, recarregar (recupera sem nomes), limpar com
  confirmação, copiar, CSV e impressão só da grade. Precisa do site no ar em
  :3000. Espera a rolagem suave terminar antes de clicar: clicar no meio da
  animação faz o Playwright rolar contra ela, e o erro seria do teste.
  Desde 30/12 o cartão do celular começa com "Numeração" só para o leitor de
  tela; o teste procurava o cartão por /^40/ e parou de achá-lo (falso
  positivo, QA de 30/12). A expressão aceita o rótulo e recusa a linha
  "Numeração 40 — 63 pares" da outra lista do resultado.

