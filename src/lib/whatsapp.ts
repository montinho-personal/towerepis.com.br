/**
 * Sistema de CTA de WhatsApp.
 *
 * Regra do projeto: não existe botão de WhatsApp genérico. Todo CTA declara
 * de onde veio e monta uma mensagem com contexto, para que a Tower receba um
 * pedido pronto para responder — e não um "oi".
 *
 * Um contexto novo exige uma entrada nova aqui. É de propósito: impede que
 * alguém crie um botão sem pensar na mensagem que ele gera.
 */
import { empresa } from '@/config/empresa'
import { CATEGORIAS_COTACAO } from '@/content/cotacao'

const ABERTURA = 'Olá! Vim pelo site da Tower.'

export type ContextoWhatsApp =
  | 'home'
  | 'header'
  | 'flutuante'
  | 'calcados'
  | 'calcados-comparativo'
  | 'calcados-seguranca'
  | 'calcados-ocupacionais'
  | 'calcados-antiderrapantes'
  | 'protecao-respiratoria'
  | 'protecao-maos'
  | 'protecao-auditiva'
  | 'protecao-olhos'
  | 'protecao-cabeca'
  | 'protecao-corpo'
  | 'profissao-cozinha'
  | 'profissao-enfermagem'
  | 'profissao-limpeza'
  | 'profissao-construcao'
  | 'profissao-industria'
  | 'profissao-logistica'
  | 'profissao-manutencao'
  | 'epi-por-cidade'
  | 'cidade-barbalha'
  | 'cidade-caucaia'
  | 'cidade-maracanau'
  | 'cidade-teresina'
  | 'cidade-parnaiba'
  | 'cidade-natal'
  | 'cidade-assu'
  | 'empresas'
  | 'empresas-alimentacao'
  | 'empresas-saude'
  | 'empresas-industria'
  | 'empresas-construcao'
  | 'empresas-facilities'
  | 'orcamento'
  | 'cotacao'
  | 'ferramenta'
  | 'ferramenta-calcado'
  | 'ferramenta-tamanho'
  | 'ferramenta-grade'
  | 'marcas'
  | 'historia'
  | 'contato'
  | 'artigo'

/** Mensagem enviada por contexto. Escrita na voz do cliente, não da empresa. */
const MENSAGENS: Record<ContextoWhatsApp, string> = {
  home: `${ABERTURA} Gostaria de uma orientação sobre qual EPI é o mais indicado para o meu caso.`,
  header: `${ABERTURA} Gostaria de falar com vocês.`,
  flutuante: `${ABERTURA} Gostaria de falar com vocês.`,

  calcados: `${ABERTURA} Estou procurando um calçado profissional e gostaria de ajuda para escolher o modelo certo.`,
  'calcados-comparativo': `${ABERTURA} Estou em dúvida entre calçado ocupacional e calçado de segurança e gostaria de saber qual serve para o meu trabalho.`,
  'calcados-seguranca': `${ABERTURA} Preciso de um calçado de segurança com biqueira e gostaria de conhecer as opções.`,
  'calcados-ocupacionais': `${ABERTURA} Estou procurando um calçado ocupacional e gostaria de conhecer as opções.`,
  'calcados-antiderrapantes': `${ABERTURA} Preciso de um calçado antiderrapante e gostaria de ajuda para escolher.`,

  'protecao-respiratoria': `${ABERTURA} Preciso de proteção respiratória e gostaria de orientação sobre qual modelo usar.`,
  'protecao-maos': `${ABERTURA} Preciso de luvas de proteção e gostaria de ajuda para escolher o tipo certo.`,
  'protecao-auditiva': `${ABERTURA} Preciso de proteção auditiva e gostaria de orientação.`,
  'protecao-olhos': `${ABERTURA} Preciso de proteção para os olhos e gostaria de conhecer as opções.`,
  'protecao-cabeca': `${ABERTURA} Preciso de capacete ou proteção para a cabeça e gostaria de orientação.`,
  'protecao-corpo': `${ABERTURA} Preciso de vestimenta de proteção e gostaria de conhecer as opções.`,

  'profissao-cozinha': `${ABERTURA} Trabalho em cozinha e estou procurando um calçado antiderrapante. Pode me ajudar a escolher?`,
  'profissao-enfermagem': `${ABERTURA} Trabalho na área da saúde e estou procurando um calçado para o plantão. Pode me ajudar a escolher?`,
  'profissao-limpeza': `${ABERTURA} Trabalho com limpeza e conservação e preciso de EPI. Pode me orientar?`,
  'profissao-construcao': `${ABERTURA} Trabalho na construção e preciso de EPI. Pode me orientar sobre o que é indicado?`,
  'profissao-industria': `${ABERTURA} Trabalho na indústria e preciso de EPI. Pode me orientar?`,
  'profissao-logistica': `${ABERTURA} Trabalho com logística e estoque e preciso de EPI. Pode me orientar?`,
  'profissao-manutencao': `${ABERTURA} Trabalho com manutenção e preciso de EPI. Pode me orientar?`,

  // As mensagens de cidade dizem a cidade em primeira pessoa. O contexto
  // chega junto do pedido, e a Tower já sabe de onde a conversa nasceu sem
  // precisar perguntar.
  'epi-por-cidade': `${ABERTURA} Gostaria de saber se vocês atendem a minha cidade.`,
  'cidade-barbalha': `${ABERTURA} Sou de Barbalha, no Cariri, e gostaria de um orçamento de EPI para a minha empresa.`,
  'cidade-caucaia': `${ABERTURA} Minha empresa é de Caucaia e gostaria de um orçamento de EPI para a equipe.`,
  'cidade-maracanau': `${ABERTURA} Minha empresa fica em Maracanaú e gostaria de um orçamento de EPI para a equipe.`,
  'cidade-teresina': `${ABERTURA} Sou de Teresina e gostaria de um orçamento de EPI para a minha equipe.`,
  'cidade-parnaiba': `${ABERTURA} Sou de Parnaíba e gostaria de um orçamento de EPI para a minha equipe.`,
  'cidade-natal': `${ABERTURA} Sou de Natal e gostaria de um orçamento de EPI para a minha empresa.`,
  'cidade-assu': `${ABERTURA} Sou de Assú, no Vale do Açu, e gostaria de um orçamento de EPI para a minha empresa.`,

  empresas: `${ABERTURA} Vim pela área de empresas e gostaria de solicitar um orçamento de EPIs para nossa equipe.`,
  'empresas-alimentacao': `${ABERTURA} Tenho um negócio na área de alimentação e gostaria de um orçamento de EPIs para a equipe.`,
  'empresas-saude': `${ABERTURA} Trabalho em uma instituição de saúde e gostaria de um orçamento de EPIs para a equipe.`,
  'empresas-industria': `${ABERTURA} Sou responsável pela compra de EPIs em uma indústria e gostaria de um orçamento.`,
  'empresas-construcao': `${ABERTURA} Sou responsável pela compra de EPIs em uma construtora e gostaria de um orçamento.`,
  'empresas-facilities': `${ABERTURA} Sou responsável pela compra de EPIs em uma empresa de limpeza e gostaria de um orçamento.`,
  orcamento: `${ABERTURA} Gostaria de solicitar um orçamento de EPIs.`,
  cotacao: `${ABERTURA} Gostaria de montar uma cotação.`,

  ferramenta: `${ABERTURA} Usei a ferramenta de orientação do site e gostaria de ajuda para escolher.`,
  'ferramenta-calcado': `${ABERTURA} Fiz o teste "Qual calçado profissional é ideal para mim?" e gostaria de ajuda para escolher o modelo.`,
  'ferramenta-grade': `${ABERTURA} Estou montando a grade de numeração da minha equipe e gostaria de uma cotação.`,
  'ferramenta-tamanho': `${ABERTURA} Estou usando a calculadora de tamanho de botina e gostaria de ajuda para confirmar a numeração.`,
  marcas: `${ABERTURA} Gostaria de saber quais marcas vocês trabalham e o que têm disponível.`,
  historia: `${ABERTURA} Gostaria de falar com vocês sobre proteção para o trabalho.`,
  contato: `${ABERTURA} Gostaria de falar com vocês.`,
  artigo: `${ABERTURA} Li um conteúdo no site e fiquei com uma dúvida. Pode me ajudar?`,
}

/** Monta o link do WhatsApp com a mensagem do contexto. */
export function linkWhatsApp(
  contexto: ContextoWhatsApp,
  mensagemCustomizada?: string,
): string {
  const texto = mensagemCustomizada ?? MENSAGENS[contexto]
  return `https://wa.me/${empresa.whatsapp.numero}?text=${encodeURIComponent(texto)}`
}

export function mensagemDoContexto(contexto: ContextoWhatsApp): string {
  return MENSAGENS[contexto]
}

/**
 * Limite prático para o texto de um link wa.me.
 *
 * A URL final leva o texto codificado, e navegador e WhatsApp truncam
 * URLs muito longas — silenciosamente, o que é o pior tipo de falha aqui.
 * Acima deste limite a interface oferece copiar o texto em vez de arriscar
 * mandar um pedido cortado pela metade.
 */
export const LIMITE_MENSAGEM = 1400

export type ItemCotacao = {
  id: string
  categoria: string
  descricao: string
  quantidade: string
  /** Só para calçado: numeração -> quantidade de pares. */
  numeracao: Record<string, string>
}

/**
 * Quantidade aceita no orçamento: inteiro de 1 a 99.999. Qualquer outra coisa
 * ("abc", "-3", "1e3", "1.5", número enorme, zero) não entra na mensagem nem
 * no total. Antes, a tela somava negativos e a mensagem não (QA 27/11/2026).
 */
export const QUANTIDADE_MAX = 99999

/**
 * Apara espaço e caractere invisível só nas pontas: um nome feito só de
 * U+200B criava a seção "QUEM ESTÁ PEDINDO" com uma linha em branco
 * (auditoria de 15/12). No meio do texto nada sai, para não partir emoji.
 */
// Os de preenchimento (U+3164, U+2800, U+115F, U+1160, U+FFA0), o U+034F, o
// U+180E, o U+061C e os U+17B4/5 ainda passavam (QA de 18/12): a mesma lista
// do campo "Outro" do Qual calçado.
// Desde 21/12, pela propriedade Unicode em vez de lista: seletores de
// variação (U+FE0F sozinho), caracteres de tag (U+E0020) e formatação musical
// e de taquigrafia (U+1D173, U+1BCA0) ainda passavam (auditoria de 21/12).
// U+2800 não é "ignorável" pela Unicode, mas aparece em branco: entra à mão.
// Desde 24/12, por caractere visível (grafema) em vez de por código: a lista
// acima arrancava o U+FE0F do fim de "Ana ❤️" (o coração virava símbolo
// preto), e caractere de controle (U+0007, U+0085) ou acento solto (U+0301)
// colado sozinho criava seção vazia (QA de 24/12). Agora sai das pontas o
// grafema que não tem letra, número, pontuação nem símbolo visível; o emoji
// leva junto o seletor de variação, a cor de pele e a junção.
const SEM_TINTA = /[\p{Default_Ignorable_Code_Point}\u2800]/gu
const TEM_TINTA = /[\p{L}\p{N}\p{P}\p{S}]/u
const segmentador = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }) : null
const visivel = (g: string) => TEM_TINTA.test(g.replace(SEM_TINTA, ''))
const INVISIVEL_NA_PONTA = /^[\s\p{Default_Ignorable_Code_Point}\u2800]+|[\s\p{Default_Ignorable_Code_Point}\u2800]+$/gu
export function aparar(s: string): string {
  if (!segmentador) return s.replace(INVISIVEL_NA_PONTA, '')
  const g = Array.from(segmentador.segment(s), (x) => x.segment)
  let i = 0
  let j = g.length
  while (i < j && !visivel(g[i])) i++
  while (j > i && !visivel(g[j - 1])) j--
  return g.slice(i, j).join('')
}

export function quantidadeValida(texto: string | undefined): number | null {
  const t = aparar(texto ?? '')
  // Zeros à esquerda não contam no limite de 5 dígitos: "000001" é 1, e a
  // tela diz "de 1 a 99.999" (auditoria de 15/12).
  if (!/^0*\d{1,5}$/.test(t)) return null
  const n = Number(t)
  return n >= 1 && n <= QUANTIDADE_MAX ? n : null
}

/**
 * Monta a mensagem da cotação.
 *
 * O formato é pensado para ser lido no WhatsApp, num celular, por quem está
 * atendendo: blocos curtos, sem tabela, sem markdown — que o WhatsApp não
 * renderiza — e com a grade de numeração resumida numa linha só.
 */
export function mensagemCotacao(dados: {
  itens: ItemCotacao[]
  cidade: string
  prazo: string
  nome: string
  empresa: string
  observacao: string
}): string {
  const linhas: string[] = [
    'Olá! Vim pelo site da Tower e gostaria de uma cotação.',
    '',
    'ITENS',
  ]

  dados.itens.forEach((item, i) => {
    linhas.push(`${i + 1}) ${item.categoria}`)
    if (aparar(item.descricao)) linhas.push(`   ${aparar(item.descricao)}`)

    const grade = Object.entries(item.numeracao)
      .map(([n, q]) => [n, quantidadeValida(q)] as const)
      .filter((x): x is readonly [string, number] => x[1] !== null)
      .sort(([a], [b]) => Number(a) - Number(b))

    if (grade.length) {
      const total = grade.reduce((s, [, q]) => s + q, 0)
      linhas.push(
        `   Numeração: ${grade.map(([n, q]) => `${n}x${q.toLocaleString('pt-BR')}`).join(', ')} (${total.toLocaleString('pt-BR')} ${total === 1 ? 'par' : 'pares'})`,
      )
    } else {
      const q = quantidadeValida(item.quantidade)
      // Com a unidade, como na tela (QA de 03/12 a 09/12): "30" sozinho não
      // dizia se eram pares, unidades ou peças.
      const unidade = CATEGORIAS_COTACAO.find((c) => c.valor === item.categoria)?.unidade
      // "1 unidades" (auditoria de 12/12): com 1, a unidade vai no singular.
      const SINGULAR: Record<string, string> = { pares: 'par', unidades: 'unidade', 'peças': 'peça' }
      const rotulo = unidade && q === 1 ? (SINGULAR[unidade] ?? unidade) : unidade
      if (q !== null) linhas.push(`   Quantidade: ${q.toLocaleString('pt-BR')}${rotulo ? ` ${rotulo}` : ''}`)
    }
  })

  // O título só entra com conteúdo embaixo (saía sozinho sem cidade e prazo).
  if (aparar(dados.cidade) || dados.prazo) linhas.push('', 'ENTREGA')
  if (aparar(dados.cidade)) linhas.push(`Cidade: ${aparar(dados.cidade)}`)
  if (dados.prazo) linhas.push(`Prazo: ${dados.prazo}`)

  if (aparar(dados.nome) || aparar(dados.empresa)) {
    linhas.push('', 'QUEM ESTÁ PEDINDO')
    linhas.push([aparar(dados.nome), aparar(dados.empresa)].filter(Boolean).join(' — '))
  }

  if (aparar(dados.observacao)) {
    linhas.push('', 'OBSERVAÇÃO', aparar(dados.observacao))
  }

  return linhas.join('\n')
}

/**
 * Monta a mensagem estruturada do formulário B2B.
 * Cada campo existe porque muda a resposta da Tower — nenhum é coletado "por coletar".
 */
export function mensagemOrcamento(dados: {
  segmento: string
  pessoas: string
  necessidade: string
  prazo: string
  cidade?: string
}): string {
  const linhas = [
    'Olá! Vim pela área de empresas do site da Tower e gostaria de um orçamento.',
    '',
    `Segmento: ${dados.segmento}`,
    `Nº de pessoas: ${dados.pessoas}`,
    `O que precisamos: ${dados.necessidade}`,
    `Prazo: ${dados.prazo}`,
  ]
  if (dados.cidade?.trim()) linhas.push(`Cidade: ${dados.cidade}`)
  return linhas.join('\n')
}
