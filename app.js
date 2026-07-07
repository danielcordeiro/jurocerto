(() => {
  'use strict';

  const currencyFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const numberFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

  function fmtCurrency(v) { return currencyFmt.format(v); }
  function fmtPercent(iDecimal) {
    return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(iDecimal * 100) + '%';
  }
  function fmtN(n) {
    return Number.isInteger(Math.round(n * 100) / 100) ? String(Math.round(n)) : numberFmt.format(n);
  }
  function parseNum(el) {
    const v = parseFloat(String(el.value).replace(',', '.'));
    return Number.isFinite(v) ? v : NaN;
  }

  // ---------------------------------------------------------------
  // Abas (com navegação por setas, padrão ARIA APG de tabs)
  // ---------------------------------------------------------------
  const tabOrder = ['calc', 'fin'];
  const tabs = {
    calc: { btn: document.getElementById('tab-calc'), panel: document.getElementById('panel-calc') },
    fin: { btn: document.getElementById('tab-fin'), panel: document.getElementById('panel-fin') },
  };

  function activateTab(name, { focus = false } = {}) {
    Object.entries(tabs).forEach(([key, t]) => {
      const active = key === name;
      t.btn.setAttribute('aria-selected', String(active));
      t.btn.tabIndex = active ? 0 : -1;
      t.panel.hidden = !active;
    });
    if (focus) tabs[name].btn.focus();
  }

  tabs.calc.btn.addEventListener('click', () => activateTab('calc'));
  tabs.fin.btn.addEventListener('click', () => activateTab('fin'));

  document.querySelector('.tabs').addEventListener('keydown', (ev) => {
    const currentIndex = tabOrder.findIndex((name) => tabs[name].btn === document.activeElement);
    if (currentIndex === -1) return;
    let nextIndex;
    if (ev.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabOrder.length;
    else if (ev.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabOrder.length) % tabOrder.length;
    else if (ev.key === 'Home') nextIndex = 0;
    else if (ev.key === 'End') nextIndex = tabOrder.length - 1;
    else return;
    ev.preventDefault();
    activateTab(tabOrder[nextIndex], { focus: true });
  });

  // ---------------------------------------------------------------
  // Calculadora de juros (solver TVM)
  // ---------------------------------------------------------------
  const calcForm = document.getElementById('calc-form');
  const solveForSelect = document.getElementById('calc-solve-for');
  const calcInputs = {
    pv: document.getElementById('calc-pv'),
    fv: document.getElementById('calc-fv'),
    pmt: document.getElementById('calc-pmt'),
    n: document.getElementById('calc-n'),
    i: document.getElementById('calc-i'),
  };
  const calcErrorEl = document.getElementById('calc-error');
  const calcResultEl = document.getElementById('calc-result');
  const calcResultLabel = document.getElementById('calc-result-label');
  const calcResultValue = document.getElementById('calc-result-value');
  const calcResultGrid = document.getElementById('calc-result-grid');
  const calcResultNote = document.getElementById('calc-result-note');

  const FIELD_META = {
    pv: { label: 'Valor inicial', fmt: fmtCurrency },
    fv: { label: 'Valor final', fmt: fmtCurrency },
    pmt: { label: 'Parcela / aporte', fmt: fmtCurrency },
    n: { label: 'Número de parcelas', fmt: fmtN },
    i: { label: 'Taxa de juros (ao mês)', fmt: fmtPercent },
  };

  function updateSolveForUI() {
    const solveFor = solveForSelect.value;
    Object.entries(calcInputs).forEach(([key, input]) => {
      const wrapper = input.closest('.field');
      const isTarget = key === solveFor;
      input.disabled = isTarget;
      input.required = !isTarget;
      wrapper.classList.toggle('field-disabled', isTarget);
    });
  }
  solveForSelect.addEventListener('change', updateSolveForUI);
  updateSolveForUI();

  function showCalcError(msg) {
    calcErrorEl.textContent = msg;
    calcErrorEl.hidden = false;
    calcResultEl.hidden = true;
  }

  function clearCalcFieldStates() {
    Object.values(calcInputs).forEach((el) => el.removeAttribute('aria-invalid'));
  }

  calcForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    calcErrorEl.hidden = true;
    clearCalcFieldStates();

    const solveFor = solveForSelect.value;
    const raw = {};
    const invalidKeys = [];
    for (const key of Object.keys(calcInputs)) {
      if (key === solveFor) continue;
      const val = parseNum(calcInputs[key]);
      if (Number.isNaN(val)) {
        // Parcela/aporte é opcional: em branco assume 0 (juros compostos simples).
        if (key === 'pmt') { raw.pmt = 0; continue; }
        invalidKeys.push(key);
        continue;
      }
      raw[key] = val;
    }
    if (invalidKeys.length) {
      invalidKeys.forEach((key) => calcInputs[key].setAttribute('aria-invalid', 'true'));
      const labels = invalidKeys.map((key) => FIELD_META[key].label).join(', ');
      showCalcError(`Preencha com um número válido: ${labels}.`);
      calcInputs[invalidKeys[0]].focus();
      return;
    }

    const input = {
      pv: raw.pv, fv: raw.fv, pmt: raw.pmt ?? 0, n: raw.n, i: solveFor === 'i' ? undefined : raw.i / 100,
      solveFor,
    };

    let solved;
    try {
      solved = Finance.solveTVM(input);
    } catch (err) {
      showCalcError(err.message || 'Não foi possível calcular com esses valores.');
      return;
    }

    const full = {
      pv: solveFor === 'pv' ? solved : input.pv,
      fv: solveFor === 'fv' ? solved : input.fv,
      pmt: solveFor === 'pmt' ? solved : input.pmt,
      n: solveFor === 'n' ? solved : input.n,
      i: solveFor === 'i' ? solved : input.i,
    };

    calcResultLabel.textContent = FIELD_META[solveFor].label;
    calcResultValue.textContent = FIELD_META[solveFor].fmt(solved);

    calcResultGrid.innerHTML = '';
    Object.keys(FIELD_META).forEach((key) => {
      if (key === solveFor) return;
      const dt = document.createElement('dt');
      dt.textContent = FIELD_META[key].label;
      const dd = document.createElement('dd');
      dd.textContent = FIELD_META[key].fmt(full[key]);
      const wrap = document.createElement('div');
      wrap.append(dt, dd);
      calcResultGrid.append(wrap);
    });

    const contributed = full.pv + full.pmt * full.n;
    const earned = full.fv - contributed;
    calcResultNote.textContent = `Total investido (inicial + parcelas): ${fmtCurrency(contributed)} · Juros ganhos no período: ${fmtCurrency(earned)}`;

    calcResultEl.hidden = false;
  });

  // ---------------------------------------------------------------
  // Simulador de financiamento (Price / SAC)
  // ---------------------------------------------------------------
  const finForm = document.getElementById('fin-form');
  const finErrorEl = document.getElementById('fin-error');
  const finResultEl = document.getElementById('fin-result');
  const finRoundNoteEl = document.getElementById('fin-round-note');
  const finTemplate = document.getElementById('tpl-fin-block');
  const finInputs = {
    pv: document.getElementById('fin-pv'),
    i: document.getElementById('fin-i'),
    n: document.getElementById('fin-n'),
  };
  const FIN_FIELD_LABELS = { pv: 'Valor financiado', i: 'Taxa de juros', n: 'Número de parcelas' };

  function showFinError(msg) {
    finErrorEl.textContent = msg;
    finErrorEl.hidden = false;
    finResultEl.hidden = true;
  }

  function renderFinBlock(title, table) {
    const node = finTemplate.content.cloneNode(true);
    node.querySelector('.fin-block-title').textContent = title;
    node.querySelector('.fin-first').textContent = fmtCurrency(table.firstPayment);
    node.querySelector('.fin-last').textContent = fmtCurrency(table.lastPayment);
    node.querySelector('.fin-total').textContent = fmtCurrency(table.totalPaid);
    node.querySelector('.fin-interest').textContent = fmtCurrency(table.totalInterest);

    const tbody = node.querySelector('tbody');
    const frag = document.createDocumentFragment();
    table.rows.forEach((r) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${r.k}</td><td>${fmtCurrency(r.amortization)}</td><td>${fmtCurrency(r.interest)}</td><td>${fmtCurrency(r.installment)}</td><td>${fmtCurrency(r.balance)}</td>`;
      frag.append(tr);
    });
    tbody.append(frag);
    return node;
  }

  finForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    finErrorEl.hidden = true;
    finRoundNoteEl.hidden = true;
    Object.values(finInputs).forEach((el) => el.removeAttribute('aria-invalid'));

    const pv = parseNum(finInputs.pv);
    const iPct = parseNum(finInputs.i);
    const n = parseNum(finInputs.n);
    const system = finForm.querySelector('input[name="system"]:checked').value;

    const invalidKeys = [];
    if (Number.isNaN(pv) || pv <= 0) invalidKeys.push('pv');
    if (Number.isNaN(iPct)) invalidKeys.push('i');
    if (Number.isNaN(n) || n <= 0) invalidKeys.push('n');

    if (invalidKeys.length) {
      invalidKeys.forEach((key) => finInputs[key].setAttribute('aria-invalid', 'true'));
      const labels = invalidKeys.map((key) => FIN_FIELD_LABELS[key]).join(', ');
      showFinError(`Preencha com um número válido: ${labels}.`);
      finInputs[invalidKeys[0]].focus();
      return;
    }
    const i = iPct / 100;
    const nInt = Math.round(n);
    if (nInt !== n) {
      finRoundNoteEl.textContent = `Número de parcelas ajustado para ${nInt} (valor inteiro).`;
      finRoundNoteEl.hidden = false;
    }

    finResultEl.innerHTML = '';
    try {
      if (system === 'price' || system === 'compare') {
        finResultEl.append(renderFinBlock('Tabela Price (parcelas fixas)', Finance.priceTable(pv, i, nInt)));
      }
      if (system === 'sac' || system === 'compare') {
        finResultEl.append(renderFinBlock('SAC (parcelas decrescentes)', Finance.sacTable(pv, i, nInt)));
      }
    } catch (err) {
      showFinError(err.message || 'Não foi possível simular com esses valores.');
      return;
    }
    finResultEl.hidden = false;
  });

  // ---------------------------------------------------------------
  // PWA: instalação e service worker
  // ---------------------------------------------------------------
  let deferredPrompt = null;
  const installBtn = document.getElementById('install-btn');

  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    deferredPrompt = ev;
    installBtn.hidden = false;
  });

  installBtn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    installBtn.hidden = true;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
  });

  window.addEventListener('appinstalled', () => {
    installBtn.hidden = true;
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      const base = document.baseURI.replace(/\/[^/]*$/, '/');
      navigator.serviceWorker.register(new URL('service-worker.js', base)).catch(() => {});
    });
  }
})();
