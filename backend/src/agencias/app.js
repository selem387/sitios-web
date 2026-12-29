// Mientras algo se está haciendo, la página pregunta cómo va y se actualiza sola. También evita que un doble toque mande dos veces lo mismo.
(function () {
  var m = document.querySelector('main[data-estado]');
  if (m) {
    var v = m.dataset.version, cada = Number(m.dataset.cada) || 6000;
    var pide = function () {
      if (document.hidden) return setTimeout(pide, cada);
      fetch(m.dataset.estado, { cache: 'no-store', headers: { accept: 'application/json' } }).then(function (r) { if (r.status === 401 || r.status === 404) return location.reload(); return r.json(); })
        .then(function (x) { if (x && x.v && x.v !== v) location.reload(); else setTimeout(pide, cada); }).catch(function () { setTimeout(pide, cada * 2); });
    };
    setTimeout(pide, cada);
  }
  document.addEventListener('submit', function (e) {
    var f = e.target, b = e.submitter;
    if (f.dataset.pregunta && !confirm(f.dataset.pregunta)) return e.preventDefault();
    if (f.dataset.ya) return e.preventDefault();
    f.dataset.ya = 1;
    if (b && b.dataset.espera) setTimeout(function () { b.textContent = b.dataset.espera; b.disabled = true; }, 0);
  });
  addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
  var c = document.querySelector('[data-copiar]');
  if (c && navigator.clipboard) { c.hidden = false; c.addEventListener('click', function () { navigator.clipboard.writeText(document.getElementById(c.dataset.copiar).textContent).then(function () { c.textContent = 'Copiado'; setTimeout(function () { c.textContent = 'Copiar el mensaje'; }, 2500); }); }); }
})();
