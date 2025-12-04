export class XLFParser {
    static parseXLF(xmlString) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlString, 'text/xml');

        const transUnits = xmlDoc.getElementsByTagName('trans-unit');
        const data = [];

        for (let unit of transUnits) {
            const id = unit.getAttribute('id');
            const source = unit.getElementsByTagName('source')[0];
            const target = unit.getElementsByTagName('target')[0];

            data.push({
                id,
                Source: source ? source.textContent : '',
                Target: target ? target.textContent : ''
            });
        }

        const fileElement = xmlDoc.getElementsByTagName('file')[0];
        const sourceLang = fileElement ? fileElement.getAttribute('source-language') : 'en';
        const targetLang = fileElement ? fileElement.getAttribute('target-language') : 'es';
        const originalFileName = fileElement ? fileElement.getAttribute('original') : 'archivo';

        return { xmlDoc, data, sourceLang, targetLang, originalFileName };
    }

    static removeDuplicates(data) {
        const unique = [];
        const seen = new Set();

        for (const item of data) {
            if (!seen.has(item.Source)) {
                seen.add(item.Source);
                unique.push(item);
            }
        }

        return unique;
    }

    static generateXLF(xmlDoc, translations, targetLang) {
        const clonedDoc = xmlDoc.cloneNode(true);
        const translationMap = {};

        translations.forEach(t => {
            if (t.Target) translationMap[t.Source] = t.Target;
        });

        const transUnits = clonedDoc.getElementsByTagName('trans-unit');

        for (let unit of transUnits) {
            const source = unit.getElementsByTagName('source')[0];
            let target = unit.getElementsByTagName('target')[0];

            if (source && translationMap[source.textContent]) {
                if (!target) {
                    target = clonedDoc.createElement('target');
                    source.parentNode.insertBefore(target, source.nextSibling);
                }
                target.textContent = translationMap[source.textContent];
            }
        }

        const fileElement = clonedDoc.getElementsByTagName('file')[0];
        if (fileElement) {
            let finalTargetLang = targetLang === 'es' ? 'es-MX' : targetLang;
            fileElement.setAttribute('target-language', finalTargetLang);
        }

        const serializer = new XMLSerializer();
        return serializer.serializeToString(clonedDoc);
    }
}