import { supabase } from './supabaseClient';

// Correos registrados en Supabase con su rol y nombre de display.
// Si el usuario tiene user_metadata.rol configurado en Supabase Dashboard,
// eso tiene prioridad sobre este diccionario.
export const ROLES_POR_CORREO = {
  "drubiano@uniandes.edu.co":   { nombre: "Admin Principal", rol: "admin" },
  "drubiano000@gmail.com":      { nombre: "Empleado Demo",   rol: "empleado" },
  "drubiano@live.com":          { nombre: "Cliente Demo",    rol: "cliente" },
};

// Convierte un authUser de Supabase en el objeto de usuario de la app.
// Orden de prioridad: user_metadata.rol → diccionario por correo → "cliente"
export function construirUsuario(authUser) {
  const email  = (authUser.email || '').toLowerCase().trim();
  const meta   = authUser.user_metadata || {};

  const rol    = meta.rol    || ROLES_POR_CORREO[email]?.rol    || 'cliente';
  const nombre = meta.nombre || ROLES_POR_CORREO[email]?.nombre || 'Cliente';

  return { id: authUser.id, email, nombre, rol };
}
