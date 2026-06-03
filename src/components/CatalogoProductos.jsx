import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

const diseñoProductos = {
  "Dulce de Leche & Sal":   { foto: "/DulcedeLeche&Sal.png",      categoria: "Tradicional",         atributo: "Contraste gourmet dulce-salado", icono: "" },
  "Vainilla Bourbon":       { foto: "/VainillaBourbon.png",       categoria: "Tradicional",         atributo: "Clásico y elegante, con esencia de Madagascar", icono: "" },
  "Blueberry Mint Twist":   { foto: "/BlueberryMintTwist.png",    categoria: "Frutas Naturales",    atributo: "Sabor Insignia Fresco y Vibrante", icono: "" },
  "Mango-Maracuyá":         { foto: "/MangoMaracuyá.png",         categoria: "Frutas Naturales",    atributo: "100% Vegano y Tropical", icono: "" },
  "Chocolate Oscuro 70%":   { foto: "/ChocolateOscuro70%.png",    categoria: "Sin Azúcar",          atributo: "Apto Keto / Diabéticos Premium", icono: "" },
  "Coco Loco Cream":        { foto: "/CocoLocoCream.png",         categoria: "Sin Azúcar",          atributo: "Suave Base de Leche de Coco", icono: "" },
  "Matcha Green Tea":       { foto: "/MatchaGreenTea.png",        categoria: "Con Stevia",          atributo: "Súper antioxidante oriental", icono: "" },
  "Fresas con Crema Light": { foto: "/FresasconCremaLight.png",   categoria: "Con Stevia",          atributo: "Tradición baja en calorías", icono: "" },
  "Pistacho & Oliva":       { foto: "/Pistacho&Oliva.png",        categoria: "Gourmet Especial",    atributo: "Ultra-Premium / Receta de Autor", icono: "" },
  "Açai & Granola":         { foto: "/Açai&Granola.png",          categoria: "Saludable Funcional", atributo: "Energizante / Súper Alimento", icono: "" },
};

const CATEGORIAS_FILTRO = ['Todos', 'Tradicional', 'Frutas Naturales', 'Sin Azúcar', 'Con Stevia', 'Gourmet Especial', 'Saludable Funcional'];

export default function CatalogoProductos({ usuario }) {
  const [productosAdmin, setProductosAdmin] = useState([]);
  const [productosMenu,  setProductosMenu]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  const [carrito,               setCarrito]               = useState([]);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('Todos');
  const [expandido,             setExpandido]             = useState(null);
  const [ingredientesProducto,  setIngredientesProducto]  = useState({});

  const [mostrarModal, setMostrarModal] = useState(false);
  const [totalPedidoModal, setTotalPedidoModal] = useState('');
  const [mensajeErrorStock, setMensajeErrorStock] = useState('');
  const [ventasHoy, setVentasHoy] = useState(0);

  const [ingredientesCRUD, setIngredientesCRUD] = useState([]);
  const [idHovered, setIdHovered] = useState(null);

  const [busquedaProductos, setBusquedaProductos] = useState(''); 
  const [busquedaIngredientes, setBusquedaIngredientes] = useState(''); 

  // Modal para Reabastecer / Eliminar / Vaciar
  const [modalEntrada, setModalEntrada] = useState({
    visible: false,
    tipo: 'reabastecer',
    titulo: '',
    subtitulo: '',
    ingredienteId: null,
    valorInput: ''
  });

  // 💎 NUEVOS ESTADOS PARA EL MODAL FORMULARIO: CREAR INGREDIENTE NUEVO (C DEL CRUD)
  const [modalCrearIngrediente, setModalCrearIngrediente] = useState(false);
  const [nuevoIngrediente, setNuevoIngrediente] = useState({
    nombre: '',
    tipo: 'base', // base o complemento
    precio: '',
    calorias: '',
    inventario: '',
    sabor: '',
    es_sano: true,
    es_vegetariano: false
  });

  const [modalEditarIngrediente, setModalEditarIngrediente] = useState(false);
  const [ingredienteEditando, setIngredienteEditando] = useState({
    id: null, nombre: '', precio: '', calorias: '', inventario: '',
    es_vegetariano: false, es_sano: true, tipo: 'base', sabor: ''
  });

  const rol = usuario?.rol || 'cliente';

  const recargarIngredientesDesdeSupabase = async () => {
    const { data, error } = await supabase
      .from('ingredientes')
      .select('*')
      .order('id', { ascending: true });
    if (!error && data) setIngredientesCRUD(data);
  };

  const cargarVentasHoy = async () => {
    const hoy = new Date().toISOString().split('T')[0];
    const manana = new Date(Date.now() + 86400000).toISOString().split('T')[0];
    const { count } = await supabase
      .from('ventas')
      .select('id', { count: 'exact', head: true })
      .gte('fecha', hoy)
      .lt('fecha', manana);
    setVentasHoy(count ?? 0);
  };

  const procesarVentasCarrito = async (items) => {
    await supabase.from('ventas').insert(
      items.map(p => ({
        producto_id: p.id,
        user_id: usuario.id,
        fecha: new Date().toISOString(),
        cantidad: 1,
        total: p.precio
      }))
    );

    const productoIds = [...new Set(items.map(p => p.id))];
    const { data: rels } = await supabase
      .from('producto_ingrediente')
      .select('producto_id, ingrediente_id')
      .in('producto_id', productoIds);

    if (rels && rels.length > 0) {
      const decrementos = {};
      for (const item of items) {
        rels.filter(r => r.producto_id === item.id)
            .forEach(r => { decrementos[r.ingrediente_id] = (decrementos[r.ingrediente_id] || 0) + 1; });
      }
      const snap = [...ingredientesCRUD];
      for (const [ingId, qty] of Object.entries(decrementos)) {
        const ing = snap.find(i => i.id === Number(ingId));
        if (ing) {
          await supabase
            .from('ingredientes')
            .update({ inventario: Math.max(0, ing.inventario - qty) })
            .eq('id', Number(ingId));
        }
      }
      await recargarIngredientesDesdeSupabase();
    }
    await cargarVentasHoy();
  };

  useEffect(() => {
    setError(null);
    setLoading(true);
    setProductosAdmin([]);
    setProductosMenu([]);

    async function cargarDatos() {
      try {
        if (rol === 'admin') {
          const { data, error } = await supabase
            .from('v_rentabilidad_producto')
            .select('*')
            .order('producto_id', { ascending: true });
          if (error) throw error;
          setProductosAdmin(data ?? []);
        } else {
          const [resProd, resCal] = await Promise.all([
            supabase.from('productos').select('*').order('id', { ascending: true }),
            supabase.from('v_calorias_producto').select('*'),
          ]);
          if (resProd.error) throw resProd.error;
          
          const filasCalories = resCal.error ? [] : (resCal.data ?? []);
          const caloriasMap = {};
          filasCalories.forEach(c => {
            const key = c.producto_id ?? c.id;
            if (key != null) caloriasMap[key] = Number(c.total_calorias ?? 0);
          });

          const mapeados = (resProd.data ?? []).map(p => {
            const normalizado = p.nombre.trim();
            return {
              id:        p.id,
              nombre:    p.nombre,
              precio:    Number(p.precio_publico),
              tipo:      p.tipo,
              calorias:  caloriasMap[p.id] ?? 150,
              categoria: diseñoProductos[normalizado]?.categoria ?? 'Especial',
              foto:      diseñoProductos[normalizado]?.foto      ?? 'https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=500',
              atributo:  diseñoProductos[normalizado]?.atributo  ?? 'Delicia artesanal',
              icono:     diseñoProductos[normalizado]?.icono     ?? '',
            };
          });
          setProductosMenu(mapeados);
        }

        const { data: dataIng } = await supabase.from('ingredientes').select('*').order('id', { ascending: true });
        setIngredientesCRUD(dataIng ?? []);
        if (rol === 'admin' || rol === 'empleado') await cargarVentasHoy();

      } catch (err) {
        console.error('Error cargando datos:', err.message);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    cargarDatos();
  }, [rol]);

  const toggleIngredientes = async (prodId) => {
    if (expandido === prodId) {
      setExpandido(null);
      return;
    }
    setExpandido(prodId);
    if (ingredientesProducto[prodId]) return;

    const { data, error } = await supabase
      .from('producto_ingrediente')
      .select('ingrediente_id, ingredients:ingrediente_id(nombre, calorias, precio)')
      .eq('producto_id', prodId);

    if (!error && data) {
      setIngredientesProducto(prev => ({
        ...prev,
        [prodId]: data.map(d => d.ingredients)
      }));
    }
  };

  const agregarAlCarrito = (p) => setCarrito(prev => [...prev, p]);
  const limpiarCarrito   = () => setCarrito([]);
  const totalCarrito     = () => carrito.reduce((s, p) => s + p.precio, 0).toLocaleString('es-CO');

  const dispararPedidoPremium = async () => {
    setMensajeErrorStock('');

    const idsEnCarrito = [...new Set(carrito.map(p => p.id))];
    const { data: relaciones } = await supabase
      .from('producto_ingrediente')
      .select('ingrediente_id')
      .in('producto_id', idsEnCarrito);

    if (relaciones && relaciones.length > 0) {
      const idsIngredientes = relaciones.map(r => r.ingrediente_id);
      const sinStock = ingredientesCRUD.filter(
        ing => idsIngredientes.includes(ing.id) && ing.inventario <= 0
      );
      if (sinStock.length > 0) {
        const nombres = sinStock.map(i => i.nombre).join(', ');
        setMensajeErrorStock(`Sin stock disponible: ${nombres}. Retira esos productos del pedido o comunícate con el personal.`);
        return;
      }
    }

    await procesarVentasCarrito(carrito);
    setTotalPedidoModal(totalCarrito());
    setMostrarModal(true);
  };

  const cerrarModalYVaciar = () => {
    setMostrarModal(false);
    limpiarCarrito();
  };

  const abrirModalReabastecer = (id, nombre) => {
    setModalEntrada({
      visible: true,
      tipo: 'reabastecer',
      titulo: 'Reabastecer Inventario',
      subtitulo: `¿Cuántas unidades ingresaron para ${nombre}?:`,
      ingredienteId: id,
      valorInput: '20'
    });
  };

  const abrirModalEliminar = (id, nombre) => {
    setModalEntrada({
      visible: true,
      tipo: 'eliminar',
      titulo: 'Confirmar Eliminación',
      subtitulo: `¿Estás seguro de eliminar el insumo "${nombre}" por completo del sistema Domenico?`,
      ingredienteId: id,
      valorInput: ''
    });
  };

  const abrirModalVaciarComplementos = () => {
    setModalEntrada({
      visible: true,
      tipo: 'vaciar',
      titulo: 'Renovación de Jornada',
      subtitulo: '¿Deseas vaciar y reiniciar a 0 uds el stock de todos los complementos del catálogo?',
      ingredienteId: null,
      valorInput: ''
    });
  };

  const procesarModalEntrada = async () => {
    const { tipo, ingredienteId, valorInput } = modalEntrada;

    if (tipo === 'reabastecer') {
      const cantidad = parseInt(valorInput);
      if (!isNaN(cantidad) && cantidad > 0) {
        await supabase.rpc('reabastecer_ingrediente', { ingrediente_id: ingredienteId, cantidad_nueva: cantidad });
      }
    } else if (tipo === 'eliminar') {
      await supabase.from('ingredientes').delete().eq('id', ingredienteId);
    } else if (tipo === 'vaciar') {
      await supabase.rpc('vaciar_complementos');
    }

    await recargarIngredientesDesdeSupabase();
    setModalEntrada(prev => ({ ...prev, visible: false, valorInput: '' }));
  };

  // 💎 FUNCIÓN QUE MAPEA E INSERTA EL NUEVO INGREDIENTE EN SUPABASE
  const guardarNuevoIngrediente = async (e) => {
    e.preventDefault();
    if (!nuevoIngrediente.nombre) return;

    const { error } = await supabase
      .from('ingredientes')
      .insert([{
        nombre: nuevoIngrediente.nombre,
        tipo: nuevoIngrediente.tipo,
        precio: parseFloat(nuevoIngrediente.precio) || null,
        calorias: parseInt(nuevoIngrediente.calorias) || 0,
        inventario: parseInt(nuevoIngrediente.inventario) || 0,
        sabor: nuevoIngrediente.tipo === 'base' ? nuevoIngrediente.sabor : null,
        es_sano: nuevoIngrediente.es_sano,
        es_vegetariano: nuevoIngrediente.es_vegetariano
      }]);

    if (error) {
      alert('Error guardando en Supabase: ' + error.message);
    } else {
      await recargarIngredientesDesdeSupabase();
      setModalCrearIngrediente(false);
      setNuevoIngrediente({ nombre: '', tipo: 'base', precio: '', calorias: '', inventario: '', sabor: '', es_sano: true, es_vegetariano: false });
    }
  };

  const abrirModalEditar = (ing) => {
    setIngredienteEditando({
      id: ing.id,
      nombre: ing.nombre,
      precio: ing.precio ?? '',
      calorias: ing.calorias,
      inventario: ing.inventario,
      es_vegetariano: ing.es_vegetariano ?? false,
      es_sano: ing.es_sano ?? true,
      tipo: ing.tipo,
      sabor: ing.sabor ?? ''
    });
    setModalEditarIngrediente(true);
  };

  const guardarEdicionIngrediente = async (e) => {
    e.preventDefault();
    const { error } = await supabase
      .from('ingredientes')
      .update({
        nombre: ingredienteEditando.nombre,
        precio: parseFloat(ingredienteEditando.precio) || null,
        calorias: parseInt(ingredienteEditando.calorias) || 0,
        inventario: parseInt(ingredienteEditando.inventario) || 0,
        es_vegetariano: ingredienteEditando.es_vegetariano,
        es_sano: ingredienteEditando.es_sano,
        tipo: ingredienteEditando.tipo,
        sabor: ingredienteEditando.tipo === 'base' ? ingredienteEditando.sabor : null
      })
      .eq('id', ingredienteEditando.id);

    if (error) {
      alert('Error al actualizar: ' + error.message);
    } else {
      await recargarIngredientesDesdeSupabase();
      setModalEditarIngrediente(false);
    }
  };

  const productosFiltrados = (rol === 'admin' ? productosAdmin : productosMenu).filter(p => {
    const término = busquedaProductos.toLowerCase().trim();
    if (!término) {
      return categoriaSeleccionada === 'Todos' || (p.categoria && p.categoria === categoriaSeleccionada);
    }
    const idProd = rol === 'admin' ? String(p.producto_id) : String(p.id);
    const cumpleBusqueda = idProd === término || p.nombre.toLowerCase().includes(término);
    const cumpleCategoria = categoriaSeleccionada === 'Todos' || (p.categoria && p.categoria === categoriaSeleccionada);
    return cumpleBusqueda && cumpleCategoria;
  });

  const ingredientesFiltrados = ingredientesCRUD.filter(ing => {
    const término = busquedaIngredientes.toLowerCase().trim();
    if (!término) return true;
    return String(ing.id) === término || ing.nombre.toLowerCase().includes(término);
  });

  return (
    <div style={{ fontFamily: "'Poppins', Arial, sans-serif", width: '100%', boxSizing: 'border-box' }}>
      
      {/* BRANDING HEADER COMPARTIDO */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px', marginBottom: '10px', paddingBottom: '15px', borderBottom: '2px solid #f1f2f6', width: '100%' }}>
        <img src="/dom.png" alt="Domenico Heladería Logo" style={{ width: '50px', height: 'auto', objectFit: 'contain' }} />
        <h1 style={{ fontSize: '40px', fontWeight: '900', color: '#31103f', margin: 0, letterSpacing: '-0.5px' }}>
          Domenico 
        </h1>
      </div>

      {(rol === 'admin' || rol === 'empleado') && (
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
          <div style={{ backgroundColor: '#31103f', color: '#ffb300', padding: '8px 28px', borderRadius: '20px', fontSize: '14px', fontWeight: '800', letterSpacing: '0.5px', boxShadow: '0 2px 8px rgba(49,16,63,0.15)' }}>
            Ventas hoy: {ventasHoy}
          </div>
        </div>
      )}

      {/* ── INTERFAZ DEL MODAL DE ENTRADA PERSONALIZADO UI/UX (REABASTECER / ELIMINAR) ── */}
      {modalEntrada.visible && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(49, 16, 63, 0.55)', backdropFilter: 'blur(8px)', zIndex: 10000, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ backgroundColor: '#31103f', border: '2px solid #ffb300', borderRadius: '24px', padding: '35px', width: '460px', boxShadow: '0 20px 45px rgba(0,0,0,0.6)', textAlign: 'center', boxSizing: 'border-box' }}>
            <h3 style={{ color: '#ffb300', margin: '0 0 12px 0', fontSize: '22px', fontWeight: '800' }}>{modalEntrada.titulo}</h3>
            <p style={{ color: '#fff', fontSize: '15px', fontWeight: '400', margin: '0 0 20px 0', lineHeight: '1.5' }}>{modalEntrada.subtitulo}</p>
            {modalEntrada.tipo === 'reabastecer' && (
              <input type="number" value={modalEntrada.valorInput} onChange={(e) => setModalEntrada(prev => ({ ...prev, valorInput: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.08)', border: '1px solid #ffb300', borderRadius: '12px', padding: '12px', color: '#fff', fontSize: '16px', textAlign: 'center', marginBottom: '25px', outline: 'none', boxSizing: 'border-box' }} autoFocus />
            )}
            <div style={{ display: 'flex', gap: '15px', justifyContent: 'center' }}>
              <button onClick={() => setModalEntrada(prev => ({ ...prev, visible: false }))} style={{ backgroundColor: 'transparent', color: '#ffb300', border: '1px solid #ffb300', padding: '10px 25px', borderRadius: '30px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>Cancelar</button>
              <button onClick={procesarModalEntrada} style={{ backgroundColor: modalEntrada.tipo === 'eliminar' ? '#c0392b' : '#ffb300', color: modalEntrada.tipo === 'eliminar' ? '#fff' : '#31103f', border: 'none', padding: '10px 30px', borderRadius: '30px', fontSize: '14px', fontWeight: '800', cursor: 'pointer' }}>{modalEntrada.tipo === 'eliminar' ? 'Confirmar' : 'Aceptar'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── 💎 MODAL FORMULARIO PREMIUM: CREAR NUEVO INGREDIENTE EN SUPABASE ── */}
      {modalCrearIngrediente && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(49, 16, 63, 0.6)', backdropFilter: 'blur(10px)', zIndex: 10001, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <form onSubmit={guardarNuevoIngrediente} style={{ backgroundColor: '#31103f', border: '2px solid #ffb300', borderRadius: '28px', padding: '35px', width: '480px', boxShadow: '0 25px 50px rgba(0,0,0,0.7)', boxSizing: 'border-box' }}>
            <h3 style={{ color: '#ffb300', margin: '0 0 25px 0', fontSize: '24px', fontWeight: '800', textAlign: 'center' }}>✨ Nuevo Insumo Gourmet</h3>
            
            <div style={{ marginBottom: '16px' }}>
              <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Nombre del Ingrediente:</label>
              <input type="text" required value={nuevoIngrediente.nombre} onChange={(e) => setNuevoIngrediente(prev => ({ ...prev, nombre: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} placeholder="Ej: Salsa de Caramelo Salado" />
            </div>

            <div style={{ marginBottom: '16px', display: 'flex', gap: '15px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Tipo:</label>
                <select value={nuevoIngrediente.tipo} onChange={(e) => setNuevoIngrediente(prev => ({ ...prev, tipo: e.target.value }))} style={{ width: '100%', backgroundColor: '#31103f', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px', color: '#fff', fontSize: '14px', outline: 'none' }}>
                  <option value="base">Base (Helado)</option>
                  <option value="complemento">Complemento (Topping)</option>
                </select>
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Precio ($):</label>
                <input type="number" required value={nuevoIngrediente.precio} onChange={(e) => setNuevoIngrediente(prev => ({ ...prev, precio: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} placeholder="0" />
              </div>
            </div>

            {nuevoIngrediente.tipo === 'base' && (
              <div style={{ marginBottom: '16px' }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Sabor (solo bases):</label>
                <input type="text" value={nuevoIngrediente.sabor} onChange={(e) => setNuevoIngrediente(prev => ({ ...prev, sabor: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} placeholder="Ej: Vainilla" />
              </div>
            )}

            <div style={{ marginBottom: '16px', display: 'flex', gap: '15px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Calorías (kcal):</label>
                <input type="number" required value={nuevoIngrediente.calorias} onChange={(e) => setNuevoIngrediente(prev => ({ ...prev, calorias: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} placeholder="45" />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Stock de Entrada:</label>
                <input type="number" required value={nuevoIngrediente.inventario} onChange={(e) => setNuevoIngrediente(prev => ({ ...prev, inventario: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} placeholder="50" />
              </div>
            </div>

            <div style={{ marginBottom: '25px', display: 'flex', gap: '20px' }}>
              <label style={{ color: '#fff', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input type="checkbox" checked={nuevoIngrediente.es_sano} onChange={(e) => setNuevoIngrediente(prev => ({ ...prev, es_sano: e.target.checked }))} style={{ width: '18px', height: '18px', accentColor: '#ffb300' }} />
                Insumo Saludable (🍏)
              </label>
              <label style={{ color: '#fff', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input type="checkbox" checked={nuevoIngrediente.es_vegetariano} onChange={(e) => setNuevoIngrediente(prev => ({ ...prev, es_vegetariano: e.target.checked }))} style={{ width: '18px', height: '18px', accentColor: '#ffb300' }} />
                Vegetariano (🌱)
              </label>
            </div>

            <div style={{ display: 'flex', gap: '15px', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setModalCrearIngrediente(false)} style={{ backgroundColor: 'transparent', color: '#ffb300', border: '1px solid #ffb300', padding: '10px 22px', borderRadius: '30px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>Cancelar</button>
              <button type="submit" style={{ backgroundColor: '#ffb300', color: '#31103f', border: 'none', padding: '10px 30px', borderRadius: '30px', fontSize: '14px', fontWeight: '800', cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>Guardar en Supabase</button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL FORMULARIO: EDITAR INGREDIENTE EXISTENTE ── */}
      {modalEditarIngrediente && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(49, 16, 63, 0.6)', backdropFilter: 'blur(10px)', zIndex: 10002, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <form onSubmit={guardarEdicionIngrediente} style={{ backgroundColor: '#31103f', border: '2px solid #ffb300', borderRadius: '28px', padding: '35px', width: '480px', boxShadow: '0 25px 50px rgba(0,0,0,0.7)', boxSizing: 'border-box' }}>
            <h3 style={{ color: '#ffb300', margin: '0 0 25px 0', fontSize: '24px', fontWeight: '800', textAlign: 'center' }}>✏️ Editar Insumo #{ingredienteEditando.id}</h3>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Nombre:</label>
              <input type="text" required value={ingredienteEditando.nombre} onChange={(e) => setIngredienteEditando(prev => ({ ...prev, nombre: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} />
            </div>

            <div style={{ marginBottom: '16px', display: 'flex', gap: '15px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Precio ($):</label>
                <input type="number" value={ingredienteEditando.precio} onChange={(e) => setIngredienteEditando(prev => ({ ...prev, precio: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} placeholder="0" />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Calorías (kcal):</label>
                <input type="number" required value={ingredienteEditando.calorias} onChange={(e) => setIngredienteEditando(prev => ({ ...prev, calorias: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} />
              </div>
            </div>

            <div style={{ marginBottom: '16px', display: 'flex', gap: '15px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Inventario (uds):</label>
                <input type="number" required value={ingredienteEditando.inventario} onChange={(e) => setIngredienteEditando(prev => ({ ...prev, inventario: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Tipo:</label>
                <select value={ingredienteEditando.tipo} onChange={(e) => setIngredienteEditando(prev => ({ ...prev, tipo: e.target.value }))} style={{ width: '100%', backgroundColor: '#31103f', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px', color: '#fff', fontSize: '14px', outline: 'none' }}>
                  <option value="base">Base (Helado)</option>
                  <option value="complemento">Complemento (Topping)</option>
                </select>
              </div>
            </div>

            {ingredienteEditando.tipo === 'base' && (
              <div style={{ marginBottom: '16px' }}>
                <label style={{ color: '#ffb300', fontSize: '13px', fontWeight: 'bold', display: 'block', marginBottom: '6px' }}>Sabor (solo bases):</label>
                <input type="text" value={ingredienteEditando.sabor} onChange={(e) => setIngredienteEditando(prev => ({ ...prev, sabor: e.target.value }))} style={{ width: '100%', backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,179,0,0.4)', borderRadius: '10px', padding: '10px 14px', color: '#fff', fontSize: '14px', outline: 'none', boxSizing: 'border-box' }} placeholder="Ej: Vainilla" />
              </div>
            )}

            <div style={{ marginBottom: '25px', display: 'flex', gap: '20px' }}>
              <label style={{ color: '#fff', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input type="checkbox" checked={ingredienteEditando.es_sano} onChange={(e) => setIngredienteEditando(prev => ({ ...prev, es_sano: e.target.checked }))} style={{ width: '18px', height: '18px', accentColor: '#ffb300' }} />
                Insumo Saludable (🍏)
              </label>
              <label style={{ color: '#fff', fontSize: '14px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input type="checkbox" checked={ingredienteEditando.es_vegetariano} onChange={(e) => setIngredienteEditando(prev => ({ ...prev, es_vegetariano: e.target.checked }))} style={{ width: '18px', height: '18px', accentColor: '#ffb300' }} />
                Vegetariano (🌱)
              </label>
            </div>

            <div style={{ display: 'flex', gap: '15px', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setModalEditarIngrediente(false)} style={{ backgroundColor: 'transparent', color: '#ffb300', border: '1px solid #ffb300', padding: '10px 22px', borderRadius: '30px', fontSize: '14px', fontWeight: '700', cursor: 'pointer' }}>Cancelar</button>
              <button type="submit" style={{ backgroundColor: '#ffb300', color: '#31103f', border: 'none', padding: '10px 30px', borderRadius: '30px', fontSize: '14px', fontWeight: '800', cursor: 'pointer', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }}>Guardar Cambios</button>
            </div>
          </form>
        </div>
      )}

      {/* BARRA DE BÚSQUEDA GENERAL DE PRODUCTOS */}
      <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '20px', width: '100%' }}>
        <input type="text" value={busquedaProductos} onChange={(e) => setBusquedaProductos(e.target.value)} placeholder="🔍 Buscar producto escribiendo el ID exacto o el Nombre..." style={{ width: '100%', maxWidth: '600px', padding: '12px 20px', borderRadius: '30px', border: '1px solid #dee2e6', fontSize: '14px', outline: 'none' }} />
      </div>

      {/* VISTA 1: ADMINISTRADOR */}
      {rol === 'admin' && (
        <div style={{ overflowX: 'auto', padding: '10px' }}>
          {productosFiltrados.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '30px', color: '#888' }}>No se encontraron productos coincidentes.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 8px', backgroundColor: 'transparent' }}>
              <thead>
                <tr style={{ backgroundColor: '#31103f', color: '#ffb300', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '1px' }}>
                  <th style={{ padding: '16px', textAlign: 'left', borderRadius: '12px 0 0 12px' }}>ID</th>
                  <th style={{ padding: '16px', textAlign: 'left' }}>Producto Premium</th>
                  <th style={{ padding: '16px', textAlign: 'right' }}>Precio Público</th>
                  <th style={{ padding: '16px', textAlign: 'right' }}>Costo Base</th>
                  <th style={{ padding: '16px', textAlign: 'right' }}>Rentabilidad</th>
                  <th style={{ padding: '16px', textAlign: 'center', borderRadius: '0 12px 12px 0' }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {productosFiltrados.map(prod => {
                  const datosDiseño = diseñoProductos[prod.nombre.trim()] || { foto: "/placeholder.png" };
                  return (
                    <tr key={prod.producto_id} style={{ backgroundColor: '#fff', boxShadow: '0 4px 12px rgba(74, 21, 75, 0.05)', borderRadius: '12px' }}>
                      <td style={{ padding: '16px', color: '#7f8c8d', fontSize: '14px', fontWeight: 'bold', borderRadius: '12px 0 0 12px' }}>#{prod.producto_id}</td>
                      <td style={{ padding: '16px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                          <div style={{ width: '45px', height: '45px', borderRadius: '50%', overflow: 'hidden', border: '2px solid #ffb300', backgroundColor: '#31103f' }}>
                            <img src={datosDiseño.foto} alt={prod.nombre} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          </div>
                          <div>
                            <span style={{ fontSize: '13px', color: '#ba68c8', fontWeight: 'bold', textTransform: 'uppercase', display: 'block' }}>{datosDiseño.categoria}</span>
                            <span style={{ fontSize: '16px', fontWeight: '800', color: '#2c3e50' }}>{prod.nombre}</span>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '16px', textAlign: 'right', color: '#27ae60', fontWeight: '800' }}>${Number(prod.precio_publico).toLocaleString('es-CO')}</td>
                      <td style={{ padding: '16px', textAlign: 'right', color: '#c0392b' }}>${Number(prod.costo).toLocaleString('es-CO')}</td>
                      <td style={{ padding: '16px', textAlign: 'right' }}>
                        <span style={{ backgroundColor: '#fff3e0', color: '#e65100', padding: '6px 12px', borderRadius: '20px', fontWeight: '800' }}>+${Number(prod.rentabilidad).toLocaleString('es-CO')}</span>
                      </td>
                      <td style={{ padding: '16px', textAlign: 'center', borderRadius: '0 12px 12px 0' }}>
                        <button onClick={async () => { await procesarVentasCarrito([{ id: prod.producto_id, precio: Number(prod.precio_publico) }]); alert(`🎉 Venta registrada para: ${prod.nombre}`); }} style={{ backgroundColor: '#e91e63', color: '#fff', border: 'none', padding: '8px 18px', borderRadius: '25px', cursor: 'pointer', fontWeight: 'bold' }}>Vender</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {/* TABLA DINÁMICA CRUD DE INGREDIENTES PARA EL ADMINISTRADOR */}
          <div style={{ marginTop: '40px', padding: '20px', backgroundColor: '#fff', borderRadius: '16px', boxShadow: '0 4px 12px rgba(74, 21, 75, 0.05)' }}>
            <h3 style={{ color: '#31103f', margin: '0 0 20px 0', fontSize: '20px', fontWeight: '800' }}>⚙️ Panel CRUD de Inventario e Insumos</h3>
            <input type="text" value={busquedaIngredientes} onChange={(e) => setBusquedaIngredientes(e.target.value)} placeholder="🔍 Buscar ingrediente por ID o Nombre..." style={{ width: '100%', padding: '10px 15px', borderRadius: '8px', border: '1px solid #dee2e6', marginBottom: '20px', fontSize: '13.5px', outline: 'none' }} />

            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #31103f', color: '#31103f', textAlign: 'left', fontSize: '14px', fontWeight: 'bold' }}>
                  <th style={{ padding: '10px' }}>ID</th>
                  <th style={{ padding: '10px' }}>Ingrediente</th>
                  <th style={{ padding: '10px' }}>Tipo</th>
                  <th style={{ padding: '10px', textAlign: 'right' }}>Calorías</th>
                  <th style={{ padding: '10px', textAlign: 'right' }}>Stock Actual</th>
                  <th style={{ padding: '10px', textAlign: 'center' }}>Acciones Operativas</th>
                </tr>
              </thead>
              <tbody>
                {ingredientesFiltrados.map(ing => (
                  <tr key={ing.id} style={{ borderBottom: '1px solid #eee', fontSize: '14px' }}>
                    <td style={{ padding: '10px', fontWeight: 'bold' }}>#{ing.id}</td>
                    <td style={{ padding: '10px' }}>{ing.nombre} {ing.es_sano ? '🍏' : '⚠️'}</td>
                    <td style={{ padding: '10px', textTransform: 'capitalize', color: '#7f8c8d' }}>{ing.tipo}</td>
                    <td style={{ padding: '10px', textAlign: 'right' }}>{ing.calorias} kcal</td>
                    <td style={{ padding: '10px', textAlign: 'right', fontWeight: 'bold', color: ing.inventario < 15 ? '#c0392b' : '#27ae60' }}>{ing.inventario} uds</td>
                    <td style={{ padding: '10px', textAlign: 'center' }}>
                      <button onClick={() => abrirModalReabastecer(ing.id, ing.nombre)} style={{ backgroundColor: '#27ae60', color: '#fff', border: 'none', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', marginRight: '8px', fontSize: '12px', fontWeight: '700' }}>Reabastecer 📦</button>
                      <button onClick={() => abrirModalEditar(ing)} style={{ backgroundColor: '#1565c0', color: '#fff', border: 'none', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', marginRight: '8px', fontSize: '12px', fontWeight: '700' }}>Editar ✏️</button>
                      <button onClick={() => abrirModalEliminar(ing.id, ing.nombre)} style={{ backgroundColor: '#c0392b', color: '#fff', border: 'none', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}>Eliminar 🗑️</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ display: 'flex', gap: '12px' }}>
              {/* 💎 EL BOTÓN AHORA ABRE EL NUEVO MODAL DE INSERCIÓN REAL */}
              <button onClick={() => setModalCrearIngrediente(true)} style={{ backgroundColor: '#31103f', color: '#ffb300', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>➕ Crear Nuevo Insumo</button>
              <button onClick={abrirModalVaciarComplementos} style={{ backgroundColor: '#ff9800', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>🔄 Poner Complementos a 0</button>
            </div>
          </div>
        </div>
      )}

      {/* VISTA 2: EMPLEADO */}
      {rol === 'empleado' && (
        <div style={{ padding: '10px' }}>
          <div style={{ backgroundColor: '#e3f2fd', border: '1px solid #90caf9', borderRadius: '8px', padding: '12px 16px', marginBottom: '20px', fontSize: '14px', color: '#1565c0' }}>
            📋 Catálogo de referencia para toma de pedidos — precios al público, sin datos de costo.
          </div>
          {productosFiltrados.length === 0 ? (
            <p style={{ textAlign: 'center', padding: '30px', color: '#888' }}>No se encontraron productos coincidentes.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#fff', boxShadow: '0 2px 8px rgba(0,0,0,0.07)', borderRadius: '8px', overflow: 'hidden' }}>
              <thead>
                <tr style={{ backgroundColor: '#1565c0', color: '#fff', fontSize: '12px', textTransform: 'uppercase' }}>
                  <th style={{ padding: '13px 14px', textAlign: 'left' }}>Producto</th>
                  <th style={{ padding: '13px 14px', textAlign: 'left' }}>Categoría</th>
                  <th style={{ padding: '13px 14px', textAlign: 'left' }}>Tipo</th>
                  <th style={{ padding: '13px 14px', textAlign: 'right' }}>Calorías</th>
                  <th style={{ padding: '13px 14px', textAlign: 'right' }}>Precio al Cliente</th>
                </tr>
              </thead>
              <tbody>
                {productosFiltrados.map(prod => (
                  <tr key={prod.id} style={{ borderBottom: '1px solid #dee2e6' }}>
                    <td style={{ padding: '12px 14px', fontWeight: 'bold' }}>{prod.nombre}</td>
                    <td style={{ padding: '12px 14px', color: '#555', fontSize: '13px' }}>{prod.categoria}</td>
                    <td style={{ padding: '12px 14px', color: '#888', fontSize: '13px', textTransform: 'capitalize' }}>{prod.tipo}</td>
                    <td style={{ padding: '12px 14px', textAlign: 'right', color: '#ba68c8', fontSize: '13px' }}>🔥 {prod.calorias} kcal</td>
                    <td style={{ padding: '12px 14px', textAlign: 'right', color: '#27ae60', fontWeight: 'bold', fontSize: '16px' }}>${prod.precio.toLocaleString('es-CO')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* TABLA DE SUMINISTROS Y REABASTECIMIENTO DIARIO PARA EL EMPLEADO */}
          <div style={{ marginTop: '30px', padding: '20px', backgroundColor: '#fff', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)' }}>
            <h3 style={{ color: '#1565c0', margin: '0 0 15px 0', fontSize: '18px', fontWeight: '800' }}>📦 Control de Stock y Suministros Diarios</h3>
            <input type="text" value={busquedaIngredientes} onChange={(e) => setBusquedaIngredientes(e.target.value)} placeholder="🔍 Filtrar ingrediente por ID o Nombre..." style={{ width: '100%', padding: '10px 15px', borderRadius: '8px', border: '1px solid #dee2e6', marginBottom: '20px', fontSize: '13px', outline: 'none' }} />

            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid #1565c0', color: '#1565c0', textAlign: 'left', fontSize: '13px' }}>
                  <th style={{ padding: '10px' }}>Insumo</th>
                  <th style={{ padding: '10px' }}>Tipo</th>
                  <th style={{ padding: '10px', textAlign: 'right' }}>Inventario</th>
                  <th style={{ padding: '10px', textAlign: 'center' }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {ingredientesFiltrados.map(ing => (
                  <tr key={ing.id} style={{ borderBottom: '1px solid #f1f2f6', fontSize: '13.5px' }}>
                    <td style={{ padding: '10px', fontWeight: '600' }}>{ing.nombre}</td>
                    <td style={{ padding: '10px', textTransform: 'capitalize', color: '#7f8c8d' }}>{ing.tipo}</td>
                    <td style={{ padding: '10px', textAlign: 'right', fontWeight: 'bold', color: ing.inventario < 15 ? '#c0392b' : '#27ae60' }}>{ing.inventario} uds</td>
                    <td style={{ padding: '10px', textAlign: 'center' }}>
                      <button onClick={() => abrirModalReabastecer(ing.id, ing.nombre)} style={{ backgroundColor: '#1565c0', color: '#fff', border: 'none', padding: '6px 16px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '700', marginRight: '8px' }}>Surtir 📥</button>
                      <button onClick={() => abrirModalEditar(ing)} style={{ backgroundColor: '#1565c0', color: '#fff', border: 'none', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', marginRight: '8px', fontSize: '12px', fontWeight: '700' }}>Editar ✏️</button>
                      <button onClick={() => abrirModalEliminar(ing.id, ing.nombre)} style={{ backgroundColor: '#c0392b', color: '#fff', border: 'none', padding: '5px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: '700' }}>Eliminar 🗑️</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button onClick={() => setModalCrearIngrediente(true)} style={{ backgroundColor: '#31103f', color: '#ffb300', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>➕ Crear Nuevo Insumo</button>
              <button onClick={abrirModalVaciarComplementos} style={{ backgroundColor: '#ff9800', color: '#fff', border: 'none', padding: '10px 20px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>🔄 Poner Complementos a 0</button>
            </div>
          </div>
        </div>
      )}

      {/* VISTA 3: CLIENTE */}
      {rol !== 'admin' && rol !== 'empleado' && (
        <div style={{ position: 'relative', width: '100%' }}>
          {/* POPUP DE AVISO MODAL */}
          {mostrarModal && (
            <div style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(49, 16, 63, 0.45)', backdropFilter: 'blur(8px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999 }}>
              <div style={{ backgroundColor: '#31103f', border: '2px solid #ffb300', borderRadius: '24px', padding: '35px', width: '450px', boxShadow: '0 20px 40px rgba(0,0,0,0.5)', textAlign: 'center', boxSizing: 'border-box' }}>
                <h3 style={{ color: '#ffb300', margin: '0 0 15px 0', fontSize: '24px', fontWeight: '800' }}>¡Pedido Confirmado!</h3>
                <p style={{ color: '#ff9800', fontSize: '16px', fontWeight: '600', margin: '0 0 25px 0', lineHeight: '1.6' }}>Pedido enviado a cocina por un valor de ${totalPedidoModal} COP.</p>
                <button onClick={cerrarModalYVaciar} style={{ backgroundColor: '#ffb300', color: '#31103f', border: 'none', padding: '12px 35px', borderRadius: '30px', fontSize: '15px', fontWeight: '800', cursor: 'pointer' }}>Entendido</button>
              </div>
            </div>
          )}

          {/* BARRA DE FILTROS COMERCIALES */}
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '35px', width: '100%' }}>
            {CATEGORIAS_FILTRO.map(cat => (
              <button key={cat} onClick={() => setCategoriaSeleccionada(cat)} style={{ padding: '10px 22px', borderRadius: '25px', border: categoriaSeleccionada === cat ? 'none' : '1px solid #dee2e6', backgroundColor: categoriaSeleccionada === cat ? '#4a154b' : '#fff', color: categoriaSeleccionada === cat ? '#ffb300' : '#555', cursor: 'pointer', fontWeight: '700', fontSize: '13px', transition: 'all 0.3s ease' }}>
                {cat}
              </button>
            ))}
          </div>

          {/* DISEÑO EN DOS COLUMNAS ANCHAS */}
          <div style={{ display: 'flex', gap: '30px', alignItems: 'flex-start', width: '100%', boxSizing: 'border-box' }}>
            {/* COLUMNA IZQUIERDA: RESUMEN DEL PEDIDO */}
            <div style={{ width: '320px', minWidth: '320px', position: 'sticky', top: '20px', boxSizing: 'border-box' }}>
              <div style={{ backgroundColor: '#fff3e0', borderRadius: '20px', border: '1px solid #ffe0b2', padding: '25px', boxShadow: '0 4px 15px rgba(230,81,0,0.05)' }}>
                <h4 style={{ margin: '0 0 15px 0', color: '#e65100', fontSize: '18px', fontWeight: '800', textAlign: 'center', borderBottom: '1px solid #ffe0b2', paddingBottom: '10px' }}>Resumen del Pedido</h4>
                {carrito.length === 0 ? (
                  <p style={{ textAlign: 'center', color: '#7f8c8d', fontSize: '14px', margin: '20px 0', fontStyle: 'italic' }}>Selecciona tus productos favoritos a la derecha para armar tu orden.</p>
                ) : (
                  <div>
                    <div style={{ maxHeight: '200px', overflowY: 'auto', marginBottom: '15px', paddingRight: '5px' }}>
                      {carrito.map((item, index) => (
                        <div key={index} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '14px', color: '#31103f', marginBottom: '8px', paddingBottom: '4px', borderBottom: '1px dashed #ffe0b2' }}>
                          <span style={{ fontWeight: '600' }}>{item.nombre}</span>
                          <span style={{ color: '#27ae60', fontWeight: '700' }}>${item.precio.toLocaleString('es-CO')}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ margin: '15px 0', borderTop: '2px solid #ffe0b2', paddingTop: '15px' }}>
                      <span style={{ fontSize: '11px', color: '#e65100', fontWeight: 'bold', display: 'block', letterSpacing: '0.5px' }}>TOTAL A PAGAR:</span>
                      <div style={{ fontSize: '26px', fontWeight: '800', color: '#27ae60', marginTop: '2px' }}>${totalCarrito()} COP</div>
                      <span style={{ fontSize: '12px', color: '#7f8c8d', display: 'block', marginTop: '4px' }}>Cantidades: {carrito.length} {carrito.length === 1 ? 'ítem' : 'ítems'}</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '15px' }}>
                      <button onClick={limpiarCarrito} style={{ width: '100%', backgroundColor: '#7f8c8d', color: '#fff', border: 'none', padding: '10px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '13px' }}>Vaciar Lista</button>
                      {mensajeErrorStock && (
                        <p style={{ color: '#c0392b', fontSize: '12px', margin: '0', padding: '8px 10px', backgroundColor: 'rgba(192,57,43,0.08)', borderRadius: '6px', lineHeight: '1.5' }}>⚠️ {mensajeErrorStock}</p>
                      )}
                      <button onClick={dispararPedidoPremium} style={{ width: '100%', backgroundColor: '#27ae60', color: '#fff', border: 'none', padding: '12px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', boxShadow: '0 4px 12px rgba(39,174,96,0.2)' }}>Finalizar Compra</button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* COLUMNA DERECHA: GRILLA DE PRODUCTOS RESPONSIVA */}
            <div style={{ flex: 1, boxSizing: 'border-box' }}>
              {productosFiltrados.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '30px', color: '#888', fontSize: '15px' }}>No se encontraron productos que coincidan con la búsqueda.</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '25px', width: '100%' }}>
                  {productosFiltrados.map(prod => (
                    <div key={prod.id} style={{ backgroundColor: '#fff', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 8px 24px rgba(74, 21, 75, 0.06)', display: 'flex', flexDirection: 'column', border: '1px solid #f1f2f6' }}>
                      
                      <div onMouseEnter={() => setIdHovered(prod.id)} onMouseLeave={() => setIdHovered(null)} style={{ width: '100%', height: '220px', position: 'relative', backgroundColor: '#2d0933', display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}>
                        <img src={prod.foto} alt={prod.nombre} style={{ width: '100%', height: '100%', objectFit: idHovered === prod.id ? 'contain' : 'cover', transform: idHovered === prod.id ? 'scale(1.05)' : 'scale(1)', transition: 'all 0.3s ease-in-out', cursor: 'pointer' }} onError={(e) => { e.target.src = "https://images.unsplash.com/photo-1563805042-7684c019e1cb?w=500"; }} />
                        <span style={{ position: 'absolute', top: '15px', left: '15px', backgroundColor: 'rgba(255, 179, 0, 0.95)', color: '#31103f', padding: '5px 14px', borderRadius: '15px', fontSize: '11px', fontWeight: '800', textTransform: 'uppercase', zIndex: 2 }}>{prod.categoria}</span>
                      </div>

                      <div style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <div>
                          <h4 style={{ margin: '0 0 6px 0', fontSize: '18px', color: '#31103f', fontWeight: '800' }}>{prod.nombre} <span style={{ fontSize: '12px', color: '#7f8c8d', fontWeight: 'normal' }}>(ID: {prod.id})</span></h4>
                          <p style={{ margin: '0 0 10px 0', fontSize: '13px', color: '#7f8c8d', fontStyle: 'italic', lineHeight: '1.4' }}>{prod.atributo}</p>
                          <button onClick={() => toggleIngredientes(prod.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px', color: '#4a154b', fontWeight: 'bold', padding: '0', marginBottom: '12px', display: 'flex', alignItems: 'center' }}>
                            {expandido === prod.id ? '▲ Ocultar composición' : '▼ Ver ingredientes reales'}
                          </button>
                          {expandido === prod.id && (
                            <div style={{ backgroundColor: '#fdfbf7', border: '1px solid #f5ebd6', borderRadius: '8px', padding: '10px', marginBottom: '12px', fontSize: '12px' }}>
                              {ingredientesProducto[prod.id] ? (
                                <>
                                  {ingredientesProducto[prod.id].map((ing, i) => (
                                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', color: '#555', marginBottom: '4px' }}>
                                      <span>• {ing.nombre}</span>
                                      <span style={{ color: '#ba68c8' }}>{ing.calorias} kcal</span>
                                    </div>
                                  ))}
                                  <div style={{ borderTop: '1px solid #f5ebd6', marginTop: '6px', paddingTop: '6px', fontWeight: 'bold', color: '#4a154b', display: 'flex', justifyContent: 'space-between' }}>
                                    <span>Composición Total:</span>
                                    <span>{prod.calorias} kcal</span>
                                  </div>
                                </>
                              ) : (
                                <p style={{ color: '#aaa', margin: 0 }}>Consultando recetas...</p>
                              )}
                            </div>
                          )}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid #f8f9fa' }}>
                          <span style={{ fontSize: '20px', fontWeight: '800', color: '#27ae60' }}>${prod.precio.toLocaleString('es-CO')}</span>
                          <button onClick={() => agregarAlCarrito(prod)} style={{ backgroundColor: '#31103f', color: '#ffb300', border: 'none', padding: '10px 18px', borderRadius: '25px', cursor: 'pointer', fontWeight: '800', fontSize: '13px' }}>Agregar</button>
                        </div>
                      </div>

                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}