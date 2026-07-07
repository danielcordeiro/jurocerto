# JuroCerto

PWA de calculadora de juros e simulador de financiamento — instalável, funciona offline, sem enviar dados a nenhum servidor (tudo roda no seu navegador).

**Acesse:** https://danielcordeiro.github.io/jurocerto/

## O que faz

- **Calculadora de juros** — informe 4 dos 5 valores (valor inicial, valor final, parcela, número de parcelas, taxa de juros) e o app calcula o que falta. Cobre tanto "quanto vou ter no final investindo X por mês" quanto "qual foi a taxa de juros que eu ganhei".
- **Simulador de financiamento** — simula um financiamento pela Tabela Price (parcelas fixas) ou SAC (parcelas decrescentes), com tabela de amortização completa e opção de comparar os dois sistemas lado a lado.

## Stack

HTML/CSS/JS puro, sem framework e sem build step. PWA com manifest + service worker (cache offline do app shell).

## Rodando localmente

```
python -m http.server 8000
```

Depois acesse `http://localhost:8000`.
