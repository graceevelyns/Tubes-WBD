export function escapeHtml(str) {
  if (str == null) return '';

  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

export function escapeHtmlRegex(str) {
  if (str == null) return '';

  const htmlEscapeMap = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '/': '&#x2F;'
  };

  return String(str).replace(/[&<>"'\/]/g, (char) => htmlEscapeMap[char]);
}
