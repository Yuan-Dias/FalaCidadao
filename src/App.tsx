import { BrowserRouter, Routes, Route } from 'react-router-dom';
import PrimeiroAcesso from './pages/PrimeiroAcesso';
import RegistrarDemanda from './pages/RegistrarDemanda';
import ConfirmacaoProtocolo from './pages/ConfirmacaoProtocolo';
import AcessarDemanda from './pages/AcessarDemanda';
import HomeDemandas from './pages/HomeDemandas';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PrimeiroAcesso />} />
        <Route path="/RegistrarDemanda" element={<RegistrarDemanda />} />
        <Route path="/ConfirmacaoProtocolo" element={<ConfirmacaoProtocolo />} />
        <Route path="/AcessarDemanda" element={<AcessarDemanda />} />
        <Route path="/HomeDemandas" element={<HomeDemandas />} />
      </Routes>
    </BrowserRouter>
  );
}