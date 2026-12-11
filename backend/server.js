require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const apiRoutes = require('./src/routes/api');
const { createCorsOptions } = require('./src/config/cors');
const groqService = require('./src/services/groqService');
const sarvamService = require('./src/services/sarvamService');
const ragService = require('./src/services/ragService');

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || '0.0.0.0';

// Trust proxy headers on managed cloud hosts (Render/reverse proxies) for accurate rate limiting
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());
app.use(cors(createCorsOptions(process.env)));
// Larger body limit specifically for audio uploads on /api/stt
app.use('/api/stt', express.json({ limit: '10mb' }), express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '10mb' }));
app.use(express.json({ limit: '1mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 60,
  message: { success: false, error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Routes
app.use('/api', apiRoutes);

// Health check
app.get('/health', (req, res) => {
  const kbStats = ragService.getStats();
  res.json({
    status: 'ok',
    provider: groqService.isAvailable ? 'groq' : 'demo',
    mode: groqService.isAvailable ? 'live' : 'demo',
    model: groqService.isAvailable ? groqService.modelName : null,
    ragAvailable: kbStats.ragAvailable,
    indexedChunks: kbStats.indexedChunks,
    timestamp: new Date().toISOString()
  });
});

// Error handler
app.use((err, req, res, next) => {
  const sanitized = sarvamService.sanitizeErrorMessage(groqService.sanitizeErrorMessage(err));
  console.error('Server error:', sanitized);
  res.status(err?.status >= 400 && err?.status < 600 ? err.status : 500).json({
    success: false,
    error: err?.status === 403 ? 'Origin blocked by CORS policy' : 'Internal server error'
  });
});

app.listen(PORT, HOST, async () => {
  console.log(`Server listening on http://${HOST}:${PORT}`);

  await ragService.hydrateRemoteIndexIfNeeded();
  const kbStats = ragService.getStats();
  console.log(
    kbStats.ragAvailable
      ? `NCERT RAG index ready (${kbStats.indexedBooks} books, ${kbStats.indexedChunks} vectors)`
      : 'NCERT RAG index not present (General AI mode active for all subjects)'
  );

  if (groqService.isAvailable) {
    console.log(`Groq provider configured (model: ${groqService.modelName})`);
    const check = await groqService.verifyModels();
    if (check.ok) {
      console.log(`Groq API verified (${check.models.length} models available, active: ${check.activeModel})`);
    } else {
      console.warn(`Groq API key configured but verification failed: ${check.error}`);
    }
  } else {
    console.log('Server running in DEMO mode (no GROQ_API_KEY configured)');
  }

  if (sarvamService.isConfigured) {
    const sarvamCheck = await sarvamService.verifyConnection();
    if (sarvamCheck.connected) {
      console.log(`Sarvam AI verified (${sarvamCheck.models.translation}, ${sarvamCheck.models.tts}, ${sarvamCheck.models.stt})`);
    } else {
      console.warn(`Sarvam AI configured but verification failed: ${sarvamCheck.lastError}`);
    }
  } else {
    console.log('Sarvam AI not configured (SARVAM_API_KEY absent; browser Web Speech fallback active)');
  }
});
