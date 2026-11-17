import { BrowserRouter, Routes, Route } from 'react-router-dom';
import PrimeiroAcesso from './pages/PrimeiroAcesso.js';
import RegistrarDemanda from './pages/RegistrarDemanda.js';
import ConfirmacaoProtocolo from './pages/ConfirmacaoProtocolo.js';
import AcessarDemanda from './pages/AcessarDemanda.js';
import HomeDemandas from './pages/HomeDemandas.js';
import AvisosPrefeitura from './pages/AvisosPrefeitura.js';
import ToastContainer from './components/ToastContainer.js';
import OfflineBanner from './components/OfflineBanner.js';

export default function App() {
  return (
    <BrowserRouter>
      <OfflineBanner />
      <ToastContainer />
      <Routes>
        <Route path="/" element={<PrimeiroAcesso />} />
        <Route path="/RegistrarDemanda" element={<RegistrarDemanda />} />
        <Route path="/ConfirmacaoProtocolo" element={<ConfirmacaoProtocolo />} />
        <Route path="/AcessarDemanda" element={<AcessarDemanda />} />
        <Route path="/HomeDemandas" element={<HomeDemandas />} />
        <Route path="/AvisosPrefeitura" element={<AvisosPrefeitura />} />
      </Routes>
    </BrowserRouter>
  );
}
