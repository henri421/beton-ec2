# HANDOFF — couches collées et pivot généralisé (v0.10.0), 04/12/2026

Implémenté directement par la séance maître (pas de claude-ds), à la demande de l'utilisateur.

## T1 à T7

- **Fichiers** :
  - nouveaux : `src/model/bonded.ts`, `src/constitutive/bonded-law.ts` ;
  - modifiés :
    - `model/section.ts` ;
    - `geometry/rectangle.ts`, `polygon.ts`, `rotate.ts` ;
    - les trois intégrateurs par fibres ;
    - `solvers/uls-uniaxial.ts`, `uls-biaxial.ts` et `domains/interaction.ts` ;
    - neuf fonctions de service ;
    - `index.ts`, `package.json` (0.10.0) et `README.md`.
- **Décisions** :
  - Sur la branche des couches, x est calculé sur la couche gouvernante avec l'expression de l'ancien pivot A
    (s e/(e + L)). Les résultats d'un acier seul restent donc inchangés.
  - Le champ, pour x < x_AB, s'écrit aussi L (x − s)/(s_g − x), comme avant.
  - Le refus des couches est la première instruction des fonctions de service. `uncrackedProperties` a le sien,
    en plus de celui de `crackedProperties`.
- **Points douteux** :
  - Le test d'acceptation `bonded-law.test.ts` (polygonSection) a été **corrigé par son auteur**, la séance
    maître : l'égalité stricte sur z = 250 échouait à cause du bruit flottant du centroïde
    (250,00000000000003). Il compare désormais avec `toBeCloseTo`.
  - Les couches collées à la profondeur s = 0 sont exclues du calcul de k(e). Ce cas n'est pas testé.
- **Statut des tests** : voir la fin du fichier.
  - `tests/api.test.ts` : ajout de `createBonded`, `bondedStress` et `modeRupture` à la liste des noms
    exportés. Ce test le demande pour tout nouvel export.

## Statut des tests

- `npx tsc --noEmit` : 0 erreur.
- `npm run test:complet` : 64 fichiers passent ; 510 tests passent et 3 sont ignorés, comme avant.
- `tests/reference` et `pivot-acier.test.ts` passent sans aucune modification.
