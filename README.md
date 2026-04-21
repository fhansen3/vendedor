# 🚀 Sistema de Análisis de Vendedores WhatsApp

Sistema completo para descargar, formatear y analizar chats de WhatsApp desde Firebase Realtime Database, utilizando OpenAI para evaluar el rendimiento de vendedores.

## 📋 Características

- **Descarga automática** de chats de WhatsApp desde Firebase
- **Análisis inteligente** usando GPT-4 de OpenAI
- **Métricas detalladas** de rendimiento de vendedores
- **Reportes completos** en JSON y texto legible
- **Configuración flexible** de períodos de tiempo
- **Modo debug** para explorar estructura de datos

## 🛠️ Instalación

1. **Clonar/descargar** el proyecto
2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Configurar credenciales:**
   ```bash
   cp config.example.env .env
   ```

4. **Completar el archivo `.env`** con tus credenciales:

### 🔑 Credenciales de Firebase

Para obtener las credenciales de Firebase:

1. Ve a [Firebase Console](https://console.firebase.google.com)
2. Selecciona tu proyecto `bases-efsi`
3. Ve a **Configuración del proyecto** → **Cuentas de servicio**
4. Clic en **Generar nueva clave privada**
5. Descarga el archivo JSON y extrae los valores:

```env
FIREBASE_PROJECT_ID=bases-efsi
FIREBASE_PRIVATE_KEY_ID=tu_private_key_id_aqui
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nTu_clave_privada_aqui\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=tu_service_account@bases-efsi.iam.gserviceaccount.com
FIREBASE_CLIENT_ID=tu_client_id_aqui
FIREBASE_DATABASE_URL=https://bases-efsi-default-rtdb.firebaseio.com/
```

### 🤖 Credenciales de OpenAI

1. Ve a [OpenAI Platform](https://platform.openai.com)
2. Crea una API Key en la sección **API Keys**
3. Agrega al archivo `.env`:

```env
OPENAI_API_KEY=sk-tu_api_key_aqui
```

### ⚙️ Configuración Adicional

```env
HOURS_BACK=1          # Horas hacia atrás para analizar
OUTPUT_FORMAT=json    # Formato de salida
```

## 🚀 Uso

### Análisis Normal
```bash
npm start
# o
node index.js
```

### Análisis de Período Específico
```bash
HOURS_BACK=2 node index.js    # Últimas 2 horas
HOURS_BACK=24 node index.js   # Últimas 24 horas
```

### Modo Debug
```bash
node index.js --debug
```
Explora la estructura de tu base de datos Firebase para identificar dónde están los chats.

### Ayuda
```bash
node index.js --help
```

## 📊 Criterios de Evaluación

El sistema evalúa a los vendedores en 7 criterios principales:

1. **Profesionalismo** (0-10): Cortesía, gramática, uso apropiado del lenguaje
2. **Velocidad de Respuesta** (0-10): Tiempo de respuesta a consultas
3. **Conocimiento del Producto** (0-10): Demostración de conocimiento
4. **Técnicas de Venta** (0-10): Uso de técnicas efectivas de venta
5. **Engagement del Cliente** (0-10): Capacidad de mantener interés
6. **Resolución de Problemas** (0-10): Habilidad para resolver dudas
7. **Seguimiento** (0-10): Iniciativa para cerrar ventas

## 📁 Archivos Generados

Después de cada análisis se generan:

- `sales-analysis-[timestamp].json` - Análisis completo en JSON
- `sales-report-[timestamp].txt` - Reporte legible para humanos
- `firebase-structure-debug.json` - Estructura de DB (modo debug)

## 🔧 Solución de Problemas

### Error: "No se encontraron chats recientes"

1. Ejecuta en modo debug: `node index.js --debug`
2. Revisa la estructura generada en `firebase-structure-debug.json`
3. Ajusta la lógica en `chat-downloader.js` si es necesario

### Error de Firebase

- Verifica que las credenciales en `.env` sean correctas
- Asegúrate de que la URL de la base de datos sea la correcta
- Confirma que el service account tenga permisos de lectura

### Error de OpenAI

- Verifica que tu API key sea válida
- Confirma que tengas créditos disponibles
- Asegúrate de tener acceso a GPT-4

### Sin vendedores identificados

El sistema identifica vendedores usando heurísticas en `chat-formatter.js`. Puedes personalizar la función `isSalesperson()` según tu estructura de datos.

## 🎯 Personalización

### Identificación de Vendedores

Edita `chat-formatter.js`, función `isSalesperson()`:

```javascript
isSalesperson(sender) {
  const cleanSender = this.cleanSender(sender);
  
  // Personaliza estas reglas según tu sistema
  const salesIndicators = [
    /^(admin|sales|vendor|seller)/i,
    /\d{10,}/, // Números de teléfono
    // Agrega tus propias reglas aquí
  ];
  
  return salesIndicators.some(pattern => pattern.test(cleanSender));
}
```

### Palabras Clave de Ventas

Edita `chat-formatter.js`, array `salesKeywords`:

```javascript
this.salesKeywords = [
  'precio', 'costo', 'oferta', 'descuento',
  // Agrega palabras específicas de tu negocio
];
```

### Criterios de Evaluación

Modifica `openai-analyzer.js`, función `createAnalysisPrompt()` para ajustar los criterios de evaluación según tus necesidades.

## 📝 Estructura del Proyecto

```
├── index.js              # Script principal
├── firebase-config.js    # Configuración de Firebase
├── chat-downloader.js    # Descarga de chats
├── chat-formatter.js     # Formateo para análisis
├── openai-analyzer.js    # Análisis con OpenAI
├── package.json          # Dependencias
├── config.example.env    # Ejemplo de configuración
└── README.md            # Esta documentación
```

## 🤝 Contribución

Si encuentras mejoras o tienes sugerencias:

1. Identifica el archivo relevante
2. Haz los cambios necesarios
3. Prueba con tus datos
4. Documenta los cambios

## 📄 Licencia

MIT License - Usa libremente para tus proyectos.

---

**¿Necesitas ayuda?** Revisa los logs detallados que genera el sistema o ejecuta en modo debug para entender mejor tu estructura de datos.
