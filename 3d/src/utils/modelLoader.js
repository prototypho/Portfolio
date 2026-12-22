import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * Instancia compartida de `THREE.LoadingManager` utilizada por todos los cargadores
 * (`GLTFLoader` y `TextureLoader`) para reportar el progreso global real en la pantalla de precarga.
 */
export const loadingManager = new THREE.LoadingManager();

export const gltfLoader = new GLTFLoader(loadingManager);
export const textureLoader = new THREE.TextureLoader(loadingManager);
/**
 * Convierte rutas absolutas de `public/` (ej. `/models/x.glb`, típicas en `scene-layout.json`)
 * en rutas bajo `import.meta.env.BASE_URL` (ej. `/3d/models/x.glb`). Deja intactas las URLs externas.
 */
export function resolvePublicUrl(url) {
  const base = import.meta.env.BASE_URL;
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//') || url.startsWith(base)) return url;
  return base + url.slice(1);
}


/**
 * Carga un archivo .glb / .gltf desde `public/models/...`, activa sombras en todas
 * sus mallas y maneja progreso y errores de forma explícita.
 *
 * @param {string} url - Ruta pública del modelo (ej. '/models/motherboard.glb')
 * @param {object} [options]
 * @param {number|[number,number,number]} [options.scale=1] - Escala uniforme o por eje
 * @param {[number,number,number]} [options.position] - Posición inicial [x, y, z]
 * @param {number} [options.rotationY=0] - Rotación inicial en el eje Y (radianes)
 * @param {(percent: number | null) => void} [options.onProgress] - Callback opcional de progreso (0-100)
 * @returns {Promise<{ model: THREE.Group, animations: THREE.AnimationClip[] }>}
 */
export function loadGLBModel(url, options = {}) {
  const { scale = 1, position, rotationY = 0, onProgress } = options;

  return new Promise((resolve, reject) => {
    gltfLoader.load(
      resolvePublicUrl(url),
      (gltf) => {
        const model = gltf.scene;

        if (Array.isArray(scale)) {
          model.scale.set(...scale);
        } else if (scale !== 1) {
          model.scale.setScalar(scale);
        }

        if (position) {
          model.position.set(...position);
        }

        if (rotationY !== 0) {
          model.rotation.y = rotationY;
        }

        // Habilitar emisión y recepción de sombras en todas las mallas del modelo
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        resolve({
          model,
          animations: gltf.animations || [],
        });
      },
      (event) => {
        if (!onProgress) return;
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        } else {
          onProgress(null);
        }
      },
      (error) => {
        console.error(
          `[GLTFLoader] Error crítico al cargar el modelo 3D "${url}". Verifica que el archivo exista en public${url} y sea un GLB válido.`,
          error
        );
        reject(error);
      }
    );
  });
}
