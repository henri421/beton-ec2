// Tests d'acceptation (PLAN-tranchant-2023.md, E1). A ne pas modifier par l'executant.
// Effort tranchant avec cadres droits, EN 1992-1-1:2023, 8.2.3 : (8.41) a (8.44).
import { describe, it, expect } from 'vitest';
import { shearWithLinks2023 } from '../../src/index';

// Poutre 300 x 500, d = 450, C25/30, cadres HA8 a deux brins tous les 200 mm, B500.
const base = { fck: 25, fywk: 500, gammaC: 1.5, gammaS: 1.15, bw: 300, d: 450, Asw: 100.53, s: 200 };

describe('E1 shearWithLinks2023', () => {
  it('theta = 45 degres par defaut : tau_Rd,sy (8.42), tau_Rd,max (8.44), V_Rd', () => {
    const r = shearWithLinks2023(base);
    expect(r.cotTheta).toBe(1);
    expect(r.nu).toBe(0.5);
    expect(r.z).toBeCloseTo(405, 9);
    expect(r.etaCc).toBe(1);
    expect(r.fcd).toBeCloseTo(25 / 1.5, 9);
    expect(r.fywd).toBeCloseTo(500 / 1.15, 9);
    expect(r.rhoW).toBeCloseTo(100.53 / (300 * 200), 12);
    expect(r.tauRdsy).toBeCloseTo(0.72848, 4);
    expect(r.tauRdmax).toBeCloseTo(4.16667, 4);
    expect(r.VRds).toBeCloseTo(88.51, 2);
    expect(r.VRdmax).toBeCloseTo(506.25, 2);
    expect(r.VRd).toBeCloseTo(88.51, 2);
    expect(r.strutsGovern).toBe(false);
  });

  it('cot theta = 2,5 : tau_Rd,sy x 2,5 et tau_Rd,max = nu f_cd / (cot + tan)', () => {
    const r = shearWithLinks2023({ ...base, cotTheta: 2.5 });
    expect(r.tauRdsy).toBeCloseTo(1.8212, 4);
    expect(r.tauRdmax).toBeCloseTo(2.87356, 4);
  });

  it('les bielles gouvernent avec des cadres tres serres', () => {
    const r = shearWithLinks2023({ ...base, Asw: 2 * Math.PI * 36, s: 50, cotTheta: 2.5 });
    expect(r.VRds).toBeGreaterThan(r.VRdmax);
    expect(r.VRd).toBeCloseTo(r.VRdmax, 12);
    expect(r.strutsGovern).toBe(true);
  });

  it('eta_cc = (40 / f_ck)^(1/3) au-dela de C40 ; nu modifiable', () => {
    const r = shearWithLinks2023({ ...base, fck: 60, nu: 0.6 });
    expect(r.etaCc).toBeCloseTo((40 / 60) ** (1 / 3), 12);
    expect(r.fcd).toBeCloseTo(((40 / 60) ** (1 / 3) * 60) / 1.5, 9);
    expect(r.tauRdmax).toBeCloseTo((0.6 * r.fcd) / 2, 9);
  });

  it('refuse cot theta hors de [1 ; 2,5] et des donnees non strictement positives', () => {
    expect(() => shearWithLinks2023({ ...base, cotTheta: 0.9 })).toThrow(/cot/);
    expect(() => shearWithLinks2023({ ...base, cotTheta: 2.6 })).toThrow(/cot/);
    expect(() => shearWithLinks2023({ ...base, Asw: 0 })).toThrow(/A_sw/);
    expect(() => shearWithLinks2023({ ...base, s: -1 })).toThrow(/s/);
    expect(() => shearWithLinks2023({ ...base, d: Number.NaN })).toThrow(/d/);
  });
});
