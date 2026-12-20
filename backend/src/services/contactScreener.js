const SCREENING_RULES = [
  {
    category: 'phone_number',
    regex: /(?:\+?63[\s.-]?9\d{2}|09\d{2})[\s.-]?\d{3}[\s.-]?\d{4}\b|\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b/i,
  },
  {
    category: 'external_social',
    regex: /\b(?:fb\.com|facebook\.com|m\.me|messenger|instagram\.com|ig\s*[:@]|t\.me|telegram|tg\s*[:@]|viber|whatsapp|tiktok\.com|discord\.gg)\b/i,
  },
  {
    category: 'external_url_or_payment',
    regex: /https?:\/\/[^\s]+|\b(?:paypal\.me|gcash\.com|paymaya|maya\.ph|bit\.ly|tinyurl\.com|shope\.ee)\b/i,
  },
];

const SOFT_WARNING_BANNER =
  'Safety Advisory: Sharing phone numbers, external links, or off-platform social handles is discouraged. Please keep negotiations inside Mart-rista and meet only at sanctioned NDMU campus zones (Library Lobby, Main Gate Guardhouse, or Student Center).';

function screenChatMessage(content) {
  const text = String(content || '');
  const matchedCategories = [];

  for (const rule of SCREENING_RULES) {
    if (rule.regex.test(text)) {
      matchedCategories.push(rule.category);
    }
  }

  const safetyFlagged = matchedCategories.length > 0;
  return {
    safetyFlagged,
    matchedCategories,
    warningMessage: safetyFlagged ? SOFT_WARNING_BANNER : null,
  };
}

module.exports = {
  screenChatMessage,
  SOFT_WARNING_BANNER,
};
