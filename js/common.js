/* common.js — Navigation, Registration Modal, Utilities */

document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  initModal();
});

/* --- Mobile Navigation --- */
function initNavigation() {
  const burger = document.querySelector('.burger');
  const menu = document.querySelector('.navbar-menu');
  if (!burger || !menu) return;

  burger.addEventListener('click', () => {
    burger.classList.toggle('open');
    menu.classList.toggle('open');
  });

  // Close on link click
  menu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      burger.classList.remove('open');
      menu.classList.remove('open');
    });
  });

  // Close on outside click
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target) && !burger.contains(e.target)) {
      burger.classList.remove('open');
      menu.classList.remove('open');
    }
  });
}

/* --- Registration Modal --- */
function initModal() {
  const openBtns = document.querySelectorAll('[data-modal="register"]');
  const overlay = document.getElementById('registerModal');
  if (!overlay) return;

  const closeBtn = overlay.querySelector('.modal-close');
  const form = overlay.querySelector('#registerForm');

  openBtns.forEach(btn => btn.addEventListener('click', (e) => {
    e.preventDefault();
    overlay.classList.add('active');
    const firstInput = form?.querySelector('input');
    if (firstInput) setTimeout(() => firstInput.focus(), 200);
  }));

  const closeModal = () => overlay.classList.remove('active');
  closeBtn?.addEventListener('click', closeModal);
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = form.querySelector('#regEmail')?.value;
    const pass = form.querySelector('#regPassword')?.value;
    if (email && pass) {
      showToast('Регистрация выполнена! Добро пожаловать.', 'success');
      closeModal();
      form.reset();
    }
  });
}

/* --- Toast Notification --- */
function showToast(message, type = 'success') {
  let toast = document.querySelector('.toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.className = 'toast' + (type === 'error' ? ' error' : '');
  
  requestAnimationFrame(() => {
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3500);
  });
}

/* --- Animate on scroll --- */
function animateOnScroll() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('animate-in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll('.animate-target').forEach(el => observer.observe(el));
}

// Run after load
window.addEventListener('load', animateOnScroll);
