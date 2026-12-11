const DEFAULT_DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000'
];

function normalizeOrigin(origin = '') {
  return String(origin || '').trim().replace(/\/+$/, '');
}

function parseConfiguredOrigins(raw = '') {
  return String(raw || '')
    .split(',')
    .map((item) => normalizeOrigin(item))
    .filter(Boolean);
}

function matchesOriginRule(requestOrigin, rule) {
  if (!requestOrigin || !rule) return false;
  if (rule === '*') return true;
  if (rule.includes('*')) {
    // Convert bounded glob like https://*.vercel.app or https://vidya-*.vercel.app safely to regex
    const escaped = rule
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '[a-zA-Z0-9-]+');
    const regex = new RegExp(`^${escaped}$`, 'i');
    return regex.test(requestOrigin);
  }
  return requestOrigin.toLowerCase() === rule.toLowerCase();
}

function getAllowedOrigins(env = process.env) {
  const configured = [
    ...parseConfiguredOrigins(env.CORS_ORIGIN),
    ...parseConfiguredOrigins(env.ALLOWED_ORIGINS),
    ...parseConfiguredOrigins(env.FRONTEND_URL)
  ];
  return Array.from(new Set([...DEFAULT_DEV_ORIGINS, ...configured]));
}

function isOriginAllowed(origin, env = process.env) {
  if (!origin) return true; // Health checks, curl, server-to-server requests
  const cleanOrigin = normalizeOrigin(origin);
  const rules = getAllowedOrigins(env);
  return rules.some((rule) => matchesOriginRule(cleanOrigin, rule));
}

function createCorsOptions(env = process.env) {
  return {
    origin(origin, callback) {
      if (isOriginAllowed(origin, env)) {
        return callback(null, true);
      }
      const err = new Error(`CORS policy blocked origin: ${origin}`);
      err.status = 403;
      return callback(err, false);
    },
    credentials: true
  };
}

module.exports = {
  DEFAULT_DEV_ORIGINS,
  normalizeOrigin,
  parseConfiguredOrigins,
  getAllowedOrigins,
  isOriginAllowed,
  createCorsOptions
};
