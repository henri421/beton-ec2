# beton-ec2

Moteur béton armé de la suite [Aedificium web](https://henri421.github.io/WebAedificium/), selon
l'**EN 1992-1-1**. Il n'a pas de page : les outils de la suite l'importent (section-uls, mur en L,
poutres continues, et à terme poteau, semelle, voile, dalle).

> **Aide au calcul.** Valeurs recommandées de la norme, sans annexe nationale. Le moteur a été
> extrait de [section-uls](https://github.com/henri421/section-uls) v0.4.0 ; ses résultats sont
> figés par des cas de référence (`tests/reference/`) qui garantissent qu'aucun calcul n'a changé.

## Contenu

- **Matériaux** : béton (loi parabole-rectangle, f_ctm), acier (palier ou écrouissage), profil de
  coefficients (`ec2Recommended`).
- **Géométrie** : rectangle, polygone quelconque, cercle, lits et cages d'armatures, contrôle du
  placement des barres.
- **Flexion composée à l'ELU** : intégration par fibres, flexion simple et déviée, diagrammes
  d'interaction N-M, taux de travail (§6.1).
- **Couches collées** (composites, v0.10.0) : couche élastique en traction posée sur un support
  déjà déformé (`createBonded`, `bonded` des constructeurs de section), pivot A généralisé à
  plusieurs couches limitées et mode de rupture (`modeRupture`) ; état sous un moment donné
  (`sectionStateAt`, v0.11.0, champ `couches`). ELU seulement : les fonctions de service
  refusent une section qui en porte. Les formules propres au FRP restent dans
  `renforcements-composites`.
- **Effort tranchant** : sans et avec armatures d'âme (§6.2).
- **ELS** : contraintes, état de fissuration, ouverture des fissures, courbure (§7).
  `etatsDeFissuration` : M_cr, verdict et états homogénéisés I et II (axe neutre, inertie,
  contraintes, déformations).
- **Dispositions constructives** : minimums et maximums longitudinaux et d'âme (§9), armatures
  minimales sous déformation gênée (§7.3.2 et méthode de Meyer).
- **2ᵉ génération (EN 1992-1-1:2023)** : f_ctm, d_dg, V_Rd,c sans armatures d'effort tranchant
  (8.20, 8.27), armature minimale de flexion (12.1). Le reste du moteur suit la 1ʳᵉ génération.

- **Chemins de calcul** (`cheminTranchantSansCadres`, `cheminTranchantSansCadres2023`, `cheminTranchantAvecCadres`) : la
  vérification rendue au format `VerificationMoteur` d'aedificium-ui, avec ses données, ses étapes
  et leurs formules Excel. L'outil en tire sa note (`versElementsNote`) et son classeur
  (`versClasseur`) sans réécrire le calcul ; les tests vérifient que formules et moteur
  concordent.

Unités : mm, MPa, kN, kN·m.

## Utilisation

```json
"devDependencies": { "beton-ec2": "github:henri421/beton-ec2#v0.3.0" }
```

```ts
import { ec2Recommended, createConcrete, createSteel, rectangularSection, verifyShear } from 'beton-ec2';
```

## Développement

```bash
npm install
npm run typecheck
npm test              # sans les tests lents
npm run test:complet  # tout, comme la CI
```

Licence MIT.
