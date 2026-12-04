// Tela principal: duas telas do Simpp (dados de exemplo) empilhadas em 3D.
// Alterna entre o Dashboard Comercial e a importação de uma apólice em PDF.
(() => {
  'use strict';
  const fig = document.querySelector('.h3d');
  if (!fig) return;
  const telas = [...fig.querySelectorAll('.h3d-tela')];
  const seletores = [...fig.querySelectorAll('.h3d-seletor')];
  const pausa = fig.querySelector('.h3d-pausa');
  const rotulo = fig.querySelector('.h3d-rotulo');
  const chips = Object.fromEntries([...fig.querySelectorAll('[data-chip]')].map(c => [c.dataset.chip, c]));
  const quadros = [...telas[1].querySelectorAll('img')];
  const zoomImp = telas[1].querySelector('.h3d-zoom');
  const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ROTULOS = ['<b>Dashboard Comercial</b> · funil, metas e negócios', '<b>Importação com IA</b> · o Simpp lê o PDF por você'];
  let atual = 0, pausado = false, timers = [];

  const depois = (ms, fn) => timers.push(setTimeout(fn, ms));
  const limpar = () => { timers.forEach(clearTimeout); timers = []; };
  const chip = (nome, ligado) => chips[nome].classList.toggle('on', ligado);
  const quadro = i => quadros.forEach((q, j) => q.classList.toggle('on', j === i));
  const zoom = (escala, origem = '50% 50%') => { zoomImp.style.transformOrigin = origem; zoomImp.style.transform = `scale(${escala})`; };
  const zerarImportacao = () => { quadro(0); zoom(1); chip('lido', false); chip('renovacao', false); };

  // Roteiros contados a partir do momento em que a tela chega à frente.
  function roteiroImportacao() {
    depois(250, () => zoom(1.5));
    depois(1700, () => quadro(1));
    depois(2900, () => quadro(2));
    depois(3800, () => { quadro(3); zoom(1.08, '50% 40%'); });
    depois(4300, () => chip('lido', true));
    depois(4800, () => chip('renovacao', true));
    depois(7600, avancar);
  }
  function roteiroComercial() {
    depois(400, () => chip('comercial', true));
    depois(5600, avancar);
  }

  function mostrar(indice, imediato = false) {
    limpar();
    const anterior = atual;
    atual = indice;
    Object.keys(chips).forEach(n => chip(n, false));
    telas.forEach((tela, i) => {
      tela.classList.remove('frente');
      tela.dataset.posicao = i === atual ? 0 : 1;
      seletores[i].setAttribute('aria-pressed', String(i === atual));
    });
    // As telas não se cruzam em 3D: a que sobe passa à frente no meio do movimento.
    telas[atual].classList.add('subindo');
    setTimeout(() => telas[atual].classList.remove('subindo'), imediato ? 0 : 450);
    rotulo.style.opacity = 0;
    setTimeout(() => { rotulo.innerHTML = ROTULOS[atual]; rotulo.style.opacity = 1; }, imediato ? 0 : 350);
    if (reduzido.matches) {
      telas[atual].classList.add('frente');
      if (atual === 1) { quadro(3); chip('lido', true); } else chip('comercial', true);
      return;
    }
    const comecar = () => {
      telas[atual].classList.add('frente');
      if (pausado || document.hidden) return;
      atual === 1 ? roteiroImportacao() : roteiroComercial();
    };
    if (anterior === 1 && atual !== 1) depois(900, zerarImportacao);
    if (atual === 1) zerarImportacao();
    imediato ? comecar() : depois(900, comecar);
  }
  const avancar = () => mostrar((atual + 1) % telas.length);

  function atualizarPausa() {
    fig.classList.toggle('pausado', pausado);
    pausa.setAttribute('aria-pressed', String(pausado));
    const r = pausado ? 'Retomar animação' : 'Pausar animação';
    pausa.setAttribute('aria-label', r); pausa.title = r;
    pausa.innerHTML = `<i class="ti ${pausado ? 'ti-player-play-filled' : 'ti-player-pause-filled'}"></i>`;
  }
  seletores.forEach((b, i) => b.addEventListener('click', () => {
    if (i !== atual || pausado) { pausado = false; atualizarPausa(); mostrar(i); }
  }));
  pausa.addEventListener('click', () => { pausado = !pausado; atualizarPausa(); pausado ? limpar() : mostrar(atual, true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) limpar(); else if (!pausado) mostrar(atual, true); });
  reduzido.addEventListener('change', () => mostrar(0, true));
  atualizarPausa();
  mostrar(0, true);
})();
