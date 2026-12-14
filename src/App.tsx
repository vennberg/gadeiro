import { Navigate, Route, Routes } from 'react-router-dom'
import { useSessao } from './lib/sessao'
import { Recado } from './ui'
import Hoje from './telas/Hoje'
import Rebanho, { AnimalForm } from './telas/Rebanho'
import AnimalTela from './telas/Animal'
import Lotes, { LoteTela } from './telas/Lotes'
import Lancar, { LancarFinanceiro, LancarLeite, LancarPeso, LancarReproducao, LancarSanidade } from './telas/Lancar'
import { PainelFinanceiro, PainelLeite, PainelReproducao } from './telas/Paineis'
import { Estoque, EstimarPeso, NovoProtocolo, ProtocoloTela, Protocolos } from './telas/Extras'
import Mais, { Equipe, Login, PrimeiraFazenda } from './telas/Conta'

export default function App() {
  const { modo, pronto, usuario, fazenda } = useSessao()
  if (!pronto) {
    return (
      <div className="grid min-h-dvh place-items-center bg-mata">
        <img src={`${import.meta.env.BASE_URL}marca.png`} alt="Gadeiro" className="h-28 w-28 rounded-3xl bg-white p-2" />
      </div>
    )
  }
  if (modo === 'nuvem' && !usuario) return <Login />
  if (!fazenda) return <PrimeiraFazenda />
  return (
    <>
      <Recado />
      <Routes>
        <Route path="/" element={<Hoje />} />
        <Route path="/rebanho" element={<Rebanho />} />
        <Route path="/rebanho/novo" element={<AnimalForm />} />
        <Route path="/animal/:id" element={<AnimalTela />} />
        <Route path="/animal/:id/editar" element={<AnimalForm />} />
        <Route path="/lotes" element={<Lotes />} />
        <Route path="/lote/:id" element={<LoteTela />} />
        <Route path="/lancar" element={<Lancar />} />
        <Route path="/lancar/peso" element={<LancarPeso />} />
        <Route path="/lancar/sanidade" element={<LancarSanidade />} />
        <Route path="/lancar/reproducao" element={<LancarReproducao />} />
        <Route path="/lancar/leite" element={<LancarLeite />} />
        <Route path="/lancar/financeiro" element={<LancarFinanceiro />} />
        <Route path="/lancar/estimar" element={<EstimarPeso />} />
        <Route path="/estoque" element={<Estoque />} />
        <Route path="/protocolos" element={<Protocolos />} />
        <Route path="/protocolos/novo" element={<NovoProtocolo />} />
        <Route path="/protocolo/:id" element={<ProtocoloTela />} />
        <Route path="/reproducao" element={<PainelReproducao />} />
        <Route path="/leite" element={<PainelLeite />} />
        <Route path="/financeiro" element={<PainelFinanceiro />} />
        <Route path="/mais" element={<Mais />} />
        <Route path="/equipe" element={<Equipe />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
