import React from 'react';

export default function Navbar({ usuario, pestañaActiva, setPestañaActiva, onLogout }) {
  return (
    <nav style={{ 
      display: 'flex', 
      justifyContent: 'space-between', 
      alignItems: 'center', 
      background: '#fff0f5', 
      padding: '15px 20px', 
      borderRadius: '8px',
      marginBottom: '20px',
      fontFamily: 'Arial, sans-serif'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span style={{ fontSize: '24px' }}>🍦</span>
        <div>
          <h2 style={{ margin: 0, color: '#f7591b', fontSize: '18px' }}>Heladería Domenico</h2>
          <p style={{ margin: 0, fontSize: '12px', color: '#666' }}>
            Bienvenido, <strong>{usuario?.nombre}</strong>
          </p>
        </div>
      </div>

      {/* Pestañas de navegación para el Administrador */}
      <div style={{ display: 'flex', gap: '10px' }}>
        {usuario?.rol === 'admin' && (
          <>
            <button 
              onClick={() => setPestañaActiva('ingredientes')}
              style={{
                background: pestañaActiva === 'ingredientes' ? '#e91e63' : 'transparent',
                color: pestañaActiva === 'ingredientes' ? 'white' : '#e91e63',
                border: '1px solid #e91e63',
                padding: '8px 16px',
                borderRadius: '20px',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
            >
              📋 Inventario (CRUD)
            </button>
            <button 
              onClick={() => setPestañaActiva('productos')}
              style={{
                background: pestañaActiva === 'productos' ? '#e91e63' : 'transparent',
                color: pestañaActiva === 'productos' ? 'white' : '#e91e63',
                border: '1px solid #e91e63',
                padding: '8px 16px',
                borderRadius: '20px',
                cursor: 'pointer',
                fontWeight: 'bold'
              }}
            >
              📊 Catálogo y Rentabilidad
            </button>
          </>
        )}
      </div>

      <button 
        onClick={onLogout}
        style={{ 
          background: '#333', 
          color: 'white', 
          padding: '8px 15px', 
          border: 'none', 
          borderRadius: '20px', 
          cursor: 'pointer',
          fontWeight: 'bold'
        }}
      >
        Cerrar Sesión
      </button>
    </nav>
  );
}