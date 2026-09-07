import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginGestao from './pages/Login_gestao'; 
import RecuperarSenha from './pages/Recup_senha'; 

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginGestao />} />
        <Route path="/recuperar-senha" element={<RecuperarSenha />} />
      </Routes>
    </BrowserRouter>
  );
}