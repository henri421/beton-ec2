// Tests d'acceptation (colonne-ec2/PLAN-dispositions-9-5.md, T1). A ne pas modifier par l'executant.
// Dispositions constructives des poteaux, EN 1992-1-1:2004 §9.5. Valeurs calculees a la main.
import { describe, expect, it } from 'vitest';
import {
  dispositionsPoteau,
  PARAMETRES_POTEAU_RECOMMANDES,
  type DonneesPoteau95,
  type ResultatPoteau95,
} from '../../src/index';

const FYD = 500 / 1.15;
const aire = (phi: number): number => (Math.PI * phi * phi) / 4;
const constat = (r: ResultatPoteau95, article: string) => r.constats.find((c) => c.article === article);
const enfreint = (r: ResultatPoteau95, article: string): boolean => r.violations.some((v) => v.startsWith(article));

/** Poteau B1 de la note SCIA : 300 x 400, 4 HA16, N_Ed = 29,3 kN. */
const b1 = (cadres: DonneesPoteau95['cadres']): DonneesPoteau95 => ({
  geometrie: { forme: 'rectangulaire', b: 300, h: 400, nb: 2, nh: 2, dPrime: 51 },
  phiLong: 16,
  NEd: 29.3,
  fyd: FYD,
  cadres,
});

describe('T1 dispositions des poteaux (§9.5)', () => {
  it('valeurs recommandees de l EN 1992-1-1', () => {
    expect(PARAMETRES_POTEAU_RECOMMANDES).toEqual({
      phiMinLong: 8,
      coefNEd: 0.1,
      rhoMin: 0.002,
      rhoMax: 0.04,
      rhoMaxRecouvrement: 0.08,
      kSclt: 20,
      sCltAbsolu: 400,
    });
  });

  it('poteau B1 de SCIA, valeurs recommandees : tout est satisfait', () => {
    const r = dispositionsPoteau(b1({ phi: 8, s: 200 }));
    expect(r.Ac).toBeCloseTo(120000, 6);
    expect(r.nBarres).toBe(4);
    expect(r.As).toBeCloseTo(4 * aire(16), 6);
    expect(r.AsMin).toBeCloseTo(240, 6); // le plancher 0,002 A_c gouverne (0,1 N_Ed / f_yd = 6,7 mm²)
    expect(r.AsMax).toBeCloseTo(4800, 6);
    expect(r.AsMaxRecouvrement).toBeCloseTo(9600, 6);
    expect(r.phiTMin).toBe(6);
    expect(r.sCltMax).toBeCloseTo(300, 9); // min(20 x 16 ; 300 ; 400)
    expect(r.sCltMaxReduit).toBeCloseTo(180, 9); // 0,6 x 300, §9.5.3(4)
    expect(r.distanceMaxAuMaintenu).toBe(0);
    expect(r.constats.map((c) => c.article)).toEqual(['9.5.1', '9.5.2(1)', '9.5.2(2)', '9.5.2(3)', '9.5.2(4)', '9.5.3(1)', '9.5.3(3)']);
    expect(r.constats.every((c) => c.ok)).toBe(true);
    expect(r.violations).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.avertissements.some((a) => a.includes('9.5.3(4)') && a.includes('180'))).toBe(true);
  });

  it('poteau B1, valeurs luxembourgeoises relevees dans la note SCIA : s_cl,tmax = 240 mm', () => {
    const lu = { ...PARAMETRES_POTEAU_RECOMMANDES, phiMinLong: 12, kSclt: 15 };
    const r = dispositionsPoteau(b1({ phi: 8, s: 250 }), lu);
    expect(r.sCltMax).toBeCloseTo(240, 9); // min(15 x 16 ; 300 ; 400), valeur de la note SCIA
    expect(r.sCltMaxReduit).toBeCloseTo(144, 9);
    const c = constat(r, '9.5.3(3)');
    expect(c).toEqual({ article: '9.5.3(3)', grandeur: 's_cl,t', valeur: 250, limite: 240, sens: 'max', ok: false });
    expect(enfreint(r, '9.5.3(3)')).toBe(true);
    expect(r.ok).toBe(false);
    // phi = 16 >= 12 : satisfait aussi au Luxembourg.
    expect(constat(r, '9.5.2(1)')?.ok).toBe(true);
    expect(dispositionsPoteau({ ...b1(null), phiLong: 10 }, lu).violations.some((v) => v.startsWith('9.5.2(1)'))).toBe(true);
  });

  it('400 x 600, 14 HA12 : minimum par l effort normal, cadres trop espaces, barres intermediaires a maintenir', () => {
    const r = dispositionsPoteau({
      geometrie: { forme: 'rectangulaire', b: 400, h: 600, nb: 4, nh: 5, dPrime: 50 },
      phiLong: 12,
      NEd: 3000,
      fyd: FYD,
      cadres: { phi: 6, s: 250 },
    });
    expect(r.nBarres).toBe(14); // 2 x 4 + 2 x 5 - 4 angles
    expect(r.As).toBeCloseTo(14 * aire(12), 6);
    expect(r.AsMin).toBeCloseTo(690, 6); // 0,1 x 3 000 000 / 434,78 > 0,002 x 240 000 = 480
    expect(r.sCltMax).toBeCloseTo(240, 9); // min(20 x 12 ; 400 ; 400)
    expect(constat(r, '9.5.3(1)')).toEqual({ article: '9.5.3(1)', grandeur: 'phi_t', valeur: 6, limite: 6, sens: 'min', ok: true });
    expect(enfreint(r, '9.5.3(3)')).toBe(true);
    expect(enfreint(r, '9.5.2(2)')).toBe(false);
    // Face le long de h : 5 barres a 125 mm ; la barre du milieu est a 250 mm des angles.
    expect(r.distanceMaxAuMaintenu).toBeCloseTo(250, 9);
    expect(r.avertissements.some((a) => a.includes('9.5.3(6)') && a.includes('250'))).toBe(true);
    // Information, pas une violation : les epingles ne sont pas saisies.
    expect(r.violations.some((v) => v.startsWith('9.5.3(6)'))).toBe(false);
  });

  it('pas d avertissement 9.5.3(6) quand toutes les barres sont a 150 mm au plus d un angle', () => {
    const r = dispositionsPoteau({
      geometrie: { forme: 'rectangulaire', b: 400, h: 400, nb: 3, nh: 3, dPrime: 50 },
      phiLong: 20,
      NEd: 1500,
      fyd: FYD,
      cadres: { phi: 8, s: 240 },
    });
    expect(r.distanceMaxAuMaintenu).toBeCloseTo(150, 9);
    expect(r.avertissements.some((a) => a.includes('9.5.3(6)'))).toBe(false);
  });

  it('voile au sens du §9.5.1 : plus grande dimension au-dela de 4 fois la plus petite', () => {
    for (const [b, h] of [[200, 1000], [1000, 200]]) {
      const r = dispositionsPoteau({
        geometrie: { forme: 'rectangulaire', b, h, nb: 2, nh: 2, dPrime: 40 },
        phiLong: 12, NEd: 100, fyd: FYD, cadres: null,
      });
      expect(constat(r, '9.5.1')).toEqual({ article: '9.5.1', grandeur: 'h/b', valeur: 5, limite: 4, sens: 'max', ok: false });
      expect(enfreint(r, '9.5.1')).toBe(true);
      expect(r.sCltMax).toBeCloseTo(200, 9); // min(240 ; 200 ; 400) : la plus petite dimension
    }
  });

  it('section circulaire : diametre et aire insuffisants, cadres non saisis', () => {
    const r = dispositionsPoteau({ geometrie: { forme: 'circulaire', D: 400, n: 6 }, phiLong: 6, NEd: 0, fyd: FYD, cadres: null });
    expect(r.Ac).toBeCloseTo(Math.PI * 200 * 200, 6);
    expect(r.AsMin).toBeCloseTo(0.002 * Math.PI * 200 * 200, 6);
    expect(enfreint(r, '9.5.2(1)')).toBe(true);
    expect(enfreint(r, '9.5.2(2)')).toBe(true);
    expect(constat(r, '9.5.1')).toBeUndefined();
    expect(constat(r, '9.5.3(1)')).toBeUndefined();
    expect(constat(r, '9.5.3(3)')).toBeUndefined();
    expect(r.distanceMaxAuMaintenu).toBeNull();
    expect(r.sCltMax).toBeCloseTo(120, 9); // min(20 x 6 ; 400 ; 400), donne pour information
    expect(r.avertissements.some((a) => a.includes('9.5.3(1)') && a.includes('9.5.3(3)'))).toBe(true);
    expect(enfreint(dispositionsPoteau({ geometrie: { forme: 'circulaire', D: 400, n: 3 }, phiLong: 16, NEd: 0, fyd: FYD, cadres: null }), '9.5.2(4)')).toBe(true);
  });

  it('section sur-armee : 0,04 A_c depasse ; la limite des recouvrements est donnee', () => {
    const r = dispositionsPoteau({
      geometrie: { forme: 'rectangulaire', b: 200, h: 200, nb: 2, nh: 2, dPrime: 40 },
      phiLong: 32, NEd: 500, fyd: FYD, cadres: { phi: 8, s: 200 },
    });
    expect(r.AsMax).toBeCloseTo(1600, 6);
    expect(r.AsMaxRecouvrement).toBeCloseTo(3200, 6);
    expect(enfreint(r, '9.5.2(3)')).toBe(true);
    expect(constat(r, '9.5.2(3)')?.sens).toBe('max');
    // phi_t >= phi_l / 4 = 8 : juste satisfait.
    expect(constat(r, '9.5.3(1)')?.limite).toBe(8);
    expect(constat(r, '9.5.3(1)')?.ok).toBe(true);
  });

  it('poteau tendu : le minimum se reduit au plancher 0,002 A_c', () => {
    const r = dispositionsPoteau({ ...b1(null), NEd: -500 });
    expect(r.AsMin).toBeCloseTo(240, 6);
  });

  it('refus des donnees impossibles', () => {
    const base = b1({ phi: 8, s: 200 });
    const rect = base.geometrie as Extract<DonneesPoteau95['geometrie'], { forme: 'rectangulaire' }>;
    expect(() => dispositionsPoteau({ ...base, phiLong: 0 })).toThrow();
    expect(() => dispositionsPoteau({ ...base, fyd: 0 })).toThrow();
    expect(() => dispositionsPoteau({ ...base, NEd: Number.NaN })).toThrow();
    expect(() => dispositionsPoteau({ ...base, geometrie: { ...rect, b: -1 } })).toThrow();
    expect(() => dispositionsPoteau({ ...base, geometrie: { ...rect, nb: 1 } })).toThrow();
    expect(() => dispositionsPoteau({ ...base, geometrie: { ...rect, dPrime: 150 } })).toThrow();
    expect(() => dispositionsPoteau({ ...base, cadres: { phi: 8, s: 0 } })).toThrow();
    expect(() => dispositionsPoteau(base, { ...PARAMETRES_POTEAU_RECOMMANDES, kSclt: 0 })).toThrow();
  });
});
