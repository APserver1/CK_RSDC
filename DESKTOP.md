# Cheques RSDC para Windows

La aplicación Tauri incluye la interfaz compilada y conserva IndexedDB y la sesión en su propio perfil de Windows. La primera vez se necesita internet para iniciar sesión y descargar los cheques, personal y catálogos. Espera a que termine la sincronización antes de desconectar. Los cambios sin conexión quedan en la cola local existente.

El almacenamiento de la aplicación es independiente del navegador. Los datos pendientes del navegador deben sincronizarse antes de comenzar a usar la aplicación de escritorio. Cerrar sesión desactiva el acceso offline hasta volver a iniciar sesión con internet.

## Compilar en Windows

Instala Rust mediante rustup y Visual Studio Build Tools con la carga «Desarrollo para el escritorio con C++». Configura `.env.local` con las mismas variables públicas de Supabase que usa la web. Nunca incluyas una clave service_role.

Ejecuta `npm ci` y `npm run desktop:build`. El instalador estará en `src-tauri/target/release/bundle/nsis/`. Incluye el instalador offline de WebView2. Para desarrollo usa `npm run desktop:dev`.

También se puede ejecutar manualmente el workflow «Windows desktop installer» en GitHub Actions después de subir estos archivos. Configura los secretos `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` y, si corresponde, la variable `VITE_SUPABASE_CHEQUES_TABLE`. Descarga el artefacto Cheques-RSDC-Windows al terminar. El instalador no está firmado.

## Comprobación en el equipo de destino

Instala, inicia sesión con conexión y verifica que aparezcan los datos. Cierra la aplicación, desconecta internet y vuelve a abrirla. Comprueba que puedes abrir y guardar un cheque, imprimirlo, cerrar y reabrir conservando los cambios. Recupera la conexión y comprueba que la cola se sincronice. Confirma también que «Salir» exige iniciar sesión de nuevo.

## Actualizaciones automáticas

Desde la versión 0.2.0, la aplicación revisa al abrirse si hay una versión nueva en GitHub Releases (`latest.json`). Si la hay, pregunta al usuario si quiere descargarla e instalarla, y se reinicia al terminar. Sin conexión no revisa nada y sigue funcionando normalmente. Los equipos que tengan la 0.1.0 deben instalar la 0.2.1 (o posterior) a mano una sola vez.

Las actualizaciones se firman con una llave propia, distinta del certificado de Windows. La llave pública está en `src-tauri/tauri.conf.json`. La privada no se sube al repositorio: se guarda como secreto `TAURI_SIGNING_PRIVATE_KEY` en GitHub (y `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` si tiene contraseña). Si se pierde, las aplicaciones instaladas no aceptarán actualizaciones nuevas.

Para publicar una versión:

1. Sube el número de versión en `package.json`, `src-tauri/Cargo.toml` y `src-tauri/tauri.conf.json` (por ejemplo 0.2.0 → 0.2.1).
2. Haz commit y sube los cambios.
3. Crea y sube la etiqueta: `git tag v0.2.1 && git push origin v0.2.1` (o ejecuta el workflow manualmente).
4. El workflow «Windows desktop installer» compila, firma y publica la Release con el instalador y `latest.json`. Al abrir la app, los usuarios recibirán el aviso.
