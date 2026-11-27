// =====================================================================
// index.js — entry page: shows live platform numbers
// =====================================================================

// Loads the numbers from the server; if it is unreachable, counts them
// from the local sample data instead.
async function loadStats() {
  let stats;
  try {
    stats = await api('/api/stats');
  } catch {
    const response = await fetch('data/companies.json');
    const companies = await response.json();
    stats = {
      raising: companies.filter((c) => c.status === 'raising').length,
      investors: companies.reduce((sum, c) => sum + c.investors, 0),
      total_raised: companies.reduce((sum, c) => sum + c.raised, 0),
    };
  }
  showStats(stats);
}

let lastStats = null;

function showStats(stats) {
  lastStats = stats;
  const locale = getLanguage() === 'ru' ? 'ru-RU' : 'en-US';
  document.getElementById('stat-raising').textContent = stats.raising;
  document.getElementById('stat-investors').textContent = stats.investors.toLocaleString(locale);
  document.getElementById('stat-raised').textContent = moneyShort(stats.total_raised);
}

// Numbers are formatted differently in Russian, so redraw on language change
document.addEventListener('languagechange', () => {
  if (lastStats) showStats(lastStats);
});

loadStats();
