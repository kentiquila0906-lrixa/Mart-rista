const AI_SERVICE_URL = (process.env.AI_SERVICE_URL || 'http://localhost:8000').replace(/\/$/, '');

async function postToAiService(endpoint, payload, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${AI_SERVICE_URL}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error(data.detail || `AI service error (${response.status})`);
      err.statusCode = response.status;
      err.code = data.error_code || 'AI_SERVICE_ERROR';
      throw err;
    }
    return data;
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error('AI service request timed out.');
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function embedListing(payload) {
  return postToAiService('/embed-listing', payload);
}

function semanticSearch(payload) {
  return postToAiService('/search', payload);
}

function recalculateCredibility(userId) {
  return postToAiService('/recalculate-credibility', { user_id: userId });
}

module.exports = {
  embedListing,
  semanticSearch,
  recalculateCredibility,
};
