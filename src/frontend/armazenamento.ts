// O navegador pode negar acesso ao armazenamento ou ficar sem espaço.
// As preferências e a retomada são opcionais para jogar na aba atual.
type Scope = 'localStorage' | 'sessionStorage'

export function load(key: string, scope: Scope = 'localStorage') {
  try {
    return window[scope].getItem(key)
  } catch {
    return null
  }
}

export function save(key: string, value: string | null, scope: Scope = 'localStorage') {
  try {
    if (value === null) window[scope].removeItem(key)
    else window[scope].setItem(key, value)
  } catch {
    // A sessão ativa continua em memória.
  }
}
