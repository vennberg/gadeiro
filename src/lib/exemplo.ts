import { novoId, salvar, type Animal, type Financeiro, type Leite, type Pesagem, type Reproducao, type Sanidade } from './db'
import { hoje, somaDias } from './dominio'

/** Preenche a fazenda com um rebanho fictício para conhecer o app. */
export async function carregarExemplo(fazenda_id: string) {
  let semente = 7
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647
  const entre = (a: number, b: number) => Math.round(a + sorte() * (b - a))
  const h = hoje()
  const base = { fazenda_id }

  const pastos = ['Pasto da Sede', 'Piquete do Açude', 'Invernada Grande'].map((nome, i) => ({ ...base, id: novoId(), nome, area_ha: [12, 8, 45][i] }))
  await salvar('pastos', pastos)
  const lotes = [
    { nome: 'Vacas em lactação', finalidade: 'leite', pasto_id: pastos[0].id },
    { nome: 'Novilhas', finalidade: 'reproducao', pasto_id: pastos[1].id },
    { nome: 'Engorda', finalidade: 'corte', pasto_id: pastos[2].id },
    { nome: 'Bezerros', finalidade: 'corte', pasto_id: pastos[1].id },
  ].map((l) => ({ ...base, id: novoId(), ...l }))
  await salvar('lotes', lotes)

  const animais: (Omit<Animal, 'atualizado_em'>)[] = []
  const pesagens: Omit<Pesagem, 'atualizado_em'>[] = []
  const sanidade: Omit<Sanidade, 'atualizado_em'>[] = []
  const repro: Omit<Reproducao, 'atualizado_em'>[] = []
  const leite: Omit<Leite, 'atualizado_em'>[] = []

  const novo = (a: Partial<Animal> & Pick<Animal, 'brinco' | 'sexo'>) => {
    const reg = { ...base, id: novoId(), status: 'ativo' as const, origem: 'nascido' as const, ...a }
    animais.push(reg)
    return reg
  }
  const pesar = (id: string, pesoHoje: number, ganhoDia: number, vezes: number) => {
    for (let i = vezes - 1; i >= 0; i--) {
      const dias = i * 45 + entre(0, 6)
      pesagens.push({ ...base, id: novoId(), animal_id: id, data: somaDias(h, -dias), peso_kg: Math.round(pesoHoje - dias * ganhoDia) })
    }
  }
  const ev = (animal_id: string, tipo: Reproducao['tipo'], dias: number, extra: Partial<Reproducao> = {}) =>
    repro.push({ ...base, id: novoId(), animal_id, tipo, data: somaDias(h, -dias), ...extra })

  const touro = novo({ brinco: 'T01', nome: 'Imperador', sexo: 'M', categoria: 'Touro', raca: 'Gir', finalidade: 'reproducao', data_nascimento: somaDias(h, -1900) })
  pesar(touro.id, 890, 0.1, 2)

  const nomes = ['Mimosa', 'Estrela', 'Pintada', 'Formosa', 'Malhada', 'Jabuticaba', 'Princesa', 'Boneca', 'Fartura', 'Serena', 'Baronesa', 'Lua']
  nomes.forEach((nome, i) => {
    const v = novo({
      brinco: String(101 + i), nome, sexo: 'F', categoria: 'Vaca', raca: i % 3 ? 'Girolando' : 'Holandesa', finalidade: 'leite',
      data_nascimento: somaDias(h, -entre(1300, 2600)), lote_id: lotes[0].id,
    })
    pesar(v.id, entre(470, 560), 0.05, 3)
    // histórias reprodutivas variadas
    if (i < 4) {
      // paridas há pouco, em lactação, ainda vazias
      ev(v.id, 'parto', [25, 50, 70, 95][i])
    } else if (i < 7) {
      // paridas, inseminadas, aguardando diagnóstico
      ev(v.id, 'parto', 150 + i * 5)
      ev(v.id, 'inseminacao', [20, 33, 41][i - 4], { semen: 'Gir Leiteiro — Jaguar TE', inseminador: 'Zé Carlos' })
    } else if (i < 10) {
      // prenhes em lactação: uma perto de secar, outra perto de parir
      ev(v.id, 'parto', 330)
      const cob = [228, 150, 100][i - 7]
      ev(v.id, 'inseminacao', cob, { semen: 'Holandês — Atlas FIV' })
      ev(v.id, 'diagnostico', cob - 32, { resultado: 'prenhe' })
    } else {
      // secas, prenhes, parto próximo
      ev(v.id, 'parto', 400)
      const cob = [276, 262][i - 10]
      ev(v.id, 'monta', cob, { touro_id: touro.id })
      ev(v.id, 'diagnostico', cob - 35, { resultado: 'prenhe' })
      ev(v.id, 'secagem', 55)
    }
    if (i < 10) {
      const media = entre(12, 26)
      for (let d = 0; d < 30; d++) {
        for (const turno of ['manha', 'tarde'] as const) {
          leite.push({ ...base, id: novoId(), animal_id: v.id, data: somaDias(h, -d), turno, litros: Math.round((media / 2 + (sorte() - 0.5) * 3) * 10) / 10 })
        }
      }
    }
  })

  for (let i = 0; i < 8; i++) {
    const n = novo({ brinco: String(201 + i), sexo: 'F', categoria: 'Novilha', raca: 'Girolando', finalidade: 'reproducao', data_nascimento: somaDias(h, -entre(480, 760)), lote_id: lotes[1].id })
    pesar(n.id, entre(300, 380), 0.55, 4)
    if (i < 2) ev(n.id, 'inseminacao', [19, 22][i], { semen: 'Gir Leiteiro — Jaguar TE', inseminador: 'Zé Carlos' })
  }
  for (let i = 0; i < 12; i++) {
    const b = novo({ brinco: String(301 + i), sexo: 'M', categoria: i < 8 ? 'Boi' : 'Garrote', raca: i % 2 ? 'Nelore' : 'Angus', finalidade: 'corte', origem: 'comprado', data_nascimento: somaDias(h, -entre(600, 1000)), lote_id: lotes[2].id })
    pesar(b.id, entre(410, 540), 0.5 + sorte() * 0.5, 5)
  }
  for (let i = 0; i < 6; i++) {
    const sexo = i % 2 ? 'M' : 'F'
    const b = novo({ brinco: String(401 + i), sexo, categoria: sexo === 'F' ? 'Bezerra' : 'Bezerro', raca: 'Girolando', finalidade: sexo === 'F' ? 'leite' : 'corte', data_nascimento: somaDias(h, -entre(60, 240)), lote_id: lotes[3].id, mae_id: animais[1 + i].id })
    pesar(b.id, entre(90, 190), 0.7, 3)
  }

  // Sanidade: aftosa vencendo, raiva atrasada em parte do rebanho, um tratamento com carência
  for (const a of animais) {
    sanidade.push({ ...base, id: novoId(), animal_id: a.id, tipo: 'vacina', produto: 'Febre aftosa', dose: '2 mL', data: somaDias(h, -177), proxima_data: somaDias(h, 5) })
    if (a.lote_id === lotes[2].id) {
      sanidade.push({ ...base, id: novoId(), animal_id: a.id, tipo: 'vermifugo', produto: 'Ivermectina', dose: '1 mL / 50 kg', data: somaDias(h, -20), carencia_abate_dias: 35, proxima_data: somaDias(h, 70) })
      sanidade.push({ ...base, id: novoId(), animal_id: a.id, tipo: 'vacina', produto: 'Raiva', dose: '2 mL', data: somaDias(h, -372), proxima_data: somaDias(h, -7) })
    }
  }
  sanidade.push({ ...base, id: novoId(), animal_id: animais[3].id, tipo: 'tratamento', produto: 'Mastite', dose: '1 bisnaga / quarto', data: somaDias(h, -2), carencia_leite_dias: 5, carencia_abate_dias: 14, responsavel: 'Dra. Paula' })

  const fin: Omit<Financeiro, 'atualizado_em'>[] = [
    { tipo: 'receita', categoria: 'Venda de leite', valor: 18450, data: somaDias(h, -4), descricao: 'Laticínio — quinzena' },
    { tipo: 'receita', categoria: 'Venda de animais', valor: 31200, data: somaDias(h, -18), descricao: '6 bois gordos' },
    { tipo: 'despesa', categoria: 'Ração e sal', valor: 7890, data: somaDias(h, -9), descricao: 'Ração 22% + sal mineral' },
    { tipo: 'despesa', categoria: 'Medicamentos', valor: 1340, data: somaDias(h, -12), descricao: 'Vacinas e vermífugo' },
    { tipo: 'despesa', categoria: 'Sêmen e inseminação', valor: 960, data: somaDias(h, -22), descricao: '12 doses' },
    { tipo: 'despesa', categoria: 'Mão de obra', valor: 5200, data: somaDias(h, -2), descricao: 'Folha do mês' },
  ].map((f) => ({ ...base, id: novoId(), ...f }) as Omit<Financeiro, 'atualizado_em'>)

  await salvar('animais', animais)
  await salvar('pesagens', pesagens)
  await salvar('sanidade', sanidade)
  await salvar('reproducao', repro)
  await salvar('leite', leite)
  await salvar('financeiro', fin)
}
