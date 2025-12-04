export class MicrosoftTranslatorAPI {
    constructor(apiKey, region) {
        this.apiKey = apiKey;
        this.region = region;
        this.endpoint = 'https://api.cognitive.microsofttranslator.com';
    }

    generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    splitIntoChunks(array, chunkSize = 100) {
        const chunks = [];
        for (let i = 0; i < array.length; i += chunkSize) {
            chunks.push(array.slice(i, i + chunkSize));
        }
        return chunks;
    }

    async translateBatch(texts, sourceLang, targetLang) {
        const url = `${this.endpoint}/translate?api-version=3.0&from=${sourceLang}&to=${targetLang}`;

        const headers = {
            'Ocp-Apim-Subscription-Key': this.apiKey,
            'Ocp-Apim-Subscription-Region': this.region,
            'Content-type': 'application/json',
            'X-ClientTraceId': this.generateUUID()
        };

        const body = texts.map(text => ({ text }));

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers,
                body: JSON.stringify(body)
            });

            if (!response.ok) throw new Error(`API Error: ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error('Error en traducción:', error);
            return texts.map(() => ({ translations: [{ text: '', to: targetLang }] }));
        }
    }

    async translate(sources, sourceLang, targetLang) {
        const chunks = this.splitIntoChunks(sources, 100);
        const allTranslations = [];

        for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];

            const texts = chunk.map(item => item.Source || '');
            const response = await this.translateBatch(texts, sourceLang, targetLang);

            chunk.forEach((item, index) => {
                if (response[index] && response[index].translations[0]) {
                    item.Target = response[index].translations[0].text;
                }
            });

            allTranslations.push(...chunk);

            if (i < chunks.length - 1) {
                await new Promise(resolve => setTimeout(resolve, 7000));
            }
        }

        return allTranslations;
    }
}