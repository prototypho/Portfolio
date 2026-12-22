import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

/**
 * Crea un middleware para servir directamente los archivos estáticos de `/clasica/`
 * (tanto desde `public/clasica` en `npm run dev` como desde `dist/clasica` en `npm run preview`)
 * evitando que el SPA fallback redirija al `index.html` principal de la web 3D.
 */
function createClassicStaticMiddleware(basePublicDir) {
  const clasicaRoot = path.resolve(basePublicDir, 'clasica');

  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }

    const rawUrl = req.url || '';
    const pathnameOnly = rawUrl.split('?')[0].split('#')[0];

    if (pathnameOnly === '/clasica') {
      res.statusCode = 302;
      res.setHeader('Location', '/clasica/index.html');
      res.end();
      return;
    }

    if (!pathnameOnly.startsWith('/clasica/')) {
      next();
      return;
    }

    let decodedRelative = pathnameOnly.slice('/clasica/'.length);
    try {
      decodedRelative = decodeURIComponent(decodedRelative);
    } catch {
      // Conservar ruta sin decodificar si contiene secuencias malformadas
    }

    if (decodedRelative === '' || decodedRelative.endsWith('/')) {
      decodedRelative += 'index.html';
    }

    let resolvedPath = path.resolve(clasicaRoot, decodedRelative);

    // Bloquear cualquier intento de salir del directorio `clasica`
    if (
      resolvedPath !== clasicaRoot &&
      !resolvedPath.startsWith(`${clasicaRoot}${path.sep}`)
    ) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    // Si apunta a un subdirectorio sin barra final (ej. `/clasica/es`), redirigir a su `index.html`
    if (fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isDirectory()) {
      res.statusCode = 302;
      res.setHeader('Location', `${pathnameOnly}/index.html`);
      res.end();
      return;
    }

    if (!fs.existsSync(resolvedPath) || !fs.statSync(resolvedPath).isFile()) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end(`Recurso no encontrado en /clasica/: ${decodedRelative}`);
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const stat = fs.statSync(resolvedPath);

    // Soportar peticiones HTTP Range para vídeo (`.mp4`) dentro de `/clasica/`
    const range = req.headers.range;
    if (range && ext === '.mp4') {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && end < stat.size) {
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': end - start + 1,
          'Content-Type': contentType,
        });
        if (req.method === 'HEAD') {
          res.end();
        } else {
          fs.createReadStream(resolvedPath, { start, end }).pipe(res);
        }
        return;
      }
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', stat.size);

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    fs.createReadStream(resolvedPath).pipe(res);
  };
}

/**
 * Plugin que sirve `/clasica/` y `/clasica/index.html` directamente sin pasar
 * por el SPA fallback de Vite, tanto en desarrollo como en `vite preview`.
 */
function classicStaticSitePlugin() {
  return {
    name: 'classic-static-site-middleware',
    configureServer(server) {
      const publicDir =
        server.config.publicDir || path.resolve(server.config.root, 'public');
      server.middlewares.use(createClassicStaticMiddleware(publicDir));
    },
    configurePreviewServer(server) {
      const distDir = path.resolve(
        server.config.root,
        server.config.build?.outDir || 'dist'
      );
      server.middlewares.use(createClassicStaticMiddleware(distDir));
    },
  };
}

/**
 * Formatea un nombre de archivo (ej. "cat_figure.glb") en una etiqueta legible ("Cat Figure").
 */
function formatModelName(filename) {
  return filename
    .replace(/\.glb$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * Plugin exclusivo de desarrollo (`apply: 'serve'`).
 * - `GET /api/models`: lista dinámicamente todos los `.glb` de `public/models/`.
 * - `POST /api/save-layout`: guarda directamente `public/scene-layout.json` desde el Modo Editor.
 * No afecta en absoluto al bundle de producción (`npm run build`).
 */
function devModelsCatalogPlugin() {
  return {
    name: 'dev-models-catalog-api',
    apply: 'serve',
    configureServer(server) {
      const layoutFilePath = path.resolve(server.config.root, 'public/scene-layout.json');
      server.watcher.unwatch(layoutFilePath);

      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0];

        if (pathname === '/api/save-layout' && req.method === 'POST') {
          let rawBody = '';
          req.on('data', (chunk) => {
            rawBody += chunk;
          });
          req.on('end', () => {
            try {
              const parsed = JSON.parse(rawBody);
              if (!parsed || typeof parsed !== 'object') {
                throw new Error('JSON de layout inválido.');
              }
              const formatted = `${JSON.stringify(parsed, null, 2)}\n`;
              fs.writeFileSync(layoutFilePath, formatted, 'utf-8');

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true }));
            } catch (error) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(
                JSON.stringify({
                  ok: false,
                  error: error?.message || 'Error al guardar public/scene-layout.json',
                })
              );
            }
          });
          return;
        }

        if (pathname !== '/api/models') {
          next();
          return;
        }

        const modelsDir = path.resolve(server.config.root, 'public/models');
        let models = [];

        try {
          if (fs.existsSync(modelsDir)) {
            const entries = fs.readdirSync(modelsDir, { withFileTypes: true });
            models = entries
              .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.glb'))
              .map((entry) => entry.name)
              .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
              .map((filename) => ({
                file: filename,
                name: formatModelName(filename) || filename,
                model: `/models/${filename}`,
              }));
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(models));
        } catch (error) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              error: 'No se pudo leer la carpeta public/models/',
              details: error?.message,
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [classicStaticSitePlugin(), devModelsCatalogPlugin()],
  base: '/3d/',
});
