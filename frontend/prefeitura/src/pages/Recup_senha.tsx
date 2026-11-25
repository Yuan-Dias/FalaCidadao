import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { solicitarRecuperacaoSenha } from '../services/authService';

import fundoLogin from '../assets/fundo_login.png';
import logoImg from '../assets/logo.png';

export default function RecuperarSenha() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [mensagemSucesso, setMensagemSucesso] = useState('');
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

  const handleRecuperarSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErro('');
    setMensagemSucesso('');
    setLoading(true);

    try {
      setMensagemSucesso(await solicitarRecuperacaoSenha(email));
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível enviar a solicitação. Tente novamente mais tarde.');
    } finally {
      setLoading(false);
    }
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
        backgroundPosition: 'center bottom',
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
          alignItems: isMobile ? 'center' : 'flex-start',
          justifyContent: isMobile ? 'center' : 'flex-start',
          padding: isMobile ? '20px' : '40px 20px 0 80px',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            textAlign: isMobile ? 'center' : 'left',
            maxWidth: '380px',
            width: '100%',
            marginTop: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: isMobile ? 'center' : 'flex-start',
          }}
        >
          {/* No computador, logo e cartão compactos para caberem no céu, acima do prédio do fundo. */}
          <img
            src={logoImg}
            alt="FalaCidadão"
            style={{
              maxWidth: isMobile ? '260px' : '190px',
              width: '100%',
              height: 'auto',
              marginBottom: isMobile ? '16px' : '12px',
            }}
          />

          {!isMobile && (
            <div style={styles.gestaoBox}>
              <h2 style={styles.gestaoTitle}>
                Recupere o seu acesso ao seu painel
              </h2>
              <p style={styles.gestaoSubtitle}>
                Informe seu e-mail institucional e enviaremos um link para redefinir senha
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
          padding: isMobile ? '20px' : '30px 80px 30px 40px',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            backgroundColor: '#ffffff',
            borderRadius: '32px',
            padding: isMobile ? '32px 24px' : '40px 52px',
            width: '100%',
            maxWidth: '640px',
            boxShadow: '0 15px 45px rgba(0, 0, 0, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            boxSizing: 'border-box',
          }}
        >
          <div style={styles.iconCircle}>
            <svg
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0e5a0e"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              <rect x="14" y="12" width="6" height="5" rx="1" fill="#ffffff" />
              <path d="M16 12v-1.5a1.5 1.5 0 0 1 3 0V12" />
            </svg>
          </div>

          <h2 style={styles.cardTitle}>Redefinir Senha</h2>
          <p style={styles.cardSubtitle}>
            Digite o e-mail da sua conta institucional<br />
            Enviaremos um link para você redefinir sua senha
          </p>

          {erro && <div role="alert" style={styles.errorAlert}>{erro}</div>}
          {mensagemSucesso && <div role="status" style={styles.successAlert}>{mensagemSucesso}</div>}

          <form onSubmit={handleRecuperarSenha} style={styles.form}>
            <div style={styles.inputGroup}>
              <label style={styles.label}>E-mail institucional:</label>
              <div style={styles.inputWrapper}>
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#0e5a0e"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={styles.inputIcon}
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <input
                  type="email"
                  placeholder="Digite seu e-mail..."
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={styles.input}
                />
              </div>
            </div>

            <button type="submit" disabled={loading} style={styles.btnPrimary}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: '10px' }}
              >
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
              {loading ? 'Enviando...' : 'Enviar link de redefinição'}
            </button>
          </form>

          <div style={styles.dividerContainer}>
            <div style={styles.dividerLine} />
            <span style={styles.dividerText}>ou</span>
            <div style={styles.dividerLine} />
          </div>

          <button
            type="button"
            onClick={() => navigate('/login')}
            style={styles.btnSecondary}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ marginRight: '8px' }}
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Voltar para o login
          </button>

          <div style={styles.infoBox}>
            <div style={styles.infoIconWrapper}>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#0e5a0e"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <polyline points="9 12 11 14 15 10" />
              </svg>
            </div>
            <div style={styles.infoContent}>
              <h4 style={styles.infoTitle}>Não recebeu o e-mail?</h4>
              <p style={styles.infoText}>
                Verifique sua caixa de spam ou lixo eletrônico.<br />
                O link é válido por 1 hora.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles: { [key: string]: React.CSSProperties } = {
  // Mesmo cartão do login: separa o texto do desenho do prédio no fundo.
  gestaoBox: {
    width: '100%',
    boxSizing: 'border-box',
    textAlign: 'left',
    background: 'rgba(255, 255, 255, 0.88)',
    backdropFilter: 'blur(6px)',
    borderLeft: '5px solid #30a838',
    borderRadius: '16px',
    padding: '14px 18px',
    boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
  },
  gestaoTitle: {
    color: '#0e5a0e',
    fontSize: '22px',
    fontWeight: 800,
    letterSpacing: '-0.3px',
    lineHeight: 1.25,
    margin: '0 0 6px 0',
  },
  gestaoSubtitle: {
    color: '#334155',
    fontSize: '14px',
    fontWeight: 500,
    lineHeight: 1.6,
    margin: 0,
  },
  iconCircle: {
    width: '76px',
    height: '76px',
    borderRadius: '50%',
    backgroundColor: '#d6ead6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '16px',
  },
  cardTitle: {
    color: '#0e5a0e',
    fontSize: '30px',
    fontWeight: 'bold',
    textAlign: 'center',
    margin: '0 0 8px 0',
  },
  cardSubtitle: {
    color: '#666666',
    fontSize: '15px',
    textAlign: 'center',
    lineHeight: '1.4',
    margin: '0 0 24px 0',
  },
  errorAlert: {
    backgroundColor: '#ffebe9',
    color: '#c0392b',
    padding: '12px',
    borderRadius: '10px',
    fontSize: '14px',
    marginBottom: '16px',
    width: '100%',
    textAlign: 'center',
    boxSizing: 'border-box',
  },
  successAlert: {
    backgroundColor: '#eaf5ea',
    color: '#0e5a0e',
    padding: '12px',
    borderRadius: '10px',
    fontSize: '14px',
    marginBottom: '16px',
    width: '100%',
    textAlign: 'center',
    boxSizing: 'border-box',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
  },
  inputGroup: {
    display: 'flex',
    flexDirection: 'column',
    marginBottom: '20px',
    width: '100%',
  },
  label: {
    color: '#0e5a0e',
    fontWeight: 'bold',
    fontSize: '16px',
    marginBottom: '8px',
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    width: '100%',
  },
  inputIcon: {
    position: 'absolute',
    left: '16px',
    pointerEvents: 'none',
  },
  input: {
    backgroundColor: '#ffffff',
    color: '#333333',
    padding: '14px 14px 14px 50px',
    borderRadius: '10px',
    border: '1px solid #82b981',
    fontSize: '15px',
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
  },
  btnPrimary: {
    backgroundColor: '#044d00',
    color: '#ffffff',
    border: 'none',
    borderRadius: '10px',
    padding: '16px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '20px',
  },
  dividerContainer: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    marginBottom: '20px',
  },
  dividerLine: {
    flex: 1,
    height: '1px',
    backgroundColor: '#d0d0d0',
  },
  dividerText: {
    padding: '0 16px',
    color: '#777777',
    fontSize: '15px',
    fontWeight: '500',
  },
  btnSecondary: {
    backgroundColor: '#ffffff',
    color: '#0e5a0e',
    border: '1px solid #0e5a0e',
    borderRadius: '10px',
    padding: '14px',
    fontSize: '15px',
    fontWeight: 'bold',
    cursor: 'pointer',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '20px',
  },
  infoBox: {
    backgroundColor: '#edf6ed',
    border: '1px solid #a3d3a2',
    borderRadius: '14px',
    padding: '16px 20px',
    display: 'flex',
    alignItems: 'flex-start',
    width: '100%',
    boxSizing: 'border-box',
  },
  infoIconWrapper: {
    marginRight: '14px',
    marginTop: '2px',
    display: 'flex',
    alignItems: 'center',
  },
  infoContent: {
    display: 'flex',
    flexDirection: 'column',
  },
  infoTitle: {
    color: '#0e5a0e',
    fontSize: '15px',
    fontWeight: 'bold',
    margin: '0 0 4px 0',
  },
  infoText: {
    color: '#666666',
    fontSize: '13px',
    lineHeight: '1.4',
    margin: 0,
  },
};