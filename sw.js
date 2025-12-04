const DB_NAME = 'XLFTranslatorDBPending';
const STORE_NAME = 'pending_requests';

const CACHE_NAME = 'xlf-translator-v1';


function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, 2);
        request.onupgradeneeded = event => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, {
                    keyPath: 'id',
                    autoIncrement: true
                });
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function savePendingRequest(data) {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).add(data);
    return tx.complete;
}

// Instalación
self.addEventListener('install', event => {
    console.log('Service Worker instalado');
    // event.waitUntil(openDB().then(() => {
    //     console.log("IndexedDB PENDING inicializada.");
    // }));
    self.skipWaiting();
});

// Activación
self.addEventListener('activate', event => {
    console.log('Service Worker activado');
    event.waitUntil(clients.claim());
});

// Interceptar peticiones
self.addEventListener('fetch', event => {
    // Deja pasar las peticiones a la API de Azure
    // if (event.request.url.includes('api.cognitive.microsofttranslator.com')) {
    //     return;
    // }
    if (
        event.request.url.includes('api.cognitive.microsofttranslator.com') &&
        event.request.method === "POST"
    ) {
        event.respondWith(handleTranslationRequest(event.request));
        return;
    }

    event.respondWith(
        caches.match(event.request).then(res => res || fetch(event.request))
    );
});

async function handleTranslationRequest(request) {

    const reqForFetch = request.clone(); // para enviar
    const reqForDB = request.clone();    // para leer body

    try {
        // 1. Intentar enviar la petición normalmente
        return await fetch(reqForFetch);
    } catch (error) {

        // 2. Leer el body del clon
        let body = null;

        try {
            body = await reqForDB.json();
        } catch (e) {
            console.error("No se pudo leer el body:", e);
        }

        // 3. Guardar en IndexedDB
        await savePendingRequest({
            url: request.url,
            method: request.method,
            body,
            timestamp: Date.now()
        });

        // 4. Devolver respuesta offline
        return new Response(
            JSON.stringify({
                offline: true,
                message: 'Traducción guardada para sincronizar cuando haya internet.'
            }),
            { status: 202, headers: { 'Content-Type': 'application/json' } }
        );
    }
}



async function sendPendingRequests() {
    console.log('Mandando peticiones offline');
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    const all = store.getAll();
    const keys = store.getAllKeys();

    return new Promise((resolve, reject) => {
        all.onsuccess = async () => {
            const data = all.result;
            const keyList = keys.result;

            for (let i = 0; i < data.length; i++) {
                const req = data[i];

                try {
                    await fetch(req.url, {
                        method: req.method,
                        headers: req.headers,
                        body: JSON.stringify(req.body)
                    });

                    store.delete(keyList[i]); // borrar si se envió correctamente
                } catch (err) {
                    console.warn("Todavía sin conexión...", err);
                }
            }
            resolve();
        };
    });
}

// self.addEventListener('sync', event => {
//     if (event.tag === 'sync-pending-translations') {
//         event.waitUntil(sendPendingRequests());
//     }
// });

self.addEventListener('sync', event => {
    event.waitUntil(sendPendingRequests());
});