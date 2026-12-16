export function ponerTema(tema: string) {
    document.documentElement.dataset.tema = tema
    localStorage.setItem('tema', tema)
}

ponerTema(localStorage.getItem('tema') ?? 'claro')