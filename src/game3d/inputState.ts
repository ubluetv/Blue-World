/**
 * inputState — estado de inputs do jogo compartilhado entre
 * teclado (WASD), d-pad em tela e CLI de testes.
 * Vive fora do React para o loop 3D ler sem re-render.
 */
export const inputState = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  jump: false,
  sprint: false,
  interact: false,
};

export type InputKey = keyof typeof inputState;

/** Define o estado de uma tecla (d-pad na tela / helpers). */
export const setKey = (key: InputKey, active: boolean) => {
  inputState[key] = active;
};

/** Solta todas as teclas (janela perde foco, troca de aba, etc.). */
export const resetInputState = () => {
  (Object.keys(inputState) as InputKey[]).forEach((k) => {
    inputState[k] = false;
  });
};
