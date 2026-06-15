// app.js – Shell utilities and navigation

function switchPage(name, navEl) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-'+name).classList.add('active');
  if (navEl) navEl.classList.add('active');
  // Refresh content on switch
  if (name === 'poles') renderPoles();
  if (name === 'spans') renderSpans();
  if (name === 'projects') renderProjects();
}

function closeModal(id) {
  document.getElementById(id).classList.remove('open');
  if (id === 'poleModal') stopGPS();
}

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

function escHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// Close modals on overlay click
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        const id = overlay.id;
        if (id === 'poleModal') stopGPS();
        closeModal(id);
      }
    });
  });

  // Initial render
  renderProjects();
  renderPoles();
  renderSpans();
});
