#!/usr/bin/env node

require('dotenv').config();
const ChatDownloaderSecret = require('./chat-downloader-secret');
const ChatFormatter = require('./chat-formatter');
const OpenAIAnalyzer = require('./openai-analyzer');

/**
 * Script principal para analizar vendedores usando Firebase Database Secret
 */
class SalesAnalysisSystemSecret {
  constructor() {
    this.downloader = new ChatDownloaderSecret();
    this.formatter = new ChatFormatter();
    this.analyzer = new OpenAIAnalyzer();
  }

  /**
   * Ejecuta el análisis completo usando secreto de Firebase
   */
  async run() {
    console.log('🚀 Iniciando análisis de vendedores (usando secreto de Firebase)...');
    console.log('='.repeat(60));
    
    try {
      // Validar configuración
      await this.validateConfiguration();
      
      // 1. Test de conexión
      console.log('🔌 Probando conexión a Firebase...');
      const connectionTest = await this.downloader.config.testConnection();
      
      if (!connectionTest) {
        console.log('❌ No se pudo conectar a Firebase');
        console.log('💡 Verifica que el secreto sea correcto y que tengas permisos de lectura');
        return;
      }

      // 2. Descargar chats de la última hora
      const hoursBack = parseInt(process.env.HOURS_BACK) || 1;
      console.log(`⏰ Descargando chats de las últimas ${hoursBack} hora(s)...`);
      
      const rawChats = await this.downloader.getRecentChats(hoursBack);
      
      if (!rawChats || Object.keys(rawChats).length === 0) {
        console.log('⚠️ No se encontraron chats recientes.');
        console.log('💡 Intentando mostrar estructura de la base de datos...');
        
        await this.exploreDatabase();
        return;
      }
      
      // 3. Formatear datos para análisis
      console.log('\n🔄 Formateando datos para análisis...');
      const formattedData = this.formatter.formatForAnalysis(rawChats);
      
      if (formattedData.metadata.totalMessages === 0) {
        console.log('⚠️ No se encontraron mensajes válidos para analizar.');
        return;
      }
      
      // 4. Generar resumen para OpenAI
      const aiSummary = this.formatter.generateSummaryForAI(formattedData);
      
      if (aiSummary.salespeople.length === 0) {
        console.log('⚠️ No se identificaron vendedores en los datos.');
        console.log('💡 Revisa la lógica de identificación de vendedores en chat-formatter.js');
        return;
      }
      
      // 5. Analizar con OpenAI
      console.log('\n🤖 Enviando a OpenAI para análisis...');
      const analysis = await this.analyzer.analyzeSalesPerformance(aiSummary);
      
      // 6. Guardar resultados
      console.log('\n💾 Guardando resultados...');
      const savedFiles = await this.analyzer.saveAnalysis(analysis);
      
      // 7. Mostrar resumen
      this.displaySummary(analysis);
      
      console.log('\n✅ Análisis completado exitosamente!');
      console.log(`📁 Archivos guardados en: ${savedFiles.jsonPath.replace(/\/[^/]*$/, '')}`);
      
      return analysis;
      
    } catch (error) {
      console.error('\n❌ Error durante el análisis:', error.message);
      
      if (error.message.includes('Firebase') || error.message.includes('401') || error.message.includes('secreto')) {
        console.log('\n🔧 SOLUCIÓN FIREBASE:');
        console.log('1. Verifica que el secreto de la base de datos sea correcto');
        console.log('2. Asegúrate de que la URL de la base de datos sea la correcta');
        console.log('3. Verifica que la base de datos tenga reglas que permitan lectura');
        console.log('4. Secreto actual configurado:', process.env.FIREBASE_DATABASE_SECRET ? 'SÍ' : 'NO');
      }
      
      if (error.message.includes('OpenAI')) {
        console.log('\n🔧 SOLUCIÓN OPENAI:');
        console.log('1. Verifica tu API key de OpenAI en el archivo .env');
        console.log('2. Asegúrate de tener créditos disponibles en tu cuenta');
        console.log('3. Verifica que tengas acceso a GPT-4');
      }
      
      throw error;
    }
  }

  /**
   * Valida la configuración necesaria para usar secreto
   */
  async validateConfiguration() {
    console.log('🔍 Validando configuración con secreto...');
    
    const requiredEnvVars = [
      'FIREBASE_DATABASE_URL',
      'FIREBASE_DATABASE_SECRET',
      'OPENAI_API_KEY'
    ];
    
    const missing = requiredEnvVars.filter(varName => !process.env[varName]);
    
    if (missing.length > 0) {
      throw new Error(`Faltan variables de entorno: ${missing.join(', ')}\nAsegúrate de tener configurado el secreto de Firebase.`);
    }
    
    console.log('✅ Configuración validada');
    console.log(`🔑 Database URL: ${process.env.FIREBASE_DATABASE_URL}`);
    console.log(`🔐 Secret configurado: ${process.env.FIREBASE_DATABASE_SECRET ? 'SÍ' : 'NO'}`);
  }

  /**
   * Explora la base de datos para entender su estructura
   */
  async exploreDatabase() {
    console.log('\n🔍 EXPLORANDO ESTRUCTURA DE LA BASE DE DATOS');
    console.log('='.repeat(50));
    
    try {
      // 1. Estructura general
      const structure = await this.downloader.getDatabaseStructure(3);
      
      // 2. Buscar rutas específicas de WhatsApp
      const whatsappPaths = await this.downloader.searchWhatsAppPaths();
      
      console.log('\n📊 RUTAS DE WHATSAPP ENCONTRADAS:');
      for (const [path, info] of Object.entries(whatsappPaths)) {
        if (info.hasData) {
          console.log(`✅ ${path}: ${info.totalKeys} elementos`);
          if (info.sampleKeys.length > 0) {
            console.log(`   Claves de muestra: ${info.sampleKeys.join(', ')}`);
          }
        }
      }
      
      // 3. Guardar estructura completa
      const fs = require('fs').promises;
      const debugData = {
        timestamp: new Date().toISOString(),
        generalStructure: structure,
        whatsappPaths: whatsappPaths
      };
      
      await fs.writeFile(
        'firebase-structure-secret-debug.json', 
        JSON.stringify(debugData, null, 2), 
        'utf8'
      );
      
      console.log('\n📋 Estructura completa guardada en: firebase-structure-secret-debug.json');
      
      // 4. Sugerencias
      console.log('\n💡 SUGERENCIAS:');
      const hasWhatsAppData = Object.values(whatsappPaths).some(info => info.hasData);
      
      if (hasWhatsAppData) {
        console.log('1. Se encontraron datos que podrían ser de WhatsApp');
        console.log('2. Intenta ajustar HOURS_BACK a un valor mayor (ej: 24 horas)');
        console.log('3. Revisa la estructura en el archivo JSON generado');
      } else {
        console.log('1. No se encontraron rutas típicas de WhatsApp');
        console.log('2. Revisa la estructura en el archivo JSON generado');
        console.log('3. Puede que los datos estén en una estructura diferente');
      }
      
    } catch (error) {
      console.error('❌ Error explorando base de datos:', error.message);
    }
  }

  /**
   * Muestra un resumen del análisis en consola
   */
  displaySummary(analysis) {
    console.log('\n📊 RESUMEN DEL ANÁLISIS');
    console.log('='.repeat(30));
    
    if (analysis.analysis_summary) {
      console.log(`📅 Período: ${analysis.analysis_summary.period}`);
      console.log(`👥 Vendedores analizados: ${analysis.analysis_summary.total_salespeople}`);
      console.log(`🎯 Rendimiento general: ${analysis.analysis_summary.overall_performance.toUpperCase()}`);
    }
    
    if (analysis.statistics) {
      console.log(`📈 Puntuación promedio: ${analysis.statistics.averageScore.toFixed(2)}/10`);
      console.log(`🏆 Mejor puntuación: ${analysis.statistics.highestScore}/10`);
    }
    
    if (analysis.salespeople_rankings && analysis.salespeople_rankings.length > 0) {
      console.log('\n🏆 TOP 3 VENDEDORES:');
      
      analysis.salespeople_rankings
        .sort((a, b) => b.overall_score - a.overall_score)
        .slice(0, 3)
        .forEach((sp, index) => {
          const medal = ['🥇', '🥈', '🥉'][index];
          console.log(`${medal} ${sp.salesperson_id}: ${sp.overall_score}/10 (${sp.performance_level})`);
        });
    }
    
    if (analysis.team_insights) {
      console.log('\n💡 INSIGHTS CLAVE:');
      analysis.analysis_summary.key_insights.slice(0, 2).forEach(insight => {
        console.log(`• ${insight}`);
      });
    }
  }

  /**
   * Modo debug - explora estructura completa
   */
  async debugMode() {
    console.log('🔍 MODO DEBUG - Explorando Firebase con secreto...');
    console.log('='.repeat(50));
    
    try {
      await this.validateConfiguration();
      await this.exploreDatabase();
    } catch (error) {
      console.error('❌ Error en modo debug:', error.message);
    }
  }
}

// Ejecutar script
async function main() {
  const system = new SalesAnalysisSystemSecret();
  
  // Verificar argumentos de línea de comandos
  const args = process.argv.slice(2);
  
  if (args.includes('--debug')) {
    await system.debugMode();
  } else if (args.includes('--help')) {
    console.log(`
🚀 SISTEMA DE ANÁLISIS DE VENDEDORES (VERSIÓN CON SECRETO DE FIREBASE)

USO:
  node index-secret.js                 # Ejecutar análisis normal
  node index-secret.js --debug         # Explorar estructura de Firebase
  node index-secret.js --help          # Mostrar esta ayuda

CONFIGURACIÓN:
  1. Crea un archivo .env con:
     FIREBASE_DATABASE_URL=https://bases-efsi-default-rtdb.firebaseio.com/
     FIREBASE_DATABASE_SECRET=aWZL37FfrieEhLnCGI3d3vJj4keu9MVm6ogDjSJv
     OPENAI_API_KEY=tu_openai_api_key_aqui
     HOURS_BACK=1

ARCHIVOS GENERADOS:
  - sales-analysis-[timestamp].json         # Análisis completo en JSON
  - sales-report-[timestamp].txt            # Reporte legible
  - firebase-structure-secret-debug.json    # Estructura de DB (modo debug)

EJEMPLOS:
  HOURS_BACK=2 node index-secret.js         # Analizar últimas 2 horas
  HOURS_BACK=24 node index-secret.js        # Analizar últimas 24 horas
    `);
  } else {
    await system.run();
  }
}

// Manejo de errores globales
process.on('unhandledRejection', (error) => {
  console.error('\n💥 Error no manejado:', error.message);
  process.exit(1);
});

process.on('SIGINT', () => {
  console.log('\n👋 Proceso interrumpido por el usuario');
  process.exit(0);
});

// Ejecutar solo si es el archivo principal
if (require.main === module) {
  main().catch(error => {
    console.error('\n💥 Error fatal:', error.message);
    process.exit(1);
  });
}

module.exports = SalesAnalysisSystemSecret;
