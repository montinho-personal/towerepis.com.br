import { destinoDaRota } from './contexto-rota'
import { mensagemDoContexto, type ContextoWhatsApp } from './whatsapp'
import { PROFISSOES } from '@/content/profissoes'
import { PROTECOES } from '@/content/protecoes'
import { CALCADOS } from '@/content/calcados'
import { SETORES } from '@/content/setores'
import { ARTIGOS } from '@/content/artigos'
import { CIDADES, ESTADOS } from '@/content/cidades'

/**
 * A frase da barra contextual.
 *
 * O QUE JÁ EXISTIA: `contexto-rota.ts` resolve rota → contexto de WhatsApp e
 * mensagem pré-escrita. O botão flutuante usa isso desde antes desta barra —
 * 46 mensagens diferentes em 58 páginas, medido na QA.
 *
 * O QUE FALTAVA: a frase. Um círculo verde não responde "por que eu deveria
 * falar com a Tower agora?". A barra responde, e a mensagem do WhatsApp
 * continua vindo do motor que já existe — não há dois sistemas.
 *
 * DERIVADO, NÃO ESCRITO À MÃO. Regra por URL vira dívida: página nova nasce
 * sem regra e ninguém lembra. Aqui a frase sai do próprio conteúdo — uma
 * profissão nova, um artigo novo ou uma cidade nova entram sozinhos.
 *
 * HIERARQUIA (a ordem de resolução abaixo é a prioridade pedida): página
 * comercial específica → cidade → profissão → setor → cluster do artigo →
 * categoria → institucional → padrão.
 */
export type Barra = {
  /** A frase. Curta, sem ponto de exclamação, sem urgência fabricada. */
  chamada: string
  /** Rótulo do botão. Duas a cinco palavras. */
  rotulo: string
  contexto: ContextoWhatsApp
  mensagem?: string
  /**
   * Quanto da página precisa ser percorrido antes de a barra aparecer.
   *
   * Página de intenção alta aparece cedo: quem está em /orcamento/ já
   * decidiu. Artigo aparece tarde: interromper quem está lendo o texto que
   * você escreveu para ele é trabalhar contra si mesmo.
   */
  gatilho: number
}

/** Onde a barra não aparece. */
const SILENCIO = [
  '/politica-de-privacidade/',
  '/politica-de-cookies/',
  '/termos-de-uso/',
  // O contato inteiro já É o CTA. Uma barra sobre ele seria eco.
  '/contato/',
  // A ferramenta termina em WhatsApp com o resultado. Barra por cima
  // competiria com o próprio fluxo que ela construiu.
  '/encontrar-epi/',
  '/ferramentas/qual-calcado-usar/',
  '/ferramentas/tamanho-de-botina/',
  '/ferramentas/grade-de-numeracao/',
  // O construtor de cotação tem o botão de envio como ação principal da
  // tela. Segunda ação fixa por cima é exatamente a pilha que a gente
  // decidiu não ter.
  '/orcamento/',
]

const PADRAO: Omit<Barra, 'contexto' | 'mensagem'> = {
  chamada: 'Precisa de ajuda para escolher um EPI?',
  rotulo: 'Falar com a Tower',
  gatilho: 0.3,
}

/** Frases das páginas singulares. As demais são derivadas do conteúdo. */
const SINGULARES: Record<string, Omit<Barra, 'contexto' | 'mensagem'>> = {
  '/': {
    chamada: 'Precisa de EPI para a sua equipe?',
    rotulo: 'Conversar no WhatsApp',
    gatilho: 0.25,
  },
  '/calcados/': {
    chamada: 'Não sabe qual calçado atende a sua operação?',
    rotulo: 'Pedir orientação',
    gatilho: 0.2,
  },
  '/calcados/comparativo/': {
    chamada: 'Ainda em dúvida entre os dois?',
    rotulo: 'Pedir orientação',
    gatilho: 0.35,
  },
  '/empresas/': {
    chamada: 'Vai equipar uma equipe?',
    rotulo: 'Solicitar atendimento',
    gatilho: 0.2,
  },
  '/empresas/como-atendemos/': {
    chamada: 'Quer começar um orçamento?',
    rotulo: 'Pedir orçamento',
    gatilho: 0.25,
  },
  '/protecao/': {
    chamada: 'Não sabe qual proteção a sua atividade exige?',
    rotulo: 'Perguntar no WhatsApp',
    gatilho: 0.3,
  },
  '/para-seu-trabalho/': {
    chamada: 'Não achou a sua atividade?',
    rotulo: 'Perguntar no WhatsApp',
    gatilho: 0.3,
  },
  '/ferramentas/': {
    chamada: 'Prefere perguntar direto?',
    rotulo: 'Falar no WhatsApp',
    gatilho: 0.3,
  },
  '/conhecimento/': {
    chamada: 'Sua dúvida não está aqui?',
    rotulo: 'Perguntar no WhatsApp',
    gatilho: 0.4,
  },
  '/epi-por-cidade/': {
    chamada: 'Quer saber se a Tower atende a sua cidade?',
    rotulo: 'Perguntar no WhatsApp',
    gatilho: 0.25,
  },
  '/marcas/': {
    chamada: 'Procura uma marca específica?',
    rotulo: 'Perguntar disponibilidade',
    gatilho: 0.3,
  },
  '/marcas/bompel/': {
    chamada: 'Quer ver a linha Bompel para a sua equipe?',
    rotulo: 'Pedir orçamento',
    gatilho: 0.3,
  },
  '/marcas/sticky-shoes/': {
    chamada: 'Sua equipe trabalha em piso molhado?',
    rotulo: 'Saber sobre o modelo',
    gatilho: 0.3,
  },
  '/marcas/3m/': {
    chamada: 'Precisa de proteção respiratória?',
    rotulo: 'Consultar disponibilidade',
    gatilho: 0.35,
  },
  '/a-tower/': {
    chamada: 'Quer falar direto com um dos sócios?',
    rotulo: 'Falar com a Tower',
    gatilho: 0.4,
  },
  '/a-tower/helano/': {
    chamada: 'Tem uma dúvida técnica sobre EPI?',
    rotulo: 'Perguntar ao Helano',
    gatilho: 0.4,
  },
}

/**
 * Frase por cluster de artigo.
 *
 * O artigo é o ponto mais delicado: a pessoa está lendo. A frase precisa
 * continuar o problema do texto, não interromper com oferta.
 */
const POR_ARTIGO: Record<string, { chamada: string; rotulo: string }> = {
  'calcado-para-cozinha-como-escolher': {
    chamada: 'Precisa escolher calçado para uma equipe de cozinha?',
    rotulo: 'Pedir orientação',
  },
  'solado-antiderrapante-o-que-significa': {
    chamada: 'Quer ajuda para escolher pelo tipo de piso?',
    rotulo: 'Perguntar no WhatsApp',
  },
  'o-que-e-ca-certificado-de-aprovacao': {
    chamada: 'Quer conferir o CA dos EPIs que a sua equipe usa?',
    rotulo: 'Mandar a lista',
  },
  'nr-6-o-que-a-empresa-precisa-saber': {
    chamada: 'Precisa saber qual EPI a sua atividade exige?',
    rotulo: 'Conversar com a equipe',
  },
  'calcado-ocupacional-ou-de-seguranca': {
    chamada: 'Quer saber qual dos dois serve para a sua rotina?',
    rotulo: 'Pedir orientação',
  },
  'ficha-de-entrega-de-epi-o-que-precisa-constar': {
    chamada: 'Precisa do CA de cada item para preencher a ficha?',
    rotulo: 'Organizar o fornecimento',
  },
  'botina-que-machuca-calcado-ou-numeracao': {
    chamada: 'O calçado da sua equipe está machucando?',
    rotulo: 'Pedir orientação',
  },
  'luva-de-procedimento-nao-e-luva-de-limpeza': {
    chamada: 'Quer conferir se a luva da sua equipe é a certa?',
    rotulo: 'Perguntar no WhatsApp',
  },
  'mascara-descartavel-nao-protege-de-vapor-quimico': {
    chamada: 'Quer conferir o respirador que a sua equipe usa?',
    rotulo: 'Perguntar no WhatsApp',
  },
  'biqueira-de-composite-ou-de-aco-qual-escolher': {
    chamada: 'Em dúvida entre composite e aço para a sua atividade?',
    rotulo: 'Pedir orientação',
  },
  'grade-de-numeracao-como-definir-para-a-equipe': {
    chamada: 'Já tem a grade da sua equipe?',
    rotulo: 'Mandar a grade',
  },
  'quando-trocar-o-calcado-de-seguranca': {
    chamada: 'Na dúvida se o par da sua equipe já passou da hora?',
    rotulo: 'Avaliar os pares',
  },
  'luva-para-produto-quimico-como-escolher': {
    chamada: 'Sabe qual produto a sua equipe manuseia?',
    rotulo: 'Pedir a luva certa',
  },
  'quantos-pares-por-ano-calcular-a-reposicao': {
    chamada: 'Precisa fechar o número de calçado do ano?',
    rotulo: 'Dimensionar a compra',
  },
  'botina-escorrega-o-que-fazer-antes-de-trocar': {
    chamada: 'A sua equipe está escorregando?',
    rotulo: 'Descobrir a causa',
  },
  'empresa-pode-descontar-epi-do-salario': {
    chamada: 'A reposição de EPI está virando discussão?',
    rotulo: 'Organizar a entrega',
  },
  'ca-vencido-o-epi-pode-continuar-em-uso': {
    chamada: 'Achou um CA vencido no seu estoque?',
    rotulo: 'Mandar a lista de CAs',
  },
  'como-escolher-fornecedor-de-epi': {
    chamada: 'Está cotando com mais de um fornecedor?',
    rotulo: 'Ver como a Tower trabalha',
  },
  'primeiro-pedido-de-epi-como-montar': {
    chamada: 'É o primeiro pedido da sua equipe?',
    rotulo: 'Montar a lista junto',
  },
  'protetor-auditivo-plug-ou-concha': {
    chamada: 'Sabe o nível de ruído da sua área?',
    rotulo: 'Escolher o protetor',
  },
  'epi-para-eletricista-o-que-muda': {
    chamada: 'Já tem a especificação do responsável técnico?',
    rotulo: 'Mandar a lista',
  },
  'tipos-de-luva-qual-material-escolher': {
    chamada: 'Sabe o que a sua equipe manuseia?',
    rotulo: 'Escolher a luva',
  },
  'respirador-como-escolher-o-filtro': {
    chamada: 'Tem a ficha de segurança do produto?',
    rotulo: 'Escolher o filtro',
  },
  'bota-de-pvc-quando-e-a-resposta-certa': {
    chamada: 'O pé da sua equipe fica dentro do molhado?',
    rotulo: 'Decidir o calçado',
  },
  'funcionario-recusa-usar-epi-o-que-fazer': {
    chamada: 'Tem item que a equipe não usa?',
    rotulo: 'Descobrir o motivo',
  },
  'como-limpar-e-conservar-calcado-de-seguranca': {
    chamada: 'O par da sua equipe dura pouco?',
    rotulo: 'Avaliar o caso',
  },
  'epi-para-frigorifico-e-camara-fria': {
    chamada: 'Vai equipar uma equipe que trabalha no frio?',
    rotulo: 'Montar a lista',
  },
  'calcado-para-quem-trabalha-em-pe-o-dia-todo': {
    chamada: 'A equipe reclama de cansaço no fim do turno?',
    rotulo: 'Ver o que muda',
  },
  'epi-para-soldador-o-que-muda': {
    chamada: 'Sabe qual processo de solda a sua equipe usa?',
    rotulo: 'Montar a lista de solda',
  },
  'epi-na-regiao-metropolitana-de-fortaleza': {
    chamada: 'Tem equipe em mais de um endereço?',
    rotulo: 'Separar o pedido',
  },
  'epi-para-industria-textil': {
    chamada: 'Sabe quais setores existem na sua planta?',
    rotulo: 'Separar por área',
  },
  'epi-para-aplicacao-de-defensivo-agricola': {
    chamada: 'Tem a bula dos produtos em mãos?',
    rotulo: 'Montar a lista do agro',
  },
  'epi-para-fabrica-de-calcado': {
    chamada: 'Quais colas e limpadores a fábrica usa?',
    rotulo: 'Separar por setor',
  },
  'epi-para-hotelaria-o-que-muda': {
    chamada: 'Vai equipar a casa antes da temporada?',
    rotulo: 'Separar por área da casa',
  },
  'epi-para-beneficiamento-de-castanha-de-caju': {
    chamada: 'Quais etapas a sua fábrica tem?',
    rotulo: 'Separar por posto',
  },
  'epi-para-ceramica-vermelha-e-olaria': {
    chamada: 'Onde a poeira da sua cerâmica aparece?',
    rotulo: 'Montar a lista por posto',
  },
  'epi-para-salina-e-industria-do-sal': {
    chamada: 'Quem trabalha com o pé em salmoura?',
    rotulo: 'Montar a lista por etapa',
  },
  'epi-para-extracao-de-carnauba': {
    chamada: 'Vai equipar a equipe antes da safra?',
    rotulo: 'Montar a lista da safra',
  },
  'epi-para-marmoraria-e-rochas-ornamentais': {
    chamada: 'O corte da sua marmoraria é todo úmido?',
    rotulo: 'Montar a lista por posto',
  },
  'epi-para-carcinicultura-e-despesca-de-camarao': {
    chamada: 'Quem manuseia o metabissulfito na despesca?',
    rotulo: 'Começar pela despesca',
  },
  'epi-para-packing-house-de-frutas': {
    chamada: 'Quantos postos o seu packing house tem na safra?',
    rotulo: 'Montar a lista por posto',
  },
  'epi-para-fabrica-de-cimento-e-mineracao-de-calcario': {
    chamada: 'A sua operação é pedreira, fábrica ou as duas?',
    rotulo: 'Separar as listas',
  },
  'epi-para-trabalho-portuario-e-nr-29': {
    chamada: 'Quem faz amarração, sinal e porão na sua equipe?',
    rotulo: 'Montar por função',
  },
  'epi-para-parque-eolico-e-manutencao-de-aerogerador': {
    chamada: 'E o calçado e o EPI do resto do turno?',
    rotulo: 'Montar a lista',
  },
  'epi-para-terceirizados-de-quem-e-a-obrigacao': {
    chamada: 'Quantos postos o contrato novo tem?',
    rotulo: 'Montar a lista por posto',
  },
  'quem-escolhe-o-epi-sesmt-cipa-ou-compras': {
    chamada: 'A equipe vai testar a amostra antes?',
    rotulo: 'Pedir amostras',
  },
  'botina-isolante-para-eletricista': {
    chamada: 'Qual tensão a sua equipe enfrenta?',
    rotulo: 'Conferir o CA',
  },
  'perneira-de-seguranca-quando-usar': {
    chamada: 'O risco chega acima do cano?',
    rotulo: 'Fechar o conjunto',
  },
  'botina-para-trabalho-rural-o-que-a-nr-31-pede': {
    chamada: 'Quem monta, aplica e pisa na água na sua equipe?',
    rotulo: 'Separar por atividade',
  },
  'calcado-de-seguranca-feminino-o-que-muda': {
    chamada: 'O modelo da equipe existe no número delas?',
    rotulo: 'Conferir a numeração',
  },
  'epi-e-epc-qual-a-diferenca': {
    chamada: 'Qual risco sobrou depois da proteção coletiva?',
    rotulo: 'Completar com EPI',
  },
  'epi-na-construcao-civil-o-que-a-nr-18-exige': {
    chamada: 'Já tem a relação de EPI do PGR da obra?',
    rotulo: 'Orçar pela lista',
  },
  'epi-na-nr-32-o-que-a-norma-exige-em-servicos-de-saude': {
    chamada: 'Quantos da equipe precisam de calçado fechado?',
    rotulo: 'Montar por setor',
  },
  'validade-e-descarte-de-epi': {
    chamada: 'O estoque de EPI está girando?',
    rotulo: 'Planejar a reposição',
  },
  'qual-a-melhor-botina-de-seguranca': {
    chamada: 'Qual o risco e o piso da sua equipe?',
    rotulo: 'Escolher pelos critérios',
  },
  'palmilha-em-botina-de-seguranca-e-botina-ortopedica': {
    chamada: 'Alguém precisa de calçado adaptado?',
    rotulo: 'Tirar a dúvida',
  },
  'epi-elimina-insalubridade': {
    chamada: 'O EPI é o certo para o agente do laudo?',
    rotulo: 'Conferir o EPI',
  },
  'uniforme-e-epi-qual-a-diferenca': {
    chamada: 'A roupa da equipe precisa de CA?',
    rotulo: 'Separar EPI e uniforme',
  },
  'ncm-da-botina-de-seguranca': {
    chamada: 'Precisa da NCM e do CA na proposta?',
    rotulo: 'Cotar com NCM',
  },
  'epi-no-esocial-o-que-entra-no-s-2240': {
    chamada: 'O CA do eSocial bate com o entregue?',
    rotulo: 'Pedir os CAs',
  },
  'trabalho-ao-sol-protetor-solar-e-epi': {
    chamada: 'Sua equipe trabalha ao sol o dia inteiro?',
    rotulo: 'Ver o EPI para o sol',
  },
  'epi-para-pintor-o-que-muda': {
    chamada: 'Que tinta a sua equipe usa?',
    rotulo: 'Escolher o filtro',
  },
  'epi-para-rocada-e-jardinagem': {
    chamada: 'Vai equipar a equipe de roçada?',
    rotulo: 'Montar o conjunto',
  },
  'fiscalizacao-de-epi-o-que-o-auditor-pede': {
    chamada: 'Precisa do CA de cada item na nota?',
    // A mensagem do artigo não pede orçamento: pede ajuda para deixar o EPI
    // em ordem com o CA na nota (QA de 31/12).
    rotulo: 'Deixar o EPI em ordem',
  },
  'capa-de-chuva-e-epi-trabalho-na-chuva': {
    chamada: 'Sua equipe trabalha na rua na quadra chuvosa?',
    rotulo: 'Escolher o calçado',
  },
  'epi-para-serigrafia-e-estamparia': {
    chamada: 'Que produtos a sua estamparia usa?',
    rotulo: 'Ver o EPI de cada etapa',
  },
  'ncm-dos-epi-luva-capacete-oculos-e-respirador': {
    chamada: 'Precisa da NCM e do CA de cada item?',
    rotulo: 'Pedir orçamento com CA',
  },
  'epi-para-motorista-de-caminhao': {
    chamada: 'Seus motoristas também carregam e descarregam?',
    rotulo: 'Montar o conjunto',
  },
  'epi-para-frentista-de-posto-de-combustivel': {
    chamada: 'Quem faz a descarga e a régua no seu posto?',
    rotulo: 'Montar o EPI do posto',
  },
  'epi-para-acougue-e-acougueiro': {
    chamada: 'Quantos ficam na desossa e na câmara?',
    rotulo: 'Montar a lista do açougue',
  },
  'epi-para-padaria-e-panificadora': {
    chamada: 'Quantos ficam no forno e no balcão?',
    rotulo: 'Montar a lista da padaria',
  },
  'sapato-para-garcom-bar-restaurante-e-barraca-de-praia': {
    chamada: 'Qual a cor do uniforme do salão?',
    rotulo: 'Escolher o sapato',
  },
  'sapato-para-servicos-gerais': {
    chamada: 'Alguma tarefa tem peso caindo no pé?',
    rotulo: 'Escolher o sapato',
  },
  'epi-para-mecanico-de-oficina': {
    chamada: 'Que serviços a sua oficina faz?',
    rotulo: 'Montar a lista da oficina',
  },
  'botina-bota-ou-sapato-de-seguranca': {
    chamada: 'Sabe o que pode entrar pelo pé na sua rotina?',
    rotulo: 'Fechar o formato',
  },
  'epi-pelo-menor-preco-onde-a-conta-nao-fecha': {
    chamada: 'Tem propostas com preços muito diferentes?',
    rotulo: 'Comparar na mesma base',
  },
}

/**
 * Frase por categoria de calçado e por parte do corpo.
 *
 * Aqui a derivação automática produziu frase torta — "proteção de respiração",
 * "proteção de corpo" — e a mesma frase para os três tipos de calçado. Onde o
 * português não colabora com o molde, o texto é escrito à mão. Derivar é bom
 * para nome próprio (cidade, profissão); é ruim para preposição.
 */
// Rótulos acertados com a mensagem que o botão manda (auditoria de 13/12):
// "Pedir orçamento" levava "gostaria de conhecer as opções", "Pedir uma
// proposta" levava "antes de pedir preço", "Conferir com o fabricante" abria o
// WhatsApp da Tower.
const POR_CALCADO: Record<string, { chamada: string; rotulo: string }> = {
  ocupacionais: {
    chamada: 'Quer ajuda para escolher um calçado ocupacional?',
    rotulo: 'Pedir orientação',
  },
  seguranca: {
    chamada: 'Precisa de calçado com biqueira para a sua equipe?',
    rotulo: 'Conhecer as opções',
  },
  antiderrapantes: {
    chamada: 'Quer escolher pelo piso onde a equipe trabalha?',
    rotulo: 'Pedir orientação',
  },
}

const POR_PROTECAO: Record<string, string> = {
  respiratoria: 'Não sabe qual máscara ou respirador usar?',
  maos: 'Não sabe qual luva serve para o seu risco?',
  auditiva: 'Precisa de proteção auditiva para o seu nível de ruído?',
  'olhos-e-face': 'Precisa proteger olhos ou rosto na sua atividade?',
  cabeca: 'Precisa de capacete para a sua equipe?',
  corpo: 'Precisa de vestimenta de proteção?',
}

/** Frase por setor — o vocabulário do comprador, não o do catálogo. */
const POR_SETOR: Record<string, string> = {
  alimentacao: 'Precisa de EPI para a sua equipe de cozinha?',
  saude: 'Vai padronizar o EPI da sua unidade?',
  industria: 'Precisa padronizar o EPI da sua operação?',
  construcao: 'Vai equipar uma equipe de obra?',
  'facilities-e-limpeza': 'Vai equipar a sua equipe de limpeza?',
}

export function barraDaRota(pathname: string): Barra | null {
  const rota = pathname.endsWith('/') ? pathname : `${pathname}/`
  if (SILENCIO.includes(rota)) return null

  const { contexto, mensagem } = destinoDaRota(rota)
  const base = { contexto, mensagem }

  // 1. Páginas singulares, escritas à mão.
  const singular = SINGULARES[rota]
  if (singular) return { ...singular, ...base }

  // 2. Cidade — contexto geográfico sem fingir presença física.
  const cidade = CIDADES.find((c) => rota === `/epi-por-cidade/${c.slug}/`)
  if (cidade) {
    return {
      chamada: `Precisa de EPI para uma equipe em ${cidade.nome}?`,
      rotulo: 'Solicitar atendimento',
      gatilho: 0.25,
      ...base,
    }
  }

  const estado = ESTADOS.find((e) => rota === `/epi-por-cidade/${e.slug}/`)
  if (estado) {
    return {
      chamada: `Precisa de EPI para uma equipe ${estado.uf === 'CE' ? 'no Ceará' : estado.uf === 'PI' ? 'no Piauí' : 'no Rio Grande do Norte'}?`,
      rotulo: 'Solicitar atendimento',
      gatilho: 0.25,
      ...base,
    }
  }

  // 3. Profissão — a pessoa, não a empresa. Tom mais próximo.
  const profissao = PROFISSOES.find((p) => rota === `/para-seu-trabalho/${p.slug}/`)
  if (profissao) {
    return {
      // Cozinha e enfermagem mandam mensagem só de calçado; a frase falava em
      // "EPI" (auditoria de 13/12 e 16/12). A frase acompanha a mensagem.
      // A profissão não traz mensagem própria, só o contexto: sem a mensagem
      // do contexto, o teste rodava sobre '' e a frase ficava sempre em "EPI"
      // (auditoria de 22/12).
      chamada: soCalcado(base.mensagem ?? mensagemDoContexto(base.contexto))
        ? `Quer ajuda para escolher o calçado de ${profissao.nome.toLowerCase()}?`
        : `Quer ajuda para escolher o EPI de ${profissao.nome.toLowerCase()}?`,
      rotulo: 'Perguntar no WhatsApp',
      gatilho: 0.3,
      ...base,
    }
  }

  // 4. Setor — quem lê é quem compra para a equipe.
  const setor = SETORES.find((s) => rota === `/empresas/${s.slug}/`)
  if (setor) {
    return {
      chamada: POR_SETOR[setor.slug] ?? `Vai equipar uma equipe de ${setor.nome.toLowerCase()}?`,
      rotulo: 'Solicitar atendimento',
      gatilho: 0.2,
      ...base,
    }
  }

  // 5. Artigo — continua o problema do texto.
  const artigo = ARTIGOS.find((a) => rota === `/conhecimento/${a.slug}/`)
  if (artigo) {
    const copy = POR_ARTIGO[artigo.slug]
    return {
      chamada: copy?.chamada ?? 'Ficou com dúvida sobre o que leu?',
      rotulo: copy?.rotulo ?? 'Perguntar no WhatsApp',
      // Artigo é o gatilho mais tardio do site: metade do texto.
      gatilho: 0.5,
      ...base,
    }
  }

  // 6. Categoria de calçado.
  const calcado = CALCADOS.find((c) => rota === `/calcados/${c.slug}/`)
  if (calcado) {
    const copy = POR_CALCADO[calcado.slug]
    return {
      chamada: copy?.chamada ?? `Quer ajuda para escolher entre os modelos de ${calcado.nome.toLowerCase()}?`,
      rotulo: copy?.rotulo ?? 'Pedir orientação',
      gatilho: 0.25,
      ...base,
    }
  }

  // 7. Parte do corpo.
  const protecao = PROTECOES.find((p) => rota === `/protecao/${p.slug}/`)
  if (protecao) {
    return {
      chamada: POR_PROTECAO[protecao.slug] ?? `Quer ajuda para escolher proteção para ${protecao.parte.toLowerCase()}?`,
      rotulo: 'Perguntar no WhatsApp',
      gatilho: 0.3,
      ...base,
    }
  }

  // 8. Padrão inteligente.
  return { ...PADRAO, ...base }
}

function soCalcado(mensagem: string): boolean {
  return /calçado/i.test(mensagem) && !/\bEPI\b/.test(mensagem)
}
