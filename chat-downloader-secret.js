const moment = require('moment');
const { getFirebaseData, FirebaseSecretConfig } = require('./firebase-config-secret');

/**
 * Descarga chats usando Firebase Database Secret
 */
class ChatDownloaderSecret {
  constructor() {
    this.config = new FirebaseSecretConfig();
  }

  /**
   * Obtiene chats de la última hora usando REST API
   * @param {number} hoursBack - Número de horas hacia atrás para buscar
   * @returns {Promise<Object>} Chats encontrados
   */
  async getRecentChats(hoursBack = 1) {
    try {
      console.log(`📥 Descargando chats de las últimas ${hoursBack} hora(s) usando secreto...`);
      
      const cutoffTime = moment().subtract(hoursBack, 'hours').valueOf();
      console.log(`⏰ Buscando chats desde: ${moment(cutoffTime).format('YYYY-MM-DD HH:mm:ss')}`);

      // Test de conexión primero
      const connectionTest = await this.config.testConnection();
      if (!connectionTest) {
        throw new Error('No se pudo conectar a Firebase con el secreto proporcionado');
      }

      // Buscar en diferentes posibles rutas de chats
      const possiblePaths = [
        'chats',
        'whatsapp_chats', 
        'messages',
        'conversations',
        'chat_data',
        'whatsapp',
        'wa_chats'
      ];

      let allChats = {};
      
      for (const path of possiblePaths) {
        try {
          console.log(`🔍 Buscando en: ${path}`);
          const data = await getFirebaseData(path);
          
          if (data && typeof data === 'object') {
            console.log(`✅ Encontrados datos en ruta: ${path}`);
            const recentChats = this.filterRecentChats(data, cutoffTime);
            if (Object.keys(recentChats).length > 0) {
              allChats[path] = recentChats;
            }
          }
        } catch (error) {
          console.log(`⚠️ No se pudo acceder a la ruta ${path}: ${error.message}`);
        }
      }

      // Si no encontramos nada en rutas específicas, buscar en la raíz
      if (Object.keys(allChats).length === 0) {
        console.log('🔍 Buscando en la estructura raíz de la base de datos...');
        const rootData = await getFirebaseData('');
        
        if (rootData && typeof rootData === 'object') {
          const recentChats = this.searchForChatsInStructure(rootData, cutoffTime);
          if (Object.keys(recentChats).length > 0) {
            allChats.root = recentChats;
          }
        }
      }

      const totalMessages = this.countTotalMessages(allChats);
      console.log(`📊 Total de mensajes encontrados: ${totalMessages}`);
      
      return allChats;
    } catch (error) {
      console.error('❌ Error descargando chats:', error);
      throw error;
    }
  }

  /**
   * Obtiene datos específicos de una ruta
   */
  async getDataFromPath(path) {
    try {
      return await getFirebaseData(path);
    } catch (error) {
      console.error(`❌ Error obteniendo datos de ${path}:`, error.message);
      return null;
    }
  }

  /**
   * Filtra chats por tiempo
   */
  filterRecentChats(data, cutoffTime) {
    const recentChats = {};
    
    for (const [chatId, chatData] of Object.entries(data)) {
      if (typeof chatData === 'object' && chatData !== null) {
        // Buscar mensajes en diferentes estructuras posibles
        const messages = chatData.messages || chatData.msgs || chatData;
        
        if (messages && typeof messages === 'object') {
          const recentMessages = this.filterMessagesByTime(messages, cutoffTime);
          
          if (Object.keys(recentMessages).length > 0) {
            recentChats[chatId] = {
              ...chatData,
              messages: recentMessages,
              messageCount: Object.keys(recentMessages).length
            };
          }
        }
      }
    }
    
    return recentChats;
  }

  /**
   * Filtra mensajes por timestamp
   */
  filterMessagesByTime(messages, cutoffTime) {
    const recentMessages = {};
    
    for (const [msgId, msgData] of Object.entries(messages)) {
      if (typeof msgData === 'object' && msgData !== null) {
        const timestamp = msgData.timestamp || msgData.time || msgData.created_at || msgData.date || msgData.t;
        
        if (timestamp) {
          const msgTime = typeof timestamp === 'string' ? 
            moment(timestamp).valueOf() : 
            (timestamp * 1000 > Date.now() ? timestamp : timestamp * 1000);
          
          if (msgTime >= cutoffTime) {
            recentMessages[msgId] = msgData;
          }
        } else {
          // Si no hay timestamp, incluir el mensaje (podría ser reciente)
          recentMessages[msgId] = msgData;
        }
      }
    }
    
    return recentMessages;
  }

  /**
   * Busca chats recursivamente en la estructura
   */
  searchForChatsInStructure(data, cutoffTime, maxDepth = 3, currentDepth = 0) {
    if (currentDepth >= maxDepth || typeof data !== 'object' || data === null) {
      return {};
    }

    const foundChats = {};

    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'object' && value !== null) {
        // Verificar si parece un chat (tiene mensajes, texto, etc.)
        if (this.looksLikeChat(value)) {
          const recentMessages = this.filterRecentChats({[key]: value}, cutoffTime);
          if (Object.keys(recentMessages).length > 0) {
            foundChats[key] = recentMessages[key];
          }
        } else {
          // Buscar recursivamente
          const subChats = this.searchForChatsInStructure(value, cutoffTime, maxDepth, currentDepth + 1);
          if (Object.keys(subChats).length > 0) {
            foundChats[key] = subChats;
          }
        }
      }
    }

    return foundChats;
  }

  /**
   * Determina si un objeto parece ser un chat
   */
  looksLikeChat(obj) {
    if (typeof obj !== 'object' || obj === null) return false;
    
    const chatIndicators = [
      'messages', 'msgs', 'text', 'body', 'content',
      'from', 'to', 'sender', 'recipient', 'author',
      'timestamp', 'time', 'date', 'created_at',
      'whatsapp', 'wa', 'chat'
    ];
    
    const keys = Object.keys(obj);
    const keyString = keys.join(' ').toLowerCase();
    
    return chatIndicators.some(indicator => 
      keyString.includes(indicator.toLowerCase())
    );
  }

  /**
   * Cuenta el total de mensajes
   */
  countTotalMessages(chats) {
    let total = 0;
    
    function countRecursive(obj) {
      if (typeof obj === 'object' && obj !== null) {
        if (obj.messageCount) {
          total += obj.messageCount;
        } else if (obj.messages) {
          total += Object.keys(obj.messages).length;
        } else {
          for (const value of Object.values(obj)) {
            countRecursive(value);
          }
        }
      }
    }
    
    countRecursive(chats);
    return total;
  }

  /**
   * Obtiene estructura de la base de datos para debugging
   */
  async getDatabaseStructure(maxDepth = 2) {
    try {
      console.log('🔍 Analizando estructura de la base de datos con secreto...');
      return await this.config.exploreStructure(maxDepth);
    } catch (error) {
      console.error('❌ Error analizando estructura:', error);
      return {};
    }
  }

  /**
   * Busca en rutas específicas de WhatsApp
   */
  async searchWhatsAppPaths() {
    const whatsappPaths = [
      'whatsapp',
      'wa',
      'chats',
      'messages',
      'conversations',
      'chat_sessions',
      'user_chats',
      'customer_chats'
    ];

    console.log('🔍 Buscando rutas específicas de WhatsApp...');
    const foundPaths = {};

    for (const path of whatsappPaths) {
      try {
        const data = await getFirebaseData(path);
        if (data) {
          foundPaths[path] = {
            hasData: true,
            dataType: typeof data,
            sampleKeys: typeof data === 'object' ? Object.keys(data).slice(0, 5) : [],
            totalKeys: typeof data === 'object' ? Object.keys(data).length : 0
          };
          console.log(`✅ Encontrado: ${path} (${foundPaths[path].totalKeys} elementos)`);
        }
      } catch (error) {
        foundPaths[path] = {
          hasData: false,
          error: error.message
        };
      }
    }

    return foundPaths;
  }
}

module.exports = ChatDownloaderSecret;
