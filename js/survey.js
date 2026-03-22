/* survey.js — Survey Form Logic, Validation, CSV Export */

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('surveyForm');
  if (!form) return;

  const toolSelect = document.getElementById('aiTool');
  const otherWrap = document.getElementById('otherToolWrap');
  const otherInput = document.getElementById('otherTool');

  // Show/hide "Other" text input
  toolSelect?.addEventListener('change', () => {
    if (toolSelect.value === 'Другое') {
      otherWrap?.classList.add('visible');
      otherInput?.setAttribute('required', '');
      otherInput?.focus();
    } else {
      otherWrap?.classList.remove('visible');
      otherInput?.removeAttribute('required');
      if (otherInput) otherInput.value = '';
    }
  });

  // Submit handler
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validateForm(form)) return;

    const data = collectFormData(form);
    exportToCSV(data);
    saveToLocalStorage(data);
    showToast('Спасибо! Ваши ответы сохранены и файл загружен.');
    form.reset();
    otherWrap?.classList.remove('visible');
    clearErrors(form);
  });

  // Clear button
  const clearBtn = document.getElementById('clearBtn');
  clearBtn?.addEventListener('click', () => {
    form.reset();
    otherWrap?.classList.remove('visible');
    clearErrors(form);
  });
});

/* --- Validation --- */
function validateForm(form) {
  let valid = true;
  clearErrors(form);

  // Email
  const email = form.querySelector('#participantEmail');
  if (!email.value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) {
    setError(email, 'Введите корректный email');
    valid = false;
  }

  // Level
  const levelChecked = form.querySelector('input[name="level"]:checked');
  if (!levelChecked) {
    const levelGroup = form.querySelector('#levelGroup');
    if (levelGroup) {
      levelGroup.classList.add('has-error');
      const err = levelGroup.querySelector('.form-error');
      if (err) { err.textContent = 'Выберите уровень владения'; err.style.display = 'block'; }
    }
    valid = false;
  }

  // Tool
  const toolSelect = form.querySelector('#aiTool');
  if (!toolSelect.value) {
    setError(toolSelect, 'Выберите ИИ-помощника');
    valid = false;
  }

  // Other tool
  if (toolSelect.value === 'Другое') {
    const other = form.querySelector('#otherTool');
    if (!other.value.trim()) {
      setError(other, 'Укажите название инструмента');
      valid = false;
    }
  }

  // Experience
  const exp = form.querySelector('#experience');
  if (!exp.value) {
    setError(exp, 'Выберите срок использования');
    valid = false;
  }

  return valid;
}

function setError(input, message) {
  const group = input.closest('.form-group');
  if (group) {
    group.classList.add('has-error');
    const err = group.querySelector('.form-error');
    if (err) { err.textContent = message; err.style.display = 'block'; }
  }
}

function clearErrors(form) {
  form.querySelectorAll('.form-group.has-error').forEach(g => {
    g.classList.remove('has-error');
    const err = g.querySelector('.form-error');
    if (err) err.style.display = 'none';
  });
}

/* --- Collect Data --- */
function collectFormData(form) {
  const toolSelect = form.querySelector('#aiTool');
  const tool = toolSelect.value === 'Другое'
    ? form.querySelector('#otherTool').value.trim()
    : toolSelect.value;

  return {
    timestamp: new Date().toISOString(),
    email: form.querySelector('#participantEmail').value.trim(),
    level: form.querySelector('input[name="level"]:checked')?.value || '',
    tool: tool,
    experience: form.querySelector('#experience').value,
    difficulties: form.querySelector('#difficulties').value.trim(),
    successes: form.querySelector('#successes').value.trim()
  };
}

/* --- CSV Export --- */
function exportToCSV(data) {
  const headers = ['timestamp', 'email', 'level', 'tool', 'experience', 'difficulties', 'successes'];
  
  // Check if there's existing CSV in localStorage
  let csvContent = localStorage.getItem('survey_csv') || '';
  
  if (!csvContent) {
    csvContent = headers.join(',') + '\n';
  }

  const row = headers.map(h => {
    const val = (data[h] || '').toString();
    // Escape quotes and wrap in quotes if contains comma/newline
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return '"' + val.replace(/"/g, '""') + '"';
    }
    return val;
  }).join(',');

  csvContent += row + '\n';
  localStorage.setItem('survey_csv', csvContent);

  // Download file
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'survey_results.csv';
  a.click();
  URL.revokeObjectURL(url);
}

/* --- LocalStorage Save --- */
function saveToLocalStorage(data) {
  const existing = JSON.parse(localStorage.getItem('survey_responses') || '[]');
  existing.push(data);
  localStorage.setItem('survey_responses', JSON.stringify(existing));
}
