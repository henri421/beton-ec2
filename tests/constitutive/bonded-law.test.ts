// Tests d'acceptation (PLAN-couches-collees.md, T1). A ne pas modifier par l'executant.
// Couche collee (composite FRP) : elastique lineaire en traction, sans resistance en compression,
// deformation propre mesuree a partir de la deformation du support au collage (eps0).
import { describe, expect, it } from 'vitest';
import {
  bondedStress,
  createBonded,
  createConcrete,
  createSteel,
  ec2Recommended,
  polygonSection,
  rectangularSection,
  rotateSection,
} from '../../src/index';
import type { BondedLayer } from '../../src/index';

const norme = ec2Recommended();
const beton = createConcrete(25, norme);
const acier = createSteel(500, 200000, norme);
const frp = createBonded(165000, 0.008);

function couche(eps0: number): BondedLayer {
  return { y: 0, z: 250, area: 120, material: frp, eps0 };
}

describe('T1 materiau et loi de la couche collee', () => {
  it('createBonded : module et limite de calcul, refus des valeurs nulles, negatives ou non finies', () => {
    expect(createBonded(165000, 0.008)).toEqual({ E: 165000, epsLim: 0.008 });
    for (const E of [0, -1, NaN, Infinity]) expect(() => createBonded(E, 0.008)).toThrow();
    for (const e of [0, -0.001, NaN, Infinity]) expect(() => createBonded(165000, e)).toThrow();
  });

  it('bondedStress : traction elastique a partir de eps0, rien en compression', () => {
    expect(bondedStress(-0.004, couche(0))).toBeCloseTo(-660, 9);
    expect(bondedStress(0.001, couche(0))).toBe(0);
    expect(bondedStress(0, couche(0))).toBe(0);
    // Collage sur un support deja tendu a 1 permille : la couche ne voit que la deformation ajoutee.
    expect(bondedStress(-0.004, couche(-0.001))).toBeCloseTo(-495, 9);
    expect(bondedStress(-0.0005, couche(-0.001))).toBe(0);
  });
});

describe('T1 constructeurs de section', () => {
  it('rectangularSection : couche par depthFromTop, eps0 par defaut nul ; sans couche, pas de cle bonded', () => {
    const s = rectangularSection({
      width: 300,
      height: 500,
      concrete: beton,
      rebars: [{ depthFromTop: 450, area: 603, steel: acier }],
      bonded: [{ depthFromTop: 500, area: 120, material: frp }],
    });
    expect(s.bonded).toEqual([{ y: 0, z: 250, area: 120, material: frp, eps0: 0 }]);
    const sans = rectangularSection({ width: 300, height: 500, concrete: beton, rebars: [{ depthFromTop: 450, area: 603, steel: acier }] });
    expect('bonded' in sans).toBe(false);
    // Forme deja positionnee, comme RebarLayer.
    const p = rectangularSection({ width: 300, height: 500, concrete: beton, rebars: [], bonded: [couche(-0.001)] });
    expect(p.bonded).toEqual([couche(-0.001)]);
  });

  it('rectangularSection : refus d une aire nulle, d un eps0 non fini, et de eps0 >= epsLim (aucune reserve)', () => {
    const fab = (area: number, eps0: number) => () =>
      rectangularSection({ width: 300, height: 500, concrete: beton, rebars: [], bonded: [{ depthFromTop: 500, area, material: frp, eps0 }] });
    expect(fab(0, 0)).toThrow();
    expect(fab(-120, 0)).toThrow();
    expect(fab(120, NaN)).toThrow();
    expect(fab(120, 0.008)).toThrow();
    expect(fab(120, 0.009)).toThrow();
    expect(fab(120, 0.002)).not.toThrow(); // support comprime au collage : reserve 6 permille
  });

  it('polygonSection : couche ramenee au centroide ; rotateSection : couche tournee', () => {
    const s = polygonSection({
      vertices: [
        { y: 0, z: 0 },
        { y: 300, z: 0 },
        { y: 300, z: 500 },
        { y: 0, z: 500 },
      ],
      concrete: beton,
      rebars: [],
      bonded: [{ y: 150, z: 500, area: 120, material: frp }],
    });
    expect(s.bonded).toHaveLength(1);
    expect(s.bonded![0].y).toBeCloseTo(0, 9);
    expect(s.bonded![0].z).toBeCloseTo(250, 9); // centroide calcule : bruit flottant possible
    expect(s.bonded![0]).toMatchObject({ area: 120, material: frp, eps0: 0 });
    const t = rotateSection(s, Math.PI);
    expect(t.bonded).toHaveLength(1);
    expect(t.bonded![0].y).toBeCloseTo(0, 9);
    expect(t.bonded![0].z).toBeCloseTo(-250, 9);
    expect(t.bonded![0].material).toBe(frp);
    expect(t.bonded![0].eps0).toBe(0);
    const sansCouche = rotateSection(rectangularSection({ width: 300, height: 500, concrete: beton, rebars: [] }), 0.3);
    expect('bonded' in sansCouche).toBe(false);
  });
});
