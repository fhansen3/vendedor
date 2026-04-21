const moment = require('moment');

/**
 * Formateador de chats para análisis de vendedores
 */
class ChatFormatter {
  constructor() {
    this.salesKeywords = [
      'precio', 'costo', 'oferta', 'descuento', 'promoción',
      'comprar', 'vender', 'producto', 'servicio', 'cotización',
      'disponible', 'stock', 'inventario', 'entrega', 'envío',
      'pago', 'tarjeta', 'efectivo', 'transferencia', 'factura'
    ];
  }

  /**
   * Formatea los chats para análisis de OpenAI
   * @param {Object} rawChats - Chats descargados de Firebase
   * @returns {Object} Datos formateados para análisis
   */
  formatForAnalysis(rawChats) {
    console.log('🔄 Formateando chats para análisis...');
    
    const formattedData = {
      metadata: {
        extractedAt: moment().format('YYYY-MM-DD HH:mm:ss'),
        totalChats: 0,
        totalMessages: 0,
        timeRange: {
          from: null,
          to: null
        }
      },
      salespeople: {},
      conversations: []
    };

    // Procesar cada fuente de datos
    for (const [source, chats] of Object.entries(rawChats)) {
      console.log(`📂 Procesando fuente: ${source}`);
      this.processChatsFromSource(chats, formattedData, source);
    }

    // Calcular estadísticas finales
    formattedData.metadata.totalChats = Object.keys(formattedData.salespeople).length;
    formattedData.metadata.totalMessages = formattedData.conversations.reduce(
      (total, conv) => total + conv.messages.length, 0
    );

    console.log(`✅ Formateado completado: ${formattedData.metadata.totalChats} vendedores, ${formattedData.metadata.totalMessages} mensajes`);
    
    return formattedData;
  }

  /**
   * Procesa chats de una fuente específica
   */
  processChatsFromSource(chats, formattedData, source) {
    for (const [chatId, chatData] of Object.entries(chats)) {
      if (typeof chatData === 'object' && chatData !== null) {
        const conversation = this.extractConversation(chatId, chatData, source);
        
        if (conversation && conversation.messages.length > 0) {
          formattedData.conversations.push(conversation);
          
          // Actualizar información de vendedores
          this.updateSalespeopleData(conversation, formattedData.salespeople);
          
          // Actualizar rango de tiempo
          this.updateTimeRange(conversation, formattedData.metadata.timeRange);
        }
      }
    }
  }

  /**
   * Extrae una conversación individual
   */
  extractConversation(chatId, chatData, source) {
    const messages = chatData.messages || chatData.msgs || chatData;
    
    if (!messages || typeof messages !== 'object') {
      return null;
    }

    const conversation = {
      id: chatId,
      source: source,
      participants: new Set(),
      messages: [],
      salesMetrics: {
        salesKeywordCount: 0,
        responseTime: [],
        messageCount: 0,
        customerEngagement: 0
      }
    };

    // Procesar mensajes
    for (const [msgId, msgData] of Object.entries(messages)) {
      const message = this.extractMessage(msgId, msgData);
      
      if (message) {
        conversation.messages.push(message);
        conversation.participants.add(message.sender);
        
        // Calcular métricas de ventas
        this.calculateSalesMetrics(message, conversation.salesMetrics);
      }
    }

    // Convertir Set a Array
    conversation.participants = Array.from(conversation.participants);
    
    // Ordenar mensajes por timestamp
    conversation.messages.sort((a, b) => a.timestamp - b.timestamp);
    
    // Calcular métricas finales
    this.finalizeSalesMetrics(conversation);
    
    return conversation.messages.length > 0 ? conversation : null;
  }

  /**
   * Extrae un mensaje individual
   */
  extractMessage(msgId, msgData) {
    if (typeof msgData !== 'object' || msgData === null) {
      return null;
    }

    // Extraer campos comunes
    const text = msgData.body || msgData.text || msgData.content || msgData.message || '';
    const sender = msgData.from || msgData.sender || msgData.author || msgData.participant || 'unknown';
    const timestamp = this.extractTimestamp(msgData);

    if (!text && !msgData.type) {
      return null; // Mensaje vacío
    }

    return {
      id: msgId,
      text: text.toString().trim(),
      sender: this.cleanSender(sender),
      timestamp: timestamp,
      formattedTime: moment(timestamp).format('YYYY-MM-DD HH:mm:ss'),
      type: msgData.type || 'text',
      isFromSalesperson: this.isSalesperson(sender),
      salesKeywords: this.extractSalesKeywords(text)
    };
  }

  /**
   * Extrae timestamp del mensaje
   */
  extractTimestamp(msgData) {
    const timestampFields = ['timestamp', 'time', 'created_at', 'date', 't'];
    
    for (const field of timestampFields) {
      if (msgData[field]) {
        const timestamp = msgData[field];
        
        // Convertir diferentes formatos de timestamp
        if (typeof timestamp === 'string') {
          const parsed = moment(timestamp);
          if (parsed.isValid()) {
            return parsed.valueOf();
          }
        } else if (typeof timestamp === 'number') {
          // Detectar si es timestamp en segundos o milisegundos
          const tsMs = timestamp > 1000000000000 ? timestamp : timestamp * 1000;
          if (tsMs > 0 && tsMs < Date.now() + 86400000) { // No más de 1 día en el futuro
            return tsMs;
          }
        }
      }
    }
    
    return Date.now(); // Fallback al tiempo actual
  }

  /**
   * Limpia el identificador del remitente
   */
  cleanSender(sender) {
    if (typeof sender !== 'string') {
      return sender?.toString() || 'unknown';
    }
    
    // Limpiar números de teléfono y formatos de WhatsApp
    return sender
      .replace(/[@\+\-\s]/g, '')
      .replace(/c\.us$/, '')
      .replace(/g\.us$/, '')
      .substring(0, 20); // Limitar longitud
  }

  /**
   * Determina si el remitente es un vendedor
   */
  isSalesperson(sender) {
    const cleanSender = this.cleanSender(sender);
    
    // Heurísticas para identificar vendedores
    // Puedes personalizar esta lógica según tu estructura
    const salesIndicators = [
      /^(admin|sales|vendor|seller)/i,
      /\d{10,}/, // Números de teléfono largos pueden ser vendedores
    ];
    
    return salesIndicators.some(pattern => pattern.test(cleanSender));
  }

  /**
   * Extrae palabras clave de ventas del texto
   */
  extractSalesKeywords(text) {
    if (typeof text !== 'string') return [];
    
    const textLower = text.toLowerCase();
    return this.salesKeywords.filter(keyword => 
      textLower.includes(keyword.toLowerCase())
    );
  }

  /**
   * Calcula métricas de ventas para un mensaje
   */
  calculateSalesMetrics(message, metrics) {
    metrics.messageCount++;
    
    if (message.salesKeywords.length > 0) {
      metrics.salesKeywordCount += message.salesKeywords.length;
    }
    
    // Calcular engagement del cliente (mensajes que no son del vendedor)
    if (!message.isFromSalesperson && message.text.length > 0) {
      metrics.customerEngagement++;
    }
  }

  /**
   * Finaliza el cálculo de métricas de ventas
   */
  finalizeSalesMetrics(conversation) {
    const metrics = conversation.salesMetrics;
    
    // Calcular tiempo de respuesta promedio
    const salesMessages = conversation.messages.filter(m => m.isFromSalesperson);
    const customerMessages = conversation.messages.filter(m => !m.isFromSalesperson);
    
    for (let i = 0; i < customerMessages.length; i++) {
      const customerMsg = customerMessages[i];
      const nextSalesMsg = salesMessages.find(sm => sm.timestamp > customerMsg.timestamp);
      
      if (nextSalesMsg) {
        const responseTime = (nextSalesMsg.timestamp - customerMsg.timestamp) / 1000 / 60; // en minutos
        metrics.responseTime.push(responseTime);
      }
    }
    
    // Calcular promedio de tiempo de respuesta
    metrics.avgResponseTime = metrics.responseTime.length > 0 
      ? metrics.responseTime.reduce((a, b) => a + b, 0) / metrics.responseTime.length 
      : 0;
    
    // Calcular ratio de engagement
    metrics.engagementRatio = metrics.messageCount > 0 
      ? metrics.customerEngagement / metrics.messageCount 
      : 0;
  }

  /**
   * Actualiza datos de vendedores
   */
  updateSalespeopleData(conversation, salespeople) {
    const salesPeople = conversation.participants.filter(p => this.isSalesperson(p));
    
    salesPeople.forEach(salesperson => {
      if (!salespeople[salesperson]) {
        salespeople[salesperson] = {
          id: salesperson,
          conversations: [],
          totalMessages: 0,
          totalSalesKeywords: 0,
          avgResponseTime: 0,
          engagementScore: 0
        };
      }
      
      const sp = salespeople[salesperson];
      sp.conversations.push(conversation.id);
      sp.totalMessages += conversation.salesMetrics.messageCount;
      sp.totalSalesKeywords += conversation.salesMetrics.salesKeywordCount;
      
      // Actualizar promedios
      const convCount = sp.conversations.length;
      sp.avgResponseTime = ((sp.avgResponseTime * (convCount - 1)) + conversation.salesMetrics.avgResponseTime) / convCount;
      sp.engagementScore = ((sp.engagementScore * (convCount - 1)) + conversation.salesMetrics.engagementRatio) / convCount;
    });
  }

  /**
   * Actualiza el rango de tiempo
   */
  updateTimeRange(conversation, timeRange) {
    if (conversation.messages.length === 0) return;
    
    const timestamps = conversation.messages.map(m => m.timestamp);
    const minTime = Math.min(...timestamps);
    const maxTime = Math.max(...timestamps);
    
    if (!timeRange.from || minTime < moment(timeRange.from).valueOf()) {
      timeRange.from = moment(minTime).format('YYYY-MM-DD HH:mm:ss');
    }
    
    if (!timeRange.to || maxTime > moment(timeRange.to).valueOf()) {
      timeRange.to = moment(maxTime).format('YYYY-MM-DD HH:mm:ss');
    }
  }

  /**
   * Genera resumen para OpenAI
   */
  generateSummaryForAI(formattedData) {
    const summary = {
      period: `${formattedData.metadata.timeRange.from} to ${formattedData.metadata.timeRange.to}`,
      totalSalespeople: Object.keys(formattedData.salespeople).length,
      totalConversations: formattedData.conversations.length,
      totalMessages: formattedData.metadata.totalMessages,
      salespeople: []
    };

    // Preparar datos de cada vendedor para análisis
    for (const [id, data] of Object.entries(formattedData.salespeople)) {
      summary.salespeople.push({
        id: id,
        conversationCount: data.conversations.length,
        messageCount: data.totalMessages,
        salesKeywordUsage: data.totalSalesKeywords,
        averageResponseTime: Math.round(data.avgResponseTime * 100) / 100,
        customerEngagementScore: Math.round(data.engagementScore * 100) / 100,
        conversations: data.conversations.map(convId => {
          const conv = formattedData.conversations.find(c => c.id === convId);
          return conv ? {
            id: conv.id,
            messageCount: conv.messages.length,
            salesKeywords: conv.salesMetrics.salesKeywordCount,
            responseTime: conv.salesMetrics.avgResponseTime,
            engagement: conv.salesMetrics.engagementRatio,
            sampleMessages: conv.messages
              .filter(m => m.isFromSalesperson && m.text.length > 10)
              .slice(0, 3)
              .map(m => ({
                text: m.text.substring(0, 200),
                time: m.formattedTime,
                salesKeywords: m.salesKeywords
              }))
          } : null;
        }).filter(Boolean)
      });
    }

    return summary;
  }
}

module.exports = ChatFormatter;
