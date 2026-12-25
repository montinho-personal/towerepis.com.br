'use client'

import { useEffect, useRef, useState } from 'react'
import {
  MEDICAO_CONFIGURADA,
  gravarConsentimento,
  lerConsentimento,
  limparConsentimento,
  ouvirConsentimento,
  type Estado,
} from '@/lib/consentimento'

/**
 * Mudar de ideia, dentro da política de cookies.
 *
 * Retirar o consentimento tem de ser tão fácil quanto dar — e "tão fácil"
 * quer dizer no mesmo lugar onde a pessoa foi procurar a informação, não num
 * e-mail que alguém responde em três dias.
 *
 * Mostra o estado atual em texto, porque "você aceitou em tal data" é o que a
 * pessoa veio conferir. Recusar aqui apaga o cookie do GA4 na hora, sem
 * esperar recarregar: consentimento retirado que só vale na próxima visita
 * não é consentimento retirado.
 */
function textoDoEstado(estado: Estado | null) {
  return estado === 'aceito'
    ? 'Você aceitou a medição de audiência. O Google Analytics está ativo neste navegador.'
    : estado === 'recusado'
      ? 'Você recusou a medição de audiência. A medição está desligada, e a partir do próximo carregamento nada do Google é baixado neste navegador.'
      : 'Você ainda não respondeu. Enquanto isso, a medição fica desligada.'
}

export function ControleConsentimento() {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [montou, setMontou] = useState(false)

  // O texto do estado não é região viva: ele mudava de vazio para o estado
  // gravado logo depois de carregar e era anunciado a cada visita (QA de
  // 07/12). Só as mudanças feitas aqui ou em outra aba vão para o anúncio.
  const [anuncio, setAnuncio] = useState('')
  // Respondido pelo banner, o banner já anuncia a resposta: as duas regiões
  // falavam ao mesmo tempo (QA de 13/12). Aqui só anuncia o que foi feito
  // neste controle ou em outra aba.
  const proprio = useRef(false)
  const recusarRef = useRef<HTMLButtonElement>(null)
  // Enter segurado ou repetido em "Apagar" passava para "Recusar", que recebe
  // o foco, e gravava uma recusa (QA de 16/12): 600 ms sem aceitar outra ação.
  const travaAte = useRef(0)
  const travado = () => Date.now() < travaAte.current
  const travar = () => {
    travaAte.current = Date.now() + 600
  }
  const semRepetir = (e: React.KeyboardEvent) => {
    if (e.repeat) e.preventDefault()
  }
  useEffect(() => {
    setEstado(lerConsentimento())
    setMontou(true)
    return ouvirConsentimento((e) => {
      setEstado(e)
      const bannerAberto = !!document.querySelector('[aria-labelledby="consentimento-titulo"]')
      if (proprio.current || !bannerAberto) setAnuncio(textoDoEstado(e))
      // Respondido pelo banner, a frase anterior ficava na região e o cursor
      // virtual lia "ainda não respondeu" logo abaixo de "Você aceitou" (QA de
      // 19/12): a região se esvazia.
      else setAnuncio('')
      proprio.current = false
    })
  }, [])

  function recusar() {
    proprio.current = true
    gravarConsentimento('recusado')
    apagarCookiesDoGa()
  }

  if (!MEDICAO_CONFIGURADA) {
    return (
      <div className="border-l-[3px] border-rule-strong bg-paper-2 p-5">
        <p className="text-[0.95rem]">
          Não há medição ativa neste site hoje, então não existe consentimento a dar
          nem a retirar. Se isso mudar, o controle aparece aqui e o banner pergunta
          antes.
        </p>
      </div>
    )
  }

  return (
    <div className="hyphens-auto border-l-[3px] border-tower-red bg-paper-2 p-[min(1.25rem,4vw)]">
      <p className="eyebrow eyebrow-red">Sua escolha</p>
      <p className="mt-3 text-[0.95rem] leading-relaxed">
        {/* Antes de hidratar não dá para saber, e chutar seria pior. */}
        {montou ? textoDoEstado(estado) : ''}
      </p>
      <p role="status" className="sr-only">{anuncio}</p>

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          ref={recusarRef}
          type="button"
          onKeyDown={semRepetir}
          onClick={() => {
            if (!montou || estado === 'recusado' || travado()) return
            travar()
            recusar()
          }}
          aria-disabled={!montou || estado === 'recusado'}
          className="btn btn-ghost aria-disabled:cursor-default aria-disabled:opacity-45"
        >
          Recusar a medição
        </button>
        <button
          type="button"
          onKeyDown={semRepetir}
          onClick={() => {
            if (!montou || estado === 'aceito' || travado()) return
            travar()
            proprio.current = true
            gravarConsentimento('aceito')
          }}
          aria-disabled={!montou || estado === 'aceito'}
          className="btn btn-ghost aria-disabled:cursor-default aria-disabled:opacity-45"
        >
          Aceitar a medição
        </button>
        {montou && estado !== null && (
          <button
            type="button"
            onKeyDown={semRepetir}
            onClick={() => {
              if (travado()) return
              travar()
              // O botão some com o foco; o foco caía no <body> e o banner, que
              // volta, o puxava para si (QA de 13/12). Fica no controle.
              recusarRef.current?.focus({ preventScroll: true })
              // Depois de o banner voltar e reservar o espaço embaixo: o botão
              // ficava 50 px acima da tela no iPhone a 200% (QA de 16/12).
              // 'start', não 'center': com texto ampliado o centro da tela ficava sob o
              // banner que volta, e sobravam 0 a 1 px do botão (QA de 25/12).
              window.setTimeout(() => recusarRef.current?.scrollIntoView({ block: 'start' }), 150)
              proprio.current = true
              limparConsentimento()
              apagarCookiesDoGa()
            }}
            className="btn btn-ghost"
          >
            Apagar minha resposta
          </button>
        )}
      </div>

      <p className="mt-4 text-sm leading-relaxed text-ink-3">
        Recusar depois de ter aceitado apaga aqui os cookies do Google que este site
        conseguir alcançar. O que o Google já coletou enquanto o consentimento estava
        ativo continua com ele — para apagar isso, o caminho é o pedido de exclusão
        descrito na política de privacidade.
      </p>
    </div>
  )
}

/**
 * Apaga os cookies do GA4 pelo nome, no domínio do site e no domínio-pai.
 *
 * Só alcança cookie de primeira parte sem HttpOnly — que é o caso do `_ga` e
 * do `_ga_<id>`. É por isso que o texto acima não promete apagar tudo: um
 * componente de front-end não tem como alcançar o que está do lado do Google,
 * e prometer que tem seria a mentira mais fácil de escrever aqui.
 */
export function apagarCookiesDoGa() {
  if (typeof document === 'undefined') return
  const dominios = [location.hostname, `.${location.hostname}`]
  // Todos os domínios-pai com pelo menos dois rótulos. Antes só entravam os
  // dois últimos, e em www.towerepis.com.br isso dava ".com.br", sufixo
  // público: o _ga de ".towerepis.com.br" nunca saía (QA de 22/12). O
  // navegador ignora a tentativa num sufixo público, então ela é inofensiva.
  const partes = location.hostname.split('.')
  for (let i = 1; i < partes.length - 1; i++) dominios.push(`.${partes.slice(i).join('.')}`)

  for (const bruto of document.cookie.split(';')) {
    const nome = bruto.split('=')[0]?.trim()
    if (!nome || !/^_ga/.test(nome)) continue
    for (const d of dominios) {
      document.cookie = `${nome}=; path=/; domain=${d}; expires=Thu, 01 Jan 1970 00:00:00 GMT`
    }
    document.cookie = `${nome}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`
  }
}
