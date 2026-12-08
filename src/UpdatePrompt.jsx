import React, { useEffect, useState } from 'react'

// Solo se usa en la app de escritorio: revisa GitHub Releases al abrir y pide permiso antes de instalar.
export default function UpdatePrompt() {
  const [update, setUpdate] = useState(null)
  const [status, setStatus] = useState('idle')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!navigator.onLine) return
    let cancelled = false
    import('@tauri-apps/plugin-updater')
      .then(({ check }) => check())
      .then(found => { if (!cancelled && found) setUpdate(found) })
      .catch(() => { /* Sin conexión o sin versión publicada: la app sigue normalmente. */ })
    return () => { cancelled = true }
  }, [])

  if (!update) return null

  const install = async () => {
    setStatus('downloading'); setError('')
    let total = 0, received = 0
    try {
      await update.downloadAndInstall(event => {
        if (event.event === 'Started') total = event.data.contentLength || 0
        else if (event.event === 'Progress') { received += event.data.chunkLength; if (total) setProgress(Math.round(received / total * 100)) }
        else if (event.event === 'Finished') setStatus('installing')
      })
      const { relaunch } = await import('@tauri-apps/plugin-process')
      await relaunch()
    } catch (err) {
      setStatus('idle')
      setError(`No se pudo instalar la actualización. ${err?.message || err || ''}`.trim())
    }
  }

  const busy = status !== 'idle'
  return <div className="confirm-overlay"><div className="confirm-dialog" role="dialog" aria-modal="true">
    <p className="eyebrow">ACTUALIZACIÓN DISPONIBLE</p>
    <h2>Versión {update.version}</h2>
    <p>Hay una nueva versión de Cheques RSDC. Tienes la versión {update.currentVersion}. ¿Deseas descargarla e instalarla ahora? La aplicación se reiniciará al terminar.</p>
    {update.body && <p className="update-notes">{update.body}</p>}
    {status === 'downloading' && <p>Descargando… {progress ? `${progress}%` : ''}</p>}
    {status === 'installing' && <p>Instalando…</p>}
    {error && <p className="form-message">{error}</p>}
    <div className="confirm-actions">
      <button className="cancel-button" onClick={() => setUpdate(null)} disabled={busy}>Más tarde</button>
      <button className="save-button" onClick={install} disabled={busy}>{busy ? 'Actualizando…' : 'Actualizar ahora'}</button>
    </div>
  </div></div>
}

