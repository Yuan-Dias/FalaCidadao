import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import PrimeiroAcesso from './pages/PrimeiroAcesso';
import RegistrarDemanda from './pages/RegistrarDemanda';
import ConfirmacaoProtocolo from './pages/ConfirmacaoProtocolo';
import AcessarDemanda from './pages/AcessarDemanda';
import HomeDemandas from './pages/HomeDemandas';
import AvisosPrefeitura from './pages/avisosPrefeitura'; 

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<PrimeiroAcesso />} />
        <Route path="/RegistrarDemanda" element={<RegistrarDemanda />} />
        <Route path="/ConfirmacaoProtocolo" element={<ConfirmacaoProtocolo />} />
        <Route path="/AcessarDemanda" element={<AcessarDemanda />} />
        <Route path="/HomeDemandas" element={<HomeDemandas />} />
        <Route path="/AvisosPrefeitura" element={<AvisosPrefeitura />} /> {}
      </Routes>
    </BrowserRouter>
  );
}