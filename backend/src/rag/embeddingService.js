const fs = require('fs');
const path = require('path');

const MODEL_ID = 'Xenova/all-MiniLM-L6-v2';
const EMBEDDING_DIM = 384;
const CACHE_DIR = process.env.HF_CACHE_DIR
  ? path.resolve(process.env.HF_CACHE_DIR)
  : path.join(__dirname, '../../.cache/huggingface');

let pipelinePromise = null;
let loadedFlag = false;
let lastLoadError = null;

function hasLocalCachedModel() {
  const modelDir = path.join(CACHE_DIR, 'Xenova', 'all-MiniLM-L6-v2');
  return fs.existsSync(modelDir) && fs.readdirSync(modelDir).length > 0;
}

async function initPipeline() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const { pipeline, env } = await import('@huggingface/transformers');
  env.cacheDir = CACHE_DIR;
  if (process.env.ORT_NUM_THREADS || process.env.RENDER) {
    const threads = Math.max(1, Number(process.env.ORT_NUM_THREADS) || 1);
    if (env.backends?.onnx?.wasm) {
      env.backends.onnx.wasm.numThreads = threads;
    }
  }

  const preferLocal = hasLocalCachedModel();
  try {
    const extractor = await pipeline('feature-extraction', MODEL_ID, {
      local_files_only: preferLocal,
      dtype: 'q8'
    });
    loadedFlag = true;
    lastLoadError = null;
    return extractor;
  } catch (err) {
    if (preferLocal) {
      // Fallback: cache might be partial, allow remote fetch
      const extractor = await pipeline('feature-extraction', MODEL_ID, {
        local_files_only: false,
        dtype: 'q8'
      });
      loadedFlag = true;
      lastLoadError = null;
      return extractor;
    }
    // Fallback if offline check fails and files already exist under another cache layout
    try {
      const extractor = await pipeline('feature-extraction', MODEL_ID, {
        local_files_only: true
      });
      loadedFlag = true;
      lastLoadError = null;
      return extractor;
    } catch {
      lastLoadError = err.message;
      throw err;
    }
  }
}

async function getExtractor() {
  if (!pipelinePromise) {
    pipelinePromise = initPipeline().catch((err) => {
      pipelinePromise = null;
      loadedFlag = false;
      lastLoadError = err.message;
      throw err;
    });
  }
  return pipelinePromise;
}

function l2Normalize(vec) {
  const out = new Float32Array(vec.length);
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    sumSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(sumSq) || 1;
  for (let i = 0; i < vec.length; i++) {
    out[i] = vec[i] / norm;
  }
  return out;
}

function formatChunkForEmbedding(chunk) {
  return `${chunk.book} | Class ${chunk.classLevel} ${chunk.subject} | ${chunk.chapter}\n${chunk.text}`;
}

async function embedText(text) {
  const clean = String(text || '').trim();
  if (!clean) {
    return new Float32Array(EMBEDDING_DIM);
  }
  const extractor = await getExtractor();
  const output = await extractor(clean, { pooling: 'mean', normalize: true });
  return l2Normalize(output.data);
}

async function embedBatch(texts, batchSize = 24, onProgress = null) {
  const extractor = await getExtractor();
  const results = [];

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize).map((t) => String(t || '').trim() || ' ');
    const output = await extractor(batch, { pooling: 'mean', normalize: true });
    const data = output.data;
    const dim = output.dims && output.dims.length >= 2 ? output.dims[output.dims.length - 1] : EMBEDDING_DIM;

    for (let j = 0; j < batch.length; j++) {
      const slice = data.subarray(j * dim, (j + 1) * dim);
      results.push(l2Normalize(slice));
    }

    if (typeof onProgress === 'function') {
      onProgress(Math.min(i + batch.length, texts.length), texts.length);
    }
  }

  return results;
}

function getModelInfo() {
  return {
    modelId: MODEL_ID,
    dimensions: EMBEDDING_DIM,
    cacheDir: CACHE_DIR,
    cachedOnDisk: hasLocalCachedModel(),
    loaded: loadedFlag,
    lastError: lastLoadError
  };
}

module.exports = {
  MODEL_ID,
  EMBEDDING_DIM,
  CACHE_DIR,
  getExtractor,
  embedText,
  embedBatch,
  formatChunkForEmbedding,
  hasLocalCachedModel,
  getModelInfo
};
