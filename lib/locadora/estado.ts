import type { ConsoleKey, LocadoraGame } from "./games";
import { CONSOLE_META } from "./games";

export type FaseLocadora =
  | "entrada"
  | "prateleira"
  | "caixa_na_mao"
  | "inserindo"
  | "tv_ligada"
  | "devolvendo";

export interface LocadoraState {
  fase: FaseLocadora;
  consoleAtivo: ConsoleKey | null;
  jogoSelecionadoId: string | null;
  indiceFocado: number;
}

export type LocadoraAction =
  | { type: "SELECIONAR_CONSOLE"; console: ConsoleKey }
  | { type: "TROCAR_CONSOLE_PRATELEIRA"; console: ConsoleKey }
  | { type: "VOLTAR_ENTRADA" }
  | { type: "FOCAR_JOGO"; indice: number; total: number }
  | { type: "PEGAR_CAIXA"; jogoId: string; indice?: number }
  | { type: "SOLTAR_CAIXA" }
  | { type: "INSERIR_CARTUCHO" }
  | { type: "ANIMACAO_INSERCAO_CONCLUIDA" }
  | { type: "DEVOLVER_CARTUCHO" }
  | { type: "ANIMACAO_DEVOLUCAO_CONCLUIDA" };

export const ESTADO_INICIAL: LocadoraState = {
  fase: "entrada",
  consoleAtivo: null,
  jogoSelecionadoId: null,
  indiceFocado: 0,
};

function clampIndex(indice: number, total: number): number {
  if (total <= 0) return 0;
  return Math.max(0, Math.min(total - 1, Math.trunc(indice)));
}

/**
 * Máquina de estados pura da locadora 3D.
 * Transições inválidas preservam o estado atual sem lançar exceções.
 */
export function transicionarEstado(
  state: LocadoraState,
  action: LocadoraAction,
): LocadoraState {
  switch (action.type) {
    case "SELECIONAR_CONSOLE": {
      if (state.fase !== "entrada" && state.fase !== "prateleira") {
        return state;
      }
      const mesmoConsole = state.consoleAtivo === action.console;
      return {
        fase: "prateleira",
        consoleAtivo: action.console,
        jogoSelecionadoId: null,
        indiceFocado: mesmoConsole ? state.indiceFocado : 0,
      };
    }

    case "TROCAR_CONSOLE_PRATELEIRA": {
      if (state.fase !== "entrada" && state.fase !== "prateleira") {
        return state;
      }
      const mesmoConsole = state.consoleAtivo === action.console;
      return {
        ...state,
        consoleAtivo: action.console,
        jogoSelecionadoId: null,
        indiceFocado: mesmoConsole ? state.indiceFocado : 0,
      };
    }

    case "VOLTAR_ENTRADA": {
      if (state.fase !== "prateleira") {
        return state;
      }
      return {
        ...state,
        fase: "entrada",
        jogoSelecionadoId: null,
      };
    }

    case "FOCAR_JOGO": {
      if (state.fase !== "prateleira") {
        return state;
      }
      return {
        ...state,
        indiceFocado: clampIndex(action.indice, action.total),
      };
    }

    case "PEGAR_CAIXA": {
      if (state.fase !== "prateleira" || !action.jogoId) {
        return state;
      }
      return {
        ...state,
        fase: "caixa_na_mao",
        jogoSelecionadoId: action.jogoId,
        indiceFocado:
          action.indice !== undefined ? Math.max(0, Math.trunc(action.indice)) : state.indiceFocado,
      };
    }

    case "SOLTAR_CAIXA": {
      if (state.fase !== "caixa_na_mao") {
        return state;
      }
      return {
        ...state,
        fase: "prateleira",
        jogoSelecionadoId: null,
      };
    }

    case "INSERIR_CARTUCHO": {
      if (state.fase !== "caixa_na_mao" || !state.jogoSelecionadoId) {
        return state;
      }
      return {
        ...state,
        fase: "inserindo",
      };
    }

    case "ANIMACAO_INSERCAO_CONCLUIDA": {
      if (state.fase !== "inserindo") {
        return state;
      }
      return {
        ...state,
        fase: "tv_ligada",
      };
    }

    case "DEVOLVER_CARTUCHO": {
      if (state.fase !== "tv_ligada") {
        return state;
      }
      return {
        ...state,
        fase: "devolvendo",
      };
    }

    case "ANIMACAO_DEVOLUCAO_CONCLUIDA": {
      if (state.fase !== "devolvendo") {
        return state;
      }
      return {
        ...state,
        fase: "prateleira",
        jogoSelecionadoId: null,
      };
    }

    default:
      return state;
  }
}

/** Gera anúncio acessível em português para a região aria-live="polite". */
export function descreverEstadoAria(
  state: LocadoraState,
  jogoSelecionado?: LocadoraGame | null,
  jogoFocado?: LocadoraGame | null,
): string {
  const nomeConsole = state.consoleAtivo ? CONSOLE_META[state.consoleAtivo].label : "";
  const tituloSelecionado = jogoSelecionado?.title ?? "jogo selecionado";

  switch (state.fase) {
    case "entrada":
      return nomeConsole
        ? `Entrada da locadora. Console selecionado: ${nomeConsole}. Clique num aparelho na prateleira ou escolha abaixo.`
        : "Entrada da locadora. Clique num console na prateleira superior ou escolha abaixo.";
    case "prateleira":
      return jogoFocado
        ? `Prateleira de ${nomeConsole}. Jogo em foco: ${jogoFocado.title}.`
        : `Prateleira de ${nomeConsole}.`;
    case "caixa_na_mao":
      return `Caixa de ${tituloSelecionado} na mão.`;
    case "inserindo":
      return `Inserindo cartucho de ${tituloSelecionado} no console.`;
    case "tv_ligada":
      return `TV ligada exibindo ${tituloSelecionado}.`;
    case "devolvendo":
      return `Devolvendo ${tituloSelecionado} para a prateleira.`;
  }
}
