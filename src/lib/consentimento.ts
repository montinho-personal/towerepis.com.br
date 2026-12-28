/**
 * Consentimento de medição.
 *
 * A DECISÃO QUE GOVERNA ESTE ARQUIVO: nada do Google é carregado antes de a
 * pessoa aceitar. Nem o gtag.js, nem um ping sem cookie.
 *
 * O Consent Mode v2 permite carregar o gtag.js com armazenamento negado e
 * ainda assim mandar sinal para o Google modelar a parte do tráfego que não
 * aceitou. É um caminho legítimo e é o que a maioria dos sites faz. Aqui não
 * serve: a política de cookies afirma, com medição publicada, que o site não
 * contata host de terceiro, e um ping para googletagmanager.com antes de
 * qualquer escolha tornaria essa frase falsa para quem ainda não escolheu.
 * O custo é real e está declarado na política — sem modelagem, o GA4 enxerga
 * só quem aceitou.
 *
 * Os padrões negados abaixo continuam sendo enviados antes do gtag.js mesmo
 * assim. Hoje são redundantes, porque nada carrega sem aceite; existem para o
 * dia em que alguém acrescentar remarketing e esquecer desta linha.
 *
 * O REGISTRO FICA NO NAVEGADOR. Guardar a escolha é a única gravação que este
 * site faz, e ela existe justamente para respeitar a escolha — reperguntar a
 * cada página seria pior para quem recusou. É localStorage de primeira parte,
 * não é cookie, não identifica ninguém e está descrito em
 * /politica-de-cookies/.
 *
 * LIMITE HONESTO: localStorage é prova fraca de consentimento. Ele vive no
 * navegador da pessoa, ela pode apagar, e a Tower não tem cópia. Para um site
 * estático sem servidor de aplicação é o que existe; se um dia a Tower
 * precisar comprovar consentimento a um titular ou à ANPD, isto não basta e
 * vai exigir um registro do lado do servidor.
 */

/**
 * O identificador do GA4, vindo de `NEXT_PUBLIC_GA_ID`, inlinado no build.
 *
 * Sem ele configurado NADA disto existe: não carrega script, não grava nada e
 * o banner não aparece. É proposital — assim o site em desenvolvimento e as
 * prévias de deploy não sujam a propriedade, e o dia em que a variável for
 * removida o site volta sozinho ao estado de zero cookie.
 */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? ''
export const MEDICAO_CONFIGURADA = /^G-[A-Z0-9]{4,}$/.test(GA_ID)

export type Estado = 'aceito' | 'recusado'

/** Sobe quando a finalidade muda. Versão nova reabre a pergunta. */
export const VERSAO = 1

const CHAVE = 'tower-consentimento'
const EVENTO = 'tower:consentimento'

type Registro = { estado: Estado; versao: number; em: string }

// Escolha desta navegação, para quando o armazenamento está bloqueado: o
// banner aceitava, a medição ligava, e a política dizia "você ainda não
// respondeu" (QA de 07/12). Vale só até recarregar, como já era.
let memoria: Estado | null | undefined
let gravacaoFalhou = false

/**
 * `null` significa "ainda não escolheu" — que é diferente de "recusou".
 * Enquanto for null o banner aparece e nada de medição carrega.
 */
export function lerConsentimento(): Estado | null {
  if (typeof window === 'undefined') return null
  try {
    const bruto = window.localStorage.getItem(CHAVE)
    // Chave ausente com o armazenamento funcionando é "não respondeu": a
    // memória só vale quando gravar falhou. Antes, apagar a resposta em outra
    // aba religava o GA4 na aba que tinha aceitado (QA de 10/12).
    if (!bruto) return gravacaoFalhou ? (memoria ?? null) : null
    const r = JSON.parse(bruto) as Registro
    // Registro de versão antiga vale como não respondido: se a finalidade
    // mudou, o consentimento anterior não cobre a finalidade nova.
    if (r.versao !== VERSAO) return null
    return r.estado === 'aceito' || r.estado === 'recusado' ? r.estado : null
  } catch {
    // Navegador com armazenamento bloqueado cai aqui. O site funciona: vale
    // a escolha feita nesta navegação, ou "não respondido".
    return memoria ?? null
  }
}

export function gravarConsentimento(estado: Estado) {
  if (typeof window === 'undefined') return
  memoria = estado
  try {
    const r: Registro = { estado, versao: VERSAO, em: new Date().toISOString() }
    window.localStorage.setItem(CHAVE, JSON.stringify(r))
    gravacaoFalhou = false
  } catch {
    gravacaoFalhou = true
    // Com a cota cheia, o registro antigo ficava: recusar mantinha "aceito"
    // gravado e o GA4 voltava no próximo carregamento (QA de 13/12). Apagar
    // funciona mesmo sem espaço; sem registro vale a memória, e o banner volta
    // na próxima carga.
    try {
      window.localStorage.removeItem(CHAVE)
    } catch {
      /* armazenamento bloqueado: não há registro a apagar */
    }
    // Sem registro, o evento `storage` não dispara e a outra aba seguia
    // medindo depois da recusa (QA de 16/12). O canal avisa as outras abas.
    avisarOutrasAbas(estado)
    // Sem conseguir gravar, a escolha vale para esta navegação e o banner
    // volta no próximo carregamento. Preferível a quebrar a página.
  }
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: estado }))
}

/**
 * Apagar é diferente de recusar: volta ao estado de quem nunca respondeu, e o
 * banner reaparece. É o que a política chama de "mudar de ideia".
 */
export function limparConsentimento() {
  if (typeof window === 'undefined') return
  memoria = null
  try {
    window.localStorage.removeItem(CHAVE)
  } catch {
    /* nada a fazer */
  }
  // Com o armazenamento bloqueado ou cheio não há registro a apagar, o evento
  // `storage` não dispara e a outra aba, que vivia da memória, seguia medindo
  // depois de "Apagar minha resposta" (QA de 22/12). O canal avisa também.
  if (gravacaoFalhou) avisarOutrasAbas(null)
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: null }))
}

const CANAL = 'tower-consentimento'
// O canal entrega a mensagem também aos ouvintes desta mesma aba: o eco
// chegava depois de o banner fechar e o controle da política anunciava por
// cima do banner (QA de 22/12). Cada aba assina o que manda e ignora o seu.
const ESTA_ABA = Math.random().toString(36).slice(2)
let canalEm = 0
function avisarOutrasAbas(estado: Estado | null) {
  try {
    const c = new BroadcastChannel(CANAL)
    c.postMessage({ estado, aba: ESTA_ABA })
    c.close()
  } catch {
    /* navegador sem BroadcastChannel */
  }
}

// O segundo argumento diz se a mudança veio de outra aba (canal ou storage).
// Sem ele, o banner aberto tratava a resposta dada no controle da própria
// página como "de outra aba" e anunciava duas vezes (QA de 25/12).
export function ouvirConsentimento(fn: (estado: Estado | null, deOutraAba: boolean) => void) {
  const aoMudar = (e: Event) => fn((e as CustomEvent).detail as Estado | null, false)
  window.addEventListener(EVENTO, aoMudar)
  // Escolha de outra aba que não conseguiu gravar: vale aqui também, só na
  // memória, como lá.
  let canal: BroadcastChannel | null = null
  try {
    canal = new BroadcastChannel(CANAL)
    canal.onmessage = (m) => {
      const d = m.data as { estado?: unknown; aba?: unknown } | null
      if (!d || d.aba === ESTA_ABA) return
      if (d.estado !== 'aceito' && d.estado !== 'recusado' && d.estado !== null) return
      memoria = d.estado
      gravacaoFalhou = true
      canalEm = Date.now()
      fn(d.estado, true)
    }
  } catch {
    canal = null
  }
  // Outra aba decidiu: respeita a decisão sem esperar recarregar.
  let remocao = 0
  const aoStorage = (e: StorageEvent) => {
    // Com a cota cheia, recusar na outra aba manda o canal ("recusado") e
    // apaga o registro (evento storage). Se o canal chegava primeiro, o storage
    // zerava a memória e o banner voltava a perguntar (11 de 46, QA de 25/12):
    // a remoção logo depois do canal é a mesma decisão, já entregue por ele.
    if (e.key === CHAVE && e.newValue === null && Date.now() - canalEm < 1000) return
    if (e.key !== CHAVE) return
    // A remoção também chegava ANTES do canal (6 de 28): valia como "não
    // respondeu", o banner abria e fechava em 2 a 13 ms e roubava o foco
    // (QA de 28/12). Remoção espera 150 ms; se o canal chegar, ele decide.
    if (e.newValue === null) {
      window.clearTimeout(remocao)
      const pedidoEm = Date.now()
      remocao = window.setTimeout(() => {
        if (canalEm >= pedidoEm) return
        memoria = undefined
        fn(lerConsentimento(), true)
      }, 150)
      return
    }
    // Outra aba mudou: a escolha guardada nesta aba não vale mais.
    memoria = undefined
    fn(lerConsentimento(), true)
  }
  window.addEventListener('storage', aoStorage)
  return () => {
    window.removeEventListener(EVENTO, aoMudar)
    window.removeEventListener('storage', aoStorage)
    window.clearTimeout(remocao)
    canal?.close()
  }
}

/**
 * Padrões do Consent Mode v2, todos negados. Roda antes de qualquer script do
 * Google. O site não faz publicidade, então os três `ad_*` ficam negados para
 * sempre — só `analytics_storage` muda com o aceite.
 */
export function padroesNegados() {
  if (typeof window === 'undefined') return
  window.dataLayer = window.dataLayer || []
  window.gtag =
    window.gtag ||
    function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments)
    }
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  })
}
