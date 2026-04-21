#!/usr/bin/env node

require('dotenv').config();
const ChatDownloader = require('./chat-downloader');
const ChatFormatter = require('./chat-formatter');
const OpenAIAnalyzer = require('./openai-analyzer');

/**
 * Script principal para analizar vendedores desde Firebase
 */
class SalesAnalysisSystem {
  constructor() {
    this.downloader = new ChatDownloader();
    this.formatter = new ChatFormatter();
    this.analyzer = new OpenAIAnalyzer();
  }

  /**
   * Ejecuta el análisis completo
   */
  async run() {
    console.log('🚀 Iniciando análisis de vendedores...');
    console.log('='.repeat(50));
    
    try {
      // Validar configuración
      await this.validateConfiguration();
      
      // 1. Descargar chats de la última hora
      const hoursBack = parseInt(process.env.HOURS_BACK) || 1;
      console.log(`⏰ Descargando chats de las últimas ${hoursBack} hora(s)...`);
      
      const rawChats = await this.downloader.getRecentChats(hoursBack);
      
      if (!rawChats || Object.keys(rawChats).length === 0) {
        console.log('⚠️ No se encontraron chats recientes.');
        console.log('💡 Intentando mostrar estructura de la base de datos...');
        
        await this.downloader.getDatabaseStructure();
        
        console.log('\n📋 POSIBLES SOLUCIONES:');
        console.log('1. Verificar que la base de datos tenga datos recientes');
        console.log('2. Ajustar la variable HOURS_BACK en el archivo .env');
        console.log('3. Verificar la estructura de datos en Firebase');
        
        return;
      }
      
      // 2. Formatear datos para análisis
      console.log('\n🔄 Formateando datos para análisis...');
      const formattedData = this.formatter.formatForAnalysis(rawChats);
      
      if (formattedData.metadata.totalMessages === 0) {
        console.log('⚠️ No se encontraron mensajes válidos para analizar.');
        return;
      }
      
      // 3. Generar resumen para OpenAI
      const aiSummary = this.formatter.generateSummaryForAI(formattedData);
      
      if (aiSummary.salespeople.length === 0) {
        console.log('⚠️ No se identificaron vendedores en los datos.');
        console.log('💡 Revisa la lógica de identificación de vendedores en chat-formatter.js');
        return;
      }
      
      // 4. Analizar con OpenAI
      console.log('\n🤖 Enviando a OpenAI para análisis...');
      const analysis = await this.analyzer.analyzeSalesPerformance(aiSummary);
      
      // 5. Guardar resultados
      console.log('\n💾 Guardando resultados...');
      const savedFiles = await this.analyzer.saveAnalysis(analysis);
      
      // 6. Mostrar resumen
      this.displaySummary(analysis);
      
      console.log('\n✅ Análisis completado exitosamente!');
      console.log(`📁 Archivos guardados en: ${savedFiles.jsonPath.replace(/\/[^/]*$/, '')}`);
      
      return analysis;
      
    } catch (error) {
      console.error('\n❌ Error durante el análisis:', error.message);
      
      if (error.message.includes('Firebase')) {
        console.log('\n🔧 SOLUCIÓN FIREBASE:');
        console.log('1. Verifica tus credenciales de Firebase en el archivo .env');
        console.log('2. Asegúrate de que la URL de la base de datos sea correcta');
        console.log('3. Verifica que el service account tenga permisos de lectura');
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
   * Valida la configuración necesaria
   */
  async validateConfiguration() {
    console.log('🔍 Validando configuración...');
    
    const requiredEnvVars = [
      'FIREBASE_PROJECT_ID',
      'FIREBASE_PRIVATE_KEY',
      'FIREBASE_CLIENT_EMAIL',
      'FIREBASE_DATABASE_URL',
      'OPENAI_API_KEY'
    ];
    
    const missing = requiredEnvVars.filter(varName => !process.env[varName]);
    
    if (missing.length > 0) {
      throw new Error(`Faltan variables de entorno: ${missing.join(', ')}\nCopia config.example.env a .env y completa los valores.`);
    }
    
    console.log('✅ Configuración validada');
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
   * Modo debug - muestra estructura de Firebase
   */
  async debugMode() {
    console.log('🔍 MODO DEBUG - Explorando estructura de Firebase...');
    console.log('='.repeat(50));
    
    try {
      await this.validateConfiguration();
      const structure = await this.downloader.getDatabaseStructure(3);
      
      console.log('\n📋 Estructura completa guardada en: firebase-structure-debug.json');
      
      const fs = require('fs').promises;
      await fs.writeFile(
        'firebase-structure-debug.json', 
        JSON.stringify(structure, null, 2), 
        'utf8'
      );
      
    } catch (error) {
      console.error('❌ Error en modo debug:', error.message);
    }
  }
}

// Ejecutar script
async function main() {
  const system = new SalesAnalysisSystem();
  
  // Verificar argumentos de línea de comandos
  const args = process.argv.slice(2);
  
  if (args.includes('--debug')) {
    await system.debugMode();
  } else if (args.includes('--help')) {
    console.log(`
🚀 SISTEMA DE ANÁLISIS DE VENDEDORES

USO:
  node index.js                 # Ejecutar análisis normal
  node index.js --debug         # Explorar estructura de Firebase
  node index.js --help          # Mostrar esta ayuda

CONFIGURACIÓN:
  1. Copia config.example.env a .env
  2. Completa las credenciales de Firebase y OpenAI
  3. Ajusta HOURS_BACK según necesites (default: 1 hora)

ARCHIVOS GENERADOS:
  - sales-analysis-[timestamp].json    # Análisis completo en JSON
  - sales-report-[timestamp].txt       # Reporte legible
  - firebase-structure-debug.json      # Estructura de DB (modo debug)

EJEMPLOS:
  HOURS_BACK=2 node index.js           # Analizar últimas 2 horas
  OUTPUT_FORMAT=json node index.js     # Formato específico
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

module.exports = SalesAnalysisSystem;
