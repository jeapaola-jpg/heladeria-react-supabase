import React, { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient'; // Corregido el import de Supabase al mismo nivel de src

export default function CrudIngredientes() {
  const [ingredientes, setIngredientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Estados para el formulario de agregar/editar
  const [idEditing, setIdEditing] = useState(null);
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState('');
  const [calorias, setCalorias] = useState('');
  const [inventario, setInventario] = useState('0');
  const [esVegetariano, setEsVegetariano] = useState(false);
  const [esSano, setEsSano] = useState(true);
  const [tipo, setTipo] = useState('base');
  const [sabor, setSabor] = useState('');

  // 1. LEER (Consultar todos los ingredientes)
  const fetchIngredientes = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('ingredientes')
        .select('*')
        .order('id', { ascending: true });

      if (error) throw error;
      setIngredientes(data || []);
    } catch (err) {
      setError('Error al cargar ingredientes: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIngredientes();
  }, []);

  // 2. CREAR / ACTUALIZAR
  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      nombre,
      precio: parseFloat(precio),
      calorias: parseInt(calorias),
      inventario: parseInt(inventario),
      es_vegetariano: esVegetariano,
      es_sano: esSano,
      tipo,
      sabor: tipo === 'base' ? sabor : null
    };

    try {
      if (idEditing) {
        const { error } = await supabase
          .from('ingredientes')
          .update(payload)
          .eq('id', idEditing);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('ingredientes')
          .insert([payload]);
        if (error) throw error;
      }
      resetForm();
      fetchIngredientes();
    } catch (err) {
      alert('Error al guardar: ' + err.message);
    }
  };

  // 3. BORRAR
  const handleDelete = async (id) => {
    if (!confirm('¿Seguro que deseas eliminar este ingrediente?')) return;
    try {
      const { error } = await supabase
        .from('ingredientes')
        .delete()
        .eq('id', id);
      if (error) throw error;
      fetchIngredientes();
    } catch (err) {
      alert('Error al eliminar: ' + err.message);
    }
  };

  // 4. REABASTECER (Suma cantidad al inventario actual)
  const handleReabastecer = async (id, inventarioActual) => {
    const cantidad = prompt('¿Cuántas porciones deseas añadir al inventario?');
    if (!cantidad || isNaN(cantidad)) return;

    try {
      const { error } = await supabase
        .from('ingredientes')
        .update({ inventario: inventarioActual + parseInt(cantidad) })
        .eq('id', id);
      if (error) throw error;
      fetchIngredientes();
    } catch (err) {
      alert('Error al reabastecer: ' + err.message);
    }
  };

  // 5. RENOVAR (Si es complemento, pone el inventario en 0)
  const handleRenovar = async (id, tipoIngrediente) => {
    if (tipoIngrediente !== 'complemento') {
      alert('La renovación automática a 0 solo aplica para complementos según la guía.');
      return;
    }
    try {
      const { error } = await supabase
        .from('ingredientes')
        .update({ inventario: 0 })
        .eq('id', id);
      if (error) throw error;
      fetchIngredientes();
    } catch (err) {
      alert('Error al renovar: ' + err.message);
    }
  };

  const startEdit = (ing) => {
    setIdEditing(ing.id);
    setNombre(ing.nombre);
    setPrecio(ing.precio);
    setCalorias(ing.calorias);
    setInventario(ing.inventario);
    setEsVegetariano(ing.es_vegetariano);
    setEsSano(ing.es_sano);
    setTipo(ing.tipo);
    setSabor(ing.sabor || '');
  };

  const resetForm = () => {
    setIdEditing(null);
    setNombre('');
    setPrecio('');
    setCalorias('');
    setInventario('0');
    setEsVegetariano(false);
    setEsSano(true);
    setTipo('base');
    setSabor('');
  };

  if (loading) return <div style={{ padding: '20px', textAlignment: 'center' }}>Cargando ingredientes...</div>;
  if (error) return <div style={{ color: 'red', padding: '20px' }}>{error}</div>;

  return (
    <div style={{ marginTop: '20px', padding: '20px', background: '#fff', borderRadius: '8px', border: '1px solid #ddd' }}>
      <h3 style={{ color: '#333', marginTop: 0 }}>
        {idEditing ? '📝 Editar Ingrediente' : '➕ Agregar Nuevo Ingrediente'}
      </h3>
      
      {/* Formulario con estilos inline simples para evitar fallos */}
      <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px', background: '#f9f9f9', padding: '15px', borderRadius: '6px', marginBottom: '20px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold' }}>Nombre</label>
          <input type="text" value={nombre} onChange={e => setNombre(e.target.value)} required style={{ width: '100%', padding: '6px', marginTop: '4px' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold' }}>Precio ($)</label>
          <input type="number" value={precio} onChange={e => setPrecio(e.target.value)} required style={{ width: '100%', padding: '6px', marginTop: '4px' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold' }}>Calorías</label>
          <input type="number" value={calorias} onChange={e => setCalorias(e.target.value)} required style={{ width: '100%', padding: '6px', marginTop: '4px' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold' }}>Inventario Inicial</label>
          <input type="number" value={inventario} onChange={e => setInventario(e.target.value)} required style={{ width: '100%', padding: '6px', marginTop: '4px' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold' }}>Tipo</label>
          <select value={tipo} onChange={e => setTipo(e.target.value)} style={{ width: '100%', padding: '6px', marginTop: '4px' }}>
            <option value="base">Base</option>
            <option value="complemento">Complemento</option>
          </select>
        </div>
        {tipo === 'base' && (
          <div>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold' }}>Sabor (Solo Bases)</label>
            <input type="text" value={sabor} onChange={e => setSabor(e.target.value)} style={{ width: '100%', padding: '6px', marginTop: '4px' }} />
          </div>
        )}
        <div style={{ display: 'flex', gap: '15px', alignItems: 'center', gridColumn: '1 / -1' }}>
          <label>
            <input type="checkbox" checked={esVegetariano} onChange={e => setEsVegetariano(e.target.checked)} /> ¿Es Vegetariano?
          </label>
          <label>
            <input type="checkbox" checked={esSano} onChange={e => setEsSano(e.target.checked)} /> ¿Es Sano?
          </label>
        </div>
        <div style={{ gridColumn: '1 / -1', textAlignment: 'right', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          {idEditing && <button type="button" onClick={resetForm} style={{ padding: '6px 12px', background: '#ccc', border: 'none', borderRadius: '4px' }}>Cancelar</button>}
          <button type="submit" style={{ padding: '6px 15px', background: '#e91e63', color: 'white', border: 'none', borderRadius: '4px', fontWeight: 'bold', cursor: 'pointer' }}>
            {idEditing ? 'Guardar Cambios' : 'Registrar Ingrediente'}
          </button>
        </div>
      </form>

      {/* Tabla de Listado */}
      <h3 style={{ color: '#333', marginBottom: '10px' }}>📋 Inventario Actual de Ingredientes</h3>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
          <thead style={{ background: '#eee' }}>
            <tr>
              <th style={{ border: '1px solid #ddd', padding: '8px', textAlignment: 'left' }}>Nombre</th>
              <th style={{ border: '1px solid #ddd', padding: '8px', textAlignment: 'left' }}>Tipo</th>
              <th style={{ border: '1px solid #ddd', padding: '8px', textAlignment: 'left' }}>Precio</th>
              <th style={{ border: '1px solid #ddd', padding: '8px', textAlignment: 'left' }}>Calorías</th>
              <th style={{ border: '1px solid #ddd', padding: '8px', textAlignment: 'left' }}>Inventario</th>
              <th style={{ border: '1px solid #ddd', padding: '8px', textAlignment: 'left' }}>Atributos</th>
              <th style={{ border: '1px solid #ddd', padding: '8px', textAlignment: 'center' }}>Acciones Especiales</th>
              <th style={{ border: '1px solid #ddd', padding: '8px', textAlignment: 'center' }}>Gestión</th>
            </tr>
          </thead>
          <tbody>
            {ingredientes.map(ing => (
              <tr key={ing.id} style={{ borderBottom: '1px solid #ddd' }}>
                <td style={{ padding: '8px', fontWeight: 'bold' }}>{ing.nombre} {ing.sabor && `(${ing.sabor})`}</td>
                <td style={{ padding: '8px', textTransform: 'capitalize' }}>
                  <span style={{ padding: '3px 6px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold', background: ing.tipo === 'base' ? '#d1ecf1' : '#f8d7da', color: ing.tipo === 'base' ? '#0c5460' : '#721c24' }}>
                    {ing.tipo}
                  </span>
                </td>
                <td style={{ padding: '8px' }}>${ing.precio}</td>
                <td style={{ padding: '8px' }}>{ing.calorias} kcal</td>
                <td style={{ padding: '8px', fontWeight: 'bold' }}>{ing.inventario} uds</td>
                <td style={{ padding: '8px', fontSize: '12px' }}>
                  {ing.es_vegetariano && <span style={{ color: 'green', display: 'block' }}>🌱 Veggie</span>}
                  {ing.es_sano ? <span style={{ color: 'blue', display: 'block' }}>✅ Sano</span> : <span style={{ color: 'red', display: 'block' }}>⚠️ No Sano</span>}
                </td>
                <td style={{ padding: '8px', textAlignment: 'center' }}>
                  <button onClick={() => handleReabastecer(ing.id, ing.inventario)} style={{ background: '#28a745', color: 'white', fontSize: '12px', padding: '3px 8px', border: 'none', borderRadius: '4px', cursor: 'pointer', marginRight: '5px' }}>🚀 Reabastecer</button>
                  {ing.tipo === 'complemento' && (
                    <button onClick={() => handleRenovar(ing.id, ing.tipo)} style={{ background: '#ffc107', color: '#212529', fontSize: '12px', padding: '3px 8px', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>🔄 Vaciar</button>
                  )}
                </td>
                <td style={{ padding: '8px', textAlignment: 'center' }}>
                  <button onClick={() => startEdit(ing)} style={{ color: 'blue', background: 'none', border: 'none', cursor: 'pointer', marginRight: '10px', fontWeight: 'bold' }}>Editar</button>
                  <button onClick={() => handleDelete(ing.id)} style={{ color: 'red', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 'bold' }}>Eliminar</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}