import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { alterar, db, type Animal } from './db'
import { supabase } from './supabase'

export type FotoPronta = { blob: Blob; base64: string }

/** Reduz a foto da câmera (lado maior até `max` px, JPEG) para enviar e guardar. */
export async function prepararFoto(arquivo: File, max = 1280): Promise<FotoPronta> {
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
  const escala = Math.min(1, max / Math.max(bitmap.width, bitmap.height))
  const tela = document.createElement('canvas')
  tela.width = Math.round(bitmap.width * escala)
  tela.height = Math.round(bitmap.height * escala)
  tela.getContext('2d')!.drawImage(bitmap, 0, 0, tela.width, tela.height)
  bitmap.close()
  const blob = await new Promise<Blob>((ok, erro) => tela.toBlob((b) => (b ? ok(b) : erro(new Error('Não foi possível ler a foto.'))), 'image/jpeg', 0.82))
  const base64 = tela.toDataURL('image/jpeg', 0.82).split(',')[1]
  return { blob, base64 }
}

export type LeituraBrinco = { numeros: string[]; observacao: string }
export type LeituraMedicamento = {
  legivel: boolean
  produto: string
  tipo: 'vacina' | 'vermifugo' | 'tratamento' | 'exame'
  fabricante: string
  principio_ativo: string
  lote_fabricacao: string
  validade: string
  quantidade: number
  unidade: string
  dose_padrao: string
  carencia_leite_dias: number
  carencia_abate_dias: number
}
export type LeituraPeso = {
  animal_visivel: boolean
  peso_kg: number
  peso_min: number
  peso_max: number
  confianca: 'baixa' | 'media' | 'alta'
  escore_corporal: number
  observacao: string
}
type Respostas = { ler_brinco: LeituraBrinco; ler_medicamento: LeituraMedicamento; estimar_peso: LeituraPeso }

/** Envia a foto para a função de IA no Supabase. Precisa de conta e de sinal. */
export async function pedirIA<A extends keyof Respostas>(acao: A, base64: string, fazenda_id: string, contexto?: object): Promise<Respostas[A]> {
  if (!supabase) throw new Error('A leitura por câmera precisa do app conectado à nuvem.')
  if (!navigator.onLine) throw new Error('Sem sinal. A leitura por câmera precisa de internet.')
  const { data, error } = await supabase.functions.invoke('ia', { body: { acao, imagem: base64, fazenda_id, contexto } })
  if (error) {
    const resposta = (error as { context?: Response }).context
    const corpo = resposta && typeof resposta.json === 'function' ? await resposta.json().catch(() => null) : null
    throw new Error(corpo?.erro ?? 'Não foi possível falar com a IA agora.')
  }
  return data as Respostas[A]
}

// ------------------------------------------------------------ foto do animal
export async function guardarFoto(animal: Animal, blob: Blob) {
  const path = `${animal.fazenda_id}/${animal.id}-${Date.now()}.jpg`
  await db.fotos.put({ id: animal.id, fazenda_id: animal.fazenda_id, blob, path, pendente: supabase ? 1 : 0 })
  await alterar('animais', animal.id, { foto_path: path })
}

/** URL da foto do animal: usa a cópia do aparelho e baixa da nuvem quando falta. */
export function useFoto(animal?: Animal) {
  const local = useLiveQuery(async () => (animal ? { reg: await db.fotos.get(animal.id) } : undefined), [animal?.id])
  const [url, setUrl] = useState<string>()
  const blob = local?.reg?.blob
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  const path = animal?.foto_path
  useEffect(() => {
    if (!animal || !path || !local || !supabase || !navigator.onLine) return
    if (local.reg?.path === path || local.reg?.pendente) return
    let vivo = true
    void supabase.storage.from('fotos').download(path).then(({ data }) => {
      if (data && vivo) void db.fotos.put({ id: animal.id, fazenda_id: animal.fazenda_id, blob: data, path, pendente: 0 })
    })
    return () => {
      vivo = false
    }
  }, [animal?.id, path, local])
  return url
}
