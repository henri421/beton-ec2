// Tests d'acceptation (v0.11.0) : etat d'une section avec couche collee sous un moment donne (lois de l'ELU).
// Attendus : script independant (parabole-rectangle integree analytiquement, double bissection).
import { describe, expect, it } from 'vitest';
import { createBonded, createConcrete, createSteel, ec2Recommended, rectangularSection, sectionStateAt } from '../../src/index';
import type { NormProfile } from '../../src/index';

const norme: NormProfile = { ...ec2Recommended(), nBands: 4000 };
const poutre = (eps0: number) =>
  rectangularSection({
    width: 300,
    height: 500,
    concrete: createConcrete(25, norme),
    rebars: [{ depthFromTop: 450, area: 603, steel: createSteel(500, 200000, norme) }],
    bonded: [{ depthFromTop: 500, area: 120, material: createBonded(165000, 0.008), eps0 }],
  });
const proche = (v: number, a: number, tol = 2e-3) => expect(Math.abs(v - a) / Math.abs(a)).toBeLessThan(tol);

describe('sectionStateAt avec couche collee', () => {
  it('M = 100 kN.m, collage sans deformation initiale', () => {
    const r = sectionStateAt(poutre(0), { N: 0, M: 100 }, norme);
    expect(r.converged).toBe(true);
    expect(r.couches).toHaveLength(1);
    const c = r.couches[0];
    proche(r.epsTop, 0.00079046);
    proche(c.eps, -0.00198089);
    expect(c.epsPropre).toBeCloseTo(c.eps, 15);
    proche(c.force, -39.2215);
    proche(c.ratio, 0.247611);
  });

  it('M = 150 kN.m, collage sur un support tendu a 0,5 permille', () => {
    const r = sectionStateAt(poutre(-0.0005), { N: 0, M: 150 }, norme);
    const c = r.couches[0];
    proche(c.eps, -0.00530408);
    proche(c.epsPropre, -0.00480408);
    proche(c.force, -95.1208);
    proche(c.ratio, 0.60051);
  });

  it('sans couche : tableau vide', () => {
    const s = rectangularSection({
      width: 300,
      height: 500,
      concrete: createConcrete(25, norme),
      rebars: [{ depthFromTop: 450, area: 603, steel: createSteel(500, 200000, norme) }],
    });
    expect(sectionStateAt(s, { N: 0, M: 100 }, norme).couches).toEqual([]);
  });
});
