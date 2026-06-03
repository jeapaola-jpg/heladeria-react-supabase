
import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { construirUsuario } from './authConfig';
import Login from './components/Login';
import CatalogoProductos from './components/CatalogoProductos';

const ETIQUETAS_ROL = {
  admin:    { titulo: 'Vista Administrador',  desc: 'Monitorea costos y rentabilidad de tus productos.' },
  empleado: { titulo: 'Vista Empleado',        desc: 'Consulta el catálogo para gestionar pedidos.' },
  cliente:  { titulo: 'Menú Digital',          desc: 'Explora nuestra carta y realiza tu pedido en línea.' },
};

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [cargandoSesion, setCargandoSesion] = useState(true);
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const [productosPublicos, setProductosPublicos] = useState([]);
  const [cargandoPublico, setCargandoPublico] = useState(false);

  useEffect(() => {
    // Restaura sesión existente al cargar la página
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) setUsuario(construirUsuario(session.user));
      setCargandoSesion(false);
    });

    // Escucha cambios de sesión (logout desde otra pestaña, expiración, etc.)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') setUsuario(null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (usuario) return;
    setCargandoPublico(true);
    async function cargarPublico() {
      const [{ data: prods }, { data: cals }] = await Promise.all([
        supabase.from('productos').select('id, nombre, tipo, precio_publico').order('id'),
        supabase.from('v_calorias_producto').select('producto_id, total_calorias'),
      ]);
      if (prods) {
        const calsMap = {};
        (cals || []).forEach(c => { calsMap[c.producto_id] = c.total_calorias; });
        setProductosPublicos(prods.map(p => ({ ...p, calorias: calsMap[p.id] ?? '—' })));
      }
      setCargandoPublico(false);
    }
    cargarPublico();
  }, [usuario]);

  const cerrarSesion = async () => {
    await supabase.auth.signOut();
    setUsuario(null);
    setMostrarLogin(false);
  };

  if (cargandoSesion) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', fontSize: '18px', color: '#7f8c8d' }}>
         Cargando sesión...
      </div>
    );
  }

  const etiqueta = usuario ? (ETIQUETAS_ROL[usuario.rol] || ETIQUETAS_ROL.cliente) : null;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f5f6fa', padding: '20px' }}>

      {/* HEADER */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', padding: '15px 25px', borderRadius: '12px', boxShadow: '0 2px 10px rgba(0,0,0,0.05)', marginBottom: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div>
            <h2 style={{ margin: 0, color: '#e91e63', fontSize: '20px' }}>Heladería Domenico</h2>
            {usuario && (
              <p style={{ margin: 0, fontSize: '13px', color: '#7f8c8d' }}>
                Bienvenido, <strong style={{ color: '#2c3e50' }}>{usuario.nombre}</strong>
                <span style={{ marginLeft: '6px', backgroundColor: '#f0f0f0', padding: '2px 8px', borderRadius: '10px', fontSize: '11px', textTransform: 'uppercase', fontWeight: 'bold', color: '#555' }}>
                  {usuario.rol}
                </span>
              </p>
            )}
          </div>
        </div>

        {usuario && (
          <button
            onClick={cerrarSesion}
            style={{ backgroundColor: '#2c3e50', color: 'white', border: 'none', padding: '8px 16px', borderRadius: '20px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}
          >
            Cerrar Sesión
          </button>
        )}
      </header>

      {/* CONTENIDO PRINCIPAL */}
      <main>
        {!usuario ? (
          mostrarLogin ? (
            <Login setUsuario={setUsuario} />
          ) : (
            <div style={{ maxWidth: '860px', margin: '0 auto', fontFamily: 'Arial, sans-serif' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', paddingBottom: '16px', borderBottom: '2px solid #f1f2f6' }}>
                <div>
                  <h2 style={{ margin: 0, color: '#31103f', fontSize: '22px', fontWeight: '800' }}>Domenico — Menú Digital</h2>
                  <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#7f8c8d' }}>Consulta nuestros productos, precios y calorías</p>
                </div>
                <button
                  onClick={() => setMostrarLogin(true)}
                  style={{ backgroundColor: '#e91e63', color: '#fff', border: 'none', padding: '10px 22px', borderRadius: '20px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px' }}
                >
                  Iniciar Sesión
                </button>
              </div>

              {cargandoPublico ? (
                <p style={{ textAlign: 'center', padding: '40px', color: '#aaa' }}>Cargando menú…</p>
              ) : productosPublicos.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '40px', color: '#aaa' }}>No hay productos disponibles. Inicia sesión para acceder al menú completo.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 2px 10px rgba(0,0,0,0.06)' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#31103f', color: '#ffb300', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                      <th style={{ padding: '14px 16px', textAlign: 'left' }}>Nombre</th>
                      <th style={{ padding: '14px 16px', textAlign: 'left' }}>Tipo</th>
                      <th style={{ padding: '14px 16px', textAlign: 'right' }}>Precio</th>
                      <th style={{ padding: '14px 16px', textAlign: 'right' }}>Calorías</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productosPublicos.map((p, i) => (
                      <tr key={p.id} style={{ borderBottom: '1px solid #f1f2f6', backgroundColor: i % 2 === 0 ? '#fff' : '#fafafa' }}>
                        <td style={{ padding: '13px 16px', fontWeight: '600', color: '#31103f' }}>{p.nombre}</td>
                        <td style={{ padding: '13px 16px', color: '#7f8c8d', textTransform: 'capitalize', fontSize: '13px' }}>{p.tipo}</td>
                        <td style={{ padding: '13px 16px', textAlign: 'right', color: '#27ae60', fontWeight: '700' }}>${Number(p.precio_publico).toLocaleString('es-CO')}</td>
                        <td style={{ padding: '13px 16px', textAlign: 'right', color: '#ba68c8', fontSize: '13px' }}>🔥 {p.calorias} kcal</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )
        ) : (
          <div>
            <div style={{ backgroundColor: '#fff3e0', border: '1px solid #ffe0b2', borderRadius: '8px', padding: '15px', marginBottom: '25px', textAlign: 'center' }}>
              <h3 style={{ margin: '0 0 5px 0', color: '#e65100' }}>
                 {etiqueta.titulo}
              </h3>
              <p style={{ margin: 0, fontSize: '14px', color: '#666' }}>
                {etiqueta.desc}
              </p>
            </div>

            <CatalogoProductos usuario={usuario} />
          </div>
        )}
      </main>

    </div>
  );
}
