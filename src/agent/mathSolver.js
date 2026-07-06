export function trySolveMathQuestion(text = '') {
  const normalized = normalizeMathQuestion(text);
  const modulo = parseModuloPower(normalized);
  if (modulo) return solveModuloPower(modulo);
  return null;
}

export function normalizeMathQuestion(text = '') {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/\u00f7/g, ' divided by ')
    .replace(/\u00d7/g, '*')
    .trim();
}

function parseModuloPower(text) {
  const patterns = [
    /remainder\s+when\s+(-?\d+)\s*(?:\^\{?(-?\d+)\}?|to the power(?: of)?\s+(-?\d+))\s+is\s+divided\s+by\s+(-?\d+)/i,
    /(-?\d+)\s*(?:\^\{?(-?\d+)\}?|to the power(?: of)?\s+(-?\d+))\s*(?:mod|modulo|remainder\s+mod)\s*(-?\d+)/i
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    return {
      base: BigInt(match[1]),
      exponent: BigInt(match[2] || match[3]),
      divisor: BigInt(match[4])
    };
  }
  return null;
}

function solveModuloPower({ base, exponent, divisor }) {
  if (divisor === 0n || exponent < 0n) return null;
  const remainder = modPow(base, exponent, divisor);
  return {
    answer: `The remainder is ${remainder.toString()}.`,
    kind: 'modular_remainder',
    exact: true
  };
}

function modPow(base, exponent, modulus) {
  let result = 1n;
  let b = ((base % modulus) + modulus) % modulus;
  let e = exponent;
  while (e > 0n) {
    if (e % 2n === 1n) result = (result * b) % modulus;
    b = (b * b) % modulus;
    e /= 2n;
  }
  return result;
}
