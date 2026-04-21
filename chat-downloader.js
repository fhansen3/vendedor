const moment = require('moment');
const { initializeFirebase } = require('./firebase-config');

/**
 * Descarga chats de WhatsApp de Firebase Realtime Database
 */
class ChatDownloader {
  constructor() {
    this.database = initializeFirebase();
  }

  /**
   * Obtiene chats de la última hora
   * @param {number} hoursBack - Número de horas hacia atrás para buscar
   * @returns {Promise<Object>} Chats encontrados
   */
  async getRecentChats(hoursBack = 1) {
    try {
      console.log(`📥 Descargando chats de las últimas ${hoursBack} hora(s)...`);
      
      const cutoffTime = moment().subtract(hoursBack, 'hours').valueOf();
      console.log(`⏰ Buscando chats desde: ${moment(cutoffTime).format('YYYY-MM-DD HH:mm:ss')}`);

      // Buscar en diferentes posibles rutas de chats
      const possiblePaths = [
        'chats',
        'whatsapp_chats', 
        'messages',
        'conversations',
        'chat_data'
      ];

      let allChats = {};
      
      for (const path of possiblePaths) {
        try {
          const snapshot = await this.database.ref(path).once('value');
          const data = snapshot.val();
          
          if (data) {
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
        const rootSnapshot = await this.database.ref('/').once('value');
        const rootData = rootSnapshot.val();
        
        if (rootData) {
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
        const timestamp = msgData.timestamp || msgData.time || msgData.created_at || msgData.date;
        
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
      'from', 'to', 'sender', 'recipient',
      'timestamp', 'time', 'date', 'created_at'
    ];
    
    const keys = Object.keys(obj);
    return chatIndicators.some(indicator => 
      keys.some(key => key.toLowerCase().includes(indicator))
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
      console.log('🔍 Analizando estructura de la base de datos...');
      const snapshot = await this.database.ref('/').once('value');
      const data = snapshot.val();
      
      if (!data) {
        console.log('❌ No se encontraron datos en la base de datos');
        return {};
      }

      const structure = this.analyzeStructure(data, maxDepth);
      console.log('📋 Estructura encontrada:', JSON.stringify(structure, null, 2));
      return structure;
    } catch (error) {
      console.error('❌ Error analizando estructura:', error);
      return {};
    }
  }

  analyzeStructure(obj, maxDepth, currentDepth = 0) {
    if (currentDepth >= maxDepth || typeof obj !== 'object' || obj === null) {
      return typeof obj;
    }

    const structure = {};
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value === 'object' && value !== null) {
        const childKeys = Object.keys(value);
        structure[key] = {
          type: 'object',
          childCount: childKeys.length,
          sampleKeys: childKeys.slice(0, 5),
          structure: childKeys.length < 10 ? 
            this.analyzeStructure(value, maxDepth, currentDepth + 1) : 
            'too_many_children'
        };
      } else {
        structure[key] = typeof value;
      }
    }
    return structure;
  }
}

module.exports = ChatDownloader;
