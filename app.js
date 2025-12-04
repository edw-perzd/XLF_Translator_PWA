import { TranslationDB } from './localdb_controller.js';
import { XLFParser } from './xlf_controller.js';
import { MicrosoftTranslatorAPI } from './api_controller.js';

let db = null;
let parsedData = null;
let uniqueData = [];
let translatedData = [];

const elements = {
    apiKey: "",
    region: "northcentralus",
    fileInput: document.getElementById('fileInput'),
    fileInfo: document.getElementById('fileInfo'),
    fileName: document.getElementById('fileName'),
    languages: document.getElementById('languages'),
    totalSegments: document.getElementById('totalSegments'),
    uniqueSegments: document.getElementById('uniqueSegments'),
    translateBtn: document.getElementById('translateBtn'),
    resultsSection: document.getElementById('resultsSection'),
    downloadBtn: document.getElementById('downloadBtn'),
    logContainer: document.getElementById('logContainer'),
};

function log(message) {
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    elements.logContainer.appendChild(entry);
    elements.logContainer.scrollTop = elements.logContainer.scrollHeight;
}

async function initApp() {
    const translationDB = new TranslationDB();
    await translationDB.init();
    db = translationDB;
    log('Base de datos inicializada');
}

elements.fileInput.addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const content = e.target.result;
            parsedData = XLFParser.parseXLF(content);
            uniqueData = XLFParser.removeDuplicates(parsedData.data);

            elements.fileName.textContent = file.name;
            // elements.languages.textContent = `${parsedData.sourceLang} > ${parsedData.targetLang}`;
            elements.languages.textContent = `${parsedData.sourceLang} > es-MX`;
            elements.totalSegments.textContent = parsedData.data.length;
            elements.uniqueSegments.textContent = uniqueData.length;

            elements.fileInfo.classList.remove('hidden');
            elements.translateBtn.disabled = false;

            log(`Archivo cargado: ${parsedData.data.length} segmentos, ${uniqueData.length} únicos`);
        } catch (error) {
            alert('Error al leer el archivo XLF');
            log('Error al parsear archivo');
        }
    };
    reader.readAsText(file);
});

elements.translateBtn.addEventListener('click', async () => {
    const apiKey = elements.apiKey;
    const region = elements.region;

    if (!apiKey || !uniqueData.length) {
        alert('Por favor configura la API Key y carga un archivo');
        return;
    }

    elements.translateBtn.disabled = true;

    let dbHits = 0;
    let apiHits = 0;
    const translations = [];

    try {
        log('Buscando en BD local...');
        for (let item of uniqueData) {
            const cached = await db.getTranslation(
                item.Source,
                "en",
                "es"
            );

            if (cached) {
                translations.push({ ...item, Target: cached.targetText });
                dbHits++;
            } else {
                translations.push(item);
            }
        }

        log(`Encontradas ${dbHits} traducciones en BD local`);

        const needsTranslation = translations.filter(t => !t.Target);
        let allEmpty = false;

        if (needsTranslation.length > 0) {
            log(`Traduciendo ${needsTranslation.length} textos con API...`);

            const api = new MicrosoftTranslatorAPI(apiKey, region);
            const apiResults = await api.translate(needsTranslation, "en", "es",);

            console.log(apiResults);
            allEmpty = translations.every(t => !t.Target || t.Target.trim() === "");

            if (allEmpty){
                log('No tienes conexión :(')
                log('Traducciones guardadas para sincronizar cuando haya internet.')
            }
            else{
                log('Guardando en BD local...');
                for (let result of apiResults) {
                    if (result.Target) {
                        await db.addTranslation(result.Source, result.Target, "en", "es");
                        apiHits++;
                    }
                }
    
                translations.forEach((t, index) => {
                    if (!t.Target) {
                        const apiResult = apiResults.find(r => r.Source === t.Source);
                        if (apiResult) translations[index] = apiResult;
                    }
                });
            }

        }
        
        
        translatedData = parsedData.data.map(segment => {
            const translation = translations.find(t => t.Source === segment.Source);
            return { ...segment, Target: translation ? translation.Target : segment.Target };
        });

        if(!allEmpty){
            elements.resultsSection.classList.remove('hidden');
            log('Traducción completada');
        }

    } catch (error) {
        alert('Error durante la traducción');
        log('Error: ' + error.message);
    } finally {
        elements.translateBtn.disabled = false;
    }
});

elements.downloadBtn.addEventListener('click', () => {
    const translatedXML = XLFParser.generateXLF(parsedData.xmlDoc, translatedData, "es");

    let targetLang = "es" === 'es' ? 'es-MX' : parsedData.targetLang;
    const fileName = `${parsedData.originalFileName}.${targetLang}.xlf`;

    const blob = new Blob([translatedXML], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);

    log('Archivo descargado: ' + fileName);
});

document.addEventListener('DOMContentLoaded', initApp);

