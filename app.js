/* App dos clientes: carrinho, cadastro, envio do pedido ao ALENTO PEDIDOS e "Meus pedidos".
   Tudo fica guardado no próprio celular (localStorage). O pedido vai para a planilha pelo mesmo
   endereço do estoque (window.CATALOGO_API), que manda o e-mail para a loja. */
(function () {
  var API = window.CATALOGO_API;
  if (!API) return;
  var K = { carrinho: "alento:carrinho", cliente: "alento:cliente", pedidos: "alento:pedidos" };
  var PRAZO = (window.PERSONALIZACAO || {}).prazo;
  var FORMAS = [["PIX", "Pix"], ["CARTAO", "Cartão"], ["DINHEIRO", "Dinheiro"]];
  var NOME_FORMA = { PIX: "Pix", CARTAO: "Cartão", DINHEIRO: "Dinheiro" };
  var STATUS = {
    NOVO: ["Recebido", "novo"], AGUARDANDO_PAGAMENTO: ["Aguardando pagamento", "aguarda"], PAGO: ["Pago", "ok"],
    EM_PREPARACAO: ["Em preparação", "prep"], ENVIADO: ["Enviado", "ok"], CONCLUIDO: ["Concluído", "ok"], CANCELADO: ["Cancelado", "cancel"]
  };
  var UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");

  function ler(k, padrao) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? padrao : v; } catch (e) { return padrao; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function brl(v) { return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function chaveNova() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var a = new Uint8Array(16); crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function chamar(acao, dados) {
    dados.acao = acao;
    // text/plain: o Apps Script aceita sem a checagem extra (preflight) do navegador
    return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(dados) })
      .then(function (r) { return r.json(); })
      .then(function (r) { if (!r.ok) { var e = new Error(r.error || "Erro"); e.code = r.code; throw e; } return r.data; });
  }

  var carrinho = ler(K.carrinho, []);
  function salvarCarrinho() { gravar(K.carrinho, carrinho); contar(); }
  function unit(it) { return it.preco + (it.perso ? it.persoPreco : 0); }
  function total() { return carrinho.reduce(function (s, it) { return s + unit(it) * it.qtd; }, 0); }
  function pecas() { return carrinho.reduce(function (s, it) { return s + it.qtd; }, 0); }

  /* ---------- Barra fixa e tela ---------- */
  var barra = document.createElement("nav");
  barra.className = "app-barra";
  barra.setAttribute("aria-label", "Pedido");
  barra.innerHTML = '<button class="it" data-app="carrinho"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6"/></svg>Carrinho<span class="badge" id="app-badge" hidden></span></button>' +
    '<button class="it" data-app="pedidos"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>Meus pedidos</button>';
  var tela = document.createElement("div");
  tela.className = "tela";
  tela.id = "tela";
  tela.setAttribute("role", "dialog");
  tela.setAttribute("aria-modal", "true");
  tela.innerHTML = '<div class="tela-box"><div class="tela-topo"><button class="tela-voltar" data-app-voltar aria-label="Voltar" hidden>‹</button>' +
    '<h2 class="it" id="tela-tit"></h2><button class="fechar" data-app-fechar aria-label="Fechar">×</button></div><div class="tela-corpo" id="tela-corpo"></div></div>';
  var toast = document.createElement("div");
  toast.className = "toast it";
  toast.setAttribute("role", "status");
  document.addEventListener("DOMContentLoaded", function () {
    document.body.appendChild(barra); document.body.appendChild(tela); document.body.appendChild(toast);
    document.body.classList.add("com-app");
    contar();
    var abrirPor = new URLSearchParams(location.search).get("app");
    if (abrirPor === "carrinho" || abrirPor === "pedidos") abrirTela(abrirPor);
  });
  function $(id) { return document.getElementById(id); }

  function contar() {
    var b = $("app-badge");
    if (!b) return;
    var n = pecas();
    b.textContent = n; b.hidden = !n;
  }
  var tempoToast;
  function aviso(txt) {
    toast.textContent = txt; toast.classList.add("on");
    clearTimeout(tempoToast); tempoToast = setTimeout(function () { toast.classList.remove("on"); }, 2600);
  }

  var vista = null, aberta = false;
  function abrirTela(v) {
    if (!aberta) { history.pushState({ appTela: 1 }, ""); aberta = true; }
    tela.classList.add("aberto"); document.body.classList.add("travado");
    mostrar(v);
  }
  function fecharTela(semHistorico) {
    if (!aberta) return;
    aberta = false; vista = null;
    tela.classList.remove("aberto"); document.body.classList.remove("travado");
    if (!semHistorico && history.state && history.state.appTela) history.back();
  }
  window.addEventListener("popstate", function () { if (aberta) fecharTela(true); });

  function mostrar(v) {
    vista = v;
    var t = { carrinho: "Carrinho", finalizar: "Finalizar pedido", enviado: "Pedido enviado", pedidos: "Meus pedidos" }[v];
    $("tela-tit").textContent = t;
    tela.querySelector("[data-app-voltar]").hidden = v !== "finalizar";
    $("tela-corpo").innerHTML = v === "carrinho" ? vistaCarrinho() : v === "finalizar" ? vistaFinalizar() : v === "pedidos" ? '<div class="vazio">Carregando seus pedidos…</div>' : "";
    $("tela-corpo").scrollTop = 0;
    if (v === "finalizar") prepararFormulario();
    if (v === "pedidos") carregarPedidos();
  }

  /* ---------- Carrinho ---------- */
  function vistaCarrinho() {
    if (!carrinho.length) return '<div class="vazio">Seu carrinho está vazio.<br>Escolha uma camisa e toque em <b>Adicionar ao carrinho</b>.</div>' +
      '<button class="app-btn sec it" data-app-fechar>Ver camisas</button>';
    return '<ul class="itens">' + carrinho.map(function (it, i) {
      return '<li class="item"><img src="' + esc(it.img) + '" alt=""><div class="item-info"><b>' + esc(it.nome) + '</b>' +
        '<span>Tamanho <b>' + esc(it.tam) + '</b></span>' +
        (it.perso ? '<span class="item-perso">✍️ ' + esc(it.perso.nome) + ' · ' + esc(it.perso.numero) + ' (+ ' + brl(it.persoPreco) + ')</span>' : "") +
        '<div class="item-rodape"><div class="qtd"><button data-qtd="' + i + '" data-d="-1" aria-label="Menos uma">−</button><span>' + it.qtd + '</span>' +
        '<button data-qtd="' + i + '" data-d="1" aria-label="Mais uma">+</button></div><b class="item-valor">' + brl(unit(it) * it.qtd) + '</b></div></div>' +
        '<button class="item-tirar" data-tirar="' + i + '" aria-label="Tirar do carrinho">×</button></li>';
    }).join("") + '</ul>' + resumo() +
      (carrinho.some(function (it) { return it.perso; }) && PRAZO ? '<p class="nota">⏱️ Com personalização, o pedido leva de ' + esc(PRAZO) + ' para ficar pronto.</p>' : "") +
      '<button class="app-btn it" data-app-ir="finalizar">Continuar</button><button class="app-btn sec it" data-app-fechar>Escolher mais camisas</button>';
  }
  function resumo() {
    var n = pecas();
    return '<div class="resumo"><span>' + n + ' peça' + (n === 1 ? "" : "s") + '</span><b>Total ' + brl(total()) + '</b></div>';
  }

  /* ---------- Finalizar: cadastro, entrega e pagamento ---------- */
  var envio = { chave: null, enviando: false };
  function campo(id, rotulo, extra) {
    return '<label class="campo' + (extra && extra.cls ? " " + extra.cls : "") + '"><span>' + rotulo + '</span><input id="f-' + id + '" ' + ((extra && extra.attrs) || "") + '></label>';
  }
  function vistaFinalizar() {
    return '<form id="form-pedido" novalidate>' +
      '<fieldset><legend class="it">Seus dados</legend>' +
      campo("nome", "Nome completo *", { attrs: 'autocomplete="name" maxlength="100" required' }) +
      campo("telefone", "WhatsApp com DDD *", { attrs: 'type="tel" inputmode="tel" autocomplete="tel-national" placeholder="(51) 99999-9999" required' }) +
      campo("email", "E-mail", { attrs: 'type="email" autocomplete="email" maxlength="120"' }) +
      campo("cpf", "CPF (opcional)", { attrs: 'inputmode="numeric" maxlength="14" placeholder="000.000.000-00"' }) + '</fieldset>' +
      '<fieldset><legend class="it">Como receber</legend><div class="opcoes" id="op-entrega">' +
      '<label><input type="radio" name="entrega" value="ENTREGA"><span>🚚 Entrega</span></label>' +
      '<label><input type="radio" name="entrega" value="RETIRADA"><span>🏬 Retirar na loja</span></label></div>' +
      '<div id="endereco" hidden><div class="linha">' + campo("cep", "CEP *", { cls: "curto", attrs: 'inputmode="numeric" autocomplete="postal-code" maxlength="9" placeholder="00000-000"' }) +
      '<small class="cep-msg" id="cep-msg"></small></div>' +
      campo("endereco", "Rua / Avenida *", { attrs: 'autocomplete="address-line1" maxlength="150"' }) +
      '<div class="linha">' + campo("numero", "Número *", { cls: "curto", attrs: 'maxlength="20"' }) + campo("complemento", "Complemento", { attrs: 'maxlength="80"' }) + '</div>' +
      campo("bairro", "Bairro", { attrs: 'maxlength="80"' }) +
      '<div class="linha">' + campo("cidade", "Cidade *", { attrs: 'autocomplete="address-level2" maxlength="80"' }) +
      '<label class="campo curto"><span>UF *</span><select id="f-estado"><option value=""></option>' + UFS.map(function (u) { return "<option>" + u + "</option>"; }).join("") + '</select></label></div>' +
      '<p class="nota">O valor da entrega é combinado com a loja.</p></div></fieldset>' +
      '<fieldset><legend class="it">Forma de pagamento</legend><div class="opcoes" id="op-forma">' + FORMAS.map(function (f) {
        return '<label><input type="radio" name="forma" value="' + f[0] + '"><span>' + (f[0] === "PIX" ? "⚡ " : f[0] === "CARTAO" ? "💳 " : "💵 ") + f[1] + '</span></label>';
      }).join("") + '</div><p class="nota">O pagamento é combinado com a loja depois que o pedido chegar.</p></fieldset>' +
      '<fieldset><legend class="it">Observações</legend><textarea id="f-obs" maxlength="500" rows="2" placeholder="Algum recado para a loja? (opcional)"></textarea></fieldset>' +
      '<input id="f-site" class="escondido" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<label class="marcar"><input type="checkbox" id="f-lembrar" checked> Lembrar meus dados neste celular</label>' +
      '<label class="marcar"><input type="checkbox" id="f-consent" checked> Aceito receber mensagens sobre o pedido no WhatsApp</label>' +
      resumo() + '<p class="aviso-pedido" id="f-erro" role="alert" hidden></p>' +
      '<button class="app-btn it" id="f-enviar" type="submit">Enviar pedido</button></form>';
  }
  var CAMPOS = ["nome", "telefone", "email", "cpf", "cep", "endereco", "numero", "complemento", "bairro", "cidade", "estado"];
  function prepararFormulario() {
    var c = ler(K.cliente, {});
    CAMPOS.forEach(function (k) { if (c[k]) $("f-" + k).value = c[k]; });
    if (c.telefone) $("f-telefone").value = mascaraTel(c.telefone);
    marcar("entrega", c.entrega); marcar("forma", c.forma);
    $("endereco").hidden = c.entrega !== "ENTREGA";
    if (!envio.chave) envio.chave = chaveNova();
  }
  function marcar(nome, valor) {
    var r = document.querySelector('input[name="' + nome + '"][value="' + valor + '"]');
    if (r) r.checked = true;
  }
  function escolhido(nome) { var r = document.querySelector('input[name="' + nome + '"]:checked'); return r ? r.value : ""; }
  function mascaraTel(v) {
    var d = String(v).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
    if (d.length < 3) return d;
    if (d.length < 7) return "(" + d.slice(0, 2) + ") " + d.slice(2);
    return "(" + d.slice(0, 2) + ") " + d.slice(2, d.length - 4) + "-" + d.slice(-4);
  }
  function cpfValido(d) {
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    for (var n = 9; n < 11; n++) {
      var s = 0;
      for (var i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
      if ((s * 10) % 11 % 10 !== Number(d[n])) return false;
    }
    return true;
  }
  function dadosForm() {
    var c = {};
    CAMPOS.forEach(function (k) { c[k] = $("f-" + k).value.trim(); });
    c.entrega = escolhido("entrega"); c.forma = escolhido("forma");
    return c;
  }
  function validar(c) {
    var tel = c.telefone.replace(/\D/g, "");
    if (!c.nome) return ["Digite seu nome.", "f-nome"];
    if (tel.length < 10 || tel.length > 11) return ["Digite seu WhatsApp com DDD.", "f-telefone"];
    if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email)) return ["E-mail inválido.", "f-email"];
    if (c.cpf && !cpfValido(c.cpf.replace(/\D/g, ""))) return ["CPF inválido. Confira ou deixe em branco.", "f-cpf"];
    if (!c.entrega) return ["Escolha entrega ou retirada na loja.", "op-entrega"];
    if (c.entrega === "ENTREGA") {
      if (c.cep.replace(/\D/g, "").length !== 8) return ["Digite o CEP.", "f-cep"];
      if (!c.endereco) return ["Digite a rua.", "f-endereco"];
      if (!c.numero) return ["Digite o número.", "f-numero"];
      if (!c.cidade) return ["Digite a cidade.", "f-cidade"];
      if (!c.estado) return ["Escolha o estado.", "f-estado"];
    }
    if (!c.forma) return ["Escolha a forma de pagamento.", "op-forma"];
    return null;
  }
  function mostrarErro(msg, alvoId) {
    var e = $("f-erro");
    e.textContent = msg; e.hidden = false;
    var alvo = alvoId && $(alvoId);
    if (alvo) {
      alvo.scrollIntoView({ block: "center", behavior: "smooth" });
      if (alvo.focus && /INPUT|SELECT/.test(alvo.tagName)) alvo.focus({ preventScroll: true });
      alvo.classList.remove("chamar"); void alvo.offsetWidth; alvo.classList.add("chamar");
    }
  }

  function enviar(e) {
    e.preventDefault();
    if (envio.enviando) return;
    var c = dadosForm(), falta = validar(c);
    if (falta) return mostrarErro(falta[0], falta[1]);
    $("f-erro").hidden = true;
    var lembrar = $("f-lembrar").checked;
    if (lembrar) gravar(K.cliente, c); else localStorage.removeItem(K.cliente);
    var dados = {
      chave: envio.chave, site: $("f-site").value, entrega: c.entrega, formaPagamento: c.forma,
      observacoes: $("f-obs").value.trim(), consentimento: $("f-consent").checked,
      cliente: { nome: c.nome, telefone: c.telefone, email: c.email, cpf: c.cpf, cep: c.entrega === "ENTREGA" ? c.cep : "",
        endereco: c.endereco, numero: c.numero, complemento: c.complemento, bairro: c.bairro, cidade: c.cidade, estado: c.estado },
      itens: carrinho.map(function (it) { return { id: it.cp, site: it.id, tamanho: it.tam, quantidade: it.qtd, perso: it.perso }; })
    };
    var botao = $("f-enviar");
    envio.enviando = true; botao.disabled = true; botao.textContent = "Enviando…";
    chamar("app.enviarPedido", dados).then(function (r) {
      var feito = { id: r.id, acesso: r.acesso, data: new Date().toISOString(), total: r.total != null ? r.total : total(),
        forma: c.forma, entrega: c.entrega, itens: carrinho.slice() };
      if (r.acesso) { var lista = ler(K.pedidos, []); lista.unshift({ id: r.id, acesso: r.acesso, data: feito.data, total: feito.total }); gravar(K.pedidos, lista.slice(0, 30)); }
      carrinho = []; salvarCarrinho(); envio.chave = null;
      vistaEnviado(feito, c);
    }).catch(function (err) {
      var msg = err && err.code ? err.message : "Não foi possível enviar agora. Confira a internet e tente de novo.";
      mostrarErro(msg);
    }).then(function () {
      envio.enviando = false;
      var b = $("f-enviar"); if (b) { b.disabled = false; b.textContent = "Enviar pedido"; }
    });
  }

  function mensagemZap(f, c) {
    var l = ["🛒 Olá! Acabei de fazer o pedido *nº " + f.id + "* pelo app.", ""];
    f.itens.forEach(function (it) {
      l.push("👕 *" + it.nome + "*", "📏 Tamanho: *" + it.tam + "*" + (it.qtd > 1 ? " · Qtd: *" + it.qtd + "*" : ""));
      if (it.perso) l.push("✍️ Personalização: *" + it.perso.nome + " " + it.perso.numero + "*");
      l.push("");
    });
    l.push("💳 Pagamento: *" + NOME_FORMA[f.forma] + "*");
    l.push(f.entrega === "RETIRADA" ? "🏬 Vou retirar na loja" : "🚚 Entrega: " + c.endereco + ", " + c.numero + (c.complemento ? " - " + c.complemento : "") + " · " + c.cidade + "/" + c.estado);
    if (f.itens.some(function (it) { return it.perso; }) && PRAZO) l.push("⏱️ Prazo da personalização: " + PRAZO);
    l.push("", "🧾 *Total: " + brl(f.total) + "*", "👤 " + c.nome);
    return l.join("\n");
  }
  function vistaEnviado(f, c) {
    vista = "enviado";
    $("tela-tit").textContent = "Pedido enviado";
    tela.querySelector("[data-app-voltar]").hidden = true;
    var numero = (window.CatalogoLoja || {}).numero;
    $("tela-corpo").innerHTML = '<div class="enviado"><div class="ok-bola">✓</div><h3 class="it">Pedido nº ' + esc(f.id) + ' recebido!</h3>' +
      '<p>Total de <b>' + brl(f.total) + '</b> · pagamento em <b>' + NOME_FORMA[f.forma] + '</b>.<br>A loja vai confirmar e combinar o pagamento com você.</p>' +
      (numero ? '<p class="nota">Toque abaixo para avisar a loja no WhatsApp e agilizar o atendimento.</p>' +
        '<a class="zap it" target="_blank" rel="noopener" href="https://wa.me/' + numero + '?text=' + encodeURIComponent(mensagemZap(f, c)) + '">Avisar a loja no WhatsApp</a>' : "") +
      '<button class="app-btn sec it" data-app-ir="pedidos">Acompanhar em Meus pedidos</button></div>';
    $("tela-corpo").scrollTop = 0;
  }

  /* ---------- Meus pedidos ---------- */
  function carregarPedidos() {
    var lista = ler(K.pedidos, []);
    var corpo = $("tela-corpo");
    if (!lista.length) { corpo.innerHTML = '<div class="vazio">Você ainda não fez pedidos por este celular.</div>' + rodapeDados(); return; }
    chamar("app.meusPedidos", { acessos: lista.map(function (p) { return { id: p.id, acesso: p.acesso }; }) }).then(function (r) {
      if (vista !== "pedidos") return;
      var porId = {};
      r.pedidos.forEach(function (p) { porId[p.id] = p; });
      corpo.innerHTML = lista.map(function (l) { return cartaoPedido(porId[l.id], l); }).join("") + rodapeDados();
    }).catch(function () {
      if (vista !== "pedidos") return;
      corpo.innerHTML = '<p class="nota">Sem conexão agora: mostrando o que está guardado no celular.</p>' +
        lista.map(function (l) { return cartaoPedido(null, l); }).join("") + rodapeDados();
    });
  }
  function cartaoPedido(p, l) {
    var st = p ? STATUS[p.statusPedido] || [p.statusPedido, "novo"] : ["—", "novo"];
    var data = new Date((p && p.data) || l.data);
    var itens = p ? p.itens.filter(function (it) { return it.tamanho; }).map(function (it) {
      return '<li>' + it.quantidade + '× ' + esc(it.nome) + ' · <b>' + esc(it.tamanho) + '</b>' + (it.variacao ? '<br><small>' + esc(it.variacao) + '</small>' : "") + '</li>';
    }).join("") : "";
    return '<article class="pedido"><div class="pedido-topo"><b class="it">Pedido nº ' + esc(l.id) + '</b><span class="st st-' + st[1] + '">' + esc(st[0]) + '</span></div>' +
      '<small>' + data.toLocaleDateString("pt-BR") + ' ' + data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) +
      (p ? ' · ' + (NOME_FORMA[p.formaPagamento] || esc(p.formaPagamento)) + (p.entrega === "RETIRADA" ? " · Retirada" : p.entrega ? " · Entrega" : "") : "") + '</small>' +
      (itens ? '<ul>' + itens + '</ul>' : "") + '<div class="pedido-total">Total <b>' + brl(p ? p.total : l.total) + '</b></div></article>';
  }
  function rodapeDados() {
    return ler(K.cliente, null) || ler(K.pedidos, []).length ? '<button class="link-apagar" data-app-apagar>Apagar meus dados e pedidos deste celular</button>' : "";
  }

  /* ---------- Eventos ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-app], [data-app-ir], [data-app-fechar], [data-app-voltar], [data-qtd], [data-tirar], [data-app-apagar]");
    if (!t) { if (e.target === tela) fecharTela(); return; }
    var d = t.dataset;
    if (d.app) abrirTela(d.app);
    else if (d.appIr) { if (d.appIr === "finalizar" && !carrinho.length) return; mostrar(d.appIr); }
    else if (t.hasAttribute("data-app-fechar")) fecharTela();
    else if (t.hasAttribute("data-app-voltar")) mostrar("carrinho");
    else if (d.qtd) {
      var it = carrinho[Number(d.qtd)];
      it.qtd = Math.max(1, Math.min(20, it.qtd + Number(d.d)));
      salvarCarrinho(); mostrar("carrinho");
    } else if (d.tirar) { carrinho.splice(Number(d.tirar), 1); salvarCarrinho(); mostrar("carrinho"); }
    else if (t.hasAttribute("data-app-apagar")) {
      localStorage.removeItem(K.cliente); localStorage.removeItem(K.pedidos);
      aviso("Dados apagados deste celular"); mostrar("pedidos");
    }
  });
  document.addEventListener("submit", function (e) { if (e.target.id === "form-pedido") enviar(e); });
  document.addEventListener("change", function (e) {
    if (e.target.name === "entrega") $("endereco").hidden = e.target.value !== "ENTREGA";
    if (e.target.closest && e.target.closest("#form-pedido") && $("f-erro")) $("f-erro").hidden = true;
  });
  document.addEventListener("keydown", function (e) { if (aberta && e.key === "Escape") fecharTela(); });
  document.addEventListener("input", function (e) {
    var id = e.target.id;
    if (id === "f-telefone") e.target.value = mascaraTel(e.target.value);
    else if (id === "f-cpf") {
      var d = e.target.value.replace(/\D/g, "").slice(0, 11);
      e.target.value = d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1-$2");
    } else if (id === "f-nome" || id === "f-endereco" || id === "f-cidade") { /* nada */ }
    else if (id === "f-cep") {
      var cep = e.target.value.replace(/\D/g, "").slice(0, 8);
      e.target.value = cep.length > 5 ? cep.slice(0, 5) + "-" + cep.slice(5) : cep;
      if (cep.length === 8) buscarCep(cep);
    }
  });
  // Preenche rua, bairro, cidade e UF pelo CEP (ViaCEP)
  function buscarCep(cep) {
    var msg = $("cep-msg");
    msg.textContent = "Buscando…";
    fetch("https://viacep.com.br/ws/" + cep + "/json/").then(function (r) { return r.json(); }).then(function (d) {
      if (d.erro) { msg.textContent = "CEP não encontrado"; return; }
      msg.textContent = "";
      if (d.logradouro) $("f-endereco").value = d.logradouro;
      if (d.bairro) $("f-bairro").value = d.bairro;
      if (d.localidade) $("f-cidade").value = d.localidade;
      if (d.uf) $("f-estado").value = d.uf;
      (d.logradouro ? $("f-numero") : $("f-endereco")).focus();
    }).catch(function () { msg.textContent = ""; });
  }

  window.AppCliente = {
    adicionar: function (item) {
      var igual = carrinho.find(function (x) {
        return x.id === item.id && x.tam === item.tam && JSON.stringify(x.perso) === JSON.stringify(item.perso);
      });
      if (igual) igual.qtd = Math.min(20, igual.qtd + 1);
      else { item.qtd = 1; carrinho.push(item); }
      salvarCarrinho();
      aviso("✓ Adicionado ao carrinho");
      var b = barra.querySelector('[data-app="carrinho"]');
      b.classList.remove("pulo"); void b.offsetWidth; b.classList.add("pulo");
    }
  };

  // App instalável: o navegador guarda o site para abrir mais rápido
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
