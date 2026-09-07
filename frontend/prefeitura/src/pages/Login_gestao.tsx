import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import fundoLogin from '../assets/fundo_login.png';
import logoImg from '../assets/logo.png';

export default function LoginGestao() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [lembrar, setLembrar] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' && window.innerWidth <= 768
  );

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro('');
    setLoading(true);

    try {
      const response = await fetch('http://localhost:8080/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, senha }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.token) {
          localStorage.setItem('token', data.token);
        }
        navigate('/home');
      } else if (response.status === 401) {
        setErro('Credenciais inválidas. Verifique seu e-mail e senha.');
      } else {
        setErro('Erro ao realizar login. Tente novamente mais tarde.');
      }
    } catch (error) {
      console.warn('Backend indisponível. Executando simulação de teste:', error);
      
      // Fallback para permitir testes locais mesmo com a API offline
      if (email === 'user@example.com' && senha === 'string') {
        localStorage.setItem('token', 'mock-jwt-token-123456');
        navigate('/home');
      } else {
        setErro('Servidor offline. Para testar sem backend, use user@example.com e a senha string.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVoltarCidadao = () => {
    window.location.href = 'http://localhost:5173';
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        minHeight: '100vh',
        width: '100vw',
        backgroundImage: `url(${fundoLogin})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        fontFamily: 'Arial, sans-serif',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: isMobile ? 'center' : 'flex-start',
          padding: isMobile ? '20px' : '40px',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            textAlign: 'center',
            maxWidth: '420px',
            marginTop: isMobile ? '0' : '40px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <img
            src={logoImg}
            alt="FalaCidadão"
            style={{
              maxWidth: '350px',
              width: '100%',
              height: 'auto',
              marginBottom: '24px',
            }}
          />

          {!isMobile && (
            <div style={{ textAlign: 'left', width: '100%' }}>
              <h2 style={styles.gestaoTitle}>Gestão Pública</h2>
              <p style={styles.gestaoSubtitle}>
                Acesse o painel de gestão para acompanhar analise e responder as demandas da população
              </p>
            </div>
          )}
        </div>
      </div>

      <div
        style={{
          flex: 1.2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: isMobile ? '20px' : '50px 80px 50px 40px',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '32px',
            padding: isMobile ? '32px 24px' : '64px 56px',
            width: '100%',
            maxWidth: '680px',
            boxShadow: '0 15px 45px rgba(0, 0, 0, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
          }}
        >
          <h2 style={styles.cardTitle}>Entrar na plataforma</h2>
          <p style={styles.cardSubtitle}>Use seu e-mail e senha para acessar</p>

          {erro && <div style={styles.errorAlert}>{erro}</div>}

          <form onSubmit={handleLogin} style={styles.form}>
            <div style={styles.inputGroup}>
              <label style={styles.label}>E-mail:</label>
              <input
                type="email"
                placeholder="Digite seu e-mail..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                style={styles.input}
              />
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>Senha:</label>
              <input
                type="password"
                placeholder="Digite sua senha..."
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
                style={styles.input}
              />
            </div>

            <div style={styles.checkboxRow}>
              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={lembrar}
                  onChange={(e) => setLembrar(e.target.checked)}
                  style={styles.checkbox}
                />
                Lembrar de mim
              </label>
            </div>

            <button type="submit" disabled={loading} style={styles.btnPrimary}>
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </form>

          <div style={styles.forgotPassContainer}>
            <span style={styles.forgotText}>Esqueceu a senha? </span>
            <button
              type="button"
              onClick={() => navigate('/recuperar-senha')}
              style={styles.linkBtn}
            >
              Redefinir Senha
            </button>
          </div>

          <button
            type="button"
            onClick={handleVoltarCidadao}
            style={styles.btnSecondary}
          >
            ← Voltar como cidadão
          </button>
        </div>
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  gestaoTitle: {
    color: '#0e5a0e',
    fontSize: '24px',
    fontWeight: 'bold',
    marginBottom: '10px',
  },
  gestaoSubtitle: {
    color: '#666666',
    fontSize: '15px',
    lineHeight: '1.5',
    margin: 0,
  },
  cardTitle: {
    color: '#0e5a0e',
    fontSize: '32px',
    fontWeight: 'bold',
    textAlign: 'center',
    margin: '0 0 8px 0',
  },
  cardSubtitle: {
    color: '#777777',
    fontSize: '16px',
    textAlign: 'center',
    margin: '0 0 36px 0',
  },
  errorAlert: {
    backgroundColor: '#ffebe9',
    color: '#c0392b',
    padding: '12px',
    borderRadius: '10px',
    fontSize: '14px',
    marginBottom: '20px',
    textAlign: 'center',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    marginBottom: '22px',
  },
  label: {
    color: '#0e5a0e',
    fontWeight: 'bold',
    fontSize: '16px',
    marginBottom: '8px',
  },
  input: {
    backgroundColor: '#ffffff',
    color: '#333333',
    padding: '16px 18px',
    borderRadius: '10px',
    border: '1px solid #82b981',
    fontSize: '16px',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
  },
  checkboxRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginBottom: '30px',
  },
  checkboxLabel: {
    fontSize: '14px',
    color: '#0e5a0e',
    fontWeight: 'bold',
    display: 'flex',
    alignItems: 'center',
    cursor: 'pointer',
  },
  checkbox: {
    marginRight: '8px',
    width: '16px',
    height: '16px',
    accentColor: '#0e5a0e',
  },
  btnPrimary: {
    backgroundColor: '#044d00',
    color: '#ffffff',
    border: 'none',
    borderRadius: '10px',
    padding: '18px',
    fontSize: '18px',
    fontWeight: 'bold',
    cursor: 'pointer',
    width: '100%',
    marginBottom: '24px',
  },
  forgotPassContainer: {
    textAlign: 'center',
    marginBottom: '32px',
    fontSize: '15px',
  },
  forgotText: {
    color: '#0e5a0e',
  },
  linkBtn: {
    background: 'none',
    border: 'none',
    color: '#0e5a0e',
    fontWeight: 'bold',
    cursor: 'pointer',
    textDecoration: 'underline',
    padding: 0,
    fontSize: '15px',
  },
  btnSecondary: {
    backgroundColor: '#ffffff',
    color: '#0e5a0e',
    border: '1px solid #0e5a0e',
    borderRadius: '10px',
    padding: '16px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
};