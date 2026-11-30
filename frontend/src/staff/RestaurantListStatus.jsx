import React from 'react';
import { RefreshCw } from 'lucide-react';

const MESSAGES = {
  loading: 'Carregando...',
  retrying: 'Conectando ao servidor... Pode levar até um minuto.'
};

export default function RestaurantListStatus({ status, onRetry }) {
  if (MESSAGES[status]) {
    return <p role="status" style={{ color: 'var(--text-muted)', textAlign: 'center' }}>{MESSAGES[status]}</p>;
  }
  if (status !== 'failed') return null;
  return (
    <div role="alert" style={{ display: 'grid', gap: '12px', justifyItems: 'center', textAlign: 'center' }}>
      <p style={{ color: 'var(--accent-danger)', margin: 0 }}>Não foi possível carregar a lista de restaurantes.</p>
      <button type="button" onClick={onRetry} style={{
        display: 'flex', alignItems: 'center', gap: '8px', minHeight: '48px', padding: '12px 20px', cursor: 'pointer',
        borderRadius: '10px', border: '1px solid var(--border-color)', background: 'var(--bg-card)',
        color: 'var(--text-primary)', fontWeight: 600, fontSize: '1rem'
      }}>
        <RefreshCw size={18} /> Tentar novamente
      </button>
    </div>
  );
}
