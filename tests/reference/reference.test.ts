import { describe, it, expect } from 'vitest';
import * as api from '../../src/index';
import { calculerCas, figer } from './cas';
import reference from './reference.json';

/** Compare deux valeurs figees, les nombres a 1e-9 pres en relatif. */
function ecarts(a: unknown, b: unknown, chemin: string, sortie: string[]): void {
  if (typeof a === 'number' && typeof b === 'number') {
    if (Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(b))) sortie.push(`${chemin} : ${a} au lieu de ${b}`);
  } else if (a && b && typeof a === 'object' && typeof b === 'object') {
    const cles = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of cles) ecarts((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${chemin}.${k}`, sortie);
  } else if (a !== b) {
    sortie.push(`${chemin} : ${JSON.stringify(a)} au lieu de ${JSON.stringify(b)}`);
  }
}

describe('cas de reference (instantane de section-uls v0.4.0)', () => {
  const calcule = figer(calculerCas(api)) as Record<string, unknown>;
  for (const nom of Object.keys(reference)) {
    it(nom, () => {
      const sortie: string[] = [];
      ecarts(calcule[nom], (reference as Record<string, unknown>)[nom], nom, sortie);
      expect(sortie).toEqual([]);
    });
  }
});
