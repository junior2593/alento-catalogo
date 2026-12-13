/* Aviso de entrada (config.js → window.AVISO): abre uma vez por visita, fecha no X, no botão,
   clicando fora ou com Esc. */
(function () {
  var A = window.AVISO;
  if (!A || !A.ativo) return;
  try { if (sessionStorage.getItem("alento:aviso")) return; } catch (e) {}
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var setas = '<i aria-hidden="true">»</i>';
  var el = document.createElement("div");
  el.className = "aviso";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", A.titulo + " " + A.destaque);
  el.innerHTML =
    '<div class="aviso-box">' +
      '<button class="aviso-x" type="button" aria-label="Fechar">×</button>' +
      '<h2 class="aviso-tit"><span>' + esc(A.titulo) + '</span><span class="azul">' + esc(A.destaque) + '</span></h2>' +
      (A.faixa ? '<p class="aviso-faixa">' + setas + '<span>' + esc(A.faixa) + '</span>' + setas.replace("»", "«") + '</p>' : '') +
      (A.desconto ? '<p class="aviso-desc"><b>' + esc(A.desconto) + '</b><span>' + esc(A.descontoTexto || "") + '</span></p>' : '') +
      (A.extras && A.extras.length ? '<ul class="aviso-extras">' + A.extras.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul>' : '') +
      '<button class="aviso-btn it" type="button">' + esc(A.botao || "Ver camisas") + '</button>' +
    '</div>';
  function fechar() {
    try { sessionStorage.setItem("alento:aviso", "1"); } catch (e) {}
    el.classList.add("saindo");
    document.removeEventListener("keydown", tecla);
    setTimeout(function () { el.remove(); document.body.classList.remove("com-aviso"); }, 200);
  }
  function tecla(e) { if (e.key === "Escape") fechar(); }
  el.addEventListener("click", function (e) {
    if (e.target === el || e.target.closest(".aviso-x") || e.target.closest(".aviso-btn")) fechar();
  });
  document.addEventListener("keydown", tecla);
  document.body.appendChild(el);
  document.body.classList.add("com-aviso");
  el.querySelector(".aviso-btn").focus();
})();
