// Motor de cálculo financeiro do JuroCerto.
// Convenção: `i` é sempre taxa decimal por período (2% => 0.02).
// FV = PV*(1+i)^N + PMT*((1+i)^N - 1)/i   (ou PV + PMT*N quando i = 0)

const Finance = (() => {
  const EPS = 1e-9;

  function checkRateDomain(i) {
    if (i !== undefined && i <= -1) throw new Error('A taxa de juros por período deve ser maior que -100%.');
  }

  function fvOf(pv, pmt, n, i) {
    checkRateDomain(i);
    if (Math.abs(i) < EPS) return pv + pmt * n;
    const g = Math.pow(1 + i, n);
    return pv * g + pmt * ((g - 1) / i);
  }

  // Resolve N dado pv, fv, pmt, i.
  function solveN(pv, fv, pmt, i) {
    checkRateDomain(i);
    if (Math.abs(i) < EPS) {
      if (Math.abs(pmt) < EPS) throw new Error('Sem parcela e sem juros, o valor final nunca muda.');
      return (fv - pv) / pmt;
    }
    const num = fv * i + pmt;
    const den = pv * i + pmt;
    // O que importa para o log é o sinal da razão, não o sinal de cada termo
    // isoladamente (num e den podem ser ambos negativos e ainda assim válidos,
    // ex.: saques periódicos de um saldo que se esgota).
    if (den === 0 || num / den <= 0) throw new Error('Essa combinação de valores não converge para um número de parcelas válido.');
    return Math.log(num / den) / Math.log(1 + i);
  }

  // Resolve PMT dado pv, fv, n, i.
  function solvePMT(pv, fv, n, i) {
    checkRateDomain(i);
    if (Math.abs(i) < EPS) return (fv - pv) / n;
    const g = Math.pow(1 + i, n);
    return (fv - pv * g) * i / (g - 1);
  }

  // Resolve PV dado fv, pmt, n, i.
  function solvePV(fv, pmt, n, i) {
    checkRateDomain(i);
    if (Math.abs(i) < EPS) return fv - pmt * n;
    const g = Math.pow(1 + i, n);
    return (fv - pmt * ((g - 1) / i)) / g;
  }

  // Resolve i (taxa por período) dado pv, fv, pmt, n via bissecção.
  function solveRate(pv, fv, pmt, n) {
    const f = (i) => fvOf(pv, pmt, n, i) - fv;

    // lo fica bem próximo de -1 (perda quase total num único período) para
    // conseguir bracketar taxas extremamente negativas; hi expande dinamicamente.
    let lo = -1 + 1e-9;
    let hi = 1;
    let flo = f(lo);
    let fhi = f(hi);

    let guard = 0;
    while (flo * fhi > 0 && guard < 60) {
      hi *= 2;
      fhi = f(hi);
      guard++;
    }
    if (flo * fhi > 0) {
      throw new Error('Não foi possível encontrar uma taxa de juros compatível com esses valores.');
    }

    for (let iter = 0; iter < 200; iter++) {
      const mid = (lo + hi) / 2;
      const fmid = f(mid);
      if (Math.abs(fmid) < 1e-7) return mid;
      if (flo * fmid <= 0) {
        hi = mid;
        fhi = fmid;
      } else {
        lo = mid;
        flo = fmid;
      }
    }
    return (lo + hi) / 2;
  }

  /**
   * Resolve a variável TVM faltante.
   * @param {{pv:?number, fv:?number, pmt:?number, n:?number, i:?number, solveFor:string}} input
   *   i em decimal (0.02 = 2%). Os campos != solveFor devem vir preenchidos.
   * @returns {number}
   */
  function solveTVM({ pv, fv, pmt, n, i, solveFor }) {
    switch (solveFor) {
      case 'fv': {
        if (n <= 0) throw new Error('O número de parcelas deve ser maior que zero.');
        const result = fvOf(pv, pmt, n, i);
        if (!isFinite(result)) throw new Error('Essa combinação de valores não resulta em um valor final válido.');
        return result;
      }
      case 'pv': {
        if (n <= 0) throw new Error('O número de parcelas deve ser maior que zero.');
        const result = solvePV(fv, pmt, n, i);
        if (!isFinite(result)) throw new Error('Essa combinação de valores não resulta em um valor inicial válido.');
        return result;
      }
      case 'pmt': {
        if (n <= 0) throw new Error('O número de parcelas deve ser maior que zero.');
        const result = solvePMT(pv, fv, n, i);
        if (!isFinite(result)) throw new Error('Essa combinação de valores não resulta em uma parcela válida.');
        return result;
      }
      case 'n': {
        const result = solveN(pv, fv, pmt, i);
        if (!isFinite(result) || result <= 0) throw new Error('Essa combinação de valores não resulta em um número de parcelas válido.');
        return result;
      }
      case 'i':
        if (n <= 0) throw new Error('O número de parcelas deve ser maior que zero.');
        return solveRate(pv, fv, pmt, n);
      default:
        throw new Error('Selecione o que deseja calcular.');
    }
  }

  /**
   * Tabela de amortização pelo sistema Price (parcelas fixas).
   * @param {number} pv valor financiado
   * @param {number} i taxa decimal por período
   * @param {number} n número de parcelas
   */
  function priceTable(pv, i, n) {
    if (pv <= 0 || n <= 0 || n !== Math.round(n)) throw new Error('Valores inválidos para o financiamento.');
    const payment = Math.abs(i) < EPS ? pv / n : (pv * i) / (1 - Math.pow(1 + i, -n));

    const rows = [];
    let balance = pv;
    let totalPaid = 0;
    let totalInterest = 0;
    for (let k = 1; k <= n; k++) {
      const interest = balance * i;
      let amortization = payment - interest;
      let installment = payment;
      if (k === n) {
        // ajuste de arredondamento na última parcela
        amortization = balance;
        installment = amortization + interest;
      }
      balance = Math.max(0, balance - amortization);
      totalPaid += installment;
      totalInterest += interest;
      rows.push({ k, amortization, interest, installment, balance });
    }
    return { system: 'price', rows, totalPaid, totalInterest, firstPayment: rows[0].installment, lastPayment: rows[n - 1].installment };
  }

  /**
   * Tabela de amortização pelo SAC (amortização constante, parcelas decrescentes).
   */
  function sacTable(pv, i, n) {
    if (pv <= 0 || n <= 0 || n !== Math.round(n)) throw new Error('Valores inválidos para o financiamento.');
    const amortization = pv / n;

    const rows = [];
    let balance = pv;
    let totalPaid = 0;
    let totalInterest = 0;
    for (let k = 1; k <= n; k++) {
      const interest = balance * i;
      const installment = amortization + interest;
      balance = Math.max(0, balance - amortization);
      totalPaid += installment;
      totalInterest += interest;
      rows.push({ k, amortization, interest, installment, balance });
    }
    return { system: 'sac', rows, totalPaid, totalInterest, firstPayment: rows[0].installment, lastPayment: rows[n - 1].installment };
  }

  return { solveTVM, priceTable, sacTable, fvOf };
})();

if (typeof module !== 'undefined') module.exports = Finance;
