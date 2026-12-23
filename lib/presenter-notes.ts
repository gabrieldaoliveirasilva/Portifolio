// Notas do apresentador: elementos com a classe "presenter-only" (como as seções
// "Como apresentar") ficam ocultos quando o atributo abaixo está no <html>.
// A escolha fica salva no navegador e vale para todas as páginas.
export const PRESENTER_NOTES_ATTRIBUTE = "data-notas-ocultas";
export const PRESENTER_NOTES_STORAGE_KEY = "portfolio:notas-ocultas";

// Roda no <head>, antes da primeira pintura, para as notas não piscarem na tela
// quando o modo de apresentação já estiver ligado.
export const PRESENTER_NOTES_BOOT_SCRIPT = `try{if(localStorage.getItem("${PRESENTER_NOTES_STORAGE_KEY}")==="1"){document.documentElement.setAttribute("${PRESENTER_NOTES_ATTRIBUTE}","")}}catch(e){}`;
