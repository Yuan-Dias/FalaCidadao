export type VarianteConfirmacao = 'primario' | 'atencao' | 'destrutivo';

export type RoleDialogoConfirmacao = 'dialog' | 'alertdialog';

export interface ConfiguracaoConfirmacao {
  titulo: string;
  descricao: string;
  textoConfirmar: string;
  textoCancelar: string;
  textoCarregando: string;
  variante: VarianteConfirmacao;
  role: RoleDialogoConfirmacao;
}

export type AcaoConfirmacaoDemanda =
  | { tipo: 'setor_sugerido'; protocolo: string; setor: string }
  | { tipo: 'encaminhar_setor'; protocolo: string; setor: string }
  | { tipo: 'concluir_demanda'; protocolo: string }
  | { tipo: 'alterar_status'; protocolo: string; status: string; rotuloStatus: string };

export type AcaoConfirmacaoPostagem = {
  modo: 'criar' | 'editar';
};

export interface TravaExecucao {
  executando: () => boolean;
  executar: <T>(
    tarefa: () => Promise<T>
  ) => Promise<{ executada: true; resultado: T } | { executada: false }>;
}

const normalizarTexto = (valor: string, fallback: string): string => {
  const limpo = typeof valor === 'string' ? valor.trim() : '';
  return limpo.length > 0 ? limpo : fallback;
};

/**
 * Monta a configuração acessível e não alarmista dos diálogos de confirmação
 * das operações de demandas (CONF-01).
 *
 * Todas as operações em `adminDemandaService` são reversíveis e não excluem dados,
 * portanto utilizam `role="dialog"` por padrão; apenas `CANCELADA` recebe variante
 * visual `atencao` pelo impacto comunicacional no histórico visível ao cidadão.
 */
export function criarConfirmacaoDemanda(acao: AcaoConfirmacaoDemanda): ConfiguracaoConfirmacao {
  const protocolo = normalizarTexto(acao.protocolo, 'selecionada');

  switch (acao.tipo) {
    case 'setor_sugerido': {
      const setor = normalizarTexto(acao.setor, 'selecionado');
      return {
        titulo: 'Confirmar setor sugerido',
        descricao: `A demanda ${protocolo} será encaminhada para o setor "${setor}" e a alteração será registrada no histórico visível ao cidadão.`,
        textoConfirmar: 'Confirmar encaminhamento',
        textoCancelar: 'Cancelar',
        textoCarregando: 'Encaminhando...',
        variante: 'primario',
        role: 'dialog',
      };
    }

    case 'encaminhar_setor': {
      const setor = normalizarTexto(acao.setor, 'selecionado');
      return {
        titulo: 'Encaminhar demanda',
        descricao: `A demanda ${protocolo} será encaminhada para o setor "${setor}" e a alteração será registrada no histórico visível ao cidadão.`,
        textoConfirmar: 'Encaminhar demanda',
        textoCancelar: 'Cancelar',
        textoCarregando: 'Encaminhando...',
        variante: 'primario',
        role: 'dialog',
      };
    }

    case 'concluir_demanda': {
      return {
        titulo: 'Concluir demanda',
        descricao: `A demanda ${protocolo} será marcada como concluída e a atualização ficará registrada no histórico visível ao cidadão.`,
        textoConfirmar: 'Concluir demanda',
        textoCancelar: 'Cancelar',
        textoCarregando: 'Salvando...',
        variante: 'primario',
        role: 'dialog',
      };
    }

    case 'alterar_status': {
      const statusNormalizado = typeof acao.status === 'string' ? acao.status.trim().toUpperCase() : '';
      if (statusNormalizado === 'CONCLUIDA') {
        return {
          titulo: 'Concluir demanda',
          descricao: `A demanda ${protocolo} será marcada como concluída e a atualização ficará registrada no histórico visível ao cidadão.`,
          textoConfirmar: 'Concluir demanda',
          textoCancelar: 'Cancelar',
          textoCarregando: 'Salvando...',
          variante: 'primario',
          role: 'dialog',
        };
      }

      if (statusNormalizado === 'CANCELADA') {
        return {
          titulo: 'Alterar status para Cancelada',
          descricao: `A demanda ${protocolo} ficará com status "Cancelada" e a alteração será registrada no histórico visível ao cidadão. O status poderá ser alterado novamente depois, se necessário.`,
          textoConfirmar: 'Confirmar cancelamento',
          textoCancelar: 'Voltar',
          textoCarregando: 'Salvando...',
          variante: 'atencao',
          role: 'dialog',
        };
      }

      const rotulo = normalizarTexto(acao.rotuloStatus, statusNormalizado || 'selecionado');
      return {
        titulo: 'Alterar status da demanda',
        descricao: `O status da demanda ${protocolo} será alterado para "${rotulo}" e a atualização será registrada no histórico visível ao cidadão.`,
        textoConfirmar: 'Confirmar alteração',
        textoCancelar: 'Cancelar',
        textoCarregando: 'Salvando...',
        variante: 'primario',
        role: 'dialog',
      };
    }
  }
}

/**
 * Monta a configuração acessível dos diálogos de confirmação
 * da publicação e edição de postagens (CONF-02).
 */
export function criarConfirmacaoPostagem(acao: AcaoConfirmacaoPostagem): ConfiguracaoConfirmacao {
  if (acao.modo === 'editar') {
    return {
      titulo: 'Salvar alterações da postagem',
      descricao:
        'As alterações substituirão o conteúdo atualmente publicado para os cidadãos no Portal do Cidadão. Deseja salvar?',
      textoConfirmar: 'Salvar alterações',
      textoCancelar: 'Cancelar',
      textoCarregando: 'Salvando...',
      variante: 'primario',
      role: 'dialog',
    };
  }

  return {
    titulo: 'Publicar postagem',
    descricao:
      'Esta postagem ficará visível para todos os cidadãos no Portal do Cidadão. Deseja publicar agora?',
    textoConfirmar: 'Publicar postagem',
    textoCancelar: 'Cancelar',
    textoCarregando: 'Publicando...',
    variante: 'primario',
    role: 'dialog',
  };
}

/**
 * Trava síncrona em memória para impedir execuções duplicadas em cliques rápidos
 * antes que o estado React (`disabled`) seja re-renderizado.
 */
export function criarTravaExecucao(): TravaExecucao {
  let emAndamento = false;

  return {
    executando: () => emAndamento,
    executar: async <T,>(tarefa: () => Promise<T>) => {
      if (emAndamento) {
        return { executada: false as const };
      }
      emAndamento = true;
      try {
        const resultado = await tarefa();
        return { executada: true as const, resultado };
      } finally {
        emAndamento = false;
      }
    },
  };
}
