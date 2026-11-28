/**
 * Cas de reference du moteur beton.
 *
 * Ils ont ete calcules avec le moteur de section-uls v0.4.0 avant son demenagement dans ce depot.
 * Le resultat est fige dans `reference.json`. Un calcul qui s'en ecarte signale un changement de
 * comportement, qu'il faut expliquer.
 *
 * `calculerCas` prend l'API en parametre : le meme code produit l'instantane (sur l'ancien moteur)
 * et le verifie (sur ce depot).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Api = any;

export function calculerCas(api: Api): Record<string, unknown> {
  const profil = api.ec2Recommended();
  const c25 = api.createConcrete(25, profil);
  const c40 = api.createConcrete(40, profil);
  const b500 = api.createSteel(500, 200000, profil);
  const aire = (phi: number) => (Math.PI * phi ** 2) / 4;

  const poutre = api.rectangularSection({
    width: 300, height: 500, concrete: c25,
    rebars: [
      { area: 2 * aire(12), depthFromTop: 50, steel: b500 },
      { area: 3 * aire(20), depthFromTop: 450, steel: b500 },
    ],
  });
  const dalle = api.rectangularSection({
    width: 1000, height: 200, concrete: c25,
    rebars: [{ area: 5 * aire(10), depthFromTop: 170, steel: b500 }],
  });
  const poteau = api.rectangularSection({
    width: 400, height: 400, concrete: c40,
    rebars: [
      { area: 3 * aire(16), depthFromTop: 50, steel: b500 },
      { area: 3 * aire(16), depthFromTop: 350, steel: b500 },
    ],
  });
  const pieu = api.circularSection({
    diameter: 600, concrete: c25,
    rebars: api.circularRebarCage({ diameter: 600, cover: 60, barDiameter: 16, count: 8, steel: b500 }),
  });
  const te = api.polygonSection({
    vertices: [
      { y: -400, z: 0 }, { y: 400, z: 0 }, { y: 400, z: -150 }, { y: 125, z: -150 },
      { y: 125, z: -600 }, { y: -125, z: -600 }, { y: -125, z: -150 }, { y: -400, z: -150 },
    ],
    concrete: c25,
    rebars: [
      { y: -60, z: -550, area: aire(20), steel: b500 },
      { y: 0, z: -550, area: aire(20), steel: b500 },
      { y: 60, z: -550, area: aire(20), steel: b500 },
    ],
  });
  const cadres = { Asw: 2 * aire(8), s: 200, fywk: 500 };

  return {
    materiaux: { c25, c40, b500, fctm32: api.fctmDepuisFck(32) },
    flexionPoutre: api.verifyUniaxial(poutre, { N: 0, M: 120 }, profil),
    flexionComposeePoutre: api.verifyUniaxial(poutre, { N: 300, M: 150 }, profil),
    flexionDalle: api.verifyUniaxial(dalle, { N: 0, M: 30 }, profil),
    biaxialPoteau: api.verifyBiaxial(poteau, { N: 1200, My: 80, Mz: 40 }, profil),
    biaxialPieu: api.verifyBiaxial(pieu, { N: 800, My: 100, Mz: 0 }, profil),
    biaxialTe: api.verifyBiaxial(te, { N: 0, My: 200, Mz: 0 }, profil),
    tauxPoteau: api.utilizationRatio(poteau, { N: 1200, My: 80, Mz: 40 }, profil),
    courbeNM: api.interactionCurveNM(poteau, profil, { steps: 12 }),
    tranchantSansCadres: api.verifyShear(poutre, { V_Ed: 50, N_Ed: 0 }, profil),
    tranchantAvecCadres: api.verifyShear(poutre, { V_Ed: 180, N_Ed: 100 }, profil, { links: cadres }),
    tranchantDalle: api.shearWithoutLinks(dalle, 0, profil),
    tranchantCadres: api.shearWithLinks(poutre, cadres, profil),
    serviceContraintes: api.verifyServiceUniaxial(poutre, { N: 0, M: 80 }),
    fissuresPoutre: api.verifyCrackWidth(poutre, { N: 0, M: 80 }),
    fissuresDalle: api.verifyCrackWidth(dalle, { N: 0, M: 20 }),
    etatFissurationDalle: api.crackingState(dalle, { N: 0, M: 10 }),
    courbure: api.sectionCurvature(poutre, { N: 0, M: 80 }),
    minimumPoutre: api.minimumLongitudinalArea(poutre, 'beam'),
    dispositionsPoutre: api.verifyDetailing(poutre, 'beam', { web: cadres }),
    dispositionsPoteau: api.verifyDetailing(poteau, 'column', { longitudinal: { NEd: 1200 } }),
    geneCentrale: api.minimumRestraintArea(dalle, 'central'),
    geneFlexion: api.minimumRestraintArea(dalle, 'bending'),
    meyer: api.meyerRestraintReinforcement({
      h: 300, d1: 50, ds: 12, wk: 0.2, fctm: 2.6, kzt: 0.5, cas: 'traction', bridage: 'exterieur',
    }),
  };
}

/** Ramene un resultat a ce que JSON garde (sans fonctions ni `undefined`). */
export function figer(v: unknown): unknown {
  return JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === 'number' && !Number.isFinite(x) ? String(x) : x)));
}
