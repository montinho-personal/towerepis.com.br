# Rotina diária das ferramentas — duas por dia

Pedido do Renato em 26/11/2026: uma rotina diária só para as ferramentas e
funcionalidades do site, duas por dia, com especialistas de cada área e com
conferência das contas. Roda pelo agendamento "Tower EPI's — QA diário de 2
ferramentas" e segue também os seis passos do CLAUDE.md.

## A fila

Uma rodada pega as **duas primeiras linhas com a data mais antiga** (ou sem
data) e, no fim, grava a data e o commit. Com seis itens, cada um volta a
cada três dias.

| # | Ferramenta | Rota | Testes próprios | Contas que precisam fechar | Última rodada |
|---|---|---|---|---|---|
| 1 | Calculadora de tamanho de botina | `/ferramentas/tamanho-de-botina/` | `qa-tamanho-botina-logica`, `qa-tamanho-botina` (build de prévia se a trava estiver ativa) | medida em cm → numeração, pela tabela de `src/content/tabelas-numeracao.json`, de 18 a 34 cm de décimo em décimo; pés diferentes; tabela da página = resultado da calculadora | 2026-12-30 (af24d3a) |
| 2 | Grade de numeração da equipe | `/ferramentas/grade-de-numeracao/` | `qa-grade-equipe-logica`, `qa-grade-equipe` | soma por número, total de pares, reserva calculada sobre pares e arredondada para cima, distribuição da reserva pelos maiores restos, CSV = tela = mensagem | 2026-12-30 (af24d3a) |
| 3 | Qual calçado usar | `/ferramentas/qual-calcado-usar/` | `qa-qual-calcado-logica`, `qa-qual-calcado` | cada combinação de resposta leva à categoria que as regras de `src/lib/qual-calcado.ts` mandam (biqueira só com impacto, impermeável com líquido etc.) | 2026-12-30 (5e33398) |
| 4 | Formulário de orçamento | `/orcamento/` | `qa-navegador` (parte do orçamento) + percurso próprio do especialista | soma da numeração por item, total de pares na mensagem, nenhum item perdido, limite de tamanho do link do WhatsApp | 2026-12-30 (5e33398) |
| 5 | Barra contextual e botões de WhatsApp | todas as rotas | `qa-barra`, `qa-navegador` | mensagem de cada página corresponde ao contexto; número do WhatsApp = `empresa.ts` em todas as rotas | 2026-12-31 (1752981) |
| 6 | Consentimento e medição | todas as rotas | `qa-privacidade` | zero cookie e zero host externo antes do aceite e depois da recusa | 2026-12-31 (1752981) |

## Os especialistas

Para cada ferramenta da rodada, três agentes em paralelo, cada um com um
papel e um entregável. Nenhum deles altera código: eles acham e provam.
Quem corrige é a rodada principal, que depois roda tudo de novo.

1. **Engenheiro de QA e automação de testes.** Abre a ferramenta no
   Chromium do Playwright (site em :3000), roda os testes próprios da tabela,
   e testa à mão cada botão, campo, link, recarregar, voltar, duplo clique,
   entrada inválida e o envio para o WhatsApp. Entrega a lista de falhas com
   o passo a passo para reproduzir.
2. **Especialista em mobile e acessibilidade.** Celular emulado (Pixel 7 e
   iPhone 13) e larguras 320, 360, 390, 412 e 768: rolagem horizontal, alvo
   de toque de 44 px, teclado numérico nos campos de número, foco visível,
   leitura por leitor de tela (rótulos, aria), contraste. Entrega falhas com
   largura, aparelho e captura.
3. **Auditor de cálculo.** Refaz as contas **de forma independente**, a partir
   dos dados de origem (tabelas, regras), sem copiar a lógica do componente,
   e compara com o que a tela, a mensagem do WhatsApp e os arquivos baixados
   mostram, numa amostra grande de entradas, incluindo bordas (zero, máximo,
   valores quebrados, vírgula e ponto). Entrega cada divergência com a
   entrada, o valor esperado e o valor mostrado. Para as ferramentas 5 e 6,
   o "cálculo" é a correspondência de mensagens e a contagem de cookies.

## Depois dos especialistas

1. Separar o que é defeito do site do que é falso positivo do teste.
2. Corrigir os defeitos (correção de defeito não tem lote) e, se um teste
   estiver errado, corrigir o teste e registrar no `LEIA-ME.md`.
3. Repetir os testes que falharam, os testes próprios da ferramenta e o
   `qa-navegador` inteiro, mais tsc e build. Só então commit e push.
4. Gravar a data e o commit na tabela acima.
5. Resumo para o Renato: por ferramenta, o resultado de cada especialista,
   o que foi corrigido, a prova de que as contas fecham (quantas entradas
   conferidas, quantas divergências) e o que ficou pendente.

## Histórico

**26/11/2026 — rodada 1: tamanho de botina e grade da equipe.** Seis
especialistas. Correções:

- Calculadora de botina: a conta usava o passo arredondado 6,667 mm e dava
  "38 ou 39" para 25,8 cm e "39" para 26,2 cm, à mesma distância do 39; agora
  usa a fração exata da fonte (20/3). 8 de 161 medidas mudaram, todas para o
  número único que a regra declarada manda. O link passou a guardar os dois
  pés; o foco volta ao campo depois de "Usar X cm".
- Grade: nome digitado depois do número ("40, Xavier") virava setor e saía na
  mensagem e no que fica salvo (privacidade); valor inválido seguia somando;
  mensagem errada acima de 20.000; modelo continuava depois de "Não"; duplo
  clique trocava de etapa duas vezes; campos "Outro" sumiam no meio da
  digitação; "39,5" e "40; 41" entravam sem aviso; "Paulo ?" era ignorado;
  frase errada com reserva de 0%; "1 pares"; "Faltam 1"; desempate da
  reserva por ponto flutuante; linhas recusadas além da 10ª sem aviso.
- Acessibilidade em todo o site: botão de WhatsApp 4,31:1 → 5,14:1; foco
  visível nas opções com rádio escondido; contorno claro sobre superfície
  escura, vermelha e degradê; foco do "pular para o conteúdo"; borda de campo
  3,6:1; placeholder 4,6:1; foco não fica sob o cabeçalho e o placar; regiões
  de status persistentes; ordem do Tab igual à visual no celular; nome sem
  corte na lista.
- Contas conferidas pelos auditores: 238 entradas na calculadora de botina (8
  divergências, corrigidas) e 267 grades (nenhuma conta errada; 30 frases do
  0%, corrigidas).
- Pendente, decisão de produto: botão "voltar" do navegador sai da
  ferramenta em vez de voltar uma etapa; link com medida inválida volta ao
  início sem aviso.

**27/11/2026 — rodada 2: qual calçado usar e formulário de orçamento.** Seis
especialistas. Correções:

- Qual calçado: emoji na posição 60 do "Outro" derrubava a página inteira
  (corte no meio do emoji; agora corta por caractere, em 80, como o campo);
  duplo clique respondia a pergunta seguinte sem a pessoa ver; "constructor" e
  "__proto__" passavam na URL e iam para a mensagem; incômodo repetido na URL;
  link de equipe sem tamanho abria com respostas marcadas; URL inválida ficava
  na barra; a página abria já rolada até a pergunta, pulando título e aviso;
  campo "Outro" com borda de 1,40:1; texto cinza com 4,02:1 no creme (ink-3
  escurecido no site inteiro, agora 4,66:1).
- Orçamento: tela somava negativo e a mensagem não; "1e3", "1.5", "abc" e
  números enormes iam crus (agora inteiro de 1 a 99.999 nos dois lugares);
  quantidade escondida sobrava ao trocar de categoria; duplo clique abria o
  WhatsApp duas vezes; e-mail longo estourava a prévia no celular; cópia
  falhava calada; foco perdido ao remover item; política na mesma aba apagava o
  formulário (abre em nova aba, e o aviso diz que nada é salvo); "(1 pares)";
  título ENTREGA sozinho; campos sem dizer de qual item são; sem autocomplete
  em nome, empresa e cidade; foco não ia para o item novo; Remover e caixas da
  grade abaixo de 44px.
- Contas e regras conferidas pelos auditores: 210 combinações do "Qual
  calçado" (nenhum erro de decisão; o link compartilhado não leva o texto do
  "Outro", de propósito, por privacidade) e 160 orçamentos (5 "1 pares" e 3
  casos-borda, todos corrigidos). Novo teste `qa-orcamento-logica`: 5.000
  orçamentos sorteados.
- Testes do projeto ajustados (falso positivo, registrado no LEIA-ME):
  `qa-qual-calcado` agora espera 500ms entre respostas e não cobra foco na
  primeira tela.
- Pendente, decisão de produto: o orçamento não guarda o que foi digitado
  (recarregar apaga tudo); limite de mensagem conta caracteres, não o
  tamanho do link com acentos; setas do teclado não andam entre as opções.

**28/11/2026 — rodada 3: barra contextual/WhatsApp e consentimento/medição.**
Seis especialistas. O consentimento foi testado também num build de prévia com
`NEXT_PUBLIC_GA_ID=G-QA0TESTE1` em :3001 (produção não tem medição ligada).
Correções:

- Barra e WhatsApp: no celular baixo, a barra cobria "Pedir orçamento" e
  "Falar no WhatsApp" do menu aberto (menu agora fica acima); depois de clicar
  num link no fim da página, a barra já aparecia no topo da página seguinte (a
  rolagem suave levava ~800ms para voltar ao topo; agora o Next a desliga na
  troca de página, com `data-scroll-behavior`); fechar pelo teclado perdia o
  foco; duplo clique abria duas abas; texto a 200% deixava a frase com 0px e
  o fechar fora da tela; fechar com 36px (agora 44); o link não dizia que abre
  em nova aba; páginas de estado e de marca mandavam no botão do corpo a
  mensagem da página-índice (na da 3M, "o que têm disponível", perto de
  sugerir estoque); cidades com abertura diferente e "(ou do Cariri)"; frase
  da barra de alimentação prometia calçado e a mensagem pedia EPI.
- Consentimento: recusar depois de aceitar, sem recarregar, deixava o GA4
  ativo na página (agora `consent update` negado e `ga-disable-<id>`); o link
  compartilhado da calculadora mandaria a medida do pé no `page_view` (agora a
  URL vai sem parâmetros); foco do teclado ficava atrás do banner (45 de 76
  paradas a 390px) e o fim do rodapé ficava coberto; foco perdido ao responder
  e no controle da política; mudança no controle sem anúncio; "Configurar e
  ver detalhes" com 24px e sem nada para configurar ("Ver detalhes", 44px).
- Textos das políticas: "nada é gravado" (a resposta é gravada); prazo de
  guarda da resposta; "duas trilhas"; "nove páginas"; Encontrar EPI dizia que
  nada é transmitido, e a lista do que o Google recebe não cobria as opções
  escolhidas nas ferramentas; grade da equipe fora da política de privacidade;
  aviso de medição desligada só no meio da política de privacidade.
- Contas conferidas pelos auditores: 1.008 links de WhatsApp em 130 rotas × 2
  aparelhos (0 número errado, 0 mensagem de outro assunto, 5 divergências de
  contexto, corrigidas); 780 cargas de página + 30 fluxos de ferramenta na
  privacidade (0 cookie e 0 host externo antes do aceite e depois da recusa; 3
  divergências entre o que é enviado e o que a política declara, corrigidas).
- `qa-privacidade` ganhou `BASE` e as trilhas 4 (aceitar e recusar sem
  recarregar) e 5 (medida no link), registradas no LEIA-ME.
- Pendente: banner ocupa 73% da tela em 320×568 (decisão de produto); prazo
  de retenção dos dados no GA4 é configuração da propriedade
  `[INFORMAÇÃO NECESSÁRIA]`; cookie `_ga` real e duplicação de evento só dá
  para conferir com rede aberta (DebugView) quando a medição for ligada.

**03/12/2026 — rodada 4: tamanho de botina e grade da equipe.** Seis
especialistas, no build de produção (a calculadora está publicada). Os
disparos de 29/11 a 02/12 chegaram juntos depois de a sessão ficar parada;
rodou uma rodada só, que pega as duas linhas mais antigas da fila.

- Calculadora de botina: duplo toque num botão de avançar fazia o segundo
  toque cair na etapa nova e marcar "Medi os dois pés" ou "Para uma equipe"
  (que muda a mensagem); duplo clique no WhatsApp abria duas abas; cópia que
  falhava não avisava, e "Resultado copiado" ficava depois de o resultado
  mudar; "48 ou 49" e "32 ou 33" não avisavam que um dos dois está fora da
  grade; a regra dos 2 mm só estava num comentário (agora na página); "39 ou
  40" vazava da caixa a 320px e com texto a 200%; borda do campo 1,61:1;
  marcar "dois pés" levava o foco sozinho; aviso da largura nascia com texto;
  rolagem ignorava movimento reduzido.
- Grade da equipe: emoji cortado ao meio no modelo ou no setor derrubava a
  página; com cabeçalho "numeração;setor;nome", o nome do colaborador ia para
  a mensagem e para o que fica salvo (agora o cabeçalho define as colunas, e
  sem cabeçalho dois textos depois do número viram nome — "42, Wilson,
  Expedição" perde o setor; o teste de lógica foi ajustado a essa regra);
  campos "Outro" mostravam um valor e a conta usava outro, sem aviso; reserva
  "por numeração" ficava presa num número sem pessoas; duplo clique no
  WhatsApp; CSV do Excel em ANSI com acentos quebrados; arquivo só com CR
  perdia pessoas; "Silva, João" entre aspas partido; CSV com data UTC; com
  texto a 200% o "+" de uma coluna ficava sob o campo da outra e a tabela
  estourava a página; tabela de exemplo cortada a 320px sem indicação; foco
  caía no body depois de "−" até 0, Remover, Cancelar e Apagar; Esc não
  fechava a confirmação; rolagem ignorava movimento reduzido.
- Contas conferidas pelos auditores: calculadora, 350 entradas e 4.922
  comparações (0 erro de número; 16 divergências no aviso de grade, uma
  regra que o site não declarava, corrigida); grade, 240 grades e 9.392 nomes
  de controle (0 divergência de conta, 0 nome vazado no formato que a
  auditoria usou).
- Pendente: com texto a 200%, o cabeçalho do site (menu) sai da tela a 320px
  e a página da grade ganha rolagem lateral a 390px (sem perda de função);
  "26,45" arredonda para 26,5 cm e muda a estimativa (decisão de produto);
  recarregar na etapa "Informar" perde a medida digitada.

**03/12/2026 — rodada 5: qual calçado usar e formulário de orçamento.** Seis
especialistas, no build de produção. A bateria final foi cortada por uma
reinicialização da sessão e rodada de novo em 04/12, inteira e verde.

- Qual calçado: com o pé dentro de líquido e óleo, o solado falava só de óleo
  (48 percursos); com o pé dentro de líquido e "escorregar", o solado dizia
  "piso seco" (4); "molhar o pé" com piso seco ou molhado às vezes fazia o
  cartão Água falar em "piso molhado o tempo todo" (20); eletricidade com
  piso molhado não lembrava que o calçado isolante é ensaiado em ambiente seco,
  como o próprio artigo da botina isolante diz (65); biqueira decidida com
  impacto "não sei"; duplo toque em "Não" na pergunta do calor marcava um
  incômodo na tela seguinte; duplo clique no WhatsApp abria duas abas; rolagem
  ignorava movimento reduzido; tamanho de equipe desfeito ficava no link;
  link inválido sem atividade= ficava na barra; contador "Pergunta X de Y"
  podia ser lido só como número; texto passava da tela com fonte a 200% em
  320/360px; quadrado dos incômodos com borda 1,61:1; ao voltar, a resposta
  anterior não aparecia marcada; pergunta lida duas vezes; "?" e "→" lidos.
- Orçamento: quantidade com pontuação ou sinal virava outro número em
  silêncio ("1,5" → 15, colar 100.000 → 10.000); agora fica como digitado,
  marcada, e fora da mensagem; duplo toque em Remover no celular apagava
  também o item seguinte; duplo clique em "Abrir o WhatsApp para colar"
  abria duas abas; "Texto copiado" ficava depois de a mensagem mudar; campos
  passavam da tela com fonte a 200% em 320px; links do WhatsApp não diziam
  que abrem em nova aba.
- Contas e regras conferidas pelos auditores: Qual calçado, 273 percursos e
  12.547 comparações (categoria certa em todos; 137 divergências de solado,
  água e aviso, corrigidas); orçamento, 239 orçamentos, 368 contadores, 239
  prévias e 181 links (0 divergência de conta).
- Teste de lógica do Qual calçado ganhou as regras novas (1.710.720
  combinações); um critério do teste, largo demais, acusou a frase nova do
  cartão Água e foi ajustado.
- Pendente: caixas da grade do orçamento com 39–40px de largura com fonte a
  200% em 320/360px; dicas dos campos sem aria-describedby; mensagem do
  orçamento diz "Quantidade: N" sem a unidade; o limite de 1.400 conta
  caracteres, não o tamanho do link (já conhecido).

**04–05/12/2026 — rodada 6: barra contextual/WhatsApp e consentimento/medição.**
Seis especialistas; consentimento também na prévia com `G-QA0TESTE1` em :3001.
A bateria final foi cortada duas vezes por reinicialização da sessão e rodada
de novo em partes em 05/12, verde.

- WhatsApp e barra: duplo clique ou toque abria duas abas em todo link de
  WhatsApp fora da barra (202 de 202 acionamentos) — agora um ouvinte global
  ignora o segundo clique em 1s; voltar/avançar do navegador deixava a barra no
  topo (rolagem suave no histórico); foco do teclado ficava sob a barra (até
  14 paradas por rota a 320px) — a rolagem reserva a altura dela; menu do
  celular mais alto que a tela, fim inalcançável — agora rola por dentro;
  com texto a 200% o botão do menu saía da tela a 320px e o rodapé estourava;
  link do cabeçalho no celular era lido só como telefone; botões "Falar com a
  Tower" não diziam WhatsApp nem nova aba; /ferramentas/ mandava "Usei a
  ferramenta" no "Prefere perguntar direto?".
- Consentimento: duplo toque em Aceitar/Recusar acionava o que estava atrás do
  banner (9 de 130 rotas: WhatsApp, calculadora, âncoras, ampliar imagem);
  foco atrás do banner na grade a 320×568 e com zoom de 200% — banner mais
  baixo no celular (75% → 59% da tela a 320×568, mesmo texto) e com teto de
  45% em tela baixa; recusar no banner não apagava `_ga` antigo; page_view
  repetido ao aceitar de novo; "Verificando…" anunciado a cada carga.
- Textos: Encontrar EPI faz três perguntas, não quatro (5 lugares visíveis
  corrigidos; a description de /encontrar-epi/ também diz "Quatro" e está
  congelada — decisão do Renato); política de privacidade passou a declarar as
  contagens enviadas e a descrever o Tag Manager igual à de cookies.
- Foco em cartão claro dentro de grade escura (home): contorno em papel sobre a
  página clara, invisível — regra corrigida. Achado ao tirar a transição de cor
  do `qa-foco`, que mascarava a medida (registrado no LEIA-ME).
- Contas conferidas pelos auditores: 1.268 mensagens de WhatsApp contra a
  origem (1 divergência, corrigida); 130 rotas × 4 estados × 2 servidores na
  privacidade (0 cookie e 0 host antes do aceite e depois da recusa; 3
  divergências de texto, corrigidas).
- Testes ajustados: `qa-barra` lê o rótulo sem o texto do leitor de tela;
  `qa-foco` sem transição.
- Pendente: texto mais curto do banner (decisão do Renato); description de
  /encontrar-epi/; página 404 diz "falar com a gente" sem botão; conferir no
  GA4 se "cliques de saída" está ligado (o link do WhatsApp leva o que a pessoa
  digitou).

**05/12/2026 — rodada 7: tamanho de botina e grade da equipe.** Seis
especialistas (QA, mobile e acessibilidade, auditor de cálculo, em cada uma).
Correções:

- Botina: medida com duas casas era arredondada antes da conta ("26,45" virava
  26,5 e dava "40"; a regra declarada manda "39 ou 40") — agora entra como foi
  digitada e aparece assim no "Seu pé", na mensagem e no link. "Como calculamos"
  passa a dizer o passo exato (20/3 mm); com 6,67 mm a conta dava outro número
  em 8 de 161 medidas. Duplo toque com erro na tela marcava "Para uma equipe"
  ou "Medi os dois pés" sem a pessoa ver: a trava de 450 ms agora vale também
  quando o erro aparece e em "Usar X cm", engole o toque (não deixa passar
  para fora da ferramenta) e cobre Enter/Espaço repetidos. Link inválido sai
  limpo da barra de endereço. "Falar com a Tower" avisa nova aba ao leitor.
- Grade, privacidade: lista colada do Excel com célula vazia deixava de seguir
  o cabeçalho e o nome virava setor (saía na mensagem e no localStorage).
  Cabeçalho agora reconhece "Nome completo", "Colaborador(a)", "Nº calçado",
  "Área", "Função" etc., ignora coluna desconhecida e matrícula; linha que não
  bate com o cabeçalho vira só nome.
- Grade, celular e acessibilidade: placar fixo só em tela com 40rem de altura
  (fonte grande, zoom e celular deitado desligam) — com texto a 200% cobria 99%
  da tela; folga de rolagem acompanha; título da etapa não soma as duas folgas;
  foco por programa rola até ficar visível; números do placar não quebram
  dígito a dígito; linhas de número quebram em vez de rolar para o lado.
- Grade, QA: duplo toque em Remover apagava duas pessoas (trava de 700 ms);
  CSV e impressão com trava de 1 s; mais de 5.000 pessoas agora é avisado na
  importação (antes era cortado ao recarregar, sem aviso); .xlsx renomeado
  para .csv explica o que fazer; a última edição é salva ao sair da página.
- Site inteiro: menu do celular fecha com Esc e quando o foco sai dele;
  palavra longa quebra (texto a 200%); botão não passa da coluna.
- Contas conferidas: botina 3.872 comparações em 410 percursos (161 medidas,
  210 pares de pés, tabela e FAQs); grade 280 casos e 356 grades, nenhuma conta
  errada — as 47 divergências eram todas do defeito de importação acima.
- Testes ajustados: `qa-tamanho-botina` espera a trava de 450 ms depois de
  cada troca e de cada erro; `qa-tamanho-botina-logica` e
  `qa-grade-equipe-logica` ganharam os casos de duas casas e de lista do Excel.
- 06/12, decisão do Renato: sem linha de títulos, todo texto da linha vira
  nome ("Limpeza; 40; Carlos" não manda mais "Carlos" como setor). Setor vem do
  cabeçalho ou do campo da tela; a ajuda e o exemplo da caixa mostram a linha
  de títulos.
- Pendente: com texto a 200% em
  320px, a coluna de perguntas frequentes das páginas ainda rola para o lado
  (zoom de 400% passa). Lista com milhares de linhas leva segundos para
  importar.

**06/12/2026 — rodada 8: qual calçado usar e formulário de orçamento.** Seis
especialistas, no build de produção. Correções:

- Qual calçado: duplo toque em "Voltar" trocava uma resposta anterior sem a
  pessoa ver (12 de 33 casos; o resultado chegava a mudar de categoria) —
  Voltar agora divide a trava das respostas (500 ms), e a tela dos incômodos
  ganhou folga (550 ms); 0 de 18 depois. A resposta escolhida não aparecia
  marcada ao voltar (a borda perdia pela ordem do CSS; na pergunta 1 não havia
  estilo nenhum). "Outro" fazia a página saltar e escondia o foco sob o
  cabeçalho: o foco vai ao campo. Título da pergunta mais alto (as duas folgas
  somavam 11rem). WhatsApp avisa nova aba; "Link copiado" é anunciado; grupo
  duplicado e seta do Voltar fora do leitor; hifenização no texto ampliado.
  Leitura "EPI para eletricista" aparecia duas vezes. Texto da página alinhado
  à tela: a categoria também muda com pé dentro de líquido; "não sei" existe em
  quatro perguntas, não em todas; aviso do isolante limitado à classe I (NBR
  16603), como o artigo de origem. Link com chaves em maiúsculas sai limpo.
- Orçamento: Enter repetido em Remover criava item vazio; remover mandava o
  foco para "Adicionar", fora da tela — agora vai ao item que subiu, com
  anúncio da remoção. Dicas ligadas aos campos por aria-describedby; caixas da
  grade em colunas pela largura (com texto a 200% não cortam mais o número).
  Duplo clique em link de nova aba (política de privacidade) abria duas abas:
  a trava global agora vale para todo link de nova aba, por destino.
- Site inteiro: com texto a 200% em 320px, o "1995" do rodapé e as perguntas
  do FAQ empurravam a página para o lado — agora 320 nas quatro ferramentas e
  no orçamento (pendência da rodada 7 resolvida nessas páginas).
- Contas conferidas: Qual calçado, 326 percursos e 19.772 comparações (0
  divergência de categoria, cartão, aviso, mensagem e link; 12 registros de
  leitura repetida, corrigidos); orçamento, 299 orçamentos sorteados e 28 de
  borda, 2.738 checagens, 0 divergência.
- Pendente: a página inicial ainda rola para o lado com texto a 200% em 320px
  (cartões "Para mim"/"Para a equipe"). Orçamento: item sem categoria no meio
  renumera a mensagem ("item 3" na tela, "2)" na mensagem); totais sem ponto
  de milhar; limite conta caracteres, não o tamanho do link; "Quantidade: N"
  sem unidade. Link do Qual calçado aceita incomodos=nenhum.peso.

**07/12/2026 — rodada 9: barra contextual e WhatsApp; consentimento e medição.**
Seis especialistas, no build de produção (:3000) e no de prévia com GA4 de
teste (:3001). Correções:

- Barra e WhatsApp: duplo toque no Fechar abria o que estava atrás da barra
  (18 de 18 toques atravessavam; 6 trocaram de página) — por 500 ms depois
  de fechar, toque e clique são engolidos; 0 de 6 depois. Foco dentro da barra
  ia para o <body> quando ela recolhia diante de um CTA: com foco, ela fica.
  A barra que aparece depois do Tab cobria o foco: rola o elemento coberto.
  Link do WhatsApp da fita recolhida recebia foco invisível: a fita abre com
  o foco. Página do Helano ganhou mensagem própria; o botão de orientação das
  cidades pede orientação, com a credencial de empresa.ts. Rodapé: WhatsApp
  no nome acessível.
- Consentimento: com texto a 200% ou zoom de 400%, banner (85%) e cabeçalho
  fixo escondiam até 51 de 59 paradas de foco — cabeçalho e folga de rolagem
  fixos só em tela com 40rem de altura, banner com teto de 50% nessa condição
  e botões presos ao pé do banner. Com o banner aberto, o fim do menu do
  celular (WhatsApp, Pedir orçamento) ficava sob ele: menu acima (z-60).
  page_view saía com título vazio na troca de página (20 de 20; 0 de 6
  depois) e o page_referrer era sempre o de entrada (agora a página anterior).
  "Apagar minha resposta" com duplo toque gravava recusa: o banner ignora
  toque nos primeiros 500 ms. Com armazenamento bloqueado a política dizia
  "não respondeu" depois do aceite: a escolha vale em memória até recarregar.
  O estado do controle deixou de ser anunciado a cada carga. Políticas: "os
  dois primeiros" cookies (são dois); caminho real para retirar o aceite.
- Site inteiro: itens de grade sem largura mínima automática, e itens de
  listas e cartões com flex — com texto a 200% a 320px a home tinha 504px de
  largura; agora 320 nas 10 rotas medidas. A primeira tentativa (todo flex)
  apertou o menu a 1024px (390 ocorrências no qa-larguras) e foi restrita.
- Contas conferidas: barra/WhatsApp, 130 rotas × 2 aparelhos, 1.070 links
  pelo auditor e 1.200 pelo QA (0 número errado, 0 parâmetro extra, 0 dado
  pessoal, 0 abertura dupla em 1.050 acionamentos); consentimento, 1.300
  cargas (130 rotas × 5 estados × 2 servidores): 0 cookie e 0 host antes do
  aceite e depois da recusa, 1 page_view por página, URLs sem parâmetros.
- Pendente: validade real dos cookies do GA e a medição aprimorada (page_view
  em dobro?) só no DebugView com rede aberta; credencial "técnico de segurança
  do trabalho" ainda escrita à mão em 9 arquivos (regra 9); barra da
  /marcas/3m/ diz "Consultar disponibilidade" (conferir com a regra 5);
  qa-privacidade cobre 9 rotas, não todas.

**08/12/2026 — rodada 10: tamanho de botina e grade da equipe.** Seis
especialistas, no build de produção. Correções:

- Botina: duplo toque ao desmarcar "Medi os dois pés" calculava sozinho (9 de
  9; o resultado saía da medida errada) — a caixa agora trava a ferramenta
  como as trocas de etapa; 0 de 3 depois. A trava passou a 650 ms e engole o
  toque em qualquer ponto (a rolagem tirava o dedo de dentro da ferramenta);
  Enter segurado não repete; abrir por link não trava o primeiro toque.
  Diferença entre os pés com duas casas (0,45 cm aparecia como "0,5" e dava
  o aviso; 28 divergências do auditor). A caixa dos dois pés e o campo com
  erro voltam à vista quando o layout muda. Mensagem de "26 4": faltou a
  vírgula ou milímetros.
- Grade, privacidade: título com palavra de pessoa ("Membro da equipe",
  "Responsável pela área") virava setor e o nome saía na mensagem — agora é
  nome; grupo só quando o título começa por setor, área, equipe etc.; com
  duas colunas de grupo vale "Setor"; linha com menos células que o
  cabeçalho, fora do Excel, vira nome; "Nº + coluna desconhecida" é
  cabeçalho; "Tam." e "Num." reconhecidos.
- Grade: Enter segurado apagava ou criava pessoas (trava do Adicionar 700 ms,
  repetição de tecla ignorada); sair por link interno perdia a última edição
  (salva ao desmontar); números do placar, do Confira e do resultado
  quebravam dígito a dígito com texto a 200% (efeito da regra global de
  largura da rodada 9) — colunas em rem e números sem quebra; milhar em todos
  os totais; "1 par"; WhatsApp com aviso de nova aba no leitor.
- Contas conferidas: botina, 37.546 comparações em 974 percursos (0 na
  numeração; 28 no aviso de diferença, corrigidas); grade, 425 casos e 507
  grades, 13.733 comparações e 18.507 linhas de nome e setor (0 conta
  errada; 2 defeitos de cabeçalho, corrigidos).
- Testes ajustados: qa-tamanho-botina espera 700 ms nos pontos de trava
  (registrado no LEIA-ME); lógicas com os casos novos de cabeçalho e de
  diferença entre pés.
- Pendente: o placar anuncia a cada tecla (região viva); erro repetido não é
  reanunciado; Voltar do navegador sai das ferramentas (decisão de produto).

**09/12/2026 — rodada 11: qual calçado usar e formulário de orçamento.**
Seis especialistas, no build de produção. Correções:

- Qual calçado: incômodos marcados se perdiam ao Voltar e avançar (25 de 25;
  a mensagem saía com "nenhum") — a marcação fica guardada sem confirmar.
  Dois Enter em "Outro" enviavam o campo vazio (10 de 10): o Outro entra na
  trava de 500 ms. Duplo toque em "Outro" tirava o foco do campo (a página
  pulava 209 px): foco sem rolagem automática. Link com "nenhum" junto de
  outro incômodo passa a ser inválido. "Como o teste decide" cita perfuração
  e calor. Botões com texto a 200% quebravam letra a letra (WhatsApp com 26
  linhas a 320 px): recuo lateral limitado a 5% da tela, rótulo quebra só
  entre palavras, ícone não encolhe (vale para todos os .btn do site).
- Orçamento: foco ia para o <body> ao remover quando o vizinho era o
  primeiro item (id sorteado diferente no servidor e na hidratação): id fixo.
  Enter segurado abria uma aba por segundo: repetição ignorada. Aviso de
  cópia reinicia a cada cópia; aviso de remoção repetido é anunciado; seletor
  com recuo limitado (cortava a categoria). Pendências antigas resolvidas:
  "Quantidade: N" agora leva a unidade (pares, unidades, peças) e os totais
  têm ponto de milhar, na tela e na mensagem.
- Contas conferidas: Qual calçado, 470 percursos e 45.029 comparações no
  navegador mais 1.600 links e 36.800 comparações (0 divergência); orçamento,
  303 orçamentos e 9.853 checagens (0 divergência).
- Testes ajustados: qa-qual-calcado espera 600 ms por tela e confere os
  incômodos marcados (perdia o primeiro e dava TUDO OK — registrado no
  LEIA-ME); qa-orcamento-logica com a unidade e o milhar.
- Pendente: item sem categoria no meio renumera a mensagem; limite da
  mensagem conta caracteres, não o tamanho do link; com texto a 200% em
  320 px o seletor de categoria ainda corta o nome; rolagem suave interrompe
  a rolagem do foco pelo Tab (13 px cortados, 2.4.12 AAA); a description do
  Qual calçado diz "11 perguntas" (para equipe são 12; campo congelado).

**10/12/2026 — rodada 12: barra contextual e WhatsApp; consentimento e medição.**
Seis especialistas, no build de produção (:3000) e na prévia com GA4 de teste
(:3001). Correções:

- Consentimento, privacidade: apagar a resposta numa aba religava o GA4 na
  outra que tinha aceitado (4 de 4; page_view saía com o armazenamento vazio)
  — efeito da memória criada na rodada 9 para navegador sem armazenamento;
  agora ela só vale quando gravar falha e é descartada quando outra aba muda
  a escolha. Nova trilha 6 no qa-privacidade (duas abas), que falha no build
  antigo e passa no novo.
- Banner: com zoom, texto ampliado ou detalhes abertos, os botões presos ao pé
  cobriam o foco em "Ver detalhes" e no link da política (até 360×740) — a
  rolagem interna reserva a altura deles e o botão volta à vista ao abrir e
  fechar; 6/6 visível depois. Controle da política sem palavras partidas.
  Política de cookies sem medição ativa não aponta mais para banner e botão
  que não existem.
- Barra: frase partia palavra sem hífen a 320 px (11 rotas) — coluna mínima
  maior e hifenização; a partir de 640 px o nome acessível agora diz
  "WhatsApp"; Fechar fica preso à vista quando a barra rola por dentro;
  Espaço repetido depois de fechar não rola mais (682 px antes, 0 depois);
  fechar por toque leva o foco ao conteúdo; 700 ms de carência quando a barra
  surge (ela aparecia sob o dedo depois do Aceitar). Fechamento da página do
  Helano com a mesma mensagem da barra. Telefone do rodapé sem quebra.
- Contas conferidas: barra/WhatsApp, 1.200 links nas 130 rotas pelo auditor e
  1.200 pelo QA (0 número, parâmetro ou codificação errados; 1 divergência de
  mensagem, corrigida); consentimento, 1.300 cargas e 1.300 navegações pelo
  auditor, 130 rotas × 5 estados pelo QA (0 cookie e 0 host antes do aceite e
  depois da recusa; 1 page_view por página com título e referenciador certos).
- Testes ajustados: trilha 6 no qa-privacidade; LEIA-ME diz que as
  ferramentas rodam da raiz do repositório.
- Pendente: validade real dos cookies do GA só no DebugView; links do corpo
  dos artigos são <a> e não <Link> (carga completa a cada clique); rótulos da
  barra "Pedir orçamento" onde a mensagem pede outra coisa (calçados de
  segurança, Sticky Shoes, ficha de entrega); qa-privacidade cobre 9 rotas.
  Página da 3M: a mensagem não cita a 3M e a página diz "sob consulta" — o
  auditor considerou a pendência da regra 5 resolvida; fica para o Renato
  confirmar.

**11/12/2026 — rodada 13: tamanho de botina e grade da equipe.** Seis
especialistas. Antes das correções da rodada, o QA da botina achou um defeito
em produção vindo da rodada 12: a barra contextual chamava hooks depois de um
`return null`, e a troca de página pelo menu ou por link para uma rota com
barra derrubava a página de destino (erro 310 do React), no ar desde 10/12.
Corrigido no mesmo dia (3af7cd5), com o teste novo `qa-troca-de-pagina` (103
pares de rotas em 1280 e 390 px; dezenas de quebras no build antigo, zero no
novo).

- Calculadora de botina: ao desmarcar "Medi os dois pés", "Calcular" subia
  para o lugar da caixa e o toque seguinte, depois da trava de 650 ms,
  calculava com a medida antiga do campo único (12 de 12 a partir de 650 ms;
  "39" em vez de "41") — a página agora rola o quanto o formulário mudou e a
  caixa fica sob o dedo (0 de 18 depois). Com texto a 200%, o campo cortava
  o número e o resultado partia "41" e palavras sem hífen — fontes e
  espaçamentos com teto pela largura da tela, hifenização, números inteiros.
  Erro repetido e "Resultado copiado." na segunda cópia voltam a ser
  anunciados. Medida colada com "mm", ponto final ou espaço invisível.
- Grade: totais em pares sem separador de milhar (ao lado de "Pessoas" com);
  com "Grupo" antes de "Setor" o site ficava com Grupo; linha curta com
  tabulação sem a célula do nome punha o nome como setor e ele saía na
  mensagem e no que fica salvo (privacidade); "Encarregado", "Líder" e
  "Equipe" sozinha viram nome; duplo Espaço ou Enter depois de trocar de
  etapa e de abrir a confirmação de limpar; "+" dos pendentes passava do
  limite; "−" que zera devolve o foco ao "+"; reserva por numeração com texto
  a 200%; placar sem região viva que repetia a cada tecla. O texto da reserva
  prometia "nenhum nas pontas" e a regra dá +1 na ponta quando ela é das mais
  pedidas — o texto agora diz "nenhum nos menos pedidos".
- Contas conferidas: botina, 32.863 comparações contra oráculo próprio
  (161 medidas com vírgula e ponto, 1.601 por link de centésimo em
  centésimo, 260 + 500 pares de pés, tabela e FAQ), 0 divergência do site;
  grade, 400 casos e 85.763 comparações, 0 conta errada (os 2 defeitos foram
  de importação, acima).
- Testes ajustados: novo `qa-troca-de-pagina`; casos novos de texto colado no
  `qa-tamanho-botina-logica` e de importação no `qa-grade-equipe-logica`;
  totais com milhar no lógico da grade.
- Pendente: "Medir novamente" mantém "dois pés" marcado (preferência de quem
  já marcou; decisão do Renato); `<details>` abre e fecha com duplo toque
  (comportamento nativo); o limiar de 0,5 cm do aviso de pés diferentes não
  está escrito na página; com os dois campos vazios só o esquerdo ganha
  marca de erro; cancelar a folha de compartilhar copia mesmo assim.

**12/12/2026 — rodada 14: qual calçado usar e formulário de orçamento.** Seis
especialistas.

- Qual calçado: duplo toque em "Outro" deixava o foco no fundo da página e o
  que a pessoa digitava se perdia (24 de 24 no Pixel 7 e iPhone 13) — a
  correção da rodada 11 não pegou a causa, a ancoragem de rolagem do
  navegador, que saltava 209 px quando o campo aparecia (0 px e 10 de 10
  depois); Enter segurado nos incômodos alternava a cada repetição; espaço
  invisível no "Outro" saía como "Outra atividade ()". A 768 px e em telas
  altas, a pergunta seguinte ficava 26 px sob o cabeçalho, que encolhe no
  meio da rolagem — a ferramenta confere a posição quando a rolagem termina
  (30 a 38 px abaixo do cabeçalho depois). Cartão "Próximo passo" com texto
  a 200% a 320 px deixava 92 px para o texto e partia "PASS|O" (212 px
  depois). Resultado: com o incômodo "Calor", o cartão Conforto pedia "cano
  baixo" com bota de cano alto (108 casos) ou botina (127); o sapato era
  justificado por "jornada longa e calor" sem essas respostas; "pesa contra
  cano alto" com pé dentro de líquido; o caso insuficiente prometia "o resto
  do perfil". Todas as frases agora seguem as respostas.
- Orçamento: Voltar do navegador devolvia categoria e prazo aos seletores
  com o estado vazio — "Luvas" na tela sem campo de quantidade e sem Enviar
  (8 de 8). Quantidade 1 saía "1 unidades", "1 pares", "1 peças" (26 de 520
  orçamentos). No celular o seletor cortava o nome escolhido ("Calçado de"
  a 320 px com texto a 200%, sem dizer qual dos dois): o nome inteiro aparece
  embaixo abaixo de 768 px. A prévia da mensagem partia palavra sem hífen a
  320 px com texto a 200% (14 palavras com 8 itens) — recuo com teto pela
  largura e hifenização.
- Contas conferidas: qual calçado, 1.950 casos contra oráculo próprio (1.800
  por link, 150 clicados), 0 erro de decisão (categoria, biqueira, solado,
  água, lista do que confirmar, mensagem, link e passagem à calculadora);
  orçamento, 520 orçamentos e 7.257 comparações (tela × cópia × link), só a
  divergência do singular.
- Testes ajustados: `qa-qual-calcado-logica` com cinco regras de coerência
  do texto; `qa-orcamento-logica` com o singular e comparação da linha
  inteira.
- Pendente: item sem categoria no meio renumera a mensagem ("item 3" na tela,
  "2)" na mensagem); o limite de 1.400 mede o texto e não o link (um link de
  11.833 caracteres com "€"; não foi possível testar o wa.me daqui); a grade
  sai "40x1200" sem milhar ao lado do total com milhar; remover outro item
  menos de 700 ms depois de uma remoção é ignorado sem aviso; borda das
  opções do qual calçado e dos botões secundários do orçamento com 1,61:1
  (o texto já identifica o controle); Shift+Tab ainda deixa 10 a 27 px do
  campo sob a borda de cima com texto a 200% (AAA; o AA passa).

**13/12/2026 — rodada 15: barra/WhatsApp e consentimento.** Seis
especialistas. Fecha o primeiro ciclo completo da fila com seis itens.

- Barra e WhatsApp: com texto a 200%, o Fechar preso ao pé da barra (rodada
  12) cobria de 8% a 29% do botão verde, e o toque no verde fechava a barra
  (121 de 121 rotas a 320×480, 52 no iPhone 13) — o Fechar saiu da área que
  rola e fica no canto, com reserva à direita (0 sobreposição depois). O aviso
  "O botão abre o WhatsApp, que é um serviço de terceiro" tinha 4,26:1 em 120
  rotas (agora com a opacidade da mensagem ao lado, 6,45:1 medido pelo
  especialista). Oito rótulos da barra diziam outra coisa que a mensagem:
  "Pedir uma proposta" levava "antes de pedir preço", "Conferir com o
  fabricante" abria o WhatsApp da Tower, "Pedir orçamento" levava "conhecer
  as opções" — os oito agora dizem o que a mensagem pede. O WhatsApp do
  cabeçalho e do rodapé não gerava `whatsapp_click` (260 de 260 cliques com
  aceite); agora gera, e continua sem nada antes do aceite.
- Consentimento: com o localStorage cheio, recusar mantinha o "aceito"
  gravado e o GA4 voltava no recarregamento — a gravação que falha agora
  apaga o registro antigo (trilha 7 nova no qa-privacidade, que falhava no
  build anterior). Recusar, sair, voltar e aceitar perdia o page_view da
  visita. Um toque a 470 ms atravessava o banner (trava de 450 ms, agora
  700 ms). Com texto a 200% os botões do banner ficavam um sobre o outro e
  sobravam 35 px para a pergunta a 320×568 (181 px depois). Com o banner
  aberto, a 640×320 e texto a 200%, o foco no "Início" ia para fora da tela:
  o cabeçalho encolhia mesmo quando não estava preso no topo e tirava 64 px
  do fluxo no meio da rolagem do foco (agora só compacta quando está preso;
  "Início" a 63–96 px). Na política, responder pelo banner gerava dois
  anúncios; "Apagar minha resposta" levava o foco para o banner. O controle
  dizia "nada do Google é carregado" logo depois de recusar, com o script
  ainda na página.
- Contas conferidas: barra, 1.070 links de WhatsApp em 130 rotas × 2
  aparelhos (0 erro de número, parâmetro ou codificação; 0 mensagem com
  assunto de outra página); consentimento, 650 de 650 medições de "zero"
  (0 cookie, 0 host, 0 evento), 532 de 532 page_view com um evento, título,
  endereço sem parâmetro e referenciador certos, publicidade sempre negada.
- Testes ajustados: `qa-barra` lê o rótulo com o texto de nova aba novo;
  trilha 7 no `qa-privacidade`.
- Pendente: frase da barra em cozinha e enfermagem fala de "EPI" e a mensagem
  pede só calçado; na página do Helano o CTA do corpo diz "Falar com a Tower" e
  a mensagem pede o Helano; a política não enumera os campos `scroll`,
  `dois_pes`, `origem` e `motivo` (nenhum identifica alguém); cada evento vai
  ao dataLayer como objeto e como `gtag('event')`, e a medição aprimorada do
  GA4 pode mandar page_view com `?pe=` — só se confere no DebugView com rede
  aberta; quem começa uma ferramenta antes de aceitar não tem
  `ferramenta_iniciada` depois do aceite; a 3M "Consultar disponibilidade"
  continua para o Renato confirmar (regra 5).

**14/12/2026 — rodada 16: tamanho de botina e grade da equipe.** Seis
especialistas; segunda volta da fila.

- Calculadora de botina: medida colada do WhatsApp com marcas de direção
  invisíveis (U+200E/F, U+202A–E, U+2066–9) e hífen invisível era recusada
  com "Digite só o número" e o campo mostrando "26,4" (3 de 3) — agora tirados,
  também no "Outro" do qual calçado; "26," aceito como "26."; "274,2" (mm com
  decimal) sugere 27,42 cm. Com texto a 200% a 320 px, os cartões do
  resultado deixavam 142–158 px para o texto e o botão "Descobrir qual
  calçado…" ocupava 11 linhas (208–212 px depois). O número do resultado não
  era anunciado, só "Etapa 3 de 3: Resultado" (agora "… Numeração estimada:
  40 ou 41."). Celular deitado: o campo com erro ficava 13 px abaixo da tela.
- Grade: "1200" ao lado de "1.215 pares" na tabela, na impressão, na mensagem
  ("40 — 1200", "Pessoas com numeração: 1215") e no texto copiado; "Baixar
  modelo" baixava 14 cópias com Enter segurado; "Grade apagada." ficava até o
  resultado da grade nova; Enter segurado em Limpar/Cancelar abria e fechava a
  confirmação sem parar; "Maior concentração" com empate saía "37 e 38 e 39 e
  40". Com texto a 200% o indicador de etapas partia "Equi|pe" e um total de
  6 dígitos saía 43 px da tela; dois "Carlos" tinham o mesmo rótulo
  (agora com a linha); a conferência e a reserva anunciavam a cada tecla
  (agora 1s depois da pausa); nome longo cortado com reticências.
- Contas conferidas: botina, 2.335 entradas e 24.769 comparações contra
  oráculo inteiro (1.601 por link de centésimo em centésimo, 581 pelo
  formulário, bordas a ±0,1 mm do limite), 0 divergência; grade, 300 grades,
  60 listas (18.745 pessoas), 27 colagens, cerca de 12.000 comparações, 0
  conta errada; 0 nome em 304 verificações de privacidade.
- Testes ajustados: `qa-tamanho-botina-logica` com marcas de direção, vírgula
  no fim e mm com decimal; `qa-grade-equipe-logica` com milhar nas pessoas e
  em cada linha da grade.
- Pendente: "26,4mm" cai em "fora da faixa"; "26 4" diz "milímetros" quando
  falta a vírgula; "25 85" sem sugestão; limiar de 0,5 cm dos pés não escrito
  na página; rótulos da ilustração não crescem com o texto; foco em "Para mim"
  9 px sob a borda no iPhone 13 e botões de opção da grade parcialmente fora
  ao receber foco (AAA; o AA passa); pendentes acima de 20.000 e equipe acima
  de 100.000 recusados sem aviso; desempate dos restos só no código; linha
  curta da lista colada perde o setor sem aviso (regra de privacidade da
  rodada 13).

**15/12/2026 — rodada 17: qual calçado usar e formulário de orçamento.** Seis
especialistas.

- Qual calçado: tocar "Voltar" de novo sem pressa (520–900 ms) caía na opção
  que ficou no lugar do botão e respondia a pergunta anterior — "molhado o
  tempo todo" virava "pé dentro de líquido" e o resultado trocava de
  ocupacional para bota (4 de 9 telas no Pixel 7). Depois de voltar, a trava
  vale 1,2 s; o segundo toque é ignorado nos 3 aparelhos. Resultado: com "Outro"
  e riscos em "não sei", pé dentro de líquido dava "avaliação mais específica"
  e mandava bota para a calculadora (agora é bota); a frase "Entre calor,
  jornada longa e peso…" citava resposta não dada em 2.558 de 2.806 casos
  (agora só o que foi respondido); "rodízio de dois pares onde o turno é
  molhado" com piso seco. U+3164, U+2800, U+034F, U+180E e U+2028 passavam
  pelo "Outro". Com texto a 200%: título do resultado com 139 px abaixo da
  tela a 320 px (a folga do cabeçalho só vale com ele preso), títulos das
  perguntas maiores que a tela (fonte com teto, ícone some em tela estreita),
  "Outro" e cartões espremidos.
- Orçamento: "Mais alguma coisa?" voltava preenchido pelo Voltar do navegador
  e sumia no primeiro toque (42 de 42) — o `autoComplete="off"` da rodada 14
  não tinha entrado no campo de texto. "40x1200" na grade agora "40x1.200";
  "000001" recusado apesar de "de 1 a 99.999"; nome só com caractere invisível
  criava "QUEM ESTÁ PEDINDO" com linha em branco. O total de pares era
  anunciado a cada tecla (agora 1 s depois da pausa). Com texto a 200%, o
  título "orçame|nto", a lateral e o FAQ partiam palavra sem hífen — títulos
  hifenizam só em tela estreita (regra global, em rem), lateral com recuo
  limitado.
- Contas conferidas: qual calçado, 13.688 casos e 855.281 comparações por link
  mais 60 percursos clicados, 0 erro de decisão; orçamento, 412 orçamentos e
  16.296 comparações, 0 erro de conta.
- Testes ajustados: `qa-qual-calcado-logica` com três regras novas (as
  três falhavam no código anterior, de 1.320 a 300.510 combinações);
  `qa-orcamento-logica` com milhar na grade, zeros à esquerda e caractere
  invisível.
- Pendente: formato "Botina — piso irregular" quando o gatilho foi só material
  perfurante, e "Sapato — piso regular e interno" em área elétrica e oficina;
  "Aço ou composite" para quem caminha o dia todo sem calor nem peso;
  insuficiente com químico respondido; "300+" sem codificação no link;
  recarregar no meio do teste volta à pergunta 1; foco pelo Tab no orçamento
  10–27 px fora da tela com rolagem suave (AAA); remover outro item menos de
  700 ms depois é ignorado; limite de 1.400 mede texto e não link.

**16/12/2026 — rodada 18: barra/WhatsApp e consentimento.** Seis
especialistas; fecha a segunda volta da fila.

- Barra, WhatsApp e cabeçalho: a partir de 640 px o cabeçalho tremia sem parar
  com a página parada em y≈57 (encolhe 56 px, mais que a folga de 48 px da
  histerese) — folga agora de 72 px, 0 mudança de rolagem em 10 combinações de
  largura e rota. O menu do celular ficava aberto ao trocar de página pelo
  logo e pelo Avançar. Segundo toque no Fechar a 480–650 ms abria o card atrás
  (trava 900 ms); toque a 750–1000 ms depois do Aceitar caía no botão verde
  (carência 1,2 s). Frase da barra de cozinha e enfermagem falava em "EPI" com
  mensagem só de calçado; o fechamento do Helano dizia "Falar com a Tower".
  Com texto a 200%: recuos, reserva e Fechar em rem deixavam 168 px para a
  frase e escondiam o verde (agora com teto pela largura; visível a 320×568),
  o ícone e o rótulo saíam do verde, a fita cortava "Desde 1995" em 130 rotas,
  e /conhecimento/, /protecao/olhos-e-face/ e Assu rolavam para o lado.
- Consentimento: Enter repetido em "Apagar minha resposta" gravava uma recusa
  (controle com trava de 600 ms e sem repetição de tecla); com o armazenamento
  cheio, recusar numa aba não desligava a medição na outra (agora avisa por
  BroadcastChannel); o controle dizia "nada de medição é carregado" depois de
  apagar; o foco em "Recusar" ficava 50 px acima da tela; `_ga` sobravam
  depois de um aceite que não pôde ser gravado (agora apagados ao carregar sem
  aceite válido).
- Contas conferidas: barra, 1.200 links do auditor e 1.207 do QA em 130–131
  rotas, 0 erro de número, parâmetro, codificação ou assunto; consentimento,
  1.878 medições e 5.087 cliques de WhatsApp pelo auditor e 650 cargas de
  "zero" pelo QA, 0 cookie, host ou evento sem aceite, 1 page_view por página
  com título, endereço e referenciador certos.
- Pendente: com texto a 200% em 320×480, o verde da barra ainda pede rolar a
  barra; a pergunta do banner fica em parte atrás dos botões em tela muito
  baixa e "Ver detalhes" pode ficar parcialmente coberto (AAA); o menu vira uma
  janela de um item a 640×320 com 200%; rótulos mais vagos que a mensagem
  ("Solicitar atendimento" em 14 rotas, "Ver opções" onde a mensagem pede
  orientação); 3M "Consultar disponibilidade" com o Renato.

**17/12/2026 — rodada 19: calculadora de tamanho de botina e grade da
equipe.** Seis especialistas; abre a terceira volta da fila.

- Botina: depois de um erro na medida, a página ainda rolava até ~1 s e a
  trava acabava em 650 ms — um segundo toque sem pressa marcava "Para uma
  equipe", a caixa dos dois pés ou voltava a "Ver como medir" (24 de 97 toques
  duplos no Pixel 7); agora trava de 1,3 s depois do erro. Com texto a 200%, a
  mensagem de erro e o "Usar X cm" ficavam abaixo da tela em 320, 360, iPhone
  13 e celulares deitados: o campo com erro agora rola até o topo, e o título
  do resultado só reserva o cabeçalho quando ele é fixo.
- Grade: segundo toque 500–1000 ms depois de trocar de etapa caía numa opção
  da etapa nova ("Ajustar" duas vezes virava 3 pares por pessoa: 72 pares em
  vez de 24); a trava de `irPara` passou de 450 ms para 1,2 s. "Por setor"
  sem milhar (tela, texto e mensagem); a impressão sem modelo saía sem produto
  e o texto copiado sem o tipo de calçado vindo do teste. A impressão saía com
  6 a 19 folhas em branco depois da grade (o resto da página era escondido com
  `visibility` e guardava a altura): agora 1 folha nos três cenários, a 100% e
  a 200%. A segunda cópia e o segundo CSV não eram anunciados; os avisos dos
  campos falavam a cada tecla (até 32 alertas na grade grande) e agora falam
  uma vez depois da pausa; Adicionar e Remover na lista passam a ser
  anunciados.
- Contas conferidas: botina, 1.751 links e 24.454 comparações pelo auditor,
  0 erro; grade, 360 casos e 23.459 comparações, 0 erro de conta (o único
  defeito foi o milhar do setor). Mobile: 54 percursos da grade em 9 aparelhos,
  0 rolagem lateral, 0 alvo abaixo de 44 px, 0 contraste abaixo do mínimo.
- Testes ajustados: `qa-grade-equipe-logica` com o milhar do setor e o tipo de
  calçado no texto (os dois falhavam no código anterior).
- Pendente: botina — foco em "Para mim" parcialmente fora da tela; rótulos da
  ilustração não crescem com o texto; dois pés vazios marcam só o esquerdo;
  "2 6", "26 4" e "25 85" lidos sem aviso; "1800" e "26,4mm" com mensagem
  pouco clara; link de pés diferentes usa o maior pé. Grade — Remover ou
  Adicionar a menos de 700 ms é ignorado; ajustes da reserva por numeração se
  perdem ao alternar o tipo; "Numeração a confirmar" e "Quantas pessoas tem a
  equipe" recusam "3x", "25000" e "200000" sem aviso; foco pelo Tab
  parcialmente fora da tela em 32 de 3.113 paradas (AAA); dúvidas de regra
  para o Renato (pessoa sem número vira pendente, ordem dos setores, setores
  fora do CSV e da impressão, faixa "40–40", "1.000" recusado no campo).

**18/12/2026 — rodada 20: qual calçado e orçamento.** Seis especialistas.

- Qual calçado: com eletricidade "não sei", a biqueira saía "Aço ou
  composite" (24 de 90 casos), enquanto a página promete listar o que
  confirmar em vez de adivinhar — agora "Composite, ou aço se não houver risco
  elétrico". Em piso molhado o cabedal caía no padrão "couro ou microfibra",
  contra o FAQ da própria página ("cabedal que não absorve") — agora pede
  material que não absorve água. Os títulos das perguntas e do resultado não
  cresciam com o texto a 200% (22,4 px a 320, efeito do teto em vw da rodada
  17): agora 38–45 px no celular. Link compartilhado punha o foco num título
  fora da tela, e o primeiro Tab pulava o "Pular para o conteúdo" e o menu.
  Toque sem pressa (550–1000 ms) depois de responder caía na pergunta
  seguinte e a respondia sem a pessoa ver ("Às vezes" no óleo virava "pé
  dentro de líquido"; 12 casos no computador e 16 no Pixel 7), e o segundo
  toque em "Refazer o teste" escolhia uma atividade (24 de 24): trava de
  1,2 s depois de cada resposta, do Refazer e na tela de incômodos.
- Orçamento: caracteres de preenchimento (U+3164, U+2800, U+115F, U+1160,
  U+FFA0, U+034F, U+180E, U+061C) criavam seção vazia, "Cidade: ㅤ" e linha em
  branco no item (80 de 80 combinações) — mesma lista do campo "Outro". As
  células da grade cortavam o último algarismo de números de 5 dígitos
  ("1000" na tela para 10000): agora mínimo de 3,5rem. A segunda cópia (e a
  segunda falha de cópia) não era anunciada. Os três links de "Em dúvida
  sobre o que pedir?" tinham 21 px de altura (agora 44 px). O seletor vazio
  cortava "Selecione a categoria" a 200% (agora "Selecione", sob o rótulo).
- Contas conferidas: qual calçado, 684 casos e 22.978 comparações, mais 684
  mensagens e 11 links clicados, 0 erro de conta; orçamento, 340 orçamentos e
  4.011 comparações mais 21 verificações dirigidas, 0 divergência.
- Testes ajustados: `qa-qual-calcado-logica` com as duas regras novas e
  `qa-orcamento-logica` com os oito caracteres (os três falhavam no código
  anterior); `qa-qual-calcado` espera 1,3 s entre respostas, por causa da
  trava nova.
- Pendente para o Renato: calor em obra e campo dá "Botina" (o artigo diz que
  a botina atrapalha no calor); incômodo "pé cansado" ou "dor" não sobe o
  conforto; a mensagem não leva o requisito de perfuração, o aviso de
  eletricidade, o cabedal nem o conforto; o texto do "Outro" não vai no link
  compartilhado; "1.200" com ponto é recusado no orçamento; item sem
  categoria é pulado e a mensagem renumera ("03" na tela vira "2)"); reenvio
  em menos de 1 s depois de editar é ignorado; não há total geral do pedido.

**19/12/2026 — rodada 21: barra/WhatsApp e consentimento.** Seis
especialistas; fecha a terceira volta da fila.

- Barra e WhatsApp: o nome acessível do verde saía "WhatsApp ( abre em nova
  aba)" no celular (136 de 160 medições), com um espaço sobrando — agora duas
  frases inteiras, uma por largura. Com texto a 200%, os cartões "Sua rotina é
  diferente?" e "Compra para uma equipe?" das 7 profissões partiam palavras
  sem hífen ("Respon|da"), e os rótulos em caixa-alta também ("ESCREVE|U"):
  recuos com teto pela largura e hifenização em tela estreita. O comentário do
  componente dizia que o fechamento sobrevivia à navegação; vale só para a
  página (corrigido o comentário, não o comportamento).
- Consentimento: a mesma resposta dada de novo no banner, depois de "Apagar
  minha resposta", não era anunciada (10 de 10 cenários); o status do controle
  ficava com "ainda não respondeu" logo abaixo de "Você aceitou"; quem chegava
  ao banner pelo Tab a partir do rodapé tinha o foco jogado para o <main>
  inteiro acima da tela — agora vai para o rodapé, que está na tela.
- Contas conferidas: barra, 1.070 links pelo auditor e 1.072 pelo QA em 130
  rotas, 0 erro de número, codificação ou contexto; consentimento, cerca de
  1.040 cargas e 9.800 comparações em três estados, com navegação, voltar,
  recarregar e mudança de resposta, 0 cookie, host ou evento sem aceite, 1
  page_view por página.
- Pendente: com texto a 200%, o verde da barra fica em parte dentro da área
  que rola a 568×320 deitado e a 320×568 na cozinha (mesma raiz do 320×480);
  Shift+Tab com rolagem suave deixa o foco até 100 px sob a barra (AAA; 0 com
  movimento reduzido); WhatsApp do cabeçalho e do rodapé com menos de 44 px de
  altura (AAA); depois de "Apagar", o banner só é alcançado depois de 37 a 39
  Tabs; responder pelo teclado no meio da página sobe o foco ao início do
  conteúdo (decisão de 28/11); fechar a barra pelo teclado leva o próximo Tab
  ao topo. Para o Renato: cada evento vai duas vezes à fila de medição
  (objeto e gtag), risco de contagem dupla que só dá para medir com o GA no
  ar; a trava de 1 s do WhatsApp vale para o site todo; o banner ignora
  resposta nos primeiros 500 ms; mensagem da enfermagem fala só em calçado;
  salina cita só o RN; hub de ferramentas fala só em equipe; três rótulos da
  barra mais específicos ou mais vagos que a mensagem.

**20/12/2026 — rodada 22: calculadora de tamanho de botina e grade da
equipe.** Seis especialistas; abre a quarta volta da fila.

- Botina: um segundo clique sem pressa (0,65–1,5 s) depois de "Começar",
  "Medir novamente" ou "Usar 26,4 cm" marcava "Medi os dois pés" no
  computador; no Pixel 7 o segundo toque em "Já sei" voltava a "Ver como
  medir" e o de "Calcular" abria "Quero melhorar a estimativa" (10 de 10):
  trava de troca de etapa de 0,65 para 1,6 s (com 1,2 s, um toque a 1,4 s
  ainda caía na caixa). Depois de erro, um clique a
  1,35–1,5 s ainda marcava "Para uma equipe" (8 de 8): trava de 1,3 para 1,7
  s. Deitado com texto a 200% (640×360, iPhone 13), a última linha do erro e
  o "Usar X cm" ficavam abaixo da tela: o fim da mensagem passa a mandar na
  rolagem. "16,0 cm de diferença. É comum." com 18 e 34 cm: acima de 1 cm
  pede medir de novo. O link "Monte a grade" do resultado individual perdia
  a família do teste de calçado.
- Grade: "nº 41", "N° 41" ou "número 41" numa célula da lista colada fazia a
  linha virar cabeçalho — a pessoa sumia sem aviso e as seguintes perdiam
  nome e setor. O "+" passava de 20.000. "Limpar grade" na etapa 1 deixava o
  título 1.500 a 10.000 px acima da tela. "156.050" passava da célula do
  resumo com o celular deitado. Toque a 1,2–1,5 s depois de trocar de etapa
  ainda mudava opção da etapa nova (12 de 80 no Pixel 7; "Voltar" duas vezes
  trocava para o modo lista em 14 de 14): trava de 1,2 para 1,6 s. Enter
  segurado no + e no − repetia ~30 cliques por segundo, e no − da reserva o
  foco pulava para o + e passava a somar.
- Contas conferidas: botina, 779 entradas e 7.519 comparações, mais a tabela
  da página e o FAQ, 0 divergência; grade, 116 casos e 21.917 comparações, 0
  divergência de conta (o defeito do "nº 41" é de leitura da lista).
- Testes ajustados: `qa-grade-equipe-logica` com "nº 41", "N° 43" e "número
  44" (falhava no código anterior); `qa-tamanho-botina` espera 1,7 s na troca
  de etapa e 1,8 s depois de erro, por causa das travas novas.
- Pendente: botina — exatamente 2 mm do centro dá um número só sem a página
  dizer; duas casas decimais aceitas sem arredondar; números 27 a 33 e 47 a
  51 fora da tabela da página; URL editada à mão com "esq/dir" maiores que
  "pe" usa o "pe"; "?pe=264" volta à etapa 1 sem a sugestão de mm. Grade —
  Tab dado 0,9–1,2 s depois de trocar de etapa pode deixar o foco fora da
  tela (3 de 40, AAA); dúvidas de regra para o Renato: setor diferencia
  maiúsculas; "1.000" recusado; "não sei" e "a confirmar" viram pendente sem
  a ajuda dizer; setores fora da cópia, do CSV e da impressão; frase fixa
  "10 pessoas no 40" na etapa 2.

**21/12/2026 — rodada 23: qual calçado e orçamento.** Seis especialistas.

- Qual calçado: com impacto "não sei" fora das atividades que tendem a ter
  impacto, a biqueira "Depende…" ou "A confirmar" perdia a regra da
  eletricidade — inclusive na própria área elétrica (123 casos): agora diz
  "prefira biqueira sem metal" com eletricidade "sim" e "aço só depois de
  confirmar que não há risco elétrico" com "não sei". Toque a 1,2–1,5 s depois
  de responder, do Voltar e do Refazer ainda passava em 100% (Voltar trocava
  "Molhado às vezes" por "pé dentro de líquido"): trava de 1,2 para 1,6 s,
  como a grade e a botina. Enter segurado no "Outro" abria o campo e enviava
  vazio (5 de 5): o "Outro" entra na mesma trava e o campo ignora a repetição.
  O "Outro" partia emoji com junção (👷🏽‍♀️) e aceitava só acento solto, cor
  de pele ou caracteres de tag: o U+200D fica, e texto sem letra, número ou
  emoji conta como vazio. A segunda cópia do link compartilhado não era
  anunciada e o aviso sumia 2,5 s depois do primeiro toque.
- Orçamento: quatro faixas de invisíveis (seletores de variação, tags,
  formatação musical e de taquigrafia) criavam seção vazia (20 casos): o
  filtro passou a usar a propriedade Unicode Default_Ignorable_Code_Point,
  mais U+2800. Com o celular deitado e texto a 200%, Enter logo depois do Tab
  em "Remover" deixava o seletor metade abaixo da tela (o scrollIntoView
  herdava a rolagem suave). A partir de 1024 px o seletor de prazo cortava
  "Estou levantando preço, sem pressa": o prazo escolhido aparece por extenso
  em qualquer largura.
- Contas conferidas: qual calçado, 800 combinações e 33.932 comparações mais
  12 percursos clicados, 0 erro fora o da biqueira a confirmar; orçamento,
  335 orçamentos e 3.078 comparações, 0 divergência de conta.
- Testes ajustados: `qa-qual-calcado-logica` com as duas regras da biqueira a
  confirmar (falhavam em 130.680 combinações cada no código anterior);
  `qa-orcamento-logica` com mais cinco invisíveis; `qa-qual-calcado` espera
  1,7 s entre respostas e depois do "Outro".
- Pendente: "Início" da trilha com 17 px de altura em todo o site (AA passa);
  foco pelo Tab no campo "Mais alguma coisa?" até 75 px fora da tela;
  caracteres de tag no meio do "Outro" ficam; a URL do resultado perde
  utm_source e gclid. Para o Renato: eletricidade "sim" sem impacto não entra
  no "por que"; impacto "não sei" em cozinha, limpeza, saúde e serviços dá
  "ocupacional, a confirmar"; agricultura dá botina; limite de 1.400 conta
  unidades UTF-16 (emoji de família vale 8); trocar a categoria apaga a
  quantidade sem aviso; sem limite de itens no orçamento.

**22/12/2026 — rodada 24: barra contextual/WhatsApp e consentimento.** Seis
especialistas.

- Barra e WhatsApp: em cozinha e enfermagem a frase falava em "EPI" e a
  mensagem só em calçado (a base da profissão não tem mensagem própria; a regra
  passou a ler a mensagem do contexto). Na troca de página por link, a página
  nova herdava "visível" da anterior: a impressão `barra_exibida` era contada
  sem rolagem, e a barra da página anterior descia por 300 ms no topo da nova
  já com a frase nova (14 a 16 quadros, 5 de 5). Agora o estado vale para a
  rota, e a barra é montada de novo a cada rota, sem a transição de saída.
  Com CPU 6× mais lenta, o Tab para a frente deixava o foco inteiro sob a
  barra (a rolagem suave do ajuste ainda corria quando vinha o Tab seguinte):
  a rolagem passou a ser imediata. Com texto a 200%, a partir de 640 px, o
  verde do `CtaLinha` não quebrava linha e a página rolava para o lado (13
  rotas a 640, as 5 cidades a 768). Em `/a-tower/helano/` a página também
  rolava (116 px a 640, 28 px a 768): a coluna da foto tinha 17rem fixos (544
  px a 200%) e passou a ter teto pela metade da grade; o rótulo do botão da
  barra também passou a quebrar linha a partir de 640 px.
- Consentimento: com o armazenamento bloqueado ou cheio, "Apagar" não parava
  as outras abas (agora avisa por BroadcastChannel); a própria aba recebia o
  eco do aviso e anunciava duas vezes (o aviso leva a identidade da aba);
  `_ga` gravado em `.towerepis.com.br` sobrevivia quando a página estava em
  www (apaga em todos os domínios-pai); resposta dada em outra aba fechava o
  banner sem anúncio e com o foco perdido (anuncia "em outra aba" e leva o
  foco para o conteúdo). Clique numa âncora `#` seguido de Voltar mostrava a
  página errada (o App Router do Next perdia o próprio estado no histórico):
  a âncora passa por `AjustesNavegacao`.
- Contas conferidas: 130 rotas × 2 = 260 cargas, 1.200 links de WhatsApp e
  14.892 comparações de frase, rótulo e mensagem contra o contexto, 0
  divergência fora a de cozinha e enfermagem; número = `empresa.ts` em todos.
  Consentimento: 652 cargas com 0 cookie e 0 host externo antes do aceite e
  depois da recusa, 62 `page_view` para 62 visitas, 1 por documento em cerca
  de 1.830 navegações.
- Testes ajustados: `qa-barra` acusa barra herdada na navegação e frase em
  "EPI" com mensagem só de calçado, e sai com código 1 em qualquer defeito.
- Pendente: "Recu-sar/Acei-tar" hifenizados a 200% em 320 e 360 px (empilhar
  foi recusado em 13/12); cabeçalho sai da tela a 200% em 1024 px; o menu do
  celular fica aberto depois do WhatsApp; clique do meio (auxclick) não entra
  na trava. Para o Renato: cada evento entra duas vezes na fila (objeto e
  gtag); cinco rótulos da barra mais vagos que a mensagem (CA vencido, O que é
  CA, NR-6, trabalha em pé e "Falar com um técnico" das cidades).

**23/12/2026 — rodada 25: calculadora de tamanho de botina e grade da
equipe.** Seis especialistas; abre a quinta volta da fila.

- Botina: com erro no campo (vazio, "abc", "264", "50"), no celular em pé, o
  campo ia para o topo da tela debaixo do cabeçalho fixo — a conta descontava
  só a margem do próprio campo, que é 0 (108 de 108 execuções em pé; em 78 o
  campo sumia inteiro). A rolagem passou a descontar o cabeçalho fixo e a
  folga do site, a partir do rótulo. A frase abaixo da tabela dizia que a
  calculadora mostra dois números "quando a medida cai no meio de dois",
  promessa menor que a regra real (a mais de 2 mm do centro): o texto passou
  a dizer a regra.
- Grade: lista só com pendentes passava da etapa 1 e travava no "Gerar
  grade" desabilitado, sem frase nenhuma, e fora do Tab (nos dois modos):
  agora para na etapa 1 com o motivo, e a etapa 2 explica se chegar lá.
  Enter segurado em "Copiar grade" copiava ~30 vezes por segundo e contava o
  evento a cada vez: entra na trava de 1 s do CSV e da impressão. O "Total do
  pedido" na quinta coluna passava da célula com o celular deitado a partir
  de 160.000 pares, e 1.440.000 pares faziam a página rolar 19 px: o total
  ocupa a linha inteira. Os + e − da contagem não anunciavam nada ao leitor
  de tela (os da reserva sim): anunciam "2 pessoas no 40". O desempate dos
  maiores restos (mais pares, depois o menor número) passou a constar de
  "Como a conta é feita", e a dica da lista colada cita "não sei".
- Contas conferidas: botina, 463 entradas e 2.238 comparações do auditor
  mais 8.057 verificações por link (18,00 a 34,00 cm de centésimo em
  centésimo) do QA, 0 divergência; grade, 186 casos e 13.604 comparações
  (tela, impressão, CSV, WhatsApp e texto copiado), 0 divergência.
- Pendente: com texto ampliado só no `<html>` (método do roteiro), a 640,
  768 e 844 px os rótulos do resumo quebram e o placar fica fixo com até 56%
  da tela; com o tamanho de fonte do navegador, 0 casos — a media query em
  rem não acompanha a fonte do `<html>`. Para o Renato: cancelar o
  compartilhar no celular copia mesmo assim; "Medir novamente" guarda o
  "para" e perde a largura; utm e gclid saem da URL; o WhatsApp leva só o pé
  maior; aspas sem fechar, "040" e meia-risca na lista colada são recusados
  com motivo que engana.

**24/12/2026 — rodada 26: qual calçado e orçamento.** Seis especialistas.

- Qual calçado: com eletricidade "sim" e a biqueira decidida por outra
  resposta (sem impacto, impacto "não sei" fora das atividades de impacto, pé
  dentro de líquido), o "por que" não citava a eletricidade (376 de 694
  combinações por link, 24 de 33 clicadas): passa a citar sempre. A ancoragem
  de rolagem do navegador fazia a página pular até 570 px e voltar a cada
  resposta, Voltar e Refazer (69 de 81 respostas): desligada na troca de tela,
  como já era no "Outro". O cabeçalho de `qual-calcado.ts` dizia "nenhum
  número de norma", e o alerta cita a NBR 16603: o comentário passou a dizer.
- Orçamento: o aparo das pontas arrancava o U+FE0F do fim de "Ana ❤️" (o
  coração virava símbolo preto, 10 de 10; regressão da rodada 23), e
  caractere de controle ou acento solto colado sozinho criava seção vazia:
  o aparo passou a ser por grafema. Com texto a 200%, a partir de 768 px, o
  seletor cortava "Calçado de segurança (com" sem a linha de apoio (o prazo
  já tinha sido corrigido na rodada 23): o nome aparece embaixo em qualquer
  largura. As caixas da grade em 8 colunas fixas cortavam "150" a 200% e
  "12000" a 320 px: colunas de 4rem pela largura. Vindo por link de uma
  página rolada, a página nova chegava 10 a 58 px abaixo do topo (33 de 40
  da home para o orçamento; uma vez no meio do formulário): depois de clique
  em link interno sem âncora, a página nova é posta no topo
  (`AjustesNavegacao`, vale para o site inteiro).
- Contas conferidas: qual calçado, 2.226 combinações e 331.484 comparações,
  0 divergência fora a do "por que"; orçamento, 462 casos e 6.181 comparações
  do auditor mais 106 percursos de conta do QA, 0 divergência.
- Testes ajustados: `qa-qual-calcado-logica` reprova eletricidade "sim" fora
  do "por que" (320.760 combinações no código anterior);
  `qa-orcamento-logica` com controle, acento solto e emoji no fim do campo
  (11 falhas no código anterior).
- Pendente: o seletor ainda corta o nome com texto a 200% (o nome inteiro
  aparece embaixo); pelo Tab com rolagem suave o foco pode passar até 1,6 s
  fora da tela antes de chegar; o contador "Pergunta 1 de 11" nasce numa
  região viva nova depois do Refazer. Correção no registro da rodada 23: o
  emoji de família vale 11 unidades UTF-16, não 8. Para o Renato: com calor,
  "botina de cano no tornozelo" sai com "o calor pesa contra cano alto" (336
  de 1.017); "Como o teste decide" diz que a eletricidade ajusta solado e
  cano, e na prática só muda a biqueira; impacto "não sei" inclina a
  categoria pela atividade; o limite de 80 do "Outro" pode partir um emoji;
  o item sem categoria renumera a mensagem; não há total geral do pedido.

**25/12/2026 — rodada 27: barra/WhatsApp e consentimento.** Seis
especialistas.

- Barra e WhatsApp: rolando direto até um CTA do conteúdo, `barra_exibida`
  era contado sem a barra entrar na tela (20 de 20 no computador, 12 de 12
  no Pixel 7) — "visível" chegava antes do aviso do IntersectionObserver: a
  impressão só conta depois de 300 ms com a barra de fato na tela. Com texto
  a 200% pela raiz, nas 6 páginas de `/protecao/` a 640 e 768 px, o verde do
  `CtaLinha` era espremido a 106 px e o ícone e "Falar no WhatsApp" vazavam
  (12 de 12; efeito colateral do `min-w-0` de 22/12): a linha passa a
  quebrar, o botão desce para baixo da frase sem encolher e nunca passa da
  largura dela (a varredura de 22/12 a 640 e 768 px segue com 0 transbordo).
- Consentimento: na política de cookies com o banner aberto, o controle
  anunciava duas vezes, a segunda falsa ("em outra aba"; 27 de 27, regressão
  de 22/12) — o ouvinte passou a saber se a mudança veio de outra aba.
  Depois de "Apagar", responder no banner que volta mandava o foco ao topo do
  `<main>`, até 7.322 px acima da tela: volta ao controle de onde a pessoa
  veio (12 de 12). Com o armazenamento cheio, recusar numa aba fazia a outra
  perguntar de novo quando o canal chegava antes do evento `storage` (11 de
  46): a remoção que chega até 1 s depois do canal é ignorada (0 de 30).
- Contas conferidas: barra e WhatsApp, 132 rotas, 1.226 links e 6.458
  comparações, 0 divergência (número de `empresa.ts` em todos, Caucaia e
  Maracanaú inclusive); consentimento, 1.398 cargas e 4.176 navegações com
  0 cookie e 0 host externo antes do aceite e depois da recusa, 1
  `page_view` por página e nenhum a mais por causa do ajuste de 24/12.
- Pendente: com texto a 200% pela raiz, o banner ocupa 85% da tela e cobre
  paradas de foco, e depois de "Apagar" sobram 0 a 23 px do "Recusar" entre
  cabeçalho e banner (`block: 'start'` foi tentado e piorou o texto normal);
  o verde dentro da área que rola da barra com o celular deitado; Voltar
  devolve a página 48–56 px acima (cabeçalho que compacta); Voltar para
  entrada "#" do sumário vai à âncora; "Recu-sar/Acei-tar" hifenizados.
  `docs/14-barra-contextual.html` está desatualizado (52 páginas com barra).

**26/12/2026 — rodada 28: calculadora de tamanho de botina e grade da
equipe.** Seis especialistas; abre a sexta volta da fila.

- Botina: Voltar da grade (ou de outro link do resultado) deixava a página
  800 a 900 px abaixo, com o resultado inteiro acima da tela (12 de 12). Não
  era a ancoragem de rolagem — com ela desligada pulava igual, e duas
  tentativas por esse caminho não resolveram: a ferramenta montava a etapa
  "medir" e só depois trocava para o resultado, e a restauração de rolagem
  do navegador se guiava pelo conteúdo de baixo. Na navegação dentro do site
  o resultado entra no primeiro desenho (na primeira carga, o HTML do
  servidor manda): 18 de 18 com o link de origem à vista. A frase da tabela
  dizia "mostra os dois vizinhos" (lido como 38 e 40 para 39): "os dois
  números entre os quais ela fica". O valor digitado e o "cm" tinham teto só
  pela largura e não cresciam com o texto (WCAG 1.4.4): piso em rem (25,6 →
  40 px a 200%). Tablet de 768 px exatos ficava fora da rolagem do campo com
  erro.
- Grade: `?calcado=__proto__` derrubava a página no Continuar, e o valor
  salvo derrubava de novo depois de recarregar; "constructor" punha "function
  Object()" na mensagem — o `in NOME_FAMILIA` aceitava chaves herdadas
  (`ehFamilia` com hasOwnProperty, 0 de 5 depois). Os cartões do celular
  mostravam "= 40000 · reserva +4000" sem milhar. "Maria não sei" e "(não
  sei)" eram recusados como "sem numeração", embora a dica de 23/12 mande
  escrever "não sei".
- Contas conferidas: botina, 278 entradas e 1.788 comparações do auditor
  mais 1.065 verificações do QA, 0 divergência; grade, 195 grades e 21.710
  comparações (tela, CSV, WhatsApp, cópia, impressão), 0 divergência de conta;
  27 casos decididos pelo desempate, todos certos.
- Testes ajustados: `qa-grade-equipe-logica` com chaves herdadas em
  `calcado` e pendente de duas palavras (12 falhas no código anterior).
- Pendente: com texto a 200% pela raiz, o placar fixo da grade cobre o
  título e o Remover, os totais passam da célula a 640–844 px e o nome da
  lista fica com 9 px a 768 — o mesmo mecanismo das rodadas 25 e 27 (media
  query em rem); a 200% em tela baixa o campo com erro da botina pode sair
  quase todo da tela (AAA); os números grandes do resultado da botina têm
  teto pela largura. Para o Renato: tabela de contagem ("40;12") colada no
  modo lista vira uma pessoa por linha, sem aviso; "n.º 41", "Nº: 40" e "tam:
  40" recusados; "39 1/2" entra como 39; "2620" e "341" com mensagem que não
  ajuda. E uma decisão de método: o roteiro amplia o texto pela raiz
  (`html.style.fontSize`), que não aciona as media queries em rem; pela
  fonte do navegador, que é o que a pessoa usa, esses casos não aparecem.
  Vale trocar o método do roteiro ou adaptar o site aos dois.

**27/12/2026 — rodada 29: qual calçado e orçamento.** Seis especialistas.
Desde esta rodada, o texto a 200% é medido primeiro pela fonte do navegador
(CDP `Page.setFontSizes`) e, à parte, pela raiz do `<html>`.

- Qual calçado: Voltar depois de qualquer link do resultado deixava a página
  1.800 a 2.800 px abaixo, no FAQ, com o resultado e o WhatsApp acima da tela
  (42 de 42) — o mesmo defeito da botina na rodada 28, e pela mesma razão:
  a ferramenta montava a pergunta 1 e só depois trocava para o resultado. Na
  navegação dentro do site o resultado entra no primeiro desenho (42 de 42 e
  6 de 6 com o resultado e o link à vista). "Como o teste decide" punha a
  eletricidade entre o que ajusta solado e cano; ela só leva à biqueira sem
  metal, quando há biqueira, e traz o lembrete do responsável técnico.
- Orçamento: com rede lenta o formulário ficava até 3,3 s na tela parecendo
  pronto antes da hidratação, e o que a pessoa escolhia nesse intervalo se
  perdia sem aviso — a mensagem saía só com "1) Capacete", sem a categoria e
  a cidade escolhidas (9 de 9 no Pixel 7 com 3G): os campos ficam
  desativados até o React assumir. Com movimento reduzido, deitado e a 200%,
  o seletor do item novo ficava 48 px abaixo da tela, porque a margem do item
  anterior aparece um quadro depois do foco (8 de 8): confere de novo no
  quadro seguinte, como o Remover (0 de 5 em todas as combinações).
- Contas conferidas: qual calçado, 3.221 casos e 96.702 comparações, 0
  divergência nova de regra; orçamento, 758 casos e 11.548 comparações do
  auditor, que provou o teste com três erros plantados (9 casos acusados), e
  1.620 verificações do QA, 0 divergência de conta.
- Pendente: pelo Tab com rolagem suave o foco pode ficar parcialmente fora
  da tela (AAA); "Mais alguma coisa?" no Tab mostra só a linha do cursor; o
  Refazer cria a região viva de novo; o mesmo risco de digitar antes da
  hidratação pode existir na botina, na grade e no qual calçado (não medido).
  Para o Renato: o "por que" ainda diz "o calor pesa contra cano alto" com
  botina (514 de 1.502 casos com calor); impacto "não sei" inclina a
  categoria pela atividade; construção e agricultura saem sempre de botina;
  no orçamento, "1.200" com ponto é recusado, zero vai para "Fora da conta",
  o limite de 99.999 vale por numeração e o modo longo manda só uma frase fixa.

**28/12/2026 — rodada 30: barra contextual/WhatsApp e consentimento.** Seis
especialistas. As correções da rodada 27 (anúncio "em outra aba", foco depois
do "Apagar", impressão da barra só depois de 300 ms) se mantêm.

- Barra: o link do sumário de "primeiro pedido de EPI" (única âncora de corpo
  numa página com barra) deixava o título a 570 px, no pé da tela, em vez de
  216 px (10 de 10 no computador e no Pixel 7): a barra entrava no meio da
  rolagem suave e a proteção do foco contra a barra a interrompia. Alvo de
  âncora (tabindex -1) fica fora dessa proteção (216 px, 10 de 10).
- Cabeçalho: com CPU 6× no Pixel 7, o Shift+Tab até a trilha deixava o link
  sob o cabeçalho que volta a crescer perto do topo (3 de 5, 1 todo coberto,
  WCAG 2.4.11). Depois do crescimento, o foco do teclado coberto desce para
  baixo dele (0 de 15, com CPU 6× e normal).
- Consentimento: com o armazenamento cheio, recusar numa aba fazia o banner
  abrir e fechar em 2 a 13 ms na outra, com foco roubado e anúncio, quando a
  remoção do registro chegava antes do canal (6 de 28). A remoção agora espera
  150 ms pelo canal (0 de 40, em qualquer ordem de chegada).
- Contas conferidas: 1.226 links de WhatsApp nas 132 rotas, todos com o
  número de `empresa.ts`, 4.430 comparações de mensagem e 0 divergência;
  16.614 comparações de cookie, armazenamento e evento contra as políticas,
  0 divergência; 1 `page_view` por carga e por navegação, inclusive no
  Voltar ao resultado da botina e do "Qual calçado".
- Pendente: links do corpo dos artigos são HTML puro e recarregam a página
  inteira (o gtag.js é pedido de novo; a contagem está certa); `_ga*` com
  caminho diferente de `/` sobrevive ao "Apagar" (o GA4 não cria); rótulos
  de botão hifenizados a 200% ("orça-mento", "Recu-sar"), apesar do
  comentário de `globals.css` dizer que quebram só entre palavras; o verde da
  barra entra na área que rola a 320×568 com texto a 200%; "WhatsApp" duas
  vezes no nome do verde a partir de 640 px; os pendentes de raiz a 200%
  (banner a 85%) continuam.

**30/12/2026 — rodada 31: calculadora de tamanho de botina e grade da
equipe.** Seis especialistas. As contas fecham: botina, 791 entradas e 6.725
comparações; grade, 327 entradas e 4.648 comparações (tela, cartões do
celular, WhatsApp, cópia e CSV), 0 divergência nas duas.

- Botina: o toque em "Já sei" ou "Começar" antes da hidratação se perdia
  sem aviso (6 de 6 no Pixel 7 com 3G): os controles ficam desativados até o
  React assumir, como no orçamento (0 perdido em 9). Com texto a 200%, o
  erro dado pelo Enter ("Concluído" no celular) ficava abaixo da tela, porque
  o foco já estava no campo e o ajuste de rolagem não rodava (0 de 23 com a
  mensagem inteira): roda também nesse caso (15 de 15). Duplo toque em
  "Compartilhar resultado" abria a folha e ainda copiava (6 de 6): trava de
  1 s, e cancelar a folha não copia mais. A mensagem de formato agora diz
  "com até duas casas depois da vírgula".
- Grade: digitar antes da hidratação se perdia (40 de 40): mesma correção.
  Uma aba só aberta apagava, ao sair, a grade salva por outra (24 de 24):
  só grava quem mudou algo (18 de 18 preservadas). Com 3.000 a 5.000
  pessoas, cada tecla no Nome ou na caixa de colar levava 0,5 a 1,3 s no
  Pixel 7: a lista não é redesenhada a cada tecla e as linhas fora da tela
  não entram no cálculo de layout (0,15 a 0,6 s; no computador, até 90 ms).
  Duplo clique em Continuar ou Gerar deixava o foco no <body> (4 de 4): fica
  no título. O + e o − dos pendentes não anunciavam nada (0 de 30, WCAG
  4.1.3): anunciam. Quatro textos com teto em vw não cresciam com o texto a
  200% (WCAG 1.4.4): têm piso em rem. Uma segunda pessoa incluída 0,3 a 0,6 s
  depois da anterior era ignorada sem aviso: a trava contra duplo clique só
  barra a cópia sem nome (5 de 5 a 350 ms). O cartão do celular é lido como
  "Numeração 40".
- Teste corrigido: `qa-grade-equipe` procurava o cartão por /^40/ (ver
  LEIA-ME).
- Pendente: o link compartilhado da botina mostra "Como medir" por cerca de
  3 s com 3G antes do resultado (página estática; o resultado entra na
  hidratação); a grade com milhares de pessoas ainda passa de 100 ms por
  tecla no celular lento; "2 6" vira 26,0 cm sem aviso; os números de 27 a
  33 e 47 a 51 não estão na tabela da página. Para o Renato: a grade por
  setor vai na tela e no WhatsApp, mas não no CSV nem no texto copiado;
  "1.200" com ponto é recusado no modo grade; "(não sei ainda)" vira
  pendente com o nome "Rui ainda)".

**30/12/2026 — rodada 32: qual calçado e orçamento.** Seis especialistas. As
contas e regras fecham: qual calçado, 7.270 casos (todas as combinações de
risco, de atividade e de incômodo) e 0 divergência nova, com o verificador
provado por 10 erros plantados; orçamento, 705 casos distintos e 20.753
comparações (tela, link do WhatsApp e texto copiado), 0 divergência, com 4
erros plantados acusados.

- Qual calçado: o toque numa opção antes da hidratação se perdia sem aviso
  (6 de 6 no Pixel 7 com 3G): os controles ficam desativados até o React
  assumir, como na botina e na grade. Duplo toque em "Compartilhar meu
  resultado" abria a folha e ainda copiava (5 de 5): trava de 1 s, e
  cancelar a folha não copia mais (0 de 5 nos dois casos), alinhado à botina.
- Orçamento: duplo clique em "+ Adicionar outro item" deixava o foco no
  <body> (66 de 66), porque o item novo empurra o botão e o segundo clique
  cai na área dele: por 600 ms o clique fora de controle não move o foco.
- Site inteiro: Tab e Shift+Tab rápidos deixavam a rolagem suave do primeiro
  levar o foco inteiro para fora da tela (30 de 30 a 100 ms no orçamento,
  WCAG 2.4.7): pelo teclado a rolagem até o foco é imediata (classe
  `teclado` no <html>, tirada no primeiro toque ou clique); 0 de 30 e 0 de
  64 depois.
- Ferramentas com controles desativados até a hidratação (as quatro): sem
  sinal, o toque parecia ignorado; se a espera passar de 0,5 s, os controles
  esmaecem (4 de 4 com rede lenta; com rede rápida não aparece).
- Pendente: o link compartilhado do qual calçado mostra a pergunta 1 por
  cerca de 6 s com 3G antes do resultado (como na botina); o limite de 1.400
  do orçamento mede o texto, não o link (7.553 a 11.849 caracteres de link
  com "ç", emoji ou "€"); o título da pergunta cresce só 1,5× a 200% em telas
  de 640 px ou mais; a pergunta pode ser lida duas vezes pelo leitor de tela
  (legend com o título, não verificado em leitor real).

**31/12/2026 — rodada 33: barra contextual e WhatsApp; consentimento e
medição.** Seis especialistas. O número do WhatsApp fecha: 264 páginas, 1.226
links e 19.619 comparações com `empresa.ts`, com 1 divergência de texto (o
rótulo da barra em "fiscalização de EPI" falava em CA, que a página não trata)
e 10 de 10 erros plantados acusados. A privacidade fecha nas duas builds: 0
cookie e 0 host externo antes do aceite e depois da recusa, 1 page_view por
página vista, 6 de 6 erros plantados acusados.

- Barra: o rótulo da página de fiscalização virou "Deixar o EPI em ordem". Em
  /termos-de-uso/ a seção "Conteúdo" repetia o id do <main> e o sumário levava
  ao lugar errado: virou `conteudo-informativo` (0 de 5 errado; nenhum id
  repetido nas 132 rotas). O clique do meio duplo abria duas abas (corpo,
  rodapé e barra): 0 de 5 em cada. O título de destino da âncora ficava sob a
  barra com texto a 200% ou tela baixa (16 de 36 combinações): em tela baixa a
  folga vira 1rem, e caiu para 8 de 36 (6 só com a fonte da raiz a 200%, que a
  media query em rem não enxerga, e 2 a 320 px, onde o título tem 322 px e
  sobram 250 acima da barra). O contorno de foco das tabelas que rolam era
  cortado: fica para dentro (50 de 50 com contorno visível a 360 px).
- Consentimento: duplo clique em Aceitar ou Recusar deixava o foco no <body>
  (72 de 72): por 700 ms o clique fora de controle não move o foco (40 de 40).
  Recusar depois de aceitar em outra aba deixava "medição aceita" na região de
  status (24 de 24): é limpa (18 de 18). Depois do banner o foco ia para a
  citação com <footer> dentro do <main> em / e /a-tower/ (60 de 60): vai para
  o rodapé do site (0 falha em 70; 12 de 12 com resposta vinda de outra aba).
  Os eventos depois de trocar de página levavam o endereço e a origem da
  primeira página (`config` passava na frente): endereço e origem vão por
  `set` e o page_view leva a origem dele; os eventos levam a página atual.
- Pendente: cookie `_ga` gravado em caminho diferente de `/` sobrevive a
  Recusar e a Apagar; link no corpo do artigo recarrega a página; com a raiz a
  200% o banner ocupa 85% e a âncora fica sob a barra; botões com hífen
  ("Recu-sar", "Acei-tar", "Apagar mi-nha resposta"); verde da barra em parte
  na área de rolagem a 200%; links de WhatsApp do cabeçalho e do rodapé com 17
  a 21 px de altura; "WhatsApp" duas vezes no nome acessível do WhatsAppCta;
  Voltar para 48 a 56 px fora; corrida entre abas abaixo de 10 ms com
  armazenamento cheio ou bloqueado; bfcache não medido; possível evento
  duplicado no dataLayer. Para o Renato: texto do segundo botão das cidades;
  utm não enviado ao GA.

**01/01/2027 — rodada 34: calculadora de tamanho de botina e grade da
equipe.** Seis especialistas. As contas fecham: botina, 2.191 entradas
distintas e 27.124 comparações (tela, WhatsApp, link compartilhado e tabela da
página), 0 divergência de número, com 16 de 16 erros plantados acusados;
grade, 263 entradas e 22.693 comparações (tabela, cartões, CSV, WhatsApp,
impressão e cópia), 0 divergência, com 17 de 17 erros plantados acusados.

- Botina: com texto a 200% a 320 e 360 px e no iPhone 13, o título da etapa
  "Quanto mede o seu maior pé?" ficava parte acima da tela (9 de 42): o foco
  da troca de etapa disparava a centralização do campo, feita para o teclado,
  que desfazia a rolagem até o título. O foco da troca de etapa não
  centraliza mais; o toque no campo centraliza como antes (14 de 14 com o
  título à vista). "2640" dava a mensagem de formato ("digite só o número"):
  dá a de faixa, de 18 a 34 cm.
- Grade: o teto de 5.000 pessoas valia só na importação; "Adicionar" seguia
  aceitando, e o excedente sumia ao recarregar sem aviso (3 de 3): o
  Adicionar para no teto, com mensagem (0 de 3). Duas abas: a mudança de uma
  sumia quando a outra editava de novo (5 de 5): a aba acompanha a outra, e,
  se tem nomes (que não ficam salvos), avisa e deixa escolher (0 de 5).
  "Numeração a confirmar" e "Quantas pessoas tem a equipe?" descartavam o
  caractere recusado ("2,5" virava 25, "12a" virava 12; 10 de 10): o texto
  fica como digitado, com erro e aria-invalid, e o valor sai da conta (0 de
  10). Com 6.000 pessoas coladas, o resumo dizia "Uma linha ficou de fora"
  sobre "1.000 pessoas": diz "Parte da lista ficou de fora". O cartão do
  celular é lido "Numeração 40: 2 pares" (antes sem separador).
- Teste corrigido: `qa-tamanho-botina-logica` esperava o erro de formato
  para "2640" (ver LEIA-ME).
- Pendente: com 320 px e texto a 200%, no erro, o rótulo do campo fica parte
  acima da tela, porque a mensagem tem prioridade (já conhecido);
  "1.200" com ponto agora dá erro também no campo do tamanho da equipe,
  como no modo grade (antes virava 1200 por acaso; decisão do Renato, junto
  com o modo grade); leitor de tela real, Safari e a folha nativa de
  compartilhar não foram testados; os pendentes da rodada 31 seguem.
