/**
 * inputState — estado de inputs do jogo compartilhado entre
 * teclado (WASD), joystick/d-pad em tela e CLI de testes.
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
  /** Joystick analógico (telemóvel/tablet): -1..1, cima = +Y */
  analogX: 0,
  analogY: 0,
  analogActive: false,
};

export type InputKey = Exclude<keyof typeof inputState, 'analogX' | 'analogY' | 'analogActive'>;

/** Define o estado de uma tecla (d-pad na tela / helpers). */
export const setKey = (key: InputKey, active: boolean) => {
  inputState[key] = active;
};

/** Joystick analógico: x = esquerda/direita, y = cima/baixo (cima positivo). */
export const setAnalog = (x: number, y: number, active = true) => {
  inputState.analogX = Math.max(-1, Math.min(1, x));
  inputState.analogY = Math.max(-1, Math.min(1, y));
  inputState.analogActive = active;
};

export const resetAnalog = () => {
  inputState.analogX = 0;
  inputState.analogY = 0;
  inputState.analogActive = false;
};

/** Solta todas as teclas (janela perde foco, troca de aba, etc.). */
export const resetInputState = () => {
  (Object.keys(inputState) as (keyof typeof inputState)[]).forEach((k) => {
    if (k === 'analogX' || k === 'analogY') inputState[k] = 0;
    else if (k === 'analogActive') inputState[k] = false;
    else inputState[k] = false;
  });
};
