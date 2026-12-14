import { useState } from 'react'
import { ScanLine } from 'lucide-react'
import type { Animal } from '../lib/db'
import { pedirIA, prepararFoto } from '../lib/ia'
import { useSessao, useTabela } from '../lib/sessao'
import { avisar, BotaoFoto } from '../ui'

/** Busca por brinco visual, nome ou número do brinco eletrônico (o bastão digita aqui). */
export function casaBusca(a: Animal, q: string) {
  return a.brinco.toLowerCase().includes(q) || (a.nome ?? '').toLowerCase().includes(q) || (a.brinco_eletronico ?? '').includes(q)
}

/** Fotografa o brinco e devolve o número lido pela IA. */
export function LerBrinco({ aoLer }: { aoLer: (texto: string) => void }) {
  const { fazenda } = useSessao()
  const animais = useTabela('animais')
  const [ocupado, setOcupado] = useState(false)
  async function ler(arquivo: File) {
    setOcupado(true)
    try {
      const foto = await prepararFoto(arquivo, 1024)
      const r = await pedirIA('ler_brinco', foto.base64, fazenda!.id)
      const lidos = r.numeros.map((n) => n.trim()).filter(Boolean)
      if (!lidos.length) return avisar(r.observacao || 'Nenhum número legível na foto.', true)
      const conhecido = lidos.find((n) => animais.some((a) => a.brinco.toLowerCase() === n.toLowerCase() || a.brinco_eletronico === n))
      aoLer(conhecido ?? lidos[0])
    } catch (e) {
      avisar((e as Error).message, true)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <BotaoFoto rotulo="Ler brinco com a câmera" ocupado={ocupado} aoEscolher={ler} className="h-14 w-14 shrink-0 rounded-xl border-2 border-tinta bg-lima text-mata-escura">
      <ScanLine size={28} strokeWidth={2.4} />
    </BotaoFoto>
  )
}
