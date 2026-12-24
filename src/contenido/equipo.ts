/** Quiénes somos. Nombres, ciudades y funciones salen del contexto maestro del 22/12/2026: confirmar con los tres antes de publicar. */
export interface Persona { nombre: string; ciudad: string; parte: 'cabeza' | 'torso' | 'cola'; hace: string }
export const EQUIPO: Persona[] = [
  { nombre: 'Rodrigo', ciudad: 'Lima', parte: 'cabeza', hace: 'Conversa contigo, visita tu negocio y ordena qué hace falta.' },
  { nombre: 'Rubén', ciudad: 'Cajamarca', parte: 'torso', hace: 'Construye las webs y los sistemas que lo sostienen.' },
  { nombre: 'Diego', ciudad: 'Cajamarca', parte: 'cola', hace: 'Construye webs, sistemas y las automatizaciones que lo mueven.' },
];
