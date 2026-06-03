import React, { useState } from 'react';
import { supabase } from '../supabaseClient';
import { construirUsuario } from '../authConfig';

export default function Login({ setUsuario }) {
  const [correo, setCorreo] = useState('');
  const [contraseña, setContraseña] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const manejarLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: correo.trim().toLowerCase(),
        password: contraseña,
      });

      if (authError) {
        if (authError.message.includes('Invalid login credentials')) {
          throw new Error('Correo o contraseña incorrectos.');
        }
        throw new Error(authError.message);
      }

      setUsuario(construirUsuario(authData.user));

    } catch (error) {
      setErrorMsg(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '75vh', fontFamily: 'Arial, sans-serif' }}>
      <form onSubmit={manejarLogin} style={{ backgroundColor: '#2c3e50', padding: '30px', borderRadius: '12px', width: '100%', maxWidth: '360px', color: '#fff' }}>
        <h3 style={{ textAlign: 'center', margin: '0 0 20px 0', color: '#f7591b' }}>Heladería Domenico</h3>
        <h4 style={{ textAlign: 'center', margin: '0 0 20px 0', color: '#ecf0f1' }}>Iniciar Sesión</h4>

        {errorMsg && (
          <p style={{ color: '#ff7675', backgroundColor: 'rgba(255,118,117,0.1)', padding: '10px', borderRadius: '6px', fontSize: '13px', textAlign: 'center' }}>
            {errorMsg}
          </p>
        )}

        <div style={{ marginBottom: '15px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>Correo Electrónico:</label>
          <input
            type="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            required
            style={{ width: '100%', padding: '10px', borderRadius: '6px', border: 'none', backgroundColor: '#34495e', color: '#fff', boxSizing: 'border-box' }}
          />
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px' }}>Contraseña:</label>
          <input
            type="password"
            value={contraseña}
            onChange={(e) => setContraseña(e.target.value)}
            required
            style={{ width: '100%', padding: '10px', borderRadius: '6px', border: 'none', backgroundColor: '#34495e', color: '#fff', boxSizing: 'border-box' }}
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          style={{ width: '100%', padding: '12px', borderRadius: '6px', border: 'none', backgroundColor: '#e91e63', color: '#fff', fontWeight: 'bold', fontSize: '16px', cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.7 : 1 }}
        >
          {loading ? 'Validando...' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
