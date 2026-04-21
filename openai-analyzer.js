const OpenAI = require('openai');
require('dotenv').config();

/**
 * Analizador de vendedores usando OpenAI
 */
class OpenAIAnalyzer {
    constructor() {
        this.openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY
        });

        this.analysisPrompt = this.createAnalysisPrompt();
    }

    /**
     * Analiza el rendimiento de vendedores
     * @param {Object} salesData - Datos formateados de ventas
     * @returns {Promise<Object>} Análisis de OpenAI
     */
    async analyzeSalesPerformance(salesData) {
        try {
            console.log('🤖 Enviando datos a OpenAI para análisis...');
            console.log(`📊 Analizando ${salesData.totalSalespeople} vendedores con ${salesData.totalMessages} mensajes`);

            const prompt = this.buildPrompt(salesData);

            const response = await this.openai.chat.completions.create({
                model: "gpt-4-turbo-preview",
                messages: [{
                        role: "system",
                        content: this.analysisPrompt
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                temperature: 0.3,
                max_tokens: 4000,
                response_format: {
                    type: "json_object"
                }
            });

            const analysis = JSON.parse(response.choices[0].message.content);

            console.log('✅ Análisis completado por OpenAI');
            return this.processAnalysis(analysis, salesData);

        } catch (error) {
            console.error('❌ Error en análisis de OpenAI:', error);
            throw error;
        }
    }

    /**
     * Crea el prompt principal para el análisis
     */
    createAnalysisPrompt() {
        return `Eres un experto analista de ventas y atención al cliente. Tu tarea es evaluar el rendimiento de vendedores basándote en sus conversaciones de WhatsApp.

CRITERIOS DE EVALUACIÓN:
1. **Profesionalismo** (0-10): Cortesía, gramática, uso apropiado del lenguaje
2. **Velocidad de Respuesta** (0-10): Tiempo de respuesta a consultas de clientes
3. **Conocimiento del Producto** (0-10): Demostración de conocimiento sobre productos/servicios
4. **Técnicas de Venta** (0-10): Uso de técnicas efectivas de venta y persuasión
5. **Engagement del Cliente** (0-10): Capacidad de mantener al cliente interesado
6. **Resolución de Problemas** (0-10): Habilidad para resolver dudas y objeciones
7. **Seguimiento** (0-10): Iniciativa para hacer seguimiento y cerrar ventas

FORMATO DE RESPUESTA:
Debes responder ÚNICAMENTE en formato JSON válido con esta estructura:

{
  "analysis_summary": {
    "period": "período analizado",
    "total_salespeople": número,
    "overall_performance": "excelente|bueno|regular|deficiente",
    "key_insights": ["insight1", "insight2", "insight3"]
  },
  "salespeople_rankings": [
    {
      "salesperson_id": "id_vendedor",
      "overall_score": número_entre_0_y_10,
      "ranking": posición_numérica,
      "scores": {
        "profesionalismo": número_0_10,
        "velocidad_respuesta": número_0_10,
        "conocimiento_producto": número_0_10,
        "tecnicas_venta": número_0_10,
        "engagement_cliente": número_0_10,
        "resolucion_problemas": número_0_10,
        "seguimiento": número_0_10
      },
      "strengths": ["fortaleza1", "fortaleza2"],
      "areas_for_improvement": ["mejora1", "mejora2"],
      "performance_level": "excelente|bueno|regular|deficiente",
      "recommendations": ["recomendación1", "recomendación2"]
    }
  ],
  "team_insights": {
    "best_practices": ["práctica1", "práctica2"],
    "common_issues": ["problema1", "problema2"],
    "training_recommendations": ["entrenamiento1", "entrenamiento2"]
  }
}

INSTRUCCIONES IMPORTANTES:
- Analiza cada vendedor individualmente
- Considera el contexto y volumen de conversaciones
- Sé específico en tus observaciones
- Proporciona recomendaciones accionables
- Mantén un tono profesional pero constructivo
- Si hay pocos datos, menciona la limitación pero proporciona el mejor análisis posible`;
    }

    /**
     * Construye el prompt con los datos específicos
     */
    buildPrompt(salesData) {
        let prompt = `DATOS PARA ANÁLISIS:

PERÍODO: ${salesData.period}
TOTAL VENDEDORES: ${salesData.totalSalespeople}
TOTAL CONVERSACIONES: ${salesData.totalConversations}
TOTAL MENSAJES: ${salesData.totalMessages}

VENDEDORES Y SU RENDIMIENTO:
`;

        salesData.salespeople.forEach((sp, index) => {
            prompt += `
${index + 1}. VENDEDOR: ${sp.id}
   - Conversaciones: ${sp.conversationCount}
   - Mensajes enviados: ${sp.messageCount}
   - Palabras clave de ventas usadas: ${sp.salesKeywordUsage}
   - Tiempo promedio de respuesta: ${sp.averageResponseTime} minutos
   - Score de engagement: ${sp.customerEngagementScore}
   
   MUESTRA DE CONVERSACIONES:`;

            sp.conversations.slice(0, 2).forEach((conv, convIndex) => {
                prompt += `
   
   Conversación ${convIndex + 1} (ID: ${conv.id}):
   - Mensajes: ${conv.messageCount}
   - Palabras clave de ventas: ${conv.salesKeywords}
   - Tiempo de respuesta: ${conv.responseTime} min
   - Engagement: ${conv.engagement}
   
   Mensajes de muestra del vendedor:`;

                conv.sampleMessages.forEach((msg, msgIndex) => {
                    prompt += `
   ${msgIndex + 1}. [${msg.time}] "${msg.text}"
      Palabras clave detectadas: ${msg.salesKeywords.join(', ') || 'ninguna'}`;
                });
            });

            prompt += '\n' + '='.repeat(50) + '\n';
        });

        return prompt;
    }

    /**
     * Procesa y enriquece el análisis de OpenAI
     */
    processAnalysis(analysis, originalData) {
        const processedAnalysis = {
            ...analysis,
            metadata: {
                analyzedAt: new Date().toISOString(),
                dataSource: 'Firebase Realtime Database',
                aiModel: 'gpt-4-turbo-preview',
                originalDataSummary: {
                    period: originalData.period,
                    totalSalespeople: originalData.totalSalespeople,
                    totalConversations: originalData.totalConversations,
                    totalMessages: originalData.totalMessages
                }
            }
        };

        // Agregar estadísticas adicionales
        if (analysis.salespeople_rankings) {
            const scores = analysis.salespeople_rankings.map(sp => sp.overall_score);
            processedAnalysis.statistics = {
                averageScore: scores.reduce((a, b) => a + b, 0) / scores.length,
                highestScore: Math.max(...scores),
                lowestScore: Math.min(...scores),
                scoreDistribution: {
                    excellent: scores.filter(s => s >= 8.5).length,
                    good: scores.filter(s => s >= 7 && s < 8.5).length,
                    average: scores.filter(s => s >= 5.5 && s < 7).length,
                    poor: scores.filter(s => s < 5.5).length
                }
            };
        }

        return processedAnalysis;
    }

    /**
     * Genera reporte en formato texto legible
     */
    generateTextReport(analysis) {
        let report = `
📊 REPORTE DE ANÁLISIS DE VENDEDORES
${'='.repeat(50)}

📅 Período Analizado: ${analysis.analysis_summary.period}
👥 Total Vendedores: ${analysis.analysis_summary.total_salespeople}
🎯 Rendimiento General: ${analysis.analysis_summary.overall_performance.toUpperCase()}

💡 INSIGHTS PRINCIPALES:
${analysis.analysis_summary.key_insights.map(insight => `• ${insight}`).join('\n')}

📈 ESTADÍSTICAS GENERALES:
• Puntuación Promedio: ${analysis.statistics?.averageScore?.toFixed(2) || 'N/A'}/10
• Puntuación Más Alta: ${analysis.statistics?.highestScore || 'N/A'}/10
• Puntuación Más Baja: ${analysis.statistics?.lowestScore || 'N/A'}/10

🏆 RANKING DE VENDEDORES:
${'='.repeat(30)}
`;

        if (analysis.salespeople_rankings) {
            analysis.salespeople_rankings
                .sort((a, b) => b.overall_score - a.overall_score)
                .forEach((sp, index) => {
                    const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}.`;

                    report += `
${medal} ${sp.salesperson_id} - ${sp.overall_score}/10 (${sp.performance_level.toUpperCase()})
   
   📊 Puntuaciones Detalladas:
   • Profesionalismo: ${sp.scores.profesionalismo}/10
   • Velocidad de Respuesta: ${sp.scores.velocidad_respuesta}/10
   • Conocimiento del Producto: ${sp.scores.conocimiento_producto}/10
   • Técnicas de Venta: ${sp.scores.tecnicas_venta}/10
   • Engagement del Cliente: ${sp.scores.engagement_cliente}/10
   • Resolución de Problemas: ${sp.scores.resolucion_problemas}/10
   • Seguimiento: ${sp.scores.seguimiento}/10
   
   ✅ Fortalezas:
   ${sp.strengths.map(s => `   • ${s}`).join('\n')}
   
   🔄 Áreas de Mejora:
   ${sp.areas_for_improvement.map(a => `   • ${a}`).join('\n')}
   
   💡 Recomendaciones:
   ${sp.recommendations.map(r => `   • ${r}`).join('\n')}
   
   ${'-'.repeat(40)}
`;
                });
        }

        report += `
🎯 INSIGHTS DEL EQUIPO:
${'='.repeat(25)}

✅ Mejores Prácticas Identificadas:
${analysis.team_insights.best_practices.map(bp => `• ${bp}`).join('\n')}

⚠️ Problemas Comunes:
${analysis.team_insights.common_issues.map(ci => `• ${ci}`).join('\n')}

📚 Recomendaciones de Entrenamiento:
${analysis.team_insights.training_recommendations.map(tr => `• ${tr}`).join('\n')}

${'='.repeat(50)}
Reporte generado el: ${new Date().toLocaleString('es-ES')}
`;

        return report;
    }

    /**
     * Guarda el análisis en diferentes formatos
     */
    async saveAnalysis(analysis, outputDir = './output') {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const fs = require('fs').promises;

        try {
            // Crear directorio si no existe
            await fs.mkdir(outputDir, {
                recursive: true
            });

            // Guardar JSON completo
            const jsonPath = `${outputDir}/sales-analysis-${timestamp}.json`;
            await fs.writeFile(jsonPath, JSON.stringify(analysis, null, 2), 'utf8');

            // Guardar reporte de texto
            const textReport = this.generateTextReport(analysis);
            const textPath = `${outputDir}/sales-report-${timestamp}.txt`;
            await fs.writeFile(textPath, textReport, 'utf8');

            console.log(`💾 Análisis guardado en:`);
            console.log(`   JSON: ${jsonPath}`);
            console.log(`   Reporte: ${textPath}`);

            return {
                jsonPath,
                textPath,
                analysis
            };

        } catch (error) {
            console.error('❌ Error guardando análisis:', error);
            throw error;
        }
    }
}

module.exports = OpenAIAnalyzer;