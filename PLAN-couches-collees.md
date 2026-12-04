# Couches collées et pivot généralisé (beton-ec2 v0.10.0), 04/12/2026

Phase 0 de l'outil de renforcement par composites (`renforcements-composites/PLAN.md`). Le moteur béton
apprend deux choses : une **couche collée** (lamelle ou tissu FRP), élastique en traction, sans résistance
en compression, posée sur un support déjà déformé ; et un **pivot A généralisé** à plusieurs couches
dont la déformation est limitée (acier à branche inclinée, couches collées).

Les formules propres au FRP (ε_fd, décollement, η_a, γ_f) **ne sont pas** dans ce lot : elles restent dans
`renforcements-composites`, qui fournit au moteur une couche déjà caractérisée par (E, ε_lim, ε_0).

## Spécifications

**Option, pas changement de défaut.** Une section sans `bonded` (ou avec `bonded: []`) donne exactement les
résultats d'avant. Toute la suite existante passe sans modification.

**Couche collée.** Matériau `{ E, epsLim }` (MPa, sans unité), ε_lim > 0 étant la limite de calcul **de la
couche** (déjà réduite par l'appelant). Couche `{ y, z, area, material, eps0 }` ; `eps0` est la déformation du
support au niveau de la couche au moment du collage, convention du moteur (positive en compression ; un
support tendu donne `eps0 < 0`). Déformation propre : ε_f = ε(z) − ε_0. Contrainte : E·ε_f si ε_f < 0,
sinon 0 (pas de compression). Pas d'écrêtage : le champ de l'ELU ne dépasse jamais la limite. Aucun béton
déplacé : la couche est extérieure au contour.

**Couches limitées.** Chaque couche limitée i a une profondeur s_i = z_i − z_top (≥ 0) et une limite de
traction **totale** L_i > 0 : ε(s_i) ≥ −L_i.
- acier : la règle d'avant (`steelPivot` : une seule loi, la barre la plus basse), L = ε_ud ;
- couche collée i : L_i = ε_lim − ε_0 (refus si L_i ≤ 0).

**Champ de l'ELU.** x_AB = max_i s_i ε_cu2/(ε_cu2 + L_i) (`profondeurPivotGeneralise`).
- x ≥ x_AB : inchangé (pivot béton, puis point C).
- x < x_AB : ε(s) = c (x − s), avec c = min sur les couches telles que s_i > x de L_i/(s_i − x). La couche qui
  gouverne **peut changer avec x** (F4 : bascule en x = −300 mm). x = −∞ : traction uniforme −min_i L_i.
- Sur la branche des couches, on paramètre par la déformation de la fibre haute e ∈ [e_min ; ε_cu2],
  e_min = −min_i L_i : k(e) = min sur s_i > 0 de (e + L_i)/s_i, x = e/k (x = −∞ si k = 0). Cette
  correspondance est strictement croissante, et e = ε_cu2 donne x = x_AB.

**N(x) n'est plus monotone sur la branche des couches.** Une fibre située sous la couche gouvernante voit sa
traction augmenter quand x croît. Pour F4, on a N(−∞) = −726,35 kN mais N(x = −300) = −756,05 kN. Le test
« N(−∞) > N_Ed ⇒ non convergé » est donc faux et disparaît. On balaie e de ε_cu2 vers e_min en
`PAS_A = 48` pas, on retient le **premier** intervalle [e_{j+1} ; e_j] tel que N(e_{j+1}) ≤ N_Ed, puis on fait
60 bissections. Si aucun intervalle ne convient, le calcul n'a pas convergé. C'est la même doctrine que la
recherche autour du point C : premier franchissement, côté sûr si un pic plus étroit que le pas est manqué.

**Mode de rupture.** `modeRupture(section, x)` : `beton` si x ≥ x_AB (ou s'il n'y a aucune couche limitée),
sinon `couche`, avec la couche gouvernante (celle dont le taux vaut 1, la première en cas d'égalité). Il rend
aussi les taux −ε(s_i)/L_i, bornés en bas à 0, dans l'ordre de `couchesLimites`. Ce sont les constats que
l'outil de renforcement présentera séparément (rupture du composite / écrasement du béton).

**Hors ELU, refus.** Les fonctions de service ne savent pas traiter une couche collée : elles lèvent une
erreur qui nomme les couches collées au lieu de l'ignorer.

### Interfaces

`src/model/bonded.ts` (nouveau) :
```ts
/** Composite colle : module (MPa) et limite de deformation de calcul en traction (> 0). */
export interface BondedMaterial { E: number; epsLim: number }
export function createBonded(E: number, epsLim: number): BondedMaterial; // throw si non fini ou <= 0
export interface BondedLayer { y: number; z: number; area: number; material: BondedMaterial; eps0: number }
/** Leve une Error nommant les couches collees et `fonction` si section.bonded est non vide. */
export function refuserCouchesCollees(section: Section, fonction: string): void;
```
`src/model/section.ts` : `Section` gagne `bonded?: BondedLayer[]`.

`src/constitutive/bonded-law.ts` (nouveau) : `bondedStress(eps: number, layer: BondedLayer): number`.

Constructeurs :
- `rectangularSection` accepte `bonded?: Array<{ depthFromTop; area; material; eps0? } | BondedLayer>`, sur le
  modèle de `rebars` (z = depthFromTop − h/2, y = 0) ;
- `polygonSection` accepte `bonded?: Array<{ y; z; area; material; eps0? }>`, ramené au centroïde ;
- `rotateSection` tourne les couches et garde `material` et `eps0`.
- `eps0` vaut 0 par défaut. Sans paramètre `bonded`, l'objet rendu **n'a pas** de clé `bonded`.
- Refus (`throw`, message avec la grandeur et l'unité) : aire ≤ 0 ou non finie, `eps0` non fini,
  `epsLim − eps0 ≤ 0`.

Intégration : `integrateRectangle`, `integratePolygon` et `integratePolygonBiaxial` ajoutent
`bondedStress(strainAt(z), couche) · area` au bras de levier de la couche (bloc de traction de
`integratePolygonBiaxial` compris), sans béton déplacé.

`src/solvers/uls-uniaxial.ts` (source unique ; `couchesLimites`, `profondeurPivotGeneralise` et
`ultimateStrainField` restent hors de `src/index.ts`) :
```ts
export interface CoucheLimite { s: number; L: number; genre: 'acier' | 'collee'; indice: number }
/** Acier ductile (regle de steelPivot, indice de la barre la plus basse) puis couches collees, dans l'ordre. */
export function couchesLimites(section: Section, zTop: number): CoucheLimite[];
export function profondeurPivotGeneralise(couches: CoucheLimite[], epsCu2: number): number; // throw si vide
export function ultimateStrainField(zTop, hauteur, x, concrete, pivot?: SteelPivot | CoucheLimite[] | null);
export interface ModeRupture { mode: 'beton' | 'couche'; gouvernante: CoucheLimite | null; ratios: number[] }
export function modeRupture(section: Section, x: number): ModeRupture;
```
- `steelPivot`, `SteelPivot` et `profondeurPivotA` restent, inchangés (les tests de `pivot-acier.test.ts` les
  appellent). Un `SteelPivot` passé à `ultimateStrainField` équivaut à une seule couche `{ s: d, L: epsUd }`.
  Un tableau vide équivaut à `null`.
- `verifyUniaxial`, `interactionCurveNM` et `capacityAtAngle` / `verifyBiaxial` utilisent `couchesLimites`.
  Dans `interactionCurveNM`, les nA points de la branche des couches vont de e_min à ε_cu2 par pas égaux en e
  (même nombre qu'avant, et mêmes valeurs pour un acier seul).

`src/index.ts` exporte `BondedMaterial`, `BondedLayer`, `createBonded`, `bondedStress`, `CoucheLimite`,
`ModeRupture` et `modeRupture`.

## Tâches

| Tâche | Contenu | Fichiers | Dépend de |
|---|---|---|---|
| T1 | Modèle, loi, constructeurs, rotation, exports | `model/bonded.ts`, `model/section.ts`, `constitutive/bonded-law.ts`, `geometry/rectangle.ts`, `geometry/polygon.ts`, `geometry/rotate.ts`, `index.ts` | — |
| T2 | Intégration par fibres | `integration/fiber-rectangle.ts`, `fiber-polygon.ts`, `fiber-polygon-biaxial.ts` | T1 |
| T3 | Couches limitées, x_AB, champ, mode de rupture | `solvers/uls-uniaxial.ts`, `index.ts` | T1 |
| T4 | `verifyUniaxial` : balayage de la branche des couches | `solvers/uls-uniaxial.ts` | T2, T3 |
| T5 | Courbe N-M et flexion déviée | `domains/interaction.ts`, `solvers/uls-biaxial.ts` | T4 |
| T6 | Refus hors ELU | `service/verify-service.ts`, `cracked-section.ts`, `cracking-state.ts`, `etats-fissuration.ts`, `curvature.ts`, `crack-width.ts`, `effective-area.ts`, `solvers/section-state.ts` | T1 |
| T7 | Non-régression et publication | `package.json` (0.10.0), `README.md` | T1 à T6 |

Pour T6, l'appel à `refuserCouchesCollees` est la **première instruction** de chaque fonction publique
listée : avant toute autre validation, sinon une autre erreur masquerait le motif.

## Tests d'acceptation

Ils sont déjà écrits et échouent avant l'implémentation (`createBonded` n'existe pas). **Ne pas les
modifier.**

| Tâche | Commande | Attendu |
|---|---|---|
| T1 | `npx vitest run tests/constitutive/bonded-law.test.ts` | 5 tests passent |
| T2 | `npx vitest run tests/solvers/pivot-generalise.test.ts -t "T2"` | 2 tests passent |
| T3 | `npx vitest run tests/solvers/pivot-generalise.test.ts -t "T3"` | 4 tests passent |
| T4 | `npx vitest run tests/solvers/pivot-generalise.test.ts -t "T4"` | 6 tests passent |
| T5 | `npx vitest run tests/solvers/pivot-generalise.test.ts -t "T5"` | 2 tests passent |
| T6 | `npx vitest run tests/service/couches-collees-refus.test.ts` | 2 tests passent |
| T7 | `npm run typecheck`, puis `npm test`, puis `npm run test:complet` | 0 erreur ; tout passe, y compris `tests/reference` et `pivot-acier.test.ts`, sans modification |

État de départ (04/12/2026) : `npm test` donne 3 fichiers en échec (les trois nouveaux), 57 qui passent,
447 tests qui passent et 3 ignorés.

### Attendus

Fixtures (300 × 500, C25/30, 603 mm² à d = 450, couche en sous-face) :
- **F0** : sans couche, acier au palier ;
- **F1** : couche de 120 mm², E = 165 000 MPa, ε_lim = 8 ‰ ;
- **F2** : comme F1, avec ε_0 = −1 ‰ ;
- **F3** : comme F1, avec 600 mm² ;
- **F4** : acier B500 incliné (k = 1,08, ε_uk = 25 ‰), couche de 120 mm² à ε_lim = 24 ‰.

Les attendus viennent d'un script indépendant du moteur. Il intègre analytiquement la loi
parabole-rectangle et résout par bissection à 200 itérations. Le cas F0 recoupe le calcul à la main :
x = 262,17 / (0,8095 × 300 × 16,667) = 64,77 mm et M = 262,17 × (450 − 0,416 × 64,77) = 110,91 kN·m.

## Décisions

Laissées à l'exécutant :
- le découpage interne en fonctions privées ;
- les messages d'erreur, pourvu qu'ils nomment la grandeur et l'unité (et « couches collées » pour T6) ;
- l'ordre des clés des objets rendus.

**Interdit** :
- modifier un test existant ou nouveau, ou la configuration de Vitest ;
- changer le comportement sans couche collée ;
- relâcher la règle « une seule loi d'acier » de `steelPivot` ;
- ajouter une formule propre au FRP (ε_fd, décollement, η_a, γ_f) ;
- publier une étiquette ou pousser sans l'accord de la séance maître.
