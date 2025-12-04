export class TranslationDB {
    constructor() {
        this.dbName = 'XLFTranslatorDB';
        this.version = 3;
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains('translations')) {
                    const store = db.createObjectStore('translations', {
                        keyPath: 'id',
                        autoIncrement: true
                    });
                    store.createIndex('composite', ['sourceText', 'sourceLang', 'targetLang'], { unique: false });
                }
            };
        });
    }


    async openDBPending() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);
            request.onupgradeneeded = event => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains('pending_requests')) {
                    db.createObjectStore('pending_requests', {
                        keyPath: 'id',
                        autoIncrement: true
                    });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async addTranslation(sourceText, targetText, sourceLang, targetLang) {
        if (!sourceText || !targetText) return null;

        const transaction = this.db.transaction(['translations'], 'readwrite');
        const store = transaction.objectStore('translations');

        return new Promise((resolve, reject) => {
            const request = store.add({
                sourceText,
                targetText,
                sourceLang,
                targetLang,
                timestamp: Date.now()
            });

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getTranslation(sourceText, sourceLang, targetLang) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['translations'], 'readonly');
            const store = transaction.objectStore('translations');
            const index = store.index('composite');
            const request = index.get([sourceText, sourceLang, targetLang]);

            request.onsuccess = () => resolve(request.result || null);
            request.onerror = () => reject(request.error);
        });
    }

    async getCount() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(['translations'], 'readonly');
            const store = transaction.objectStore('translations');
            const request = store.count();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
}
