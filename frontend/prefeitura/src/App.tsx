import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginGestao from './pages/Login_gestao'; 
import RecuperarSenha from './pages/Recup_senha'; 
import HomeGestor from './pages/Home_gestor'; 
import DemandasGestor from './pages/Demandas_gestor';
import PostagensGestor from './pages/Postagens_gestor';
import RelatoriosGestor from './pages/Relatorios_gestor';
import PerfilGestor from './pages/Perfil_gestor';
import RotaProtegida from './RotaProtegida';
import ToastContainer from './components/ToastContainer';


export default function App() {
  return (
    <BrowserRouter>
      <ToastContainer />
      <Routes>
        {/* Redirecionamento Inicial e Autenticação */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginGestao />} />
        <Route path="/recuperar-senha" element={<RecuperarSenha />} />

        {/* Rotas da Prefeitura (Gestão) */}
        <Route element={<RotaProtegida />}>
          <Route path="/home-gestor" element={<HomeGestor />} />
          <Route path="/demandas-gestor" element={<DemandasGestor />} />
          <Route path="/postagens-gestor" element={<PostagensGestor />} />
          <Route path="/relatorios-gestor" element={<RelatoriosGestor />} />
          <Route path="/perfil-gestor" element={<PerfilGestor />} />
        </Route>


        {/* Redirecionamento caso alguém navegue para /home */}
        <Route path="/home" element={<Navigate to="/home-gestor" replace />} />
      </Routes>
    </BrowserRouter>
  );
}