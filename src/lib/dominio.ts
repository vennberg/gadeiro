import type { Animal, Estimativa, ItemEstoque, MovEstoque, Pesagem, Protocolo, Reproducao, Sanidade } from './db'

// ------------------------------------------------------------------ datas
export function isoLocal(d: Date) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const hoje = () => isoLocal(new Date())
export function somaDias(iso: string, n: number) {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return isoLocal(d)
}
/** a − b, em dias */
export function difDias(a: string, b: string) {
  return Math.round((Date.parse(a + 'T12:00:00') - Date.parse(b + 'T12:00:00')) / 86400000)
}
export const fmtData = (iso?: string | null) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—')
export const fmtDiaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

export function idade(nasc?: string | null, ref = hoje()) {
  if (!nasc) return ''
  const dias = difDias(ref, nasc)
  if (dias < 0) return ''
  if (dias < 60) return `${dias} dias`
  const meses = Math.floor(dias / 30.44)
  if (meses < 24) return `${meses} meses`
  const anos = Math.floor(meses / 12)
  const resto = meses % 12
  return resto ? `${anos}a ${resto}m` : `${anos} anos`
}

// ---------------------------------------------------------------- números
export function num(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(v.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
export const fmtNum = (n: number, casas = 0) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
export const fmtReais = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function agrupar<T, K extends string>(lista: T[], chave: (t: T) => K | null | undefined) {
  const m = new Map<K, T[]>()
  for (const item of lista) {
    const k = chave(item)
    if (k == null) continue
    const g = m.get(k)
    if (g) g.push(item)
    else m.set(k, [item])
  }
  return m
}
const porData = <T extends { data: string }>(a: T, b: T) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0)

// ----------------------------------------------------------------- rebanho
export const CATEGORIAS: Record<'M' | 'F', string[]> = {
  F: ['Bezerra', 'Novilha', 'Vaca'],
  M: ['Bezerro', 'Garrote', 'Boi', 'Touro'],
}
export function categoriaPorIdade(sexo: 'M' | 'F', nasc?: string | null) {
  if (!nasc) return sexo === 'F' ? 'Vaca' : 'Boi'
  const meses = difDias(hoje(), nasc) / 30.44
  if (sexo === 'F') return meses < 12 ? 'Bezerra' : meses < 30 ? 'Novilha' : 'Vaca'
  return meses < 12 ? 'Bezerro' : meses < 24 ? 'Garrote' : 'Boi'
}
export const RACAS = [
  'Nelore', 'Angus', 'Brahman', 'Brangus', 'Senepol', 'Tabapuã', 'Guzerá', 'Gir', 'Girolando', 'Holandesa', 'Jersey', 'Pardo-Suíço', 'Mestiço',
]
export const nomeAnimal = (a?: Animal | null) => (a ? (a.nome ? `${a.brinco} · ${a.nome}` : a.brinco) : '—')

// -------------------------------------------------------------------- peso
/** Arrobas de carcaça estimadas a partir do peso vivo (rendimento de 50%: 30 kg vivos = 1 @). */
export const arrobas = (kg: number) => kg / 30
export const KG_UA = 450

export type ResumoPeso = { ultimo?: Pesagem; anterior?: Pesagem; gmd?: number; gmdTotal?: number }
export function resumoPeso(pesagens: Pesagem[]): ResumoPeso {
  const p = [...pesagens].sort(porData)
  const ultimo = p[p.length - 1]
  const anterior = p[p.length - 2]
  const ganho = (a?: Pesagem, b?: Pesagem) => {
    if (!a || !b) return undefined
    const dias = difDias(b.data, a.data)
    return dias > 0 ? (b.peso_kg - a.peso_kg) / dias : undefined
  }
  return { ultimo, anterior, gmd: ganho(anterior, ultimo), gmdTotal: p.length > 2 ? ganho(p[0], ultimo) : undefined }
}

// -------------------------------------------------------------- reprodução
export const GESTACAO_DIAS = 283
export const DIAS_PARA_DIAGNOSTICO = 30
export const DIAS_SECAGEM_ANTES_PARTO = 60
export const DIAS_ESPERA_POS_PARTO = 45

export type Repro = {
  estado: 'vazia' | 'coberta' | 'prenhe'
  cobertura?: Reproducao
  previsaoParto?: string
  lactacao: boolean
  ultimoParto?: string
  partos: number
}
export function situacaoRepro(eventos: Reproducao[]): Repro {
  const r: Repro = { estado: 'vazia', lactacao: false, partos: 0 }
  for (const e of [...eventos].sort(porData)) {
    switch (e.tipo) {
      case 'inseminacao':
      case 'monta':
        r.estado = 'coberta'
        r.cobertura = e
        r.previsaoParto = undefined
        break
      case 'diagnostico':
        if (e.resultado === 'prenhe') {
          r.estado = 'prenhe'
          r.previsaoParto = somaDias(r.cobertura?.data ?? e.data, GESTACAO_DIAS)
        } else if (e.resultado === 'vazia') {
          r.estado = 'vazia'
          r.cobertura = undefined
          r.previsaoParto = undefined
        }
        break
      case 'parto':
        r.estado = 'vazia'
        r.cobertura = undefined
        r.previsaoParto = undefined
        r.lactacao = true
        r.ultimoParto = e.data
        r.partos++
        break
      case 'aborto':
        r.estado = 'vazia'
        r.cobertura = undefined
        r.previsaoParto = undefined
        break
      case 'secagem':
        r.lactacao = false
        break
    }
  }
  return r
}
export const ROTULO_REPRO: Record<Repro['estado'], string> = { vazia: 'Vazia', coberta: 'Coberta', prenhe: 'Prenhe' }
export const ROTULO_EVENTO_REPRO: Record<Reproducao['tipo'], string> = {
  cio: 'Cio',
  inseminacao: 'Inseminação',
  monta: 'Monta natural',
  diagnostico: 'Diagnóstico',
  parto: 'Parto',
  aborto: 'Aborto',
  secagem: 'Secagem',
}

// ---------------------------------------------------------------- sanidade
export const ROTULO_SANIDADE: Record<Sanidade['tipo'], string> = {
  vacina: 'Vacina',
  vermifugo: 'Vermífugo',
  tratamento: 'Tratamento',
  exame: 'Exame',
}
export const PRODUTOS: Record<Sanidade['tipo'], string[]> = {
  vacina: ['Febre aftosa', 'Brucelose (B19)', 'Raiva', 'Clostridioses', 'IBR / BVD', 'Leptospirose', 'Botulismo', 'Carbúnculo'],
  vermifugo: ['Ivermectina', 'Doramectina', 'Albendazol', 'Levamisol', 'Moxidectina', 'Carrapaticida'],
  tratamento: ['Antibiótico', 'Anti-inflamatório', 'Mastite', 'Casco', 'Tristeza parasitária', 'Diarreia'],
  exame: ['Brucelose', 'Tuberculose', 'Andrológico', 'Ultrassom'],
}

export type Carencia = { leite?: string; abate?: string }
/** Datas até quando o animal está bloqueado para leite e para abate. */
export function carencia(eventos: Sanidade[], ref = hoje()): Carencia {
  const c: Carencia = {}
  for (const e of eventos) {
    if (e.carencia_leite_dias) {
      const ate = somaDias(e.data, e.carencia_leite_dias)
      if (ate >= ref && (!c.leite || ate > c.leite)) c.leite = ate
    }
    if (e.carencia_abate_dias) {
      const ate = somaDias(e.data, e.carencia_abate_dias)
      if (ate >= ref && (!c.abate || ate > c.abate)) c.abate = ate
    }
  }
  return c
}

// ------------------------------------------------------------------ alertas
export type Urgencia = 'atrasado' | 'hoje' | 'breve' | 'info'
export type Alerta = {
  chave: string
  grupo: 'Sanidade' | 'Reprodução' | 'Carência' | 'IATF' | 'Estoque'
  urgencia: Urgencia
  titulo: string
  detalhe: string
  data: string
  animalIds: string[]
  /** rota de lançamento que resolve o alerta */
  acao?: string
}
const urgenciaDe = (data: string, ref: string): Urgencia => (data < ref ? 'atrasado' : data === ref ? 'hoje' : 'breve')
const prazo = (data: string, ref: string) => {
  const d = difDias(data, ref)
  if (d < 0) return `${-d} ${d === -1 ? 'dia' : 'dias'} de atraso`
  if (d === 0) return 'hoje'
  if (d === 1) return 'amanhã'
  return `em ${d} dias (${fmtDiaMes(data)})`
}

export function montarAlertas(
  dados: { animais: Animal[]; sanidade: Sanidade[]; reproducao: Reproducao[]; protocolos?: Protocolo[]; estoque?: ItemEstoque[]; movimentos?: MovEstoque[] },
  ref = hoje(),
  horizonte = 7,
): Alerta[] {
  const ativos = new Map(dados.animais.filter((a) => a.status === 'ativo').map((a) => [a.id, a]))
  const alertas: Alerta[] = []
  const limite = somaDias(ref, horizonte)

  // Reforços de vacina/vermífugo: vale a última aplicação de cada produto por animal.
  const ultimas = new Map<string, Sanidade>()
  for (const e of dados.sanidade) {
    if (!ativos.has(e.animal_id)) continue
    const k = `${e.animal_id}|${e.tipo}|${e.produto.trim().toLowerCase()}`
    const u = ultimas.get(k)
    if (!u || e.data > u.data) ultimas.set(k, e)
  }
  const vencendo = agrupar(
    [...ultimas.values()].filter((e) => e.proxima_data && e.proxima_data <= limite),
    (e) => `${e.tipo}|${e.produto.trim()}|${e.proxima_data}`,
  )
  for (const [k, lista] of vencendo) {
    const e = lista[0]
    const ids = lista.map((x) => x.animal_id)
    alertas.push({
      chave: `san|${k}`,
      grupo: 'Sanidade',
      urgencia: urgenciaDe(e.proxima_data!, ref),
      titulo: `${e.produto} — ${ids.length === 1 ? nomeAnimal(ativos.get(ids[0])) : `${ids.length} animais`}`,
      detalhe: `${ROTULO_SANIDADE[e.tipo]} · ${prazo(e.proxima_data!, ref)}`,
      data: e.proxima_data!,
      animalIds: ids,
      acao: `/lancar/sanidade?tipo=${e.tipo}&produto=${encodeURIComponent(e.produto)}&animais=${ids.join(',')}`,
    })
  }

  // Carências em aberto
  for (const [id, lista] of agrupar(dados.sanidade, (e) => e.animal_id)) {
    const a = ativos.get(id)
    if (!a) continue
    const c = carencia(lista, ref)
    if (!c.leite && !c.abate) continue
    const partes = [c.leite && `leite até ${fmtDiaMes(c.leite)}`, c.abate && `abate até ${fmtDiaMes(c.abate)}`].filter(Boolean)
    alertas.push({
      chave: `car|${id}`,
      grupo: 'Carência',
      urgencia: 'info',
      titulo: `${nomeAnimal(a)} em carência`,
      detalhe: `Bloqueado: ${partes.join(' · ')}`,
      data: c.leite ?? c.abate!,
      animalIds: [id],
    })
  }

  // Reprodução
  const repro = agrupar(dados.reproducao, (e) => e.animal_id)
  for (const a of ativos.values()) {
    if (a.sexo !== 'F') continue
    const r = situacaoRepro(repro.get(a.id) ?? [])
    const nome = nomeAnimal(a)
    if (r.estado === 'coberta' && r.cobertura) {
      const dias = difDias(ref, r.cobertura.data)
      const dg = somaDias(r.cobertura.data, DIAS_PARA_DIAGNOSTICO)
      if (dias >= 18 && dias <= 24) {
        alertas.push({
          chave: `cio|${a.id}`, grupo: 'Reprodução', urgencia: 'hoje',
          titulo: `${nome} — observar retorno de cio`,
          detalhe: `Coberta há ${dias} dias`, data: ref, animalIds: [a.id],
        })
      }
      if (dg <= limite) {
        alertas.push({
          chave: `dg|${a.id}`, grupo: 'Reprodução', urgencia: urgenciaDe(dg, ref),
          titulo: `${nome} — diagnóstico de prenhez`,
          detalhe: `Coberta em ${fmtDiaMes(r.cobertura.data)} · ${prazo(dg, ref)}`, data: dg, animalIds: [a.id],
          acao: `/lancar/reproducao?tipo=diagnostico&animais=${a.id}`,
        })
      }
    }
    if (r.estado === 'prenhe' && r.previsaoParto) {
      if (r.previsaoParto <= somaDias(ref, 21)) {
        alertas.push({
          chave: `parto|${a.id}`, grupo: 'Reprodução', urgencia: urgenciaDe(r.previsaoParto, ref),
          titulo: `${nome} — parto previsto`,
          detalhe: `Previsão: ${prazo(r.previsaoParto, ref)}`, data: r.previsaoParto, animalIds: [a.id],
          acao: `/lancar/reproducao?tipo=parto&animais=${a.id}`,
        })
      }
      const secar = somaDias(r.previsaoParto, -DIAS_SECAGEM_ANTES_PARTO)
      if (r.lactacao && secar <= limite) {
        alertas.push({
          chave: `secar|${a.id}`, grupo: 'Reprodução', urgencia: urgenciaDe(secar, ref),
          titulo: `${nome} — secar`,
          detalhe: `Secagem: ${prazo(secar, ref)} · parto ${fmtDiaMes(r.previsaoParto)}`, data: secar, animalIds: [a.id],
          acao: `/lancar/reproducao?tipo=secagem&animais=${a.id}`,
        })
      }
    }
    if (r.estado === 'vazia' && r.ultimoParto) {
      const apta = somaDias(r.ultimoParto, DIAS_ESPERA_POS_PARTO)
      if (apta <= ref) {
        alertas.push({
          chave: `apta|${a.id}`, grupo: 'Reprodução', urgencia: 'info',
          titulo: `${nome} — apta para cobrir`,
          detalhe: `Pariu há ${difDias(ref, r.ultimoParto)} dias e segue vazia`, data: apta, animalIds: [a.id],
          acao: `/lancar/reproducao?tipo=inseminacao&animais=${a.id}`,
        })
      }
    }
  }

  // Etapas de IATF: a próxima etapa pendente de cada protocolo ativo
  for (const p of dados.protocolos ?? []) {
    if (p.status !== 'ativo') continue
    const i = p.etapas.findIndex((e) => !e.feito_em)
    if (i < 0) continue
    const e = p.etapas[i]
    const quando = somaDias(p.data_inicio, e.dia)
    if (quando > limite) continue
    alertas.push({
      chave: `iatf|${p.id}|${i}`, grupo: 'IATF', urgencia: urgenciaDe(quando, ref),
      titulo: `${p.nome} — ${e.titulo}`,
      detalhe: `${e.descricao} · ${p.animal_ids.length} fêmeas · ${prazo(quando, ref)}`,
      data: quando, animalIds: p.animal_ids, acao: `/protocolo/${p.id}`,
    })
  }

  // Estoque: validade e saldo mínimo
  const saldos = saldosEstoque(dados.movimentos ?? [])
  for (const item of dados.estoque ?? []) {
    const saldo = saldos.get(item.id) ?? 0
    if (item.validade && saldo > 0 && item.validade <= somaDias(ref, 30)) {
      alertas.push({
        chave: `val|${item.id}`, grupo: 'Estoque', urgencia: item.validade < ref ? 'atrasado' : 'breve',
        titulo: `${item.produto} — ${item.validade < ref ? 'vencido' : 'vence em breve'}`,
        detalhe: `Validade ${fmtData(item.validade)} · ${fmtNum(saldo, 1)} ${item.unidade} em estoque`,
        data: item.validade, animalIds: [], acao: '/estoque',
      })
    }
    if (item.minimo != null && saldo <= item.minimo) {
      alertas.push({
        chave: `min|${item.id}`, grupo: 'Estoque', urgencia: 'info',
        titulo: `${item.produto} — estoque baixo`,
        detalhe: `Restam ${fmtNum(saldo, 1)} ${item.unidade} (mínimo ${fmtNum(item.minimo, 1)})`,
        data: ref, animalIds: [], acao: '/estoque',
      })
    }
  }

  const peso: Record<Urgencia, number> = { atrasado: 0, hoje: 1, breve: 2, info: 3 }
  return alertas.sort((a, b) => peso[a.urgencia] - peso[b.urgencia] || (a.data < b.data ? -1 : 1))
}

// ------------------------------------------------------------------ estoque
export function saldosEstoque(movimentos: MovEstoque[]) {
  const m = new Map<string, number>()
  for (const mov of movimentos) m.set(mov.item_id, (m.get(mov.item_id) ?? 0) + mov.quantidade)
  return m
}

// --------------------------------------------------------------------- IATF
export const MODELOS_IATF: { nome: string; etapas: { dia: number; descricao: string; tipo: 'manejo' | 'ia' }[] }[] = [
  {
    nome: '3 manejos (D0, D8, D10)',
    etapas: [
      { dia: 0, descricao: 'Colocar implante de progesterona + benzoato de estradiol', tipo: 'manejo' },
      { dia: 8, descricao: 'Retirar implante + prostaglandina + eCG + cipionato', tipo: 'manejo' },
      { dia: 10, descricao: 'Inseminar (48 h após a retirada)', tipo: 'ia' },
    ],
  },
  {
    nome: '4 manejos (D0, D7, D9, D11)',
    etapas: [
      { dia: 0, descricao: 'Colocar implante de progesterona + benzoato de estradiol', tipo: 'manejo' },
      { dia: 7, descricao: 'Prostaglandina', tipo: 'manejo' },
      { dia: 9, descricao: 'Retirar implante + eCG + cipionato', tipo: 'manejo' },
      { dia: 11, descricao: 'Inseminar (48 h após a retirada)', tipo: 'ia' },
    ],
  },
]

// ------------------------------------------------- peso pela câmera (IA)
export type Calibracao = { fator: number; comparacoes: number; erroMedio: number | null }
/**
 * Compara cada estimativa da IA com a pesagem real do mesmo animal em até
 * 10 dias. O fator (mediana de real ÷ estimado) corrige as próximas estimativas.
 */
export function calibrar(estimativas: Estimativa[], pesagens: Pesagem[]): Calibracao {
  const porAnimal = agrupar(pesagens, (p) => p.animal_id)
  const razoes: number[] = []
  for (const e of estimativas) {
    if (!e.animal_id) continue
    let melhor: Pesagem | undefined
    for (const p of porAnimal.get(e.animal_id) ?? []) {
      const d = Math.abs(difDias(p.data, e.data))
      if (d <= 10 && (!melhor || d < Math.abs(difDias(melhor.data, e.data)))) melhor = p
    }
    if (melhor) razoes.push(melhor.peso_kg / e.peso_kg)
  }
  if (!razoes.length) return { fator: 1, comparacoes: 0, erroMedio: null }
  const ord = [...razoes].sort((a, b) => a - b)
  const meio = Math.floor(ord.length / 2)
  const mediana = ord.length % 2 ? ord[meio] : (ord[meio - 1] + ord[meio]) / 2
  // só corrige depois de algumas comparações, para um par isolado não distorcer
  const fator = razoes.length >= 3 ? mediana : 1
  const erroMedio = (razoes.reduce((s, r) => s + Math.abs(fator / r - 1), 0) / razoes.length) * 100
  return { fator, comparacoes: razoes.length, erroMedio }
}
