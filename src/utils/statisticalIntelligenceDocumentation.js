/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J6-C)
 * Canonical Analytical Documentation Registry & Guided Pedagogical Workflows
 *
 * Centralizes all 3 documentation levels:
 * - Level 1: Quick Tooltip (shortDefinition, unit, statisticalReference, colorSemantics)
 * - Level 2: Contextual Help Popover (definition, analyticalUtility, formula, interpretation, limits, commonMisinterpretations)
 * - Level 3: Searchable Statistical Intelligence Knowledge Guide + 7 Guided Pedagogical Journeys
 *
 * Reuses METRIC_SEMANTIC_REGISTRY, RADAR_MODE_META, NATIVE_MECHANISM_META,
 * SIGNAL_GATE_GRADUATION_META, and EVIDENCE_PERSPECTIVES — zero competing statistical definitions.
 */

import { METRIC_SEMANTIC_REGISTRY } from './statisticalIntelligenceMetricRegistry.js';
import {
  NATIVE_MECHANISM_META,
  RADAR_MODE_META,
  SIGNAL_GATE_GRADUATION_META
} from './statisticalIntelligencePresentation.js';
import { EVIDENCE_PERSPECTIVES } from './statisticalIntelligenceEvidence.js';

export const SI_DOC_CATEGORIES = Object.freeze([
  { id: 'fondamentaux', label: 'Fondamentaux' },
  { id: 'scanner', label: 'Statistical Scanner' },
  { id: 'investigation', label: 'Match Investigation' },
  { id: 'diagnostics', label: 'Unified Model Diagnostics' },
  { id: 'mechanisms', label: 'Mechanism Intelligence' },
  { id: 'evidence', label: 'Evidence & Mechanisms' },
  { id: 'context', label: 'Context Intelligence' },
  { id: 'provenance', label: 'Provenance & Gouvernance' }
]);

const metricShotsB1 = METRIC_SEMANTIC_REGISTRY['SHOTS.b1_lambda'];
const metricSotCtx = METRIC_SEMANTIC_REGISTRY['SOT.contextual_estimator'];
const metricThrowsCtx = METRIC_SEMANTIC_REGISTRY['THROWS.contextual_estimator'];

/**
 * Canonical Documentation Registry (stable IDs, grounded in ss_3g_shadow/2.0).
 */
export const SI_DOC_REGISTRY = Object.freeze({
  // ======================== 1. FONDAMENTAUX ========================
  lambda_intensity: {
    id: 'lambda_intensity',
    category: 'fondamentaux',
    title: 'Intensités λ (Lambda natif Team B1 & Total)',
    shortDefinition: 'Nombre moyen attendu d’événements par match publié par le moteur V9 (Team B1 ou Total).',
    definition:
      'L’intensité λ représente l’espérance moyenne d’événements (tirs, tirs cadrés, corners ou touches) produite par le moteur V9 après standardisation Z-score, écrêtage et rétrécissement (MD-1), ou par FE-001 pour les totaux publiés.',
    analyticalUtility:
      'Permet de comparer l’estimation publiée par le modèle natif face à la production historique propre et à l’estimateur contextuel SS-RCS.',
    formula: 'λ_B1 = league_mean_anchor + z_consumed_by_v9 × league_std_anchor_raw (z calculé avec effective_std_in_tactical_z, écrêté ±2.0, shrink ×0.75 hors THROWS, arrondi à 3 déc.)',
    unit: metricShotsB1?.unit || 'événements/match (λ)',
    horizon: metricShotsB1?.horizon || 'PRE_MATCH_NATIVE',
    statisticalReference: metricShotsB1?.referencePopulation || 'league_mean_anchor (FE Tactical Gold)',
    colorSemantics:
      'En Volume Dominance, la couleur distingue l’équipe au λ supérieur. L’ancre statistique ambre (Réf.) indique la moyenne ligue, jamais une alerte.',
    interpretation:
      'Un λ supérieur à son ancre indique une équipe projetée au-dessus de la moyenne ligue. Comparer λ B1 à la moyenne pré-compression MD-1 révèle si le modèle a fortement compressé une équipe extrême.',
    pedagogicalExample:
      'Exemple illustratif : une équipe avec 17,4 tirs/match à domicile (ancre ligue 13,8) peut être publiée à λ B1 = 15,6 après clip/shrink MD-1.',
    limits:
      'λ est une intensité descriptive/modélisée ; ne pas l’utiliser pour recalculer des probabilités côté interface.',
    commonMisinterpretations:
      'Confondre un λ élevé avec un edge économique garanti, ou supposer que λ_Home + λ_Away égale toujours le Total FE-001 publié.',
    contractRef: 'ss_3g_shadow/2.0 · statistical_model_diagnostic.families.*.lambda_and_compression_md1'
  },
  probabilities_discrete: {
    id: 'probabilities_discrete',
    category: 'fondamentaux',
    title: 'Probabilités publiées & dérivations analytiques',
    shortDefinition: 'Probabilités discrètes restituées sans recalcul ni interpolation entre seuils.',
    definition:
      'Les probabilités Over/Under proviennent strictement des sorties publiées du pipeline (V9 Team B1 / FE-001 / Prop_Bets) ou sont marquées comme dérivations analytiques non publiées dans SS-3G.',
    analyticalUtility:
      'Permet de confronter les niveaux de ligne (4 / 5A / 5B) et la cohérence entre intensité λ et probabilités publiées.',
    formula: 'Restitution directe P(Y ≥ k) / P(Y > l) issue du JSON producteur (0 recalcul client)',
    unit: 'probabilité [0 %, 100 %]',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'Distinction stricte NATIVE_PUBLISHED_TEAM_B1 vs ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED',
    colorSemantics:
      'Badge bleu plein = probabilité native publiée ; badge pointillé = dérivation analytique non publiée en production.',
    interpretation:
      'Toujours vérifier le badge de provenance avant de comparer une ligne Team B1 à une expression conditionnelle.',
    pedagogicalExample:
      'Exemple illustratif : P(Shots HOME ≥ 15) = 54,2 % [Natif B1] vs P(≥ λ+2) = 38,1 % [Dérivé non publié].',
    limits:
      'Aucune courbe continue n’est interpolée entre deux lignes entières ou demi-entières.',
    commonMisinterpretations:
      'Assimiler un rang empirique [0, 1] à une probabilité prédictive, ou traiter une dérivation analytique comme une cote publiée.',
    contractRef: 'ss_3g_shadow/2.0 · conditional_expressions & statistical_model_diagnostic'
  },
  statistical_references: {
    id: 'statistical_references',
    category: 'fondamentaux',
    title: 'Références statistiques (Ancres & Populations)',
    shortDefinition: 'Base de comparaison propre à chaque producteur : venue_reference, league_mean_anchor, direct_reference_mean_sot.',
    definition:
      'Chaque grandeur est accompagnée de sa référence statistique d’origine : médiane/moyenne par lieu (venue_reference Series), ancre ligue (league_mean_anchor FE Tactical Gold), ou référence directe/commune SOT (MD-3).',
    analyticalUtility:
      'Empêche les comparaisons biaisées entre producteurs ayant des populations de référence différentes.',
    formula: 'Ratio indexé = valeur / référence (1,00× = égalité exacte à la référence)',
    unit: 'ratio sans dimension (× réf.) ou unité native',
    horizon: 'Dépend du producteur (CURRENT_SEASON_VENUE vs PRE_MATCH_NATIVE)',
    statisticalReference: 'venue_reference | league_mean_anchor | direct_reference_mean_sot | common_reference_sot',
    colorSemantics:
      'Ligne pointillée ambre (--si-ref-anchor) = repère neutre de référence statistique, strictement distinct des alertes rouges/oranges.',
    interpretation:
      'Un ratio de 1,25× signifie +25 % au-dessus de la référence de sa ligue. Entre deux ligues différentes, 1,25× correspond à deux volumes bruts distincts.',
    pedagogicalExample:
      'Exemple illustratif : 15,0 tirs/match dans une ligue à ancre 12,0 (1,25×) vs 15,0 tirs/match dans une ligue à ancre 15,0 (1,00×).',
    limits:
      'Certaines métriques tactiques (PPDA, clearances, touches_opp_box) n’ont pas d’ancre ligue publiée et restent en comparaison brute.',
    commonMisinterpretations:
      'Croire que deux ratios 1,20× issus de deux ligues différentes représentent le même volume absolu ou la même population.',
    contractRef: 'METRIC_SEMANTIC_REGISTRY · referencePopulation'
  },
  asymmetry_relative: {
    id: 'asymmetry_relative',
    category: 'fondamentaux',
    title: 'Asymétrie relative HOME / AWAY',
    shortDefinition: 'Écart sans dimension normalisé |H − A| / (|H| + |A|) sur échelle linéaire [0, 1].',
    definition:
      'Mesure purement descriptive du déséquilibre entre HOME et AWAY sur une famille statistique non négative, sans plafonnement silencieux.',
    analyticalUtility:
      'Permet de trier les rencontres dans le Scanner sur les 4 familles sans que les grands volumes (Touches ~40) écrasent les petits volumes (SOT ~4).',
    formula: 'Asymétrie signée = (H − A) / (|H| + |A|) ∈ [−1, +1] ; amplitude = |H − A| / (|H| + |A|) ∈ [0, 1]',
    unit: 'sans dimension (% ou [0, 1])',
    horizon: 'Identique à la métrique sélectionnée',
    statisticalReference: 'Symétrie exacte = 0 (H = A)',
    colorSemantics:
      'Direction vers la gauche = avantage HOME (cobalt), vers la droite = avantage AWAY (violet) ; remplissage guidé par le mode comparatif actif.',
    interpretation:
      'Une asymétrie de 33 % signifie qu’une équipe projette environ le double du volume de son adversaire (ex. 12 vs 6).',
    pedagogicalExample:
      'Exemple illustratif : HOME = 16,0 tirs, AWAY = 8,0 tirs → Δ = +8,0 ; asymétrie relative = 8 / 24 = 33,3 %.',
    limits:
      'L’asymétrie relative est sensible aux petits dénominateurs (ex. 2 vs 1 SOT = 33,3 % pour seulement +1 tir cadré).',
    commonMisinterpretations:
      'Lire 33 % comme une probabilité de victoire ou oublier de regarder l’écart brut Δ.',
    contractRef: 'statisticalIntelligenceMetricRegistry.js · extractMatchFamilyMetricPair'
  },
  volume_dominance: {
    id: 'volume_dominance',
    category: 'fondamentaux',
    title: 'Dominance descriptive (Volume Dominance)',
    shortDefinition: 'Mode chromatique identifiant l’équipe au volume numérique supérieur, y compris sur THROWS.',
    definition:
      'Compare strictement la grandeur numérique HOME vs AWAY sur les 4 familles (SHOTS, SOT, CORNERS, THROWS) sans jugement de qualité sportive.',
    analyticalUtility:
      'Idéal pour scanner rapidement qui produit le plus grand volume d’événements dans un match.',
    formula: 'Dominant = argmax(HOME, AWAY) si |HOME − AWAY| > 1e−6',
    unit: 'unité de la métrique active',
    horizon: 'Dépend de la métrique sélectionnée',
    statisticalReference: 'Comparaison directe H vs A (sans jugement qualitatif)',
    colorSemantics:
      'Vert (--si-sup-better) = volume numérique supérieur ; Rouge (--si-sup-worse) = volume inférieur ; Gris = égalité. Identité H (cobalt) / A (violet) toujours préservée.',
    interpretation:
      'Sur THROWS, le vert indique simplement plus de touches attendues, jamais une supériorité footballistique.',
    pedagogicalExample:
      'Exemple illustratif : AWAY = 24,5 touches vs HOME = 19,2 touches → AWAY apparaît en vert en Volume Dominance, et neutre en Performance Superiority.',
    limits:
      'Ne distingue pas une métrique orientée (HIGHER_IS_BETTER) d’une métrique contextuelle (THROWS).',
    commonMisinterpretations:
      'Interpréter la couleur verte comme un signal de pari ou comme une meilleure qualité d’équipe.',
    contractRef: 'METRIC_SEMANTIC_REGISTRY · COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE'
  },
  performance_superiority: {
    id: 'performance_superiority',
    category: 'fondamentaux',
    title: 'Supériorité de performance (Performance Superiority)',
    shortDefinition: 'Mode chromatique orienté respectant strictement HIGHER_IS_BETTER / LOWER_IS_BETTER.',
    definition:
      'Applique la coloration favorable/défavorable uniquement lorsque l’orientation statistique est justifiée dans le Metric Semantic Registry ; reste neutre sur CONTEXT_DEPENDENT (THROWS) et DESCRIPTIVE_ONLY.',
    analyticalUtility:
      'Évite toute interprétation trompeuse sur les touches (THROWS) ou les métriques purement stylistiques, tout en inversant correctement les concessions défensives (LOWER_IS_BETTER).',
    formula: 'Supérieur = max si HIGHER_IS_BETTER ; min si LOWER_IS_BETTER ; neutre sinon',
    unit: 'unité de la métrique active',
    horizon: 'Dépend de la métrique sélectionnée',
    statisticalReference: 'METRIC_ORIENTATIONS du registre sémantique',
    colorSemantics:
      'Vert = côté statistiquement supérieur selon l’orientation ; Neutre gris = THROWS / CONTEXT_DEPENDENT / DESCRIPTIVE_ONLY.',
    interpretation:
      'En profil défensif (concessions propres), moins de tirs concédés obtient la couleur favorable (LOWER_IS_BETTER).',
    pedagogicalExample:
      'Exemple illustratif : HOME concède 9,5 tirs/match vs AWAY 14,2 → HOME est favorable (LOWER_IS_BETTER) même avec un nombre plus petit.',
    limits:
      'Reste une supériorité descriptive sur une dimension isolée, non une probabilité de gain.',
    commonMisinterpretations:
      'Penser que l’absence de couleur sur THROWS indique une donnée manquante (il s’agit d’une neutralité volontaire CONTEXT_DEPENDENT).',
    contractRef: 'METRIC_SEMANTIC_REGISTRY · COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY'
  },
  matchup_support: {
    id: 'matchup_support',
    category: 'fondamentaux',
    title: 'Matchup Support (Soutien & Contradictions)',
    shortDefinition: 'Compare l’excès relatif vs référence et signale en ambre les contradictions documentées.',
    definition:
      'Évalue quel côté bénéficie du plus fort soutien relatif par rapport à sa référence statistique, tout en mettant immédiatement en ambre toute contradiction documentée (annulation MD-2, divergence H2H vs contextuel).',
    analyticalUtility:
      'Fait ressortir en un coup d’œil les configurations où le matchup amplifie une équipe vs celles où les sources se contredisent.',
    formula: 'Excès relatif = (valeur − référence) / référence (inversé si LOWER_IS_BETTER)',
    unit: 'excès relatif (%) + état contradiction',
    horizon: 'CURRENT_SEASON_VENUE / PRE_MATCH_NATIVE',
    statisticalReference: 'Référence propre de chaque côté (homeRef / awayRef)',
    colorSemantics:
      'Ambre (--si-sup-warning) = contradiction documentée prioritaire ; Vert/Rouge = soutien relatif supérieur/inférieur en absence de contradiction.',
    interpretation:
      'Une alerte MD-1 (saturation B1) reste un diagnostic de compression distinct et ne déclenche pas à elle seule l’état contradiction ambre.',
    pedagogicalExample:
      'Exemple illustratif : HOME +22 % vs réf. et AWAY −18 % vs réf. avec annulation MD-2 sur le Total → cellule signalée ambre.',
    limits:
      'Le soutien relatif dépend de la qualité de la référence venue ; vérifier le support historique (nombre de matchs).',
    commonMisinterpretations:
      'Confondre saturation MD-1 (alerte diagnostique) avec contradiction documentée (MD-2 / divergence H2H).',
    contractRef: 'METRIC_SEMANTIC_REGISTRY · COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT'
  },

  // ======================== 2. STATISTICAL SCANNER ========================
  scanner_heatmap: {
    id: 'scanner_heatmap',
    category: 'scanner',
    title: 'Comparative Heatmap (4 familles)',
    shortDefinition: 'Grille 4 cellules (SHOTS, SOT, CORNERS, THROWS) affichant valeurs H/A, côté dominant et marqueurs M1/M2.',
    definition:
      'Condense sur une seule ligne de portefeuille la comparaison HOME vs AWAY des quatre familles statistiques, avec clic direct pour filtrer sur une famille.',
    analyticalUtility:
      'Permet de repérer visuellement les rencontres multi-familles asymétriques en quelques secondes.',
    formula: 'Aucune formule fermée publiée côté Web — restitution contractuelle de la grille 4 familles (H / A et mode couleur actif)',
    unit: 'shots, sot, corners, throws / match',
    horizon: 'Dépend du sélecteur de métrique du Scanner',
    statisticalReference: 'Référence de chaque famille dans la ligue de la rencontre',
    colorSemantics:
      'Identité H (cobalt) / A (violet) fixe ; fond et valeurs colorés dynamiquement selon Volume, Supériorité ou Matchup Support ; badges M1/M2 en coin.',
    interpretation:
      'Cliquer sur une cellule (ex. CORNERS) filtre immédiatement la vue sur cette famille ; recliquer rétablit Toutes.',
    pedagogicalExample:
      'Exemple illustratif : une ligne affichant [H] vert sur SHOTS, SOT et CORNERS signale une convergence offensive HOME sur trois familles.',
    limits:
      'Vue synthétique : ouvrir Match Investigation pour contrôler la dispersion (Quantiles) et les mécanismes sous-jacents.',
    commonMisinterpretations:
      'Comparer les chiffres bruts de deux lignes appartenant à des ligues différentes sans vérifier leurs références.',
    contractRef: 'SiScannerView.jsx · charts/ComparativeHeatmap.jsx'
  },
  scanner_color_modes: {
    id: 'scanner_color_modes',
    category: 'scanner',
    title: 'Modes de couleur du Scanner',
    shortDefinition: 'Bascule dynamique entre Volume Dominance, Performance Superiority et Matchup Support.',
    definition:
      'Contrôle la règle de coloration des valeurs numériques et barres divergentes sans jamais modifier les données ni altérer les couleurs identitaires HOME cobalt / AWAY violet.',
    analyticalUtility:
      'Permet de passer d’un balayage de volume brut à une lecture orientée puis à la détection des contradictions.',
    formula: 'resolveDynamicComparativeState(home, away, refs, orientation, colorMode)',
    unit: 'catégoriel (3 modes)',
    horizon: 'Transversal Scanner + Investigation',
    statisticalReference: 'Orientations du Metric Semantic Registry',
    colorSemantics:
      'Volume = max numérique ; Supériorité = orientation justifiée (THROWS neutre) ; Support = excès vs réf. + contradictions ambre.',
    interpretation:
      'Le mode actif est synchronisé entre Scanner et Match Investigation afin de conserver un référentiel visuel constant.',
    pedagogicalExample:
      'Exemple illustratif : passer de Volume à Supériorité éteint volontairement la couleur vert/rouge sur THROWS.',
    limits:
      'Aucune règle de couleur ne constitue un seuil de validation scientifique.',
    commonMisinterpretations:
      'Croire que changer le mode de couleur modifie le tri ou les valeurs sous-jacentes.',
    contractRef: 'statisticalIntelligencePresentation.js · COMPARATIVE_COLOR_MODE_META'
  },
  scanner_metrics: {
    id: 'scanner_metrics',
    category: 'scanner',
    title: 'Sélecteur de métriques du Scanner',
    shortDefinition: '4 grandeurs commutables : Estimateur Contextuel, Production Propre, Lambda Natif Team B1, Concessions Adverses.',
    definition:
      'Sélectionne la couche analytique projetée dans la Comparative Heatmap et les mini-barres divergentes du Scanner.',
    analyticalUtility:
      'Permet de vérifier si une dominance observée sur l’Estimateur Contextuel existe déjà dans la Production Propre ou si elle est compressée dans Lambda Natif B1.',
    formula: 'Extraction pure via extractMatchFamilyMetricPair(match, family, metricKind)',
    unit: 'événements/match ou λ',
    horizon: 'Saison Venue (SS-RCS) ou Pré-match Natif (V9 B1)',
    statisticalReference: 'venue_reference (SS-RCS / MD-3) ou league_mean_anchor (B1)',
    colorSemantics:
      'Pour SOT, les compteurs directs proviennent strictement de volume_carried_sot_md3 (jamais le ratio de précision).',
    interpretation:
      'En mode Concessions Adverses, une valeur élevée pour HOME indique que l’adversaire AWAY concède beaucoup (opportunité offensive miroir pour HOME).',
    pedagogicalExample:
      'Exemple illustratif : basculer de Estimateur Contextuel à Lambda Natif B1 montre immédiatement l’impact de la compression MD-1 sur tout le portefeuille.',
    limits:
      'Ne mélange jamais deux unités différentes dans une même cellule.',
    commonMisinterpretations:
      'Confondre Concessions Adverses (opportunité offensive miroir) avec Concessions Propres (défense subie par l’équipe).',
    contractRef: 'statisticalIntelligenceMetricRegistry.js · SCANNER_METRIC_KINDS'
  },
  scanner_filters: {
    id: 'scanner_filters',
    category: 'scanner',
    title: 'Filtres multi-dimensions cohérents',
    shortDefinition: 'Filtrage conjoint au niveau du même enregistrement de signal (famille + scope + graduation + contexte J×M).',
    definition:
      'Combine ligue, recherche d’équipe, famille, scope (HOME/AWAY/GLOBAL), graduation (L1/L2/L3/Near Miss), 6 Super Signals natifs, alertes diagnostiques (MD-1/MD-2/Mixtes/Kill-Switch) et régimes Justice × Momentum.',
    analyticalUtility:
      'Garantit qu’un filtre combiné (ex. CORNERS + HOME + L2) exige qu’un MÊME signal satisfasse simultanément tous les critères.',
    formula: 'Intersection stricte par enregistrement SuperSignalRecord + filtres contextuels H/A',
    unit: 'filtrage booléen déterministe',
    horizon: 'Sur l’ensemble des rencontres chargées',
    statisticalReference: 'Conserve les statuts hors 15 combos et zéros de repli FB-0 verbatim',
    colorSemantics:
      'Un contrôle actif est surligné en cobalt ; les filtres avancés actifs restent toujours visibles même popover fermé.',
    interpretation:
      'Le filtre de ligue du Scanner est indépendant du filtre de navigation du rail gauche.',
    pedagogicalExample:
      'Exemple illustratif : filtrer Signaux natifs = Annihilation (-2.5) + MD-2 Annulation isole les rencontres à forte asymétrie masquée au Total.',
    limits:
      'Les filtres de signaux ne s’appliquent qu’aux rencontres dont la ligue SS-3G a été chargée.',
    commonMisinterpretations:
      'Croire que 0 résultat filtré signifie 0 rencontre dans le RUN alors que des ligues ne sont pas encore chargées.',
    contractRef: 'statisticalIntelligenceScanner.js · filterAndSortScannerRows'
  },
  scanner_sorting: {
    id: 'scanner_sorting',
    category: 'scanner',
    title: 'Tris déterministes du Scanner',
    shortDefinition: '6 clés de tri avec départage déterministe par Match_ID.',
    definition:
      'Trie les rencontres par Plus forte asymétrie relative (multi-familles), Asymétrie de la famille active, Volume global, Nombre de candidats L2, Coup d’envoi ou Ligue.',
    analyticalUtility:
      'Fait remonter les configurations statistiques les plus marquées sans construire aucun score composite arbitraire.',
    formula: 'max_asymmetry = max_{f ∈ 4 familles} |H_f − A_f| / (|H_f| + |A_f|)',
    unit: 'sans dimension, compteur ou horodatage',
    horizon: 'Rencontres filtrées courantes',
    statisticalReference: 'Départage final strict par Match_ID croissant',
    colorSemantics:
      'Flèche ↓ / ↑ indique l’ordre décroissant / croissant.',
    interpretation:
      'Un rang élevé au tri indique une forte asymétrie descriptive ou un grand nombre de candidats L2, jamais un classement de probabilité de gain.',
    pedagogicalExample:
      'Exemple illustratif : trier par Nombre de candidats L2 décroissant identifie les matchs riches en signaux exploratoires.',
    limits:
      'Aucune pondération composite multi-critères n’est calculée.',
    commonMisinterpretations:
      'Prendre le haut du tableau trié pour un "top pronostics".',
    contractRef: 'statisticalIntelligenceScanner.js · filterAndSortScannerRows'
  },
  scanner_loaded_vs_unloaded: {
    id: 'scanner_loaded_vs_unloaded',
    category: 'scanner',
    title: 'Rencontres chargées vs non chargées (Budget d’ouverture)',
    shortDefinition: '0 ligue préchargée au démarrage ; séparation comptable stricte entre non chargées, chargées et filtrées.',
    definition:
      'Le démarrage charge uniquement le socle léger (< 150 KB bruts) et le registre des rencontres. Les fichiers ligues détaillés (plusieurs Mo) sont téléchargés uniquement à la demande avec vérification SHA-256 et concurrence bornée ≤ 2.',
    analyticalUtility:
      'Maintient un démarrage rapide et une honnêteté comptable totale sur la couverture réellement analysée.',
    formula: 'Total RUN = Chargées + Non chargées + Erreurs ; Filtrées ⊆ Chargées',
    unit: 'nombre de rencontres',
    horizon: 'RUN actif',
    statisticalReference: 'execution_capture_ledger.json vs ligues chargées en mémoire',
    colorSemantics:
      'Émeraude = Chargées ; Ambre = Non chargées ; Rouge = Erreurs (SHA-256/réseau) ; Bleu ciel = Filtrées.',
    interpretation:
      'Si "Non chargées > 0", certaines rencontres du RUN n’ont pas encore été évaluées par les filtres détaillés.',
    pedagogicalExample:
      'Exemple illustratif : après ouverture de Premier League (10 matchs), le bandeau affiche Chargées: 10 · Non chargées: 44 · Total: 54.',
    limits:
      'Ne précharge jamais massivement les ligues au démarrage.',
    commonMisinterpretations:
      'Confondre une rencontre "Non chargée" avec une rencontre "Exclue par les filtres".',
    contractRef: 'statisticalIntelligenceLoader.js · createStatisticalIntelligenceClient'
  },

  // ======================== 3. MATCH INVESTIGATION ========================
  radar_8_modes: {
    id: 'radar_8_modes',
    category: 'investigation',
    title: `Comparative Radar (${RADAR_MODE_META.length} modes)`,
    shortDefinition: 'Superposition HOME (cobalt) / AWAY (violet) sur 8 profils analytiques normalisés sans troncature.',
    definition:
      'Les 8 modes couvrent : Statistical Strength, Offensive Profile, Defensive Profile, Recent Form L5, Opponent Interaction, Native Model Profile, Contextual Estimate Profile et Pre-Compression Profile.',
    analyticalUtility:
      'Visualise instantanément la forme géométrique du duel HOME vs AWAY et les divergences entre historique, contexte et modèle natif.',
    formula: 'Rayon axe = valeur / référence (1,00× = anneau de référence pointillé ; max dynamique ≥ 1,08 × max observé)',
    unit: 'ratio sans dimension (× réf.)',
    horizon: 'Variable selon le mode (Saison Venue, L5 Ligue Mixte, Pré-match B1)',
    statisticalReference: 'Propre à chaque mode (jamais de percentiles inventés)',
    colorSemantics:
      'Polygone HOME = cobalt ; Polygone AWAY = violet. En cas d’axe manquant, seuls les segments valides sont tracés (jamais de passage par zéro).',
    interpretation:
      'En mode Defensive Profile, le ratio natif est conservé (sans transformation 2 − r) : un rayon PLUS BAS traduit une meilleure résistance défensive.',
    pedagogicalExample:
      'Exemple illustratif : comparer Native Model Profile (rayons resserrés autour de 1,1×) et Pre-Compression Profile (pointe à 1,45×) rend la compression MD-1 immédiatement visible.',
    limits:
      'Les valeurs extrêmes agrandissent dynamiquement l’échelle ; lire les valeurs exactes dans le tableau adjacent.',
    commonMisinterpretations:
      'Croire que plus le rayon est grand, mieux c’est en mode Defensive Profile (orientation inversée LOWER_IS_BETTER).',
    contractRef: 'statisticalIntelligenceInvestigation.js · buildRadarProfile'
  },
  radar_common_vs_native_ref: {
    id: 'radar_common_vs_native_ref',
    category: 'investigation',
    title: 'Common Reference vs Native Reference (Triade d’estimateurs)',
    shortDefinition: 'Compare Historical, Native B1 et Contextual sur référence commune ou sur leurs ancres natives propres.',
    definition:
      'La triade de radars permet de basculer entre Common Reference Comparison (même dénominateur par famille après contrôle d’unité, échelle synchronisée) et Native Reference Comparison (conserve venue_reference vs league_mean_anchor).',
    analyticalUtility:
      'Démêle un vrai désaccord entre estimateurs d’un simple décalage d’ancre entre Series et FE Tactical Gold.',
    formula: 'Common : x / ref_commune (échelle max partagée) · Native : x / ref_producteur',
    unit: 'ratio × référence',
    horizon: 'Historical (Saison Venue) vs Native B1 (Pré-match) vs Contextual (SS-RCS)',
    statisticalReference: 'venue_reference / direct_reference_mean_sot vs league_mean_anchor',
    colorSemantics:
      'Badge vert = Référence Commune synchronisée ; Badge neutre = Références Natives distinctes.',
    interpretation:
      'Si l’écart visuel entre Historical et Native B1 disparaît en mode Common Reference, l’écart venait de l’ancre et non de la projection.',
    pedagogicalExample:
      'Exemple illustratif : si league_mean_anchor (13,2) diffère de venue_reference (14,4), Native Reference montre deux ratios différents pour un même 14,0.',
    limits:
      'Ne synchronise jamais des grandeurs d’unités incompatibles.',
    commonMisinterpretations:
      'Comparer directement deux rayons de Native Reference comme s’ils partageaient la même base.',
    contractRef: 'statisticalIntelligencePresentation.js · TRIPLE_RADAR_REF_MODE_META'
  },
  grouped_bars: {
    id: 'grouped_bars',
    category: 'investigation',
    title: 'Grouped Bar Chart',
    shortDefinition: 'Barres groupées par famille comparant Production vs Concessions, Saison vs L5 ou les 4 estimateurs.',
    definition:
      'Affiche côte à côte les valeurs brutes dans leur unité native, avec une piste indépendante par famille afin de ne jamais mélanger SHOTS (~14) et SOT (~4) sur une même échelle.',
    analyticalUtility:
      'Confronte les valeurs absolues sans normalisation pour vérifier l’amplitude réelle des écarts.',
    formula: 'Échelle linéaire [0, 1,15 × max_famille] par panneau de famille',
    unit: 'shots/match, sot/match, corners/match, throws/match',
    horizon: 'Saison Venue, L5 WMA, Pré-compression, Natif B1, Contextuel',
    statisticalReference: 'Trait pointillé optionnel indiquant la référence de la famille',
    colorSemantics:
      'Cobalt = HOME ; Violet = AWAY ; styles plein/atténué/contour différencient les séries.',
    interpretation:
      'Permet de repérer quand la forme L5 s’écarte fortement de la moyenne saisonnière ou quand B1 s’éloigne du contextuel.',
    pedagogicalExample:
      'Exemple illustratif : SHOTS HOME = 16,2 (Saison), 19,0 (L5), 14,9 (λ B1) montre une poussée récente fortement atténuée par B1.',
    limits:
      'Une barre manquante s’affiche explicitement "N/D" et n’est jamais remplacée par 0.',
    commonMisinterpretations:
      'Comparer visuellement la hauteur en pixels entre la carte SHOTS et la carte SOT (échelles locales indépendantes).',
    contractRef: 'charts/GroupedBarChart.jsx · buildGroupedBarDataset'
  },
  dumbbell_chart: {
    id: 'dumbbell_chart',
    category: 'investigation',
    title: 'Dumbbell Chart',
    shortDefinition: 'Segments reliant deux états (B1 vs Contextuel, Pré-Comp vs B1, ou HOME vs AWAY structurel).',
    definition:
      'Met en évidence l’amplitude et le sens d’un écart entre deux estimateurs d’une même équipe, ou entre HOME et AWAY sur des métriques structurelles sans ancre ligue (PPDA, clearances, touches surface).',
    analyticalUtility:
      'Rend immédiatement lisible la dérive d’un estimateur à l’autre et permet la comparaison brute des métriques sans ancre.',
    formula: 'Segment de x_départ à x_arrivée avec Δ brut = x_arrivée − x_départ',
    unit: 'unité native de chaque ligne',
    horizon: 'Variable selon la variante (B1 vs Ctx, Pré-Comp vs B1, Structurel MD-5/FI)',
    statisticalReference: 'Repère vertical pointillé lorsque disponible ; échelle propre par ligne en mode structurel',
    colorSemantics:
      'Cercle creux = départ ; cercle plein = arrivée ; couleur du segment = identité équipe ou état comparatif dynamique.',
    interpretation:
      'Un segment long entre Pré-Compression et B1 signale une forte compression MD-1.',
    pedagogicalExample:
      'Exemple illustratif : Pré-Comp 18,4 → λ B1 15,6 (Δ = −2,8 shots/match) illustre un écrêtage/shrink substantiel.',
    limits:
      'Ne pas comparer les longueurs entre lignes d’unités différentes en mode perRowScale.',
    commonMisinterpretations:
      'Interpréter un écart positif Contextuel − B1 comme une erreur du modèle plutôt qu’une différence de méthodologie (adverse-aware vs Z-shrink).',
    contractRef: 'charts/DumbbellChart.jsx · buildDumbbellDataset'
  },
  quantile_plot: {
    id: 'quantile_plot',
    category: 'investigation',
    title: 'Quantile Plot (q20 / q50 / q80 & IQR)',
    shortDefinition: 'Distribution historique observée (20e, 50e, 80e centiles) en production propre et concessions adverses.',
    definition:
      'Représente la dispersion empirique des matchs passés d’une équipe et de son adversaire (médiane q50, bande interquartile q20–q80), sans aucune extrapolation probabiliste.',
    analyticalUtility:
      'Distingue une équipe régulière (bande q20–q80 étroite) d’une équipe très volatile à moyenne identique.',
    formula: 'IQR_20_80 = q80 − q20 (issu directement des séries historiques)',
    unit: 'événements/match',
    horizon: 'CURRENT_SEASON_VENUE',
    statisticalReference: 'Médiane observée q50 et référence venue',
    colorSemantics:
      'Bande semi-transparente = q20–q80 ; marqueur plein = q50 ; identité HOME cobalt / AWAY violet.',
    interpretation:
      'Une médiane élevée avec un q20 solide indique un plancher historique plus stable qu’une moyenne gonflée par un match isolé.',
    pedagogicalExample:
      'Exemple illustratif : q20=11 / q50=14 / q80=17 montre une production bien plus régulière que q20=6 / q50=14 / q80=23.',
    limits:
      'La bande q20–q80 décrit strictement le passé observé ; ce N’EST PAS un intervalle de confiance prédictif.',
    commonMisinterpretations:
      'Lire q20–q80 comme un intervalle contenant le prochain match avec 60 % de probabilité garantie.',
    contractRef: 'charts/QuantilePlot.jsx · buildQuantilePlotDataset'
  },
  time_series: {
    id: 'time_series',
    category: 'investigation',
    title: 'Time Series (Historique match par match)',
    shortDefinition: 'Chargement différé de serie_stats_*.json avec lecture stricte par subject_side et statut PIT_UNVERIFIED.',
    definition:
      'Trace la séquence chronologique réelle des matchs antérieurs (fenêtre lieu ou globale, production propre ou concédée) en extrayant le compteur de l’équipe ciblée via subject_side.',
    analyticalUtility:
      'Permet de vérifier si une tendance L5 est régulière, récente ou causée par une seule rencontre extrême (carton rouge, score fleuve).',
    formula: 'Série chronologique brute triée par date (0 violation de cutoff post-match)',
    unit: 'événements/match',
    horizon: 'Historique saison (Venue ou Global)',
    statisticalReference: 'Moyenne de la fenêtre affichée en ligne repère',
    colorSemantics:
      'Courbe cobalt = HOME ; courbe violet = AWAY ; badge PIT_UNVERIFIED maintenu visible.',
    interpretation:
      'Inspecter la régularité des 5 derniers points face aux valeurs plus anciennes.',
    pedagogicalExample:
      'Exemple illustratif : quatre matchs consécutifs à 16–18 tirs confirment une dynamique bien plus cohérente qu’un pic isolé à 29.',
    limits:
      'Chargé strictement à la demande ; les séries historiques portent le statut PIT_UNVERIFIED.',
    commonMisinterpretations:
      'Oublier que la fenêtre "venue" (domicile seul / extérieur seul) peut compter moins de matchs que la fenêtre globale.',
    contractRef: 'charts/TimeSeriesChart.jsx · loadSeriesHistoryForMatch'
  },
  market_comparison: {
    id: 'market_comparison',
    category: 'investigation',
    title: 'Market Comparison (Team vs Total vs H2H)',
    shortDefinition: 'Confronte somme des Team B1, Total V9 B1, Total FE-001 publié, H2H natif et annulations MD-2.',
    definition:
      'Met en regard les différentes expressions de marché pour une même famille : équipes individuelles, total combiné du match et face-à-face H2H (absent nativement sur THROWS).',
    analyticalUtility:
      'Clarifie pourquoi un signal fort sur une équipe (Team) peut disparaître sur le marché Total (annulation MD-2) ou différer du H2H.',
    formula: 'Écart Total = Total_publié − (λ_Home_B1 + λ_Away_B1)',
    unit: 'événements/match (λ) & probabilités natives',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'Distinction V9_B1 vs FE001_PUBLISHED et isolation Goals vs Stats',
    colorSemantics:
      'Badge bleu ciel = FE001_PUBLISHED ; Badge cobalt = Natif B1 ; Badge ambre = Annulation MD-2 ou divergence H2H.',
    interpretation:
      'Sur THROWS, l’absence de H2H est normale et contractuelle (non une erreur).',
    pedagogicalExample:
      'Exemple illustratif : HOME +3,2 vs réf. et AWAY −3,0 vs réf. donnent un Total proche de la moyenne malgré une forte asymétrie Team.',
    limits:
      'Ne réconcilie pas les probabilités H2H en ignorant la probabilité d’égalité.',
    commonMisinterpretations:
      'Attendre que le Total FE-001 soit toujours exactement égal à la somme des deux λ Team B1.',
    contractRef: 'statisticalIntelligenceInvestigation.js · buildMarketComparisonRows'
  },
  match_dna: {
    id: 'match_dna',
    category: 'investigation',
    title: 'Statistical Match DNA (4 couches)',
    shortDefinition: 'Synthèse structurée : L1 ADN statistique, L2 Régime contextuel, L3 Interaction adverse, L4 Structure résultante.',
    definition:
      'Organise les caractéristiques descriptives de la rencontre en 4 couches comparatives HOME | Dimension | Δ (H−A) | AWAY disponibles sur 100 % des matchs SS-3G.',
    analyticalUtility:
      'Fournit une fiche structurale complète reliant production, contexte Justice/Momentum, amplification/résistance adverse et profil résultant.',
    formula: 'Aucune formule fermée publiée côté Web — restitution directe des 4 blocs de statistical_match_dna',
    unit: 'mixte explicite par ligne (%, pp, /match, statuts)',
    horizon: 'Saison Venue + Contexte Pré-match',
    statisticalReference: 'Ancre propre à chaque couche',
    colorSemantics:
      'AMPLIFICATION / RESISTANCE indiquent si l’adversaire augmente ou freine la production attendue.',
    interpretation:
      'Croiser L1 (force propre) avec L3 (interaction adverse) permet de voir si le matchup confirme ou neutralise le profil intrinsèque.',
    pedagogicalExample:
      'Exemple illustratif : L1 fort volume de corners HOME + L3 AMPLIFICATION (AWAY concède beaucoup) → profil convergent.',
    limits:
      'Description structurale pure, non un arbre décisionnel.',
    commonMisinterpretations:
      'Confondre "sporting_favorite_goals_lambda" (favori buts) avec le favori sur les marchés Corners ou Throws.',
    contractRef: 'ss_3g_shadow/2.0 · statistical_match_dna'
  },
  conditional_expressions: {
    id: 'conditional_expressions',
    category: 'investigation',
    title: 'Conditional Expressions (Matrice Axe F)',
    shortDefinition: 'Expressions conditionnelles autour de λ B1 (atteinte, dépassement strict, +1/+2/+3) et drivers associés.',
    definition:
      'Présente les seuils construits autour de λ B1 avec distinction stricte entre probabilités natives publiées et dérivations analytiques non publiées, accompagnés des drivers et facteurs de risque.',
    analyticalUtility:
      'Permet d’examiner la sensibilité des seuils hauts lorsque la compression MD-1 ou l’interaction adverse pousse au-delà de λ B1.',
    formula: 'Y ≥ ceil(λ), Y > λ, Y ≥ ceil(λ) + {1, 2, 3} (fusion dynamique si atteinte ≡ dépassement strict)',
    unit: 'seuils entiers & probabilités (%)',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'λ publié Team B1',
    colorSemantics:
      'Natif B1 (badge plein) vs Dérivé non publié (badge pointillé).',
    interpretation:
      'Un driver tel que B1_SATURATION_CAP_HIT indique que la moyenne pré-compression dépassait le plafond B1.',
    pedagogicalExample:
      'Exemple illustratif : lorsque λ = 13,4, ceil(λ) = 14 coïncide exactement avec le dépassement strict > 13,4.',
    limits:
      'Zéro recalcul probabiliste côté React ; les lignes dérivées ne sont pas publiées en production.',
    commonMisinterpretations:
      'Prendre une expression conditionnelle dérivée pour une ligne officielle validée.',
    contractRef: 'statisticalIntelligenceInvestigation.js · extractConditionalExpressionsView'
  },
  inter_match_comparison: {
    id: 'inter_match_comparison',
    category: 'investigation',
    title: 'Comparaison inter-rencontres (Match A vs Match B)',
    shortDefinition: 'Confrontation contrôlée de deux rencontres distinctes sans score composite, avec garde-fous inter-ligues.',
    definition:
      'Confronte deux rencontres sur les 4 familles, estimateurs, diagnostics MD-1..MD-7, mécanismes natifs, contradictions et profondeur de lignes 4/5A/5B tout en classant explicitement la compatibilité de chaque grandeur.',
    analyticalUtility:
      'Permet de comprendre pourquoi deux matchs portant un même signal (ex. L2 ou Annihilation) reposent sur des configurations statistiques très différentes.',
    formula: '4 classes : Comparaison brute | Référence commune | Références natives distinctes | Non comparable',
    unit: 'unités natives + références explicites',
    horizon: 'Préservé par rencontre A et B',
    statisticalReference: 'Vérification automatique même ligue vs inter-ligues',
    colorSemantics:
      'Badge bleu ciel [A] et ambre [B] identifient les rencontres sans détourner HOME cobalt / AWAY violet ni vert/rouge.',
    interpretation:
      'Sert à expliquer des différences de configuration (compression, contradictions, soutien adverse), jamais à classer automatiquement le "meilleur pari".',
    pedagogicalExample:
      'Exemple illustratif : Match A présente un signal L2 avec 0 contradiction et compression MD-1, tandis que Match B porte le même signal avec annulation MD-2 et zéro de repli FB-0.',
    limits:
      'Aucun score composite n’est calculé ; une source manquante sur B n’altère jamais A.',
    commonMisinterpretations:
      'Comparer directement deux rangs empiriques issus de deux ligues différentes comme s’ils appartenaient à la même population.',
    contractRef: 'statisticalIntelligenceComparison.js · buildInterMatchComparison'
  },

  // ======================== 4. UNIFIED MODEL DIAGNOSTICS ========================
  md1_compression: {
    id: 'md1_compression',
    category: 'diagnostics',
    title: 'MD-1 — Compression & Saturation Team B1',
    shortDefinition: 'Trace le passage de la moyenne source brute au λ publié via sigma_floor, clip (±2.0) et shrink (0.75).',
    definition:
      'Décompose la transformation appliquée par le moteur B1 sur chaque équipe et famille : moyenne brute → Z brut → plancher d’écart-type (sigma_floor) → écrêtage (clip) → rétrécissement (shrink) → arrondi final.',
    analyticalUtility:
      'Explique pourquoi une équipe très productive historiquement reçoit un λ B1 plus modéré, et quantifie la part d’écart retenue (ratio de rétention).',
    formula: 'z_before_clip = (raw_mean − league_mean_anchor) / effective_std_in_tactical_z → clip(±2.0) → shrink(×0.75 hors THROWS) → arrondi 3 déc. → λ_B1 = anchor + z_consumed × league_std_anchor_raw',
    unit: 'intensités (événements/match) séparées des Z-scores (σ)',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'league_mean_anchor (FE Tactical Gold)',
    colorSemantics:
      'Ancre ambre = moyenne ligue ; badge saturation = plafond clip atteint ; échelles Y synchronisées HOME/AWAY.',
    interpretation:
      'Sur THROWS, z_shrink_policy.applied vaut false (pas de shrink 0,75). Une saturation MD-1 est une information de compression, pas une erreur.',
    pedagogicalExample:
      'Exemple illustratif : z_raw = +2,65 est écrêté à +2,00 puis réduit à +1,50 par le shrink 0,75, comprimant λ de −1,8 tirs/match.',
    limits:
      'Les étapes intermédiaires sont des contrefactuels diagnostiques, jamais des prédictions publiées.',
    commonMisinterpretations:
      'Traiter la moyenne pré-compression comme une "meilleure prédiction" alors qu’elle est non régularisée.',
    contractRef: 'statisticalIntelligenceDiagnostics.js · buildMd1CompressionComparison'
  },
  md2_cancellation: {
    id: 'md2_cancellation',
    category: 'diagnostics',
    title: 'MD-2 — Annulation asymétrique & Réconciliation Total',
    shortDefinition: 'Mesure l’annulation entre écarts opposés HOME/AWAY dans le Total et trace le passage V9 B1 → FE-001.',
    definition:
      'Quantifie comment un excès positif d’une équipe et un déficit symétrique de l’autre s’annulent dans la somme Total, et réconcilie étape par étape Team B1 Sum, V9 B1 unrounded/publié et Total FE-001.',
    analyticalUtility:
      'Évite de rejeter une forte opportunité Team simplement parce que le Total du match paraît ordinaire.',
    formula: 'cancellation_rate = 1 − |net_global_delta| / abs_amplitude_sum (avec net_global_delta = Δ_Home + Δ_Away, abs_amplitude_sum = |Δ_Home| + |Δ_Away|)',
    unit: 'événements/match & taux [0 %, 100 %]',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'Somme des ancres / référence globale',
    colorSemantics:
      'Badge ambre MD-2 = annulation substantielle documentée ; Badge bleu ciel = producteur FE001_PUBLISHED vs V9_FALLBACK.',
    interpretation:
      'Un taux d’annulation élevé (ex. > 60 %) indique que le marché Total masque deux équipes aux profils opposés.',
    pedagogicalExample:
      'Exemple illustratif : HOME +4,0 tirs vs réf. et AWAY −3,5 tirs vs réf. → somme +0,5 seulement, soit 93,3 % d’annulation dans le Total.',
    limits:
      'L’annulation MD-2 concerne la géométrie des espérances ; elle ne prédit pas la variance du match.',
    commonMisinterpretations:
      'Confondre l’écart FE-001 (changement de producteur) avec un bug d’addition des deux équipes.',
    contractRef: 'statisticalIntelligenceDiagnostics.js · buildMd2Reconciliation'
  },
  md3_sot_coupling: {
    id: 'md3_sot_coupling',
    category: 'diagnostics',
    title: 'MD-3 — Couplage SOT (Volume × Précision C0/C1)',
    shortDefinition: 'Distingue strictement les tirs cadrés directs du ratio de précision conditionnelle SOT/Shots.',
    definition:
      'Modélise l’espérance de tirs cadrés en couplant le volume de tirs contextuel (SS-3B) et la précision conditionnelle (SS-3A C0/C1), et classe chaque équipe dans l’un des 6 régimes MD-3.',
    analyticalUtility:
      'Identifie si une hausse attendue de SOT est portée par un fort volume de tirs, par une précision élevée, ou freinée par un déficit de précision.',
    formula: 'common_reference_sot = ss3b_venue_shots_baseline × ss3a_C0_venue_precision ; couplage SS-3B × SS-3A décomposé en delta_volume + delta_precision + delta_interaction',
    unit: 'sot/match (compteur) séparé du ratio [0, 1] (précision)',
    horizon: 'CURRENT_SEASON_VENUE',
    statisticalReference: 'direct_reference_mean_sot & common_reference_sot',
    colorSemantics:
      'Les compteurs directs et ratios de précision ne partagent jamais la même échelle.',
    interpretation:
      'Le régime VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT signale une équipe qui cadre peu en % mais tire énormément.',
    pedagogicalExample:
      'Exemple illustratif : 18 tirs × 30 % précision = 5,4 SOT malgré une précision inférieure à la référence C0 (34 %).',
    limits:
      'Les tirs cadrés restent statistiquement couplés au volume de tirs (non indépendants).',
    commonMisinterpretations:
      'Lire unified.opponent_concessions sur SOT comme un nombre de tirs cadrés alors qu’il s’agit d’un ratio de précision.',
    contractRef: 'METRIC_SEMANTIC_REGISTRY · SOT.* & buildMd3ToMd7Summary'
  },
  md4_to_md7: {
    id: 'md4_to_md7',
    category: 'diagnostics',
    title: 'MD-4 à MD-7 — Contexte spatial, structurel, latéral & forme',
    shortDefinition: 'MD-4 Corners/territoire, MD-5 proportions vs volumes, MD-6 opérandes latéraux/Walsh, MD-7 Saison Venue vs L5 & Elo.',
    definition:
      'Complète le diagnostic moteur : MD-4 analyse centres, touches surface et part territoriale ; MD-5 sépare proportions (%) et volumes (/match) ; MD-6 inspecte les opérandes latéraux et estimateurs robustes Walsh/MAD sur THROWS ; MD-7 compare Saison Venue, L5 WMA ligue mixte et Elo.',
    analyticalUtility:
      'Fournit les mécanismes explicatifs derrière les chiffres bruts des 4 familles.',
    formula: 'Aucune formule fermée publiée côté Web — restitution comparative HOME | Dimension | Δ (H−A) | AWAY sans mélange d’unités',
    unit: '%, pp, /match, points Elo (strictement séparés)',
    horizon: 'Saison Venue (MD-4/5/6) vs L5 Mixte & Elo (MD-7)',
    statisticalReference: 'Références locales explicites ; comparaisons brutes sans ancre inventée',
    colorSemantics:
      'Coloration dynamique respectant l’orientation exacte de chaque dimension.',
    interpretation:
      'Dans MD-7, un écart Saison Venue → L5 WMA peut provenir à la fois d’une dynamique récente et du passage d’un filtre domicile/extérieur à un mélange des deux lieux.',
    pedagogicalExample:
      'Exemple illustratif : en MD-7, une équipe à 12,0 tirs/match à domicile (Saison Venue) et 15,2 en L5 Mixte doit être vérifiée dans Time Series.',
    limits:
      'Horizons et périmètres de lieu distincts entre Saison Venue et L5 WMA.',
    commonMisinterpretations:
      'Additionner ou comparer directement des pourcentages (%) et des compteurs (/match) dans MD-5.',
    contractRef: 'statisticalIntelligenceDiagnostics.js · buildMd3ToMd7Summary'
  },
  z_score_clip_shrink: {
    id: 'z_score_clip_shrink',
    category: 'diagnostics',
    title: 'Z-score, Sigma Floor, Clip & Shrink',
    shortDefinition: 'Chaîne sans dimension de régularisation statistique utilisée par V9 Team B1.',
    definition:
      'Transforme un écart à l’ancre ligue en nombre d’écarts-types (Z-score), applique un plancher d’écart-type (sigma_floor) pour limiter les divisions par un σ trop faible, borne le Z-score (clip ±2.0) puis applique un facteur de rétrécissement (shrink 0.75).',
    analyticalUtility:
      'Permet de distinguer les effets d’un sigma_floor contraignant d’un écrêtage sur valeur extrême.',
    formula: 'z_raw → z_after_floor → z_clip = clamp(z, −2, +2) → z_shrunk = 0.75 × z_clip',
    unit: 'sans dimension (σ)',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: '0,00 σ = ancre ligue exacte',
    colorSemantics:
      'Affiché sur une piste dédiée (ZScoreTransformTrack), strictement séparée de l’axe des intensités.',
    interpretation:
      'Si sigmaFloorBinding = true, le dénominateur d’écart-type a été relevé au plancher contractuel.',
    pedagogicalExample:
      'Exemple illustratif : z_raw = +2,40 → clip +2,00 → shrink +1,50 (rétention 62,5 % de l’écart initial).',
    limits:
      'Le shrink n’est pas appliqué sur THROWS (z_shrink_policy.applied = false).',
    commonMisinterpretations:
      'Tracer des Z-scores sur le même axe vertical que des intensités en tirs/match.',
    contractRef: 'charts/WaterfallChart.jsx · ZScoreTransformTrack'
  },
  total_vs_team_b1_reconciliation: {
    id: 'total_vs_team_b1_reconciliation',
    category: 'diagnostics',
    title: 'Réconciliation Total vs Team B1 (et FE-001)',
    shortDefinition: 'Audit numérique sans erreur entre Team B1 Sum, V9 B1 unrounded, V9 B1 publié et FE-001 publié.',
    definition:
      'Décompose chaque différence entre la somme des deux λ d’équipe et le Total publié en composantes exactes : arrondi Team B1, plancher Total, substitution FE-001 et shrink probabiliste SHOTS à λ constant.',
    analyticalUtility:
      'Vérifie l’intégrité comptable du moteur et identifie quel producteur (FE-001 ou V9 fallback) pilote réellement la ligne Total.',
    formula: 'Total_publié = Team_B1_Sum + Δ_unrounded + Δ_floor + Δ_FE001',
    unit: 'événements/match (λ)',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'Réconciliation exacte (tolérance 0 sur identité comptable)',
    colorSemantics:
      'Waterfall distinct distinguant les ajustements V9 des substitutions FE-001.',
    interpretation:
      'Lorsque FE-001 est actif sur SHOTS ou CORNERS, le Total publié reflète le modèle GLM FE-001 plutôt que la simple somme V9 B1.',
    pedagogicalExample:
      'Exemple illustratif : Team Sum 25,4 → V9 B1 25,4 → FE-001 publié 27,1 (Δ FE-001 = +1,7 tirs).',
    limits:
      'La substitution FE-001 ne modifie pas les λ individuels Team B1.',
    commonMisinterpretations:
      'Penser qu’un écart entre Team Sum et Total publié constitue une anomalie de données.',
    contractRef: 'statisticalIntelligenceDiagnostics.js · buildMd2Reconciliation'
  },
  probability_curve: {
    id: 'probability_curve',
    category: 'diagnostics',
    title: 'Probability Curve (Discrète sans interpolation)',
    shortDefinition: 'Points discrets de probabilité Over/Under par ligne publiée, sans courbe lissée ni recalcul Poisson.',
    definition:
      'Affiche uniquement les lignes réellement publiées dans le contrat SS-3G/V9 avec bascule Over/Under et marqueur de provenance par point.',
    analyticalUtility:
      'Visualise la décroissance discrète des probabilités selon la profondeur de ligne et la position des lignes 4 / 5A / 5B.',
    formula: 'Restitution stricte des couples (ligne, probabilité_publiée)',
    unit: 'probabilité (%) vs seuil numérique',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'Position de λ B1 repérée verticalement',
    colorSemantics:
      'Points pleins = publiés natifs ; points cerclés = dérivations analytiques non publiées.',
    interpretation:
      'Permet de situer une ligne cible par rapport à λ et d’observer la pente entre deux paliers entiers.',
    pedagogicalExample:
      'Exemple illustratif : pour λ = 13,5, les points discrets Over 11.5 (68 %), Over 12.5 (59 %), Over 13.5 (49 %) s’affichent sans interpolation.',
    limits:
      'Ne génère jamais de points intermédiaires par loi de Poisson côté navigateur.',
    commonMisinterpretations:
      'Interpréter les segments de liaison visuelle comme des probabilités valides pour des seuils non publiés.',
    contractRef: 'charts/ProbabilityCurveChart.jsx · buildProbabilityComparison'
  },
  signal_gate_audit: {
    id: 'signal_gate_audit',
    category: 'diagnostics',
    title: 'Signal Gate Audit & Continuité Slice 1 → Slice 2A',
    shortDefinition: `Audit des gradations (${Object.keys(SIGNAL_GATE_GRADUATION_META).join(', ')}) et barre de rang empirique [0, 1].`,
    definition:
      'Trace les raisons contractuelles d’admission ou de rejet d’un signal exploratoire, sa graduation (L0 à L3), son rang empirique observé sur [0, 1] et la continuité entre Slice 1 et Slice 2A (MD-3).',
    analyticalUtility:
      'Rend totalement transparents les critères qui ont retenu ou écarté un candidat L2.',
    formula: 'Rang empirique ∈ [0, 1] (repères 0.0 / 0.5 / 1.0 uniquement, sans seuil inventé)',
    unit: 'rang empirique [0, 1] + statuts de graduation',
    horizon: 'RUN courant',
    statisticalReference: 'Distribution empirique de référence (non une probabilité)',
    colorSemantics:
      'L2 = cobalt ; L1 = vert contextuel ; L0 = neutre ; Insuffisant = pointillé.',
    interpretation:
      'Vérifier systématiquement la raison textuelle (ex. support < 5 matchs) avant d’écarter ou de retenir une piste.',
    pedagogicalExample:
      'Exemple illustratif : rang empirique = 0,892 avec raison DEEP_UPPER_TAIL_P85 mais support = 4 matchs → gradué INSUFFICIENT_EVIDENCE.',
    limits:
      'Au checkpoint de référence, L3 qualifiés = 0 (aucune promotion décisionnelle).',
    commonMisinterpretations:
      'Lire un rang empirique de 0,89 comme "89 % de chances de gagner".',
    contractRef: 'statisticalIntelligenceDiagnostics.js · buildSignalGateAuditView'
  },

  // ======================== 5. MECHANISM INTELLIGENCE ========================
  native_14_mechanisms: {
    id: 'native_14_mechanisms',
    category: 'mechanisms',
    title: `Les ${Object.keys(NATIVE_MECHANISM_META).length} mécanismes natifs V9 / SS-3G`,
    shortDefinition: 'Inventaire complet des 14 mécanismes natifs avec statut d’applicabilité, rôle V9 et parité numérique Core.',
    definition:
      'Couvre les 14 mécanismes contractuels : pressing, territorial_control, set_piece_mismatch, defensive_shield, home_fortress, passing_proficiency, xpoints_trajectory, match_openness, wastefulness, conversion_mismatch, trg_quality, justice_and_momentum, elo_and_opponent_quality, additional_tactical_and_l5_mechanisms.',
    analyticalUtility:
      'Distingue rigoureusement ce qui est simplement présent dans les features de ce qui agit effectivement sur un marché donné.',
    formula: 'Aucune formule fermée publiée côté Web — 14 mécanismes × 5 perspectives + contrôle de parité Core V9 Calibration_Diagnostics',
    unit: 'multiplicateurs, scores ou états descriptifs selon le mécanisme',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'Rôle contractuel V9 et état sur la famille active (ACTIF / INACTIF / NON_APPLICABLE)',
    colorSemantics:
      'Actif = vert contextuel ; Neutralisé = ambre ; Non applicable = pointillé ; HOME seul (Home Fortress) = N/A explicite côté AWAY.',
    interpretation:
      'La majorité des multiplicateurs natifs appartiennent au périmètre Goals L4 et restent NON_APPLICABLE sur les marchés statistiques.',
    pedagogicalExample:
      'Exemple illustratif : match_openness est actif sur Corners uniquement si FE001_PUBLISHED est actif sur la rencontre.',
    limits:
      'Présence d’une feature ≠ contribution mécanique active.',
    commonMisinterpretations:
      'Croire que les 14 mécanismes s’appliquent tous aux marchés Shots/SOT/Corners/Throws.',
    contractRef: 'statisticalIntelligencePresentation.js · NATIVE_MECHANISM_META'
  },
  goals_multipliers: {
    id: 'goals_multipliers',
    category: 'mechanisms',
    title: 'Multiplicateurs Goals L4 (Centrés sur 1,00)',
    shortDefinition: 'Amplification (> 1,00) vs Atténuation (< 1,00) strictement réservée au moteur Goals L4.',
    definition:
      'Représente sur un graphique divergent centré à 1,0000 les véritables facteurs multiplicatifs Goals L4 (sans mélanger Z-scores ou compteurs), incluant la parité exacte ou arrondie 4 décimales avec Core V9.',
    analyticalUtility:
      'Montre quels mécanismes poussent ou freinent les intensités de buts attendus et si un mécanisme est neutralisé (= 1,00).',
    formula: 'Écart relatif à la neutralité = (facteur − 1,00) × 100 %',
    unit: 'multiplicateur sans dimension (neutre = 1,0000)',
    horizon: 'PRE_MATCH_NATIVE (Goals L4)',
    statisticalReference: '1,0000 = neutralité mécanique exacte',
    colorSemantics:
      'Bleu ciel (--si-mult-amp) = Amplification (> 1,00) ; Orange (--si-mult-att) = Atténuation (< 1,00) ; Ambre = Neutralisé en L4.',
    interpretation:
      'Home Fortress est strictement HOME-only : aucune valeur symétrique AWAY n’est inventée.',
    pedagogicalExample:
      'Exemple illustratif : Pressing = 1,0420 (+4,20 % amplification), Defensive Shield = 1,0000 [Neutralisé en L4].',
    limits:
      'Ces multiplicateurs n’agissent JAMAIS sur Prop_Bets / Team_Stat_Markets.',
    commonMisinterpretations:
      'Appliquer mentalement un multiplicateur Goals de 1,08 aux tirs ou corners de l’équipe.',
    contractRef: 'statisticalIntelligenceEvidence.js · buildComparativeMultipliersProfile'
  },
  operands_and_transforms: {
    id: 'operands_and_transforms',
    category: 'mechanisms',
    title: 'Opérandes & Transformations',
    shortDefinition: 'Traçabilité complète entre données sources, opérandes intermédiaires et sorties transformées.',
    definition:
      'Expose pour chaque mécanisme et diagnostic les opérandes bruts (ex. Free Kicks ↔ Set Piece, PPDA, centres, touches surface) et les transformations appliquées par le pipeline.',
    analyticalUtility:
      'Permet d’auditer l’origine exacte d’un multiplicateur ou d’un écart sans ouvrir le JSON brut.',
    formula: 'Opérandes bruts → standardisation/règles pipeline → facteur ou métrique publiée',
    unit: 'native de chaque opérande',
    horizon: 'Saison / L5 / Pré-match selon producteur',
    statisticalReference: 'Parité vérifiée EXACT_EQUAL vs CONCORDANT_4DP_ROUNDED avec Core V9',
    colorSemantics:
      'Distinction explicite entre égalité flottante exacte et concordance arrondie à 4 décimales.',
    interpretation:
      'Un opérande manquant entraîne un état ABSENT ou INSUFFICIENT_DATA, jamais une imputation silencieuse à 0.',
    pedagogicalExample:
      'Exemple illustratif : la parité Free Kicks ↔ Set Piece vérifie que le facteur SS-3G correspond au facteur Core V9 Calibration_Diagnostics.',
    limits:
      'Lecture seule : aucune transformation n’est recalculée côté frontend.',
    commonMisinterpretations:
      'Confondre un arrondi à 4 décimales avec une divergence entre SS-3G et Core V9.',
    contractRef: 'statisticalIntelligenceEvidence.js · buildNativeMechanismsComparison'
  },
  neutralizations_and_dependencies: {
    id: 'neutralizations_and_dependencies',
    category: 'mechanisms',
    title: 'Neutralisations & Clusters de dépendances',
    shortDefinition: 'Identifie les mécanismes neutralisés en L4 et les 4 clusters de signaux non indépendants.',
    definition:
      'Signale les mécanismes inactifs/neutralisés (ex. Defensive Shield, Pressing neutralisé) et regroupe les mécanismes partageant des opérandes communs en 4 clusters de dépendances informationnelles.',
    analyticalUtility:
      'Empêche le double comptage d’une même information répétée sous plusieurs noms de mécanismes.',
    formula: '4 clusters canoniques (DEPENDENCY_CLUSTERS) + DEPENDENCY_CLUSTERS_GUARD',
    unit: 'graphe de dépendances descriptif',
    horizon: 'Structurel / Pré-match',
    statisticalReference: 'Non-indépendance déclarée (jamais additionnée comme preuves indépendantes)',
    colorSemantics:
      'Violet (--si-ev-dep) = Dépendance informationnelle ; Ambre = Neutralisé.',
    interpretation:
      'Deux mécanismes dans le même cluster (ex. contrôle territorial et volume de tirs/corners) renforcent la cohérence descriptive mais ne constituent pas deux preuves indépendantes.',
    pedagogicalExample:
      'Exemple illustratif : voir Territorial Control et Pressing actifs simultanément relève d’une dynamique spatiale corrélée.',
    limits:
      'Ne calcule aucun facteur de corrélation numérique arbitraire.',
    commonMisinterpretations:
      'Compter 5 mécanismes verts du même cluster comme "5 confirmations indépendantes".',
    contractRef: 'statisticalIntelligenceEvidence.js · DEPENDENCY_CLUSTERS & buildMechanismInteractions'
  },
  goals_vs_stats_isolation: {
    id: 'goals_vs_stats_isolation',
    category: 'mechanisms',
    title: 'Distinction stricte Goals vs Marchés Statistiques',
    shortDefinition: 'Invariant contractuel : goals_l3_auc_regulator_applicable=false sur les marchés statistiques.',
    definition:
      'Garantit que le régulateur L3 AUC et les multiplicateurs Goals L4 (Calibration_Diagnostics) sont strictement isolés des marchés Prop_Bets / Team_Stat_Markets (Shots, SOT, Corners, Throws).',
    analyticalUtility:
      'Empêche toute confusion d’attribution entre le modèle de buts (1X2 / O/U Goals) et le moteur statistique B1 / FE-001.',
    formula: 'goals_l3_auc_regulator_applicable === false (invariant vérifié)',
    unit: 'invariant booléen & périmètre',
    horizon: 'Architecture globale V9 / SS-3G',
    statisticalReference: 'Contrat pipeline V9',
    colorSemantics:
      'Badge vert "Goals ≠ Stats" dans Unified Model Diagnostics.',
    interpretation:
      'Seule exception explicitement tracée : match_openness en dépendance informationnelle sur Corners uniquement lorsque FE001_PUBLISHED est actif.',
    pedagogicalExample:
      'Exemple illustratif : un régulateur Goals L3 actif sur le match ne modifie en rien le λ B1 Corners ou Shots.',
    limits:
      'Règle architecturale non modifiable côté Web.',
    commonMisinterpretations:
      'Expliquer une compression B1 sur les tirs par un multiplicateur Goals L4.',
    contractRef: 'ss_3g_shadow/2.0 · statistical_model_diagnostic.goals_l3_auc_regulator_applicable'
  },

  // ======================== 6. EVIDENCE & MECHANISMS ========================
  evidence_convergence: {
    id: 'evidence_convergence',
    category: 'evidence',
    title: 'Evidence Convergence Matrix (7 états, 0 score composite)',
    shortDefinition: `Vue matricielle (${EVIDENCE_PERSPECTIVES.length} perspectives J5) synthétisant Soutien, Opposition, Contradiction, Mixte et Dépendance.`,
    definition:
      'Croise les familles statistiques et les colonnes d’observation (Historique, Contextuel, Natif B1, Mécanismes, MD-1/MD-2, Line Depth, Series↔V9) à l’aide d’un vocabulaire descriptif à 7 états.',
    analyticalUtility:
      'Offre une lecture immédiate de la convergence ou fragmentation des preuves sans réduire la réalité à un score unique.',
    formula: 'Aucune formule fermée publiée côté Web — vocabulaire descriptif 7 états : DESCRIPTIVE_SUPPORT, OPPOSITION, DOCUMENTED_CONTRADICTION, MIXED_CONTEXT, INFORMATIONAL_DEPENDENCY, NON_COMPARABLE, INSUFFICIENT_DATA',
    unit: 'catégoriel (7 états)',
    horizon: 'Multi-couches',
    statisticalReference: 'Aucun score composite ; aucun seuil arbitraire',
    colorSemantics:
      'Émeraude = Soutien ; Rose = Opposition ; Ambre = Contradiction ; Ardoise = Mixte ; Violet = Dépendance.',
    interpretation:
      'Cliquer sur une cellule ouvre le détail probant correspondant. Chercher les contradictions ambre avant les cellules vertes.',
    pedagogicalExample:
      'Exemple illustratif : 3 colonnes Soutien + 1 colonne Contradiction (MD-2) invitent à examiner le marché Team plutôt que Total.',
    limits:
      'Les cellules Soutien appartenant à un même cluster ne sont pas indépendantes.',
    commonMisinterpretations:
      'Additionner les cellules vertes pour fabriquer une note de confiance.',
    contractRef: 'statisticalIntelligenceEvidence.js · buildEvidenceConvergenceMatrix'
  },
  redundancy_and_dependency: {
    id: 'redundancy_and_dependency',
    category: 'evidence',
    title: 'Redondance & Dépendance informationnelle',
    shortDefinition: 'Alerte explicite lorsque plusieurs signaux ou familles partagent les mêmes opérandes sources.',
    definition:
      'Identifie les chevauchements entre signaux (ex. SHOTS et SOT couplé MD-3, ou mécanismes territoriaux et corners) afin de prévenir l’illusion de confirmations multiples.',
    analyticalUtility:
      'Améliore la discipline analytique en distinguant convergence multi-source réelle et redondance d’un même signal.',
    formula: 'Marqueur INFORMATIONAL_DEPENDENCY + bandeau latéral violet (.si-coupled-domain-band)',
    unit: 'indicateur structurel',
    horizon: 'Cross-family & Mécanismes',
    statisticalReference: 'DEPENDENCY_CLUSTERS',
    colorSemantics:
      'Violet (--si-ev-dep) signale une dépendance informationnelle.',
    interpretation:
      'Deux signaux liés par une dépendance décrivent le même phénomène sous deux angles complémentaires.',
    pedagogicalExample:
      'Exemple illustratif : un signal SHOTS élevé entraîne mécaniquement un SOT couplé élevé via MD-3 (couplage SHOTS_SOT_COUPLED).',
    limits:
      'Indicateur qualitatif structurel, non une matrice de covariance empirique.',
    commonMisinterpretations:
      'Cumuler deux marchés couplés (Shots + SOT) en supposant des risques indépendants.',
    contractRef: 'statisticalIntelligenceEvidence.js · DEPENDENCY_CLUSTERS'
  },
  contradiction_intelligence: {
    id: 'contradiction_intelligence',
    category: 'evidence',
    title: 'Contradiction Intelligence',
    shortDefinition: 'Recense systématiquement les divergences documentées (MD-2, H2H vs contextuel, 5B, orientation vs ligne).',
    definition:
      'Regroupe dans une vue dédiée toutes les contradictions actives sur la rencontre : annulation Total MD-2, divergence de côté favori H2H vs contextuel, contradictions mécaniques 5B et orientations contraires sur ligne compatible.',
    analyticalUtility:
      'Met les risques d’interprétation au premier plan plutôt que de les dissimuler.',
    formula: 'Agrégation sans troncature des drapeaux de contradiction SS-3G',
    unit: 'inventaire typé de contradictions',
    horizon: 'Match actif',
    statisticalReference: 'Séparé strictement des alertes diagnostiques MD-1',
    colorSemantics:
      'Ambre (--si-sup-warning) pour chaque contradiction documentée.',
    interpretation:
      'Une rencontre sans contradiction n’est pas garantie gagnante, mais une rencontre avec contradiction exige une lecture prudente du marché concerné.',
    pedagogicalExample:
      'Exemple illustratif : "Ori. contra. (ligne OK)" signale qu’une ligne est numériquement atteignable mais que l’orientation directionnelle diverge.',
    limits:
      'Ne résout pas automatiquement la contradiction ; l’arbitrage reste humain.',
    commonMisinterpretations:
      'Ignorer une contradiction 5B parce que la probabilité brute semble élevée.',
    contractRef: 'statisticalIntelligenceEvidence.js · buildLineDepthAndContradictions'
  },
  cross_family_intelligence: {
    id: 'cross_family_intelligence',
    category: 'evidence',
    title: 'Cross-Family Intelligence',
    shortDefinition: 'Analyse les co-activations entre SHOTS, SOT, CORNERS et THROWS et les régimes globaux coexistants.',
    definition:
      'Examine comment les 4 familles interagissent sur la rencontre (ex. pression offensive conjointe SHOTS+SOT+CORNERS vs match fragmenté THROWS) tout en signalant le couplage SHOTS/SOT.',
    analyticalUtility:
      'Aide à caractériser le scénario tactique global du match plutôt que des chiffres isolés.',
    formula: 'Projection des signatures cross-family et régimes coexistants SS-3G',
    unit: 'signatures & co-occurrences',
    horizon: 'Match actif',
    statisticalReference: 'coexisting_global_regimes & CROSS_FAMILY_CANDIDATE',
    colorSemantics:
      'Bandeau violet sur le domaine couplé SHOTS/SOT.',
    interpretation:
      'Une convergence SHOTS + CORNERS + pression territoriale dessine un scénario de domination spatiale cohérent.',
    pedagogicalExample:
      'Exemple illustratif : co-activation HOME sur SHOTS et CORNERS avec THROWS neutre indique une domination axiale et latérale sans fragmentation excessive.',
    limits:
      'Les signatures cross-family sont exploratoires (ANALYTICAL_SHADOW).',
    commonMisinterpretations:
      'Additionner des signaux cross-family comme preuve confirmatoire.',
    contractRef: 'statisticalIntelligenceEvidence.js · buildCrossFamilyIntelligence'
  },
  shots_sot_coupling: {
    id: 'shots_sot_coupling',
    category: 'evidence',
    title: 'Couplage SHOTS / SOT (SHOTS_SOT_COUPLED)',
    shortDefinition: 'Rappelle que les tirs cadrés dépendent mécaniquement du volume de tirs et de la précision C1.',
    definition:
      'Signal structurel explicitant que SOT est un sous-ensemble de SHOTS relié par le taux de précision C1 dans MD-3, interdisant de les traiter comme deux preuves indépendantes.',
    analyticalUtility:
      'Évite le biais de sur-confiance lorsque SHOTS et SOT s’allument simultanément.',
    formula: 'SOT = SHOTS × Précision (C1)',
    unit: 'dépendance structurelle',
    horizon: 'MD-3 / Cross-Family',
    statisticalReference: 'SHOTS_SOT_COUPLED',
    colorSemantics:
      'Bandeau violet de dépendance informationnelle (.si-coupled-domain-band).',
    interpretation:
      'Toujours vérifier si le signal SOT vient du volume (SHOTS) ou d’une surperformance de précision (C1 > C0).',
    pedagogicalExample:
      'Exemple illustratif : si SHOTS est Q4 et C1 est ordinaire, le signal SOT est entièrement porté par le volume SHOTS.',
    limits:
      'Garde-fou conceptuel permanent.',
    commonMisinterpretations:
      'Traiter un signal SHOTS + un signal SOT comme deux piliers indépendants.',
    contractRef: 'statisticalIntelligenceEvidence.js · buildCrossFamilyIntelligence'
  },
  series_vs_v9: {
    id: 'series_vs_v9',
    category: 'evidence',
    title: 'Series ↔ V9 Diagnostic (À la demande)',
    shortDefinition: 'Confronte les taux historiques Series aux probabilités V9 sans troncature des indisponibilités.',
    definition:
      'Charge à la demande le fichier diagnostic Series↔V9 pour la ligue active, en isolant strictement les entrées disponibles et toutes les entrées indisponibles (sans troncature), avec garde asynchrone synchrone.',
    analyticalUtility:
      'Mesure l’écart entre fréquence empirique historique sur une ligne et probabilité publiée par V9.',
    formula: 'Écart descriptif = taux_historique_Series − prob_V9',
    unit: 'points de pourcentage (pp)',
    horizon: 'Historique saison (PIT_UNVERIFIED) vs Pré-match V9',
    statisticalReference: 'EXPERIMENTAL_DESCRIPTIVE_ONLY · PIT_UNVERIFIED',
    colorSemantics:
      'Indisponibilités affichées explicitement sans masquage ni conversion en zéro.',
    interpretation:
      'Un écart important invite à contrôler la taille d’échantillon historique et la compression MD-1.',
    pedagogicalExample:
      'Exemple illustratif : historique 7/8 (87,5 %) sur Over 11.5 Shots vs V9 64,0 % → vérifier si les adversaires passés étaient faibles ou si MD-1 a compressé.',
    limits:
      'Strictement expérimental, PIT non vérifié, jamais confirmatoire.',
    commonMisinterpretations:
      'Prendre un taux historique élevé sur 5 matchs pour une vraie probabilité supérieure au modèle V9.',
    contractRef: 'statisticalIntelligenceEvidence.js · buildSeriesVsV9Comparison'
  },
  line_depth_4_5a_5b: {
    id: 'line_depth_4_5a_5b',
    category: 'evidence',
    title: 'Line Depth 4 / 5A / 5B',
    shortDefinition: 'Restitution intacte des profondeurs de lignes (cœur, extension de queue, arbitrages 5B) y compris < 50 %.',
    definition:
      'Expose les couches de profondeur de lignes publiées (4, 5A, 5B) avec leur statut contractuel (CORE_COMPATIBLE, TAIL_EXTENSION_COMPATIBLE, MATERIAL_MECHANISM_CONTRADICTION, INSUFFICIENT_EVIDENCE), sans filtrer les lignes < 50 %.',
    analyticalUtility:
      'Permet d’explorer les lignes alternatives (plus basses ou plus hautes) et de comprendre les arbitrages 5B sans les modifier.',
    formula: 'Aucune formule fermée publiée côté Web — restitution directe des arbitrages 4/5A/5B du bundle SS-3G',
    unit: 'lignes, probabilités (%) & statuts 5B',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'Contrats Line Depth 4 / 5A / 5B (non modifiables côté Web)',
    colorSemantics:
      'Core 5B = vert contextuel ; Tail 5B = cobalt ; Contradiction = ambre ; Insuffisant = neutre.',
    interpretation:
      'Une ligne < 50 % en Tail Extension reste visible pour l’analyse de distribution de queue sans être recommandée.',
    pedagogicalExample:
      'Exemple illustratif : Core 5B sur Over 12.5 (58 %) et Tail 5B sur Over 15.5 (34 %) avec contradiction sur Over 17.5.',
    limits:
      'Aucun arbitrage 4/5A/5B n’est recalculé ni altéré côté interface.',
    commonMisinterpretations:
      'Croire que "Core Compatible (5B)" signifie "pari validé en production".',
    contractRef: 'statisticalIntelligenceEvidence.js · buildLineDepthAndContradictions'
  },
  mixed_evidence_ou: {
    id: 'mixed_evidence_ou',
    category: 'evidence',
    title: 'Mixed Evidence (Lignes mixtes Over / Under)',
    shortDefinition: 'Cas où des indications Over et Under coexistent sur une même famille selon la profondeur ou le côté.',
    definition:
      'Distingue explicitement les effectifs de lignes et d’orientations lorsque des signaux Over et Under coexistent sur une même famille statistique (5B expérimental).',
    analyticalUtility:
      'Signale une tension structurelle entre différentes lignes ou entre profil Team et profil Total.',
    formula: 'Coexistence explicite de lignes Over et Under avec séparation effectifs lignes vs orientations',
    unit: 'compteurs de lignes & orientations',
    horizon: 'PRE_MATCH_NATIVE',
    statisticalReference: 'mixed_over_under_families',
    colorSemantics:
      'Badge "Mixtes" dans le Scanner et marqueur "Ori. contra. (ligne OK)" dans Evidence.',
    interpretation:
      'Toujours inspecter quelles lignes exactes portent Over et lesquelles portent Under avant toute conclusion.',
    pedagogicalExample:
      'Exemple illustratif : Over soutenu sur la ligne basse Team HOME tandis que Under apparaît sur le Total du match.',
    limits:
      'État descriptif : ne tranche pas automatiquement entre Over et Under.',
    commonMisinterpretations:
      'Croire que Mixed Evidence est une erreur de calcul alors qu’il reflète une asymétrie réelle entre seuils.',
    contractRef: 'statisticalIntelligenceEvidence.js · buildLineDepthAndContradictions'
  },
  signal_evidence_inspector: {
    id: 'signal_evidence_inspector',
    category: 'evidence',
    title: 'Super Signal Evidence Inspector',
    shortDefinition: 'Inspecteur détaillé de tous les signaux enrichis (LEGACY_ENRICHED, STATISTICAL_CANDIDATE, CROSS_FAMILY_CANDIDATE).',
    definition:
      'Restitue pour chaque signal sa provenance, graduation (L0/L1/L2, L3 dynamique = 0), mécanismes structurels (structural_mechanisms), expressions statistiques et réserves analytiques.',
    analyticalUtility:
      'Permet de disséquer un signal individuel de bout en bout et de découvrir les candidats hors des 6 Super Signals natifs.',
    formula: 'Restitution intégrale de super_signals_enriched[] sans troncature',
    unit: 'enregistrements de signaux structurés',
    horizon: 'RUN courant',
    statisticalReference: 'signal_origin & graduation_level',
    colorSemantics:
      'Legacy Enrichi = bleu ciel ; Candidat Statistique = cobalt ; Cross-Family = vert contextuel.',
    interpretation:
      'Vérifier la présence de structural_mechanisms et les réserves avant de juger de la solidité descriptive d’un candidat L2.',
    pedagogicalExample:
      'Exemple illustratif : un signal STATISTICAL_CANDIDATE L2 sans aucun des 6 flags natifs illustre une découverte pure SS-3G.',
    limits:
      'L2 est strictement exploratoire (UNCALIBRATED_SHADOW) et non confirmatoire.',
    commonMisinterpretations:
      'Assimiler un candidat L2 à un signal validé en production (L3 = 0).',
    contractRef: 'statisticalIntelligenceEvidence.js · buildSuperSignalInspector'
  },
  scatter_plot: {
    id: 'scatter_plot',
    category: 'evidence',
    title: 'Scatter Plot (Exploratoire multi-matchs, non causal)',
    shortDefinition: 'Nuage de points croisant deux axes choisis sur l’ensemble des rencontres chargées en mémoire.',
    definition:
      'Projette toutes les rencontres des ligues chargées sur un plan (X, Y) issu du catalogue SCATTER_AXIS_CATALOG, en mettant en évidence la rencontre active pour la situer dans la distribution.',
    analyticalUtility:
      'Situe immédiatement une rencontre dans le nuage du portefeuille et identifie les profils atypiques (outliers).',
    formula: 'Projection descriptive (x_i, y_i) sans régression causale ni score composite',
    unit: 'unités explicites des axes X et Y sélectionnés',
    horizon: 'Rencontres chargées uniquement',
    statisticalReference: 'Population des ligues chargées en mémoire',
    colorSemantics:
      'Point cerclé cobalt = rencontre active ; autres points colorés par statut/ligue.',
    interpretation:
      'Cliquer sur un point du nuage permet de basculer directement vers cette rencontre.',
    pedagogicalExample:
      'Exemple illustratif : croiser l’écart contextuel Corners et le taux de conversion situe la rencontre active par rapport au reste du RUN.',
    limits:
      'Une corrélation visuelle sur un échantillon de journée N’EST PAS une relation causale.',
    commonMisinterpretations:
      'Déduire une règle prédictive universelle d’un alignement visuel sur quelques dizaines de matchs.',
    contractRef: 'charts/ScatterPlot.jsx · buildCrossMatchScatterDataset'
  },

  // ======================== 7. CONTEXT INTELLIGENCE ========================
  justice_xg: {
    id: 'justice_xg',
    category: 'context',
    title: 'Justice (xG — Sur/Sous-performance attendue)',
    shortDefinition: 'Régime contextuel mesurant l’écart entre résultats observés et performance attendue (UNDERVALUED, FAIR, LUCKY).',
    definition:
      'Classe chaque équipe selon son Z-score de Justice (xG) en trois statuts canoniques : UNDERVALUED (sous-récompensée), FAIR (alignée) et LUCKY (sur-récompensée), tout en préservant les états exceptionnels.',
    analyticalUtility:
      'Contextualise la dynamique sportive d’une équipe sans altérer les intensités statistiques.',
    formula: 'Aucune formule fermée publiée côté Web — statut issu directement de contextual_confrontation.{home|away}.raw_justice_status',
    unit: 'statut catégoriel + justice_z_score (σ)',
    horizon: 'Saison en cours (FE Context)',
    statisticalReference: 'Z-score centré sur 0 (FAIR)',
    colorSemantics:
      'Texte seul : UNDERVALUED = émeraude ; FAIR = ardoise ; LUCKY = ambre ; Fallback/Exceptionnel = gris italique neutre.',
    interpretation:
      'Un statut UNDERVALUED décrit uniquement un écart historique résultats vs performance attendue (xG) ; il ne signifie en aucun cas une sous-évaluation bookmaker démontrée ni une recommandation de pari.',
    pedagogicalExample:
      'Exemple illustratif : HOME UNDERVALUED × AWAY LUCKY signale un croisement contextuel asymétrique à vérifier dans le Scanner.',
    limits:
      'Régime descriptif uniquement (non consommé directement par les marchés statistiques V9).',
    commonMisinterpretations:
      'Croire que « UNDERVALUED » signifie une sous-évaluation bookmaker démontrée ou un value bet validé.',
    contractRef: 'statisticalIntelligencePresentation.js · getJusticeColorClass'
  },
  momentum_form: {
    id: 'momentum_form',
    category: 'context',
    title: 'Momentum (Dynamique récente)',
    shortDefinition: 'Température de forme récente sur 5 niveaux : FIRE, HOT, NEUTRAL, COLD, ICE.',
    definition:
      'Résume la dynamique récente d’une équipe en cinq niveaux ordonnés (FIRE, HOT, NEUTRAL, COLD, ICE) afin de croiser forme récente et Justice xG.',
    analyticalUtility:
      'Permet de repérer les régimes concordants (ex. UNDERVALUED + FIRE) ou discordants (ex. LUCKY + ICE).',
    formula: 'Statut issu directement de contextual_confrontation.{home|away}.raw_momentum_status',
    unit: 'statut catégoriel + momentum_score',
    horizon: 'Dynamique récente FE',
    statisticalReference: 'NEUTRAL = équilibre récent',
    colorSemantics:
      'Texte seul : FIRE = rouge corail ; HOT = orange ; NEUTRAL = ardoise ; COLD = bleu ; ICE = cyan glacé.',
    interpretation:
      'Croiser Momentum avec Time Series permet de voir si la dynamique récente se reflète aussi dans les volumes statistiques (tirs, corners).',
    pedagogicalExample:
      'Exemple illustratif : FIRE côté HOME vs ICE côté AWAY correspond au filtre "Momentum opposés".',
    limits:
      'La forme récente sur quelques matchs reste sensible au niveau des adversaires (vérifier MD-7 Elo).',
    commonMisinterpretations:
      'Confondre "FIRE" (forme récente élevée) avec un signal statistique de volume.',
    contractRef: 'statisticalIntelligencePresentation.js · getMomentumColorClass'
  },
  canonical_15_combos: {
    id: 'canonical_15_combos',
    category: 'context',
    title: 'Les 15 combinaisons canoniques (Justice × Momentum)',
    shortDefinition: 'Produit cartésien 3 Justice (UNDERVALUED/FAIR/LUCKY) × 5 Momentum (FIRE/HOT/NEUTRAL/COLD/ICE).',
    definition:
      'Structure les régimes contextuels en 15 combinaisons canoniques documentées, regroupées en macro-régimes auxiliaires (concordants, neutres, discordants), tout en conservant verbatim les statuts hors nomenclature.',
    analyticalUtility:
      'Autorise le filtrage précis et le croisement HOME × AWAY dans le Scanner et la comparaison A/B.',
    formula: '3 statuts Justice × 5 statuts Momentum = 15 combinaisons canoniques',
    unit: 'combinaison catégorielle',
    horizon: 'Contexte pré-match',
    statisticalReference: 'is_canonical_15_combo === true',
    colorSemantics:
      'Chaque moitié (Justice et Momentum) conserve sa propre couleur sémantique textuelle.',
    interpretation:
      'Vérifier toujours si le régime est concordant ou discordant avant d’interpréter une asymétrie.',
    pedagogicalExample:
      'Exemple illustratif : "Undervalued · Fire" (concordant positif) vs "Lucky · Cold" (discordant fragile).',
    limits:
      'N’ajoute aucune pondération prédictive aux probabilités.',
    commonMisinterpretations:
      'Supposer que les 15 combinaisons constituent des classes de ROI validées.',
    contractRef: 'statisticalIntelligenceScanner.js · summarizeContextSide'
  },
  exceptional_states_fallback_zero: {
    id: 'exceptional_states_fallback_zero',
    category: 'context',
    title: 'États exceptionnels & Zéros de repli (FB-0)',
    shortDefinition: 'Préservation verbatim de EARLY_SEASON, MISSING et des drapeaux is_fallback_zero_* en style neutre.',
    definition:
      'Lorsque l’historique FE est insuffisant ou absent, le pipeline émet un statut hors nomenclature (EARLY_SEASON, MISSING) ou un zéro de repli (is_fallback_zero_justice / is_fallback_zero_momentum), signalé par le badge FB-0.',
    analyticalUtility:
      'Évite qu’une valeur par défaut technique (0,0) soit confondue avec une vraie neutralité statistique FAIR/NEUTRAL.',
    formula: 'is_fallback_zero_justice || is_fallback_zero_momentum → badge FB-0 + couleur neutre italique',
    unit: 'drapeau d’intégrité contextuelle',
    horizon: 'RUN courant',
    statisticalReference: 'is_canonical_15_combo === false ou is_fallback_zero_* === true',
    colorSemantics:
      'Toujours rendu en gris neutre italique (jamais vert ni rouge) + badge ambre FB-0.',
    interpretation:
      'En présence de FB-0 ou EARLY_SEASON, ignorer le régime contextuel et s’appuyer sur l’audit de support.',
    pedagogicalExample:
      'Exemple illustratif : une équipe promue en début de saison avec FB-0 ne doit pas être traitée comme "FAIR · NEUTRAL" confirmé.',
    limits:
      'Ne remplace jamais une donnée manquante par une estimation côté Web.',
    commonMisinterpretations:
      'Lire un zéro de repli (0,0) comme un score neutre parfaitement mesuré.',
    contractRef: 'statisticalIntelligencePresentation.js · getContextSideBadgeMeta'
  },

  // ======================== 8. PROVENANCE & GOUVERNANCE ========================
  point_in_time_pit: {
    id: 'point_in_time_pit',
    category: 'provenance',
    title: 'Point-in-Time (PIT) & PIT_UNVERIFIED',
    shortDefinition: 'Garantie temporelle attestant qu’aucune donnée postérieure au coup d’envoi n’a fui dans les entrées.',
    definition:
      'Le statut PIT distingue les sources dont l’horodatage pré-kickoff est cryptographiquement prouvé de celles portant PIT_UNVERIFIED (données amont sans attestation PIT stricte, notamment Series historiques).',
    analyticalUtility:
      'Prévient le biais de rétrospection (look-ahead bias) lors de l’évaluation scientifique d’un RUN.',
    formula: 'upstream_pit_status ∈ {VERIFIED, PIT_UNVERIFIED, ...}',
    unit: 'statut d’audit temporel',
    horizon: 'Cycle de capture du RUN',
    statisticalReference: 'execution_capture_ledger.json',
    colorSemantics:
      'PIT_UNVERIFIED est toujours maintenu visible sur Time Series et Series↔V9.',
    interpretation:
      'Un statut PIT_UNVERIFIED (y compris PRE_KICKOFF_PIT_UNVERIFIED) ne signifie JAMAIS PIT_VALIDATED : il autorise l’exploration descriptive mais interdit toute déclaration de validation prospective.',
    pedagogicalExample:
      'Exemple illustratif : une capture exécutée avant kickoff sur des séries amont non attestées PIT reçoit PRE_KICKOFF_PIT_UNVERIFIED (0 admissible prospectif, non PIT_VALIDATED).',
    limits:
      'La vérification PIT dépend exclusivement du pipeline amont.',
    commonMisinterpretations:
      'Assimiler PRE_KICKOFF_PIT_UNVERIFIED à PIT_VALIDATED ou croire qu’un fichier exécuté avant le match est automatiquement admissible en cohorte prospective.',
    contractRef: 'ss_3g_shadow/2.0 · execution_capture_ledger.json'
  },
  capture_prospective_vs_late: {
    id: 'capture_prospective_vs_late',
    category: 'provenance',
    title: 'Capture prospective vs Capture tardive (Post-Kickoff)',
    shortDefinition: 'Classe chaque rencontre selon l’instant de scellement SS-3G par rapport au kickoff UTC.',
    definition:
      'Catégorise chaque fixture : PROSPECTIVE_PRE_KICKOFF_ELIGIBLE (avant kickoff + PIT vérifié), PRE_KICKOFF_PIT_UNVERIFIED (avant kickoff, PIT non vérifié), LATE_POST_KICKOFF_CAPTURE (scellé après kickoff), HISTORICAL_REPLAY ou SIMULATED_CLOCK.',
    analyticalUtility:
      'Empêche toute confusion entre une exécution temps réel pré-match et une capture réalisée après le début du match.',
    formula: 'Comparaison horodatage scellement UTC vs kickoff_utc dans execution_capture_ledger.json',
    unit: 'catégorie de capture + compteur prospectif',
    horizon: 'Par rencontre et agrégé RUN',
    statisticalReference: 'prospective_cohort_admissible (booléen)',
    colorSemantics:
      'Vert = Prospective ; Ambre = Tardive / PIT non vérifié ; Rouge = Horloge simulée.',
    interpretation:
      'Dans le Scanner, le badge par ligne apparaît automatiquement lorsque plusieurs catégories de capture coexistent dans un même RUN.',
    pedagogicalExample:
      'Exemple illustratif : un RUN comptant 50 PRE_KICKOFF_PIT_UNVERIFIED et 4 LATE_POST_KICKOFF_CAPTURE affiche 0 prospectif admissible et signale les 4 captures tardives.',
    limits:
      'L’horaire affiché est converti en heure locale pour le confort de lecture ; la source UTC exacte reste en infobulle et dans Provenance.',
    commonMisinterpretations:
      'Croire que l’affichage de l’heure locale modifie l’horodatage UTC de référence.',
    contractRef: 'statisticalIntelligencePresentation.js · getCaptureCategoryMeta'
  },
  epistemic_shadow_markers: {
    id: 'epistemic_shadow_markers',
    category: 'provenance',
    title: 'Marqueurs épistémiques (ANALYTICAL_SHADOW · NOT_CONFIRMATORY · decision_effect=NONE)',
    shortDefinition: 'Invariants de gouvernance vérifiés fail-closed sur chaque document SS-3G chargé.',
    definition:
      'Tout document SS-3G validé doit porter classification=ANALYTICAL_SHADOW, qualification=NOT_CONFIRMATORY, decision_effect=NONE et production_effect=NO_CHANGE, avec empreinte SHA-256 et matrix_sha256 alignée sur Core V9.',
    analyticalUtility:
      'Garantit l’intégrité cryptographique et rappelle que Statistical Intelligence est un laboratoire de recherche comparatif, non un moteur d’exécution de tickets.',
    formula: 'Validation SHA-256 WebCrypto + assertShadowMarkers() fail-closed',
    unit: 'invariants cryptographiques & gouvernance',
    horizon: 'Permanent sur toute la session',
    statisticalReference: 'index.json · analytical_index.json · provenance.json',
    colorSemantics:
      'Badge d’avertissement permanent dans l’en-tête et en mode Focus.',
    interpretation:
      'Toute dérive d’un marqueur ou d’un hash SHA-256 bloque l’affichage en mode fail-closed.',
    pedagogicalExample:
      'Exemple illustratif : si matrix_sha256 diffère de la matrice Core active, le workspace refuse fail-closed de joindre des runs incompatibles.',
    limits:
      'Ces marqueurs ne peuvent pas être masqués par les préférences utilisateur.',
    commonMisinterpretations:
      'Prendre un signal exploratoire SS-3G pour une modification du moteur de production.',
    contractRef: 'statisticalIntelligenceLoader.js · SS3G_REQUIRED_MARKERS'
  },
  graduation_l1_l2_l3: {
    id: 'graduation_l1_l2_l3',
    category: 'provenance',
    title: 'Niveaux de graduation (L0 / L1 / L2 / L3)',
    shortDefinition: 'Échelle de maturité analytique : L0 Ordinaire, L1 Remarquable, L2 Candidat Shadow, L3 Qualifié (actuellement 0).',
    definition:
      'Classe chaque structure détectée selon sa maturité probante : L0 (ordinaire), L1 (structure statistique notable), L2 (candidat Super Signal exploratoire non calibré) et L3 (qualifié après validation prospective hors échantillon — invariant L3 = 0 au checkpoint).',
    analyticalUtility:
      'Structure la recherche sans confondre détection exploratoire (L1/L2) et qualification statistique (L3).',
    formula: 'L0_ORDINARY < L1_REMARKABLE_STRUCTURE < L2_CANDIDATE_SUPER_SIGNAL < L3_QUALIFIED_SUPER_SIGNAL',
    unit: '4 niveaux ordinaux + INSUFFICIENT_EVIDENCE',
    horizon: 'RUN courant',
    statisticalReference: 'run_report.graduation_summary',
    colorSemantics:
      'L2 = cobalt ; L1 = vert contextuel ; L3 = bleu ciel ; L0 = neutre.',
    interpretation:
      'L2 indique strictement un candidat exploratoire (UNCALIBRATED_SHADOW) méritant une investigation approfondie, JAMAIS un signal scientifiquement validé.',
    pedagogicalExample:
      'Exemple illustratif : une rencontre avec 2 candidats L2 et 0 flag natif est une piste de recherche "Hors 6 Flags" à inspecter.',
    limits:
      'Aucun signal L3 n’est qualifié tant qu’une cohorte prospective PIT vérifiée n’est pas validée.',
    commonMisinterpretations:
      'Considérer L2 comme un signal scientifiquement validé ou prêt pour mise en production.',
    contractRef: 'statisticalIntelligencePresentation.js · SIGNAL_GATE_GRADUATION_META'
  }
});

/**
 * 7 Mandatory Guided Pedagogical Workflows (Section 7.C4).
 * Every numeric illustration is explicitly tagged as illustrative (non-predictive).
 */
export const SI_PEDAGOGICAL_WORKFLOWS = Object.freeze([
  {
    id: 'wf_1_scanner_spot',
    number: 1,
    title: 'Identifier une rencontre remarquable dans le Scanner',
    provenanceMarker: 'EXEMPLE PÉDAGOGIQUE ILLUSTRATIF — Non un résultat prédictif validé',
    objective: 'Repérer rapidement une configuration statistique asymétrique sans biais de chargement.',
    diagramType: 'scanner_flow',
    steps: [
      'Ouvrir Statistical Scanner : vérifier le bandeau de couverture (Chargées vs Non chargées) et charger la ou les ligues ciblées (ou lancer le scan opt-in borné).',
      'Trier par « Plus forte asymétrie » ou « Nombre de candidats L2 » en mode Volume Dominance pour repérer les écarts visuels sur la Comparative Heatmap.',
      'Basculer en mode Performance Superiority (vérifier que THROWS passe en neutre) puis en Matchup Support pour détecter immédiatement les contradictions ambre.',
      'Appliquer un filtre ciblé (ex. Graduation = L2 Candidat ou Découverte hors flags) et vérifier les régimes Justice × Momentum dans la colonne Contexte.'
    ],
    illustrativeCase:
      'Illustration : une rencontre affiche SHOTS 17,2 vs 9,4 (+29,3 % asymétrie), CORNERS 7,1 vs 3,8 (+30,3 %), 2 candidats L2 et 0 contradiction MD-2 → ouvrir dans Match Investigation.',
    relatedDocIds: ['scanner_loaded_vs_unloaded', 'scanner_heatmap', 'scanner_color_modes', 'scanner_filters']
  },
  {
    id: 'wf_2_dominances',
    number: 2,
    title: 'Examiner ses dominances statistiques (HOME vs AWAY)',
    provenanceMarker: 'EXEMPLE PÉDAGOGIQUE ILLUSTRATIF — Non un résultat prédictif validé',
    objective: 'Confirmer si une dominance provient de la force propre de l’équipe, de la vulnérabilité adverse, ou des deux.',
    diagramType: 'radar_duel',
    steps: [
      'Dans Match Investigation, inspecter le Comparative Radar en mode Statistical Strength (production propre) puis basculer en Opponent Interaction (concessions adverses miroir).',
      'Passer en mode Defensive Profile : rappeler qu’un rayon PLUS BAS traduit une meilleure résistance défensive (ratio natif LOWER_IS_BETTER, sans 2 − r).',
      'Vérifier la couche L1 et L3 de Match DNA (AMPLIFICATION vs RESISTANCE) et la dispersion historique sur le Quantile Plot (q20/q50/q80).'
    ],
    illustrativeCase:
      'Illustration : HOME produit 1,28× la référence en Shots et AWAY concède 1,24× (AMPLIFICATION) avec un plancher q20 solide (12 tirs) → convergence production + matchup.',
    relatedDocIds: ['radar_8_modes', 'quantile_plot', 'match_dna', 'performance_superiority']
  },
  {
    id: 'wf_3_estimators_triad',
    number: 3,
    title: 'Comparer historique, contexte et modèle natif',
    provenanceMarker: 'EXEMPLE PÉDAGOGIQUE ILLUSTRATIF — Non un résultat prédictif validé',
    objective: 'Vérifier la convergence ou la divergence entre série historique, estimateur contextuel SS-RCS et λ natif B1.',
    diagramType: 'triad_ref',
    steps: [
      'Consulter la Triade de Radars (Historical × Native Model B1 × Contextual) en mode Common Reference Comparison pour comparer les trois estimateurs sur la même référence.',
      'Basculer en Native Reference Comparison pour voir si un décalage provenait d’une différence entre venue_reference et league_mean_anchor.',
      'Inspecter le Grouped Bar Chart (4 Estimateurs) et le Dumbbell Chart (B1 vs Contextuel), puis ouvrir Time Series pour contrôler la trajectoire match par match.'
    ],
    illustrativeCase:
      'Illustration : Historique = 16,4, Contextuel = 17,1, mais λ B1 = 14,9 → un écart de −2,2 tirs indique une régularisation forte à auditer dans MD-1.',
    relatedDocIds: ['radar_common_vs_native_ref', 'grouped_bars', 'dumbbell_chart', 'time_series']
  },
  {
    id: 'wf_4_md1_md2',
    number: 4,
    title: 'Comprendre une compression MD-1 ou une annulation MD-2',
    provenanceMarker: 'EXEMPLE PÉDAGOGIQUE ILLUSTRATIF — Non un résultat prédictif validé',
    objective: 'Audit mécanique des transformations B1 et de la réconciliation Team vs Total.',
    diagramType: 'md1_waterfall',
    steps: [
      'Basculer vers Unified Model Diagnostics (raccourci clavier 3) et vérifier l’invariant Goals ≠ Stats (goals_l3_auc_regulator_applicable=false).',
      'Dans le Waterfall MD-1, suivre la séquence Moyenne brute → sigma_floor → Clip (±2,0) → Shrink (0,75) → λ publié B1, ainsi que la piste Z-score sans dimension.',
      'Inspecter MD-2 Réconciliation Total : comparer Team B1 Sum, V9 B1 et FE-001 publié ; vérifier le taux d’annulation asymétrique si HOME et AWAY s’opposent.'
    ],
    illustrativeCase:
      'Illustration : HOME +3,8 vs ancre et AWAY −3,4 vs ancre donnent une annulation MD-2 de 94 % au Total : le Total paraît neutre alors que l’asymétrie Team est forte.',
    relatedDocIds: ['md1_compression', 'z_score_clip_shrink', 'md2_cancellation', 'total_vs_team_b1_reconciliation']
  },
  {
    id: 'wf_5_mechanisms_contradictions',
    number: 5,
    title: 'Examiner les mécanismes natifs et les contradictions',
    provenanceMarker: 'EXEMPLE PÉDAGOGIQUE ILLUSTRATIF — Non un résultat prédictif validé',
    objective: 'Séparer les preuves convergentes, les dépendances informationnelles et les contradictions documentées.',
    diagramType: 'evidence_matrix',
    steps: [
      'Dans Match Investigation, ouvrir la couche Evidence & Mechanisms et lire la Evidence Convergence Matrix (rechercher d’abord les cellules ambre Contradiction et violettes Dépendance).',
      'Consulter les 14 mécanismes natifs : vérifier quels mécanismes sont réellement ACTIF vs NON_APPLICABLE (Goals L4) ou NEUTRALISÉ.',
      'Vérifier les clusters de dépendances (ex. SHOTS_SOT_COUPLED) et la vue Contradiction Intelligence pour ne jamais surcompter des signaux redondants.'
    ],
    illustrativeCase:
      'Illustration : 2 cellules vertes sur SHOTS et SOT reliées par SHOTS_SOT_COUPLED comptent comme un même domaine couplé, et une contradiction H2H vs contextuel invite à la prudence.',
    relatedDocIds: ['evidence_convergence', 'native_14_mechanisms', 'redundancy_and_dependency', 'contradiction_intelligence']
  },
  {
    id: 'wf_6_line_depth',
    number: 6,
    title: 'Comparer différentes profondeurs de lignes (4 / 5A / 5B)',
    provenanceMarker: 'EXEMPLE PÉDAGOGIQUE ILLUSTRATIF — Non un résultat prédictif validé',
    objective: 'Situer les lignes publiées cœur et queue sans interpolation ni altération des arbitrages.',
    diagramType: 'line_depth',
    steps: [
      'Ouvrir la perspective Line Depth 4/5A/5B dans Evidence & Mechanisms et la Probability Curve discrète dans Unified Model Diagnostics.',
      'Vérifier le statut 5B de chaque seuil (Core Compatible, Tail Extension, Contradiction mécanique) en conservant intactes les lignes < 50 %.',
      'Si disponible, charger Series ↔ V9 à la demande pour comparer le taux empirique historique (PIT_UNVERIFIED) à la probabilité publiée V9.'
    ],
    illustrativeCase:
      'Illustration : Over 12.5 Shots (58 %, Core 5B) vs Over 15.5 Shots (35 %, Tail 5B) : la différence de profondeur reflète la queue de distribution sans que Tail soit une anomalie.',
    relatedDocIds: ['line_depth_4_5a_5b', 'probability_curve', 'mixed_evidence_ou', 'series_vs_v9']
  },
  {
    id: 'wf_7_compare_ab',
    number: 7,
    title: 'Confronter deux rencontres présentant un signal similaire',
    provenanceMarker: 'EXEMPLE PÉDAGOGIQUE ILLUSTRATIF — Non un résultat prédictif validé',
    objective: 'Expliquer les différences structurelles entre Match A et Match B sans fabriquer de score composite.',
    diagramType: 'compare_ab',
    steps: [
      'Depuis le Scanner ou le rail gauche, ajouter une seconde rencontre B à la comparaison (bouton « Comp. » ou raccourci c).',
      'Vérifier immédiatement le bandeau de compatibilité : Même ligue (Référence commune) vs Inter-ligues (Références natives distinctes — unités et ancres affichées).',
      'Comparer côte à côte les 4 familles, les radars synchronisés, MD-1/MD-2, les contradictions, Justice × Momentum et Line Depth 4/5A/5B pour comprendre ce qui distingue les deux configurations.'
    ],
    illustrativeCase:
      'Illustration : Match A (Premier League) et Match B (Serie B) ont tous deux un candidat L2 Corners, mais Match A cumule 0 contradiction et compression MD-1 alors que Match B présente une annulation MD-2 et FB-0.',
    relatedDocIds: ['inter_match_comparison', 'statistical_references', 'exceptional_states_fallback_zero', 'epistemic_shadow_markers']
  }
]);

export function getDocEntry(id) {
  return SI_DOC_REGISTRY[id] || null;
}

export function getAllDocEntries() {
  return Object.values(SI_DOC_REGISTRY);
}

export function searchDocumentation(query = '', category = 'ALL') {
  const q = String(query || '').trim().toLowerCase();
  return getAllDocEntries().filter(entry => {
    if (category && category !== 'ALL' && entry.category !== category) return false;
    if (!q) return true;
    const haystack = [
      entry.id,
      entry.title,
      entry.shortDefinition,
      entry.definition,
      entry.analyticalUtility,
      entry.formula,
      entry.interpretation,
      entry.contractRef
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}
