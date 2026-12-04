# Validation des couches collées : exemples de la CNR-DT 200

Cas extérieurs à la chaîne de développement : les exemples résolus des guides italiens du renforcement par
FRP collé. Les tests sont dans `tests/validation/cnr-dt200-*.test.ts`. Les documents ne sont pas dans le
dépôt.

**Ce qui est validé.** L'équilibre de la section renforcée (pivot généralisé, couche collée, déformation
initiale ε_0). La limite de déformation du composite est **reprise de la CNR** et donnée au moteur : les
formules de décollement de la CNR ne sont pas codées, et l'outil `renforcements-composites` suit
l'EN 1992-1-1:2023, annexe J. Les coefficients de la CNR (FC, γ = 1) sont passés par un profil
`{ gammaC, gammaS }` équivalent.

| Document | Cas | CNR | Moteur | Écart |
|---|---|---|---|---|
| R2/2026, ex. 3 (14.3.1) | tissu 300 × 0,337, ε_fd = 3,61 ‰ | 169,10 kN·m ; x = 120 mm | 169,34 ; x = 116,6 | +0,1 % ; −2,9 % |
| R2/2026, ex. 1 cas 1 | non renforcée | 141,90 | 141,83 | −0,05 % |
| | 2 couches, ε_fd = 3,14 ‰, ε_0 négligé | 173,80 | 173,64 | −0,1 % |
| | idem, ε_0 = 0,75 ‰ | 175,20 | 174,96 | −0,1 % |
| | idem, ε_0 = 0,82 ‰ | 175,30 | 175,06 | −0,1 % |
| | section d'ancrage, f_fdd = 415 MPa | 136,00 | 135,74 | −0,2 % |
| 2004, ann. E (10.3) | non renforcée | 168,4 | 170,6 | +1,3 % |
| | 1 couche, ε_fd = 5,4 ‰ | 195 ; x = 140 mm | 192,7 ; x = 155,8 | −1,2 % |
| R1/2013, ann. G (13.3) | non renforcée | 179,5 | 179,3 | −0,1 % |
| | 1 couche, ε_fd = 4,5 ‰ | 214 | 196,7 | **non retenu** |

Les valeurs du moteur sont confirmées par un calcul indépendant : la loi parabole-rectangle intégrée
analytiquement, avec des bissections.

## Écarts expliqués

- **R2, ex. 3, profondeur x.** La CNR itère sur le coefficient de bloc ψ avec des valeurs arrondies (x = 120 mm,
  ψ = 0,404). Le moteur et le calcul indépendant donnent tous deux 116,6 mm. Le moment, lui, ne s'écarte que de
  0,1 %, et les déformations concordent : ε_s1 = 3,33 ‰ (CNR : 3,32).
- **2004.** Le guide utilise des coefficients de bloc simplifiés (0,8 x) dans des formules adimensionnelles. Les
  écarts sont de l'ordre de 1 %, dans les deux sens, sur la section avec et sans renfort.
- **R1/2013, section renforcée.** Le tableau 13-2 donne 214 kN·m pour une seule couche de 40,1 mm². Or l'effort
  maximal du tissu vaut 40,1 × 270 000 × 0,0045 = 48,7 kN. Même avec un bras de levier de 0,45 m, le gain ne
  dépasse pas une vingtaine de kN·m au-dessus de 179 kN·m. La valeur publiée paraît donc incompatible avec les
  données de l'exemple. Ce cas n'est pas retenu comme validation, et il reste **à vérifier** dans le texte (une
  autre largeur ou un autre nombre de couches est possible). La section non renforcée concorde (−0,1 %).

## Non couvert ici

- Les formules de décollement de la CNR (mode 1 et mode 2) et ses longueurs d'ancrage : ce sont d'autres
  modèles que ceux de l'annexe J.
- **Hors du périmètre de la flexion par FRP collé** : la CNR-DT 202 (structures métalliques), la CNR-DT 203
  (barres en FRP noyées, qui relèvent de l'annexe R de l'EN 1992-1-1:2023) et la CNR-DT 215 (FRCM). Les
  exemples de la DT 215 serviront à la phase FRCM.
