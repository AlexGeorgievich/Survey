/* dashboard.js — Analytics Dashboard Logic */

(function() {
  'use strict';

  /* ===== CONSTANTS ===== */
  const NEON_COLORS = [
    '#6c63ff','#00d4ff','#ff6bcb','#36d399','#fbbf24',
    '#f472b6','#818cf8','#34d399','#fb923c','#a78bfa',
    '#22d3ee','#f87171','#4ade80','#e879f9','#facc15'
  ];

  const LEVEL_ORDER = ['Новичок','Начинающий','Средний','Продвинутый','Эксперт'];
  const LEVEL_SCORES = { 'Новичок':1, 'Начинающий':2, 'Средний':3, 'Продвинутый':4, 'Эксперт':5 };

  const EXP_ORDER = ['Меньше месяца','1–6 месяцев','6–12 месяцев','1–2 года','Более 2 лет'];

  /* Stop words for word cloud */
  const STOP_WORDS = new Set([
    'и','в','на','с','по','для','не','но','а','что','как','это','из','от',
    'к','за','о','при','их','его','её','он','она','они','мы','вы','я',
    'то','так','же','бы','ли','ни','ещё','уже','до','без','более',
    'или','было','быть','был','была','были','есть','всё','очень',
    'мне','меня','мой','моя','нет','да','чтобы','можно','могу','может',
    'много','нужно','также','только','который','которая','которые','через',
    'после','перед','между','под','над','около','может','всех','всего',
    'чем','тоже','себя','свой','свои','этого','этот','эта','все','где',
    'когда','если','того','тем','них','тех','там','тут','вот','помощью',
    'использую','помогает','использовать','работы','работу','работа'
  ]);

  /* Categories for difficulties */
  const DIFF_CATEGORIES = [
    { name: 'Качество ответов',    keys: ['неточн','галлюцин','ошиб','достоверн','выдуман','ошибёт','неправильн'] },
    { name: 'Промпт-инжиниринг',   keys: ['промпт','вопрос','сформулир','правильн','задават'] },
    { name: 'Стоимость',            keys: ['стоимост','цен','дорог','подписк','оплат','api','бюджет'] },
    { name: 'Безопасность данных',  keys: ['безопасн','конфиденц','утечк','приватн','данных'] },
    { name: 'Русский язык',         keys: ['русск','русскоязычн','язык','перевод','локализ'] },
    { name: 'Интеграция',           keys: ['интегр','процесс','встроит','подключ','рабоч'] },
    { name: 'Зависимость от ИИ',    keys: ['зависим','навык','атрофир','забыва','разучил'] },
    { name: 'Контекст и лимиты',    keys: ['контекст','длин','ограничен','лимит','окно'] },
    { name: 'Предсказуемость',      keys: ['предсказуем','итерац','нестабильн','результат','контрол'] },
    { name: 'Обучение',             keys: ['учить','обучен','слишком много','начать','разобрат'] }
  ];

  /* Categories for successes */
  const SUCC_CATEGORIES = [
    { name: 'Автоматизация',       keys: ['автоматизир','автоматиз','рутин'] },
    { name: 'Скорость разработки', keys: ['быстр','ускор','экономи','сократи','продуктивн','время'] },
    { name: 'Генерация кода',      keys: ['код','программ','разработ','прототип','unit','тест'] },
    { name: 'Генерация текстов',   keys: ['текст','пис','черновик','контент','пост','письм','доку'] },
    { name: 'Аналитика',           keys: ['аналит','отчёт','отчет','данн','пайплайн','логов'] },
    { name: 'Визуальный контент',  keys: ['визуал','изображ','дизайн','арт','контент-арт','карт'] },
    { name: 'Обучение и подготовка', keys: ['учебн','экзамен','подготов','материал','урок'] },
    { name: 'Продукт / бизнес',    keys: ['продукт','бизнес','рынок','клиент','вывел','прода'] },
    { name: 'HR и документы',      keys: ['резюме','ваканс','договор','шаблон','hr','кадр'] },
    { name: 'Впечатления',         keys: ['впечатл','обнадёж','нравит','понравил','здоров','круто'] }
  ];

  /* ===== STATE ===== */
  let rawData = [];
  let filteredData = [];
  let chartInstances = {};

  /* ===== DOM REFS ===== */
  const $ = id => document.getElementById(id);

  /* ===== INIT ===== */
  document.addEventListener('DOMContentLoaded', () => {
    $('btnPlatformData')?.addEventListener('click', loadPlatformData);
    $('fileUpload')?.addEventListener('change', handleFileUpload);
    $('btnConfirmMapping')?.addEventListener('click', confirmMapping);

    ['filterLevel','filterExp','filterTool'].forEach(id => {
      $(id)?.addEventListener('change', applyFilters);
    });
  });

  /* ===== DATA LOADING ===== */
  function loadPlatformData() {
    // Merge demo data with localStorage responses
    const stored = JSON.parse(localStorage.getItem('survey_responses') || '[]');
    rawData = [...DEMO_DATA, ...stored];

    $('btnPlatformData').classList.add('active-source');
    $('btnUploadLabel').classList.remove('active-source');
    $('mappingScreen')?.classList.add('hidden');

    buildDashboard();
  }

  function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const ext = file.name.split('.').pop().toLowerCase();

    if (ext === 'json') {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          rawData = JSON.parse(ev.target.result);
          showMappingScreen(Object.keys(rawData[0] || {}));
        } catch(err) { console.error(err); showToast('Ошибка парсинга JSON', 'error'); }
      };
      reader.readAsText(file);
    } else if (ext === 'csv') {
      const reader = new FileReader();
      reader.onload = (ev) => {
        rawData = parseCSV(ev.target.result);
        showMappingScreen(Object.keys(rawData[0] || {}));
      };
      reader.readAsText(file);
    } else if (['xlsx','xls'].includes(ext)) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const wb = XLSX.read(new Uint8Array(ev.target.result), { type:'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          rawData = XLSX.utils.sheet_to_json(ws);
          showMappingScreen(Object.keys(rawData[0] || {}));
        } catch(err) { console.error(err); showToast('Ошибка чтения Excel', 'error'); }
      };
      reader.readAsArrayBuffer(file);
    } else {
      showToast('Поддерживаются только CSV, JSON, XLSX', 'error');
    }

    $('btnUploadLabel')?.classList.add('active-source');
    $('btnPlatformData')?.classList.remove('active-source');
  }

  /* ===== CSV PARSER ===== */
  function parseCSV(text) {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"(.*)"$/, '$1'));
    return lines.slice(1).map(line => {
      const vals = splitCSVLine(line);
      const obj = {};
      headers.forEach((h, i) => obj[h] = (vals[i] || '').trim().replace(/^"(.*)"$/, '$1'));
      return obj;
    });
  }

  function splitCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (const ch of line) {
      if (ch === '"') { inQuotes = !inQuotes; }
      else if (ch === ',' && !inQuotes) { result.push(current); current = ''; }
      else { current += ch; }
    }
    result.push(current);
    return result;
  }

  /* ===== MAPPING SCREEN ===== */
  const MAPPING_FIELDS = [
    { key:'level', label:'Уровень владения', hint:'число или текст' },
    { key:'tool', label:'ИИ-инструменты', hint:'название' },
    { key:'experience', label:'Сроки использования', hint:'опыт' },
    { key:'difficulties', label:'Сложности', hint:'текст' },
    { key:'successes', label:'Успехи', hint:'текст' },
    { key:'comments', label:'Комментарии', hint:'текст' }
  ];

  const AUTO_DETECT = {
    level: ['уровень','владен','навык','скилл','level','proficiency'],
    tool: ['инструмент','помощник','tool','assistant','ии','ai'],
    experience: ['срок','давно','стаж','опыт','experience','время'],
    difficulties: ['слож','трудн','проблем','барьер','difficult','challenge'],
    successes: ['успех','достиж','результ','success','achieve'],
    comments: ['коммент','замечан','отзыв','comment','feedback','мнен']
  };

  function showMappingScreen(columns) {
    const grid = $('mappingGrid');
    grid.innerHTML = '';

    MAPPING_FIELDS.forEach(f => {
      const div = document.createElement('div');
      div.className = 'form-group';
      div.innerHTML = `
        <label class="form-label">${f.label} <span class="text-muted">(${f.hint})</span></label>
        <select class="form-select mapping-select" data-field="${f.key}">
          <option value="">— не выбрано —</option>
          ${columns.map(c => `<option value="${c}">${c}</option>`).join('')}
        </select>
      `;
      grid.appendChild(div);

      // Auto-detect
      const select = div.querySelector('select');
      const keywords = AUTO_DETECT[f.key] || [];
      for (const col of columns) {
        const colLower = col.toLowerCase();
        if (keywords.some(kw => colLower.includes(kw))) {
          select.value = col;
          break;
        }
      }
    });

    $('mappingScreen')?.classList.remove('hidden');
    $('emptyState')?.classList.add('hidden');
  }

  function confirmMapping() {
    const selects = document.querySelectorAll('.mapping-select');
    const mapping = {};
    selects.forEach(s => mapping[s.dataset.field] = s.value);

    // Remap data with value normalization
    rawData = rawData.map(row => ({
      level: normalizeLevel(row[mapping.level]),
      tool: row[mapping.tool] || '',
      experience: normalizeExperience(row[mapping.experience]),
      difficulties: row[mapping.difficulties] || '',
      successes: row[mapping.successes] || '',
      comments: row[mapping.comments] || ''
    }));

    $('mappingScreen')?.classList.add('hidden');
    buildDashboard();
  }

  /* ===== LEVEL NORMALIZATION ===== */
  function normalizeLevel(raw) {
    if (!raw && raw !== 0) return '';
    const val = String(raw).trim().toLowerCase();

    // Numeric: 1-5
    const num = parseInt(val);
    if (!isNaN(num) && num >= 1 && num <= 5) return LEVEL_ORDER[num - 1];

    // Text matching
    if (/^1\b|новичо?к|начинающ.*поль|beginner|none|нулев|не\s*владе|не\s*использ/i.test(val)) return 'Новичок';
    if (/^2\b|начинающ|basic|базов|немного|мало|начальн|ознаком/i.test(val)) return 'Начинающий';
    if (/^3\b|средн|intermediate|уверен|средне|нормальн|обычн/i.test(val)) return 'Средний';
    if (/^4\b|продвинут|advanced|хорош|высок|опытн|глубок/i.test(val)) return 'Продвинутый';
    if (/^5\b|эксперт|expert|профессион|отличн|максим|мастер/i.test(val)) return 'Эксперт';

    // Exact match (already normalized)
    for (const lvl of LEVEL_ORDER) {
      if (val === lvl.toLowerCase()) return lvl;
    }

    return '';
  }

  /* ===== EXPERIENCE NORMALIZATION ===== */
  function normalizeExperience(raw) {
    if (!raw) return '';
    const val = String(raw).trim();
    const lower = val.toLowerCase();

    // Exact match with EXP_ORDER first
    for (const exp of EXP_ORDER) {
      if (lower === exp.toLowerCase()) return exp;
    }

    // Standard months-based patterns
    if (/мен(ее|ьше)\s*(1\s*)?мес|до\s*(1\s*)?мес|< ?1\s*мес|less.*month|недел/i.test(lower)) return 'Меньше месяца';
    if (/1[\s–-]*6\s*мес|от\s*1.*до\s*6|полгод|несколько\s*мес/i.test(lower)) return '1–6 месяцев';
    if (/6[\s–-]*12\s*мес|от\s*6.*до\s*12|полгод.*год/i.test(lower)) return '6–12 месяцев';
    if (/от\s*1[\s–-]*до\s*2\s*год|1[\s–-]*2\s*год|год.*два|пару\s*лет/i.test(lower) && !/мес/i.test(lower)) return '1–2 года';
    if (/бол(ее|ьше)\s*2\s*(год|лет)|свыше\s*2|>\s*2\s*год|2\+\s*год|more.*2.*year/i.test(lower)) return 'Более 2 лет';

    // Preserve original value as-is (for dynamic chart rendering)
    // This handles real data with different categories like
    // "Менее 1 года", "От 1 до 2 лет", "От 2 до 3 лет", "3 и более лет"
    return val;
  }

  /* ===== TOOL NAME NORMALIZATION ===== */
  function cleanTools(rawText) {
    if (!rawText) return [];
    const items = rawText.split(/[,;\/]+/).map(s => s.trim().toLowerCase()).filter(Boolean);
    const result = [];

    for (let item of items) {
      item = item.replace(/\s+/g, ' ').trim();
      // Skip junk
      if (/^(не знаю|нет|никак|ничего|пока нет|—|-|\.{2,}|нету)$/i.test(item)) continue;

      // Normalize
      if (/chat\s*g\s*p\s*t|чат\s*г\s*п\s*т|gpt[\s-]?[34o]|openai/i.test(item)) { result.push('ChatGPT'); }
      else if (/claude|клод|anthropic/i.test(item)) { result.push('Claude'); }
      else if (/gemini|джемини|гемини|bard|бард|google ai/i.test(item)) { result.push('Gemini'); }
      else if (/copilot|копайлот|копилот|github cop/i.test(item)) { result.push('Copilot'); }
      else if (/midjourney|миджорни|миджёрни|mid\s*j/i.test(item)) { result.push('Midjourney'); }
      else if (/cursor|курсор/i.test(item)) { result.push('Cursor'); }
      else if (/yandex\s*gpt|яндекс\s*gpt|яндексгпт|yagpt|алиса/i.test(item)) { result.push('YandexGPT'); }
      else if (/dall[\s-]?e|далле|дали/i.test(item)) { result.push('DALL-E'); }
      else if (/stable\s*diff|стейбл|sd\s|sdxl/i.test(item)) { result.push('Stable Diffusion'); }
      else if (/perplexity|перплексити/i.test(item)) { result.push('Perplexity'); }
      else if (/notion\s*ai|ноушен/i.test(item)) { result.push('Notion AI'); }
      else if (/github|гитхаб/i.test(item)) { result.push('GitHub Copilot'); }
      else if (/codeium|кодиум/i.test(item)) { result.push('Codeium'); }
      else if (/tabnine|табнайн/i.test(item)) { result.push('Tabnine'); }
      else if (/llama|лама/i.test(item)) { result.push('LLaMA'); }
      else if (/mistral|мистраль/i.test(item)) { result.push('Mistral'); }
      else if (/grok|грок/i.test(item)) { result.push('Grok'); }
      else if (/suno|суно/i.test(item)) { result.push('Suno'); }
      else if (/runway|ранвей/i.test(item)) { result.push('Runway'); }
      else if (/v0\.dev|v0|верцел/i.test(item)) { result.push('v0.dev'); }
      else if (/windsurf|виндсёрф/i.test(item)) { result.push('Windsurf'); }
      else if (/replit|реплит/i.test(item)) { result.push('Replit'); }
      else if (/bolt|болт/i.test(item)) { result.push('Bolt'); }
      else if (/deepseek|дипсик/i.test(item)) { result.push('DeepSeek'); }
      else if (item.length > 1) {
        result.push(item.charAt(0).toUpperCase() + item.slice(1));
      }
    }
    return [...new Set(result)];
  }

  /* ===== TEXT CATEGORIZATION ===== */
  function categorizeTexts(texts, categories) {
    const counts = {};
    categories.forEach(c => counts[c.name] = 0);

    texts.forEach(text => {
      if (!text) return;
      const lower = text.toLowerCase();
      let matched = false;
      categories.forEach(c => {
        if (c.keys.some(k => lower.includes(k))) {
          counts[c.name]++;
          matched = true;
        }
      });
      if (!matched) {
        counts['Прочее'] = (counts['Прочее'] || 0) + 1;
      }
    });

    // Sort by count descending
    return Object.entries(counts)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1]);
  }

  /* ===== FILTERS ===== */
  function populateFilters() {
    populateFilter('filterLevel', rawData.map(d => d.level));
    populateFilter('filterExp', rawData.map(d => d.experience));
    populateFilter('filterTool', rawData.flatMap(d => cleanTools(d.tool)));
  }

  function populateFilter(id, values) {
    const el = $(id);
    if (!el) return;
    const unique = [...new Set(values.filter(Boolean))].sort();
    el.innerHTML = '<option value="">Все</option>' +
      unique.map(v => `<option value="${v}">${v}</option>`).join('');
  }

  function applyFilters() {
    const fLevel = $('filterLevel')?.value;
    const fExp = $('filterExp')?.value;
    const fTool = $('filterTool')?.value;

    filteredData = rawData.filter(d => {
      if (fLevel && d.level !== fLevel) return false;
      if (fExp && d.experience !== fExp) return false;
      if (fTool && !cleanTools(d.tool).includes(fTool)) return false;
      return true;
    });

    renderAll(filteredData);
  }

  /* ===== BUILD DASHBOARD ===== */
  function buildDashboard() {
    // Show all sections
    ['miniStats','filtersBar','metricsGrid','chartsRow1','chartsRow2','chartsRow3','chartsRow4']
      .forEach(id => $(id)?.classList.remove('hidden'));
    $('emptyState')?.classList.add('hidden');

    populateFilters();
    filteredData = [...rawData];
    renderAll(filteredData);
  }

  function renderAll(data) {
    try { renderMetrics(data); } catch(e) { console.error('renderMetrics:', e); }
    try { renderMiniStats(data); } catch(e) { console.error('renderMiniStats:', e); }
    try { renderLevelChart(data); } catch(e) { console.error('renderLevelChart:', e); }
    try { renderExperienceChart(data); } catch(e) { console.error('renderExperienceChart:', e); }
    try { renderTreemap(data); } catch(e) { console.error('renderTreemap:', e); }
    try { renderToolsTable(data); } catch(e) { console.error('renderToolsTable:', e); }
    try { renderDifficultiesChart(data); } catch(e) { console.error('renderDifficultiesChart:', e); }
    try { renderSuccessesChart(data); } catch(e) { console.error('renderSuccessesChart:', e); }
    try { renderInterestingComments(data); } catch(e) { console.error('renderInterestingComments:', e); }
    try { renderComments(data); } catch(e) { console.error('renderComments:', e); }
  }

  /* ===== METRICS ===== */
  function renderMetrics(data) {
    const total = data.length;
    const avgScore = total ? (data.reduce((s, d) => s + (LEVEL_SCORES[d.level] || 0), 0) / total).toFixed(1) : 0;
    const comments = data.filter(d => d.difficulties || d.successes).length;
    const allTools = data.flatMap(d => cleanTools(d.tool));
    const toolCounts = countItems(allTools);
    const topTool = toolCounts[0];
    const beginners = data.filter(d => isBeginnerExperience(d.experience)).length;
    const beginnerPct = total ? Math.round(beginners / total * 100) : 0;
    const uniqueTools = new Set(allTools).size;

    $('mTotal').textContent = total;
    $('mAvgLevel').textContent = avgScore;
    $('mComments').textContent = comments;
    $('mTopTool').textContent = topTool ? topTool[0] : '—';
    $('mTopToolPct').textContent = topTool ? `Топ-инструмент (${Math.round(topTool[1]/allTools.length*100)}%)` : 'Топ-инструмент';
    $('mBeginners').textContent = beginnerPct + '%';
    $('mUnique').textContent = uniqueTools;
  }

  function renderMiniStats(data) {
    const total = data.length;
    const avgScore = total ? (data.reduce((s, d) => s + (LEVEL_SCORES[d.level] || 0), 0) / total).toFixed(1) : 0;
    const allTools = data.flatMap(d => cleanTools(d.tool));
    const topTool = countItems(allTools)[0];
    const beginners = data.filter(d => isBeginnerExperience(d.experience)).length;

    $('statTotal').textContent = total;
    $('statAvgLevel').textContent = avgScore;
    $('statTopTool').textContent = topTool ? topTool[0] : '—';
    $('statBeginners').textContent = total ? Math.round(beginners/total*100) + '%' : '0%';
  }

  /* ===== LEVEL CHART (Bar) ===== */
  function renderLevelChart(data) {
    destroyChart('level');
    const canvas = $('chartLevel');
    canvas.parentElement.style.height = '300px';

    const counts = {};
    LEVEL_ORDER.forEach(l => counts[l] = 0);
    data.forEach(d => { if (counts[d.level] !== undefined) counts[d.level]++; });
    const total = data.length;

    chartInstances.level = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: LEVEL_ORDER,
        datasets: [{
          data: LEVEL_ORDER.map(l => counts[l]),
          backgroundColor: ['#ff6bcb','#fbbf24','#00d4ff','#6c63ff','#36d399'],
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 48
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: {
            color: '#e2e8f0',
            anchor: 'end',
            align: 'top',
            font: { weight: 'bold', size: 12 },
            formatter: (val) => total ? `${val} (${Math.round(val/total*100)}%)` : val
          }
        },
        scales: {
          x: { ticks: { color: '#94a3b8', font: { size: 11 } }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { beginAtZero: true, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } }
        }
      },
      plugins: [ChartDataLabels]
    });
  }

  /* ===== EXPERIENCE CHART (Donut) ===== */
  function renderExperienceChart(data) {
    destroyChart('experience');
    const canvas = $('chartExperience');
    canvas.parentElement.style.height = '300px';

    // Dynamic categories: detect actual unique experience values
    const allValues = data.map(d => d.experience).filter(Boolean);
    const uniqueValues = [...new Set(allValues)];

    // Check if all values match EXP_ORDER
    const allMatchStandard = uniqueValues.every(v => EXP_ORDER.includes(v));
    const labels = allMatchStandard ? EXP_ORDER : uniqueValues.sort();

    // Count per category
    const counts = {};
    labels.forEach(l => counts[l] = 0);
    data.forEach(d => { if (d.experience && counts[d.experience] !== undefined) counts[d.experience]++; });

    // Remove empty categories for cleaner chart
    const activeLabels = labels.filter(l => counts[l] > 0);
    const activeData = activeLabels.map(l => counts[l]);
    
    // Custom ultra-vibrant palette specifically for Experience Donut Chart
    const CHART_COLORS = ['#00d4ff', '#ff007f', '#00ff88', '#8a2be2', '#ffaa00', '#ff00ff', '#39ff14'];
    const activeColors = activeLabels.map((_, i) => CHART_COLORS[i % CHART_COLORS.length]);
    const total = data.length;

    chartInstances.experience = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels: activeLabels,
        datasets: [{
          data: activeData,
          backgroundColor: activeColors,
          borderColor: '#111827',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '55%',
        plugins: {
          legend: {
            position: 'right',
            labels: { color: '#e2e8f0', padding: 12, font: { size: 11 }, usePointStyle: true }
          },
          datalabels: {
            color: '#fff',
            font: { weight: 'bold', size: 11 },
            formatter: (val) => total && val ? Math.round(val/total*100) + '%' : ''
          }
        }
      },
      plugins: [ChartDataLabels]
    });
  }

  /* ===== TREEMAP (Fallback to horizontal bar if plugin unavailable) ===== */
  function renderTreemap(data) {
    destroyChart('treemap');
    const canvas = $('chartTreemap');
    canvas.parentElement.style.height = '380px';

    const allTools = data.flatMap(d => cleanTools(d.tool));
    const toolCounts = countItems(allTools);

    // Check if treemap type is registered
    const hasTreemap = Chart.registry && Chart.registry.controllers && Chart.registry.controllers.get('treemap');

    if (hasTreemap) {
      const treeData = toolCounts.map(([name, count], i) => ({
        name,
        value: count,
        color: NEON_COLORS[i % NEON_COLORS.length]
      }));

      chartInstances.treemap = new Chart(canvas, {
        type: 'treemap',
        data: {
          datasets: [{
            tree: treeData,
            key: 'value',
            labels: {
              display: true,
              formatter: (ctx) => ctx.raw._data ? ctx.raw._data.name : '',
              color: '#fff',
              font: { size: 12, weight: 'bold' }
            },
            backgroundColor: (ctx) => {
              if (ctx.raw && ctx.raw._data) return ctx.raw._data.color;
              return '#6c63ff';
            },
            borderColor: '#111827',
            borderWidth: 2,
            spacing: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false }, datalabels: { display: false } }
        }
      });
    } else {
      // Fallback: render as a colorful horizontal bar chart
      const labels = toolCounts.map(c => c[0]);
      const values = toolCounts.map(c => c[1]);
      const bgColors = toolCounts.map((_, i) => NEON_COLORS[i % NEON_COLORS.length]);

      chartInstances.treemap = new Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            data: values,
            backgroundColor: bgColors,
            borderRadius: 6,
            borderSkipped: false,
            barThickness: 20
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            datalabels: {
              color: '#fff',
              anchor: 'end',
              align: 'right',
              font: { size: 11, weight: 'bold' },
              formatter: (val) => val
            }
          },
          scales: {
            x: { beginAtZero: true, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
            y: { ticks: { color: '#e2e8f0', font: { size: 11 } }, grid: { display: false } }
          }
        },
        plugins: [ChartDataLabels]
      });
    }
  }

  /* ===== TOOLS TABLE ===== */
  function renderToolsTable(data) {
    const wrap = $('toolsTableWrap');
    if (!wrap) return;
    const allTools = data.flatMap(d => cleanTools(d.tool));
    const toolCounts = countItems(allTools);
    const max = toolCounts[0]?.[1] || 1;
    const total = allTools.length;

    const top14 = toolCounts.slice(0, 14);
    const medals = ['🥇','🥈','🥉'];

    let html = `<table class="tools-table">
      <thead><tr><th>#</th><th>Инструмент</th><th>Кол-во</th><th>Доля</th><th></th></tr></thead><tbody>`;

    top14.forEach(([name, count], i) => {
      const pct = Math.round(count / total * 100);
      const barW = Math.round(count / max * 100);
      const rankClass = i < 3 ? ['gold','silver','bronze'][i] : '';
      const rankLabel = i < 3 ? medals[i] : (i + 1);
      html += `<tr>
        <td class="rank ${rankClass}">${rankLabel}</td>
        <td>${name}</td>
        <td>${count}</td>
        <td>${pct}%</td>
        <td style="width:40%"><div class="progress-bar-wrap"><div class="progress-bar-fill" style="width:${barW}%"></div></div></td>
      </tr>`;
    });

    html += '</tbody></table>';
    wrap.innerHTML = html;
  }

  /* ===== DIFFICULTIES CHART ===== */
  function renderDifficultiesChart(data) {
    destroyChart('difficulties');
    const texts = data.map(d => d.difficulties).filter(Boolean);
    const cats = categorizeTexts(texts, DIFF_CATEGORIES);
    if (cats.length > 0) {
      renderHorizontalBar('chartDifficulties', 'difficulties', cats, texts.length, '#ff6bcb');
    }
  }

  /* ===== SUCCESSES CHART ===== */
  function renderSuccessesChart(data) {
    destroyChart('successes');
    const texts = data.map(d => d.successes).filter(Boolean);
    const cats = categorizeTexts(texts, SUCC_CATEGORIES);
    if (cats.length > 0) {
      renderHorizontalBar('chartSuccesses', 'successes', cats, texts.length, '#36d399');
    }
  }

  function renderHorizontalBar(canvasId, chartKey, categories, total, color) {
    const canvas = $(canvasId);
    if (!canvas) return;

    // Set height before creating chart
    const height = Math.max(220, categories.length * 36 + 60);
    canvas.parentElement.style.height = height + 'px';

    const labels = categories.map(c => c[0]);
    const values = categories.map(c => c[1]);

    chartInstances[chartKey] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: color + '99',
          borderColor: color,
          borderWidth: 1,
          borderRadius: 4,
          barThickness: 22
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          datalabels: {
            color: '#e2e8f0',
            anchor: 'end',
            align: 'right',
            font: { size: 11, weight: 'bold' },
            formatter: (val) => total ? `${val} (${Math.round(val/total*100)}%)` : val
          }
        },
        scales: {
          x: { beginAtZero: true, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
          y: { ticks: { color: '#e2e8f0', font: { size: 11 } }, grid: { display: false } }
        }
      },
      plugins: [ChartDataLabels]
    });
  }

  /* ===== INTERESTING COMMENTS ===== */
  function renderInterestingComments(data) {
    const container = $('interestingComments');
    if (!container) return;

    // Extract all comments, sort by length descending to find the most detailed ("interesting") ones
    const allComments = data
      .map(d => [d.difficulties, d.successes, d.comments || ''].filter(Boolean).join(' · '))
      .filter(c => c.trim().length > 20) // Only pick reasonably long entries
      .sort((a, b) => b.length - a.length); // Sort by length descending

    // Take top 5
    const topComments = allComments.slice(0, 5);

    if (!topComments.length) {
      container.innerHTML = '<p class="text-dim" style="padding:16px">Нет подробных комментариев</p>';
      return;
    }

    container.innerHTML = topComments.map((c, i) => {
      const color = NEON_COLORS[i % NEON_COLORS.length];
      return `<div class="comment-item" style="border-left: 3px solid ${color}">${escapeHTML(c)}</div>`;
    }).join('');
  }

  /* ===== COMMENTS ===== */
  function renderComments(data) {
    const container = $('commentsList');
    if (!container) return;

    const comments = data
      .map(d => [d.difficulties, d.successes, d.comments || ''].filter(Boolean).join(' · '))
      .filter(c => c.trim());

    if (!comments.length) {
      container.innerHTML = '<p class="text-dim" style="padding:16px">Нет комментариев</p>';
      return;
    }

    container.innerHTML = comments.map(c =>
      `<div class="comment-item">${escapeHTML(c)}</div>`
    ).join('');
  }

  /* ===== UTILS ===== */
  function isBeginnerExperience(val) {
    if (!val) return false;
    const lower = String(val).trim().toLowerCase();
    if (['меньше месяца', '1–6 месяцев'].includes(lower)) return true;
    if (/менее\s*1\s*года|до\s*1\s*года|<\s*1\s*года|меньше\s*года/i.test(lower)) return true;
    return false;
  }

  function countItems(arr) {
    const counts = {};
    arr.forEach(item => counts[item] = (counts[item] || 0) + 1);
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }

  function destroyChart(key) {
    if (chartInstances[key]) {
      chartInstances[key].destroy();
      chartInstances[key] = null;
    }
  }

  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
})();
