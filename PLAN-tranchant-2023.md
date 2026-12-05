# beton-ec2 v0.12.0 : effort tranchant avec cadres, EN 1992-1-1:2023

Besoin : le depot renforcements-composites (phase 3, tranchant renforce J.8.2.3)
ajoute tau_Rd,f a la contribution des cadres calculee selon la 2e generation.
La fonction 2004 `shearWithLinks` existe ; il manque l'equivalent 2023.

## E1 `shearWithLinks2023`

Fichier : `src/generation2023/beton-2023.ts`, export dans `src/index.ts` (bloc 2023,
avec le type d'entree et de resultat).

```ts
export interface TranchantCadres2023Entree {
  fck: number; fywk: number; gammaC: number; gammaS: number;
  bw: number; d: number;      // mm
  Asw: number; s: number;     // mm², mm (cadres droits, alpha = 90°)
  cotTheta?: number;          // defaut 1 ; 1 <= cotTheta <= 2,5 (8.41), sinon refus
  nu?: number;                // defaut 0,5 (8.2.3(6))
}
export interface TranchantCadres2023Resultat {
  cotTheta: number; nu: number;
  z: number;          // 0,9 d (8.2.1)
  etaCc: number;      // min(1 ; (40 / fck)^(1/3)), k_tc = 1
  fcd: number;        // etaCc fck / gammaC
  fywd: number;       // fywk / gammaS
  rhoW: number;       // Asw / (bw s) (8.43)
  tauRdsy: number;    // rhoW fywd cotTheta (8.42)
  tauRdmax: number;   // nu fcd / (cotTheta + 1 / cotTheta), de (8.44)
  VRds: number;       // tauRdsy bw z / 1000 (kN)
  VRdmax: number;     // tauRdmax bw z / 1000 (kN)
  VRd: number;        // min(VRds ; VRdmax)
  strutsGovern: boolean; // VRdmax < VRds
}
```

Refus (`throw new Error`) : cotTheta hors de [1 ; 2,5] (message contenant `cot`),
toute grandeur non finie ou <= 0 (message nommant la grandeur : `A_sw`, `s`, `d`...).

Test : `npx vitest run tests/generation2023/shear-with-links-2023.test.ts` (5 tests),
puis toute la suite `npx vitest run` et `npx tsc --noEmit`.

Version : `package.json` 0.12.0, ligne au CHANGELOG si le depot en a un.
Interdit : modifier les tests existants ou ce test.
