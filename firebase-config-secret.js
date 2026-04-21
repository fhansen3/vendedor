const admin = require('firebase-admin');
require('dotenv').config();

/**
 * Configuración de Firebase usando Database Secret (método alternativo)
 */
class FirebaseSecretConfig {
    constructor() {
        this.app = null;
        this.database = null;
    }

    /**
     * Inicializa Firebase usando el secreto de la base de datos
     */
    initializeWithSecret() {
        try {
            const databaseURL = process.env.FIREBASE_DATABASE_URL || 'https://bases-efsi-default-rtdb.firebaseio.com/';
            const databaseSecret = process.env.FIREBASE_DATABASE_SECRET;

            if (!databaseSecret) {
                throw new Error('FIREBASE_DATABASE_SECRET no está configurado en el archivo .env');
            }

            // Verificar si ya está inicializado
            if (!admin.apps.length) {
                this.app = admin.initializeApp({
                    databaseURL: databaseURL,
                    databaseAuthVariableOverride: {
                        uid: 'vendedor-analyzer-service'
                    }
                });

                console.log('✅ Firebase inicializado con secreto de base de datos');
            } else {
                this.app = admin.app();
            }

            // Obtener referencia a la base de datos con autenticación por secreto
            this.database = this.getDatabaseWithSecret(databaseURL, databaseSecret);

            return this.database;

        } catch (error) {
            console.error('❌ Error inicializando Firebase con secreto:', error.message);
            throw error;
        }
    }

    /**
     * Obtiene la base de datos usando el secreto directamente
     */
    getDatabaseWithSecret(databaseURL, secret) {
        // Para usar con secreto, creamos una instancia personalizada
        const customApp = admin.initializeApp({
            databaseURL: databaseURL,
            databaseAuthVariableOverride: {
                uid: 'vendedor-service'
            }
        }, 'secret-app');

        return customApp.database();
    }

    /**
     * Método alternativo usando REST API con secreto
     */
    async getDataWithRestAPI(path = '') {
        try {
            const axios = require('axios');
            const databaseURL = process.env.FIREBASE_DATABASE_URL || 'https://bases-efsi-default-rtdb.firebaseio.com/';
            const secret = process.env.FIREBASE_DATABASE_SECRET;

            // Construir URL con secreto
            const cleanURL = databaseURL.replace(/\/$/, ''); // Remover slash final
            const fullPath = path.startsWith('/') ? path.substring(1) : path;
            const url = `${cleanURL}/${fullPath}.json?auth=${secret}`;

            console.log(`🔍 Consultando: ${cleanURL}/${fullPath}.json`);

            const response = await axios.get(url, {
                timeout: 30000,
                headers: {
                    'Accept': 'application/json'
                }
            });

            return response.data;

        } catch (error) {
            if (error.response) {
                console.error('❌ Error HTTP:', error.response.status, error.response.statusText);
                if (error.response.status === 401) {
                    throw new Error('Secreto de base de datos inválido o permisos insuficientes');
                }
            }
            console.error('❌ Error en REST API:', error.message);
            throw error;
        }
    }

    /**
     * Test de conexión
     */
    async testConnection() {
        try {
            console.log('🧪 Probando conexión con secreto...');

            // Probar con REST API primero
            const testData = await this.getDataWithRestAPI('');

            if (testData !== null) {
                console.log('✅ Conexión exitosa con REST API');
                console.log('📊 Estructura raíz encontrada:', Object.keys(testData || {}).slice(0, 10));
                return true;
            } else {
                console.log('⚠️ Base de datos vacía o sin permisos de lectura');
                return false;
            }

        } catch (error) {
            console.error('❌ Error en test de conexión:', error.message);
            return false;
        }
    }

    /**
     * Explorar estructura de la base de datos
     */
    async exploreStructure(maxDepth = 2) {
        try {
            console.log('🔍 Explorando estructura de la base de datos...');

            const rootData = await this.getDataWithRestAPI('');

            if (!rootData || typeof rootData !== 'object') {
                console.log('❌ No se pudo obtener datos de la raíz');
                return {};
            }

            const structure = this.analyzeStructure(rootData, maxDepth);
            console.log('📋 Estructura encontrada:', JSON.stringify(structure, null, 2));

            return structure;

        } catch (error) {
            console.error('❌ Error explorando estructura:', error.message);
            return {};
        }
    }

    /**
     * Analiza la estructura de los datos
     */
    analyzeStructure(obj, maxDepth, currentDepth = 0) {
        if (currentDepth >= maxDepth || typeof obj !== 'object' || obj === null) {
            return typeof obj;
        }

        const structure = {};
        const entries = Object.entries(obj);

        // Limitar número de claves para evitar output muy grande
        const limitedEntries = entries.slice(0, 20);

        for (const [key, value] of limitedEntries) {
            if (typeof value === 'object' && value !== null) {
                const childKeys = Object.keys(value);
                structure[key] = {
                    type: 'object',
                    childCount: childKeys.length,
                    sampleKeys: childKeys.slice(0, 5),
                    structure: childKeys.length < 10 ?
                        this.analyzeStructure(value, maxDepth, currentDepth + 1) : 'too_many_children'
                };
            } else {
                structure[key] = typeof value;
            }
        }

        if (entries.length > 20) {
            structure['...'] = `${entries.length - 20} more keys`;
        }

        return structure;
    }
}

/**
 * Función de inicialización simplificada
 */
function initializeFirebaseWithSecret() {
    const config = new FirebaseSecretConfig();
    return config.initializeWithSecret();
}

/**
 * Función para obtener datos usando REST API
 */
async function getFirebaseData(path = '') {
    const config = new FirebaseSecretConfig();
    return await config.getDataWithRestAPI(path);
}

module.exports = {
    FirebaseSecretConfig,
    initializeFirebaseWithSecret,
    getFirebaseData,
    admin
};