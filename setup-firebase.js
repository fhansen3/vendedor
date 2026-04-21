#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

/**
 * Script de ayuda para configurar Firebase
 */
class FirebaseSetup {
    constructor() {
        this.envPath = '.env';
        this.examplePath = 'config.example.env';
    }

    /**
     * Configuración interactiva de Firebase
     */
    async setup() {
        console.log('🔧 CONFIGURADOR DE FIREBASE');
        console.log('='.repeat(40));

        // Verificar si ya existe .env
        if (fs.existsSync(this.envPath)) {
            console.log('⚠️ Ya existe un archivo .env');
            console.log('¿Quieres sobrescribirlo? (y/N): ');
            // Para automatizar, creamos backup
            this.backupExistingEnv();
        }

        console.log('\n📋 OPCIONES DE CONFIGURACIÓN:');
        console.log('1. Usar archivo JSON de service account existente');
        console.log('2. Configurar manualmente');
        console.log('3. Mostrar instrucciones detalladas');

        this.showInstructions();
    }

    /**
     * Backup del archivo .env existente
     */
    backupExistingEnv() {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupPath = `.env.backup.${timestamp}`;

        try {
            fs.copyFileSync(this.envPath, backupPath);
            console.log(`✅ Backup creado: ${backupPath}`);
        } catch (error) {
            console.log('⚠️ No se pudo crear backup:', error.message);
        }
    }

    /**
     * Configurar desde archivo JSON
     */
    setupFromJson(jsonPath) {
        try {
            if (!fs.existsSync(jsonPath)) {
                throw new Error(`No se encuentra el archivo: ${jsonPath}`);
            }

            const serviceAccount = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));

            // Validar campos requeridos
            const requiredFields = [
                'project_id', 'private_key_id', 'private_key',
                'client_email', 'client_id'
            ];

            const missing = requiredFields.filter(field => !serviceAccount[field]);
            if (missing.length > 0) {
                throw new Error(`Campos faltantes en JSON: ${missing.join(', ')}`);
            }

            // Crear archivo .env
            const envContent = this.generateEnvContent(serviceAccount);
            fs.writeFileSync(this.envPath, envContent);

            console.log('✅ Archivo .env creado exitosamente');
            console.log('🔑 Recuerda agregar tu OPENAI_API_KEY');

            return true;

        } catch (error) {
            console.error('❌ Error configurando desde JSON:', error.message);
            return false;
        }
    }

    /**
     * Generar contenido del archivo .env
     */
    generateEnvContent(serviceAccount) {
        const databaseUrl = `https://${serviceAccount.project_id}-default-rtdb.firebaseio.com/`;

        return `# Configuración generada automáticamente
# Fecha: ${new Date().toISOString()}

# Firebase Configuration
FIREBASE_PROJECT_ID=${serviceAccount.project_id}
FIREBASE_PRIVATE_KEY_ID=${serviceAccount.private_key_id}
FIREBASE_PRIVATE_KEY="${serviceAccount.private_key.replace(/\n/g, '\\n')}"
FIREBASE_CLIENT_EMAIL=${serviceAccount.client_email}
FIREBASE_CLIENT_ID=${serviceAccount.client_id}
FIREBASE_DATABASE_URL=${databaseUrl}

# OpenAI Configuration (AGREGAR MANUALMENTE)
OPENAI_API_KEY=tu_openai_api_key_aqui

# Configuración del análisis
HOURS_BACK=1
OUTPUT_FORMAT=json
`;
    }

    /**
     * Mostrar instrucciones detalladas
     */
    showInstructions() {
        console.log('\n📖 INSTRUCCIONES DETALLADAS:');
        console.log('='.repeat(50));

        console.log('\n🔑 OPCIÓN 1 - Usar clave existente:');
        console.log('1. Ve a: https://console.cloud.google.com/apis/credentials');
        console.log('2. Selecciona proyecto "bases-efsi"');
        console.log('3. En "Cuentas de servicio", elimina claves no utilizadas');
        console.log('4. Descarga el JSON de una clave existente que funcione');
        console.log('5. Ejecuta: node setup-firebase.js path/to/your/key.json');

        console.log('\n🔑 OPCIÓN 2 - Generar nueva clave:');
        console.log('1. Ve a: https://console.firebase.google.com/u/0/project/bases-efsi/settings/serviceaccounts/adminsdk');
        console.log('2. Elimina claves antiguas si es necesario');
        console.log('3. Clic en "Generar nueva clave privada"');
        console.log('4. Descarga el JSON');
        console.log('5. Ejecuta: node setup-firebase.js path/to/downloaded/key.json');

        console.log('\n🔑 OPCIÓN 3 - Configuración manual:');
        console.log('1. Copia config.example.env a .env');
        console.log('2. Completa manualmente cada campo');
        console.log('3. Usa comillas dobles para FIREBASE_PRIVATE_KEY');
        console.log('4. Escapa los \\n como \\\\n en la clave privada');

        console.log('\n🤖 CONFIGURAR OPENAI:');
        console.log('1. Ve a: https://platform.openai.com/api-keys');
        console.log('2. Crea una nueva API key');
        console.log('3. Agrégala al archivo .env como OPENAI_API_KEY');

        console.log('\n✅ VERIFICAR CONFIGURACIÓN:');
        console.log('node index.js --debug');

        console.log('\n🆘 SI SIGUES TENIENDO PROBLEMAS:');
        console.log('1. Verifica que el proyecto Firebase sea el correcto');
        console.log('2. Asegúrate de tener permisos de administrador');
        console.log('3. Prueba con una cuenta de servicio diferente');
    }

    /**
     * Verificar configuración existente
     */
    verifyConfig() {
        console.log('🔍 VERIFICANDO CONFIGURACIÓN...');

        if (!fs.existsSync(this.envPath)) {
            console.log('❌ No existe archivo .env');
            return false;
        }

        const envContent = fs.readFileSync(this.envPath, 'utf8');
        const requiredVars = [
            'FIREBASE_PROJECT_ID',
            'FIREBASE_PRIVATE_KEY',
            'FIREBASE_CLIENT_EMAIL',
            'FIREBASE_DATABASE_URL',
            'OPENAI_API_KEY'
        ];

        const missing = requiredVars.filter(varName =>
            !envContent.includes(varName) ||
            envContent.includes(`${varName}=tu_`) ||
            envContent.includes(`${varName}=your_`)
        );

        if (missing.length === 0) {
            console.log('✅ Configuración completa');
            return true;
        } else {
            console.log('⚠️ Variables faltantes o incompletas:');
            missing.forEach(varName => console.log(`  - ${varName}`));
            return false;
        }
    }

    /**
     * Test de conexión a Firebase
     */
    async testFirebaseConnection() {
        console.log('🧪 PROBANDO CONEXIÓN A FIREBASE...');

        try {
            require('dotenv').config();
            const {
                initializeFirebase
            } = require('./firebase-config');

            const db = initializeFirebase();

            // Test simple de lectura
            const testRef = db.ref('.info/connected');
            const snapshot = await testRef.once('value');

            if (snapshot.val() === true) {
                console.log('✅ Conexión a Firebase exitosa');
                return true;
            } else {
                console.log('⚠️ Conexión a Firebase incierta');
                return false;
            }

        } catch (error) {
            console.log('❌ Error conectando a Firebase:', error.message);
            return false;
        }
    }
}

// Ejecutar script
async function main() {
    const setup = new FirebaseSetup();
    const args = process.argv.slice(2);

    if (args.length === 0) {
        await setup.setup();
    } else if (args[0] === '--verify') {
        setup.verifyConfig();
    } else if (args[0] === '--test') {
        await setup.testFirebaseConnection();
    } else if (args[0] === '--help') {
        setup.showInstructions();
    } else if (fs.existsSync(args[0])) {
        // Archivo JSON proporcionado
        setup.setupFromJson(args[0]);
    } else {
        console.log('❌ Archivo no encontrado:', args[0]);
        setup.showInstructions();
    }
}

if (require.main === module) {
    main().catch(console.error);
}

module.exports = FirebaseSetup;