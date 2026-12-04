// Validation exterieure : exemples de flexion de la CNR-DT 200/2004 (annexe E, 10.3) et de la
// CNR-DT 200 R1/2013 (annexe G, 13.3) : poutre 300 x 500, As1 = 14,60 cm², As2 = 4,02 cm², tissu
// CFRP 240 x 0,167 mm, E_f = 270 000 MPa. Ecarts expliques dans docs/validation/cnr-dt200.md.
import { describe, expect, it } from 'vitest';
import { createBonded, createConcrete, createSteel, rectangularSection, verifyUniaxial } from '../../src/index';
import type { NormProfile } from '../../src/index';

function MRd(fck: number, gammaC: number, fyk: number, gammaS: number, epsLim?: number): number {
  const norme: NormProfile = { name: 'CNR', gammaC, gammaS, alphaCc: 1, nBands: 4000 };
  const s = rectangularSection({
    width: 300,
    height: 500,
    concrete: createConcrete(fck, norme),
    rebars: [
      { depthFromTop: 470, area: 1460, steel: createSteel(fyk, 200000, norme) },
      { depthFromTop: 30, area: 402, steel: createSteel(fyk, 200000, norme) },
    ],
    ...(epsLim ? { bonded: [{ depthFromTop: 500, area: 240 * 0.167, material: createBonded(270000, epsLim) }] } : {}),
  });
  return verifyUniaxial(s, { N: 0, M: 0 }, norme).M_Rd;
}
const ecart = (v: number, a: number) => Math.abs(v - a) / a;

describe('CNR-DT 200/2004, annexe E', () => {
  // f_cd = 16,6 / 1,6 = 10,38 MPa ; f_yd = 315 / 1,15 = 274 MPa.
  it('non renforcee : 168,4 kN.m (moteur 170,6 : bloc rectangulaire simplifie de la CNR)', () => {
    expect(ecart(MRd(16.6, 1.6, 315, 1.15), 168.4)).toBeLessThan(2e-2);
  });
  it('renforcee, eps_fd = 5,4 permille, eps_0 neglige : 195 kN.m (moteur 192,7)', () => {
    expect(ecart(MRd(16.6, 1.6, 315, 1.15, 0.0054), 195)).toBeLessThan(2e-2);
  });
});

describe('CNR-DT 200 R1/2013, annexe G', () => {
  // f_cd = 20 / 1,35 = 14,81 MPa ; f_yd = 380 / 1,35 = 281,48 MPa.
  it('non renforcee : 179,5 kN.m', () => {
    expect(ecart(MRd(20, 1.35, 380, 1.35), 179.5)).toBeLessThan(5e-3);
  });
});
