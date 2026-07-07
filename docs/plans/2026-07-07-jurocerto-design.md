# JuroCerto — design

PWA de cálculo de juros e simulação de financiamento. Repo público em
`github.com/danielcordeiro/jurocerto`, publicado via GitHub Pages.

## Decisões (validadas com o usuário)

- Nome: **JuroCerto**
- Estilo: fintech escuro — fundo navy/preto (#0B0F14), cards em #151C24,
  acento verde-neon (#00E5A0), acento secundário azul (#3B82F6) para
  diferenciar Price/SAC, texto de alerta em laranja (#FF6B6B).
  Números grandes com `font-variant-numeric: tabular-nums`.
- Navegação: abas no topo (segmented control) — "Calculadora" e "Financiamento".
- Stack: HTML/CSS/JS puro, sem framework nem build step (deploy direto
  no GitHub Pages a partir da raiz da branch main).

## Tela 1 — Calculadora de Juros (solver TVM estilo HP12C)

Campos: Valor Inicial (PV), Valor Final (FV), Parcela (PMT), Número de
Parcelas (N), Taxa de Juros por período (i%). Um seletor "O que deseja
calcular?" escolhe qual dos 5 campos é a incógnita; os outros 4 são
preenchidos pelo usuário.

Equação (valor futuro de um capital inicial + aportes periódicos):

```
FV = PV*(1+i)^N + PMT * [((1+i)^N - 1) / i]
```

Com PMT = 0 vira juros compostos simples (PV/FV/i/N). Isso cobre os
dois casos pedidos:
- PV + PMT + i informados → calcula FV (ou N)
- PV + FV + PMT informados → calcula i (juros)

PV, FV, PMT e N têm solução fechada dado i. Resolver para i exige
método numérico (bisseção) pois a equação é transcendental.

## Tela 2 — Simulador de Financiamento (Price vs SAC)

Inputs: valor financiado, taxa de juros a.m., número de parcelas,
sistema (Price / SAC / Comparar).

- **Price**: parcela fixa = `PV * i / (1 - (1+i)^-N)`.
- **SAC**: amortização fixa = `PV / N`; parcela decrescente = amortização
  + juros sobre saldo devedor.

Saída: cards de resumo (total pago, total de juros, 1ª e última
parcela) + tabela de amortização completa (Nº, Amortização, Juros,
Parcela, Saldo Devedor) com scroll horizontal em mobile. No modo
"Comparar", resumo lado a lado.

## PWA

`manifest.webmanifest` (nome, cores, ícones 192/512 + maskable) e
`service-worker.js` com cache-first do app shell para uso offline,
registrado em `app.js`.

## Deploy

`git init` → commit inicial → `gh repo create jurocerto --public` →
push → GitHub Pages a partir da branch `main` (raiz) → verificar URL.
