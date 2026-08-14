import { useState } from 'react';
import { deleteLocalData } from '../../storage/localConfigStore';

export function PrivacyControls() {
  const [message, setMessage] = useState<string | null>(null);

  async function handleDelete() {
    await deleteLocalData();
    setMessage('Datos locales eliminados de este navegador.');
  }

  return (
    <div className="field">
      <p style={{ fontSize: '0.85rem', color: '#555' }}>
        Este laboratorio procesa todo en tu navegador. Nada de lo que escribas se envía a un
        servidor. Si activaste "Guardar en este navegador", puedes borrar esos datos locales en
        cualquier momento.
      </p>
      <button type="button" className="btn btn-danger" onClick={() => void handleDelete()}>
        Eliminar datos locales
      </button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
