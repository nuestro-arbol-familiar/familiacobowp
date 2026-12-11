(function () {
  'use strict';
  var modal = document.querySelector('[data-agf-modal]');
  if (!modal) return;
  var photo = modal.querySelector('[data-agf-modal-photo]');
  var initials = modal.querySelector('[data-agf-modal-initials]');
  var nameEl = modal.querySelector('[data-agf-modal-name]');
  var dates = modal.querySelector('[data-agf-modal-dates]');
  var rel = modal.querySelector('[data-agf-modal-relations]');
  var bio = modal.querySelector('[data-agf-modal-bio]');
  var lastFocus = null;

  function esc(s) { return String(s || ''); }

  function open(card) {
    var raw = card.getAttribute('data-agf-person');
    if (!raw) return;
    var data;
    try { data = JSON.parse(raw); } catch (e) { return; }
    lastFocus = card;
    nameEl.textContent = data.name || '';
    dates.textContent = (data.birth || data.death) ? ((data.birth || '¿?') + (data.death ? ' — ' + data.death : '')) : '';
    dates.style.display = dates.textContent ? '' : 'none';
    bio.textContent = data.bio || '';
    bio.style.display = data.bio ? '' : 'none';

    // photo
    var photoSrc = data.photo || '';
    // Fallback defensivo: si la ruta es relativa al raíz del sitio pero estamos en /arbol/
    if (photoSrc && !/^(https?:|data:|\/|\.\.\/)/.test(photoSrc)) {
      photoSrc = '../' + photoSrc;
    }
    if (photoSrc) {
      photo.onerror = function () {
        photo.hidden = true;
        photo.removeAttribute('src');
        initials.textContent = data.initials || '?';
        initials.hidden = false;
      };
      photo.src = photoSrc;
      photo.alt = 'Foto de ' + (data.name || '');
      photo.hidden = false;
      initials.hidden = true;
    } else {
      photo.hidden = true;
      photo.removeAttribute('src');
      initials.textContent = data.initials || '?';
      initials.hidden = false;
    }

    // relations
    rel.innerHTML = '';
    var items = [];
    if (data.partner) items.push(['Pareja', data.partner + (data.partnerStatus ? ' (' + data.partnerStatus + ')' : '')]);
    if (data.parents && data.parents.length) items.push(['Padres', data.parents.join(' y ')]);
    items.forEach(function (it) {
      var p = document.createElement('p');
      p.className = 'agf-modal-rel';
      p.innerHTML = '<strong>' + esc(it[0]) + ':</strong> ' + esc(it[1]);
      rel.appendChild(p);
    });
    rel.style.display = items.length ? '' : 'none';

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    var closeBtn = modal.querySelector('[data-agf-close]');
    if (closeBtn) closeBtn.focus();
  }

  function close() {
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('click', function (e) {
    var card = e.target.closest('[data-agf-person]');
    if (card) { e.preventDefault(); open(card); return; }
    if (e.target.closest('[data-agf-close]')) { e.preventDefault(); close(); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !modal.hidden) close();
  });
})();
