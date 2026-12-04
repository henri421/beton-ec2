// Validation exterieure : CNR-DT 200 R2/2026, annexe H, exemple 1, cas 1 (14.1.3.1), poutres 2.1 et 2.2
// renforcees par deux couches de tissu CFRP colle. Le moteur recoit les limites de la CNR
// (eps_fd = 3,14 permille, mode 2 ; ancrage : f_fdd = 415 MPa) : on valide l'equilibre de la section,
// avec et sans deformation initiale eps_0.
import { describe, expect, it } from 'vitest';
import { createBonded, createConcrete, createSteel, rectangularSection, verifyUniaxial } from '../../src/index';
import type { NormProfile } from '../../src/index';

// f_cd = 20 / 1,2 = 16,67 MPa ; f_yd = 380 / 1,2 = 316,67 MPa (FC = 1,2, gamma = 1).
const norme: NormProfile = { name: 'CNR-DT200-ex1', gammaC: 1.2, gammaS: 1.2, alphaCc: 1, nBands: 4000 };
function poutre(epsLim?: number, eps0 = 0) {
  return rectangularSection({
    width: 300,
    height: 500,
    concrete: createConcrete(20, norme),
    rebars: [
      { depthFromTop: 470, area: 1005, steel: createSteel(380, 200000, norme) },
      { depthFromTop: 30, area: 402, steel: createSteel(380, 200000, norme) },
    ],
    ...(epsLim ? { bonded: [{ depthFromTop: 500, area: 2 * 0.167 * 300, material: createBonded(270000, epsLim), eps0 }] } : {}),
  });
}
const MRd = (s: ReturnType<typeof poutre>) => verifyUniaxial(s, { N: 0, M: 0 }, norme).M_Rd;
const ecart = (v: number, a: number) => Math.abs(v - a) / a;

describe('CNR-DT 200 R2, exemple 1, cas 1', () => {
  it('section non renforcee : M_Rd = 141,90 kN.m (tableau 14-1)', () => {
    expect(ecart(MRd(poutre()), 141.9)).toBeLessThan(5e-3);
  });

  it('section renforcee, eps_0 neglige : M_Rd = 173,80 kN.m (14.11)', () => {
    expect(ecart(MRd(poutre(0.00314)), 173.8)).toBeLessThan(5e-3);
  });

  it('avec eps_0 = 0,75 et 0,82 permille : 175,20 et 175,30 kN.m', () => {
    expect(ecart(MRd(poutre(0.00314, -0.00075)), 175.2)).toBeLessThan(5e-3);
    expect(ecart(MRd(poutre(0.00314, -0.00082)), 175.3)).toBeLessThan(5e-3);
  });

  it('section d ancrage, f_fdd = 415 MPa : M_Rd = 136,00 kN.m', () => {
    expect(ecart(MRd(poutre(415 / 270000)), 136.0)).toBeLessThan(5e-3);
  });
});
