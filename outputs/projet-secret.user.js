// ==UserScript==
// @name         Projet secret — boucle multi-liens
// @namespace    local.projet-secret
// @version      6.26.3
// @updateURL    https://github.com/raphaelrobert1104-sys/mysecretproject/releases/latest/download/projet-secret.user.js
// @downloadURL  https://github.com/raphaelrobert1104-sys/mysecretproject/releases/latest/download/projet-secret.user.js
// @description  Automatise Ressources, Expédition V2, Attaques, Forme de vie, Import, Constructions, Ghost, Rappatriement et Switch FDV avec configurations privées.
// @author       Vous
// @match        https://*.ogame.gameforge.com/game/*
// @run-at       document-idle
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @grant        GM_getTab
// @grant        GM_saveTab
// @grant        unsafeWindow
// ==/UserScript==

(function () {
    'use strict';

    const SCRIPT_VERSION = '6.26.3';
    const CONFIG_KEYS = {
        1: 'secretMultiLinkConfig',
        2: 'secretMultiLinkConfig2',
        4: 'secretLifeformConfig',
        6: 'secretImportConfig',
        7: 'secretConstructionConfig',
        8: 'secretGhostConfig',
        9: 'secretExpeditionV2Config',
        11: 'secretRepatriationConfig',
        12: 'secretMechaBuildingsConfig',
        13: 'secretAttacksConfig',
        15: 'secretSwitchFdvConfig',
    };
    const ACTION_SEQUENCE_PROFILES = [9, 13, 1, 11, 8, 6, 7, 4, 15];
    const ACTION_SEQUENCE_PRESETS = {
        'exp-atk-rap-ghost': [9, 13, 11, 8],
    };
    const RUN_KEY = 'secretMultiLinkRun';
    const ACTION_SEQUENCE_KEY = 'secretMultiLinkActionSequence';
    let attackReportButtonsRefresh = null;
    let attackTargetsPanelRefresh = null;
    const TAB_RUN_ID_KEY = 'secretMultiLinkRunId';
    const DEBUG_DISMISSED_RUN_KEY = 'secretMultiLinkDebugDismissedRunId';
    const GHOST_TIME_KEY = 'secretMultiLinkGhostTime';
    const GHOST_DATETIME_KEY = 'secretMultiLinkGhostDateTime';
    const GHOST_JAPAN_DATETIME_KEY = 'secretMultiLinkGhostJapanDateTime';
    const GHOST_SLOWEST_SPEED_KEY = 'secretMultiLinkGhostSlowestSpeed';
    const GHOST_JAPAN_TIME_ZONE = 'Asia/Tokyo';
    const GHOST_FRANCE_TIME_ZONE = 'Europe/Paris';
    const GHOST_DEFAULTS = Object.freeze({
        origin: '6:109:15', galaxies: 9, systems: 499, circular: true,
        fleetSpeed: 2, toleranceMinutes: 15,
    });
    const GHOST_TARGET_POSITION = 16;
    const GHOST_SLOWEST_SPEED_DEFAULT = 550;
    const MAX_LINKS_BY_PROFILE = {
        1: 15,
        2: 10,
        4: 14,
        6: 1,
        7: 13,
        8: 1,
        9: 1,
        11: 1,
        12: 13,
        13: 200,
        15: 13,
    };
    const PAGE_TIMEOUT_MS = 45000;
    const ELEMENT_TIMEOUT_MS = 7000;
    const ACTION_DELAY_FACTOR = 0.7;
    const MAX_CONSTRUCTION_ORDERS = 13;
    const BUILDING_BATCH_SIZE = 5;
    // Coûts de base hors bonus : métal, cristal, deutérium ; facteur en centièmes.
    // https://board.fr.ogame.gameforge.com/index.php?thread/710820-options-formules/
    const BUILDING_COSTS = {
        metal: ['Mine de métal', 60, 15, 0, 150],
        crystal: ['Mine de cristal', 48, 24, 0, 160],
        deuterium: ['Synthétiseur de deutérium', 225, 75, 0, 150],
        solar: ['Centrale électrique solaire', 75, 30, 0, 150],
        fusion: ['Centrale électrique de fusion', 900, 360, 180, 180],
        metalStorage: ['Hangar de métal', 1000, 0, 0, 200],
        crystalStorage: ['Hangar de cristal', 1000, 500, 0, 200],
        deuteriumStorage: ['Réservoir de deutérium', 1000, 1000, 0, 200],
        robotics: ['Usine de robots', 400, 120, 200, 200],
        nanite: ['Usine de nanites', 1000000, 500000, 100000, 200],
        shipyard: ['Chantier spatial', 400, 200, 100, 200],
        laboratory: ['Laboratoire de recherche', 200, 400, 200, 200],
        depot: ['Dépôt de ravitaillement', 20000, 40000, 0, 200],
        terraformer: ['Terraformeur', 0, 50000, 100000, 200],
        dock: ['Dock spatial', 200, 0, 50, 500],
        // Formes de vie : facteur exponentiel et multiplication par le niveau.
        // https://sidian.app/s/ogame-wiki/lifeforms/formulas
        lf11101: ['Secteur résidentiel', 7, 2, 0, 120],
        lf11102: ['Ferme biosphérique', 5, 2, 0, 123],
        lf11103: ['Centre de recherche', 20000, 25000, 10000, 130],
        lf11104: ['Académie des sciences', 5000, 3200, 1500, 170],
        lf11105: ['Centre de neurocalibrage', 50000, 40000, 50000, 170],
        lf11106: ['Extraction par fusion', 9000, 6000, 3000, 150],
        lf11107: ['Réserve alimentaire', 25000, 13000, 7000, 109],
        lf11108: ['Fusion à haute énergie', 50000, 25000, 15000, 150],
        lf11109: ['Tour d’habitation', 75000, 20000, 25000, 109],
        lf11110: ['Laboratoire de biotechnologie', 150000, 30000, 15000, 112],
        lf11111: ['Metropolis', 80000, 35000, 60000, 150],
        lf11112: ['Bouclier planétaire', 250000, 125000, 125000, 120],
        lf12101: ['Enclave stoïque', 9, 3, 0, 120],
        lf12102: ['Culture du cristal', 7, 2, 0, 120],
        lf12103: ['Centre technologique runique', 40000, 10000, 15000, 130],
        lf12104: ['Forge runique', 5000, 3800, 1000, 170],
        lf12105: ['Orictorium', 50000, 40000, 50000, 165],
        lf12106: ['Fusion magmatique', 10000, 8000, 1000, 140],
        lf12107: ['Chambre de disruption', 20000, 15000, 10000, 120],
        lf12108: ['Monument rocheux', 50000, 35000, 15000, 150],
        lf12109: ['Raffinerie de cristaux', 85000, 44000, 25000, 140],
        lf12110: ['Syntoniseur de deutérium', 120000, 50000, 20000, 140],
        lf12111: ['Centre de recherche sur les minéraux', 250000, 150000, 100000, 180],
        lf12112: ['Usine de traitement à haut rendement', 250000, 125000, 125000, 150],
        lf13101: ['Chaîne de production', 6, 2, 0, 121],
        lf13102: ['Usine de fusion de cellules', 5, 2, 0, 118],
        lf13103: ['Centre de recherche en robotique', 30000, 20000, 10000, 130],
        lf13104: ['Réseau d’actualisation', 5000, 3800, 1000, 180],
        lf13105: ['Centre d’informatique quantique', 50000, 40000, 50000, 180],
        lf13106: ['Centre d’assemblage automatisé', 7500, 7000, 1000, 130],
        lf13107: ['Transformateur hyperpuissant', 35000, 15000, 10000, 150],
        lf13108: ['Chaîne de production de micropuces', 50000, 20000, 30000, 107],
        lf13109: ['Atelier de montage', 100000, 10000, 3000, 114],
        lf13110: ['Synthétiseur à haut rendement', 100000, 40000, 20000, 150],
        lf13111: ['Production de masse de puces', 55000, 50000, 30000, 150],
        lf13112: ['Nanorobots réparateurs', 250000, 125000, 125000, 140],
        lf14101: ['Refugium', 4, 3, 0, 121],
        lf14102: ['Condensateur d’antimatière', 6, 3, 0, 120],
        lf14103: ['Salle à vortex', 20000, 20000, 30000, 130],
        lf14104: ['Maison du savoir', 7500, 5000, 800, 180],
        lf14105: ['Forum de la transcendance', 60000, 30000, 50000, 180],
        lf14106: ['Convecteur d’antimatière', 8500, 5000, 3000, 125],
        lf14107: ['Laboratoire de clonage', 15000, 15000, 5000, 120],
        lf14108: ['Accélérateur par chrysalide', 75000, 25000, 30000, 105],
        lf14109: ['Biomodificateur', 87500, 25000, 30000, 120],
        lf14110: ['Modulateur psionique', 150000, 30000, 30000, 150],
        lf14111: ['Hangar de construction de vaisseau', 75000, 50000, 55000, 120],
        lf14112: ['Supraréfracteur', 500000, 250000, 250000, 140],
    };
    const PLAN_TECH = {
        metal: 1, crystal: 2, deuterium: 3, solar: 4, fusion: 12,
        metalStorage: 22, crystalStorage: 23, deuteriumStorage: 24,
        robotics: 14, nanite: 15, shipyard: 21, laboratory: 31, depot: 34, terraformer: 33, dock: 36,
    };
    const PLAN_RACES = ['Classiques', 'Humains', 'Roctas', 'Mécas', 'Kaelesh'];
    const PLAN_FRESH_MS = 15 * 60 * 1000;
    const planRace = key => key.startsWith('lf') ? Number(key[3]) : 0;
    const planTech = key => PLAN_TECH[key] ?? Number(key.slice(2));
    const HIDE_CATEGORIES = {
        buildings: 'Bâtiments', science: 'Recherches',
        lifeBuildings: 'Bâtiments FDV', lifeScience: 'Recherches FDV',
    };
    // Métal, cristal, deutérium, progression en centièmes. Noms lus dans le jeu.
    const HIDE_RESEARCH = {
        106: [200, 1000, 200, 200],
        108: [0, 400, 600, 200],
        109: [800, 200, 0, 200],
        110: [200, 600, 0, 200],
        111: [1000, 0, 0, 200],
        113: [0, 800, 400, 200],
        114: [0, 4000, 2000, 200],
        115: [400, 0, 600, 200],
        117: [2000, 4000, 600, 200],
        118: [10000, 20000, 6000, 200],
        120: [200, 100, 0, 200],
        121: [1000, 300, 100, 200],
        122: [2000, 4000, 1000, 200],
        123: [240000, 400000, 160000, 200],
        124: [4000, 8000, 4000, 175],
        11201: [5000, 2500, 500, 130],
        11202: [7000, 10000, 5000, 150],
        11203: [15000, 10000, 5000, 130],
        11204: [20000, 15000, 7500, 130],
        11205: [25000, 20000, 10000, 140],
        11206: [35000, 25000, 15000, 150],
        11207: [70000, 40000, 20000, 130],
        11208: [80000, 50000, 20000, 150],
        11209: [320000, 240000, 100000, 150],
        11210: [320000, 240000, 100000, 150],
        11211: [120000, 30000, 25000, 150],
        11212: [100000, 40000, 30000, 130],
        11213: [200000, 100000, 100000, 130],
        11214: [160000, 120000, 50000, 150],
        11215: [160000, 120000, 50000, 150],
        11216: [320000, 240000, 100000, 150],
        11217: [300000, 180000, 120000, 150],
        11218: [500000, 300000, 200000, 130],
        12201: [10000, 6000, 1000, 150],
        12202: [7500, 12500, 5000, 150],
        12203: [15000, 10000, 5000, 150],
        12204: [20000, 15000, 7500, 130],
        12205: [25000, 20000, 10000, 150],
        12206: [50000, 50000, 20000, 150],
        12207: [70000, 40000, 20000, 150],
        12208: [160000, 120000, 50000, 150],
        12209: [75000, 55000, 25000, 150],
        12210: [85000, 40000, 35000, 150],
        12211: [120000, 30000, 25000, 150],
        12212: [100000, 40000, 30000, 150],
        12213: [200000, 100000, 100000, 120],
        12214: [220000, 110000, 110000, 130],
        12215: [240000, 120000, 120000, 130],
        12216: [250000, 250000, 250000, 140],
        12217: [500000, 300000, 200000, 150],
        12218: [300000, 180000, 120000, 170],
        13201: [10000, 6000, 1000, 150],
        13202: [7500, 12500, 5000, 130],
        13203: [15000, 10000, 5000, 150],
        13204: [20000, 15000, 7500, 130],
        13205: [160000, 120000, 50000, 150],
        13206: [50000, 50000, 20000, 150],
        13207: [70000, 40000, 20000, 130],
        13208: [160000, 120000, 50000, 150],
        13209: [160000, 120000, 50000, 150],
        13210: [85000, 40000, 35000, 120],
        13211: [120000, 30000, 25000, 130],
        13212: [160000, 120000, 50000, 150],
        13213: [200000, 100000, 100000, 150],
        13214: [160000, 120000, 50000, 150],
        13215: [320000, 240000, 100000, 150],
        13216: [320000, 240000, 100000, 150],
        13217: [500000, 300000, 200000, 150],
        13218: [300000, 180000, 120000, 170],
        14201: [10000, 6000, 1000, 150],
        14202: [7500, 12500, 5000, 150],
        14203: [15000, 10000, 5000, 150],
        14204: [20000, 15000, 7500, 150],
        14205: [25000, 20000, 10000, 150],
        14206: [50000, 50000, 20000, 130],
        14207: [70000, 40000, 20000, 150],
        14208: [80000, 50000, 20000, 120],
        14209: [320000, 240000, 100000, 150],
        14210: [85000, 40000, 35000, 120],
        14211: [120000, 30000, 25000, 150],
        14212: [100000, 40000, 30000, 150],
        14213: [200000, 100000, 100000, 150],
        14214: [160000, 120000, 50000, 150],
        14215: [240000, 120000, 120000, 150],
        14216: [320000, 240000, 100000, 150],
        14217: [500000, 300000, 200000, 150],
        14218: [300000, 180000, 120000, 170],
    };

    const POST_ACTION_DELAY_MIN_MS = 700;
    const POST_ACTION_DELAY_MAX_MS = 1700;
    const LIFEFORM_DELAY_MIN_MS = POST_ACTION_DELAY_MIN_MS;
    const LIFEFORM_DELAY_MAX_MS = POST_ACTION_DELAY_MAX_MS;
    const IMPORT_DELAY_MIN_MS = POST_ACTION_DELAY_MIN_MS;
    const IMPORT_DELAY_MAX_MS = POST_ACTION_DELAY_MAX_MS;
    const CONSTRUCTION_DELAY_MIN_MS = POST_ACTION_DELAY_MIN_MS;
    const CONSTRUCTION_DELAY_MAX_MS = POST_ACTION_DELAY_MAX_MS;
    const GHOST_DELAY_MIN_MS = POST_ACTION_DELAY_MIN_MS;
    const GHOST_DELAY_MAX_MS = POST_ACTION_DELAY_MAX_MS;
    const GHOST_FINAL_DELAY_MIN_MS = 800;
    const GHOST_FINAL_DELAY_MAX_MS = 1200;
    const EXPEDITION_V2_DELAY_MIN_MS = POST_ACTION_DELAY_MIN_MS;
    const EXPEDITION_V2_DELAY_MAX_MS = POST_ACTION_DELAY_MAX_MS;
    const REPATRIATION_DELAY_MIN_MS = POST_ACTION_DELAY_MIN_MS;
    const REPATRIATION_DELAY_MAX_MS = POST_ACTION_DELAY_MAX_MS;
    const MAX_REPATRIATION_COMPLETION_DELAY_SECONDS = 86400;
    // Allongement propre à Mecha, en conservant le facteur global des actions.
    const MECHA_DELAY_MIN_MS = POST_ACTION_DELAY_MIN_MS * 1.3;
    const MECHA_DELAY_MAX_MS = POST_ACTION_DELAY_MAX_MS * 1.3;
    const ATTACK_DELAY_MIN_MS = POST_ACTION_DELAY_MIN_MS;
    const ATTACK_DELAY_MAX_MS = POST_ACTION_DELAY_MAX_MS;
    const ATTACK_RANDOM_DELAY_FACTOR = 0.6;
    const ATTACK_NEW_TARGET_ORIGIN = 'https://s287-fr.ogame.gameforge.com';
    const EXPEDITION_V2_LAUNCH_DELAY_MIN_MS = 800;
    const EXPEDITION_V2_LAUNCH_DELAY_MAX_MS = 1400;
    const EXPEDITION_SLOTS_SELECTOR = '#slots > div:nth-child(2) > span';
    const ATTACK_FLEET_SLOTS_SELECTOR =
        '#slots span.tooltip.advice[data-tooltip-title*="slots de flotte utilisés"]';
    const LIFEFORM_DISCOVER_SELECTOR = '#discoverSystemBtn';
    const LIFEFORM_SLOT_USED_SELECTOR = '#slots #slotUsed';
    const LIFEFORM_SLOT_VALUE_SELECTOR = '#slots #slotValue';
    const LIFEFORM_MAX_STALLED_ROUNDS = 3;
    const LIFEFORM_MAX_ROUNDS = 100;
    const LIFEFORM_DIRECTIONS = {
        next: '#galaxyHeader > form > span.galaxy_icons.next.ipiHintable',
        prev: '#galaxyHeader > form > span.galaxy_icons.prev.ipiHintable',
    };
    const EXPEDITION_V2_TEMPLATE_TRIGGER_SELECTOR =
        '#galaxyExpeditionFleetTemplateContainer > span > a';
    const EXPEDITION_TEMPLATE_SELECT = '#expeditionFleetTemplateSelect';
    const EXPEDITION_TEMPLATE_CONTAINER = '#galaxyExpeditionFleetTemplateContainer';
    const EXPEDITION_DEFAULT_NAME = 'EXPE';
    const EXPEDITION_V2_BUTTON_SELECTOR = '#sendExpeditionFleetTemplateFleet';
    const EXPEDITION_V2_MAX_LAUNCHES = 100;
    const IMPORT_MAX_SELECTOR =
        '#div_importexport > div.content > div.right_box > div.right_content > div.payment > div > table > tbody > tr:nth-child(5) > td:nth-child(5) > a';
    const IMPORT_PAY_SELECTOR =
        '#div_importexport > div.content > div.right_box > div.right_content > div.payment > a';
    const IMPORT_TAKE_SELECTOR =
        '#div_importexport > div.content > div.right_box > div.right_content > div.bargain_overlay > a.bargain.import_bargain.take';
    const CONSTRUCTION_TRANSPORTER_SELECTOR =
        '#civil > li.technology.transporterSmall.interactive.hasDetails.tooltip.hideTooltipOnMouseenter.js_hideTipOnMobile.ipiHintable > input[type="text"]';
    const CONSTRUCTION_LARGE_TRANSPORTER_SELECTOR =
        '#civil > li.technology.transporterLarge.interactive.hasDetails.tooltip.hideTooltipOnMouseenter.js_hideTipOnMobile.ipiHintable > input[type="text"]';
    const CONSTRUCTION_SMALL_TRANSPORTER_CAPACITY = 9000;
    const CONSTRUCTION_LARGE_TRANSPORTER_CAPACITY = 52371;
    const CONSTRUCTION_RESOURCE_SELECTORS = {
        r1: '#metal',
        r2: '#crystal',
        r3: '#deuterium',
    };
    const CONSTRUCTION_CONTINUE_SELECTOR = '#continueToFleet2 > span';
    const CONSTRUCTION_SEND_SELECTOR = '#sendFleet > span';
    const FLEET_SENT_MESSAGE = /flotte (?:a (?:bien )?été |est )?(?:envoyée|expédiée)|envoi de la flotte (?:réussi|confirmé)/iu;
    const GHOST_SEND_ALL_SELECTOR = '#sendall';
    const GHOST_CONTINUE_SELECTOR = '#continueToFleet2 > span';
    const GHOST_POSITION_SELECTOR = '#position';
    const GHOST_SYSTEM_SELECTOR = '#system';
    const GHOST_MISSION_SELECTOR = '#missionButton6';
    const GHOST_SPEED_SELECTOR = '#speedPercentage';
    const GHOST_RETURN_TIME_SELECTOR = '#returnTime';
    const GHOST_LOAD_ALL_RESOURCES_SELECTOR =
        '#allresources > img[data-ipi-highlight-step="ipiFleetCargoLoadAll"], ' +
        'img[data-ipi-highlight-step="ipiFleetCargoLoadAll"]';
    const GHOST_SEND_FLEET_SELECTOR = '#sendFleet';
    const GHOST_SYSTEM_SEARCH_MAX_ITERATIONS = 40;
    const REPATRIATION_SEND_ALL_SELECTOR = '#sendall';
    const REPATRIATION_CONTINUE_SELECTOR = '#continueToFleet2 > span';
    const REPATRIATION_MOON_SELECTOR = '#mbutton';
    const REPATRIATION_STATION_SELECTOR = '#missionButton4';
    const REPATRIATION_LOAD_ALL_SELECTOR =
        '#allresources > img[data-ipi-highlight-step="ipiFleetCargoLoadAll"]';
    const REPATRIATION_DEUTERIUM_SELECTOR = '#deuterium';
    const REPATRIATION_SEND_SELECTOR = '#sendFleet';
    const REPATRIATION_FLEET_FIELDS = [
        { name: 'deathstar', deduction: 1, label: 'deathstar' },
        { name: 'reaper', deduction: 1, label: 'reaper' },
        { name: 'explorer', deduction: 1, label: 'explorer' },
        { name: 'transporterSmall', deduction: 25000, label: 'transporterSmall' },
        { name: 'recycler', deduction: 1, label: 'recycler' },
        { name: 'espionageProbe', deduction: 1, label: 'espionageProbe' },
    ];
    const MECHA_BUILDINGS = [
        { technology: '11101', label: 'Secteur résidentiel' },
        { technology: '11102', label: 'Ferme biosphérique' },
        { technology: '11103', label: 'Centre de recherche' },
        { technology: '11104', label: 'Académie des sciences' },
        { technology: '11105', label: 'Centre de neurocalibrage' },
        { technology: '11107', label: 'Réserve alimentaire' },
        { technology: '11109', label: 'Tour d’habitation' },
        { technology: '11110', label: 'Laboratoire de biotechnologie' },
        { technology: '11111', label: 'Métropolis' },
    ];
    const MECHA_BUILDINGS_2 = [
        { technology: '11206', label: 'IA de recherche' },
        { technology: '14207', label: 'Neuro-interface' },
        { technology: '11211', label: 'Technologie de laboratoire améliorée' },
    ];
    const ATTACK_TRANSPORTER_SELECTOR = 'input[name="transporterSmall"]';
    const ATTACK_CONTINUE_SELECTOR = '#continueToFleet2 > span';
    const ATTACK_SEND_SELECTOR = '#sendFleet > span';
    const ATTACK_TRANSPORTER_COUNT = 1135;
    const ATTACK_SEND_RETRY_MS = 5000;
    const ATTACK_SEND_CHECK_MS = 3000;
    const FC_SHIPS = {
        transporterSmall: 'Petit transporteur', transporterLarge: 'Grand transporteur',
        explorer: 'Éclaireur', espionageProbe: 'Sonde d’espionnage',
        fighterLight: 'Chasseur léger', fighterHeavy: 'Chasseur lourd',
        cruiser: 'Croiseur', battleship: 'Vaisseau de bataille', interceptor: 'Traqueur',
        bomber: 'Bombardier', destroyer: 'Destructeur', deathstar: 'Étoile de la mort',
        reaper: 'Faucheur', recycler: 'Recycleur', colonyShip: 'Vaisseau de colonisation',
    };
    const FC_MISSIONS = { 1: 'Attaquer', 3: 'Transporter', 4: 'Stationner', 6: 'Espionner', 8: 'Recycler', 15: 'Expédition' };
    const FC_RESOURCES = { metal: 'Métal', crystal: 'Cristal', deuterium: 'Deutérium' };
    const FC_TYPES = { 1: 'Planète', 2: 'Débris', 3: 'Lune' };
    const FC_TAB_KEY = 'secretFleetCenterV1';

    class ElementNotFoundError extends Error {
        constructor(selector, timeoutMs) {
            super(`Élément introuvable après ${timeoutMs} ms : ${selector}`);
            this.name = 'ElementNotFoundError';
            this.selector = selector;
        }
    }

    // Cette série sera exécutée, dans le même ordre, pour chacun des liens.
    // Elle sera complétée lorsque les boutons et les pages auront été identifiés.
    // Formats déjà pris en charge par le moteur :
    // { type: 'click', selector: '...', waitAfter: 'page' }
    // { type: 'waitFor', selector: '...' }
    // { type: 'setValue', selector: '...', value: '...' }
    // { type: 'waitPage' }
    // { type: 'delay', ms: 500 }
    // { type: 'pause', message: '...' }
    const ACTION_STEPS_1 = [
        {
            name: 'Sélectionner transporterLarge',
            type: 'click',
            selector: '#civil > li.technology.transporterLarge.interactive > span.icon.transporterLarge',
        },
        {
            name: 'Continuer vers la page suivante',
            type: 'click',
            selector: '#continueToFleet2 > span',
            waitAfter: 'page',
            timeoutMs: PAGE_TIMEOUT_MS,
        },
        {
            name: 'Sélectionner toutes les ressources',
            type: 'click',
            selector: '#allresources > img',
        },
        {
            name: 'Envoyer la flotte',
            type: 'click',
            selector: '#sendFleet',
            randomDelayBefore: {
                minMs: 100,
                maxMs: 1700,
            },
            clickCount: 2,
            clickIntervalMs: 500,
            waitAfter: 'page',
            timeoutMs: PAGE_TIMEOUT_MS,
        },
    ];

    const ACTION_STEPS_2 = [
        {
            name: 'Saisir 1 reaper',
            type: 'setValue',
            selector: '#military input[name="reaper"]',
            value: '1',
        },
        {
            name: 'Saisir 1 explorer',
            type: 'setValue',
            selector: '#military input[name="explorer"]',
            value: '1',
        },
        {
            name: 'Saisir le nombre de petites voitures',
            type: 'setValue',
            selector: '#civil input[name="transporterSmall"]',
            configValue: 'smallVehicleCount',
            defaultValue: '6400',
        },
        {
            name: 'Continuer vers la page suivante',
            type: 'click',
            selector: '#continueToFleet2 > span',
            randomDelayBefore: {
                minMs: 100,
                maxMs: 2000,
            },
            waitAfter: 'page',
            timeoutMs: PAGE_TIMEOUT_MS,
        },
        {
            name: 'Envoyer la flotte',
            type: 'click',
            selector: '#sendFleet > span',
            clickCount: 2,
            clickIntervalMs: 1000,
            waitAfter: 'page',
            timeoutMs: PAGE_TIMEOUT_MS,
        },
    ];

    let uiPromise;
    let uiHost = null;
    let uiRestoreInProgress = false;

    registerMenuCommandSafely('Configurer Ressources', () => {
        void openControlPanel(1);
    });
    registerMenuCommandSafely('Configurer Forme de vie', () => {
        void openControlPanel(4);
    });
    registerMenuCommandSafely('Configurer Import', () => {
        void openControlPanel(6);
    });
    registerMenuCommandSafely('Configurer Constructions', () => {
        void openControlPanel(7);
    });
    registerMenuCommandSafely('Configurer Ghost', () => {
        void openControlPanel(8);
    });
    registerMenuCommandSafely('Configurer Expédition V2', () => {
        void openControlPanel(9);
    });
    registerMenuCommandSafely('Configurer Rappatriement', () => {
        void openControlPanel(11);
    });
    registerMenuCommandSafely('Configurer Attaques', () => {
        void openControlPanel(13);
    });
    registerMenuCommandSafely('Configurer Switch FDV', () => {
        void openControlPanel(15);
    });
    registerMenuCommandSafely('Arrêter la boucle', () => {
        void stopAutomation('Arrêt demandé depuis le menu Tampermonkey.');
    });

    void boot().catch(showStartupError);

    function registerMenuCommandSafely(label, callback) {
        if (typeof GM_registerMenuCommand !== 'function') return;
        try {
            GM_registerMenuCommand(label, callback);
        } catch (error) {
            console.warn(`[Projet secret] Commande de menu indisponible : ${label}`, error);
        }
    }

    function showStartupError(error) {
        console.error('[Projet secret] Erreur de démarrage', error);

        const display = () => {
            if (!document.documentElement) return;
            const previous = document.getElementById('secret-multi-link-startup-error');
            if (previous) previous.remove();

            const message = document.createElement('button');
            message.id = 'secret-multi-link-startup-error';
            message.type = 'button';
            message.textContent = `Erreur Projet secret : ${error?.message || String(error)}`;
            message.title = 'Touchez pour fermer';
            message.style.cssText = [
                'all:initial',
                'position:fixed',
                'top:max(12px,env(safe-area-inset-top))',
                'left:12px',
                'right:12px',
                'z-index:2147483647',
                'display:block',
                'box-sizing:border-box',
                'padding:14px',
                'border:2px solid #fff',
                'border-radius:10px',
                'background:#b91c1c',
                'color:#fff',
                'font:700 15px/1.4 system-ui,sans-serif',
                'text-align:left',
                'box-shadow:0 6px 24px rgba(0,0,0,.4)',
            ].join(';');
            message.addEventListener('click', () => message.remove());
            document.documentElement.appendChild(message);
        };

        if (document.documentElement) {
            display();
        } else {
            document.addEventListener('DOMContentLoaded', display, { once: true });
        }
    }

    async function boot() {
        await waitForDocumentReady();
        const params = new URL(window.location.href).searchParams;
        const component = params.get('component') || params.get('page');
        if (component === 'lfbuildings') captureLifeformLevels();
        if (component === 'fleetdispatch' || document.querySelector('#speedPercentage')) {
            installMobileFleetSpeedSelector();
        }
        if (component === 'messages' || document.querySelector('#messagewrapper, #messagesContent, .message-item')) {
            installAttackReportControls();
        }
        const ui = await ensureUi();
        if (component === 'galaxy' || document.querySelector(EXPEDITION_TEMPLATE_SELECT)) {
            installExpeditionTemplateDiscovery();
        }
        ui.refresh();
        watchUiRemoval();
        await resumeAutomationForThisTab();
        await resumeQueuedActionSequence();
        await ui.restoreFleetCenter();
    }

    // Attendre uniquement les composants de la page courante. Une fois monté,
    // surveiller le remplacement de leurs parents sans observer toute la page.
    function watchGameArea(selector, attach) {
        let area = null;
        let cleanup;
        let timer;
        let deadline;
        const parents = new MutationObserver(() => {
            if (!area?.isConnected) restart();
        });
        function locate() {
            area = typeof selector === 'function' ? selector() : document.querySelector(selector);
            if (!area) {
                if (Date.now() < deadline) timer = window.setTimeout(locate, 250);
                return;
            }
            for (let parent = area.parentElement; parent; parent = parent.parentElement) {
                parents.observe(parent, { childList: true });
            }
            cleanup = attach(area);
        }
        function stop() {
            window.clearTimeout(timer);
            parents.disconnect();
            cleanup?.();
            cleanup = null;
            area = null;
        }
        function restart() {
            stop();
            deadline = Date.now() + ELEMENT_TIMEOUT_MS;
            locate();
        }
        window.addEventListener('pagehide', stop);
        window.addEventListener('pageshow', event => { if (event.persisted) restart(); });
        restart();
    }

    function isAttackReportOpenForRow(row, reportElement) {
        if (!row || !reportElement || !reportElement.getClientRects().length) return false;
        const rowRect = row.getBoundingClientRect();
        const reportRect = reportElement.getBoundingClientRect();
        const verticalGap = reportRect.top - rowRect.bottom;
        const overlapsHorizontally = reportRect.right > rowRect.left && reportRect.left < rowRect.right;

        // OGame renders the compact message row and its expanded spy-report body
        // in separate DOM branches. Associate them by their on-screen adjacency,
        // not by a shared .message-item ancestor (which may not exist).
        return reportRect.height >= 60 && reportRect.width >= 2 && overlapsHorizontally &&
            verticalGap >= -30 && verticalGap <= 140;
    }

    function installAttackReportControls() {
        watchGameArea(() => document.querySelector('#messagewrapper, #messagesContent, #messagescomponent, #messages, #messageContent, .messagesHolder') ||
            document.querySelector('.message-item')?.parentElement ||
            document.querySelector('#inhalt .content, #inhalt'), attachAttackReportControls);
    }

    function attachAttackReportControls(area) {
        const highlightStyleId = 'secret-attack-target-row-style';
        if (!document.getElementById(highlightStyleId)) {
            const style = document.createElement('style');
            style.id = highlightStyleId;
            style.textContent = `
                .secret-attack-row-targeted {
                    background:linear-gradient(90deg,rgba(22,101,52,.38),rgba(20,83,45,.2)) !important;
                    box-shadow:inset 4px 0 0 rgba(74,222,128,.95),inset 0 0 0 1px rgba(74,222,128,.18) !important;
                    transition:background .16s ease;
                }
                .secret-attack-row-targeted > * {
                    background-color:rgba(34,197,94,.10) !important;
                }
            `;
            (document.head || document.documentElement).appendChild(style);
        }
        const matchesOutboundSpyReport = (text) => {
            return /rapport\s+d[\s'’`]?espionnage/i.test(text) &&
                /\bjoueur\s*:/i.test(text) &&
                /\bressources\s*:/i.test(text) &&
                /\bactivit[ée]\s*:/i.test(text) &&
                !/flotte\s+étrangère.{0,160}repérée\s+à\s+proximité\s+de\s+votre\s+planète/i.test(text);
        };

        const isExpandedReportVisible = (element) => {
            if (!element.getClientRects().length) return false;
            const rect = element.getBoundingClientRect();
            // La ligne compacte fait généralement moins de 60 px ; un rapport
            // réellement déplié contient le détail et occupe nettement plus.
            if (rect.width < 2 || rect.height < 60) return false;

            let visibleTop = rect.top;
            let visibleBottom = rect.bottom;
            let visibleLeft = rect.left;
            let visibleRight = rect.right;
            for (let current = element; current && current !== area; current = current.parentElement) {
                const style = window.getComputedStyle(current);
                if (style.display === 'none' || style.visibility === 'hidden' ||
                    Number(style.opacity) === 0) return false;

                if (current === element) continue;
                const clipsX = /^(?:hidden|clip|auto|scroll)$/.test(style.overflowX || style.overflow || '');
                const clipsY = /^(?:hidden|clip|auto|scroll)$/.test(style.overflowY || style.overflow || '');
                if (!clipsX && !clipsY) continue;
                const clip = current.getBoundingClientRect();
                if (clipsX) {
                    visibleLeft = Math.max(visibleLeft, clip.left);
                    visibleRight = Math.min(visibleRight, clip.right);
                }
                if (clipsY) {
                    visibleTop = Math.max(visibleTop, clip.top);
                    visibleBottom = Math.min(visibleBottom, clip.bottom);
                }
                if (visibleRight - visibleLeft < 2 || visibleBottom - visibleTop < 60) return false;
            }
            return visibleRight - visibleLeft >= 2 && visibleBottom - visibleTop >= 60;
        };

        const findOutboundSpyReports = () => {
            const candidates = [];
            for (const element of area.querySelectorAll('div, section, article, li')) {
                // Le rapport replié peut conserver une boîte et du texte dans le DOM.
                // Vérifier aussi le clipping des parents avant de le considérer ouvert.
                if (!/espionnage/i.test(element.textContent || '') || !isExpandedReportVisible(element)) continue;
                const text = String(element.innerText || element.textContent || '').trim();
                if (text.length < 80 || text.length > 18000 || !matchesOutboundSpyReport(text)) continue;
                const coordinates = getAttackCoordinatesFromReport(element);
                if (coordinates) candidates.push({ element, coordinates, textLength: text.length });
            }

            // Ne garder que le plus petit bloc complet par rapport : les parents
            // de la messagerie contiennent le texte de plusieurs rapports.
            return candidates.filter((candidate) => !candidates.some((other) => {
                if (candidate === other || !candidate.element.contains(other.element)) return false;
                return other.textLength <= candidate.textLength;
            }));
        };

        const getConfiguredAttackKeys = () => new Set(
            getStoredConfig(13).links
                .map((url) => getAttackCoordinateKey(parseAttackCoordinatesFromUrl(url)))
                .filter(Boolean)
        );

        const getAttackButtonStyle = (kind, isConfigured) => {
            const compact = kind === 'row';
            const color = compact && isConfigured
                ? { foreground: '#bbf7d0', border: 'rgba(134,239,172,.66)', background: 'rgba(34,197,94,.2)' }
                : isConfigured
                ? { foreground: '#fecaca', border: 'rgba(252,165,165,.58)', background: 'rgba(239,68,68,.19)' }
                : { foreground: '#bbf7d0', border: 'rgba(134,239,172,.58)', background: 'rgba(34,197,94,.17)' };
            return [
                'all:unset', 'box-sizing:border-box', 'display:inline-flex',
                'align-items:center', 'justify-content:center', 'flex:0 0 auto',
                'position:relative', 'z-index:4', 'visibility:visible', 'opacity:1',
                compact ? 'width:21px' : 'min-width:25px',
                compact ? 'height:21px' : 'min-height:25px',
                compact ? 'margin:0 6px 0 2px' : 'margin:8px 0 2px',
                compact ? 'padding:0' : 'padding:3px 8px',
                `border:1px solid ${color.border}`,
                compact ? 'border-radius:7px' : 'border-radius:9px',
                `background:${color.background}`,
                `color:${color.foreground}`,
                'font:700 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif',
                'text-align:center', 'vertical-align:middle',
                compact ? '' : 'letter-spacing:.01em',
                compact ? 'cursor:pointer' : 'cursor:pointer',
                'box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 2px 7px rgba(3,12,22,.16)',
                'backdrop-filter:blur(8px) saturate(125%)',
                '-webkit-backdrop-filter:blur(8px) saturate(125%)',
            ].filter(Boolean).join(';');
        };

        const createAttackControl = (kind, coordinateKey, isConfigured) => {
            const isPassiveRowCheck = kind === 'row' && isConfigured;
            const control = document.createElement(isPassiveRowCheck ? 'span' : 'button');
            if (!isPassiveRowCheck) control.type = 'button';
            control.className = kind === 'row'
                ? 'secret-attack-row-toggle'
                : 'secret-attack-report-toggle';
            control.dataset.coordinates = coordinateKey;
            control.textContent = kind === 'row'
                ? (isConfigured ? '✓' : '+')
                : (isConfigured ? '−' : '+');
            control.style.cssText = getAttackButtonStyle(kind, isConfigured);
            const coordinatesLabel = coordinateKey.replace(/:/g, ' : ');
            control.title = kind === 'row'
                ? isConfigured
                    ? `Vu — ${coordinatesLabel} est déjà dans Attaques.`
                    : `Ajouter ${coordinatesLabel} à la liste Attaques.`
                : isConfigured
                    ? `Retirer ${coordinatesLabel} de la liste Attaques.`
                    : `Ajouter ${coordinatesLabel} à la liste Attaques.`;
            control.setAttribute('aria-label', control.title);
            if (isPassiveRowCheck) {
                control.setAttribute('role', 'img');
                control.style.pointerEvents = 'none';
                return control;
            }

            control.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                try {
                    const [galaxy, system, position] = control.dataset.coordinates.split(':').map(Number);
                    if (kind === 'row') {
                    const added = addAttackReportTarget({ galaxy, system, position });
                        if (!added) {
                            control.title = `Déjà dans Attaques : ${coordinatesLabel}. Aucun doublon ajouté.`;
                            control.setAttribute('aria-label', control.title);
                        }
                    } else {
                        toggleAttackReportTarget({ galaxy, system, position });
                    }
                } catch (error) {
                    control.title = error instanceof Error ? error.message : String(error);
                    control.setAttribute('aria-label', control.title);
                }
            });
            return control;
        };

        const findRowSender = (row) => {
            const header = row.querySelector('.message-head') || row;
            const preferred = header.querySelector(
                '.msg-player-status, .message-sender, .sender, [class*="sender"], a[href*="statistics"]'
            );
            if (preferred) return preferred;

            const likelyName = [...header.querySelectorAll('a, span, strong')].find((element) => {
                const text = String(element.innerText || element.textContent || '').trim();
                return text.length > 1 && text.length < 40 &&
                    /[\p{L}]/u.test(text) &&
                    !/\d+\s*(?:h|j|d|sec|min(?:ute)?s?)\b/i.test(text) &&
                    !/\d\s*:\s*\d/.test(text) &&
                    !/^(?:supprimer|effacer|delete|remove)$/i.test(text);
            });
            if (likelyName) return likelyName;

            const walker = document.createTreeWalker(header, NodeFilter.SHOW_TEXT);
            let textNode;
            while ((textNode = walker.nextNode())) {
                const text = String(textNode.nodeValue || '').trim();
                if (text.length > 1 && text.length < 40 && /[\p{L}]/u.test(text) &&
                    !/\d+\s*(?:h|j|d|sec|min(?:ute)?s?)\b/i.test(text) &&
                    !/\d\s*:\s*\d/.test(text)) {
                    return textNode.parentElement;
                }
            }
            return null;
        };

        const isOutboundAttackSummary = (value) => {
            const text = String(value || '').trim();
            if (!text || text.length > 280 ||
                /flotte\s+étrangère.{0,160}repérée\s+à\s+proximité\s+de\s+votre\s+planète/i.test(text)) {
                return false;
            }
            const hasCoordinates = /\[\s*\d{1,2}\s*:\s*\d{1,3}\s*:\s*\d{1,2}\s*\]/.test(text);
            const hasResourceTotal = /\b\d+(?:[.,]\d+)?\s*[KMB]\b|\b\d{1,3}(?:[.,]\d{3})+\b/i.test(text);
            const hasActivityColumn = /(?:>\s*)?\d+(?:[.,]\d+)?\s*(?:min(?:ute)?s?)\b/i.test(text);
            return hasCoordinates && hasResourceTotal && hasActivityColumn;
        };

        const findAttackSummaryRows = () => {
            const rows = [];
            const seenRows = new Set();
            const walker = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
            let textNode;
            while ((textNode = walker.nextNode())) {
                if (!/\[\s*\d{1,2}\s*:\s*\d{1,3}\s*:\s*\d{1,2}\s*\]/.test(textNode.nodeValue || '') ||
                    !textNode.parentElement?.getClientRects().length) continue;

                let summary = null;
                let current = textNode.parentElement;
                for (let depth = 0; current && current !== area && depth < 14; depth += 1) {
                    const text = String(current.innerText || current.textContent || '').trim();
                    if (isOutboundAttackSummary(text)) {
                        summary = current;
                        break;
                    }
                    current = current.parentElement;
                }
                if (!summary) continue;

                // Grow from the smallest summary block to the visible full-width row,
                // but stop before the expanded report body or a containing message list.
                let row = summary;
                for (let depth = 0; depth < 6; depth += 1) {
                    const parent = row.parentElement;
                    if (!parent || parent === area) break;
                    const parentText = String(parent.innerText || parent.textContent || '').trim();
                    const parentRect = parent.getBoundingClientRect();
                    if (!isOutboundAttackSummary(parentText) || parentRect.height > 100) break;
                    row = parent;
                }

                const coordinates = getAttackCoordinatesFromReport(row);
                const key = getAttackCoordinateKey(coordinates);
                if (!key || seenRows.has(row)) continue;
                seenRows.add(row);
                rows.push({ row, coordinates, coordinateKey: key });
            }
            return rows;
        };

        const syncReportButtons = (reports, configuredKeys) => {
            const activeButtons = new Set();
            for (const report of reports) {
                const coordinateKey = getAttackCoordinateKey(report.coordinates);
                if (!coordinateKey) continue;
                const isConfigured = configuredKeys.has(coordinateKey);
                const label = isConfigured ? '−' : '+';
                let button = [...report.element.querySelectorAll('.secret-attack-report-toggle')]
                    .find(existing => existing.dataset.coordinates === coordinateKey && existing.textContent === label);
                if (!button) button = createAttackControl('report', coordinateKey, isConfigured);
                if (button.parentElement !== report.element) report.element.appendChild(button);
                activeButtons.add(button);
            }
            for (const stale of area.querySelectorAll('.secret-attack-report-toggle')) {
                if (!activeButtons.has(stale)) stale.remove();
            }
        };

        const syncRowButtons = (reports, configuredKeys) => {
            const activeButtons = new Set();
            const activeRows = new Set();
            for (const summary of findAttackSummaryRows()) {
                const { row, coordinates, coordinateKey } = summary;
                const isConfigured = configuredKeys.has(coordinateKey);
                if (row.classList.contains('secret-attack-row-targeted') !== isConfigured) {
                    row.classList.toggle('secret-attack-row-targeted', isConfigured);
                }
                if (isConfigured) activeRows.add(row);

                const isOpen = reports.some((report) => {
                    if (getAttackCoordinateKey(report.coordinates) !== coordinateKey) return false;
                    return isAttackReportOpenForRow(row, report.element);
                });
                if (isOpen) {
                    row.querySelectorAll('.secret-attack-row-toggle').forEach((control) => control.remove());
                    continue;
                }

                const isPassiveRowCheck = isConfigured;
                let control = [...row.querySelectorAll('.secret-attack-row-toggle')]
                    .find((existing) => existing.dataset.coordinates === coordinateKey &&
                        (existing.tagName === 'SPAN') === isPassiveRowCheck);
                if (!control) {
                    row.querySelectorAll('.secret-attack-row-toggle').forEach((existing) => existing.remove());
                    control = createAttackControl('row', coordinateKey, isConfigured);
                }
                const header = row.querySelector('.message-head') || row;
                const deleteControl = header.querySelector(
                    '.message-delete, .delete, [class*="delete"], [aria-label*="supprimer" i], [title*="supprimer" i]'
                );
                if (deleteControl?.parentElement) {
                    // La ligne compacte doit afficher l'icône immédiatement après
                    // Supprimer et avant le pseudo (la coche reste non cliquable).
                    const next = deleteControl.nextSibling;
                    if (control.parentElement !== deleteControl.parentElement || control.previousSibling !== deleteControl) {
                        deleteControl.parentElement.insertBefore(control, next);
                    }
                } else {
                    const sender = findRowSender(row);
                    if (sender?.parentElement) {
                        if (control.parentElement !== sender.parentElement || control.nextElementSibling !== sender) {
                            sender.parentElement.insertBefore(control, sender);
                        }
                    } else {
                        const leftHeader = header.querySelector('.head-left') || header;
                        if (control.parentElement !== leftHeader) leftHeader.insertBefore(control, leftHeader.firstChild);
                    }
                }
                activeButtons.add(control);
            }
            for (const stale of area.querySelectorAll('.secret-attack-row-toggle')) {
                if (!activeButtons.has(stale)) stale.remove();
            }
            for (const highlighted of area.querySelectorAll('.secret-attack-row-targeted')) {
                if (!activeRows.has(highlighted)) highlighted.classList.remove('secret-attack-row-targeted');
            }
        };

        let refreshTimer = 0;
        let configuredKeys = getConfiguredAttackKeys();
        const observer = new MutationObserver(schedule);
        function schedule() {
            if (refreshTimer) return;
            refreshTimer = window.setTimeout(sync, 100);
        }
        function sync() {
            window.clearTimeout(refreshTimer);
            refreshTimer = 0;
            if (!area.isConnected) return;
            // Les ajouts, retraits et surlignages du script ne relancent pas le scan.
            observer.disconnect();
            try {
                const reports = findOutboundSpyReports();
                syncReportButtons(reports, configuredKeys);
                syncRowButtons(reports, configuredKeys);
            } finally {
                observer.observe(area, {
                    childList: true, subtree: true, characterData: true, attributes: true,
                    attributeFilter: ['class', 'aria-expanded', 'hidden', 'style'],
                });
            }
        }
        attackReportButtonsRefresh = () => {
            configuredKeys = getConfiguredAttackKeys();
            sync();
        };
        area.addEventListener('transitionend', schedule, true);
        area.addEventListener('animationend', schedule, true);
        sync();
        return () => {
            observer.disconnect();
            window.clearTimeout(refreshTimer);
            area.removeEventListener('transitionend', schedule, true);
            area.removeEventListener('animationend', schedule, true);
            attackReportButtonsRefresh = null;
        };
    }

    function getAttackCoordinatesFromReport(reportNode) {
        const reportText = String(reportNode?.innerText || reportNode?.textContent || '');
        const textMatch = /(?:\[|\()\s*(\d{1,2})\s*:\s*(\d{1,3})\s*:\s*(\d{1,2})\s*(?:\]|\))/.exec(reportText) ||
            /(?:^|\s)(\d{1,2})\s*:\s*(\d{1,3})\s*:\s*(\d{1,2})(?:\s|$)/.exec(reportText);
        if (textMatch) {
            const coordinates = { galaxy: Number(textMatch[1]), system: Number(textMatch[2]), position: Number(textMatch[3]) };
            if (isValidAttackCoordinates(coordinates)) return coordinates;
        }
        for (const link of reportNode?.querySelectorAll('a[href]') || []) {
            const coordinates = parseAttackCoordinatesFromUrl(link.href);
            if (coordinates) return coordinates;
        }
        return null;
    }

    function addAttackReportTarget(coordinates) {
        const config = getStoredConfig(13);
        const targetKey = getAttackCoordinateKey(coordinates);
        if (!targetKey) throw new Error('Coordonnées invalides pour Attaques.');
        const alreadyConfigured = config.links.some((url) =>
            getAttackCoordinateKey(parseAttackCoordinatesFromUrl(url)) === targetKey
        );
        if (alreadyConfigured) return false;
        if (config.links.length >= getProfileLinkLimit(13)) {
            throw new Error('La liste Attaques contient déjà 200 coordonnées.');
        }
        const startCoordinatesKey = getAttackCoordinateKey(
            parseAttackCoordinatesFromUrl(config.startUrl)
        );
        if (startCoordinatesKey && startCoordinatesKey === targetKey) {
            throw new Error('La Page de départ fixe ne peut pas aussi être une coordonnée cible.');
        }
        const targetUrl = createAttackFleetDispatchUrl(coordinates, attackOrigin());
        saveConfig(13, {
            links: [...config.links, targetUrl],
            startUrl: config.startUrl,
            attackCounters: config.attackCounters,
        });
        return true;
    }

    function toggleAttackReportTarget(coordinates) {
        const config = getStoredConfig(13);
        const targetKey = getAttackCoordinateKey(coordinates);
        const alreadyConfigured = config.links.some((url) => getAttackCoordinateKey(parseAttackCoordinatesFromUrl(url)) === targetKey);
        if (!alreadyConfigured && config.links.length >= getProfileLinkLimit(13)) {
            throw new Error('La liste Attaques contient déjà 200 coordonnées.');
        }
        const targetUrl = createAttackFleetDispatchUrl(coordinates, attackOrigin());
        const startCoordinatesKey = getAttackCoordinateKey(
            parseAttackCoordinatesFromUrl(config.startUrl)
        );
        if (!alreadyConfigured && startCoordinatesKey && startCoordinatesKey === targetKey) {
            throw new Error('La Page de départ fixe ne peut pas aussi être une coordonnée cible.');
        }
        const links = alreadyConfigured
            ? config.links.filter((url) => getAttackCoordinateKey(parseAttackCoordinatesFromUrl(url)) !== targetKey)
            : [...config.links, targetUrl];
        saveConfig(13, { links, startUrl: config.startUrl, attackCounters: config.attackCounters });
    }

    function installMobileFleetSpeedSelector() {
        const hostId = 'secret-mobile-fleet-speed-selector';
        const mount = () => {
            const gameSlider = document.querySelector('#speedPercentage');
            const nativeSteps = gameSlider?.querySelector('.steps');
            if (!gameSlider || !nativeSteps) return;

            let host = document.getElementById(hostId);
            if (host?.isConnected && host.previousElementSibling === gameSlider) return;
            if (!gameSlider.dataset.secretFleetSpeedClickHandler) {
                gameSlider.addEventListener('click', (event) => {
                    const clickedStep = event.target.closest('.steps .step[data-step]');
                    if (!clickedStep || !gameSlider.contains(clickedStep)) return;
                    handleOgameFleetSpeedClick(gameSlider, clickedStep, host);
                }, true);
                gameSlider.dataset.secretFleetSpeedClickHandler = 'true';
            }
            if (!host) {
                host = document.createElement('div');
                host.id = hostId;
                host.style.cssText = [
                    'display:block',
                    'position:relative',
                    'z-index:1000',
                    'width:min(100%,420px)',
                    'margin:10px auto',
                ].join(';');
                const shadow = host.attachShadow({ mode: 'open' });
                shadow.innerHTML = `
                    <style>
                        :host { display:block; color-scheme:dark; }
                        * { box-sizing:border-box; }
                        .panel {
                            padding:10px 12px;
                            border:1px solid rgba(125,211,252,.38);
                            border-radius:12px;
                            background:linear-gradient(145deg,rgba(15,23,42,.97),rgba(30,41,59,.96));
                            color:#f8fafc;
                            box-shadow:0 8px 22px rgba(0,0,0,.28);
                            font:13px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;
                        }
                        .heading { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }
                        .title { font-weight:750; }
                        .current { color:#7dd3fc; font-weight:800; font-variant-numeric:tabular-nums; }
                        .choices { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:6px; }
                        button {
                            min-width:0; min-height:42px; padding:6px 3px;
                            border:1px solid rgba(148,163,184,.35); border-radius:8px;
                            background:rgba(51,65,85,.86); color:#e2e8f0;
                            font:700 12px/1 system-ui,-apple-system,"Segoe UI",sans-serif;
                            touch-action:manipulation; -webkit-tap-highlight-color:transparent;
                        }
                        button[aria-pressed="true"] {
                            border-color:#38bdf8; background:linear-gradient(135deg,#0369a1,#2563eb);
                            color:#fff; box-shadow:0 0 0 1px rgba(56,189,248,.25);
                        }
                        button:focus-visible { outline:2px solid #bae6fd; outline-offset:2px; }
                        .status { min-height:17px; margin-top:7px; color:#cbd5e1; font-size:11px; }
                        .status.error { color:#fca5a5; }
                        @media (min-width:520px) { .choices { grid-template-columns:repeat(10,minmax(0,1fr)); } }
                    </style>
                    <section class="panel" aria-label="Sélecteur de vitesse de flotte">
                        <div class="heading"><span class="title">Vitesse de flotte</span><span class="current" aria-live="polite">—</span></div>
                        <div class="choices" role="group" aria-label="Choisir une vitesse de flotte"></div>
                        <div class="status" aria-live="polite">Touchez une vitesse pour l’appliquer.</div>
                    </section>
                `;
                const choices = shadow.querySelector('.choices');
                for (let step = 1; step <= 10; step += 1) {
                    const button = document.createElement('button');
                    button.type = 'button';
                    button.dataset.speedStep = String(step);
                    button.textContent = `${step * 10}%`;
                    button.setAttribute('aria-label', `Vitesse ${step * 10} %`);
                    button.setAttribute('aria-pressed', 'false');
                    choices.appendChild(button);
                }
                shadow.addEventListener('click', (event) => {
                    const button = event.target.closest('button[data-speed-step]');
                    if (!button) return;
                    applyMobileFleetSpeed(Number(button.dataset.speedStep), host);
                });
                gameSlider.insertAdjacentElement('afterend', host);
                gameSlider.addEventListener('click', () => {
                    window.setTimeout(() => syncMobileFleetSpeedSelector(host), 0);
                });
            } else if (host.previousElementSibling !== gameSlider) {
                gameSlider.insertAdjacentElement('afterend', host);
            }

            syncMobileFleetSpeedSelector(host);
        };

        watchGameArea('#speedPercentage', slider => {
            mount();
            const observer = new MutationObserver(mount);
            observer.observe(slider, { childList: true, subtree: true });
            observer.observe(slider.parentElement, { childList: true });
            return () => observer.disconnect();
        });
    }

    function applyMobileFleetSpeed(step, host) {
        const normalizedStep = Math.min(10, Math.max(1, Math.round(Number(step))));
        const gameSlider = document.querySelector('#speedPercentage');
        const nativeStep = gameSlider?.querySelector(`.steps .step[data-step="${normalizedStep}"]`);
        const dispatcher = unsafeWindow?.fleetDispatcher;

        if (!gameSlider || !nativeStep || !dispatcher) {
            updateMobileFleetSpeedStatus(host, 'Le sélecteur OGame n’est pas prêt. Réessayez dans un instant.', true);
            return;
        }

        try {
            // Déclenche le même clic que le sélecteur OGame, avec le correctif
            // mobile qui recalcule tous les champs de trajet et de consommation.
            host.dataset.speedClickSucceeded = 'false';
            gameSlider.dataset.secretFleetSpeedLastApplied = '';
            nativeStep.click();
            if (
                host.dataset.speedClickSucceeded !== 'true' ||
                Number(dispatcher.realSpeedPercent) !== normalizedStep ||
                Number(dispatcher.speedPercent) !== normalizedStep
            ) {
                throw new Error('Le contrôleur de flotte n’a pas confirmé la vitesse choisie.');
            }
            syncMobileFleetSpeedSelector(host, normalizedStep);
            updateMobileFleetSpeedStatus(host, `Vitesse appliquée : ${normalizedStep * 10} % · calcul de vol actualisé.`);
        } catch (error) {
            updateMobileFleetSpeedStatus(
                host,
                `OGame n’a pas recalculé la flotte à ${normalizedStep * 10} %. Réessayez ou utilisez son curseur.`,
                true
            );
            console.warn('[Projet secret] Impossible de régler la vitesse de flotte.', error);
        }
    }

    function handleOgameFleetSpeedClick(gameSlider, clickedStep, host) {
        const speed = Number(clickedStep.dataset.step);
        const dispatcher = unsafeWindow?.fleetDispatcher;
        if (!Number.isInteger(speed) || speed < 1 || speed > 10 || !dispatcher) return;

        try {
            const bar = gameSlider.querySelector('.bar');
            if (bar) bar.style.width = `${clickedStep.offsetLeft + clickedStep.offsetWidth}px`;
            gameSlider.querySelectorAll('.steps .step.selected').forEach((element) => {
                element.classList.remove('selected');
            });
            clickedStep.classList.add('selected');

            dispatcher.speedPercent = speed;
            dispatcher.realSpeedPercent = speed;
            dispatcher.setFleetPercent(dispatcher.speedPercent);
            gameSlider.percentageBarInstance?.setValue(dispatcher.realSpeedPercent);
            dispatcher.refresh();

            if (
                typeof dispatcher.getConsumption === 'function' &&
                typeof dispatcher.getDeuteriumOnPlanetWithoutConsumption === 'function' &&
                typeof dispatcher.selectMaxDeuterium === 'function' &&
                dispatcher.cargoDeuterium + dispatcher.getConsumption() >=
                    dispatcher.getDeuteriumOnPlanetWithoutConsumption()
            ) {
                dispatcher.cargoDeuterium = 0;
                dispatcher.selectMaxDeuterium();
                dispatcher.refresh();
            }

            dispatcher.focusSendFleet?.();
            gameSlider.dataset.secretFleetSpeedLastApplied = String(speed);
            if (host) host.dataset.speedClickSucceeded = 'true';
            syncMobileFleetSpeedSelector(host, speed);
            updateMobileFleetSpeedStatus(host, `Vitesse appliquée : ${speed * 10} % · calcul de vol actualisé.`);
        } catch (error) {
            if (host) host.dataset.speedClickSucceeded = 'false';
            updateMobileFleetSpeedStatus(host, 'Échec du recalcul OGame. Vérifiez les champs avant l’envoi.', true);
            console.warn('[Projet secret] OGame n’a pas recalculé les données de vol.', error);
        }
    }

    function syncMobileFleetSpeedSelector(host, forcedStep = null) {
        const gameSlider = document.querySelector('#speedPercentage');
        const dispatcher = unsafeWindow?.fleetDispatcher;
        const selectedNativeStep = gameSlider?.querySelector('.steps .step.selected')?.dataset.step;
        const value = Number(
            forcedStep || dispatcher?.realSpeedPercent || dispatcher?.speedPercent || selectedNativeStep || 10
        );
        if (!Number.isFinite(value) || value < 1 || value > 10) return;

        const shadow = host?.shadowRoot;
        if (!shadow) return;
        const current = shadow.querySelector('.current');
        const label = `${value * 10} %`;
        if (current.textContent !== label) current.textContent = label;
        shadow.querySelectorAll('button[data-speed-step]').forEach((button) => {
            const pressed = String(Number(button.dataset.speedStep) === value);
            if (button.getAttribute('aria-pressed') !== pressed) button.setAttribute('aria-pressed', pressed);
        });
    }

    function updateMobileFleetSpeedStatus(host, message, isError = false) {
        const status = host?.shadowRoot?.querySelector('.status');
        if (!status) return;
        if (status.textContent !== message) status.textContent = message;
        status.classList.toggle('error', Boolean(isError));
    }

    async function setOgameFleetSpeedPercent(speedPercent, runId) {
        const percent = Number(speedPercent);
        if (!Number.isInteger(percent) || percent < 10 || percent > 100 || percent % 10 !== 0) {
            throw new Error(`Vitesse OGame invalide pour Ghost : ${speedPercent} %.`);
        }
        const speedStep = percent / 10;
        const gameSlider = await waitForElement(GHOST_SPEED_SELECTOR, {
            timeoutMs: PAGE_TIMEOUT_MS,
            clickable: false,
        });
        const nativeStep = gameSlider.querySelector(
            `.steps .step[data-step="${speedStep}"]`
        );
        if (!nativeStep) {
            throw new Error(`Le palier ${percent} % est absent du sélecteur de vitesse OGame.`);
        }

        const deadline = Date.now() + ELEMENT_TIMEOUT_MS;
        while (!unsafeWindow?.fleetDispatcher && Date.now() < deadline) {
            if (!getActiveRun(runId)) return;
            await delay(75);
        }
        if (!getActiveRun(runId)) return;
        if (!unsafeWindow?.fleetDispatcher) {
            throw new Error('Le contrôleur de flotte OGame n’est pas prêt pour régler la vitesse Ghost.');
        }

        const host = document.getElementById('secret-mobile-fleet-speed-selector');
        gameSlider.dataset.secretFleetSpeedLastApplied = '';
        nativeStep.click();
        if (gameSlider.dataset.secretFleetSpeedLastApplied !== String(speedStep)) {
            handleOgameFleetSpeedClick(gameSlider, nativeStep, host);
        }
        if (gameSlider.dataset.secretFleetSpeedLastApplied !== String(speedStep)) {
            throw new Error(`OGame n’a pas recalculé la flotte à ${percent} % pour Ghost.`);
        }
    }

    async function ensureUi() {
        const hostIsMounted =
            uiHost &&
            uiHost.isConnected &&
            document.documentElement &&
            document.documentElement.contains(uiHost);

        if (!uiPromise || !hostIsMounted) {
            uiPromise = Promise.resolve(createControlUi());
        }
        return uiPromise;
    }

    function watchUiRemoval() {
        const restoreUi = async () => {
            if (uiRestoreInProgress || !document.documentElement) return;

            const hostIsMounted =
                uiHost &&
                uiHost.isConnected &&
                document.documentElement.contains(uiHost);
            if (hostIsMounted) return;

            uiRestoreInProgress = true;
            try {
                uiPromise = null;
                uiHost = null;
                const ui = await ensureUi();
                ui.refresh();
                console.info('[Projet secret] Interface restaurée automatiquement.');
            } catch (error) {
                showStartupError(error);
            } finally {
                uiRestoreInProgress = false;
            }
        };

        // L’interface est une fille directe de <html>. Aucun minuteur ni
        // surveillance des mutations des descendants du jeu n’est nécessaire.
        const observer = new MutationObserver(() => {
            if (!uiHost?.isConnected) void restoreUi();
        });
        observer.observe(document.documentElement, { childList: true });
        window.addEventListener('pageshow', () => {
            void restoreUi();
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                void restoreUi();
            }
        });
    }

    async function openControlPanel(profileId = 1) {
        await waitForDocumentReady();
        const ui = await ensureUi();
        ui.open(profileId);
        ui.refresh();
    }

    function createControlUi() {
        const existing = document.getElementById('secret-multi-link-controls');
        if (existing) {
            existing.remove();
        }

        const host = document.createElement('div');
        host.id = 'secret-multi-link-controls';
        host.style.cssText = [
            'all:initial',
            'position:fixed',
            'right:max(10px,env(safe-area-inset-right))',
            'top:max(10px,env(safe-area-inset-top))',
            'z-index:2147483647',
        ].join(';');
        host.style.setProperty('display', 'block', 'important');
        host.style.setProperty('position', 'fixed', 'important');
        host.style.setProperty('right', 'max(10px,env(safe-area-inset-right))', 'important');
        host.style.setProperty('top', 'max(10px,env(safe-area-inset-top))', 'important');
        host.style.setProperty('bottom', 'auto', 'important');
        host.style.setProperty('z-index', '2147483647', 'important');
        host.style.setProperty('visibility', 'visible', 'important');
        host.style.setProperty('opacity', '1', 'important');
        host.style.setProperty('pointer-events', 'auto', 'important');

        const constructionLinkRows = Array.from({ length: 13 }, (_, index) => `
            <div class="named-link-row">
                <span>${index + 1}</span>
                <input class="named-link-name" type="text" maxlength="60" autocomplete="off" placeholder="Nom">
                <input class="named-link-url" type="url" spellcheck="false" autocomplete="off" placeholder="https://…">
            </div>
        `).join('');
        const shadow = host.attachShadow({ mode: 'closed' });
        shadow.innerHTML = `
            <style>
                *, *::before, *::after { box-sizing: border-box; }
                :host { color-scheme: dark; }
                @keyframes secret-enter {
                    from { opacity: 0; transform: translateY(-7px) scale(.985); }
                    to { opacity: 1; transform: translateY(0) scale(1); }
                }
                .dock {
                    position: relative;
                    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                }
                .toolbar {
                    display: flex;
                    flex-wrap: nowrap;
                    justify-content: flex-end;
                    align-items: center;
                    gap: 8px;
                    max-width: calc(100vw - 20px);
                    padding: 6px;
                    border: 1px solid rgba(255, 255, 255, .16);
                    border-radius: 16px;
                    background: linear-gradient(135deg, rgba(15, 23, 42, .88), rgba(30, 41, 59, .78));
                    box-shadow: 0 14px 38px rgba(2, 6, 23, .32), inset 0 1px 0 rgba(255, 255, 255, .11);
                    backdrop-filter: blur(18px) saturate(150%);
                    -webkit-backdrop-filter: blur(18px) saturate(150%);
                    overflow: visible;
                    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                }
                .menu-group { position: relative; flex: 0 0 auto; }
                .cancel-actions-toolbar {
                    min-height: 42px;
                    padding: 9px 13px;
                    border: 1px solid rgba(251, 113, 133, .55);
                    border-radius: 11px;
                    background: linear-gradient(135deg, rgba(190, 24, 93, .96), rgba(220, 38, 38, .94));
                    color: #fff;
                    font-size: 12px;
                    font-weight: 820;
                    white-space: nowrap;
                    box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 7px 18px rgba(190, 24, 93, .22);
                }
                .cancel-actions-toolbar:hover { filter: brightness(1.12); }
                .cancel-actions-toolbar:active { transform: scale(.97); }
                .cancel-actions-toolbar[hidden] { display: none; }
                .menu-toggle {
                    min-height: 42px;
                    padding: 9px 15px;
                    border: 1px solid rgba(255, 255, 255, .14);
                    border-radius: 11px;
                    background: linear-gradient(135deg, rgba(30, 41, 59, .96), rgba(51, 65, 85, .9));
                    color: #f8fafc;
                    font-weight: 760;
                    font-size: 12px;
                    letter-spacing: .01em;
                    box-shadow: inset 0 1px 0 rgba(255,255,255,.08);
                    white-space: nowrap;
                }
                .menu-toggle::after { content: '⌄'; margin-left: 9px; color: #93c5fd; }
                .menu-toggle:hover, .menu-toggle.open { background: linear-gradient(135deg, #334155, #475569); }
                .menu-toggle.running { box-shadow: inset 0 0 0 1px #fb7185, 0 0 18px rgba(244,63,94,.24); }
                .dropdown-menu {
                    display: none;
                    position: absolute;
                    top: calc(100% + 10px);
                    right: 0;
                    width: 270px;
                    padding: 8px;
                    border: 1px solid rgba(148, 163, 184, .26);
                    border-radius: 14px;
                    background: linear-gradient(150deg, rgba(15, 23, 42, .99), rgba(30, 41, 59, .98));
                    box-shadow: 0 24px 65px rgba(2, 6, 23, .5), inset 0 1px 0 rgba(255,255,255,.08);
                    backdrop-filter: blur(22px);
                    -webkit-backdrop-filter: blur(22px);
                }
                .dropdown-menu.open { display: grid; gap: 7px; animation: secret-enter .18s ease-out; }
                .simple-menu { max-height: min(78vh, 680px); overflow-y: auto; overscroll-behavior: contain; }
                .dropdown-menu .control-group { width: 100%; }
                .dropdown-menu .quick { flex: 1 1 auto; min-width: 0 !important; text-align: left; }
                .control-group {
                    display: flex;
                    flex: 0 0 auto;
                    align-items: stretch;
                    min-height: 42px;
                    border: 1px solid rgba(255, 255, 255, .13);
                    border-radius: 12px;
                    overflow: hidden;
                    background: rgba(255, 255, 255, .055);
                    box-shadow: inset 0 1px 0 rgba(255, 255, 255, .08);
                }
                button, textarea, input, select { font: inherit; }
                button {
                    min-height: 42px;
                    cursor: pointer;
                    touch-action: manipulation;
                    -webkit-tap-highlight-color: transparent;
                }
                button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible {
                    outline: 2px solid #7dd3fc;
                    outline-offset: 2px;
                }
                .quick, .settings {
                    border: 0;
                    color: #fff;
                    transition: transform .16s ease, background .16s ease, box-shadow .16s ease;
                }
                .quick {
                    position: relative;
                    min-width: 116px;
                    padding: 9px 14px;
                    background: linear-gradient(135deg, rgba(37, 99, 235, .95), rgba(79, 70, 229, .95));
                    font-weight: 760;
                    font-size: 12px;
                    letter-spacing: .01em;
                    white-space: nowrap;
                }
                .quick.selected {
                    box-shadow: inset 0 0 0 2px rgba(186, 230, 253, .9), 0 0 16px rgba(56, 189, 248, .26);
                    filter: brightness(1.08);
                }
                .quick.selected::after {
                    content: attr(data-sequence-number);
                    position: absolute;
                    top: 3px;
                    right: 4px;
                    display: grid;
                    place-items: center;
                    min-width: 20px;
                    height: 20px;
                    padding: 0 5px;
                    border: 1px solid rgba(255, 255, 255, .65);
                    border-radius: 999px;
                    background: linear-gradient(135deg, #f8fafc, #bae6fd);
                    color: #0f172a;
                    font-size: 11px;
                    line-height: 1;
                    font-weight: 900;
                    box-shadow: 0 2px 8px rgba(2, 6, 23, .35);
                }
                .execute-actions {
                    width: 100%;
                    min-height: 44px;
                    margin-top: 4px;
                    border: 1px solid rgba(134, 239, 172, .46);
                    border-radius: 11px;
                    background: linear-gradient(135deg, #15803d, #059669);
                    color: #fff;
                    font-weight: 850;
                    letter-spacing: .015em;
                    box-shadow: inset 0 1px 0 rgba(255,255,255,.18), 0 8px 20px rgba(5, 150, 105, .2);
                }
                .execute-actions:disabled { cursor: not-allowed; opacity: .48; filter: saturate(.65); }
                .sequence-hint { margin: 3px 4px 1px; color: #cbd5e1; font-size: 11px; line-height: 1.35; }
                .control-group.expeditions-v2 .quick {
                    background: linear-gradient(135deg, rgba(14, 116, 144, .97), rgba(79, 70, 229, .96));
                }
                .control-group.combined .quick {
                    min-width: 196px;
                    background: linear-gradient(135deg, rgba(124, 58, 237, .97), rgba(219, 39, 119, .94));
                }
                .control-group.lifeform .quick {
                    min-width: 126px;
                    background: linear-gradient(135deg, rgba(217, 119, 6, .97), rgba(234, 88, 12, .95));
                }
                .control-group.import .quick {
                    background: linear-gradient(135deg, rgba(14, 116, 144, .97), rgba(37, 99, 235, .96));
                }
                .control-group.constructions .quick {
                    background: linear-gradient(135deg, rgba(180, 83, 9, .97), rgba(202, 138, 4, .96));
                }
                .control-group.mecha-buildings .quick {
                    min-width: 142px;
                    background: linear-gradient(135deg, rgba(15, 118, 110, .98), rgba(6, 182, 212, .96));
                }
                .control-group.mecha-buildings { display: none !important; }
                .control-group.attacks .quick {
                    background: linear-gradient(135deg, rgba(185, 28, 28, .98), rgba(234, 88, 12, .96));
                }
                .control-group.expeditions-v2-attacks .quick {
                    min-width: 224px;
                    background: linear-gradient(135deg, rgba(14, 116, 144, .97), rgba(124, 58, 237, .96), rgba(220, 38, 38, .95));
                }
                .control-group.ghost .quick {
                    background: linear-gradient(135deg, rgba(71, 85, 105, .98), rgba(88, 28, 135, .96));
                }
                .control-group.expeditions-v2-lifeform .quick {
                    min-width: 230px;
                    background: linear-gradient(135deg, rgba(8, 145, 178, .97), rgba(109, 40, 217, .96), rgba(217, 119, 6, .94));
                }
                .quick.pending:disabled {
                    cursor: not-allowed;
                    filter: saturate(.72);
                    opacity: .78;
                }
                .quick:hover, .settings:hover { filter: brightness(1.1); }
                .quick:active, .settings:active { transform: translateY(1px) scale(.985); }
                .quick.running {
                    background: linear-gradient(135deg, #dc2626, #e11d48) !important;
                    box-shadow: inset 0 0 0 1px rgba(255,255,255,.12);
                }
                .settings {
                    width: 40px;
                    height: 42px;
                    padding: 0;
                    border-left: 1px solid rgba(255, 255, 255, .16);
                    background: rgba(15, 23, 42, .72);
                    color: #dbeafe;
                    font-size: 15px;
                }
                .panel {
                    display: none;
                    position: absolute;
                    right: 0;
                    top: 62px;
                    width: min(430px, calc(100vw - 20px));
                    max-height: min(720px, calc(100vh - 82px));
                    overflow: auto;
                    overscroll-behavior: contain;
                    padding: 18px;
                    border: 1px solid #3b4963;
                    border-radius: 16px;
                    background: linear-gradient(150deg, rgba(15, 23, 42, .98), rgba(30, 41, 59, .97));
                    color: #fff;
                    box-shadow: 0 24px 70px rgba(2, 6, 23, .52), inset 0 1px 0 rgba(255,255,255,.08);
                    backdrop-filter: blur(22px);
                    -webkit-backdrop-filter: blur(22px);
                }
                .panel.open { display: block; animation: secret-enter .2s ease-out; }
                .header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    margin-bottom: 5px;
                }
                h2 { margin: 0; font-size: 18px; line-height: 1.25; }
                .close {
                    border: 0;
                    padding: 2px 5px;
                    background: transparent;
                    color: #cbd5e1;
                    font-size: 20px;
                }
                .help { margin: 0 0 13px; color: #cbd5e1; font-size: 12px; line-height: 1.45; }
                label { display: block; margin-bottom: 6px; font-size: 13px; font-weight: 700; }
                .start-url-group, .small-vehicle-group, .repatriation-delay-group { display: none; margin-bottom: 13px; }
                .start-url, .small-vehicle-count, .repatriation-completion-delay {
                    display: block;
                    width: 100%;
                    padding: 9px 10px;
                    border: 1px solid #64748b;
                    border-radius: 7px;
                    background: #fff;
                    color: #111827;
                    font: 12px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace;
                    outline: none;
                }
                .start-url:focus, .small-vehicle-count:focus, .repatriation-completion-delay:focus { border-color: #60a5fa; box-shadow: 0 0 0 2px rgba(96, 165, 250, .25); }
                .field-help { margin: 5px 0 0; color: #94a3b8; font-size: 11px; line-height: 1.4; }
                .attack-targets-group { display: none; margin: 0 0 13px; }
                .attack-targets-heading {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    gap: 10px;
                    margin-bottom: 9px;
                }
                .attack-targets-heading label { margin: 0; }
                .attack-targets-total {
                    flex: 0 0 auto;
                    padding: 4px 8px;
                    border: 1px solid rgba(96, 165, 250, .3);
                    border-radius: 999px;
                    background: rgba(37, 99, 235, .16);
                    color: #bfdbfe;
                    font-size: 10px;
                    font-weight: 800;
                    font-variant-numeric: tabular-nums;
                }
                .attack-targets-list {
                    display: grid;
                    gap: 5px;
                    max-height: min(360px, calc(100vh - 370px));
                    min-height: 54px;
                    overflow: auto;
                    padding: 2px 4px 2px 1px;
                    overscroll-behavior: contain;
                }
                .attack-target-entry {
                    display: grid;
                    grid-template-columns: 28px minmax(0, 1fr) auto;
                    align-items: center;
                    gap: 10px;
                    min-height: 36px;
                    padding: 7px 10px;
                    border: 1px solid rgba(148, 163, 184, .17);
                    border-radius: 9px;
                    background: linear-gradient(100deg, rgba(15, 23, 42, .72), rgba(30, 41, 59, .48));
                }
                .attack-target-remove {
                    display: inline-grid;
                    place-items: center;
                    width: 27px;
                    min-width: 27px;
                    height: 27px;
                    min-height: 27px;
                    padding: 0;
                    border: 1px solid rgba(252, 165, 165, .56);
                    border-radius: 8px;
                    background: linear-gradient(145deg, rgba(185, 28, 28, .52), rgba(127, 29, 29, .42));
                    color: #fee2e2;
                    font: 800 17px/1 system-ui, -apple-system, "Segoe UI", sans-serif;
                    box-shadow: inset 0 1px 0 rgba(255,255,255,.19), 0 2px 8px rgba(2,6,23,.24);
                    backdrop-filter: blur(8px) saturate(130%);
                    -webkit-backdrop-filter: blur(8px) saturate(130%);
                    transition: transform .14s ease, filter .14s ease, box-shadow .14s ease;
                }
                .attack-target-remove:hover {
                    filter: brightness(1.18);
                    box-shadow: inset 0 1px 0 rgba(255,255,255,.23), 0 0 13px rgba(239,68,68,.22);
                }
                .attack-target-remove:active { transform: translateY(1px) scale(.96); }
                .attack-target-coordinate {
                    overflow: hidden;
                    color: #e0f2fe;
                    font: 750 12px/1.2 ui-monospace, SFMono-Regular, Consolas, monospace;
                    font-variant-numeric: tabular-nums;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                }
                .attack-target-count {
                    padding: 3px 7px;
                    border: 1px solid rgba(134, 239, 172, .2);
                    border-radius: 999px;
                    background: rgba(22, 101, 52, .18);
                    color: #bbf7d0;
                    font-size: 10px;
                    font-weight: 720;
                    font-variant-numeric: tabular-nums;
                    white-space: nowrap;
                }
                .attack-target-empty {
                    padding: 13px 11px;
                    border: 1px dashed rgba(148, 163, 184, .25);
                    border-radius: 10px;
                    color: #aab8ca;
                    font-size: 11px;
                    line-height: 1.45;
                    text-align: center;
                }
                .combined-config {
                    display: none;
                    grid-template-columns: 1fr 1fr;
                    gap: 10px;
                    margin: 14px 0;
                }
                .combined-config button {
                    min-height: 74px;
                    padding: 12px;
                    border: 1px solid rgba(148, 163, 184, .28);
                    border-radius: 12px;
                    background: rgba(15, 23, 42, .72);
                    color: #e2e8f0;
                    font-weight: 750;
                    line-height: 1.35;
                }
                .combined-config button:hover { background: rgba(51, 65, 85, .82); }
                textarea {
                    display: block;
                    width: 100%;
                    min-height: 205px;
                    resize: vertical;
                    padding: 10px;
                    border: 1px solid #64748b;
                    border-radius: 7px;
                    background: #fff;
                    color: #111827;
                    font: 12px/1.45 ui-monospace, SFMono-Regular, Consolas, monospace;
                    outline: none;
                }
                textarea:focus { border-color: #60a5fa; box-shadow: 0 0 0 2px rgba(96, 165, 250, .25); }
                .named-links-field-group, .mecha-links-2-group { display: none; }
                .mecha-links-2-group { margin-top: 16px; }
                .construction-loading-url-field {
                    margin-bottom: 12px;
                    padding: 10px;
                    border: 1px solid rgba(96, 165, 250, .28);
                    border-radius: 10px;
                    background: rgba(30, 64, 175, .1);
                }
                .construction-loading-url {
                    display: block;
                    width: 100%;
                    padding: 9px 10px;
                    border: 1px solid #64748b;
                    border-radius: 7px;
                    background: #fff;
                    color: #111827;
                    font: 12px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace;
                    outline: none;
                }
                .construction-loading-url:focus {
                    border-color: #60a5fa;
                    box-shadow: 0 0 0 2px rgba(96, 165, 250, .25);
                }
                .construction-capacities {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 10px;
                    margin: 0 0 12px;
                    padding: 10px;
                    border: 1px solid rgba(148, 163, 184, .2);
                    border-radius: 10px;
                    background: rgba(15, 23, 42, .42);
                }
                .construction-capacities label { font-size: 12px; }
                .construction-capacity-input {
                    width: 100%;
                    padding: 9px 10px;
                    border: 1px solid #64748b;
                    border-radius: 7px;
                    background: #fff;
                    color: #111827;
                    font: 13px/1.4 ui-monospace, SFMono-Regular, Consolas, monospace;
                    outline: none;
                }
                .construction-capacity-input:focus {
                    border-color: #60a5fa;
                    box-shadow: 0 0 0 2px rgba(96, 165, 250, .25);
                }
                .named-links-grid {
                    display: grid;
                    gap: 7px;
                    max-height: min(430px, calc(100vh - 290px));
                    overflow: auto;
                    padding-right: 3px;
                }
                .named-link-row {
                    display: grid;
                    grid-template-columns: 24px minmax(92px, .8fr) minmax(170px, 1.45fr);
                    align-items: center;
                    gap: 7px;
                }
                .named-link-row > span {
                    color: #94a3b8;
                    font-size: 11px;
                    text-align: right;
                }
                .named-link-row input,
                .construction-runner input,
                .construction-runner select {
                    width: 100%;
                    min-width: 0;
                    padding: 9px 10px;
                    border: 1px solid #64748b;
                    border-radius: 7px;
                    background: #fff;
                    color: #111827;
                    outline: none;
                }
                .named-link-row input:focus,
                .construction-runner input:focus,
                .construction-runner select:focus {
                    border-color: #60a5fa;
                    box-shadow: 0 0 0 2px rgba(96, 165, 250, .25);
                }
                .under-input {
                    display: flex;
                    justify-content: space-between;
                    gap: 10px;
                    margin-top: 5px;
                    color: #94a3b8;
                    font-size: 11px;
                }
                .repeat-row {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    margin: 13px 0;
                    color: #e2e8f0;
                    font-size: 12px;
                }
                .repeat-row input { width: 15px; height: 15px; }
                .status {
                    margin: 12px 0;
                    padding: 9px 10px;
                    border-radius: 7px;
                    background: #0f172a;
                    color: #dbeafe;
                    font-size: 12px;
                    line-height: 1.4;
                    overflow-wrap: anywhere;
                }
                .error { display: none; margin: 8px 0; color: #fecaca; font-size: 12px; }
                .error.visible { display: block; }
                .actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
                .actions button {
                    padding: 8px 11px;
                    border: 0;
                    border-radius: 9px;
                    color: #fff;
                    font-weight: 650;
                    font-size: 12px;
                    box-shadow: inset 0 1px 0 rgba(255,255,255,.12), 0 7px 18px rgba(2,6,23,.18);
                    transition: transform .16s ease, filter .16s ease, box-shadow .16s ease;
                }
                .actions button:hover { filter: brightness(1.1); transform: translateY(-1px); }
                .actions button:active { transform: translateY(0) scale(.98); }
                .save, .expedition-model-refresh { background: linear-gradient(135deg, #475569, #334155); }
                .start { background: linear-gradient(135deg, #2563eb, #4f46e5); }
                .stop { background: linear-gradient(135deg, #9f2436, #be123c); }
                .debug-progress {
                    display: none;
                    position: absolute;
                    right: 0;
                    top: 62px;
                    width: min(390px, calc(100vw - 20px));
                    grid-template-columns: 8px minmax(0, 1fr) auto;
                    align-items: start;
                    gap: 10px;
                    padding: 11px 10px 11px 12px;
                    border: 1px solid rgba(147, 197, 253, .9);
                    border-radius: 14px;
                    background: linear-gradient(135deg, rgba(15, 23, 42, .62), rgba(15, 23, 42, .48));
                    color: #f0f9ff;
                    box-shadow: 0 8px 24px rgba(0, 0, 0, .18);
                    font: 750 12px/1.45 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
                    text-shadow: 0 1px 3px rgba(0, 0, 0, .95);
                    pointer-events: auto;
                    cursor: pointer;
                    backdrop-filter: blur(12px) saturate(135%);
                    -webkit-backdrop-filter: blur(12px) saturate(135%);
                    transition: border-color .2s ease, background .2s ease, box-shadow .2s ease;
                }
                .debug-progress::before {
                    content: '';
                    width: 8px;
                    height: 8px;
                    margin-top: 5px;
                    border-radius: 999px;
                    background: #93c5fd;
                    box-shadow: 0 0 0 4px rgba(147, 197, 253, .14);
                }
                .debug-progress-content {
                    min-width: 0;
                    white-space: pre-line;
                    overflow-wrap: anywhere;
                }
                .debug-progress-meta {
                    display: flex;
                    align-items: flex-start;
                    gap: 5px;
                    margin: -4px -3px 0 0;
                }
                .debug-progress-version {
                    margin-top: 5px;
                    color: currentColor;
                    font: 600 9px/1 system-ui, sans-serif;
                    letter-spacing: .04em;
                    text-shadow: none;
                    opacity: .52;
                    white-space: nowrap;
                }
                .debug-progress-close {
                    display: grid;
                    place-items: center;
                    width: 28px;
                    height: 28px;
                    margin: 0;
                    padding: 0;
                    border: 1px solid rgba(255, 255, 255, .14);
                    border-radius: 9px;
                    background: rgba(15, 23, 42, .28);
                    color: currentColor;
                    font: 700 18px/1 system-ui, sans-serif;
                    text-shadow: none;
                    cursor: pointer;
                    opacity: .78;
                    transition: opacity .16s ease, background .16s ease, transform .16s ease;
                }
                .debug-progress-close:hover {
                    background: rgba(255, 255, 255, .14);
                    opacity: 1;
                    transform: scale(1.05);
                }
                .debug-progress-close:active { transform: scale(.94); }
                .debug-progress.running {
                    border-color: rgba(251, 146, 60, .92);
                    background: linear-gradient(135deg, rgba(124, 45, 18, .66), rgba(67, 31, 14, .56));
                    color: #fff7ed;
                    box-shadow: 0 10px 30px rgba(124, 45, 18, .24);
                }
                .debug-progress.running::before {
                    background: #fb923c;
                    box-shadow: 0 0 0 4px rgba(251, 146, 60, .18), 0 0 14px rgba(251, 146, 60, .7);
                }
                .debug-progress.completed {
                    border-color: rgba(74, 222, 128, .92);
                    background: linear-gradient(135deg, rgba(20, 83, 45, .68), rgba(10, 52, 31, .58));
                    color: #ecfdf5;
                    box-shadow: 0 10px 30px rgba(20, 83, 45, .24);
                }
                .debug-progress.completed::before {
                    background: #4ade80;
                    box-shadow: 0 0 0 4px rgba(74, 222, 128, .17), 0 0 14px rgba(74, 222, 128, .55);
                }
                .debug-progress.error {
                    border-color: #f87171;
                    background: linear-gradient(135deg, rgba(127, 29, 29, .7), rgba(69, 10, 10, .62));
                    color: #fff;
                    box-shadow: 0 10px 30px rgba(127, 29, 29, .25);
                }
                .debug-progress.error::before {
                    background: #f87171;
                    box-shadow: 0 0 0 4px rgba(248, 113, 113, .17), 0 0 14px rgba(248, 113, 113, .55);
                }
                .construction-runner {
                    display: none;
                    position: absolute;
                    right: 0;
                    top: 62px;
                    width: min(680px, calc(100vw - 20px));
                    max-height: calc(100vh - 82px - env(safe-area-inset-top));
                    overflow: auto;
                    padding: 18px;
                    border: 1px solid rgba(251, 191, 36, .58);
                    border-radius: 20px;
                    background:
                        radial-gradient(circle at 92% 4%, rgba(245, 158, 11, .22), transparent 34%),
                        linear-gradient(150deg, rgba(9, 15, 29, .985), rgba(30, 41, 59, .975));
                    color: #fff;
                    box-shadow: 0 26px 80px rgba(2, 6, 23, .58), inset 0 1px 0 rgba(255,255,255,.1);
                    backdrop-filter: blur(24px) saturate(145%);
                    -webkit-backdrop-filter: blur(24px) saturate(145%);
                }
                .construction-runner.open { display: block; animation: secret-enter .22s ease-out; }
                .construction-runner [hidden] { display:none !important; }
                .construction-modes, .plan-settings, .plan-heading, .plan-fields {
                    display:flex; align-items:center; gap:9px;
                }
                .construction-modes {
                    border-radius:13px; background:#0b1427; padding:4px; margin:12px 0 15px;
                }
                .construction-modes button, .plan-heading button {
                    color:#cbd5e1; background:#243149; font-size:13px; font-weight:700;
                    border-radius:10px; padding:9px 12px;
                }
                .construction-modes button { flex:1; background:transparent; }
                .construction-modes [aria-pressed=true] { background:#334155; color:#fde68a; }
                .construction-runner button:disabled { opacity:.45; cursor:not-allowed; }
                .building-planner { font-size:13px; font-variant-numeric:tabular-nums; }
                .building-planner h3 { font-size:14px; margin:12px 0 6px; color:#fde68a; }
                .building-planner p { font-size:12px; margin:6px 0 10px; line-height:1.45; color:#cbd5e1; }
                .building-planner label { min-width:0; color:#cbd5e1; font-size:12px; }
                .building-planner select, .building-planner input { margin-top:5px; }
                .plan-settings label:first-child { flex:2; }
                .plan-settings label:last-child { flex:1; }
                .plan-heading { justify-content:space-between; margin-top:10px; }
                .plan-item, .plan-totals {
                    margin:8px 0; padding:11px; border-radius:12px; border:1px solid #334155;
                    background:#0f172aa6; overflow-wrap:anywhere;
                }
                .plan-fields { flex-wrap:wrap; }
                .plan-fields label { flex:1; margin:0; }
                .plan-fields label:first-child {
                    flex:2 1 160px; font-size:14px; display:flex; align-items:center; gap:9px;
                }
                .plan-fields input[type=checkbox] {
                    accent-color:#6ee7b7; width:20px; height:20px; margin:0; flex-shrink:0;
                }
                .plan-fields input:disabled { opacity:.45; }
                .plan-status { color:#fcd34d; line-height:1.5; }
                .plan-item[data-state=ready] .plan-status { color:#6ee7b7; }
                .plan-item[data-state=ready] { border-color:#047857; }
                .plan-item[data-state=short] .plan-status { color:#fda4af; }
                .plan-item summary { cursor:pointer; margin-top:8px; color:#93c5fd; }
                .plan-breakdown { line-height:1.7; font-size:12px; white-space:pre-line; }
                .plan-totals { border-color:#64748b; background:#111f35; }
                .plan-totals:empty { display:none; }
                .plan-line { display:grid; gap:3px; padding:7px 0; line-height:1.5; }
                .plan-line + .plan-line { border-top:1px solid #334155; }
                .plan-line strong { color:#a7f3d0; font-size:12px; }
                @media(max-width:540px) {
                    .plan-fields label:first-child { flex-basis:100%; }
                    .plan-settings { display:grid; grid-template-columns:minmax(0,1fr); gap:0; }
                    .building-planner input { padding:9px 6px; }
                }

                .plan-goal, .plan-goal-level {
                    display:grid; align-items:end; gap:8px; margin-top:9px;
                    grid-template-columns:minmax(0,1fr) 80px 36px;
                }
                .plan-goal button {
                    color:#fda4af; border-radius:9px; background:#4c2332; height:37px; margin-bottom:6px;
                }
                .plan-goal-level { grid-template-columns:minmax(0,1fr) repeat(3,84px); }
                .plan-goal-level span { align-self:center; font-weight:650; }
                .plan-goal-level label, .plan-goal label { min-width:0; }
                .plan-origin:empty { display:none; }
                .plan-contents { margin-top:8px; }
                .building-planner details { margin:7px 0; }
                .plan-status .plan-line strong { color:inherit; }
                .building-planner .plan-settings > label { flex:1; }
                .building-planner .plan-note { color:#fde68a; }
                @media(max-width:540px) {
                    .plan-goal-level { grid-template-columns:repeat(3,minmax(0,1fr)); }
                    .plan-goal-level span { grid-column:1 / -1; }
                    .plan-goal { grid-template-columns:minmax(0,1fr) 58px 32px; }
                    .building-planner .plan-settings { grid-template-columns:repeat(2,minmax(0,1fr)); }
                    .plan-settings > label:first-child { grid-column:1 / -1; }
                }

                .hide-launch {
                    width:100%; padding:12px; border-radius:12px; background:linear-gradient(125deg,#134e4a,#164e63);
                    color:#ccfbf1; border:1px solid #5eead480; font-weight:750;
                }
                .hide-cats { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:7px; }
                .hide-cats label { background:#203249; padding:10px; border-radius:9px; cursor:pointer; }
                .hide-panel input[type=checkbox] { margin:0 5px 0 0; width:17px; height:17px; accent-color:#5eead4; vertical-align:middle; }
                .hide-panel .plan-heading { flex-wrap:wrap; }
                .hide-list { margin-bottom:14px; }
                .hide-list .hide-row { display:grid; grid-template-columns:minmax(0,1fr) 62px 67px; gap:6px; align-items:end; }
                .hide-list .hide-row label:first-child { overflow-wrap:anywhere; padding-bottom:7px; }
                .hide-result { white-space:pre-line; }
                .hide-result strong { font-size:13px; }
                .hide-panel .hide-state { color:#fde68a; }

                .fc-entry {
                    display:grid; grid-template-columns:1fr 1fr; gap:6px; padding:8px;
                    color:#99f6e4; background:#11263a; border-radius:12px; font-size:12px;
                }
                .fc-entry strong { grid-column:1/-1; padding:1px 3px; }
                .fc-entry button, .fc button {
                    border:1px solid #41617a; border-radius:9px; background:#203954;
                    padding:9px; font-size:12px; color:#f1f5f9; font-weight:700;
                }
                .fc-entry button:hover, .fc button:hover:not(:disabled) { background:#315678; }
                .fc {
                    position:absolute; top:60px; right:0; width:min(790px,calc(100vw - 22px));
                    max-height:calc(100vh - 83px); max-height:calc(100dvh - 83px - env(safe-area-inset-top));
                    overflow:auto; overscroll-behavior:contain; scrollbar-width:thin;
                    color:#e2e8f0; font:13px/1.4 system-ui,sans-serif; font-variant-numeric:tabular-nums;
                    background:radial-gradient(ellipse at top right,#154455,#0d1a2c 45%);
                    border:1px solid #457285; border-radius:20px; box-shadow:0 18px 60px #02061799;
                    padding:15px; text-align:left;
                }
                .fc[hidden], .fc [hidden] {display:none !important}
                .fc h2 { color:#fff; margin:0; font-size:20px; }
                .fc strong {color:#99f6e4;}
                .fc button:disabled { opacity:.45; cursor:not-allowed; }
                .fc button { min-height:36px; }
                .fc small { color:#adbdcf; font-size:11px; }
                .fc-row { display:flex; gap:7px; align-items:center; flex-wrap:wrap; }
                .fc-row > :first-child { flex:1; min-width:0; }
                .fc-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; margin-top:10px; }
                .fc-card { background:#0c1728c7; padding:12px; border-radius:14px; border:1px solid #2d4359; min-width:0; }
                .fc label { font-size:12px; color:#c6d7e7; font-weight:600; margin:0; min-width:0; }
                .fc input,.fc select { display:block; font:inherit; font-size:14px; padding:8px; margin:4px 0 0;
                    width:100%; min-width:0; background:#12243a; color:#f8fafc; border:1px solid #385572; border-radius:8px; }
                .fc fieldset { border:none; min-width:0; padding:0; margin:0; }
                .fc .fc-ship { display:grid; grid-template-columns:minmax(0,1fr) auto 86px; align-items:center;
                    gap:7px; margin-top:4px; }
                .fc .fc-ship input { text-align:right; }
                .fc .fc-ship small { color:#7dd3fc; }
                .fc-three { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px; margin:8px 0; }
                .fc summary { color:#99d7fb; cursor:pointer; padding-top:9px; }
                .fc .fc-go { background:#0f766e; border-color:#2dd4bf; }
                .fc .fc-send { background:#1d4ed8; border-color:#60a5fa; }
                .fc .fc-footer { position:sticky; bottom:-15px; margin:8px -3px 0; padding:10px 4px 12px; background:#0d1a2c; }
                .fc-status { white-space:pre-line; color:#99f6e4; overflow-wrap:anywhere; margin:0 0 8px; }
                .fc-status[data-warn=true] { color:#fda4af; }
                .fc-metrics { white-space:pre-line; overflow-wrap:anywhere; margin:8px 0; color:#bfdbfe; }
                .fc iframe { border:0; width:1100px; height:820px; display:block; }
                .fc-frame { overflow:auto; max-height:48vh; }
                .fc-native:not([open]) + .fc-frame { height:0; overflow:hidden; visibility:hidden; }
                @media(max-width:660px) {
                    .fc { padding:10px; top:53px; max-height:calc(100dvh - 76px); }
                    .fc .fc-grid { grid-template-columns:1fr; }
                    .fc input, .fc select { font-size:16px; }
                    .fc button { min-height:42px; }
                    .fc .fc-footer { bottom:-10px; }
                }

                .construction-kicker {
                    display: block;
                    margin-bottom: 3px;
                    color: #fbbf24;
                    font-size: 9px;
                    font-weight: 850;
                    letter-spacing: .16em;
                }
                .construction-flow {
                    display: grid;
                    grid-template-columns: repeat(4, 1fr);
                    gap: 5px;
                    margin: 13px 0;
                    padding: 4px;
                    border: 1px solid rgba(148, 163, 184, .16);
                    border-radius: 11px;
                    background: rgba(2, 6, 23, .28);
                }
                .construction-flow span {
                    padding: 6px 4px;
                    border-radius: 8px;
                    color: #cbd5e1;
                    font-size: 10px;
                    font-weight: 720;
                    text-align: center;
                }
                .construction-flow span:first-child {
                    background: rgba(245, 158, 11, .18);
                    color: #fde68a;
                }
                .construction-orders {
                    display: grid;
                    gap: 9px;
                    margin: 14px 0 10px;
                }
                .construction-common-resources {
                    display: grid;
                    gap: 8px;
                    margin-top: 14px;
                }
                .construction-resource-grid {
                    display: grid;
                    grid-template-columns: repeat(3, minmax(0, 1fr));
                    gap: 8px;
                }
                .construction-orders-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    color: #e2e8f0;
                    font-size: 11px;
                    font-weight: 780;
                }
                .construction-orders-counter {
                    color: #fbbf24;
                    font-variant-numeric: tabular-nums;
                }
                .construction-orders-list {
                    display: grid;
                    gap: 10px;
                    max-height: min(51vh, 520px);
                    overflow: auto;
                    padding: 1px 4px 1px 1px;
                    scrollbar-width: thin;
                }
                .construction-order-row {
                    padding: 11px;
                    border: 1px solid rgba(148, 163, 184, .2);
                    border-radius: 13px;
                    background: rgba(15, 23, 42, .52);
                    box-shadow: inset 0 1px 0 rgba(255,255,255,.035);
                }
                .construction-order-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    margin-bottom: 9px;
                }
                .construction-order-title {
                    color: #fde68a;
                    font-size: 11px;
                    font-weight: 850;
                    letter-spacing: .05em;
                    text-transform: uppercase;
                }
                .construction-order-summary {
                    flex: 1;
                    color: #a7f3d0;
                    font-size: 10px;
                    font-weight: 700;
                    text-align: right;
                }
                .construction-order-remove {
                    display: grid;
                    place-items: center;
                    width: 25px;
                    height: 25px;
                    padding: 0;
                    border: 1px solid rgba(248, 113, 113, .3);
                    border-radius: 8px;
                    background: rgba(127, 29, 29, .22);
                    color: #fecaca;
                    font: 800 15px/1 system-ui, sans-serif;
                    cursor: pointer;
                }
                .construction-order-remove:hover { background: rgba(185, 28, 28, .4); }
                .construction-order-remove:disabled { visibility: hidden; }
                .construction-order-grid {
                    display: grid;
                    grid-template-columns: minmax(140px, 1fr) minmax(140px, 1.2fr);
                    gap: 8px;
                    align-items: end;
                }
                .construction-order-field > label {
                    display: block;
                    margin-bottom: 5px;
                }
                .amount-input-shell { position: relative; }
                .amount-input-shell input { padding-right: 31px; }
                .amount-input-shell > span {
                    position: absolute;
                    right: 10px;
                    top: 50%;
                    transform: translateY(-50%);
                    color: #fbbf24;
                    font-size: 11px;
                    font-weight: 850;
                    pointer-events: none;
                }
                .construction-add-order {
                    width: 100%;
                    min-height: 38px;
                    border: 1px dashed rgba(251, 191, 36, .55);
                    border-radius: 11px;
                    background: rgba(120, 53, 15, .16);
                    color: #fde68a;
                    font: 800 12px/1 system-ui, sans-serif;
                    cursor: pointer;
                    transition: background .16s ease, border-color .16s ease, transform .16s ease;
                }
                .construction-add-order:hover {
                    border-color: rgba(251, 191, 36, .9);
                    background: rgba(120, 53, 15, .3);
                    transform: translateY(-1px);
                }
                .construction-add-order:disabled {
                    cursor: default;
                    opacity: .45;
                    transform: none;
                }
                .construction-runner input,
                .construction-runner select {
                    border-color: rgba(148, 163, 184, .38);
                    background: rgba(15, 23, 42, .76);
                    color: #f8fafc;
                    box-shadow: inset 0 1px 0 rgba(255,255,255,.04);
                }
                .construction-runner select option { background: #0f172a; color: #f8fafc; }
                .construction-calculation {
                    margin: 12px 0;
                    padding: 10px 11px;
                    border: 1px solid rgba(251, 191, 36, .28);
                    border-radius: 9px;
                    background: linear-gradient(135deg, rgba(120, 53, 15, .34), rgba(67, 56, 202, .16));
                    color: #fef3c7;
                    font-size: 12px;
                    font-weight: 720;
                    line-height: 1.45;
                }
                .construction-runner-error {
                    display: none;
                    margin: 9px 0;
                    color: #fecaca;
                    font-size: 12px;
                }
                .construction-runner-error.visible { display: block; }
                .ghost-runner, .switch-fdv-runner {
                    display: none;
                    position: absolute;
                    right: 0;
                    top: 62px;
                    width: min(360px, calc(100vw - 20px));
                    padding: 18px;
                    border: 1px solid rgba(167, 139, 250, .55);
                    border-radius: 20px;
                    background:
                        radial-gradient(circle at 88% 2%, rgba(139, 92, 246, .25), transparent 38%),
                        linear-gradient(150deg, rgba(9, 15, 29, .985), rgba(30, 41, 59, .975));
                    color: #fff;
                    box-shadow: 0 26px 80px rgba(2, 6, 23, .58), inset 0 1px 0 rgba(255,255,255,.1);
                    backdrop-filter: blur(24px) saturate(145%);
                    -webkit-backdrop-filter: blur(24px) saturate(145%);
                }
                .ghost-runner.open, .switch-fdv-runner.open { display: block; animation: secret-enter .22s ease-out; }
                .ghost-runner { max-height: calc(100dvh - 92px); overflow-y: auto; }
                .ghost-settings { display: grid; gap: 10px; grid-template-columns: repeat(2,minmax(0,1fr)); margin-bottom: 12px; }
                .ghost-settings .wide { grid-column: 1/-1; }
                .ghost-settings label { display: block; margin: 0; }
                .ghost-settings input:not([type="checkbox"]) { width: 100%; margin-top: 5px; font-size: 16px; }
                .ghost-runner-confirm:disabled { opacity: .48; cursor: not-allowed; }
                .expedition-models { margin-bottom: 14px; }
                .expedition-model-row { display:flex; gap:8px; align-items:center; }
                .expedition-model-row select {
                    min-width:0; flex:1; padding:10px; border-radius:10px;
                    color:#f8fafc; background:#101b31; border:1px solid #475569;
                    font:600 16px system-ui; color-scheme:dark;
                }
                .expedition-model-row button { padding:10px; border-radius:10px; }
                .switch-fdv-choices { display: grid; gap: 12px; margin-top: 18px; }
                .switch-fdv-choices button { padding: 14px; border-radius: 12px; }
                .switch-fdv-choices button:disabled { opacity: .4; cursor: not-allowed; filter: grayscale(1); }
                .ghost-kicker {
                    display: block;
                    margin-bottom: 3px;
                    color: #c4b5fd;
                    font-size: 9px;
                    font-weight: 850;
                    letter-spacing: .16em;
                }
                .ghost-time-grid {
                    margin: 16px 0 12px;
                }
                .ghost-time-field label { margin-bottom: 6px; }
                .ghost-time-field + .ghost-time-field { margin-top: 11px; }
                .ghost-time-field input {
                    width: 100%;
                    min-height: 46px;
                    padding: 9px 11px;
                    border: 1px solid rgba(167, 139, 250, .46);
                    border-radius: 11px;
                    background: rgba(15, 23, 42, .8);
                    color: #f8fafc;
                    font-size: 16px;
                    font-weight: 800;
                    color-scheme: dark;
                    outline: none;
                }
                .ghost-time-field input:focus {
                    border-color: #a78bfa;
                    box-shadow: 0 0 0 3px rgba(167, 139, 250, .2);
                }
                .ghost-time-field input[readonly] {
                    cursor: default;
                    border-color: rgba(52, 211, 153, .38);
                    background: rgba(6, 78, 59, .22);
                    color: #d1fae5;
                    box-shadow: none;
                }
                .ghost-origin-note {
                    margin: 12px 0 0;
                    padding: 9px 11px;
                    border: 1px solid rgba(167, 139, 250, .25);
                    border-radius: 10px;
                    color: #ddd6fe;
                    background: rgba(76, 29, 149, .16);
                    font-size: 11px;
                    line-height: 1.45;
                }
                .ghost-coordinate-suggestions {
                    display: grid;
                    gap: 8px;
                    margin: 9px 0 14px;
                }
                .ghost-coordinate-suggestion {
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 7px;
                    padding: 9px 10px;
                    border: 1px solid rgba(148, 163, 184, .2);
                    border-radius: 10px;
                    background: rgba(15, 23, 42, .48);
                    color: #e2e8f0;
                    font-size: 11px;
                    line-height: 1.4;
                }
                .ghost-coordinate-suggestion strong { color: #c4b5fd; }
                .ghost-coordinate-suggestion span { overflow-wrap: anywhere; white-space: pre-line; }
                .ghost-time-preview {
                    margin: 0 0 14px;
                    padding: 10px 12px;
                    border: 1px solid rgba(167, 139, 250, .25);
                    border-radius: 11px;
                    background: rgba(76, 29, 149, .16);
                    color: #ede9fe;
                    font-size: 12px;
                    font-weight: 760;
                    text-align: center;
                }
                @media (max-width: 600px) {
                    .toolbar { justify-content: flex-end; gap: 6px; }
                    .menu-toggle { padding-inline: 11px; }
                    .dropdown-menu { width: min(290px, calc(100vw - 20px)); }
                    .panel {
                        width: calc(100vw - 20px);
                        max-height: calc(100vh - 88px - env(safe-area-inset-top));
                        padding: 14px;
                    }
                    .start-url, .small-vehicle-count, .repatriation-completion-delay, textarea { font-size: 16px; }
                    textarea { min-height: 165px; }
                    .actions button { min-height: 44px; }
                    .named-link-row { grid-template-columns: 22px minmax(82px, .7fr) minmax(145px, 1.3fr); }
                    .named-link-row input, .construction-loading-url, .construction-capacity-input,
                    .construction-runner input, .construction-runner select { font-size: 16px; }
                    .construction-runner, .ghost-runner, .switch-fdv-runner { padding: 14px; }
                    .construction-resource-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
                    .construction-orders-list { max-height: min(48vh, 480px); }
                }
                @media (prefers-reduced-motion: reduce) {
                    .dropdown-menu.open, .panel.open, .construction-runner.open, .ghost-runner.open, .switch-fdv-runner.open { animation: none; }
                    *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; }
                }
            </style>
            <div class="dock">
                <div class="debug-progress">
                    <div class="debug-progress-content" role="status" aria-live="polite"></div>
                    <div class="debug-progress-meta">
                        <span class="debug-progress-version">v${SCRIPT_VERSION}</span>
                        <button type="button" class="debug-progress-close" title="Fermer le résumé" aria-label="Fermer le résumé des actions">×</button>
                    </div>
                </div>
                <div class="toolbar">
                    <div class="menu-group simple-menu-group">
                        <button type="button" class="menu-toggle simple-menu-toggle" aria-expanded="false">Actions simples</button>
                        <div class="dropdown-menu simple-menu">
                            <div class="control-group expeditions-v2">
                                <button type="button" class="quick quick-9" title="Lancer Expédition V2">Expédition V2</button>
                                <button type="button" class="settings settings-9" title="Configurer Expédition V2" aria-label="Configurer Expédition V2">⚙</button>
                            </div>
                            <div class="control-group attacks">
                                <button type="button" class="quick quick-13" title="Lancer Attaques">Attaques</button>
                                <button type="button" class="settings settings-13" title="Configurer Attaques" aria-label="Configurer Attaques">⚙</button>
                            </div>
                            <div class="fc-entry">
                                <strong>Fleet Center</strong>
                                <button type="button" data-fc-mode="inline">Intégrée</button>
                                <button type="button" data-fc-mode="standalone">Indépendante</button>
                            </div>
                            <div class="control-group resources">
                                <button type="button" class="quick quick-1" title="Lancer Ressources">Ressources</button>
                                <button type="button" class="settings settings-1" title="Configurer Ressources" aria-label="Configurer Ressources">⚙</button>
                            </div>
                            <div class="control-group combined exp-atk-rap-ghost">
                                <button type="button" class="quick quick-preset" data-sequence-preset="exp-atk-rap-ghost" title="Ajouter Expédition V2, Attaques, Rappatriement et Ghost à la séquence">EXP/ATK/RAP/GHOST</button>
                            </div>
                            <div class="control-group repatriation">
                                <button type="button" class="quick quick-11" title="Lancer Rappatriement">Rappatriement</button>
                                <button type="button" class="settings settings-11" title="Configurer Rappatriement" aria-label="Configurer Rappatriement">⚙</button>
                            </div>
                            <div class="control-group ghost">
                                <button type="button" class="quick quick-8" title="Ouvrir Ghost">Ghost</button>
                                <button type="button" class="settings settings-8" title="Configurer Ghost" aria-label="Configurer Ghost">⚙</button>
                            </div>
                            <div class="control-group import">
                                <button type="button" class="quick quick-6" title="Lancer Import">Import</button>
                                <button type="button" class="settings settings-6" title="Configurer Import" aria-label="Configurer Import">⚙</button>
                            </div>
                            <div class="control-group constructions">
                                <button type="button" class="quick quick-7" title="Lancer Construction">Construction</button>
                                <button type="button" class="settings settings-7" title="Configurer Constructions" aria-label="Configurer Constructions">⚙</button>
                            </div>
                            <div class="control-group lifeform">
                                <button type="button" class="quick quick-4" title="Lancer Forme de vie">Forme de vie</button>
                                <button type="button" class="settings settings-4" title="Configurer Forme de vie" aria-label="Configurer Forme de vie">⚙</button>
                            </div>
                            <div class="control-group mecha-buildings">
                                <button type="button" class="quick quick-12" title="Lancer Bâtiments Mecha">Bâtiments Mecha</button>
                                <button type="button" class="settings settings-12" title="Configurer Bâtiments Mecha" aria-label="Configurer Bâtiments Mecha">⚙</button>
                            </div>
                            <div class="control-group lifeform">
                                <button type="button" class="quick quick-15" title="Lancer Switch FDV">Switch FDV</button>
                                <button type="button" class="settings settings-15" title="Configurer Switch FDV" aria-label="Configurer Switch FDV">⚙</button>
                            </div>
                            <button type="button" class="hide-launch">Cacher mes ressources · Simuler</button>
                            <p class="sequence-hint">Cliquez sur les actions pour les numéroter, puis lancez-les dans cet ordre. EXP/ATK/RAP/GHOST ajoute quatre étapes.</p>
                            <button type="button" class="execute-actions" disabled>Exécuter</button>
                        </div>
                    </div>
                    <button type="button" class="cancel-actions-toolbar" hidden aria-label="Annuler l’action et le reste de la séquence">Annuler</button>
                </div>
                <section class="panel" role="dialog" aria-label="Configuration de la boucle">
                    <div class="header">
                        <h2 class="panel-title">Configuration — série 1</h2>
                        <button type="button" class="close" aria-label="Fermer">×</button>
                    </div>
                    <p class="help">
                        Un lien par ligne. Les adresses sont conservées dans le stockage privé de Tampermonkey,
                        jamais dans le code du script.
                    </p>
                    <div class="start-url-group">
                        <label class="start-url-label" for="secret-start-url-2">Lien de départ</label>
                        <input id="secret-start-url-2" class="start-url" type="url" spellcheck="false" autocomplete="off" placeholder="Lien chargé avant la première action">
                        <p class="field-help start-url-help">Chargé une seule fois avant le lien choisi aléatoirement.</p>
                    </div>
                    <div class="attack-targets-group">
                        <div class="attack-targets-heading">
                            <div>
                                <label>Coordonnées configurées</label>
                                <p class="field-help">Ajoutez/retirez avec +/− dans un rapport envoyé. Le compteur équilibre les sélections ; tri par galaxie, système et position.</p>
                            </div>
                            <span class="attack-targets-total">0 / 200</span>
                        </div>
                        <div class="attack-targets-list" role="list" aria-live="polite"></div>
                    </div>
                    <div class="small-vehicle-group">
                        <label for="secret-small-vehicle-count">Nombre de petites voitures</label>
                        <input id="secret-small-vehicle-count" class="small-vehicle-count" type="number" min="0" step="1" inputmode="numeric" value="6400">
                        <p class="field-help">Cette valeur remplace automatiquement 6400 dans l’action correspondante.</p>
                    </div>
                    <div class="repatriation-delay-group">
                        <label for="repatriation-completion-delay">Attente après Rappatriement (secondes)</label>
                        <input id="repatriation-completion-delay" class="repatriation-completion-delay" type="number" min="0" max="86400" step="1" inputmode="numeric" value="0">
                        <p class="field-help">Délai fixe appliqué après l’envoi de la flotte et avant l’action suivante. 0 = aucun délai. Enregistré dans Tampermonkey.</p>
                    </div>
                    <div class="expedition-models" hidden>
                        <label for="secret-expedition-template">Modèle de flotte</label>
                        <div class="expedition-model-row">
                            <select id="secret-expedition-template" aria-describedby="secret-expedition-info"></select>
                            <button class="expedition-model-refresh" type="button">Actualiser</button>
                        </div>
                        <p id="secret-expedition-info" class="field-help" aria-live="polite"></p>
                    </div>
                    <div class="ghost-settings" style="display:none">
                        <label class="wide">Lune de départ · galaxie : système : position
                            <input class="construction-capacity-input" name="origin" type="text" placeholder="6:109:15" autocomplete="off">
                        </label>
                        <label>Vitesse de flotte ×<input class="construction-capacity-input" name="fleetSpeed" type="number" min="0.1" max="100" step="0.1"></label>
                        <label>Tolérance ± min<input class="construction-capacity-input" name="toleranceMinutes" type="number" min="1" max="60"></label>
                        <label>Galaxies<input class="construction-capacity-input" name="galaxies" type="number" min="1" max="99"></label>
                        <label>Systèmes<input class="construction-capacity-input" name="systems" type="number" min="1" max="999"></label>
                        <label class="wide"><input name="circular" type="checkbox"> Systèmes circulaires</label>
                        <p class="field-help wide">La lune doit être active après ouverture de l’URL. Destination : même galaxie, position 16. Le retour sera vérifié dans le jeu.</p>
                    </div>
                    <div class="links-field-group">
                        <label for="secret-links" class="links-label">Liens à traiter</label>
                        <textarea id="secret-links" spellcheck="false" autocomplete="off" placeholder="Lien 1&#10;Lien 2&#10;…"></textarea>
                        <div class="under-input">
                            <span class="limit-label">Minimum 1, maximum 15</span>
                            <span class="counter">0 / 15</span>
                        </div>
                    </div>
                    <div class="mecha-links-2-group">
                        <label for="secret-mecha-links-2">Liens à traiter 2</label>
                        <p class="field-help">Second passage : IA de recherche, Neuro-interface, puis Technologie de laboratoire améliorée.</p>
                        <textarea id="secret-mecha-links-2" spellcheck="false" autocomplete="off" placeholder="Lien 1&#10;Lien 2&#10;…"></textarea>
                        <div class="under-input">
                            <span>Exactement 13 liens</span>
                            <span class="mecha-links-2-counter">0 / 13</span>
                        </div>
                    </div>
                    <div class="named-links-field-group">
                        <div class="construction-loading-url-field">
                            <label for="construction-loading-url">Page de chargement</label>
                            <input id="construction-loading-url" class="construction-loading-url" type="url" spellcheck="false" autocomplete="off" placeholder="URL chargée avant chaque destination">
                            <p class="field-help">Cette page est chargée et attendue avant l’ouverture de chaque destination.</p>
                        </div>
                        <div class="construction-capacities">
                            <div>
                                <label for="construction-small-capacity">Capacité petite voiture</label>
                                <input id="construction-small-capacity" class="construction-capacity-input construction-small-capacity" type="number" min="1" step="1" inputmode="numeric" value="9000">
                            </div>
                            <div>
                                <label for="construction-large-capacity">Capacité grande voiture</label>
                                <input id="construction-large-capacity" class="construction-capacity-input construction-large-capacity" type="number" min="1" step="1" inputmode="numeric" value="52371">
                            </div>
                            <p class="field-help" style="grid-column: 1 / -1; margin-top:0">Ressources transportées par un vaisseau. Valeurs enregistrées dans Tampermonkey.</p>
                        </div>
                        <label>Destinations de Constructions</label>
                        <p class="field-help">Renseignez un nom d’affichage et son URL. Les lignes entièrement vides sont ignorées.</p>
                        <div class="named-links-grid">${constructionLinkRows}</div>
                        <div class="under-input">
                            <span>Minimum 1, maximum 13</span>
                            <span class="named-links-counter">0 / 13</span>
                        </div>
                    </div>
                    <label class="repeat-row">
                        <input type="checkbox" class="repeat">
                        Recommencer après le dernier lien (Ressources seule, jusqu’à annulation)
                    </label>
                    <div class="combined-config">
                        <button type="button" class="combined-resources">Configurer<br>Ressources</button>
                        <button type="button" class="combined-expeditions">Configurer<br>Expéditions</button>
                    </div>
                    <div class="error" role="alert"></div>
                    <div class="status" role="status">Prêt.</div>
                    <div class="actions">
                        <button type="button" class="stop">Arrêter</button>
                        <button type="button" class="save">Enregistrer</button>
                    </div>
                </section>
                <section class="construction-runner" role="dialog" aria-label="Lancer Constructions">
                    <div class="header">
                        <div>
                            <span class="construction-kicker">NOUVEL ORDRE</span>
                            <h2>Constructions</h2>
                        </div>
                        <button type="button" class="close construction-runner-close" aria-label="Fermer">×</button>
                    </div>
                    <div class="construction-modes" role="group" aria-label="Mode de construction">
                        <button type="button" data-mode="manual" aria-pressed="true">Manuel</button>
                        <button type="button" data-mode="planner" aria-pressed="false">Calculateur</button>
                    </div>
                    <div class="construction-manual">
                    <div class="construction-flow" aria-hidden="true">
                        <span>1 · Montants</span><span>2 · Transport</span>
                        <span>3 · Destination</span><span>4 · Exécution</span>
                    </div>
                    <p class="help">R1, R2 et R3 sont demandées une seule fois et réutilisées pour chaque ligne. Chaque ligne correspond à une exécution complète des actions 4 à 7.</p>
                    <div class="construction-common-resources">
                        <div class="construction-resource-grid">
                            <div class="construction-order-field">
                                <label for="construction-common-r1">Ressource 1 (R1)</label>
                                <div class="amount-input-shell">
                                    <input id="construction-common-r1" class="construction-common-r1" type="text" inputmode="decimal" autocomplete="off" value="0" placeholder="3.3">
                                    <span>M</span>
                                </div>
                            </div>
                            <div class="construction-order-field">
                                <label for="construction-common-r2">Ressource 2 (R2)</label>
                                <div class="amount-input-shell">
                                    <input id="construction-common-r2" class="construction-common-r2" type="text" inputmode="decimal" autocomplete="off" value="0" placeholder="2.0">
                                    <span>M</span>
                                </div>
                            </div>
                            <div class="construction-order-field">
                                <label for="construction-common-r3">Ressource 3 (R3)</label>
                                <div class="amount-input-shell">
                                    <input id="construction-common-r3" class="construction-common-r3" type="text" inputmode="decimal" autocomplete="off" value="0" placeholder="1">
                                    <span>M</span>
                                </div>
                            </div>
                        </div>
                        <p class="field-help">Montants communs à toutes les destinations, exprimés en millions.</p>
                    </div>
                    <div class="construction-orders">
                        <div class="construction-orders-header">
                            <span>Ordres à exécuter</span>
                            <span class="construction-orders-counter">1 / 13</span>
                        </div>
                        <div class="construction-orders-list"></div>
                        <button type="button" class="construction-add-order">＋ Ajouter une ligne</button>
                    </div>
                    <div class="construction-calculation">1 exécution · Total réel : 0 · Petites : 0 · Grandes : 0</div>
                    <p class="field-help construction-capacity-help">Exemple : 3.3 M devient 3 300 000. Les capacités des vaisseaux se règlent dans les paramètres de Constructions.</p>
                    </div>
                    <div class="building-planner" hidden>
                        <div class="plan-edit">
                            <div class="plan-heading">
                                <h3>01 · Planète mère</h3>
                                <button type="button" class="plan-sync">Lire Empire</button>
                            </div>
                            <p class="plan-note" role="status">Lecture à la demande ou saisie manuelle. La Page de chargement doit activer la planète mère.</p>
                            <label class="plan-source-row" hidden>Source des stocks et des vaisseaux
                                <select class="plan-source"></select>
                            </label>
                            <p>Stock en millions · laisse les trois champs vides pour simuler.</p>
                            <div class="construction-resource-grid">${planStockFields('plan-stock')}</div>
                            <div class="plan-settings">
                                <label>Transport
                                    <select class="plan-ship"><option value="large">Grands · GT</option><option value="small">Petits · PT</option></select>
                                </label>
                                <label>PT disponibles<input class="plan-small" inputmode="numeric" placeholder="Libre"></label>
                                <label>GT disponibles<input class="plan-large" inputmode="numeric" placeholder="Libre"></label>
                            </div>
                            <details><summary>Réserve à conserver sur la mère (millions)</summary>
                                <p>Prévois du deutérium pour le carburant. Le coût des vols n’est pas déduit automatiquement.</p>
                                <div class="construction-resource-grid">${planStockFields('plan-reserve')}</div>
                            </details>
                            <div class="plan-heading">
                                <h3>02 · Objectifs par priorité</h3>
                                <button type="button" class="plan-add">＋ Objectif</button>
                            </div>
                            <div class="plan-goals"></div>
                            <p>Objectif vide = +5 niveaux. Un lot de 5 niveaux maximum par objectif et par planète. Le premier objectif passe avant les suivants.</p>
                            <label>Ordre de financement
                                <select class="plan-priority">
                                    <option value="order">Ordre des destinations</option>
                                    <option value="low">Niveaux les plus bas</option>
                                    <option value="cheap">Moins de ressources à envoyer</option>
                                </select>
                            </label>
                            <div class="plan-heading">
                                <h3>03 · Destinations</h3>
                                <button type="button" class="plan-all">Tout cocher</button>
                            </div>
                            <p>Stocks locaux en millions. Après une visite de Bâtiments de forme de vie, « Lire Empire » complète les niveaux absents pendant 15 min. Vérifie les niveaux déjà en file.</p>
                            <div class="plan-destinations"></div>
                        </div>
                        <div class="plan-review" hidden></div>
                        <div class="plan-totals" aria-live="polite"></div>
                        <p>Bonus automatiques : Monument rocheux et Centre de recherche sur les minéraux des Roctas. Vérifie les coûts et le carburant dans le jeu. Seuls les transports seront lancés.</p>
                    </div>
                    <div class="construction-runner-error" role="alert"></div>
                    <div class="actions">
                        <button type="button" class="save construction-runner-cancel">Annuler</button>
                        <button type="button" class="save plan-back" hidden>Modifier</button>
                        <button type="button" class="start construction-runner-start">Démarrer</button>
                    </div>
                </section>
                <section class="fc" role="dialog" aria-label="Fleet Center" hidden></section>
                <section class="construction-runner hide-panel" role="dialog" aria-label="Cacher mes ressources">
                    <div class="header">
                        <div><span class="construction-kicker">SIMULATION · AUCUNE DÉPENSE</span><h2>Cacher mes ressources</h2></div>
                        <button type="button" class="close hide-close" aria-label="Fermer">×</button>
                    </div>
                    <div class="building-planner">
                        <div class="plan-heading">
                            <h3 class="hide-planet"></h3>
                            <button type="button" class="hide-read">Lire ma planète</button>
                        </div>
                        <p class="hide-state" role="status"></p>
                        <div class="hide-cats">
                            ${Object.entries(HIDE_CATEGORIES).map(([key, name]) =>
                                `<label><input type="checkbox" value="${key}" checked> ${name}</label>`).join('')}
                        </div>
                        <h3>Stock utilisable · millions</h3>
                        <div class="construction-resource-grid">${planStockFields('hide-stock')}</div>
                        <details><summary>Valeur des ressources et taille des lots</summary>
                            <div class="construction-resource-grid">
                                ${['Métal', 'Cristal', 'Deutérium'].map((label, i) =>
                                    `<label>${label}<input class="hide-weight" inputmode="numeric" value="${i+1}"></label>`).join('')}
                            </div>
                            <label>Niveaux maximum par lot
                                <select class="hide-limit"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select>
                            </label>
                        </details>
                        <div class="hide-list"></div>
                        <div class="actions"><button class="start hide-calculate" type="button" disabled>Calculer la meilleure combinaison</button></div>
                        <div class="plan-totals hide-result" aria-live="polite"></div>
                        <p>Un lot par catégorie, sur la planète active uniquement. Vérifie les montants, les files, les prérequis et les délais dans OGame. Une amélioration terminée consomme les ressources. Le simulateur ne lance ni n’annule rien.</p>
                    </div>
                </section>
                <section class="switch-fdv-runner" role="dialog" aria-label="Choisir Switch FDV">
                    <div class="header">
                        <div><span class="ghost-kicker">FORMES DE VIE</span><h2>Switch FDV</h2></div>
                        <button type="button" class="close switch-fdv-close" aria-label="Fermer">×</button>
                    </div>
                    <p class="help">Les 13 liens seront traités dans l’ordre : désactiver la forme de vie actuelle, puis sélectionner Roctas.</p>
                    <div class="switch-fdv-choices">
                        <button type="button" class="save" disabled title="Bientôt disponible">Switch vers humains</button>
                        <button type="button" class="start switch-fdv-roctas">Switch vers Roctas</button>
                    </div>
                </section>
                <section class="ghost-runner" role="dialog" aria-label="Configurer Ghost">
                    <div class="header">
                        <div>
                            <span class="ghost-kicker">NOUVEL HORAIRE</span>
                            <h2>Ghost</h2>
                        </div>
                        <button type="button" class="close ghost-runner-close" aria-label="Fermer">×</button>
                    </div>
                    <p class="help">Indiquez la vitesse du vaisseau le plus lent et la date/heure souhaitée au Japon. Ghost convertit la cible en heure française.</p>
                    <div class="ghost-time-grid">
                        <div class="ghost-time-field">
                            <label for="ghost-slowest-speed">Vitesse du vaisseau le plus lent</label>
                            <input id="ghost-slowest-speed" class="ghost-slowest-speed" type="number" min="1" step="1" inputmode="numeric">
                        </div>
                        <div class="ghost-time-field">
                            <label for="ghost-japan-datetime">Jour et heure souhaités (Japon)</label>
                            <input id="ghost-japan-datetime" class="ghost-japan-datetime" type="datetime-local" step="60">
                        </div>
                        <div class="ghost-time-field">
                            <label for="ghost-datetime">Date et heure cibles (France)</label>
                            <input id="ghost-datetime" class="ghost-datetime" type="datetime-local" step="60" readonly aria-readonly="true" tabindex="-1">
                        </div>
                    </div>
                    <div class="ghost-time-preview">Conversion automatique : <span class="ghost-time-value">—</span></div>
                    <div class="ghost-origin-note"></div>
                    <div class="ghost-coordinate-suggestions" aria-live="polite">
                        <div class="ghost-coordinate-suggestion"><strong>Estimation · vitesse minimale</strong><span class="ghost-coordinate-100"></span></div>
                    </div>
                    <div class="actions">
                        <button type="button" class="save ghost-runner-cancel">Annuler</button>
                        <button type="button" class="start ghost-runner-confirm">Valider et démarrer</button>
                    </div>
                </section>
            </div>
        `;

        const refs = {
            quick1: shadow.querySelector('.quick-1'),
            quick4: shadow.querySelector('.quick-4'),
            quick6: shadow.querySelector('.quick-6'),
            quick7: shadow.querySelector('.quick-7'),
            quick8: shadow.querySelector('.quick-8'),
            quick9: shadow.querySelector('.quick-9'),
            quick11: shadow.querySelector('.quick-11'),
            quick12: shadow.querySelector('.quick-12'),
            quick13: shadow.querySelector('.quick-13'),
            quick15: shadow.querySelector('.quick-15'),
            simpleMenuToggle: shadow.querySelector('.simple-menu-toggle'),
            simpleMenu: shadow.querySelector('.simple-menu'),
            executeActions: shadow.querySelector('.execute-actions'),
            cancelActions: shadow.querySelector('.cancel-actions-toolbar'),
            actionButtons: [...shadow.querySelectorAll('.simple-menu .quick')],
            debugProgress: shadow.querySelector('.debug-progress'),
            debugProgressContent: shadow.querySelector('.debug-progress-content'),
            debugProgressClose: shadow.querySelector('.debug-progress-close'),
            settings1: shadow.querySelector('.settings-1'),
            settings4: shadow.querySelector('.settings-4'),
            settings6: shadow.querySelector('.settings-6'),
            settings7: shadow.querySelector('.settings-7'),
            settings8: shadow.querySelector('.settings-8'),
            settings9: shadow.querySelector('.settings-9'),
            settings11: shadow.querySelector('.settings-11'),
            settings12: shadow.querySelector('.settings-12'),
            settings13: shadow.querySelector('.settings-13'),
            settings15: shadow.querySelector('.settings-15'),
            switchFdvRunner: shadow.querySelector('.switch-fdv-runner'),
            switchFdvClose: shadow.querySelector('.switch-fdv-close'),
            switchFdvRoctas: shadow.querySelector('.switch-fdv-roctas'),
            panel: shadow.querySelector('.panel'),
            panelTitle: shadow.querySelector('.panel-title'),
            help: shadow.querySelector('.help'),
            startUrlGroup: shadow.querySelector('.start-url-group'),
            startUrlLabel: shadow.querySelector('.start-url-label'),
            startUrl: shadow.querySelector('.start-url'),
            startUrlHelp: shadow.querySelector('.start-url-help'),
            attackTargetsGroup: shadow.querySelector('.attack-targets-group'),
            attackTargetsList: shadow.querySelector('.attack-targets-list'),
            attackTargetsTotal: shadow.querySelector('.attack-targets-total'),
            smallVehicleGroup: shadow.querySelector('.small-vehicle-group'),
            smallVehicleCount: shadow.querySelector('.small-vehicle-count'),
            repatriationDelayGroup: shadow.querySelector('.repatriation-delay-group'),
            repatriationCompletionDelay: shadow.querySelector('.repatriation-completion-delay'),
            linksFieldGroup: shadow.querySelector('.links-field-group'),
            expeditionModels: shadow.querySelector('.expedition-models'),
            expeditionTemplate: shadow.querySelector('#secret-expedition-template'),
            expeditionModelInfo: shadow.querySelector('#secret-expedition-info'),
            expeditionRefresh: shadow.querySelector('.expedition-model-refresh'),
            linksLabel: shadow.querySelector('.links-label'),
            mechaLinks2Group: shadow.querySelector('.mecha-links-2-group'),
            mechaLinks2: shadow.querySelector('#secret-mecha-links-2'),
            mechaLinks2Counter: shadow.querySelector('.mecha-links-2-counter'),
            namedLinksFieldGroup: shadow.querySelector('.named-links-field-group'),
            constructionLoadingUrl: shadow.querySelector('.construction-loading-url'),
            constructionSmallCapacity: shadow.querySelector('.construction-small-capacity'),
            constructionLargeCapacity: shadow.querySelector('.construction-large-capacity'),
            constructionCapacityHelp: shadow.querySelector('.construction-capacity-help'),
            namedLinkNames: [...shadow.querySelectorAll('.named-link-name')],
            namedLinkUrls: [...shadow.querySelectorAll('.named-link-url')],
            namedLinksCounter: shadow.querySelector('.named-links-counter'),
            combinedConfig: shadow.querySelector('.combined-config'),
            combinedResources: shadow.querySelector('.combined-resources'),
            combinedExpeditions: shadow.querySelector('.combined-expeditions'),
            close: shadow.querySelector('.close'),
            textarea: shadow.querySelector('#secret-links'),
            limitLabel: shadow.querySelector('.limit-label'),
            counter: shadow.querySelector('.counter'),
            repeatRow: shadow.querySelector('.repeat-row'),
            repeat: shadow.querySelector('.repeat'),
            error: shadow.querySelector('.error'),
            status: shadow.querySelector('.status'),
            save: shadow.querySelector('.save'),
            stop: shadow.querySelector('.stop'),
            constructionRunner: shadow.querySelector('.construction-runner'),
            constructionRunnerClose: shadow.querySelector('.construction-runner-close'),
            constructionRunnerCancel: shadow.querySelector('.construction-runner-cancel'),
            constructionRunnerStart: shadow.querySelector('.construction-runner-start'),
            constructionOrdersList: shadow.querySelector('.construction-orders-list'),
            constructionOrdersCounter: shadow.querySelector('.construction-orders-counter'),
            constructionAddOrder: shadow.querySelector('.construction-add-order'),
            constructionCommonR1: shadow.querySelector('.construction-common-r1'),
            constructionCommonR2: shadow.querySelector('.construction-common-r2'),
            constructionCommonR3: shadow.querySelector('.construction-common-r3'),
            constructionCalculation: shadow.querySelector('.construction-calculation'),
            constructionRunnerError: shadow.querySelector('.construction-runner-error'),
            ghostRunner: shadow.querySelector('.ghost-runner'),
            ghostSettings: shadow.querySelector('.ghost-settings'),
            ghostOriginNote: shadow.querySelector('.ghost-origin-note'),
            ghostRunnerClose: shadow.querySelector('.ghost-runner-close'),
            ghostRunnerCancel: shadow.querySelector('.ghost-runner-cancel'),
            ghostRunnerConfirm: shadow.querySelector('.ghost-runner-confirm'),
            ghostSlowestSpeed: shadow.querySelector('.ghost-slowest-speed'),
            ghostJapanDateTime: shadow.querySelector('.ghost-japan-datetime'),
            ghostDateTime: shadow.querySelector('.ghost-datetime'),
            ghostTimeValue: shadow.querySelector('.ghost-time-value'),
            ghostCoordinate100: shadow.querySelector('.ghost-coordinate-100'),
        };

        let editingProfileId = 1;
        let ghostSettings = GHOST_DEFAULTS;
        let combinedTargetProfiles = [9, 1];
        let selectedActionIds = [];
        loadProfileIntoPanel(1);
        updateActionSelectionUi();

        refs.settings1.addEventListener('click', () => togglePanel(1));
        refs.settings4.addEventListener('click', () => togglePanel(4));
        refs.settings6.addEventListener('click', () => togglePanel(6));
        refs.settings7.addEventListener('click', () => togglePanel(7));
        refs.settings8.addEventListener('click', () => togglePanel(8));
        refs.settings9.addEventListener('click', () => togglePanel(9));
        refs.settings11.addEventListener('click', () => togglePanel(11));
        refs.settings12.addEventListener('click', () => togglePanel(12));
        refs.settings13.addEventListener('click', () => togglePanel(13));
        refs.settings15.addEventListener('click', () => togglePanel(15));
        refs.switchFdvClose.addEventListener('click', () => {
            cancelPendingActionSequence(15);
            closeSwitchFdvRunner();
        });
        refs.switchFdvRoctas.addEventListener('click', () => {
            closeSwitchFdvRunner();
            void startSwitchFdvAutomation('roctas');
        });
        refs.combinedResources.addEventListener('click', () => open(combinedTargetProfiles[0]));
        refs.combinedExpeditions.addEventListener('click', () => open(combinedTargetProfiles[1]));
        refs.close.addEventListener('click', () => closePanel());
        refs.textarea.addEventListener('input', () => updateCounter());
        refs.mechaLinks2.addEventListener('input', () => updateCounter());
        refs.namedLinkNames.forEach((input) => input.addEventListener('input', updateCounter));
        refs.namedLinkUrls.forEach((input) => input.addEventListener('input', updateCounter));
        refs.save.addEventListener('click', () => saveFromPanel());
        refs.expeditionRefresh.addEventListener('click', () => renderExpeditionTemplates());
        refs.stop.addEventListener('click', () => {
            void stopAutomation('Arrêt demandé depuis le panneau.');
        });
        refs.actionButtons.forEach((button) => {
            button.addEventListener('click', () => {
                if (button.dataset.sequencePreset) {
                    toggleActionPreset(button.dataset.sequencePreset);
                    return;
                }
                toggleActionSelection(Number(
                    [...button.classList].find((className) => /^quick-\d+$/.test(className))?.slice(6)
                ));
            });
        });
        refs.executeActions.addEventListener('click', () => {
            const requestedActions = selectedActionIds.slice();
            void startActionSequence(requestedActions).then((started) => {
                if (!started) return;
                selectedActionIds = [];
                updateActionSelectionUi();
                closeDropdowns();
            });
        });
        refs.cancelActions.addEventListener('click', () => {
            void cancelCurrentActionSequence();
        });
        refs.constructionRunnerClose.addEventListener('click', () => {
            cancelPendingActionSequence(7);
            closeConstructionRunner();
        });
        refs.constructionRunnerCancel.addEventListener('click', () => {
            cancelPendingActionSequence(7);
            closeConstructionRunner();
        });
        const hiding = createHideCalculator(shadow.querySelector('.hide-panel'));
        const fleetCenter = createFleetCenter(shadow.querySelector('.fc'));
        for (const button of shadow.querySelectorAll('[data-fc-mode]')) {
            button.addEventListener('click', () => {
                closeDropdowns();
                closePanel();
                void fleetCenter.open(button.dataset.fcMode);
            });
        }
        shadow.querySelector('.hide-launch').addEventListener('click', () => {
            closeDropdowns();
            closePanel();
            hiding.open();
        });
        const planner = createBuildingPlanner(refs.constructionRunner, showConstructionRunnerError);
        refs.constructionRunnerStart.addEventListener('click', () => {
            if (!planner.active()) return launchConstructionFromRunner();
            const orders = planner.reviewOrConfirm();
            if (!orders) return;
            closeConstructionRunner();
            void startConstructionAutomation({ orders, planned: true });
        });
        const constructionCommonAmountInputs = [
            refs.constructionCommonR1,
            refs.constructionCommonR2,
            refs.constructionCommonR3,
        ];
        constructionCommonAmountInputs.forEach((input, index) => {
            input.setAttribute('aria-label', `Ressource ${index + 1} commune à toutes les lignes`);
            input.addEventListener('input', updateConstructionCalculation);
            input.addEventListener('focus', () => {
                if (input.value.trim() === '0') {
                    input.value = '';
                    updateConstructionCalculation();
                }
            });
            input.addEventListener('blur', () => {
                if (input.value.trim() === '') {
                    input.value = '0';
                    updateConstructionCalculation();
                }
            });
            input.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter' || event.isComposing) return;
                event.preventDefault();
                const nextInput = constructionCommonAmountInputs[index + 1];
                if (nextInput) {
                    nextInput.focus();
                    return;
                }
                getConstructionOrderRows()[0]?.querySelector('.construction-order-vehicle')?.focus();
            });
        });
        refs.constructionAddOrder.addEventListener('click', () => {
            const row = addConstructionOrderRow();
            row?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
        refs.ghostRunnerClose.addEventListener('click', () => {
            cancelPendingActionSequence(8);
            closeGhostRunner();
        });
        refs.ghostRunnerCancel.addEventListener('click', () => {
            cancelPendingActionSequence(8);
            closeGhostRunner();
        });
        refs.ghostRunnerConfirm.addEventListener('click', confirmGhostTime);
        refs.ghostSlowestSpeed.addEventListener('input', updateGhostTimePreview);
        refs.ghostSlowestSpeed.addEventListener('change', updateGhostTimePreview);
        refs.ghostJapanDateTime.addEventListener('focus', () => {
            updateGhostJapanDateTimeMinimum();
            updateGhostTimePreview();
        });
        refs.ghostJapanDateTime.addEventListener('input', updateGhostTimePreview);
        refs.ghostJapanDateTime.addEventListener('change', updateGhostTimePreview);
        refs.debugProgress.addEventListener('click', () => {
            const run = getRunState();
            if (run.runId) {
                GM_setValue(DEBUG_DISMISSED_RUN_KEY, run.runId);
            }
            refs.debugProgress.style.display = 'none';
        });
        refs.simpleMenuToggle.addEventListener('click', () => toggleDropdown());
        shadow.querySelectorAll('.settings').forEach((button) => {
            button.addEventListener('click', closeDropdowns);
        });
        document.addEventListener('pointerdown', (event) => {
            if (!host.contains(event.target)) closeDropdowns();
        });

        document.documentElement.appendChild(host);
        uiHost = host;
        updateCounter();

        function toggleActionSelection(profileId) {
            if (!Number.isInteger(profileId) || !ACTION_SEQUENCE_PROFILES.includes(profileId)) return;
            if (getRunState().status === 'running' || GM_getValue(ACTION_SEQUENCE_KEY, null)) return;
            selectedActionIds = selectedActionIds.includes(profileId)
                ? selectedActionIds.filter((id) => id !== profileId)
                : [...selectedActionIds, profileId];
            updateActionSelectionUi();
        }

        function findActionPresetIndex(presetId) {
            const preset = ACTION_SEQUENCE_PRESETS[presetId];
            if (!preset) return -1;
            for (let index = 0; index <= selectedActionIds.length - preset.length; index += 1) {
                if (preset.every((profileId, offset) => selectedActionIds[index + offset] === profileId)) {
                    return index;
                }
            }
            return -1;
        }

        function toggleActionPreset(presetId) {
            const preset = ACTION_SEQUENCE_PRESETS[presetId];
            if (!preset || getRunState().status === 'running' || GM_getValue(ACTION_SEQUENCE_KEY, null)) return;
            const existingIndex = findActionPresetIndex(presetId);
            if (existingIndex >= 0) {
                selectedActionIds.splice(existingIndex, preset.length);
            } else {
                selectedActionIds.push(...preset);
            }
            updateActionSelectionUi();
        }

        function updateActionSelectionUi() {
            refs.actionButtons.forEach((button) => {
                const presetId = button.dataset.sequencePreset;
                if (presetId) {
                    const preset = ACTION_SEQUENCE_PRESETS[presetId] || [];
                    const sequenceNumber = findActionPresetIndex(presetId);
                    const selected = sequenceNumber >= 0;
                    button.classList.toggle('selected', selected);
                    button.setAttribute('aria-pressed', selected ? 'true' : 'false');
                    if (selected) {
                        button.dataset.sequenceNumber =
                            `${sequenceNumber + 1}–${sequenceNumber + preset.length}`;
                        button.title =
                            `EXP/ATK/RAP/GHOST — étapes ${sequenceNumber + 1} à ` +
                            `${sequenceNumber + preset.length} (recliquer pour retirer)`;
                    } else {
                        delete button.dataset.sequenceNumber;
                        button.title =
                            'Ajouter Expédition V2, Attaques, Rappatriement et Ghost à la séquence';
                    }
                    return;
                }
                const className = [...button.classList].find((name) => /^quick-\d+$/.test(name));
                const profileId = Number(className?.slice(6));
                const sequenceNumber = selectedActionIds.indexOf(profileId);
                const selected = sequenceNumber >= 0;
                button.classList.toggle('selected', selected);
                button.setAttribute('aria-pressed', selected ? 'true' : 'false');
                if (selected) {
                    button.dataset.sequenceNumber = String(sequenceNumber + 1);
                    button.title = `${getProfileLabel(profileId)} — étape ${sequenceNumber + 1} (recliquer pour retirer)`;
                } else {
                    delete button.dataset.sequenceNumber;
                    button.title = `${getProfileLabel(profileId)} — cliquer pour ajouter à la séquence`;
                }
            });
            refs.executeActions.disabled = selectedActionIds.length === 0 ||
                getRunState().status === 'running' || Boolean(GM_getValue(ACTION_SEQUENCE_KEY, null));
            refs.executeActions.textContent = selectedActionIds.length
                ? `Exécuter · ${selectedActionIds.length} action${selectedActionIds.length > 1 ? 's' : ''}`
                : 'Exécuter';
        }

        function toggleDropdown() {
            const opensSimple = !refs.simpleMenu.classList.contains('open');
            closeDropdowns();
            if (opensSimple) {
                cancelPendingActionSequence(7);
                cancelPendingActionSequence(8);
                cancelPendingActionSequence(15);
                closeSwitchFdvRunner();
                closePanel();
                closeConstructionRunner();
                closeGhostRunner();
            }
            if (opensSimple) {
                refs.simpleMenu.classList.add('open');
                refs.simpleMenuToggle.classList.add('open');
                refs.simpleMenuToggle.setAttribute('aria-expanded', 'true');
            }
        }

        function closeDropdowns() {
            refs.simpleMenu.classList.remove('open');
            refs.simpleMenuToggle.classList.remove('open');
            refs.simpleMenuToggle.setAttribute('aria-expanded', 'false');
        }

        function togglePanel(profileId) {
            if (refs.panel.classList.contains('open') && editingProfileId === profileId) {
                closePanel();
                return;
            }
            open(profileId);
        }

        function open(profileId = 1) {
            cancelPendingActionSequence(7);
            cancelPendingActionSequence(8);
            cancelPendingActionSequence(15);
            closeSwitchFdvRunner();
            closeConstructionRunner();
            closeGhostRunner();
            loadProfileIntoPanel(profileId);
            refs.panel.classList.add('open');
            refresh();
        }

        function closePanel() {
            hiding.close();
            fleetCenter.close();
            refs.panel.classList.remove('open');
        }

        function openGhostRunner() {
            closeSwitchFdvRunner();
            const config = getStoredConfig(8);
            if (config.links.length !== 1) {
                open(8);
                showError('Configurez l’URL unique de Ghost avant de choisir la date et l’heure.');
                return;
            }

            closeDropdowns();
            closePanel();
            closeConstructionRunner();
            ghostSettings = config.ghostSettings;
            refs.ghostOriginNote.textContent = `Lune ${ghostSettings.origin} · flotte ×${ghostSettings.fleetSpeed} · tolérance ±${ghostSettings.toleranceMinutes} min. Les systèmes ignorés peuvent raccourcir le trajet : le retour du jeu sera vérifié avant l’envoi.`;
            refs.ghostSlowestSpeed.value = String(getStoredGhostSlowestSpeed());
            updateGhostJapanDateTimeMinimum();
            refs.ghostJapanDateTime.value = getStoredGhostJapanDateTimeValue();
            if (refs.ghostJapanDateTime.value < refs.ghostJapanDateTime.min) {
                refs.ghostJapanDateTime.value = refs.ghostJapanDateTime.min;
            }
            updateGhostTimePreview();
            refs.ghostRunner.classList.add('open');
        }

        function closeGhostRunner() {
            refs.ghostRunner.classList.remove('open');
        }

        function updateGhostJapanDateTimeMinimum() {
            const minimum = getNextGhostJapanMinute();
            refs.ghostJapanDateTime.min = minimum;
            if (refs.ghostJapanDateTime.value && refs.ghostJapanDateTime.value < minimum) {
                refs.ghostJapanDateTime.value = minimum;
            }
        }

        function updateGhostTimePreview() {
            const japanDateTime = normalizeGhostDateTime(refs.ghostJapanDateTime.value);
            const targetMs = ghostWallDateTimeToTimestamp(japanDateTime, GHOST_JAPAN_TIME_ZONE);
            const franceDateTime = formatGhostTimestampInTimeZone(targetMs, GHOST_FRANCE_TIME_ZONE);
            refs.ghostDateTime.value = franceDateTime;
            refs.ghostTimeValue.textContent = franceDateTime
                ? `${formatGhostDateTimeWithJapan(targetMs)} · ` +
                  `${getGhostJapanFranceDifferenceHours(japanDateTime)} h de moins qu’au Japon`
                : 'sélectionnez une date et une heure japonaises';

            const speed = Number(refs.ghostSlowestSpeed.value);
            const suggestion = Number.isFinite(speed) && speed > 0 && franceDateTime
                ? calculateGhostCoordinateSuggestion(targetMs, speed, ghostSettings)
                : null;
            refs.ghostCoordinate100.textContent = formatGhostCoordinateSuggestion(suggestion, targetMs, ghostSettings);
            refs.ghostRunnerConfirm.disabled = !suggestion?.withinTolerance;
        }

        function confirmGhostTime() {
            updateGhostJapanDateTimeMinimum();
            const japanDateTime = normalizeGhostDateTime(refs.ghostJapanDateTime.value);
            if (!japanDateTime || japanDateTime < refs.ghostJapanDateTime.min) {
                refs.ghostTimeValue.textContent =
                    'Choisissez une date et une heure futures (heure du Japon).';
                refs.ghostJapanDateTime.focus();
                return;
            }
            const targetMs = ghostWallDateTimeToTimestamp(japanDateTime, GHOST_JAPAN_TIME_ZONE);
            const franceDateTime = formatGhostTimestampInTimeZone(targetMs, GHOST_FRANCE_TIME_ZONE);
            if (!japanDateTime || !franceDateTime) {
                refs.ghostJapanDateTime.focus();
                return;
            }
            const slowestShipSpeed = Number(refs.ghostSlowestSpeed.value);
            if (!Number.isFinite(slowestShipSpeed) || slowestShipSpeed <= 0) {
                refs.ghostSlowestSpeed.focus();
                return;
            }
            const suggestedCoordinate = calculateGhostCoordinateSuggestion(
                targetMs,
                slowestShipSpeed,
                ghostSettings
            );
            if (!suggestedCoordinate?.withinTolerance) {
                updateGhostTimePreview();
                refs.ghostJapanDateTime.focus();
                return;
            }
            GM_setValue(GHOST_JAPAN_DATETIME_KEY, japanDateTime);
            GM_setValue(GHOST_DATETIME_KEY, franceDateTime);
            GM_setValue(GHOST_TIME_KEY, franceDateTime.slice(11, 16));
            GM_setValue(GHOST_SLOWEST_SPEED_KEY, slowestShipSpeed);
            closeGhostRunner();
            void startGhostAutomation(targetMs, suggestedCoordinate, ghostSettings, slowestShipSpeed);
        }

        function openConstructionRunner() {
            closeSwitchFdvRunner();
            const config = getStoredConfig(7);
            if (!config.constructionLoadingUrl) {
                open(7);
                showError('Configurez la Page de chargement avant de lancer Constructions.');
                refs.constructionLoadingUrl.focus();
                return;
            }
            if (config.namedLinks.length === 0) {
                open(7);
                showError('Configurez au moins une destination nommée avant de lancer Constructions.');
                return;
            }

            closeDropdowns();
            closePanel();
            closeGhostRunner();
            refs.constructionCapacityHelp.textContent =
                `Exemple : 3.3 M devient 3 300 000. Arrondi au supérieur : petites ÷ ` +
                `${formatInteger(config.smallTransporterCapacity)}, grandes ÷ ` +
                `${formatInteger(config.largeTransporterCapacity)}.`;
            refs.constructionOrdersList.replaceChildren();
            constructionCommonAmountInputs.forEach((input) => { input.value = '0'; });
            addConstructionOrderRow();
            planner.reset(config);
            showConstructionRunnerError('');
            updateConstructionCalculation();
            refs.constructionRunner.classList.add('open');
        }

        function closeConstructionRunner() {
            refs.constructionRunner.classList.remove('open');
            showConstructionRunnerError('');
        }

        function showConstructionRunnerError(message) {
            refs.constructionRunnerError.textContent = message;
            refs.constructionRunnerError.classList.toggle('visible', Boolean(message));
        }

        function getConstructionOrderRows() {
            return [...refs.constructionOrdersList.querySelectorAll('.construction-order-row')];
        }

        function addConstructionOrderRow(initialValues = {}) {
            const rows = getConstructionOrderRows();
            if (rows.length >= MAX_CONSTRUCTION_ORDERS) return null;

            const row = document.createElement('article');
            row.className = 'construction-order-row';
            row.innerHTML = `
                <div class="construction-order-header">
                    <span class="construction-order-title"></span>
                    <span class="construction-order-summary">Total : 0 · Petites : 0 · Grandes : 0</span>
                    <button type="button" class="construction-order-remove" title="Supprimer cette ligne" aria-label="Supprimer cette ligne">×</button>
                </div>
                <div class="construction-order-grid">
                    <div class="construction-order-field vehicle">
                        <label>Type de voiture</label>
                        <select class="construction-order-vehicle">
                            <option value="small">Petite voiture</option>
                            <option value="large">Grande voiture</option>
                        </select>
                    </div>
                    <div class="construction-order-field destination">
                        <label>Destination</label>
                        <select class="construction-order-destination"></select>
                    </div>
                </div>
            `;

            const destinationSelect = row.querySelector('.construction-order-destination');
            const config = getStoredConfig(7);
            for (const [index, entry] of config.namedLinks.entries()) {
                const option = document.createElement('option');
                option.value = String(index);
                option.textContent = entry.name;
                destinationSelect.appendChild(option);
            }
            const initialLinkIndex = Number(initialValues.selectedLinkIndex);
            if (Number.isInteger(initialLinkIndex) && config.namedLinks[initialLinkIndex]) {
                destinationSelect.value = String(initialLinkIndex);
            }
            destinationSelect.addEventListener('change', updateConstructionCalculation);
            const vehicleSelect = row.querySelector('.construction-order-vehicle');
            vehicleSelect.value = normalizeConstructionTransporterType(
                initialValues.transporterType
            );
            vehicleSelect.addEventListener('change', updateConstructionCalculation);
            row.querySelector('.construction-order-remove').addEventListener('click', () => {
                if (getConstructionOrderRows().length <= 1) return;
                row.remove();
                updateConstructionCalculation();
            });

            refs.constructionOrdersList.appendChild(row);
            updateConstructionCalculation();
            return row;
        }

        function updateConstructionCalculation() {
            const rows = getConstructionOrderRows();
            const constructionConfig = getStoredConfig(7);
            const commonAmounts = constructionCommonAmountInputs
                .map((input) => parseConstructionMillions(input.value));
            const commonAmountsAreValid = commonAmounts.every((value) => value !== null);
            let cumulativeTotal = 0;
            let cumulativeSmallTransporters = 0;
            let cumulativeLargeTransporters = 0;
            let allRowsAreValid = rows.length > 0 && commonAmountsAreValid;

            rows.forEach((row, index) => {
                row.querySelector('.construction-order-title').textContent = `Ligne ${index + 1}`;
                const values = commonAmounts;
                row.querySelector('.construction-order-destination')
                    .setAttribute('aria-label', `Destination de la ligne ${index + 1}`);
                row.querySelector('.construction-order-vehicle')
                    .setAttribute('aria-label', `Type de voiture de la ligne ${index + 1}`);

                const summary = row.querySelector('.construction-order-summary');
                if (!commonAmountsAreValid) {
                    summary.textContent = 'Montant à compléter';
                } else {
                    const total = values.reduce((sum, value) => sum + value, 0);
                    const smallTransporterCount = Math.ceil(
                        total / constructionConfig.smallTransporterCapacity
                    );
                    const largeTransporterCount = Math.ceil(
                        total / constructionConfig.largeTransporterCapacity
                    );
                    if (!Number.isSafeInteger(total)) {
                        allRowsAreValid = false;
                        summary.textContent = 'Total trop élevé';
                    } else {
                        cumulativeTotal += total;
                        cumulativeSmallTransporters += smallTransporterCount;
                        cumulativeLargeTransporters += largeTransporterCount;
                        const transporterType = normalizeConstructionTransporterType(
                            row.querySelector('.construction-order-vehicle').value
                        );
                        const chosenLabel = transporterType === 'large'
                            ? `Choix : ${formatInteger(largeTransporterCount)} grande(s)`
                            : `Choix : ${formatInteger(smallTransporterCount)} petite(s)`;
                        summary.textContent =
                            `Total : ${formatInteger(total)} · ` +
                            `Petites : ${formatInteger(smallTransporterCount)} · ` +
                            `Grandes : ${formatInteger(largeTransporterCount)} · ${chosenLabel}`;
                    }
                }
            });

            const rowCount = rows.length;
            refs.constructionOrdersCounter.textContent = `${rowCount} / ${MAX_CONSTRUCTION_ORDERS}`;
            refs.constructionAddOrder.disabled = rowCount >= MAX_CONSTRUCTION_ORDERS;
            refs.constructionAddOrder.textContent = rowCount >= MAX_CONSTRUCTION_ORDERS
                ? `Maximum de ${MAX_CONSTRUCTION_ORDERS} lignes atteint`
                : '＋ Ajouter une ligne';
            rows.forEach((row) => {
                row.querySelector('.construction-order-remove').disabled = rowCount <= 1;
            });

            refs.constructionCalculation.textContent = allRowsAreValid
                ? `${rowCount} exécution${rowCount > 1 ? 's' : ''} · ` +
                    `Total réel cumulé : ${formatInteger(cumulativeTotal)} · ` +
                    `Petites : ${formatInteger(cumulativeSmallTransporters)} · ` +
                    `Grandes : ${formatInteger(cumulativeLargeTransporters)}`
                : 'Renseignez des montants R1/R2/R3 valides avant de démarrer.';
        }

        function launchConstructionFromRunner() {
            const config = getStoredConfig(7);
            const rows = getConstructionOrderRows();
            const orders = [];
            const amounts = constructionCommonAmountInputs
                .map((input) => parseConstructionMillions(input.value));
            if (amounts.some((value) => value === null)) {
                showConstructionRunnerError(
                    'R1, R2 et R3 doivent être des montants positifs ou nuls en millions.'
                );
                return;
            }
            for (const [index, row] of rows.entries()) {
                const selectedLinkIndex = Number(
                    row.querySelector('.construction-order-destination').value
                );
                if (!Number.isInteger(selectedLinkIndex) || !config.namedLinks[selectedLinkIndex]) {
                    showConstructionRunnerError(`Ligne ${index + 1} : choisissez une destination valide.`);
                    return;
                }
                orders.push({
                    r1: amounts[0],
                    r2: amounts[1],
                    r3: amounts[2],
                    selectedLinkIndex,
                    transporterType: normalizeConstructionTransporterType(
                        row.querySelector('.construction-order-vehicle').value
                    ),
                });
            }

            showConstructionRunnerError('');
            closeConstructionRunner();
            void startConstructionAutomation({ orders });
        }

        function openSwitchFdvRunner() {
            closeDropdowns();
            closePanel();
            closeConstructionRunner();
            closeGhostRunner();
            refs.switchFdvRunner.classList.add('open');
            refs.switchFdvRoctas.focus();
        }

        function closeSwitchFdvRunner() {
            refs.switchFdvRunner.classList.remove('open');
        }

        function renderAttackTargetsList() {
            const config = getStoredConfig(13);
            const targets = config.links
                .map((url) => ({
                    coordinates: parseAttackCoordinatesFromUrl(url),
                    count: Math.max(0, Math.floor(Number(config.attackCounters[url]) || 0)),
                }))
                .filter((target) => target.coordinates)
                .sort((left, right) =>
                    left.coordinates.galaxy - right.coordinates.galaxy ||
                    left.coordinates.system - right.coordinates.system ||
                    left.coordinates.position - right.coordinates.position
                );

            refs.attackTargetsTotal.textContent =
                `${new URL(attackOrigin()).hostname.split('.')[0]} · ${targets.length} / ${getProfileLinkLimit(13)}`;
            refs.attackTargetsList.replaceChildren();
            if (targets.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'attack-target-empty';
                empty.textContent = 'Aucune coordonnée pour le moment. Dans un rapport d’espionnage envoyé, cliquez sur + pour l’ajouter.';
                refs.attackTargetsList.appendChild(empty);
                return;
            }

            const fragment = document.createDocumentFragment();
            for (const target of targets) {
                const row = document.createElement('div');
                row.className = 'attack-target-entry';
                row.setAttribute('role', 'listitem');

                const remove = document.createElement('button');
                remove.type = 'button';
                remove.className = 'attack-target-remove';
                remove.textContent = '−';
                const coordinateText = `${target.coordinates.galaxy}:${target.coordinates.system}:${target.coordinates.position}`;
                remove.title = `Retirer ${coordinateText} de la liste Attaques`;
                remove.setAttribute('aria-label', remove.title);
                remove.addEventListener('click', (event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    try {
                        toggleAttackReportTarget(target.coordinates);
                        showError('');
                        const updated = getStoredConfig(13);
                        refs.status.textContent =
                            `Attaques : ${updated.links.length} coordonnée(s) suivie(s) après suppression.`;
                    } catch (error) {
                        showError(error instanceof Error ? error.message : String(error));
                    }
                });

                const coordinates = document.createElement('span');
                coordinates.className = 'attack-target-coordinate';
                coordinates.textContent = coordinateText;

                const counter = document.createElement('span');
                counter.className = 'attack-target-count';
                counter.textContent = `Compteur ${formatInteger(target.count)}`;

                row.append(remove, coordinates, counter);
                fragment.appendChild(row);
            }
            refs.attackTargetsList.appendChild(fragment);
        }

        attackTargetsPanelRefresh = () => {
            if (editingProfileId === 13) renderAttackTargetsList();
        };

        function selectedExpeditionTemplate() {
            const option = refs.expeditionTemplate.selectedOptions[0];
            return option?.value ? { id: option.value, name: option.dataset.name } : null;
        }

        function renderExpeditionTemplates(saved = selectedExpeditionTemplate()) {
            const live = readExpeditionTemplates();
            if (live.length) cacheExpeditionTemplates(live);
            const choices = live.length ? live : GM_getValue(expeditionKey('models'), []);
            const selected = resolveExpeditionTemplate(choices, saved);
            const select = refs.expeditionTemplate;
            const option = (id, name, label) => {
                const entry = document.createElement('option');
                entry.value = id;
                entry.dataset.name = name;
                entry.textContent = label;
                return entry;
            };
            const entries = choices.map(({ id, name }) => option(id, name,
                choices.some(other => other.id !== id && other.name === name) ? name + ' · ' + id : name));
            if (!selected) entries.unshift(option('', '', saved
                ? 'Indisponible : ' + saved.name
                : choices.length ? 'Choisir un modèle…' : 'Détection à la prochaine visite'));
            select.replaceChildren(...entries);
            select.value = selected?.id || '';
            select.disabled = !choices.length;
            refs.expeditionModelInfo.textContent = live.length
                ? 'Modèles détectés dans Galaxie. Enregistrez pour appliquer votre choix.'
                : choices.length
                    ? 'Dernière liste de cet univers. Pour la mettre à jour, ouvrez Galaxie.'
                    : 'Ouvrez Galaxie puis revenez ici. Sans choix, seul le modèle nommé EXPE sera accepté.';
        }

        function loadProfileIntoPanel(profileId) {
            editingProfileId = normalizeEditorProfileId(profileId);
            refs.expeditionModels.hidden = editingProfileId !== 9;
            if (editingProfileId === 9) renderExpeditionTemplates(getStoredConfig(9).expeditionTemplate);
            refs.mechaLinks2Group.style.display = editingProfileId === 12 ? 'block' : 'none';

            if ([3, 10, 14].includes(editingProfileId)) {
                const combinedDetails = editingProfileId === 3
                    ? {
                        targets: [9, 1],
                        title: 'Configuration — Expéditions V2 & Ressources',
                        help: 'Le mode combiné exécute Expédition V2, puis Ressources, et termine automatiquement par Forme de vie avec leurs réglages respectifs.',
                        startLabel: 'Lancer Expéditions V2 & Ressources',
                    }
                    : editingProfileId === 10
                      ? {
                          targets: [9, 4],
                          title: 'Configuration — Expédition V2 & Forme de vie',
                          help: 'Le mode combiné exécute Expédition V2 jusqu’au message d’arrêt, puis démarre automatiquement Forme de vie.',
                          startLabel: 'Lancer Expédition V2 & Forme de vie',
                        }
                      : {
                            targets: [9, 13],
                            title: 'Configuration — Expéditions V2 & Attaques',
                            help: 'Le mode combiné exécute Expédition V2 jusqu’au message d’arrêt, puis démarre automatiquement Attaques.',
                            startLabel: 'Lancer Expéditions V2 & Attaques',
                        };
                combinedTargetProfiles = combinedDetails.targets;
                const firstConfig = getStoredConfig(combinedTargetProfiles[0]);
                const secondConfig = getStoredConfig(combinedTargetProfiles[1]);
                refs.panelTitle.textContent = combinedDetails.title;
                refs.help.textContent = combinedDetails.help;
                refs.startUrlGroup.style.display = 'none';
                refs.attackTargetsGroup.style.display = 'none';
                refs.smallVehicleGroup.style.display = 'none';
                refs.linksFieldGroup.style.display = 'none';
                refs.namedLinksFieldGroup.style.display = 'none';
                refs.repeatRow.style.display = 'none';
                refs.combinedConfig.style.display = 'grid';
                refs.save.style.display = 'none';
                refs.combinedResources.textContent =
                    `Configurer ${getProfileLabel(combinedTargetProfiles[0])}`;
                refs.combinedExpeditions.textContent =
                    `Configurer ${getProfileLabel(combinedTargetProfiles[1])}`;
                refs.status.textContent =
                    `${getProfileLabel(combinedTargetProfiles[0])} : ${firstConfig.links.length} lien(s) · ` +
                    `${getProfileLabel(combinedTargetProfiles[1])} : ${secondConfig.links.length} lien(s).`;
                showError('');
                return;
            }

            const config = getStoredConfig(editingProfileId);
            const links =
                config.links.length > 0
                    ? config.links
                    : editingProfileId === 1
                      ? getLegacyLinks()
                      : [];

            refs.panelTitle.textContent = `Configuration — ${getProfileLabel(editingProfileId)}`;
            refs.help.textContent =
                editingProfileId === 2
                    ? 'Le lien de départ est chargé une fois, puis un lien est choisi aléatoirement et rechargé avant chaque boucle.'
                    : editingProfileId === 4
                      ? 'Jusqu’à 14 URL. Une URL et une direction sont choisies aléatoirement une seule fois au lancement.'
                      : editingProfileId === 6
                        ? 'Une URL unique. Import clique sur le maximum, sur Payer, puis récupère l’objet.'
                      : editingProfileId === 7
                          ? 'Utilisez une Page de chargement qui active la planète mère avant chaque transport. Ajoutez jusqu’à 13 liens de flotte vers les destinations, par ordre de priorité.'
                          : editingProfileId === 8
                            ? 'Une URL unique pour Ghost. Elle reste enregistrée dans le stockage privé de Tampermonkey.'
                          : editingProfileId === 9
                            ? 'Enregistrez le lien Galaxie et choisissez le modèle à utiliser sur cet univers. Chaque envoi est vérifié avant le suivant.'
                          : editingProfileId === 11
                            ? 'Une URL unique. Rappatriement sélectionne la flotte, conserve les unités demandées, stationne sur la lune et transfère les ressources.'
                          : editingProfileId === 12
                            ? 'Configurez deux listes de 13 liens. Premier passage : les 9 bâtiments prioritaires. Second passage : les 3 technologies de Liens à traiter 2. Un seul clic par page ; sans bouton disponible, le lien est passé.'
                          : editingProfileId === 13
                            ? 'Configurez la Page de départ fixe ici. Ajoutez et retirez les coordonnées depuis les boutons +/− des rapports d’espionnage envoyés ; la liste ci-dessous est triée et affiche le nombre de chargements.'
                          : editingProfileId === 15
                            ? '13 URL, une par ligne, conservées uniquement dans Tampermonkey. Switch vers Roctas désactive puis sélectionne Roctas sur chaque page, dans l’ordre. Le choix humains est indisponible.'
                    : 'Un lien par ligne. Les adresses sont conservées dans le stockage privé de Tampermonkey, jamais dans le code du script.';
            const usesStartUrl = editingProfileId === 2 || editingProfileId === 13;
            refs.startUrlGroup.style.display = usesStartUrl ? 'block' : 'none';
            refs.attackTargetsGroup.style.display = editingProfileId === 13 ? 'block' : 'none';
            refs.startUrlLabel.textContent = editingProfileId === 13
                ? 'Page de départ fixe'
                : 'Lien de départ';
            refs.startUrlHelp.textContent = editingProfileId === 13
                ? 'Chargée une seule fois au lancement pour lire les slots de flotte.'
                : 'Chargé une seule fois avant le lien choisi aléatoirement.';
            refs.startUrl.value = usesStartUrl ? config.startUrl : '';
            refs.smallVehicleGroup.style.display = editingProfileId === 2 ? 'block' : 'none';
            refs.smallVehicleCount.value =
                editingProfileId === 2 ? String(config.smallVehicleCount) : '6400';
            refs.repatriationDelayGroup.style.display = editingProfileId === 11 ? 'block' : 'none';
            refs.repatriationCompletionDelay.value = String(
                editingProfileId === 11 ? config.repatriationCompletionDelaySeconds : 0
            );
            refs.linksFieldGroup.style.display = [7, 13].includes(editingProfileId) ? 'none' : 'block';
            refs.ghostSettings.style.display = editingProfileId === 8 ? 'grid' : 'none';
            if (editingProfileId === 8) {
                for (const field of refs.ghostSettings.querySelectorAll('input')) {
                    const value = config.ghostSettings[field.name];
                    if (field.type === 'checkbox') field.checked = value;
                    else field.value = value;
                }
            }
            refs.namedLinksFieldGroup.style.display = editingProfileId === 7 ? 'block' : 'none';
            refs.constructionLoadingUrl.value =
                editingProfileId === 7 ? config.constructionLoadingUrl : '';
            refs.constructionSmallCapacity.value = String(
                editingProfileId === 7 ? config.smallTransporterCapacity : CONSTRUCTION_SMALL_TRANSPORTER_CAPACITY
            );
            refs.constructionLargeCapacity.value = String(
                editingProfileId === 7 ? config.largeTransporterCapacity : CONSTRUCTION_LARGE_TRANSPORTER_CAPACITY
            );
            refs.combinedConfig.style.display = 'none';
            const usesSingleUrl = [6, 8, 9, 11].includes(editingProfileId);
            refs.linksLabel.textContent = usesSingleUrl ? 'URL à ouvrir' : 'Liens à traiter';
            refs.textarea.value = editingProfileId === 13 ? '' : links.join('\n');
            refs.mechaLinks2.value = editingProfileId === 12 ? config.mechaLinks2.join('\n') : '';
            refs.textarea.placeholder = usesSingleUrl ? 'https://…' : 'Lien 1\nLien 2\n…';
            refs.textarea.style.minHeight = usesSingleUrl ? '58px' : '';
            refs.namedLinkNames.forEach((input, index) => {
                input.value = editingProfileId === 7 ? config.namedLinks[index]?.name || '' : '';
            });
            refs.namedLinkUrls.forEach((input, index) => {
                input.value = editingProfileId === 7 ? config.namedLinks[index]?.url || '' : '';
            });
            refs.repeat.checked = config.repeat;
            refs.repeatRow.style.display = editingProfileId === 1 ? 'flex' : 'none';
            refs.save.style.display = '';
            showError('');
            updateCounter();
        }

        function updateAttackTargetsList() {
            renderAttackTargetsList();
        }

        function updateCounter() {
            if ([3, 10, 14].includes(editingProfileId)) return;
            if (editingProfileId === 13) {
                updateAttackTargetsList();
                return;
            }
            if (editingProfileId === 12) {
                const count2 = refs.mechaLinks2.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).length;
                refs.mechaLinks2Counter.textContent = `${count2} / 13`;
                refs.mechaLinks2Counter.style.color = count2 === 13 ? '#94a3b8' : '#fcd34d';
            }
            if (editingProfileId === 7) {
                const count = refs.namedLinkNames.reduce((total, input, index) => {
                    return total + (input.value.trim() || refs.namedLinkUrls[index].value.trim() ? 1 : 0);
                }, 0);
                refs.namedLinksCounter.textContent = `${count} / 13`;
                refs.namedLinksCounter.style.color = count > 13 ? '#fecaca' : '#94a3b8';
                return;
            }
            const count = refs.textarea.value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).length;
            const maximum = getProfileLinkLimit(editingProfileId);
            refs.limitLabel.textContent = [12, 15].includes(editingProfileId)
                ? 'Exactement 13 liens'
                : `Minimum 1, maximum ${maximum}`;
            refs.counter.textContent = `${count} / ${maximum}`;
            refs.counter.style.color = [12, 15].includes(editingProfileId) && count !== 13
                ? '#fcd34d'
                : count > maximum
                  ? '#fecaca'
                  : '#94a3b8';
        }

        function showError(message) {
            refs.error.textContent = message;
            refs.error.classList.toggle('visible', Boolean(message));
        }

        function saveFromPanel() {
            if ([3, 10, 14].includes(editingProfileId)) {
                showError('');
                return;
            }

            if (editingProfileId === 7) {
                const constructionLoadingUrl = validateHttpUrl(
                    refs.constructionLoadingUrl.value
                );
                if (!constructionLoadingUrl) {
                    showError(
                        'Ajoutez une Page de chargement valide commençant par http:// ou https://.'
                    );
                    refs.constructionLoadingUrl.focus();
                    return;
                }
                const smallTransporterCapacity = parseConstructionTransporterCapacity(
                    refs.constructionSmallCapacity.value
                );
                if (smallTransporterCapacity === null) {
                    showError('La capacité de la petite voiture doit être un entier positif.');
                    refs.constructionSmallCapacity.focus();
                    return;
                }
                const largeTransporterCapacity = parseConstructionTransporterCapacity(
                    refs.constructionLargeCapacity.value
                );
                if (largeTransporterCapacity === null) {
                    showError('La capacité de la grande voiture doit être un entier positif.');
                    refs.constructionLargeCapacity.focus();
                    return;
                }
                const parsedNamedLinks = parseNamedLinks(
                    refs.namedLinkNames.map((input, index) => ({
                        name: input.value,
                        url: refs.namedLinkUrls[index].value,
                    }))
                );
                if (parsedNamedLinks.error) {
                    showError(parsedNamedLinks.error);
                    return;
                }

                showError('');
                saveConfig(7, {
                    namedLinks: parsedNamedLinks.namedLinks,
                    constructionLoadingUrl,
                    smallTransporterCapacity,
                    largeTransporterCapacity,
                });
                refs.status.textContent =
                    'Constructions : Page de chargement et ' +
                    parsedNamedLinks.namedLinks.length +
                    ' destination(s) enregistrées dans Tampermonkey.';
                return;
            }

            if (editingProfileId === 13) {
                const startUrl = validateHttpUrl(refs.startUrl.value);
                if (!startUrl) {
                    showError('Ajoutez une Page de départ fixe valide commençant par http:// ou https://.');
                    refs.startUrl.focus();
                    return;
                }
                const config = getStoredConfig(13);
                if (new URL(startUrl).origin !== attackOrigin()) {
                    showError('La page de départ doit appartenir à l’univers ' + new URL(attackOrigin()).hostname + '.');
                    refs.startUrl.focus();
                    return;
                }
                const startCoordinatesKey = getAttackCoordinateKey(
                    parseAttackCoordinatesFromUrl(startUrl)
                );
                if (config.links.some((url) => url === startUrl || (
                    startCoordinatesKey &&
                    getAttackCoordinateKey(parseAttackCoordinatesFromUrl(url)) === startCoordinatesKey
                ))) {
                    showError('La Page de départ fixe ne doit pas figurer dans les coordonnées cibles.');
                    refs.startUrl.focus();
                    return;
                }

                showError('');
                saveConfig(13, {
                    links: config.links,
                    startUrl,
                    attackCounters: config.attackCounters,
                });
                refs.status.textContent =
                    `Attaques : Page de départ enregistrée · ${config.links.length} coordonnée(s) suivie(s).`;
                return;
            }

            const parsed = parseLinks(refs.textarea.value, getProfileLinkLimit(editingProfileId));
            if (parsed.error) {
                showError(parsed.error);
                return;
            }
            if ([12, 15].includes(editingProfileId) && parsed.links.length !== 13) {
                showError(`${getProfileLabel(editingProfileId)} nécessite exactement 13 liens valides.`);
                return;
            }
            let mechaLinks2 = [];
            if (editingProfileId === 12) {
                const parsed2 = parseLinks(refs.mechaLinks2.value, 13);
                if (parsed2.error || parsed2.links.length !== 13) {
                    showError('Liens à traiter 2 : ' + (parsed2.error || 'ajoutez exactement 13 liens valides.'));
                    refs.mechaLinks2.focus();
                    return;
                }
                mechaLinks2 = parsed2.links;
            }
            if (editingProfileId === 13 &&
                normalizeAttackTargetLinks(parsed.links).length !== parsed.links.length) {
                showError('Attaques : une même coordonnée ne peut figurer qu’une seule fois.');
                return;
            }

            const usesStartUrl = editingProfileId === 2 || editingProfileId === 13;
            const startUrl = usesStartUrl ? validateHttpUrl(refs.startUrl.value) : '';
            if (usesStartUrl && !startUrl) {
                showError(
                    editingProfileId === 13
                        ? 'Ajoutez une Page de départ fixe valide commençant par http:// ou https://.'
                        : 'Ajoutez un lien de départ valide commençant par http:// ou https://.'
                );
                refs.startUrl.focus();
                return;
            }
            if (editingProfileId === 13 && parsed.links.includes(startUrl)) {
                showError('La Page de départ fixe ne doit pas figurer parmi les URL cibles.');
                return;
            }

            const smallVehicleCount =
                editingProfileId === 2
                    ? parseSmallVehicleCount(refs.smallVehicleCount.value)
                    : 6400;
            if (editingProfileId === 2 && smallVehicleCount === null) {
                showError('Le nombre de petites voitures doit être un nombre entier positif ou nul.');
                refs.smallVehicleCount.focus();
                return;
            }
            const repatriationCompletionDelaySeconds = editingProfileId === 11
                ? parseRepatriationCompletionDelay(refs.repatriationCompletionDelay.value)
                : 0;
            if (editingProfileId === 11 && repatriationCompletionDelaySeconds === null) {
                showError('Le délai de Rappatriement doit être un nombre entier entre 0 et 86 400 secondes.');
                refs.repatriationCompletionDelay.focus();
                return;
            }

            let flightSettings;
            if (editingProfileId === 9) {
                if (new URL(parsed.links[0]).origin !== window.location.origin) {
                    showError('Utilisez une URL Galaxie de cet univers.');
                    return;
                }
                if (!selectedExpeditionTemplate() &&
                    (!refs.expeditionTemplate.disabled || getStoredConfig(9).expeditionTemplate)) {
                    showError('Choisissez un modèle disponible depuis la page Galaxie.');
                    return;
                }
            }
            if (editingProfileId === 8) {
                const values = {};
                for (const field of refs.ghostSettings.querySelectorAll('input')) {
                    values[field.name] = field.type === 'checkbox' ? field.checked : field.value;
                }
                try {
                    flightSettings = parseGhostSettings(values);
                } catch (error) {
                    showError(error.message);
                    return;
                }
            }
            showError('');
            saveConfig(editingProfileId, {
                expeditionTemplate: editingProfileId === 9 ? selectedExpeditionTemplate() : null,
                ghostSettings: flightSettings,
                links: parsed.links,
                mechaLinks2,
                repeat: editingProfileId === 1 && refs.repeat.checked,
                startUrl,
                smallVehicleCount,
                repatriationCompletionDelaySeconds,
            });
            refs.status.textContent = editingProfileId === 12
                ? 'Bâtiments Mecha : 13 + 13 liens enregistrés dans Tampermonkey.'
                : `${getProfileLabel(editingProfileId)} : ${parsed.links.length} lien(s) enregistré(s) dans Tampermonkey.`;

        }

        function refresh() {
            const run = getRunState();
            const isCombinedPanel = [3, 10, 14].includes(editingProfileId);
            const config = isCombinedPanel ? null : getStoredConfig(editingProfileId);
            const profile1Running =
                run.status === 'running' && run.profileId === 1 && !run.combinedMode;
            const profile4Running =
                run.status === 'running' && run.profileId === 4 && !run.combinedMode;
            const profile6Running =
                run.status === 'running' && run.profileId === 6 && !run.combinedMode;
            const profile7Running =
                run.status === 'running' && run.profileId === 7 && !run.combinedMode;
            const profile8Running =
                run.status === 'running' && run.profileId === 8 && !run.combinedMode;
            const profile9Running =
                run.status === 'running' && run.profileId === 9 && !run.combinedMode;
            const profile11Running =
                run.status === 'running' && run.profileId === 11 && !run.combinedMode;
            const profile12Running =
                run.status === 'running' && run.profileId === 12 && !run.combinedMode;
            const profile13Running =
                run.status === 'running' && run.profileId === 13 && !run.combinedMode;
            const profile15Running =
                run.status === 'running' && run.profileId === 15 && !run.combinedMode;
            const simpleActionRunning =
                profile1Running || profile4Running || profile6Running ||
                profile7Running || profile8Running || profile9Running || profile11Running ||
                profile12Running || profile13Running || profile15Running;
            refs.quick1.classList.toggle('running', profile1Running);
            refs.quick4.classList.toggle('running', profile4Running);
            refs.quick6.classList.toggle('running', profile6Running);
            refs.quick7.classList.toggle('running', profile7Running);
            refs.quick8.classList.toggle('running', profile8Running);
            refs.quick9.classList.toggle('running', profile9Running);
            refs.quick11.classList.toggle('running', profile11Running);
            refs.quick12.classList.toggle('running', profile12Running);
            refs.quick13.classList.toggle('running', profile13Running);
            refs.quick15.classList.toggle('running', profile15Running);
            refs.simpleMenuToggle.classList.toggle('running', simpleActionRunning);
            const queuedSequence = GM_getValue(ACTION_SEQUENCE_KEY, null);
            const busy = run.status === 'running' || Boolean(queuedSequence);
            refs.actionButtons.forEach(button => {
                if (button.disabled !== busy) button.disabled = busy;
            });
            if (refs.cancelActions.hidden === busy) refs.cancelActions.hidden = !busy;
            const disabled = selectedActionIds.length === 0 || busy;
            if (refs.executeActions.disabled !== disabled) refs.executeActions.disabled = disabled;
            let executeText;
            if (queuedSequence) {
                executeText = `Séquence ${queuedSequence.index + 1}/${queuedSequence.actions.length} en cours…`;
            } else if (run.status === 'running') {
                executeText = 'Séquence en cours…';
            } else if (selectedActionIds.length > 0) {
                executeText = `Exécuter · ${selectedActionIds.length} action${selectedActionIds.length > 1 ? 's' : ''}`;
            } else {
                executeText = 'Exécuter';
            }

            if (refs.executeActions.textContent !== executeText) refs.executeActions.textContent = executeText;
            const debugText = formatDebugProgress(run);
            const debugWasDismissed =
                Boolean(run.runId) && GM_getValue(DEBUG_DISMISSED_RUN_KEY, '') === run.runId;
            if (refs.debugProgressContent.textContent !== debugText) refs.debugProgressContent.textContent = debugText;
            const display = debugText && !debugWasDismissed ? 'grid' : 'none';
            if (refs.debugProgress.style.display !== display) refs.debugProgress.style.display = display;
            refs.debugProgress.classList.toggle('running', run.status === 'running');
            refs.debugProgress.classList.toggle('completed', run.status === 'completed');
            refs.debugProgress.classList.toggle(
                'error',
                run.status === 'error' || run.status === 'needs-actions'
            );

            let statusText;
            if (run.message) {
                statusText = run.message;
            } else if (isCombinedPanel) {
                const targets = editingProfileId === 3
                    ? [9, 1]
                    : [9, 4];
                const firstConfig = getStoredConfig(targets[0]);
                const secondConfig = getStoredConfig(targets[1]);
                statusText =
                    `${getProfileLabel(targets[0])} : ${firstConfig.links.length} lien(s) · ` +
                    `${getProfileLabel(targets[1])} : ${secondConfig.links.length} lien(s).`;
            } else if (editingProfileId === 7 && !config.constructionLoadingUrl) {
                statusText =
                    'Constructions : configurez la Page de chargement.';
            } else if (editingProfileId === 12) {
                statusText = `Bâtiments Mecha : liste 1 — ${config.links.length}/13 liens ; ` +
                    `Liens à traiter 2 — ${config.mechaLinks2.length}/13 liens.`;
            } else if (editingProfileId === 13) {
                statusText = !config.startUrl
                    ? 'Attaques : configurez la Page de départ fixe.'
                    : config.links.length > 0
                      ? `Attaques : ${config.links.length}/200 coordonnées suivies · Page de départ prête.`
                      : 'Attaques : ajoutez une coordonnée depuis le bouton + d’un rapport d’espionnage envoyé.';
            } else if (config.links.length > 0) {
                statusText =
                    `${getProfileLabel(editingProfileId)} : ${config.links.length} lien(s) prêt(s).`;
            } else {
                statusText =
                    `${getProfileLabel(editingProfileId)} : configurez les liens.`;
            }
            if (refs.status.textContent !== statusText) refs.status.textContent = statusText;
        }

        return {
            open,
            openConstructionRunner,
            openGhostRunner,
            openSwitchFdvRunner,
            restoreFleetCenter: fleetCenter.restore,
            closePendingRunners: () => {
                closeConstructionRunner();
                closeGhostRunner();
                closeSwitchFdvRunner();
            },
            refresh,
            showError,
            onExpeditionTemplatesChanged() {
                if (editingProfileId === 9 && refs.panel.classList.contains('open')) {
                    renderExpeditionTemplates(selectedExpeditionTemplate() || getStoredConfig(9).expeditionTemplate);
                }
            },
            showConstructionError: showConstructionRunnerError,
            isMounted: () => host.isConnected && document.documentElement.contains(host),
        };
    }

    async function startFromStoredConfiguration(profileId = 1, options = {}) {
        const normalizedProfileId = normalizeProfileId(profileId);
        if (normalizedProfileId === 12) {
            cancelPendingActionSequence(12);
            const ui = await ensureUi();
            ui.showError('Bâtiments Mecha a été retiré des actions disponibles.');
            ui.refresh();
            return;
        }
        const config = getStoredConfig(normalizedProfileId);
        if (config.links.length === 0) {
            const ui = await ensureUi();
            ui.open(normalizedProfileId);
            ui.showError(
                normalizedProfileId === 13
                    ? 'Ajoutez au moins une coordonnée avec le bouton + d’un rapport d’espionnage envoyé avant de lancer Attaques.'
                    : `Enregistrez au moins un lien pour ${getProfileLabel(normalizedProfileId)} avant de lancer.`
            );
            ui.refresh();
            return;
        }

        if (normalizedProfileId === 2 && !config.startUrl) {
            const ui = await ensureUi();
            ui.open(2);
            ui.showError('Configurez le lien de départ d’Expéditions avant de lancer.');
            ui.refresh();
            return;
        }
        if (normalizedProfileId === 12 && config.links.length !== 13) {
            const ui = await ensureUi();
            ui.open(12);
            ui.showError('Configurez exactement 13 liens pour Bâtiments Mecha avant de lancer.');
            ui.refresh();
            return;
        }
        if (normalizedProfileId === 13 && !config.startUrl) {
            const ui = await ensureUi();
            ui.open(13);
            ui.showError('Configurez la Page de départ fixe d’Attaques avant de lancer.');
            ui.refresh();
            return;
        }

        if (normalizedProfileId === 4) {
            await startLifeformAutomation();
            await associateQueuedActionWithCurrentRun(normalizedProfileId);
            return;
        }
        if (normalizedProfileId === 6) {
            await startImportAutomation();
            await associateQueuedActionWithCurrentRun(normalizedProfileId);
            return;
        }
        if (normalizedProfileId === 7) {
            const ui = await ensureUi();
            ui.openConstructionRunner();
            return;
        }
        if (normalizedProfileId === 8) {
            const ui = await ensureUi();
            ui.openGhostRunner();
            return;
        }
        if (normalizedProfileId === 9) {
            await startExpeditionV2Automation();
            await associateQueuedActionWithCurrentRun(normalizedProfileId);
            return;
        }
        if (normalizedProfileId === 11) {
            await startRepatriationAutomation();
            await associateQueuedActionWithCurrentRun(normalizedProfileId);
            return;
        }
        if (normalizedProfileId === 12) {
            await startMechaAutomation();
            await associateQueuedActionWithCurrentRun(normalizedProfileId);
            return;
        }
        if (normalizedProfileId === 13) {
            await startAttackAutomation();
            await associateQueuedActionWithCurrentRun(normalizedProfileId);
            return;
        }
        if (normalizedProfileId === 15) {
            await startSwitchFdvAutomation();
            await associateQueuedActionWithCurrentRun(normalizedProfileId);
            return;
        }

        await startAutomation(normalizedProfileId, config.links, {
            actionSequence: Boolean(options.actionSequence),
        });
        await associateQueuedActionWithCurrentRun(normalizedProfileId);
    }

    async function startActionSequence(profileIds) {
        const ui = await ensureUi();
        if (!Array.isArray(profileIds) || profileIds.length === 0) {
            ui.showError('Sélectionnez au moins une action avant de cliquer sur Exécuter.');
            return false;
        }
        if (getRunState().status === 'running' || GM_getValue(ACTION_SEQUENCE_KEY, null)) {
            ui.showError('Une action ou une séquence est déjà en cours. Attendez sa fin ou arrêtez-la avant d’en lancer une autre.');
            return false;
        }

        for (const profileId of profileIds) {
            const configError = getActionSequenceConfigurationError(profileId);
            if (configError) {
                ui.open(profileId);
                ui.showError(configError);
                ui.refresh();
                return false;
            }
        }

        const sequence = {
            sequenceId: createRunId(),
            actions: profileIds.slice(),
            index: 0,
            status: 'running',
            activeRunId: '',
            startedAt: Date.now(),
        };
        GM_setValue(ACTION_SEQUENCE_KEY, sequence);
        await startNextQueuedAction(sequence.sequenceId);
        return true;
    }

    function getActionSequenceConfigurationError(profileId) {
        const config = getStoredConfig(profileId);
        if (profileId === 7) {
            if (!config.constructionLoadingUrl || config.namedLinks.length === 0) {
                return 'Configurez la Page de chargement et au moins une destination dans Constructions.';
            }
            return '';
        }
        if (profileId === 12) {
            return config.links.length === 13 && config.mechaLinks2.length === 13
                ? ''
                : 'Configurez exactement 13 liens dans chacune des deux listes de Bâtiments Mecha.';
        }
        if (profileId === 13) {
            return config.startUrl && config.links.length > 0
                ? ''
                : 'Configurez la Page de départ fixe et ajoutez au moins une coordonnée depuis un rapport d’espionnage dans Attaques.';
        }
        if (profileId === 15) {
            return config.links.length === 13
                ? ''
                : 'Configurez exactement 13 liens dans Switch FDV.';
        }
        if (profileId === 9) {
            return config.links.length === 1 ? '' : 'Configurez l’URL unique d’Expédition V2.';
        }
        if (config.links.length === 0) {
            return `Configurez au moins un lien pour ${getProfileLabel(profileId)}.`;
        }
        return '';
    }

    async function startNextQueuedAction(sequenceId) {
        const sequence = GM_getValue(ACTION_SEQUENCE_KEY, null);
        if (!sequence || sequence.sequenceId !== sequenceId || sequence.status !== 'running') return;
        if (sequence.index >= sequence.actions.length) return;

        const profileId = sequence.actions[sequence.index];
        GM_setValue(ACTION_SEQUENCE_KEY, {
            ...sequence,
            currentProfileId: profileId,
            activeRunId: '',
        });
        const ui = await ensureUi();
        if (GM_getValue(ACTION_SEQUENCE_KEY, null)?.sequenceId !== sequenceId) return;
        ui.refresh();
        await startFromStoredConfiguration(profileId, { actionSequence: true });
        await associateQueuedActionWithCurrentRun(profileId);
    }

    async function associateQueuedActionWithCurrentRun(profileId, explicitRunId = '') {
        const sequence = GM_getValue(ACTION_SEQUENCE_KEY, null);
        const run = getRunState();
        const runId = explicitRunId || run.runId;
        if (
            !sequence || sequence.status !== 'running' ||
            sequence.actions[sequence.index] !== profileId ||
            !runId || run.runId !== runId || run.profileId !== profileId || run.status !== 'running'
        ) return;
        GM_setValue(ACTION_SEQUENCE_KEY, { ...sequence, activeRunId: runId });
    }

    async function completeQueuedAction(runId) {
        const sequence = GM_getValue(ACTION_SEQUENCE_KEY, null);
        const run = getRunState();
        if (
            !sequence || sequence.status !== 'running' ||
            run.runId !== runId || run.status !== 'completed' ||
            sequence.actions[sequence.index] !== run.profileId ||
            (sequence.activeRunId && sequence.activeRunId !== runId)
        ) return;

        const nextIndex = sequence.index + 1;
        if (nextIndex >= sequence.actions.length) {
            GM_deleteValue(ACTION_SEQUENCE_KEY);
            GM_setValue(RUN_KEY, {
                ...run,
                message: `Séquence terminée : ${sequence.actions.map(getProfileLabel).join(' → ')}.`,
                updatedAt: Date.now(),
            });
            refreshUi();
            return;
        }

        GM_setValue(ACTION_SEQUENCE_KEY, {
            ...sequence,
            index: nextIndex,
            activeRunId: '',
        });
        await startNextQueuedAction(sequence.sequenceId);
    }

    async function resumeQueuedActionSequence() {
        const sequence = GM_getValue(ACTION_SEQUENCE_KEY, null);
        if (!sequence || sequence.status !== 'running') return;
        const run = getRunState();
        if (run.status === 'running') return;
        if (
            sequence.activeRunId && run.runId === sequence.activeRunId &&
            run.status === 'completed' && sequence.actions[sequence.index] === run.profileId
        ) {
            await completeQueuedAction(run.runId);
            return;
        }
        if (!sequence.activeRunId && sequence.currentProfileId === sequence.actions[sequence.index]) {
            await startNextQueuedAction(sequence.sequenceId);
        }
    }

    function cancelPendingActionSequence(profileId) {
        const sequence = GM_getValue(ACTION_SEQUENCE_KEY, null);
        const run = getRunState();
        if (
            !sequence || sequence.currentProfileId !== profileId ||
            (run.status === 'running' && run.profileId === profileId)
        ) return;
        GM_deleteValue(ACTION_SEQUENCE_KEY);
        refreshUi();
    }

    async function startExpeditionV2ResourcesAutomation() {
        const expeditionV2Config = getStoredConfig(9);
        const resourcesConfig = getStoredConfig(1);
        const lifeformConfig = getStoredConfig(4);
        const errors = [];

        if (expeditionV2Config.links.length !== 1) {
            errors.push('Ajoutez l’URL unique dans Expédition V2.');
        }
        if (resourcesConfig.links.length === 0) {
            errors.push('Ajoutez au moins un lien dans Ressources.');
        }
        if (lifeformConfig.links.length === 0) {
            errors.push('Ajoutez au moins une URL dans Forme de vie.');
        }

        if (errors.length > 0) {
            const ui = await ensureUi();
            ui.open(3);
            ui.showError(errors.join(' '));
            ui.refresh();
            return;
        }

        await startExpeditionV2Automation({
            combinedMode: true,
            combinedKind: 'expedition-v2-resources-lifeform',
            nextProfileId: 1,
        });
    }

    async function startExpeditionsLifeformAutomation() {
        const expeditionsConfig = getStoredConfig(2);
        const lifeformConfig = getStoredConfig(4);
        const errors = [];

        if (expeditionsConfig.links.length === 0) {
            errors.push('Ajoutez au moins un lien dans Expéditions.');
        }
        if (!expeditionsConfig.startUrl) {
            errors.push('Ajoutez le lien de départ dans Expéditions.');
        }
        if (lifeformConfig.links.length === 0) {
            errors.push('Ajoutez au moins une URL dans Forme de vie.');
        }

        if (errors.length > 0) {
            const ui = await ensureUi();
            ui.open(5);
            ui.showError(errors.join(' '));
            ui.refresh();
            return;
        }

        await startAutomation(2, expeditionsConfig.links, {
            combinedMode: true,
            combinedKind: 'expeditions-lifeform',
            nextProfileId: 4,
        });
    }

    async function startExpeditionV2LifeformAutomation() {
        const expeditionV2Config = getStoredConfig(9);
        const lifeformConfig = getStoredConfig(4);
        const errors = [];

        if (expeditionV2Config.links.length !== 1) {
            errors.push('Ajoutez l’URL unique dans Expédition V2.');
        }
        if (lifeformConfig.links.length === 0) {
            errors.push('Ajoutez au moins une URL dans Forme de vie.');
        }

        if (errors.length > 0) {
            const ui = await ensureUi();
            ui.open(10);
            ui.showError(errors.join(' '));
            ui.refresh();
            return;
        }

        await startExpeditionV2Automation({
            combinedMode: true,
            combinedKind: 'expedition-v2-lifeform',
            nextProfileId: 4,
        });
    }

    async function startExpeditionV2AttacksAutomation() {
        const expeditionV2Config = getStoredConfig(9);
        const attacksConfig = getStoredConfig(13);
        const errors = [];

        if (expeditionV2Config.links.length !== 1) {
            errors.push('Ajoutez l’URL unique dans Expédition V2.');
        }
        if (!attacksConfig.startUrl) {
            errors.push('Ajoutez la Page de départ fixe dans Attaques.');
        }
        if (attacksConfig.links.length === 0) {
            errors.push('Ajoutez au moins une coordonnée avec le bouton + d’un rapport d’espionnage envoyé dans Attaques.');
        }

        if (errors.length > 0) {
            const ui = await ensureUi();
            ui.open(14);
            ui.showError(errors.join(' '));
            ui.refresh();
            return;
        }

        await startExpeditionV2Automation({
            combinedMode: true,
            combinedKind: 'expedition-v2-attacks',
            nextProfileId: 13,
        });
    }

    async function startAutomation(profileId, links, options = {}) {
        const normalizedProfileId = normalizeProfileId(profileId);
        const config = getStoredConfig(normalizedProfileId);
        const initialLinkIndex =
            normalizedProfileId === 2 ? getSecureRandomIndex(links.length) : 0;
        const now = Date.now();
        const runId = createRunId();
        const run = {
            runId,
            profileId: normalizedProfileId,
            status: 'running',
            actionSequence: Boolean(options.actionSequence),
            combinedMode: Boolean(options.combinedMode),
            combinedKind: typeof options.combinedKind === 'string' ? options.combinedKind : '',
            nextProfileId:
                Number(options.nextProfileId) === 1 || Number(options.nextProfileId) === 2 ||
                Number(options.nextProfileId) === 4
                    ? Number(options.nextProfileId)
                    : null,
            phase: normalizedProfileId === 2 ? 'open-start-page' : 'open-link',
            currentLinkIndex: initialLinkIndex,
            nextStepIndex: 0,
            cycleNumber: 1,
            targetExecutions: null,
            skippedCount: 0,
            startedAt: now,
            updatedAt: now,
            message:
                normalizedProfileId === 2
                    ? 'Expéditions — ouverture du lien de départ…'
                    : `Ressources — ouverture du lien 1 sur ${links.length}…`,
        };

        GM_setValue(RUN_KEY, run);
        await setThisTabRunId(runId);
        if (!getActiveRun(runId)) return;
        refreshUi();
        navigateToUrl(
            normalizedProfileId === 2 ? config.startUrl : links[initialLinkIndex],
            true
        );
    }

    async function startLifeformAutomation(options = {}) {
        const config = getStoredConfig(4);
        if (config.links.length === 0) {
            const ui = await ensureUi();
            ui.open(4);
            ui.showError('Ajoutez au moins une URL dans Forme de vie avant de lancer.');
            ui.refresh();
            return;
        }

        const currentLinkIndex = getSecureRandomIndex(config.links.length);
        const directionKeys = Object.keys(LIFEFORM_DIRECTIONS);
        const lifeformDirection = directionKeys[getSecureRandomIndex(directionKeys.length)];
        const now = Date.now();
        const runId = createRunId();
        const run = {
            runId,
            profileId: 4,
            status: 'running',
            combinedMode: Boolean(options.combinedMode),
            combinedKind: typeof options.combinedKind === 'string' ? options.combinedKind : '',
            nextProfileId: null,
            phase: 'lifeform-open-link',
            currentLinkIndex,
            lifeformDirection,
            lifeformLoopNumber: 1,
            lifeformPendingDelayMs: 0,
            lifeformPendingDelayLabel: '',
            startedAt: now,
            updatedAt: now,
            message:
                `Forme de vie — ouverture de l’URL ${currentLinkIndex + 1}/${config.links.length} ` +
                `et direction ${lifeformDirection === 'next' ? 'suivante' : 'précédente'} conservée…`,
        };

        GM_setValue(RUN_KEY, run);
        await setThisTabRunId(runId);
        if (!getActiveRun(runId)) return;
        refreshUi();
        navigateToUrl(config.links[currentLinkIndex], true);
    }

    async function resumeLifeformAutomation(runId) {
        try {
            let run = getActiveRun(runId);
            if (!run || run.profileId !== 4) return;

            const config = getStoredConfig(4);
            const selectedUrl = config.links[run.currentLinkIndex];
            if (!selectedUrl) {
                throw new Error('L’URL Forme de vie choisie n’existe plus dans la configuration.');
            }
            if (!LIFEFORM_DIRECTIONS[run.lifeformDirection]) {
                throw new Error('La direction Forme de vie enregistrée est invalide.');
            }

            if (run.phase === 'lifeform-open-link') {
                if (!isConfiguredPage(selectedUrl, window.location.href)) {
                    navigateToUrl(selectedUrl, false);
                    return;
                }

                const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                if (renderResult.timedOut) {
                    throw new Error('L’URL Forme de vie ne s’est pas chargée à temps.');
                }
                if (!getActiveRun(runId)) return;

                updateRun(runId, {
                    phase: 'lifeform-precheck',
                    lifeformPendingDelayMs: getRandomDelayMs(
                        LIFEFORM_DELAY_MIN_MS,
                        LIFEFORM_DELAY_MAX_MS
                    ),
                    lifeformPendingDelayLabel: 'le chargement de l’URL',
                    message: 'Forme de vie — URL chargée, préparation de la découverte…',
                });
            } else {
                const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                if (renderResult.timedOut) {
                    throw new Error('La page Forme de vie ne s’est pas stabilisée à temps.');
                }
            }

            while (true) {
                run = getActiveRun(runId);
                if (!run) return;

                if (Number(run.lifeformPendingDelayMs) > 0) {
                    const canContinue = await consumeLifeformDelay(runId);
                    if (!canContinue) return;
                    continue;
                }

                if (run.phase === 'lifeform-discover') {
                    updateRun(runId, {
                        message:
                            `Forme de vie — boucle ${run.lifeformLoopNumber} — ` +
                            'action 2/4 : cliquer sur Découverte…',
                    });
                    refreshUi();
                    const discoverButton = await waitForElement(LIFEFORM_DISCOVER_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'lifeform-direction',
                        lifeformPendingDelayMs: getRandomDelayMs(
                            LIFEFORM_DELAY_MIN_MS,
                            LIFEFORM_DELAY_MAX_MS
                        ),
                        lifeformPendingDelayLabel: 'l’action Découverte',
                    });
                    discoverButton.click();
                    continue;
                }

                if (run.phase === 'lifeform-direction') {
                    const directionSelector = LIFEFORM_DIRECTIONS[run.lifeformDirection];
                    const directionLabel = run.lifeformDirection === 'next' ? 'suivante' : 'précédente';
                    updateRun(runId, {
                        message:
                            `Forme de vie — boucle ${run.lifeformLoopNumber} — ` +
                            `action 3/4 : direction ${directionLabel} conservée…`,
                    });
                    refreshUi();
                    const directionButton = await waitForElement(directionSelector, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'lifeform-read-slots',
                        lifeformPendingDelayMs: getRandomDelayMs(
                            LIFEFORM_DELAY_MIN_MS,
                            LIFEFORM_DELAY_MAX_MS
                        ),
                        lifeformPendingDelayLabel: `le clic direction ${directionLabel}`,
                    });
                    directionButton.click();
                    await delay(0);
                    if (!getActiveRun(runId)) return;
                    continue;
                }

                if (run.phase === 'lifeform-precheck' || run.phase === 'lifeform-read-slots') {
                    const precheck = run.phase === 'lifeform-precheck';
                    updateRun(runId, {
                        message: precheck ? 'Forme de vie — vérification des places libres…' :
                            `Forme de vie — boucle ${run.lifeformLoopNumber} — ` +
                            'action 4/4 : lecture des slots…',
                    });
                    refreshUi();
                    const slots = await readLifeformSlots(ELEMENT_TIMEOUT_MS);
                    if (!getActiveRun(runId)) return;

                    if (slots.used === slots.maximum) {
                        const completedRun = getActiveRun(runId);
                        if (!completedRun) return;
                        GM_setValue(RUN_KEY, {
                            ...completedRun,
                            status: 'completed',
                            updatedAt: Date.now(),
                            message:
                                `Forme de vie terminée après ${precheck ? 0 : completedRun.lifeformLoopNumber} boucle(s) : ` +
                                `${slots.used}/${slots.maximum} slots utilisés.`,
                        });
                        await clearThisTabRunId(runId);
                        refreshUi();
                        await completeQueuedAction(runId);
                        return;
                    }

                    const stalled = !precheck && slots.used <= run.lifeformMaxUsed
                        ? (run.lifeformStalledRounds || 0) + 1 : 0;
                    if (stalled >= LIFEFORM_MAX_STALLED_ROUNDS) {
                        throw new Error(`Forme de vie : aucune progression depuis ${stalled} tours (${slots.used}/${slots.maximum}).`);
                    }
                    const nextLoop = precheck ? 1 : run.lifeformLoopNumber + 1;
                    if (nextLoop > LIFEFORM_MAX_ROUNDS) {
                        throw new Error(`Forme de vie : limite de ${LIFEFORM_MAX_ROUNDS} tours atteinte.`);
                    }
                    updateRun(runId, {
                        phase: 'lifeform-discover',
                        lifeformLoopNumber: nextLoop,
                        lifeformMaxUsed: Math.max(run.lifeformMaxUsed ?? 0, slots.used),
                        lifeformStalledRounds: stalled,
                        lifeformPendingDelayMs: getRandomDelayMs(
                            LIFEFORM_DELAY_MIN_MS,
                            LIFEFORM_DELAY_MAX_MS
                        ),
                        lifeformPendingDelayLabel: 'la lecture des slots',
                        message:
                            `Forme de vie — slots ${slots.used}/${slots.maximum}, ` +
                            `démarrage de la boucle ${nextLoop}…`,
                    });
                    refreshUi();
                    continue;
                }

                throw new Error(`Phase Forme de vie inconnue : ${run.phase}`);
            }
        } catch (error) {
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    async function consumeLifeformDelay(runId) {
        const run = getActiveRun(runId);
        if (!run) return false;

        const delayMs = Math.max(0, Math.floor(Number(run.lifeformPendingDelayMs) || 0));
        if (delayMs === 0) return true;

        const label = run.lifeformPendingDelayLabel || 'l’action précédente';
        updateRun(runId, {
            message:
                `Forme de vie — boucle ${run.lifeformLoopNumber} — attente aléatoire ` +
                `${(delayMs / 1000).toFixed(2)} s après ${label}…`,
        });
        refreshUi();
        await delay(delayMs);
        if (!getActiveRun(runId)) return false;

        updateRun(runId, {
            lifeformPendingDelayMs: 0,
            lifeformPendingDelayLabel: '',
        });
        refreshUi();
        return true;
    }

    async function startImportAutomation() {
        const config = getStoredConfig(6);
        if (config.links.length !== 1) {
            const ui = await ensureUi();
            ui.open(6);
            ui.showError('Configurez l’URL unique d’Import avant de lancer.');
            ui.refresh();
            return;
        }

        const now = Date.now();
        const runId = createRunId();
        const run = {
            runId,
            profileId: 6,
            status: 'running',
            combinedMode: false,
            combinedKind: '',
            nextProfileId: null,
            phase: 'import-open-link',
            currentLinkIndex: 0,
            importPendingDelayMs: 0,
            importPendingDelayLabel: '',
            startedAt: now,
            updatedAt: now,
            message: 'Import — action 1/4 : ouverture de l’URL configurée…',
        };

        GM_setValue(RUN_KEY, run);
        await setThisTabRunId(runId);
        if (!getActiveRun(runId)) return;
        refreshUi();
        navigateToUrl(config.links[0], true);
    }

    async function resumeImportAutomation(runId) {
        try {
            let run = getActiveRun(runId);
            if (!run || run.profileId !== 6) return;

            const config = getStoredConfig(6);
            const importUrl = config.links[0];
            if (!importUrl) {
                throw new Error('L’URL Import n’est plus configurée.');
            }

            if (run.phase === 'import-open-link') {
                if (!isConfiguredPage(importUrl, window.location.href)) {
                    navigateToUrl(importUrl, false);
                    return;
                }

                const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                if (renderResult.timedOut) {
                    throw new Error('La page Import ne s’est pas chargée à temps.');
                }
                if (!getActiveRun(runId)) return;

                updateRun(runId, {
                    phase: 'import-max',
                    importPendingDelayMs: getRandomDelayMs(
                        IMPORT_DELAY_MIN_MS,
                        IMPORT_DELAY_MAX_MS
                    ),
                    importPendingDelayLabel: 'le chargement de l’URL',
                    message: 'Import — URL chargée, préparation du montant maximum…',
                });
            } else {
                const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                if (renderResult.timedOut) {
                    throw new Error('La page Import ne s’est pas stabilisée à temps.');
                }
            }

            while (true) {
                run = getActiveRun(runId);
                if (!run) return;

                if (Number(run.importPendingDelayMs) > 0) {
                    const canContinue = await consumeImportDelay(runId);
                    if (!canContinue) return;
                    continue;
                }

                if (run.phase === 'import-max') {
                    updateRun(runId, {
                        message: 'Import — action 2/4 : sélectionner le maximum disponible…',
                    });
                    refreshUi();
                    const maxButton = await waitForElement(IMPORT_MAX_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'import-pay',
                        importPendingDelayMs: getRandomDelayMs(
                            IMPORT_DELAY_MIN_MS,
                            IMPORT_DELAY_MAX_MS
                        ),
                        importPendingDelayLabel: 'le clic sur maximum',
                    });
                    maxButton.click();
                    continue;
                }

                if (run.phase === 'import-pay') {
                    updateRun(runId, {
                        message: 'Import — action 3/4 : cliquer sur Payer…',
                    });
                    refreshUi();
                    const payButton = await waitForElement(IMPORT_PAY_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'import-take',
                        importPendingDelayMs: getRandomDelayMs(
                            IMPORT_DELAY_MIN_MS,
                            IMPORT_DELAY_MAX_MS
                        ),
                        importPendingDelayLabel: 'le clic sur Payer',
                    });
                    payButton.click();
                    continue;
                }

                if (run.phase === 'import-take') {
                    updateRun(runId, {
                        message: 'Import — action 4/4 : prendre l’objet…',
                    });
                    refreshUi();
                    const takeButton = await waitForElement(IMPORT_TAKE_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    const activeRun = getActiveRun(runId);
                    if (!activeRun) return;

                    GM_setValue(RUN_KEY, {
                        ...activeRun,
                        status: 'completed',
                        phase: 'import-completed',
                        updatedAt: Date.now(),
                        message:
                            'Import terminé : maximum sélectionné, paiement déclenché et objet récupéré.',
                    });
                    void clearThisTabRunId(runId);
                    refreshUi();
                    takeButton.click();
                    await completeQueuedAction(runId);
                    return;
                }

                throw new Error(`Phase Import inconnue : ${run.phase}`);
            }
        } catch (error) {
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    async function consumeImportDelay(runId) {
        const run = getActiveRun(runId);
        if (!run) return false;

        const delayMs = Math.max(0, Math.floor(Number(run.importPendingDelayMs) || 0));
        if (delayMs === 0) return true;

        const label = run.importPendingDelayLabel || 'l’action précédente';
        updateRun(runId, {
            message:
                `Import — attente aléatoire ${(delayMs / 1000).toFixed(2)} s après ${label}…`,
        });
        refreshUi();
        await delay(delayMs);
        if (!getActiveRun(runId)) return false;

        updateRun(runId, {
            importPendingDelayMs: 0,
            importPendingDelayLabel: '',
        });
        refreshUi();
        return true;
    }

    async function startRepatriationAutomation() {
        const config = getStoredConfig(11);
        if (config.links.length !== 1) {
            const ui = await ensureUi();
            ui.open(11);
            ui.showError('Configurez l’URL unique de Rappatriement avant de lancer.');
            ui.refresh();
            return;
        }

        const now = Date.now();
        const runId = createRunId();
        const run = {
            runId,
            profileId: 11,
            status: 'running',
            combinedMode: false,
            combinedKind: '',
            nextProfileId: null,
            phase: 'repatriation-open-link',
            currentLinkIndex: 0,
            repatriationFleetFieldIndex: 0,
            repatriationPendingDelayMs: 0,
            repatriationPendingDelayLabel: '',
            repatriationCompletionDelayMs: config.repatriationCompletionDelaySeconds * 1000,
            startedAt: now,
            updatedAt: now,
            message: 'Rappatriement — action 1/3 : ouverture de l’URL configurée…',
        };

        GM_setValue(RUN_KEY, run);
        await setThisTabRunId(runId);
        if (!getActiveRun(runId)) return;
        refreshUi();
        navigateToUrl(config.links[0], true);
    }

    async function resumeRepatriationAutomation(runId) {
        try {
            let run = getActiveRun(runId);
            if (!run || run.profileId !== 11) return;

            const config = getStoredConfig(11);
            const configuredUrl = config.links[0];
            if (!configuredUrl) {
                throw new Error('L’URL Rappatriement n’est plus configurée.');
            }

            while (true) {
                run = getActiveRun(runId);
                if (!run) return;

                if (Number(run.repatriationPendingDelayMs) > 0) {
                    const canContinue = await consumeRepatriationDelay(runId);
                    if (!canContinue) return;
                    continue;
                }

                if (run.phase === 'repatriation-completion-delay') {
                    const activeRun = getActiveRun(runId);
                    if (!activeRun) return;
                    GM_setValue(RUN_KEY, {
                        ...activeRun,
                        status: 'completed',
                        phase: 'repatriation-completed',
                        updatedAt: Date.now(),
                        message:
                            'Rappatriement terminé : flotte stationnée sur la lune avec les ressources prévues.',
                    });
                    void clearThisTabRunId(runId);
                    refreshUi();
                    await completeQueuedAction(runId);
                    return;
                }

                if (run.phase === 'repatriation-open-link') {
                    if (!isConfiguredPage(configuredUrl, window.location.href)) {
                        navigateToUrl(configuredUrl, false);
                        return;
                    }

                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error('La page Rappatriement ne s’est pas chargée à temps.');
                    }
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'repatriation-send-all',
                        repatriationPendingDelayMs: getRandomDelayMs(
                            REPATRIATION_DELAY_MIN_MS,
                            REPATRIATION_DELAY_MAX_MS
                        ),
                        repatriationPendingDelayLabel: 'le chargement de l’URL',
                        message: 'Rappatriement — action 1/3 terminée : page chargée.',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'repatriation-send-all') {
                    updateRun(runId, {
                        message: 'Rappatriement — action 2/3 : sélectionner tous les vaisseaux…',
                    });
                    refreshUi();
                    const sendAllButton = await waitForElement(REPATRIATION_SEND_ALL_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'repatriation-adjust-fleet',
                        repatriationFleetFieldIndex: 0,
                        repatriationPendingDelayMs: getRandomDelayMs(
                            REPATRIATION_DELAY_MIN_MS,
                            REPATRIATION_DELAY_MAX_MS
                        ),
                        repatriationPendingDelayLabel: 'la sélection de tous les vaisseaux',
                        message:
                            'Rappatriement — tous les vaisseaux sélectionnés, préparation des réserves…',
                    });
                    refreshUi();
                    sendAllButton.click();
                    continue;
                }

                if (run.phase === 'repatriation-adjust-fleet') {
                    const fieldIndex = Math.max(
                        0,
                        Math.min(
                            REPATRIATION_FLEET_FIELDS.length,
                            Math.floor(Number(run.repatriationFleetFieldIndex) || 0)
                        )
                    );
                    if (fieldIndex >= REPATRIATION_FLEET_FIELDS.length) {
                        updateRun(runId, {
                            phase: 'repatriation-continue',
                            message:
                                'Rappatriement — réserves de vaisseaux appliquées, préparation de Continuer…',
                        });
                        refreshUi();
                        continue;
                    }

                    const field = REPATRIATION_FLEET_FIELDS[fieldIndex];
                    const selector = `input[name="${field.name}"]`;
                    updateRun(runId, {
                        message:
                            `Rappatriement — action 2/3, flotte ${fieldIndex + 1}/` +
                            `${REPATRIATION_FLEET_FIELDS.length} : ${field.label}, valeur actuelle − ` +
                            `${formatInteger(field.deduction)}…`,
                    });
                    refreshUi();
                    const input = await waitForElement(selector, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: false,
                    });
                    if (!getActiveRun(runId)) return;

                    input.click();
                    const currentValue = readNonNegativeIntegerInput(input, field.label);
                    const targetValue = Math.max(0, currentValue - field.deduction);
                    setFormControlValue(input, String(targetValue));
                    const nextFieldIndex = fieldIndex + 1;
                    updateRun(runId, {
                        phase: nextFieldIndex >= REPATRIATION_FLEET_FIELDS.length
                            ? 'repatriation-continue'
                            : 'repatriation-adjust-fleet',
                        repatriationFleetFieldIndex: nextFieldIndex,
                        repatriationPendingDelayMs: getRandomDelayMs(
                            REPATRIATION_DELAY_MIN_MS,
                            REPATRIATION_DELAY_MAX_MS
                        ),
                        repatriationPendingDelayLabel: `la modification de ${field.label}`,
                        message:
                            `Rappatriement — ${field.label} : ${formatInteger(currentValue)} − ` +
                            `${formatInteger(field.deduction)} = ${formatInteger(targetValue)}.`,
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'repatriation-continue') {
                    updateRun(runId, {
                        message: 'Rappatriement — action 2/3 : cliquer sur Continuer…',
                    });
                    refreshUi();
                    const continueButton = await waitForElement(REPATRIATION_CONTINUE_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    const pageExitPromise = waitForPageExit(3000, REPATRIATION_MOON_SELECTOR);
                    updateRun(runId, {
                        phase: 'repatriation-wait-page-2',
                        repatriationPendingDelayMs: 0,
                        repatriationPendingDelayLabel: '',
                        message:
                            'Rappatriement — action 2/3 terminée : attente de la page suivante…',
                    });
                    refreshUi();
                    continueButton.click();
                    const pageExited = await pageExitPromise;
                    if (pageExited) return;
                    continue;
                }

                if (run.phase === 'repatriation-wait-page-2') {
                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error('La seconde page Rappatriement ne s’est pas chargée à temps.');
                    }
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'repatriation-select-moon',
                        repatriationPendingDelayMs: getRandomDelayMs(
                            REPATRIATION_DELAY_MIN_MS,
                            REPATRIATION_DELAY_MAX_MS
                        ),
                        repatriationPendingDelayLabel: 'le chargement de la seconde page',
                        message:
                            'Rappatriement — action 3/3 : page chargée, préparation de la lune…',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'repatriation-select-moon') {
                    updateRun(runId, {
                        message: 'Rappatriement — action 3/3 (1/5) : sélectionner la Lune…',
                    });
                    refreshUi();
                    const moonButton = await waitForElement(REPATRIATION_MOON_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'repatriation-select-station',
                        repatriationPendingDelayMs: getRandomDelayMs(
                            REPATRIATION_DELAY_MIN_MS,
                            REPATRIATION_DELAY_MAX_MS
                        ),
                        repatriationPendingDelayLabel: 'la sélection de la Lune',
                        message: 'Rappatriement — destination Lune sélectionnée.',
                    });
                    refreshUi();
                    moonButton.click();
                    continue;
                }

                if (run.phase === 'repatriation-select-station') {
                    updateRun(runId, {
                        message: 'Rappatriement — action 3/3 (2/5) : sélectionner Stationner…',
                    });
                    refreshUi();
                    const stationButton = await waitForElement(REPATRIATION_STATION_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'repatriation-load-resources',
                        repatriationPendingDelayMs: getRandomDelayMs(
                            REPATRIATION_DELAY_MIN_MS,
                            REPATRIATION_DELAY_MAX_MS
                        ),
                        repatriationPendingDelayLabel: 'la sélection de Stationner',
                        message: 'Rappatriement — mission Stationner sélectionnée.',
                    });
                    refreshUi();
                    stationButton.click();
                    continue;
                }

                if (run.phase === 'repatriation-load-resources') {
                    updateRun(runId, {
                        message:
                            'Rappatriement — action 3/3 (3/5) : charger toutes les ressources…',
                    });
                    refreshUi();
                    const loadResourcesButton = await waitForElement(
                        REPATRIATION_LOAD_ALL_SELECTOR,
                        {
                            timeoutMs: ELEMENT_TIMEOUT_MS,
                            clickable: true,
                        }
                    );
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'repatriation-adjust-deuterium',
                        repatriationPendingDelayMs: getRandomDelayMs(
                            REPATRIATION_DELAY_MIN_MS,
                            REPATRIATION_DELAY_MAX_MS
                        ),
                        repatriationPendingDelayLabel: 'le chargement de toutes les ressources',
                        message:
                            'Rappatriement — ressources chargées, préparation de la réserve de deutérium…',
                    });
                    refreshUi();
                    loadResourcesButton.click();
                    continue;
                }

                if (run.phase === 'repatriation-adjust-deuterium') {
                    updateRun(runId, {
                        message:
                            'Rappatriement — action 3/3 (4/5) : deutérium actuel − 5 000 000…',
                    });
                    refreshUi();
                    const deuteriumInput = await waitForElement(
                        REPATRIATION_DEUTERIUM_SELECTOR,
                        {
                            timeoutMs: ELEMENT_TIMEOUT_MS,
                            clickable: false,
                        }
                    );
                    if (!getActiveRun(runId)) return;

                    deuteriumInput.click();
                    const currentValue = readNonNegativeIntegerInput(
                        deuteriumInput,
                        'deuterium'
                    );
                    const targetValue = Math.max(0, currentValue - 5000000);
                    setFormControlValue(deuteriumInput, String(targetValue));
                    updateRun(runId, {
                        phase: 'repatriation-send-fleet',
                        repatriationPendingDelayMs: getRandomDelayMs(
                            REPATRIATION_DELAY_MIN_MS,
                            REPATRIATION_DELAY_MAX_MS
                        ),
                        repatriationPendingDelayLabel: 'la modification du deutérium',
                        message:
                            `Rappatriement — deutérium : ${formatInteger(currentValue)} − ` +
                            `5 000 000 = ${formatInteger(targetValue)}.`,
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'repatriation-send-fleet') {
                    updateRun(runId, {
                        message: 'Rappatriement — action 3/3 (5/5) : envoyer la flotte…',
                    });
                    refreshUi();
                    const sendButton = await waitForElement(REPATRIATION_SEND_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    const activeRun = getActiveRun(runId);
                    if (!activeRun) return;

                    const completionDelay = Math.max(0, Math.floor(Number(activeRun.repatriationCompletionDelayMs) || 0));
                    updateRun(runId, {
                        phase: 'repatriation-completion-delay',
                        repatriationPendingDelayMs: completionDelay,
                        repatriationDelayUntil: Date.now() + completionDelay,
                        repatriationPendingDelayLabel: 'la fin de toutes les actions',
                        updatedAt: Date.now(),
                        message: 'Rappatriement — envoi demandé, attente configurée avant la suite…',
                    });
                    sendButton.click();
                    refreshUi();
                    continue;
                }

                throw new Error(`Phase Rappatriement inconnue : ${run.phase}`);
            }
        } catch (error) {
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    async function consumeRepatriationDelay(runId) {
        const run = getActiveRun(runId);
        if (!run) return false;
        const delayMs = Math.max(
            0,
            Math.floor(Number(run.repatriationPendingDelayMs) || 0)
        );
        if (delayMs === 0) return true;

        const label = run.repatriationPendingDelayLabel || 'l’action précédente';
        // Conserver l’échéance, même si la page est rechargée plusieurs fois pendant la pause.
        const until = run.repatriationDelayUntil || (run.updatedAt ?? Date.now()) + delayMs;
        const remaining = Math.max(0, until - Date.now());
        updateRun(runId, {
            repatriationDelayUntil: until,
            message: label === 'la fin de toutes les actions'
                ? `Rappatriement — encore ${Math.ceil(remaining / 1000)} s avant la suite…`
                : `Rappatriement — attente aléatoire ${(delayMs / 1000).toFixed(2)} s après ${label}…`,
        });
        refreshUi();
        if (remaining > 0) await delay(remaining);
        if (!getActiveRun(runId)) return false;

        updateRun(runId, {
            repatriationDelayUntil: 0,
            repatriationPendingDelayMs: 0,
            repatriationPendingDelayLabel: '',
        });
        refreshUi();
        return true;
    }

    function findAvailableMechaUpgrade(buildings) {
        // Inspect this round's priorities without waiting per missing button.
        for (const building of buildings) {
            const selector = `button.upgrade[data-technology="${building.technology}"]`;
            const button = [...document.querySelectorAll(selector)].find(
                (element) => isElementVisible(element) && isElementClickable(element)
            );
            if (button) return { button, building };
        }
        return null;
    }

    async function startMechaAutomation() {
        const ui = await ensureUi();
        ui.showError('Bâtiments Mecha a été retiré des actions disponibles.');
        ui.refresh();
    }

    async function resumeMechaAutomation(runId) {
        await failRun(runId, 'Bâtiments Mecha a été retiré ; cette exécution a été arrêtée.');
        return;

        try {
            let run = getActiveRun(runId);
            if (!run || run.profileId !== 12) return;

            const config = getStoredConfig(12);
            if (config.links.length !== 13 || config.mechaLinks2.length !== 13) {
                throw new Error('La configuration Bâtiments Mecha doit contenir deux listes de 13 liens, dont Liens à traiter 2.');
            }

            while (true) {
                run = getActiveRun(runId);
                if (!run) return;

                if (Number(run.mechaPendingDelayMs) > 0) {
                    if (!await consumeMechaDelay(runId)) return;
                    continue;
                }

                const round = Number(run.mechaRound) === 2 ? 2 : 1;
                const links = round === 2 ? config.mechaLinks2 : config.links;
                const buildings = round === 2 ? MECHA_BUILDINGS_2 : MECHA_BUILDINGS;
                const linkIndex = Math.max(0, Math.min(links.length - 1, Number(run.currentLinkIndex) || 0));
                const configuredUrl = links[linkIndex];

                if (run.phase === 'mecha-before-open-link') {
                    updateRun(runId, {
                        phase: 'mecha-open-link',
                        message: `Bâtiments Mecha — passage ${round}/2 : ouverture du lien ${linkIndex + 1}/13…`,
                    });
                    refreshUi();
                    navigateToUrl(configuredUrl, true);
                    return;
                }

                if (run.phase === 'mecha-open-link') {
                    if (!isConfiguredPage(configuredUrl, window.location.href)) {
                        navigateToUrl(configuredUrl, false);
                        return;
                    }
                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error(`Passage ${round}/2 : le lien ${linkIndex + 1}/13 ne s’est pas chargé à temps.`);
                    }
                    if (!getActiveRun(runId)) return;
                    updateRun(runId, {
                        phase: 'mecha-click-upgrade',
                        mechaPendingDelayMs: getRandomDelayMs(MECHA_DELAY_MIN_MS, MECHA_DELAY_MAX_MS),
                        mechaPendingDelayLabel: `le chargement du lien ${linkIndex + 1}/13`,
                        message: `Bâtiments Mecha — passage ${round}/2 : lien ${linkIndex + 1}/13 chargé.`,
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'mecha-click-upgrade') {
                    const match = findAvailableMechaUpgrade(buildings);
                    if (!getActiveRun(runId)) return;
                    const resultLabel = match
                        ? `clic sur ${match.building.label}`
                        : `aucun des ${buildings.length} boutons disponible, lien passé`;
                    // Persist before clicking so a navigation cannot repeat this action.
                    updateRun(runId, {
                        phase: 'mecha-after-upgrade',
                        mechaClickCount: (Number(run.mechaClickCount) || 0) + (match ? 1 : 0),
                        mechaSkippedCount: (Number(run.mechaSkippedCount) || 0) + (match ? 0 : 1),
                        mechaPendingDelayMs: getRandomDelayMs(MECHA_DELAY_MIN_MS, MECHA_DELAY_MAX_MS),
                        mechaPendingDelayLabel: `${resultLabel} — lien ${linkIndex + 1}/13`,
                        message: `Bâtiments Mecha — passage ${round}/2, lien ${linkIndex + 1}/13 : ${resultLabel}.`,
                    });
                    if (match) match.button.click();
                    refreshUi();
                    continue;
                }

                if (run.phase === 'mecha-after-upgrade') {
                    if (linkIndex === links.length - 1 && round === 1) {
                        updateRun(runId, {
                            phase: 'mecha-before-open-link',
                            mechaRound: 2,
                            currentLinkIndex: 0,
                            message: 'Bâtiments Mecha — premier passage terminé ; démarrage de Liens à traiter 2…',
                        });
                        refreshUi();
                        continue;
                    }
                    if (linkIndex === links.length - 1 && round === 2) {
                        GM_setValue(RUN_KEY, {
                            ...run,
                            status: 'completed',
                            phase: 'mecha-completed',
                            updatedAt: Date.now(),
                            message: 'Bâtiments Mecha terminé — 2 passages, 26 liens traités : ' +
                                `${Number(run.mechaClickCount) || 0} clic(s), ` +
                                `${Number(run.mechaSkippedCount) || 0} lien(s) sans bouton disponible.`,
                        });
                        await clearThisTabRunId(runId);
                        refreshUi();
                        await completeQueuedAction(runId);
                        return;
                    }
                    updateRun(runId, {
                        phase: 'mecha-before-open-link',
                        currentLinkIndex: linkIndex + 1,
                    });
                    continue;
                }

                throw new Error(`Phase Bâtiments Mecha inconnue : ${run.phase}`);
            }
        } catch (error) {
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    async function consumeMechaDelay(runId) {
        const run = getActiveRun(runId);
        if (!run) return false;
        const delayMs = Math.max(0, Math.floor(Number(run.mechaPendingDelayMs) || 0));
        if (delayMs === 0) return true;

        const label = run.mechaPendingDelayLabel || 'l’action précédente';
        updateRun(runId, {
            message:
                `Bâtiments Mecha — attente aléatoire ${(delayMs / 1000).toFixed(2)} s ` +
                `après ${label}…`,
        });
        refreshUi();
        await delay(delayMs);
        if (!getActiveRun(runId)) return false;

        updateRun(runId, {
            mechaPendingDelayMs: 0,
            mechaPendingDelayLabel: '',
        });
        refreshUi();
        return true;
    }

    async function startSwitchFdvAutomation(choice) {
        const config = getStoredConfig(15);
        if (config.links.length !== 13) {
            const ui = await ensureUi();
            ui.open(15);
            ui.showError('Configurez exactement 13 liens pour Switch FDV avant de lancer.');
            ui.refresh();
            return;
        }
        // Only the explicit Roctas choice starts a run. Humans is not implemented.
        if (choice !== 'roctas') {
            const ui = await ensureUi();
            ui.openSwitchFdvRunner();
            return;
        }

        const runId = createRunId();
        const now = Date.now();
        GM_setValue(RUN_KEY, {
            runId, profileId: 15, status: 'running', combinedMode: false,
            phase: 'switch-fdv-open', currentLinkIndex: 0,
            switchFdvTarget: 'roctas', switchFdvPendingDelayMs: 0,
            startedAt: now, updatedAt: now,
            message: 'Action 1/3 : ouverture du lien 1/13…',
        });
        await setThisTabRunId(runId);
        if (!getActiveRun(runId)) return;
        refreshUi();
        navigateToUrl(config.links[0], true);
    }

    async function resumeSwitchFdvAutomation(runId) {
        try {
            let run = getActiveRun(runId);
            if (!run || run.profileId !== 15) return;
            const config = getStoredConfig(15);
            if (config.links.length !== 13 || run.switchFdvTarget !== 'roctas') {
                throw new Error('Switch FDV : configuration ou choix de forme de vie invalide.');
            }

            while ((run = getActiveRun(runId))) {
                const index = Number(run.currentLinkIndex);
                if (!Number.isInteger(index) || index < 0 || index >= 13) {
                    throw new Error('Switch FDV : numéro de lien invalide.');
                }
                if (run.switchFdvPendingDelayMs > 0) {
                    await delay(run.switchFdvPendingDelayMs);
                    if (!getActiveRun(runId)) return;
                    updateRun(runId, { switchFdvPendingDelayMs: 0 });
                    continue;
                }

                const waitPhases = {
                    'switch-fdv-open': ['switch-fdv-remove', 'Action 2/3 : désactiver la forme de vie actuelle'],
                    'switch-fdv-after-remove': ['switch-fdv-select', 'Action 3/3 : sélectionner Roctas'],
                    'switch-fdv-after-select': ['switch-fdv-next', 'Sélection de Roctas effectuée : attendre avant le lien suivant'],
                };
                if (waitPhases[run.phase]) {
                    if (run.phase === 'switch-fdv-open' &&
                        !isConfiguredPage(config.links[index], window.location.href)) {
                        navigateToUrl(config.links[index], false);
                        return;
                    }
                    const deadline = Date.now() + PAGE_TIMEOUT_MS;
                    await waitForWindowLoad(deadline);
                    const loaded = await waitUntilPageUsable(Math.max(0, deadline - Date.now()));
                    if (!getActiveRun(runId)) return;
                    if (loaded.timedOut || Date.now() >= deadline) {
                        throw new Error(`Switch FDV — lien ${index + 1}/13 : chargement trop long.`);
                    }
                    const pause = getRandomDelayMs(POST_ACTION_DELAY_MIN_MS, POST_ACTION_DELAY_MAX_MS);
                    const [phase, label] = waitPhases[run.phase];
                    updateRun(runId, {
                        phase, switchFdvPendingDelayMs: pause,
                        message: `${label} — pause aléatoire ${(pause / 1000).toFixed(2)} s…`,
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'switch-fdv-remove' || run.phase === 'switch-fdv-select') {
                    const removing = run.phase === 'switch-fdv-remove';
                    const selector = removing
                        ? '#removeLifeform:not(.disabled)'
                        : '#selectLifeform2[data-lifeformid="2"]:not(.disabled)';
                    updateRun(runId, {
                        message: removing
                            ? 'Action 2/3 : attente du bouton Désactiver…'
                            : 'Action 3/3 : attente du bouton Sélectionner Roctas activé…',
                    });
                    refreshUi();
                    const button = await waitForElement(selector, {
                        timeoutMs: ELEMENT_TIMEOUT_MS, visible: true, clickable: true,
                    });
                    if (!getActiveRun(runId)) return;
                    // Save the next phase before the click: reloads must not repeat it.
                    updateRun(runId, {
                        phase: removing ? 'switch-fdv-after-remove' : 'switch-fdv-after-select',
                        message: removing
                            ? 'Action 2/3 : clic Désactiver effectué, attente du chargement…'
                            : 'Action 3/3 : clic Sélectionner Roctas effectué, attente du chargement…',
                    });
                    const pageExit = waitForPageExit(3000, removing
                        ? '#selectLifeform2[data-lifeformid="2"]:not(.disabled)'
                        : '#removeLifeform:not(.disabled)');
                    button.click();
                    refreshUi();
                    if (await pageExit) return;
                    continue;
                }

                if (run.phase === 'switch-fdv-next') {
                    if (index === 12) {
                        updateRun(runId, {
                            status: 'completed', phase: 'switch-fdv-completed',
                            message: 'Switch FDV terminé : les clics Désactiver puis Sélectionner Roctas ont été effectués sur les 13 liens.',
                        });
                        await clearThisTabRunId(runId);
                        refreshUi();
                        await completeQueuedAction(runId);
                        return;
                    }
                    updateRun(runId, {
                        phase: 'switch-fdv-open', currentLinkIndex: index + 1,
                        message: `Action 1/3 : ouverture du lien ${index + 2}/13…`,
                    });
                    refreshUi();
                    navigateToUrl(config.links[index + 1], true);
                    return;
                }
                throw new Error(`Phase Switch FDV inconnue : ${run.phase}`);
            }
        } catch (error) {
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    async function startAttackAutomation(options = {}) {
        const config = getStoredConfig(13);
        if (!config.startUrl || config.links.length === 0) {
            const ui = await ensureUi();
            ui.open(13);
            ui.showError(
                'Configurez la Page de départ fixe et ajoutez au moins une coordonnée depuis un rapport d’espionnage envoyé.'
            );
            ui.refresh();
            return;
        }

        const now = Date.now();
        const runId = createRunId();
        GM_setValue(RUN_KEY, {
            runId,
            profileId: 13,
            status: 'running',
            combinedMode: Boolean(options.combinedMode),
            combinedKind: typeof options.combinedKind === 'string' ? options.combinedKind : '',
            nextProfileId: null,
            phase: 'attack-open-start',
            attackOrigin: attackOrigin(),
            currentLinkIndex: 0,
            attackCurrentUrl: '',
            attackCounterIncremented: false,
            attackTargetExecutions: null,
            attackCompletedExecutions: 0,
            attackSkippedExecutions: 0,
            attackSendAttempts: 0,
            attackPendingDelayMs: 0,
            attackPendingDelayLabel: '',
            startedAt: now,
            updatedAt: now,
            message: 'Attaques — chargement de la Page de départ fixe…',
        });
        await setThisTabRunId(runId);
        if (!getActiveRun(runId)) return;
        refreshUi();
        navigateToUrl(config.startUrl, true);
    }

    async function resumeAttackAutomation(runId) {
        try {
            let run = getActiveRun(runId);
            if (!run || run.profileId !== 13) return;
            if ((run.attackOrigin && run.attackOrigin !== window.location.origin) ||
                (run.attackCurrentUrl && new URL(run.attackCurrentUrl).origin !== attackOrigin())) {
                throw new Error('Attaques interrompues : changement d’univers détecté.');
            }

            let config = getStoredConfig(13);
            if (!config.startUrl || config.links.length === 0) {
                throw new Error('La configuration Attaques est incomplète.');
            }

            while (true) {
                run = getActiveRun(runId);
                if (!run) return;
                config = getStoredConfig(13);
                if (!config.startUrl || config.links.length === 0) {
                    throw new Error('La configuration Attaques est devenue incomplète.');
                }

                if (Number(run.attackPendingDelayMs) > 0) {
                    const canContinue = await consumeAttackDelay(runId);
                    if (!canContinue) return;
                    continue;
                }

                const completedExecutions = Math.max(
                    0,
                    Math.floor(Number(run.attackCompletedExecutions) || 0)
                );
                const targetExecutions = Math.max(
                    0,
                    Math.floor(Number(run.attackTargetExecutions) || 0)
                );

                if (run.phase === 'attack-open-start') {
                    if (!isConfiguredPage(config.startUrl, window.location.href)) {
                        navigateToUrl(config.startUrl, false);
                        return;
                    }
                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error('La Page de départ fixe d’Attaques ne s’est pas chargée à temps.');
                    }
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'attack-read-slots',
                        attackPendingDelayMs: getAttackRandomDelayMs(),
                        attackPendingDelayLabel: 'le chargement de la Page de départ fixe',
                        message: 'Attaques — Page de départ chargée, préparation de la lecture des slots…',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'attack-read-slots') {
                    updateRun(runId, {
                        message: 'Attaques — lecture des slots de flotte utilisés / maximum…',
                    });
                    refreshUi();
                    const slots = await readAttackFleetSlots(ELEMENT_TIMEOUT_MS);
                    if (!getActiveRun(runId)) return;

                    if (slots.remaining === 0) {
                        await completeAttackAutomation(
                            runId,
                            `Attaques terminée sans envoi : ${slots.used}/${slots.maximum} slots de flotte utilisés.`
                        );
                        return;
                    }

                    updateRun(runId, {
                        phase: 'attack-choose-target',
                        attackTargetExecutions: slots.remaining,
                        attackCompletedExecutions: 0,
                        attackPendingDelayMs: getAttackRandomDelayMs(),
                        attackPendingDelayLabel: 'la lecture des slots de flotte',
                        message:
                            `Attaques — slots ${slots.used}/${slots.maximum} : ` +
                            `${slots.remaining} tour(s) à exécuter, tour initial inclus.`,
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'attack-choose-target') {
                    if (completedExecutions >= targetExecutions) {
                        await completeAttackAutomation(
                            runId,
                            `Attaques terminée : ${completedExecutions}/${targetExecutions} tour(s) exécuté(s).`
                        );
                        return;
                    }

                    const target = chooseLeastUsedAttackTarget(config, run.attackSkipUrl);
                    updateRun(runId, {
                        phase: 'attack-open-target',
                        currentLinkIndex: target.index,
                        attackCurrentUrl: target.url,
                        attackCounterIncremented: false,
                        attackSendAttempts: 0,
                        attackSendClicked: false,
                        attackSendCheckUntil: 0,
                        attackRetryAt: 0,
                        attackSkipUrl: '',
                        message:
                            `Attaques — tour ${completedExecutions + 1}/${targetExecutions} : ` +
                            `URL ${target.index + 1}/${config.links.length} choisie parmi les compteurs ` +
                            `minimums (${target.count}).`,
                    });
                    refreshUi();
                    navigateToUrl(target.url, true);
                    return;
                }

                if (run.phase === 'attack-open-target') {
                    const currentUrl = validateHttpUrl(run.attackCurrentUrl) || '';
                    const currentIndex = config.links.indexOf(currentUrl);
                    if (!currentUrl || currentIndex < 0) {
                        throw new Error('L’URL cible Attaques du tour courant n’est plus configurée.');
                    }
                    if (!isConfiguredPage(currentUrl, window.location.href)) {
                        navigateToUrl(currentUrl, false);
                        return;
                    }
                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error(
                            `L’URL cible ${currentIndex + 1}/${config.links.length} ne s’est pas chargée à temps.`
                        );
                    }
                    if (!getActiveRun(runId)) return;

                    const nextCounter = run.attackCounterIncremented
                        ? Number(config.attackCounters[currentUrl]) || 0
                        : incrementAttackUrlCounter(currentUrl);
                    updateRun(runId, {
                        phase: 'attack-set-transporter',
                        currentLinkIndex: currentIndex,
                        attackCounterIncremented: true,
                        attackPendingDelayMs: getAttackRandomDelayMs(),
                        attackPendingDelayLabel: `le chargement de l’URL ${currentIndex + 1}`,
                        message:
                            `Attaques — URL ${currentIndex + 1}/${config.links.length} chargée ; ` +
                            `compteur porté à ${nextCounter}.`,
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'attack-set-transporter') {
                    const input = await waitForElement(ATTACK_TRANSPORTER_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: false,
                    });
                    if (!getActiveRun(runId)) return;
                    input.click();
                    setFormControlValue(input, String(ATTACK_TRANSPORTER_COUNT));
                    updateRun(runId, {
                        phase: 'attack-continue',
                        attackPendingDelayMs: getAttackRandomDelayMs(),
                        attackPendingDelayLabel: `la saisie de ${ATTACK_TRANSPORTER_COUNT} petits transporteurs`,
                        message:
                            `Attaques — tour ${completedExecutions + 1}/${targetExecutions} : ` +
                            `${ATTACK_TRANSPORTER_COUNT} petits transporteurs saisis.`,
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'attack-continue') {
                    const continueButton = await waitForElement(ATTACK_CONTINUE_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;
                    const pageExitPromise = waitForPageExit(3000, ATTACK_SEND_SELECTOR);
                    updateRun(runId, {
                        phase: 'attack-wait-page-2',
                        message:
                            `Attaques — tour ${completedExecutions + 1}/${targetExecutions} : ` +
                            'Continuer cliqué, attente de la page suivante…',
                    });
                    refreshUi();
                    continueButton.click();
                    if (await pageExitPromise) return;
                    continue;
                }

                if (run.phase === 'attack-wait-page-2') {
                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error('La page d’envoi d’Attaques ne s’est pas chargée à temps.');
                    }
                    if (!getActiveRun(runId)) return;
                    updateRun(runId, {
                        phase: 'attack-send',
                        attackPendingDelayMs: getAttackRandomDelayMs(),
                        attackPendingDelayLabel: 'le chargement de la page d’envoi',
                        message:
                            `Attaques — tour ${completedExecutions + 1}/${targetExecutions} : ` +
                            'page d’envoi chargée.',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'attack-send') {
                    // Recheck before retrying: a slow first send may have finished meanwhile.
                    if (hasAttackSendTransition(run)) {
                        await advanceAttackAfterSend(runId, false);
                        continue;
                    }
                    const attempts = (Number(run.attackSendAttempts) || 0) + 1;
                    if (attempts > 2) {
                        await advanceAttackAfterSend(runId, true);
                        continue;
                    }
                    updateRun(runId, {
                        attackSendAttempts: attempts,
                        message: `Attaques — envoi, tentative ${attempts}/2 : recherche du bouton…`,
                    });
                    refreshUi();
                    try {
                        const sendButton = await waitForElement(ATTACK_SEND_SELECTOR, {
                            timeoutMs: ELEMENT_TIMEOUT_MS,
                            clickable: true,
                        });
                        if (!getActiveRun(runId)) return;
                        if (hasAttackSendTransition(getActiveRun(runId))) {
                            await advanceAttackAfterSend(runId, false);
                            continue;
                        }
                        // Persist before clicking so a reload resumes the check, not the click.
                        updateRun(runId, {
                            phase: 'attack-wait-after-send',
                            attackSendClicked: true,
                            attackSendCheckUntil: Date.now() + ATTACK_SEND_CHECK_MS,
                            message: `Attaques — envoi, tentative ${attempts}/2 : vérification du changement de page…`,
                        });
                        const pageExitPromise = waitForPageExit(ATTACK_SEND_CHECK_MS);
                        sendButton.click();
                        refreshUi();
                        if (await pageExitPromise) return;
                    } catch (error) {
                        if (!getActiveRun(runId)) return;
                        if (hasAttackSendTransition(getActiveRun(runId))) {
                            await advanceAttackAfterSend(runId, false);
                        } else {
                            await handleAttackSendFailure(runId, error instanceof Error ? error.message : String(error));
                        }
                    }
                    continue;
                }

                if (run.phase === 'attack-wait-after-send') {
                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (!getActiveRun(runId)) return;
                    if (renderResult.timedOut) {
                        await handleAttackSendFailure(runId, 'La page suivant l’envoi ne s’est pas chargée à temps.');
                        continue;
                    }
                    while (getActiveRun(runId) && !hasAttackSendTransition(getActiveRun(runId)) &&
                        Date.now() < Number(run.attackSendCheckUntil)) {
                        await delay(100);
                    }
                    if (!getActiveRun(runId)) return;
                    if (hasAttackSendTransition(getActiveRun(runId))) {
                        await advanceAttackAfterSend(runId, false);
                    } else {
                        await handleAttackSendFailure(runId, 'Aucun retour à la page de sélection des vaisseaux détecté après le clic.');
                    }
                    continue;
                }

                if (run.phase === 'attack-retry-send') {
                    // This fixed delay is not affected by the global 30% acceleration.
                    while (getActiveRun(runId) && Date.now() < Number(run.attackRetryAt)) {
                        if (hasAttackSendTransition(getActiveRun(runId))) break;
                        await delay(Math.min(100, Number(run.attackRetryAt) - Date.now()));
                    }
                    if (!getActiveRun(runId)) return;
                    if (hasAttackSendTransition(getActiveRun(runId))) {
                        await advanceAttackAfterSend(runId, false);
                    } else {
                        updateRun(runId, { phase: 'attack-send', attackRetryAt: 0 });
                    }
                    continue;
                }

                throw new Error(`Phase Attaques inconnue : ${run.phase}`);
            }
        } catch (error) {
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    function hasAttackSendTransition(run) {
        if (!run?.attackSendClicked) return false;
        const sendForm = document.querySelector('#sendFleet');
        const fleetSelection = document.querySelector('#sendall');
        // A click or a reload alone is not proof of progress. Use the return to
        // the known fleet-selection screen; this is not a server acknowledgement.
        return (!sendForm || !isElementVisible(sendForm)) &&
            Boolean(fleetSelection && isElementVisible(fleetSelection));
    }

    async function handleAttackSendFailure(runId, reason) {
        const run = getActiveRun(runId);
        if (!run) return;
        if (Number(run.attackSendAttempts) >= 2) {
            await advanceAttackAfterSend(runId, true);
            return;
        }
        updateRun(runId, {
            phase: 'attack-retry-send',
            attackRetryAt: Date.now() + ATTACK_SEND_RETRY_MS,
            message: `Attaques — envoi non abouti : ${reason} Nouvelle tentative dans 5 secondes (2/2).`,
        });
        refreshUi();
    }

    async function advanceAttackAfterSend(runId, skipped) {
        const run = getActiveRun(runId);
        if (!run) return;
        const completed = (Number(run.attackCompletedExecutions) || 0) + 1;
        const skippedCount = (Number(run.attackSkippedExecutions) || 0) + (skipped ? 1 : 0);
        // Failed targets consume a planned tour too, keeping the run bounded.
        updateRun(runId, {
            attackCompletedExecutions: completed,
            attackSkippedExecutions: skippedCount,
            attackSkipUrl: skipped ? run.attackCurrentUrl : '',
            attackCurrentUrl: '',
            attackCounterIncremented: false,
            attackSendClicked: false,
            attackSendAttempts: 0,
            attackRetryAt: 0,
            attackSendCheckUntil: 0,
        });
        if (completed >= Number(run.attackTargetExecutions)) {
            await completeAttackAutomation(runId,
                `Attaques terminée : ${completed}/${run.attackTargetExecutions} tour(s) traité(s), ` +
                `${skippedCount} URL ignorée(s) après deux tentatives d’envoi non abouties.`);
            return;
        }
        updateRun(runId, {
            phase: 'attack-choose-target',
            attackPendingDelayMs: getAttackRandomDelayMs(),
            attackPendingDelayLabel: `le tour ${completed}${skipped ? ' ignoré après deux tentatives' : ''}`,
            message: skipped
                ? `Attaques — tour ${completed} : deux tentatives non abouties, passage à une autre URL.`
                : `Attaques — tour ${completed} terminé, retour à la sélection des vaisseaux détecté.`,
        });
        refreshUi();
    }

    async function consumeAttackDelay(runId) {
        const run = getActiveRun(runId);
        if (!run) return false;
        const delayMs = Math.max(0, Math.floor(Number(run.attackPendingDelayMs) || 0));
        if (delayMs === 0) return true;
        const label = run.attackPendingDelayLabel || 'l’action précédente';
        updateRun(runId, {
            message:
                `Attaques — attente aléatoire ${(delayMs / 1000).toFixed(2)} s après ${label}…`,
        });
        refreshUi();
        await delay(delayMs);
        if (!getActiveRun(runId)) return false;
        updateRun(runId, {
            attackPendingDelayMs: 0,
            attackPendingDelayLabel: '',
        });
        refreshUi();
        return true;
    }

    function getAttackRandomDelayMs() {
        return Math.round(
            getRandomDelayMs(ATTACK_DELAY_MIN_MS, ATTACK_DELAY_MAX_MS) *
            ATTACK_RANDOM_DELAY_FACTOR
        );
    }

    async function completeAttackAutomation(runId, message) {
        const run = getActiveRun(runId);
        if (!run) return;
        GM_setValue(RUN_KEY, {
            ...run,
            status: 'completed',
            phase: 'attack-completed',
            updatedAt: Date.now(),
            message,
        });
        await clearThisTabRunId(runId);
        refreshUi();
        await completeQueuedAction(runId);
    }

    async function startGhostAutomation(ghostTargetTimestamp, suggestedCoordinate, settings, slowestSpeed = getStoredGhostSlowestSpeed()) {
        const config = getStoredConfig(8);
        if (config.links.length !== 1) {
            const ui = await ensureUi();
            ui.open(8);
            ui.showError('Configurez l’URL unique de Ghost avant de lancer.');
            ui.refresh();
            return;
        }

        const ghostTargetDateTime = formatGhostTimestampInTimeZone(ghostTargetTimestamp, GHOST_FRANCE_TIME_ZONE);
        const flight = parseGhostSettings(settings ?? config.ghostSettings);
        if (!suggestedCoordinate?.withinTolerance || !isGhostReturnWithinTolerance(
            suggestedCoordinate.returnTimestamp, ghostTargetTimestamp, flight
        )) throw new Error('Aucune proposition dans la tolérance de Ghost.');
        const ghostTime = ghostTargetDateTime.slice(11, 16);
        const now = Date.now();
        const runId = createRunId();
        const run = {
            runId,
            profileId: 8,
            status: 'running',
            combinedMode: false,
            combinedKind: '',
            nextProfileId: null,
            phase: 'ghost-open-link',
            currentLinkIndex: 0,
            ghostTime,
            ghostTargetDateTime,
            ghostTargetTimestamp,
            ghostSettings: flight,
            ghostSlowestSpeed: slowestSpeed,
            ghostOriginUrl: config.links[0],
            ghostSuggestedCoordinate: {
                galaxy: suggestedCoordinate.galaxy,
                system: suggestedCoordinate.system,
                position: suggestedCoordinate.position,
                speedPercent: suggestedCoordinate.speedPercent,
                returnTimestamp: suggestedCoordinate.returnTimestamp,
                withinTolerance: Boolean(suggestedCoordinate.withinTolerance),
            },
            ghostPendingDelayMs: 0,
            ghostPendingDelayLabel: '',
            startedAt: now,
            updatedAt: now,
            message:
                `Ghost — action 1/6 : ouverture de l’URL configurée ` +
                `(cible ${formatGhostDateTimeWithJapan(ghostTargetTimestamp)})…`,
        };

        GM_setValue(RUN_KEY, run);
        await setThisTabRunId(runId);
        if (!getActiveRun(runId)) return;
        await associateQueuedActionWithCurrentRun(8);
        if (!getActiveRun(runId)) return;
        refreshUi();
        navigateToUrl(config.links[0], true);
    }

    async function resumeGhostAutomation(runId) {
        try {
            let run = getActiveRun(runId);
            if (!run || run.profileId !== 8) return;

            const config = getStoredConfig(8);
            const ghostUrl = config.links[0];
            if (!run.ghostSettings || !run.ghostOriginUrl || !Number.isFinite(run.ghostTargetTimestamp)) {
                throw new Error('Ghost : ancien trajet à reconfigurer après mise à jour. Aucun envoi.');
            }
            if (run.ghostOriginUrl !== ghostUrl) throw new Error('Ghost : URL modifiée. Aucun envoi.');
            if (!ghostUrl) {
                throw new Error('L’URL Ghost n’est plus configurée.');
            }

            while (true) {
                run = getActiveRun(runId);
                if (!run) return;

                if (Number(run.ghostPendingDelayMs) > 0) {
                    const canContinue = await consumeGhostDelay(runId);
                    if (!canContinue) return;
                    continue;
                }

                if (run.phase !== 'ghost-open-link') checkGhostMoon(run.ghostSettings, ghostUrl);
                if (run.phase === 'ghost-open-link') {
                    if (!isConfiguredPage(ghostUrl, window.location.href)) {
                        navigateToUrl(ghostUrl, false);
                        return;
                    }

                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error('La page Ghost ne s’est pas chargée à temps.');
                    }
                    if (!getActiveRun(runId)) return;

                    checkGhostMoon(run.ghostSettings, ghostUrl);
                    updateRun(runId, {
                        phase: 'ghost-send-all',
                        ghostPendingDelayMs: getRandomDelayMs(
                            GHOST_DELAY_MIN_MS,
                            GHOST_DELAY_MAX_MS
                        ),
                        ghostPendingDelayLabel: 'le chargement de l’URL',
                        message: 'Ghost — action 1/6 terminée : page chargée.',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'ghost-send-all') {
                    updateRun(runId, {
                        message: 'Ghost — action 2/6 : sélectionner tous les vaisseaux…',
                    });
                    refreshUi();
                    const sendAllButton = await waitForElement(GHOST_SEND_ALL_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'ghost-continue',
                        ghostPendingDelayMs: getRandomDelayMs(
                            GHOST_DELAY_MIN_MS,
                            GHOST_DELAY_MAX_MS
                        ),
                        ghostPendingDelayLabel: 'la sélection de tous les vaisseaux',
                        message: 'Ghost — action 2/6 effectuée : tous les vaisseaux ont été sélectionnés.',
                    });
                    refreshUi();
                    sendAllButton.click();
                    continue;
                }

                if (
                    run.phase === 'ghost-after-send-all' ||
                    run.phase === 'ghost-set-fleet'
                ) {
                    updateRun(runId, {
                        phase: 'ghost-continue',
                        ghostPendingDelayMs: 0,
                        ghostPendingDelayLabel: '',
                        message:
                            'Ghost — ancienne action 3 détectée : reprise directe sur Continuer…',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'ghost-continue') {
                    updateRun(runId, {
                        message: 'Ghost — action 3/6 : cliquer sur Continuer…',
                    });
                    refreshUi();
                    const continueButton = await waitForElement(GHOST_CONTINUE_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'ghost-wait-destination-page',
                        ghostPendingDelayMs: 0,
                        ghostPendingDelayLabel: '',
                        message:
                            'Ghost — action 3/6 terminée : clic sur Continuer effectué, ' +
                            'attente de la page de destination…',
                    });
                    refreshUi();
                    const pageExitPromise = waitForPageExit(3000, GHOST_POSITION_SELECTOR);
                    continueButton.click();
                    const pageExited = await pageExitPromise;
                    if (pageExited) return;
                    continue;
                }

                if (
                    run.phase === 'ghost-after-continue' ||
                    run.phase === 'ghost-wait-destination-page'
                ) {
                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error('La page de destination Ghost ne s’est pas chargée à temps.');
                    }
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'ghost-set-position',
                        ghostPendingDelayMs: getRandomDelayMs(
                            GHOST_DELAY_MIN_MS,
                            GHOST_DELAY_MAX_MS
                        ),
                        ghostPendingDelayLabel: 'le chargement de la page de destination',
                        message: 'Ghost — action 4/6 : page chargée, préparation de la position 16…',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'ghost-set-position') {
                    updateRun(runId, {
                        message: 'Ghost — action 4/6 (1/2) : renseigner la position 16…',
                    });
                    refreshUi();
                    const positionInput = await waitForElement(GHOST_POSITION_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: false,
                    });
                    if (!getActiveRun(runId)) return;

                    const galaxyField = await waitForElement('#galaxy', { timeoutMs: ELEMENT_TIMEOUT_MS });
                    if (!getActiveRun(runId)) return;
                    const { galaxy } = ghostOrigin(run.ghostSettings);
                    if (Number(galaxyField.value) !== galaxy) setFormControlValue(galaxyField, String(galaxy));
                    setFormControlValue(positionInput, String(GHOST_TARGET_POSITION));
                    updateRun(runId, {
                        phase: 'ghost-select-mission',
                        ghostPendingDelayMs: getRandomDelayMs(
                            GHOST_DELAY_MIN_MS,
                            GHOST_DELAY_MAX_MS
                        ),
                        ghostPendingDelayLabel: 'la saisie de la position 16',
                        message: 'Ghost — position réglée sur 16.',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'ghost-select-mission') {
                    updateRun(runId, {
                        message: 'Ghost — action 4/6 (2/2) : sélectionner la mission Espionner…',
                    });
                    refreshUi();
                    const missionButton = await waitForElement(GHOST_MISSION_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'ghost-set-system',
                        ghostPendingDelayMs: getRandomDelayMs(
                            GHOST_DELAY_MIN_MS,
                            GHOST_DELAY_MAX_MS
                        ),
                        ghostPendingDelayLabel: 'la sélection de la mission Espionner',
                        message: 'Ghost — mission Espionner sélectionnée ; préparation de la vitesse minimale calculée.',
                    });
                    refreshUi();
                    missionButton.click();
                    continue;
                }

                if (run.phase === 'ghost-set-system') {
                    await findGhostFlight(run);
                    continue;
                }

                if (run.phase === 'ghost-load-all-resources') {
                    updateRun(runId, {
                        message:
                            'Ghost — action 6/6 (1/2) : charger toutes les ressources…',
                    });
                    refreshUi();
                    const loadAllButton = await waitForElement(
                        GHOST_LOAD_ALL_RESOURCES_SELECTOR,
                        {
                            timeoutMs: ELEMENT_TIMEOUT_MS,
                            clickable: true,
                        }
                    );
                    if (!getActiveRun(runId)) return;

                    const { system, speedPercent } = run.ghostFlight;
                    checkGhostMoon(run.ghostSettings, ghostUrl);
                    if (!ghostRouteMatches(run, system, speedPercent)) {
                        throw new Error('Ghost : trajet modifié avant chargement. Aucun envoi.');
                    }
                    loadAllButton.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                    loadAllButton.click();

                    updateRun(runId, {
                        phase: 'ghost-send-fleet',
                        ghostPendingDelayMs: getExactRandomDelayMs(
                            GHOST_FINAL_DELAY_MIN_MS,
                            GHOST_FINAL_DELAY_MAX_MS
                        ),
                        ghostPendingDelayLabel: 'le chargement de toutes les ressources',
                        message:
                            'Ghost — action 6/6 (1/2) terminée : toutes les ressources ont été chargées.',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'ghost-send-fleet') {
                    updateRun(runId, {
                        message: 'Ghost — action 6/6 (2/2) : envoyer la flotte…',
                    });
                    refreshUi();
                    const sendFleetButton = await waitForElement(GHOST_SEND_FLEET_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    const activeRun = getActiveRun(runId);
                    if (!activeRun) return;

                    const flight = activeRun.ghostFlight;
                    const finalFlight = await waitForGhostFlight(activeRun, flight.system, flight.speedPercent);
                    if (!finalFlight || !getActiveRun(runId)) return;
                    if (!isGhostReturnWithinTolerance(finalFlight.returnMs, getGhostTargetMs(activeRun), activeRun.ghostSettings)) {
                        throw new Error('Ghost : retour hors ±' + activeRun.ghostSettings.toleranceMinutes + ' min. Aucun envoi.');
                    }
                    if (!sendFleetButton.isConnected || !isElementVisible(sendFleetButton) ||
                        !isElementClickable(sendFleetButton)) {
                        throw new Error('Ghost : bouton Envoyer indisponible. Aucun envoi.');
                    }
                    sendFleetButton.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                    sendFleetButton.click();
                    updateRun(runId, {
                        status: 'completed',
                        phase: 'ghost-completed',
                        ghostFlight: finalFlight,
                        message: 'Ghost — ordre d’envoi transmis à OGame.',
                    });
                    void clearThisTabRunId(runId);
                    refreshUi();
                    await completeQueuedAction(runId);
                    return;
                }

                throw new Error(`Phase Ghost inconnue : ${run.phase}`);
            }
        } catch (error) {
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    async function consumeGhostDelay(runId) {
        const run = getActiveRun(runId);
        if (!run) return false;
        const delayMs = Math.max(0, Math.floor(Number(run.ghostPendingDelayMs) || 0));
        if (delayMs === 0) return true;

        const label = run.ghostPendingDelayLabel || 'l’action précédente';
        updateRun(runId, {
            message: `Ghost — attente aléatoire ${(delayMs / 1000).toFixed(2)} s après ${label}…`,
        });
        refreshUi();
        await delay(delayMs);
        if (!getActiveRun(runId)) return false;

        updateRun(runId, {
            ghostPendingDelayMs: 0,
            ghostPendingDelayLabel: '',
        });
        refreshUi();
        return true;
    }

    function getStoredGhostSlowestSpeed() {
        const stored = Number(GM_getValue(
            GHOST_SLOWEST_SPEED_KEY,
            GHOST_SLOWEST_SPEED_DEFAULT
        ));
        return Number.isFinite(stored) && stored > 0
            ? stored
            : GHOST_SLOWEST_SPEED_DEFAULT;
    }

    function parseGhostSettings(values = {}) {
        const data = { ...GHOST_DEFAULTS, ...values };
        function integer(name, label, max) {
            const value = Number(data[name]);
            if (!Number.isSafeInteger(value) || value < 1 || value > max) {
                throw new Error(label + ' : indiquez un entier de 1 à ' + max + '.');
            }
            return value;
        }
        const galaxies = integer('galaxies', 'Galaxies', 99);
        const systems = integer('systems', 'Systèmes', 999);
        const toleranceMinutes = integer('toleranceMinutes', 'Tolérance en minutes', 60);
        const fleetSpeed = Number(data.fleetSpeed);
        if (!Number.isFinite(fleetSpeed) || fleetSpeed < 0.1 || fleetSpeed > 100) {
            throw new Error('Vitesse de flotte : indiquez un multiplicateur entre 0,1 et 100.');
        }
        const coordinates = String(data.origin).trim().match(/^(\d+)\s*[:.]\s*(\d+)\s*[:.]\s*(\d+)$/);
        const [g, s, p] = coordinates ? coordinates.slice(1).map(Number) : [];
        if (!g || !s || !p || g > galaxies || s > systems || p > 15) {
            throw new Error('Lune de départ invalide : utilisez galaxie:système:position dans les limites de cet univers.');
        }
        return { origin: [g, s, p].join(':'), galaxies, systems, circular: data.circular === true, fleetSpeed, toleranceMinutes };
    }

    function ghostOrigin(settings) {
        const [galaxy, system, position] = settings.origin.split(':').map(Number);
        return { galaxy, system, position };
    }

    function ghostDistance(origin, system, settings) {
        const gap = Math.abs(origin.system - system);
        if (gap === 0) return 1000 + 5 * Math.abs(origin.position - GHOST_TARGET_POSITION);
        return 2700 + 95 * (settings.circular ? Math.min(gap, settings.systems - gap) : gap);
    }

    function calculateGhostFlightSeconds(distance, slowestShipSpeed, speedPercent, fleetSpeed) {
        return Math.round((35000 / speedPercent * Math.sqrt(distance * 1000 / slowestShipSpeed) + 10) / fleetSpeed);
    }

    function calculateGhostCoordinateSuggestion(targetTimestamp, slowestShipSpeed, settings = GHOST_DEFAULTS, firstSpeed = 10) {
        const now = Date.now();
        if (!Number.isFinite(targetTimestamp) || targetTimestamp <= now ||
            !Number.isFinite(slowestShipSpeed) || slowestShipSpeed <= 0) return null;

        const origin = ghostOrigin(settings);
        let bestOverall = null;
        for (let speedPercent = firstSpeed; speedPercent <= 100; speedPercent += 10) {
            let bestAtSpeed = null;
            for (let system = 1; system <= settings.systems; system += 1) {
                const distance = ghostDistance(origin, system, settings);
                const seconds = calculateGhostFlightSeconds(distance, slowestShipSpeed, speedPercent, settings.fleetSpeed);
                const returnTimestamp = now + 2000 * seconds;
                const differenceMs = Math.abs(returnTimestamp - targetTimestamp);
                if (bestAtSpeed && differenceMs >= bestAtSpeed.differenceMs) continue;
                bestAtSpeed = {
                    galaxy: origin.galaxy, system, position: GHOST_TARGET_POSITION, speedPercent,
                    returnTimestamp, differenceMs,
                    withinTolerance: isGhostReturnWithinTolerance(returnTimestamp, targetTimestamp, settings),
                };
            }
            if (bestAtSpeed.withinTolerance) return bestAtSpeed;
            if (!bestOverall || bestAtSpeed.differenceMs < bestOverall.differenceMs) bestOverall = bestAtSpeed;
        }
        return bestOverall;
    }

    function ghostDelta(returnMs, targetMs) {
        const seconds = Math.round((returnMs - targetMs) / 1000);
        const sign = seconds < 0 ? '−' : seconds > 0 ? '+' : '';
        return sign + Math.floor(Math.abs(seconds) / 60) + ' min ' + Math.abs(seconds % 60) + ' s';
    }

    function formatGhostCoordinateSuggestion(suggestion, targetMs, settings) {
        if (!suggestion) return 'Saisissez une heure future et une vitesse positive.';
        const coordinate = [suggestion.galaxy, suggestion.system, suggestion.position].join(':');
        const label = suggestion.withinTolerance ? '' : 'Hors tolérance (±' + settings.toleranceMinutes + ' min). Meilleure estimation :\n';
        return label + coordinate + ' · ' + suggestion.speedPercent + ' %\nRetour : ' +
            formatGhostDateTimeWithJapan(suggestion.returnTimestamp) +
            '\nÉcart : ' + ghostDelta(suggestion.returnTimestamp, targetMs);
    }

    function getStoredGhostJapanDateTimeValue() {
        const storedJapanDateTime = normalizeGhostDateTime(
            String(GM_getValue(GHOST_JAPAN_DATETIME_KEY, ''))
        );
        if (storedJapanDateTime) return storedJapanDateTime;

        const storedFranceDateTime = normalizeGhostDateTime(
            String(GM_getValue(GHOST_DATETIME_KEY, ''))
        );
        const migratedJapanDateTime = convertGhostDateTimeBetweenZones(
            storedFranceDateTime,
            GHOST_FRANCE_TIME_ZONE,
            GHOST_JAPAN_TIME_ZONE
        );
        if (migratedJapanDateTime) return migratedJapanDateTime;

        return getNextGhostJapanMinute();
    }

    function getNextGhostJapanMinute() {
        return formatGhostTimestampInTimeZone(
            Date.now() + 60_000,
            GHOST_JAPAN_TIME_ZONE
        );
    }

    function getStoredGhostDateTimeValue() {
        const storedDateTime = normalizeGhostDateTime(
            String(GM_getValue(GHOST_DATETIME_KEY, ''))
        );
        if (storedDateTime) return storedDateTime;

        const legacyTime = String(GM_getValue(GHOST_TIME_KEY, ''));
        const franceNow = formatGhostTimestampInTimeZone(
            Date.now(),
            GHOST_FRANCE_TIME_ZONE
        );
        const datePart = franceNow.slice(0, 10);
        if (/^([01]\d|2[0-3]):[0-5]\d$/.test(legacyTime)) {
            return `${datePart}T${legacyTime}`;
        }

        return franceNow;
    }

    function convertGhostDateTimeBetweenZones(value, sourceTimeZone, targetTimeZone) {
        const normalized = normalizeGhostDateTime(value);
        if (!normalized) return '';
        const timestamp = ghostWallDateTimeToTimestamp(normalized, sourceTimeZone);
        if (!Number.isFinite(timestamp)) return '';
        return formatGhostTimestampInTimeZone(timestamp, targetTimeZone);
    }

    function ghostWallDateTimeToTimestamp(value, timeZone) {
        const normalized = normalizeGhostDateTime(value);
        if (!normalized) return Number.NaN;
        const [datePart, timePart] = normalized.split('T');
        const [year, month, day] = datePart.split('-').map(Number);
        const [hour, minute] = timePart.split(':').map(Number);
        const desiredWallTime = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
        let timestamp = desiredWallTime;

        for (let iteration = 0; iteration < 4; iteration += 1) {
            const parts = getGhostDateTimePartsInZone(timestamp, timeZone);
            const representedWallTime = Date.UTC(
                parts.year,
                parts.month - 1,
                parts.day,
                parts.hour,
                parts.minute,
                0,
                0
            );
            const correction = representedWallTime - desiredWallTime;
            if (correction === 0) return timestamp;
            timestamp -= correction;
        }

        const finalParts = getGhostDateTimePartsInZone(timestamp, timeZone);
        const finalValue = formatGhostDateTimeParts(finalParts);
        return finalValue === normalized ? timestamp : Number.NaN;
    }

    function formatGhostTimestampInTimeZone(timestamp, timeZone) {
        if (!Number.isFinite(Number(timestamp))) return '';
        return formatGhostDateTimeParts(
            getGhostDateTimePartsInZone(Number(timestamp), timeZone)
        );
    }

    function getGhostDateTimePartsInZone(timestamp, timeZone) {
        const formatter = new Intl.DateTimeFormat('en-CA', {
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hourCycle: 'h23',
        });
        const values = {};
        for (const part of formatter.formatToParts(new Date(timestamp))) {
            if (part.type !== 'literal') values[part.type] = Number(part.value);
        }
        return {
            year: values.year,
            month: values.month,
            day: values.day,
            hour: values.hour,
            minute: values.minute,
        };
    }

    function formatGhostDateTimeParts(parts) {
        if (
            !Number.isInteger(parts?.year) || !Number.isInteger(parts?.month) ||
            !Number.isInteger(parts?.day) || !Number.isInteger(parts?.hour) ||
            !Number.isInteger(parts?.minute)
        ) return '';
        return `${String(parts.year).padStart(4, '0')}-` +
            `${String(parts.month).padStart(2, '0')}-` +
            `${String(parts.day).padStart(2, '0')}T` +
            `${String(parts.hour).padStart(2, '0')}:` +
            String(parts.minute).padStart(2, '0');
    }

    function getGhostJapanFranceDifferenceHours(japanDateTime) {
        const timestamp = ghostWallDateTimeToTimestamp(
            japanDateTime,
            GHOST_JAPAN_TIME_ZONE
        );
        if (!Number.isFinite(timestamp)) return '?';
        const japanOffset = getGhostTimeZoneOffsetMinutes(timestamp, GHOST_JAPAN_TIME_ZONE);
        const franceOffset = getGhostTimeZoneOffsetMinutes(timestamp, GHOST_FRANCE_TIME_ZONE);
        return Math.round((japanOffset - franceOffset) / 60);
    }

    function getGhostTimeZoneOffsetMinutes(timestamp, timeZone) {
        const parts = getGhostDateTimePartsInZone(timestamp, timeZone);
        const wallTime = Date.UTC(
            parts.year,
            parts.month - 1,
            parts.day,
            parts.hour,
            parts.minute,
            0,
            0
        );
        const timestampAtMinute = Math.floor(timestamp / 60000) * 60000;
        return Math.round((wallTime - timestampAtMinute) / 60000);
    }

    function normalizeGhostDateTime(value) {
        const match = /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(
            String(value || '').trim()
        );
        if (!match) return '';

        const [, yearText, monthText, dayText, hourText, minuteText] = match;
        const year = Number(yearText);
        const month = Number(monthText);
        const day = Number(dayText);
        const hour = Number(hourText);
        const minute = Number(minuteText);
        const parsed = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
        if (
            parsed.getUTCFullYear() !== year ||
            parsed.getUTCMonth() !== month - 1 ||
            parsed.getUTCDate() !== day ||
            parsed.getUTCHours() !== hour ||
            parsed.getUTCMinutes() !== minute
        ) {
            return '';
        }
        return `${yearText}-${monthText}-${dayText}T${hourText}:${minuteText}`;
    }

    function formatGhostDateTime(value) {
        const normalized = normalizeGhostDateTime(value);
        if (!normalized) return 'date et heure non définies';
        const [datePart, timePart] = normalized.split('T');
        const [year, month, day] = datePart.split('-');
        return `${day}/${month}/${year} à ${timePart}`;
    }

    function formatGhostTimeInZone(timestamp, timeZone) {
        if (!Number.isFinite(Number(timestamp))) return '';
        const parts = getGhostDateTimePartsInZone(Number(timestamp), timeZone);
        return `${String(parts.hour).padStart(2, '0')}h${String(parts.minute).padStart(2, '0')}`;
    }

    function formatGhostDateTimeWithJapan(timestamp) {
        if (!Number.isFinite(timestamp)) return 'date et heure non définies';
        const normalized = formatGhostTimestampInTimeZone(timestamp, GHOST_FRANCE_TIME_ZONE);
        const tokyo = formatGhostTimestampInTimeZone(timestamp, GHOST_JAPAN_TIME_ZONE);
        const japanTime = tokyo.slice(0, 10) === normalized.slice(0, 10)
            ? formatGhostTimeInZone(timestamp, GHOST_JAPAN_TIME_ZONE)
            : formatGhostDateTime(tokyo);
        return `${formatGhostDateTime(normalized)} (${japanTime} au Japon)`;
    }

    // Le 02h30 de Paris existe deux fois en octobre. Conserver l’instant choisi
    // au Japon ; ne jamais le reconstituer depuis l’heure française affichée.
    function getGhostTargetMs(run) {
        if (Number.isFinite(run.ghostTargetTimestamp)) return run.ghostTargetTimestamp;
        const legacy = run.ghostTargetDateTime || getStoredGhostDateTimeValue();
        const japan = GM_getValue(GHOST_JAPAN_DATETIME_KEY, '');
        const original = ghostWallDateTimeToTimestamp(japan, GHOST_JAPAN_TIME_ZONE);
        if (Number.isFinite(original) &&
            formatGhostTimestampInTimeZone(original, GHOST_FRANCE_TIME_ZONE) === legacy) return original;
        const candidates = ghostFranceInstants(legacy);
        return candidates.length === 1 ? candidates[0] : Number.NaN;
    }

    function ghostFranceInstants(wallTime) {
        const ms = ghostWallDateTimeToTimestamp(wallTime, GHOST_FRANCE_TIME_ZONE);
        if (!Number.isFinite(ms)) return [];
        return [ms - 3600000, ms, ms + 3600000].filter(candidate =>
            formatGhostTimestampInTimeZone(candidate, GHOST_FRANCE_TIME_ZONE) === wallTime);
    }

    function parseGhostReturnTimeMs(value) {
        const match = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(
            String(value || '').replace(/\s+/g, ' ').trim()
        );
        if (!match) return Number.NaN;

        const day = Number(match[1]);
        const month = Number(match[2]);
        const rawYear = Number(match[3]);
        const year = match[3].length === 2 ? 2000 + rawYear : rawYear;
        const hour = Number(match[4]);
        const minute = Number(match[5]);
        const second = Number(match[6] || 0);
        const franceWallTime = normalizeGhostDateTime(
            `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-` +
            `${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:` +
            String(minute).padStart(2, '0')
        );
        if (!franceWallTime || second > 59) return Number.NaN;
        const candidates = ghostFranceInstants(franceWallTime).map(ms => ms + second * 1000);
        if (candidates.length < 2) return candidates[0] ?? Number.NaN;

        // Ne pas choisir le retour le plus proche de l’objectif : ce serait
        // valider à tort un vol décalé d’une heure. Vérifier la durée aller du jeu.
        const duration = document.querySelector('#duration')?.textContent?.trim();
        const parts = /^(\d+):([0-5]\d):([0-5]\d)$/.exec(duration || '');
        if (parts) {
            const seconds = Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3]);
            const expected = Date.now() + seconds * 2000;
            const matched = candidates.find(ms => Math.abs(ms - expected) <= 120000);
            if (matched !== undefined) return matched;
        }
        throw new Error('Ghost : heure de retour ambiguë au passage à l’heure d’hiver. Durée du vol non vérifiable, aucun envoi.');
    }

    function isGhostReturnWithinTolerance(returnMs, targetMs, settings = GHOST_DEFAULTS) {
        return Number.isFinite(returnMs) && Number.isFinite(targetMs) &&
            Math.abs(returnMs - targetMs) <= settings.toleranceMinutes * 60000;
    }

    function checkGhostMoon(settings, expectedUrl) {
        if (!expectedUrl || new URL(expectedUrl).origin !== window.location.origin) {
            throw new Error('Ghost : univers différent du lien configuré. Aucun envoi.');
        }
        const meta = name => document.querySelector('meta[name="ogame-planet-' + name + '"]')?.content?.trim();
        const type = meta('type')?.toLowerCase();
        const coords = meta('coordinates')?.replace(/[\s\[\]]/g, '');
        if (type !== 'moon' || coords !== settings.origin) {
            throw new Error('Ghost : lune ' + settings.origin + ' requise. Départ détecté : ' +
                (type === 'planet' ? 'planète ' : type === 'moon' ? 'lune ' : 'type inconnu ') +
                (coords || 'inconnu') + '. Aucun envoi.');
        }
    }

    function ghostRouteMatches(run, system, speedPercent) {
        const { galaxy } = ghostOrigin(run.ghostSettings);
        const value = selector => Number(document.querySelector(selector)?.value);
        const dispatcher = unsafeWindow?.fleetDispatcher;
        const destination = dispatcher?.targetPlanet;
        return value('#galaxy') === galaxy && value(GHOST_SYSTEM_SELECTOR) === system &&
            value(GHOST_POSITION_SELECTOR) === GHOST_TARGET_POSITION &&
            Number(dispatcher?.mission) === 6 &&
            Number(dispatcher?.realSpeedPercent) === speedPercent / 10 &&
            Number(dispatcher?.speedPercent) === speedPercent / 10 &&
            (!destination || (Number(destination.galaxy) === galaxy &&
                Number(destination.system) === system && Number(destination.position) === GHOST_TARGET_POSITION));
    }

    function ghostFlightSnapshot() {
        const read = selector => {
            const node = document.querySelector(selector);
            return String(node?.innerText || node?.textContent || '').replace(/\s+/g, ' ').trim();
        };
        const time = read(GHOST_RETURN_TIME_SELECTOR);
        const parts = /^(\d+):([0-5]\d):([0-5]\d)$/.exec(read('#duration'));
        const seconds = parts ? Number(parts[1]) * 3600 + Number(parts[2]) * 60 + Number(parts[3]) : null;
        return { time, seconds, at: Date.now() };
    }

    // Une horloge qui avance d’une seconde ne prouve pas un nouveau calcul.
    function isNewGhostFlight(before, after, returnMs) {
        if (!before?.time) return true;
        if (before.time === after.time) return false;
        if (before.seconds !== null && after.seconds !== null) return before.seconds !== after.seconds;
        const previousMs = before.returnMs;
        return !Number.isFinite(previousMs) ||
            Math.abs((returnMs - after.at) - (previousMs - before.at)) > 2000;
    }

    async function waitForGhostFlight(run, system, speedPercent, before) {
        const deadline = Date.now() + ELEMENT_TIMEOUT_MS;
        const initialTime = ghostFlightSnapshot().time;
        let stable = null;
        while (Date.now() < deadline) {
            if (!getActiveRun(run.runId)) return null;
            checkGhostMoon(run.ghostSettings, run.ghostOriginUrl);
            const sample = ghostFlightSnapshot();
            const returnMs = parseGhostReturnTimeMs(sample.time);
            // À trajet inchangé, exiger soit une durée aller cohérente, soit
            // une horloge qui évolue réellement. Un texte figé ne suffit pas.
            const consistent = sample.seconds === null
                ? (Boolean(before?.time) || sample.time !== initialTime)
                : sample.seconds > 0 && Math.abs(returnMs - sample.at - 2000 * sample.seconds) <= 30000;
            if (consistent && returnMs > sample.at && ghostRouteMatches(run, system, speedPercent) &&
                isNewGhostFlight(before, sample, returnMs)) {
                if (stable && Math.abs(stable.returnMs - returnMs) <= 1500 &&
                    stable.seconds === sample.seconds && sample.at - stable.at >= 300) {
                    return { ...sample, system, speedPercent, returnMs };
                }
                if (!stable || Math.abs(stable.returnMs - returnMs) > 1500 || stable.seconds !== sample.seconds) {
                    stable = { ...sample, returnMs };
                }
            } else stable = null;
            await delay(100);
        }
        throw new Error('Ghost : trajet, vitesse ou heure de retour non actualisés par OGame. Aucun envoi.');
    }

    // La distance augmente de chaque côté de la lune, jusqu’au bord ou
    // au demi-tour. Les systèmes sautés par le jeu diffèrent selon le côté.
    function nextGhostSystem(settings, initial, samples, targetMs) {
        const origin = ghostOrigin(settings).system;
        const size = settings.systems;
        const wrap = system => (system - 1 + size) % size + 1;
        const bySystem = new Map(samples.map(s => [s.system, s.returnMs]));
        const distance = system => Math.abs(system - origin);
        const firstSide = Math.sign(initial - origin) *
            (settings.circular && distance(initial) > size / 2 ? -1 : 1) || 1;
        for (const side of [firstSide, -firstSide]) {
            const limit = settings.circular ? Math.floor(size / 2) : side > 0 ? size - origin : origin - 1;
            if (!limit) continue;
            let low = 0, high = limit;
            for (let step = 0; step <= limit; step++) {
                const value = bySystem.get(wrap(origin + step * side));
                if (value == null) continue;
                if (value < targetMs) low = step + 1;
                else high = Math.min(high, step - 1);
            }
            if (low > high) continue;
            const projected = settings.circular ? Math.min(distance(initial), size - distance(initial)) : distance(initial);
            const step = projected >= low && projected <= high ? projected : Math.floor((low + high) / 2);
            return wrap(origin + side * step);
        }
        return null;
    }

    async function findGhostFlight(run) {
        const { runId, ghostSettings: settings, ghostSlowestSpeed: slowest } = run;
        const targetMs = getGhostTargetMs(run);
        const systemField = await waitForElement(GHOST_SYSTEM_SELECTOR, { timeoutMs: ELEMENT_TIMEOUT_MS });
        let firstSpeed = 10;
        let trials = 0;
        while (firstSpeed <= 100 && trials < GHOST_SYSTEM_SEARCH_MAX_ITERATIONS) {
            const guess = calculateGhostCoordinateSuggestion(targetMs, slowest, settings, firstSpeed);
            if (!guess?.withinTolerance) break;
            const samples = [];
            let system = guess.system;
            while (system !== null && trials < GHOST_SYSTEM_SEARCH_MAX_ITERATIONS) {
                if (!getActiveRun(runId)) return;
                checkGhostMoon(settings, run.ghostOriginUrl);
                const speed = guess.speedPercent;
                const alreadySelected = ghostRouteMatches(run, system, speed);
                const before = ghostFlightSnapshot();
                before.returnMs = parseGhostReturnTimeMs(before.time);
                updateRun(runId, {
                    ghostSystemSearchIteration: ++trials,
                    message: 'Ghost — essai ' + trials + ' · système ' + system + ' à ' + speed + ' %…',
                });
                refreshUi();
                if (Number(systemField.value) !== system) setFormControlValue(systemField, String(system));
                if (!samples.length) await setOgameFleetSpeedPercent(speed, runId);
                if (!getActiveRun(runId)) return;
                await delay(getRandomDelayMs(GHOST_DELAY_MIN_MS, GHOST_DELAY_MAX_MS));
                const sample = await waitForGhostFlight(run, system, speed, alreadySelected ? null : before);
                if (!sample) return;
                if (isGhostReturnWithinTolerance(sample.returnMs, targetMs, settings)) {
                    updateRun(runId, {
                        phase: 'ghost-load-all-resources',
                        ghostFlight: sample,
                        ghostPendingDelayMs: getExactRandomDelayMs(GHOST_FINAL_DELAY_MIN_MS, GHOST_FINAL_DELAY_MAX_MS),
                        ghostPendingDelayLabel: 'la vérification du retour',
                        message: 'Retour vérifié dans OGame. Préparation des ressources.',
                    });
                    refreshUi();
                    return;
                }
                samples.push(sample);
                system = nextGhostSystem(settings, guess.system, samples, targetMs);
            }
            firstSpeed = guess.speedPercent + 10;
        }
        throw new Error('Ghost : aucun retour vérifié à ±' + settings.toleranceMinutes + ' min après ' + trials + ' essai(s). Aucun envoi.');
    }

    async function startExpeditionV2Automation(options = {}) {
        const config = getStoredConfig(9);
        if (config.links.length !== 1) {
            const ui = await ensureUi();
            ui.open(9);
            ui.showError('Configurez l’URL unique d’Expédition V2 avant de lancer.');
            ui.refresh();
            return;
        }

        const directionKeys = Object.keys(LIFEFORM_DIRECTIONS);
        const direction = directionKeys[getSecureRandomIndex(directionKeys.length)];
        const directionTarget = getSecureRandomIndex(7);
        const now = Date.now();
        const runId = createRunId();
        const run = {
            runId,
            profileId: 9,
            status: 'running',
            combinedMode: Boolean(options.combinedMode),
            combinedKind: typeof options.combinedKind === 'string' ? options.combinedKind : '',
            nextProfileId:
                Number(options.nextProfileId) === 1 || Number(options.nextProfileId) === 4 ||
                Number(options.nextProfileId) === 13
                    ? Number(options.nextProfileId)
                    : null,
            phase: 'expedition-v2-open-link',
            expeditionTemplate: config.expeditionTemplate,
            expeditionUrl: config.links[0],
            expeditionAttempts: 0,
            currentLinkIndex: 0,
            expeditionV2Direction: direction,
            expeditionV2DirectionTarget: directionTarget,
            expeditionV2DirectionClicks: 0,
            expeditionV2LaunchCount: 0,
            expeditionV2LaunchDelayReady: false,
            expeditionV2PendingDelayMs: 0,
            expeditionV2PendingDelayLabel: '',
            expeditionV2PendingDelayPosition: '',
            startedAt: now,
            updatedAt: now,
            message:
                `Expédition V2 — ouverture de l’URL. Direction ` +
                `${direction === 'next' ? 'suivante' : 'précédente'}, ${directionTarget} clic(s) prévu(s).`,
        };

        GM_setValue(RUN_KEY, run);
        await setThisTabRunId(runId);
        if (!getActiveRun(runId)) return;
        refreshUi();
        navigateToUrl(config.links[0], true);
    }

    async function resumeExpeditionV2Automation(runId) {
        // Ne jamais enregistrer de nœuds DOM dans Tampermonkey.
        let noticeNodes = null;
        try {
            let run = getActiveRun(runId);
            if (!run || run.profileId !== 9) return;

            const config = getStoredConfig(9);
            const configuredUrl = config.links[0];
            if (!configuredUrl) {
                throw new Error('L’URL d’Expédition V2 est absente ou invalide.');
            }
            if (new URL(configuredUrl).origin !== window.location.origin ||
                (run.expeditionUrl && run.expeditionUrl !== configuredUrl)) {
                throw new Error('Expédition V2 : univers ou URL modifiés. Relancez depuis Galaxie.');
            }

            while (true) {
                run = getActiveRun(runId);
                if (!run) return;

                if (Number(run.expeditionV2PendingDelayMs) > 0) {
                    const canContinue = await consumeExpeditionV2Delay(runId);
                    if (!canContinue) return;
                    continue;
                }

                if (run.phase === 'expedition-v2-open-link') {
                    if (!isConfiguredPage(configuredUrl, window.location.href)) {
                        navigateToUrl(configuredUrl, false);
                        return;
                    }

                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error('La page Expédition V2 ne s’est pas chargée à temps.');
                    }
                    if (!getActiveRun(runId)) return;

                    const directionTarget = Math.max(
                        0,
                        Math.min(6, Math.floor(Number(run.expeditionV2DirectionTarget) || 0))
                    );
                    updateRun(runId, {
                        phase: directionTarget === 0
                            ? 'expedition-v2-open-template'
                            : 'expedition-v2-direction',
                        expeditionV2PendingDelayMs: getRandomDelayMs(
                            EXPEDITION_V2_DELAY_MIN_MS,
                            EXPEDITION_V2_DELAY_MAX_MS
                        ),
                        expeditionV2PendingDelayLabel: 'le chargement de l’URL',
                        message:
                            `Expédition V2 — étape 1/4 terminée. ` +
                            `${directionTarget} déplacement(s) ` +
                            `${run.expeditionV2Direction === 'next' ? 'suivant(s)' : 'précédent(s)'} prévu(s).`,
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'expedition-v2-direction') {
                    const direction = run.expeditionV2Direction === 'next' ? 'next' : 'prev';
                    const directionTarget = Math.max(
                        0,
                        Math.min(6, Math.floor(Number(run.expeditionV2DirectionTarget) || 0))
                    );
                    const completedClicks = Math.max(
                        0,
                        Math.floor(Number(run.expeditionV2DirectionClicks) || 0)
                    );
                    if (completedClicks >= directionTarget) {
                        updateRun(runId, {
                            phase: 'expedition-v2-open-template',
                            message: 'Expédition V2 — étape 2/4 terminée, préparation du modèle de flotte…',
                        });
                        refreshUi();
                        continue;
                    }

                    updateRun(runId, {
                        message:
                            `Expédition V2 — étape 2/4 : déplacement ` +
                            `${completedClicks + 1}/${directionTarget} vers la ` +
                            `${direction === 'next' ? 'galaxie suivante' : 'galaxie précédente'}…`,
                    });
                    refreshUi();
                    const directionButton = await waitForElement(LIFEFORM_DIRECTIONS[direction], {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    const nextClickCount = completedClicks + 1;
                    updateRun(runId, {
                        phase: nextClickCount >= directionTarget
                            ? 'expedition-v2-open-template'
                            : 'expedition-v2-direction',
                        expeditionV2DirectionClicks: nextClickCount,
                        expeditionV2PendingDelayMs: getRandomDelayMs(
                            EXPEDITION_V2_DELAY_MIN_MS,
                            EXPEDITION_V2_DELAY_MAX_MS
                        ),
                        expeditionV2PendingDelayLabel:
                            `le déplacement ${nextClickCount}/${directionTarget}`,
                        message:
                            `Expédition V2 — déplacement ${nextClickCount}/${directionTarget} effectué ` +
                            `vers la ${direction === 'next' ? 'galaxie suivante' : 'galaxie précédente'}.`,
                    });
                    refreshUi();
                    directionButton.click();
                    continue;
                }

                if (run.phase === 'expedition-v2-open-template') {
                    const visible = document.querySelector(EXPEDITION_V2_TEMPLATE_TRIGGER_SELECTOR);
                    const select = document.querySelector(EXPEDITION_TEMPLATE_SELECT);
                    const model = resolveExpeditionTemplate(readExpeditionTemplates(), run.expeditionTemplate);
                    if (model && isExpeditionTemplateSelected(model)) {
                        updateRun(runId, { phase: 'expedition-v2-confirm-expe', expeditionActiveModel: model });
                        continue;
                    }
                    if (!visible && select && isElementVisible(select)) {
                        const choice = await waitForExpeditionModel(run);
                        if (!choice || !getActiveRun(runId)) return;
                        updateRun(runId, { phase: 'expedition-v2-confirm-expe', expeditionActiveModel: choice });
                        select.value = choice.id;
                        select.dispatchEvent(new Event('input', { bubbles: true }));
                        select.dispatchEvent(new Event('change', { bubbles: true }));
                        continue;
                    }
                    const trigger = await waitForElement(EXPEDITION_V2_TEMPLATE_TRIGGER_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS, clickable: true,
                    });
                    if (!getActiveRun(runId)) return;
                    updateRun(runId, {
                        phase: 'expedition-v2-select-expe',
                        expeditionV2PendingDelayMs: getRandomDelayMs(EXPEDITION_V2_DELAY_MIN_MS, EXPEDITION_V2_DELAY_MAX_MS),
                        expeditionV2PendingDelayLabel: 'l’ouverture des modèles',
                        message: 'Expédition V2 — lecture des modèles de cet univers…',
                    });
                    trigger.click();
                    continue;
                }

                if (run.phase === 'expedition-v2-select-expe') {
                    const model = await waitForExpeditionModel(run);
                    if (!model) return;
                    const option = await waitForExpeditionOption(run, model);
                    if (!option || !getActiveRun(runId)) return;
                    updateRun(runId, {
                        phase: 'expedition-v2-confirm-expe',
                        expeditionActiveModel: model,
                        expeditionV2PendingDelayMs: getRandomDelayMs(EXPEDITION_V2_DELAY_MIN_MS, EXPEDITION_V2_DELAY_MAX_MS),
                        expeditionV2PendingDelayLabel: 'la sélection de « ' + model.name + ' »',
                        message: 'Expédition V2 — vérification du modèle « ' + model.name + ' »…',
                    });
                    option.click();
                    continue;
                }

                if (run.phase === 'expedition-v2-confirm-expe') {
                    const model = run.expeditionActiveModel;
                    const deadline = Date.now() + ELEMENT_TIMEOUT_MS;
                    while (!isExpeditionTemplateSelected(model)) {
                        if (!getActiveRun(runId)) return;
                        if (!model || Date.now() >= deadline) {
                            throw new Error('Modèle de flotte non confirmé par OGame. Aucun envoi.');
                        }
                        await delay(100);
                    }
                    updateRun(runId, {
                        phase: 'expedition-v2-expeditions',
                        message: 'Expédition V2 — modèle « ' + model.name + ' » confirmé.',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'expedition-v2-await-send') {
                    const result = await waitForExpeditionReceipt(run, noticeNodes);
                    noticeNodes = null;
                    if (!result || !getActiveRun(runId)) return;
                    if (result === 'limit') {
                        await completeExpeditionV2(runId);
                        return;
                    }
                    const count = (run.expeditionV2LaunchCount || 0) + 1;
                    updateRun(runId, {
                        phase: 'expedition-v2-expeditions',
                        expeditionV2LaunchCount: count,
                        expeditionVerifiedSlots: result.slots,
                        expeditionReceipt: null,
                        message: 'Expédition V2 — ' + count + ' envoi(s) confirmé(s).',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'expedition-v2-expeditions') {
                    if (hasExpeditionV2StopText() || run.expeditionVerifiedSlots?.remaining === 0 ||
                        expeditionSlotsNow()?.remaining === 0) {
                        await completeExpeditionV2(runId);
                        return;
                    }

                    const launchCount = Math.max(
                        0,
                        Math.floor(Number(run.expeditionV2LaunchCount) || 0)
                    );
                    if (launchCount >= EXPEDITION_V2_MAX_LAUNCHES) {
                        throw new Error(
                            `Le texte « Trop d’expéditions simultanées » n’est pas apparu après ` +
                            `${EXPEDITION_V2_MAX_LAUNCHES} tentatives.`
                        );
                    }

                    if (!run.expeditionV2LaunchDelayReady) {
                        const pendingLaunchNumber = launchCount + 1;
                        updateRun(runId, {
                            expeditionV2LaunchDelayReady: true,
                            expeditionV2PendingDelayMs: getExactRandomDelayMs(
                                EXPEDITION_V2_LAUNCH_DELAY_MIN_MS,
                                EXPEDITION_V2_LAUNCH_DELAY_MAX_MS
                            ),
                            expeditionV2PendingDelayLabel:
                                `le clic d’envoi ${pendingLaunchNumber}`,
                            expeditionV2PendingDelayPosition: 'before',
                            message:
                                `Expédition V2 — étape 4/4 : préparation du clic ` +
                                `${pendingLaunchNumber}, avec une nouvelle attente aléatoire…`,
                        });
                        refreshUi();
                        continue;
                    }

                    // Si le jeu est revenu sur « - », le bouton d'envoi peut déjà être masqué.
                    // Repasser une seule fois par le menu, jamais sur un autre modèle choisi.
                    if (launchCount > 0 && run.expeditionRestoredAfter !== launchCount &&
                        isExpeditionTemplateCleared()) {
                        updateRun(runId, {
                            phase: 'expedition-v2-open-template',
                            expeditionTemplate: run.expeditionActiveModel,
                            expeditionRestoredAfter: launchCount,
                            expeditionV2LaunchDelayReady: false,
                            message: 'Expédition V2 — modèle réinitialisé, nouvelle sélection…',
                        });
                        refreshUi();
                        continue;
                    }

                    // Galaxie n'affiche parfois que les slots de flotte. Garder le dernier
                    // compteur confirmé pour ne pas relire Flotte deux fois entre deux clics.
                    const liveSlots = expeditionSlotsNow();
                    let baseline = run.expeditionVerifiedSlots || liveSlots;
                    if (!baseline || (launchCount > 0 && !run.expeditionVerifiedSlots) ||
                        (liveSlots && liveSlots.used < baseline.used)) {
                        updateRun(runId, { message: 'Expédition V2 — lecture des créneaux sur Flotte…' });
                        refreshUi();
                        baseline = await readExpeditionFleetPage() || baseline;
                        if (!getActiveRun(runId)) return;
                        if (!baseline && planMeta('player-id') && planMeta('planet-id')) {
                            // Sans valeur de départ, une lecture après le clic ne prouve rien.
                            await delay(300);
                            if (!getActiveRun(runId)) return;
                            baseline = expeditionSlotsNow() || await readExpeditionFleetPage();
                            if (!getActiveRun(runId)) return;
                        }
                        if (baseline?.remaining === 0) {
                            await completeExpeditionV2(runId);
                            return;
                        }
                    }
                    const route = expeditionRoute();
                    const departures = route && await readExpeditionDepartures(route, 1500);
                    if (!getActiveRun(runId)) return;
                    updateRun(runId, {
                        message: `Expédition V2 — étape 4/4 : clic d’envoi de l’expédition ${launchCount + 1}…`,
                    });
                    refreshUi();
                    const expeditionButton = await waitForElement(EXPEDITION_V2_BUTTON_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    if (hasExpeditionV2StopText()) {
                        await completeExpeditionV2(runId);
                        return;
                    }
                    if (!isExpeditionTemplateSelected(run.expeditionActiveModel)) {
                        throw new Error('Expédition V2 : le modèle actif a changé. Aucun nouvel envoi.');
                    }
                    if (route && route !== expeditionRoute()) {
                        throw new Error('Expédition V2 : départ ou destination modifiés avant le clic.');
                    }
                    noticeNodes = new Map();
                    const before = expeditionSnapshot(noticeNodes);
                    if (departures) before.departures = { route, ids: departures };
                    before.galaxyHasExpeditionSlots = Boolean(before.slots);
                    if (baseline && (!before.slots || before.slots.used < baseline.used)) before.slots = baseline;
                    if (before.slots?.remaining === 0) {
                        await completeExpeditionV2(runId);
                        return;
                    }
                    // Persister la demande, pas une réussite : un rechargement ne doit jamais rejouer le clic.
                    updateRun(runId, {
                        phase: 'expedition-v2-await-send',
                        expeditionAttempts: (run.expeditionAttempts || 0) + 1,
                        expeditionReceipt: { ...before, deadline: Date.now() + ELEMENT_TIMEOUT_MS },
                        expeditionV2LaunchDelayReady: false,
                        expeditionV2PendingDelayMs: 0,
                        expeditionV2PendingDelayLabel: '',
                        expeditionV2PendingDelayPosition: '',
                        message: `Expédition V2 — envoi n° ${launchCount + 1}, confirmation en attente…`,
                    });
                    refreshUi();
                    expeditionButton.click();
                    continue;
                }

                throw new Error(`Phase Expédition V2 inconnue : ${run.phase}`);
            }
        } catch (error) {
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    async function consumeExpeditionV2Delay(runId) {
        const run = getActiveRun(runId);
        if (!run) return false;
        const delayMs = Math.max(0, Math.floor(Number(run.expeditionV2PendingDelayMs) || 0));
        if (delayMs === 0) return true;

        const label = run.expeditionV2PendingDelayLabel || 'l’action précédente';
        const delayPosition = run.expeditionV2PendingDelayPosition === 'before'
            ? 'avant'
            : 'après';
        updateRun(runId, {
            message:
                `Expédition V2 — attente aléatoire ${(delayMs / 1000).toFixed(2)} s ` +
                `${delayPosition} ${label}…`,
        });
        refreshUi();
        await delay(delayMs);
        if (!getActiveRun(runId)) return false;

        updateRun(runId, {
            expeditionV2PendingDelayMs: 0,
            expeditionV2PendingDelayLabel: '',
            expeditionV2PendingDelayPosition: '',
        });
        refreshUi();
        return true;
    }

    function hasExpeditionV2StopText() {
        return hasVisibleGameText(/trop d[`’']expéditions simultanées/iu);
    }

    // innerText exclut les messages en display:none. Vérifier aussi les notifications
    // qui restent dans la page avec une opacité nulle après leur disparition.
    function hasVisibleGameText(pattern) {
        const matches = (node) => pattern.test(String(node?.innerText || '').normalize('NFC').replace(/\s+/g, ' '));
        if (!matches(document.body)) return false;
        function search(node) {
            const style = window.getComputedStyle(node);
            if (node.hidden || node.getAttribute('aria-hidden') === 'true' ||
                style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
            const children = [...node.children].filter(matches);
            return children.length ? children.some(search) : isElementVisible(node);
        }
        return search(document.body);
    }

    async function completeExpeditionV2(runId) {
        const run = getActiveRun(runId);
        if (!run) return;

        if (
            run.combinedKind === 'expedition-v2-resources-lifeform' &&
            run.nextProfileId === 1
        ) {
            const resourcesConfig = getStoredConfig(1);
            if (resourcesConfig.links.length === 0) {
                await failRun(
                    runId,
                    'La configuration Ressources est devenue incomplète avant son démarrage.'
                );
                return;
            }

            await startAutomation(1, resourcesConfig.links, {
                combinedMode: true,
                combinedKind: 'expedition-v2-resources-lifeform',
                nextProfileId: 4,
            });
            return;
        }

        if (
            run.combinedKind === 'expedition-v2-lifeform' &&
            run.nextProfileId === 4
        ) {
            await startLifeformAutomation({
                combinedMode: true,
                combinedKind: 'expedition-v2-lifeform',
            });
            return;
        }

        if (
            run.combinedKind === 'expedition-v2-attacks' &&
            run.nextProfileId === 13
        ) {
            const attacksConfig = getStoredConfig(13);
            if (!attacksConfig.startUrl || attacksConfig.links.length === 0) {
                await failRun(
                    runId,
                    'La configuration Attaques est devenue incomplète avant son démarrage.'
                );
                return;
            }
            await startAttackAutomation({
                combinedMode: true,
                combinedKind: 'expedition-v2-attacks',
            });
            return;
        }

        GM_setValue(RUN_KEY, {
            ...run,
            status: 'completed',
            phase: 'expedition-v2-completed',
            updatedAt: Date.now(),
            message: 'Limite d’expéditions atteinte. ' + (run.expeditionV2LaunchCount || 0) + ' envoi(s) confirmé(s).',
        });
        await clearThisTabRunId(runId);
        refreshUi();
        await completeQueuedAction(runId);
    }

    async function startConstructionAutomation(parameters) {
        const config = getStoredConfig(7);
        if (!config.constructionLoadingUrl) {
            const ui = await ensureUi();
            ui.open(7);
            ui.showError('Configurez la Page de chargement avant de lancer Constructions.');
            ui.refresh();
            return;
        }
        const sourceOrders = Array.isArray(parameters?.orders)
            ? parameters.orders
            : [{
                r1: parameters?.r1,
                r2: parameters?.r2,
                r3: parameters?.r3,
                selectedLinkIndex: parameters?.selectedLinkIndex,
                transporterType: parameters?.transporterType,
            }];
        const orders = [];

        if (sourceOrders.length === 0 || sourceOrders.length > MAX_CONSTRUCTION_ORDERS) {
            const ui = await ensureUi();
            ui.openConstructionRunner();
            ui.showConstructionError(
                `Constructions accepte entre 1 et ${MAX_CONSTRUCTION_ORDERS} lignes.`
            );
            ui.refresh();
            return;
        }

        for (const [index, sourceOrder] of sourceOrders.entries()) {
            const selectedLinkIndex = Number(sourceOrder?.selectedLinkIndex);
            const selectedLink = config.namedLinks[selectedLinkIndex];
            const amounts = [sourceOrder?.r1, sourceOrder?.r2, sourceOrder?.r3]
                .map((value) => parseConstructionAmount(value));
            const total = amounts.some((value) => value === null)
                ? null
                : amounts.reduce((sum, value) => sum + value, 0);
            if (!selectedLink || total === null || !Number.isSafeInteger(total)) {
                const ui = await ensureUi();
                ui.openConstructionRunner();
                ui.showConstructionError(
                    `La ligne ${index + 1} contient une destination ou des montants invalides.`
                );
                ui.refresh();
                return;
            }
            const transporterType = normalizeConstructionTransporterType(
                sourceOrder?.transporterType
            );
            const smallTransporterCount = Math.ceil(
                total / config.smallTransporterCapacity
            );
            const largeTransporterCount = Math.ceil(
                total / config.largeTransporterCapacity
            );
            orders.push({
                selectedLinkIndex,
                destinationUrl: parameters.planned ? sourceOrder.destinationUrl : undefined,
                sourceCoords: parameters.planned ? sourceOrder.sourceCoords : undefined,
                r1: amounts[0],
                r2: amounts[1],
                r3: amounts[2],
                total,
                transporterType,
                smallTransporterCount,
                largeTransporterCount,
                transporterCount: transporterType === 'large'
                    ? largeTransporterCount
                    : smallTransporterCount,
            });
        }

        const firstOrder = orders[0];
        const firstLink = config.namedLinks[firstOrder.selectedLinkIndex];
        const now = Date.now();
        const runId = createRunId();
        const run = {
            runId,
            profileId: 7,
            status: 'running',
            combinedMode: false,
            combinedKind: '',
            nextProfileId: null,
            phase: 'construction-before-loading-page',
            constructionOrders: orders,
            constructionSourceUrl: parameters.planned ? config.constructionLoadingUrl : undefined,
            constructionOrderIndex: 0,
            currentLinkIndex: firstOrder.selectedLinkIndex,
            constructionR1: firstOrder.r1,
            constructionR2: firstOrder.r2,
            constructionR3: firstOrder.r3,
            constructionTotal: firstOrder.total,
            constructionTransporterType: firstOrder.transporterType,
            constructionSmallTransporterCount: firstOrder.smallTransporterCount,
            constructionLargeTransporterCount: firstOrder.largeTransporterCount,
            constructionTransporterCount: firstOrder.transporterCount,
            constructionPendingDelayMs: getRandomDelayMs(
                CONSTRUCTION_DELAY_MIN_MS,
                CONSTRUCTION_DELAY_MAX_MS
            ),
            constructionPendingDelayLabel: 'la validation des montants et de la destination',
            startedAt: now,
            updatedAt: now,
            message:
                `Constructions — ligne 1/${orders.length}, actions 1 à 3/7 validées : ${firstLink.name}, ` +
                `${formatInteger(firstOrder.total)} ressources, ` +
                `${formatInteger(firstOrder.transporterCount)} ` +
                `${getConstructionTransporterLabel(
                    firstOrder.transporterType,
                    firstOrder.transporterCount
                )}…`,
        };

        GM_setValue(RUN_KEY, run);
        await setThisTabRunId(runId);
        if (!getActiveRun(runId)) return;
        refreshUi();
        await resumeConstructionAutomation(runId);
    }

    async function resumeConstructionAutomation(runId) {
        try {
            let run = getActiveRun(runId);
            if (!run || run.profileId !== 7) return;

            const config = getStoredConfig(7);
            if (!config.constructionLoadingUrl) {
                throw new Error(
                    'La Page de chargement de Constructions n’est plus configurée.'
                );
            }

            while (true) {
                run = getActiveRun(runId);
                if (!run) return;
                const orders = getConstructionRunOrders(run);
                const orderIndex = getConstructionRunOrderIndex(run, orders);
                const currentOrder = orders[orderIndex];
                const selectedLink = config.namedLinks[currentOrder?.selectedLinkIndex];
                if (!currentOrder || !selectedLink) {
                    throw new Error('La destination Constructions de la ligne en cours n’existe plus.');
                }
                if (run.constructionSourceUrl && (config.constructionLoadingUrl !== run.constructionSourceUrl ||
                    selectedLink.url !== currentOrder.destinationUrl)) {
                    throw new Error('Les liens ont changé depuis la validation de la tournée. Relancez le calcul.');
                }

                if (Number(run.constructionPendingDelayMs) > 0) {
                    const canContinue = await consumeConstructionDelay(runId);
                    if (!canContinue) return;
                    continue;
                }

                if (run.phase === 'construction-before-loading-page') {
                    updateRun(runId, {
                        phase: 'construction-open-loading-page',
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            'action 4/7 : ouverture de la Page de chargement…',
                    });
                    refreshUi();
                    navigateToUrl(config.constructionLoadingUrl, true);
                    return;
                }

                if (run.phase === 'construction-open-loading-page') {
                    if (!isConfiguredPage(config.constructionLoadingUrl, window.location.href)) {
                        navigateToUrl(config.constructionLoadingUrl, false);
                        return;
                    }

                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error(
                            'La Page de chargement de Constructions ne s’est pas chargée à temps.'
                        );
                    }
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'construction-before-open-link',
                        constructionPendingDelayMs: getRandomDelayMs(
                            CONSTRUCTION_DELAY_MIN_MS,
                            CONSTRUCTION_DELAY_MAX_MS
                        ),
                        constructionPendingDelayLabel: 'le chargement de la Page de chargement',
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            'Page de chargement prête, préparation de la destination…',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'construction-before-open-link') {
                    updateRun(runId, {
                        phase: 'construction-open-link',
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            `action 4/7 : ouverture de ${selectedLink.name}…`,
                    });
                    refreshUi();
                    navigateToUrl(selectedLink.url, true);
                    return;
                }

                if (run.phase === 'construction-open-link') {
                    if (!isConfiguredPage(selectedLink.url, window.location.href)) {
                        navigateToUrl(selectedLink.url, false);
                        return;
                    }

                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error('La page Constructions ne s’est pas chargée à temps.');
                    }
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'construction-fill-transporters',
                        constructionPendingDelayMs: getRandomDelayMs(
                            CONSTRUCTION_DELAY_MIN_MS,
                            CONSTRUCTION_DELAY_MAX_MS
                        ),
                        constructionPendingDelayLabel: 'le chargement de la destination',
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            `action 4/7 terminée : ${selectedLink.name} est chargée.`,
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'construction-fill-transporters') {
                    if (currentOrder.sourceCoords && (planCoordinates(planMeta('planet-coordinates')) !== currentOrder.sourceCoords ||
                        planMeta('planet-type') !== 'planet')) {
                        throw new Error('Départ différent de la planète mère de la tournée. Vérifie la Page de chargement.');
                    }
                    const transporterType = normalizeConstructionTransporterType(
                        currentOrder.transporterType
                    );
                    const transporterLabel = getConstructionTransporterLabel(
                        transporterType,
                        currentOrder.transporterCount
                    );
                    const transporterSelector = transporterType === 'large'
                        ? CONSTRUCTION_LARGE_TRANSPORTER_SELECTOR
                        : CONSTRUCTION_TRANSPORTER_SELECTOR;
                    updateRun(runId, {
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, action 5/7 : saisir ` +
                            `${formatInteger(currentOrder.transporterCount)} ${transporterLabel}…`,
                    });
                    refreshUi();
                    const input = await waitForElement(transporterSelector, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: false,
                    });
                    if (!getActiveRun(runId)) return;

                    setFormControlValue(input, String(currentOrder.transporterCount));
                    updateRun(runId, {
                        phase: 'construction-continue',
                        constructionSlotsBefore: readFleetSlotsNow()?.used ?? null,
                        constructionPendingDelayMs: getRandomDelayMs(
                            500,
                            1500
                        ),
                        constructionPendingDelayLabel:
                            `la saisie du nombre de ${transporterLabel}`,
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, action 5/7 : ` +
                            `${formatInteger(currentOrder.transporterCount)} ${transporterLabel} saisies, ` +
                            'préparation du clic sur Continuer…',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'construction-continue') {
                    updateRun(runId, {
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            'action 5/7 : cliquer sur Continuer…',
                    });
                    refreshUi();
                    const continueButton = await waitForElement(CONSTRUCTION_CONTINUE_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;

                    if (run.constructionSourceUrl) {
                        const selector = currentOrder.transporterType === 'large'
                            ? CONSTRUCTION_LARGE_TRANSPORTER_SELECTOR : CONSTRUCTION_TRANSPORTER_SELECTOR;
                        verifyPlannedAmount(selector, currentOrder.transporterCount, 'transporteurs');
                    }
                    const pageExitPromise = waitForPageExit(3000, CONSTRUCTION_RESOURCE_SELECTORS.r1);
                    updateRun(runId, {
                        phase: 'construction-wait-resources-page',
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            'action 5/7 terminée : attente de la page des ressources…',
                    });
                    refreshUi();
                    continueButton.click();
                    const pageExited = await pageExitPromise;
                    if (pageExited) return;
                    continue;
                }

                if (
                    run.phase === 'construction-wait-resources-page' ||
                    run.phase === 'construction-wait-send-page'
                ) {
                    const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
                    if (renderResult.timedOut) {
                        throw new Error('La page des ressources Constructions ne s’est pas chargée à temps.');
                    }
                    if (!getActiveRun(runId)) return;

                    updateRun(runId, {
                        phase: 'construction-fill-resources',
                        constructionPendingDelayMs: getRandomDelayMs(
                            CONSTRUCTION_DELAY_MIN_MS,
                            CONSTRUCTION_DELAY_MAX_MS
                        ),
                        constructionPendingDelayLabel: 'le chargement de la page des ressources',
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            'page des ressources chargée, préparation de l’action 6/7…',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'construction-fill-resources') {
                    const resourceEntries = [
                        ['R1', CONSTRUCTION_RESOURCE_SELECTORS.r1, currentOrder.r1],
                        ['R2', CONSTRUCTION_RESOURCE_SELECTORS.r2, currentOrder.r2],
                        ['R3', CONSTRUCTION_RESOURCE_SELECTORS.r3, currentOrder.r3],
                    ];
                    if (resourceEntries.some(([, selector]) => !selector)) {
                        await pauseConstructionForMissingActions(
                            runId,
                            'Constructions prête jusqu’à l’action 5/7. Les sélecteurs X, Y et Z de l’action 6 restent à ajouter.'
                        );
                        return;
                    }

                    updateRun(runId, {
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            'action 6/7 : saisir R1, R2 et R3…',
                    });
                    refreshUi();
                    for (const [, selector, value] of resourceEntries) {
                        const resourceInput = await waitForElement(selector, {
                            timeoutMs: ELEMENT_TIMEOUT_MS,
                            clickable: false,
                        });
                        if (!getActiveRun(runId)) return;
                        setFormControlValue(resourceInput, String(value));
                    }

                    updateRun(runId, {
                        phase: 'construction-send',
                        constructionPendingDelayMs: getRandomDelayMs(
                            CONSTRUCTION_DELAY_MIN_MS,
                            CONSTRUCTION_DELAY_MAX_MS
                        ),
                        constructionPendingDelayLabel: 'la saisie de R1, R2 et R3',
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            'action 6/7 terminée : R1, R2 et R3 saisis.',
                    });
                    refreshUi();
                    continue;
                }

                if (run.phase === 'construction-send') {
                    if (currentOrder.sourceCoords && (planCoordinates(planMeta('planet-coordinates')) !== currentOrder.sourceCoords ||
                        planMeta('planet-type') !== 'planet')) {
                        throw new Error('La planète de départ a changé. Envoi annulé.');
                    }
                    if (!CONSTRUCTION_SEND_SELECTOR) {
                        await pauseConstructionForMissingActions(
                            runId,
                            'Constructions prête jusqu’à l’action 6/7. Le sélecteur du bouton Envoyer reste à ajouter.'
                        );
                        return;
                    }

                    updateRun(runId, {
                        message:
                            `Constructions — ligne ${orderIndex + 1}/${orders.length}, ` +
                            'action 7/7 : cliquer sur Envoyer…',
                    });
                    refreshUi();
                    const sendButton = await waitForElement(CONSTRUCTION_SEND_SELECTOR, {
                        timeoutMs: ELEMENT_TIMEOUT_MS,
                        clickable: true,
                    });
                    if (!getActiveRun(runId)) return;
                    if (run.constructionSourceUrl) {
                        verifyPlannedDestination(currentOrder.destinationUrl);
                        for (const [key, selector] of Object.entries(CONSTRUCTION_RESOURCE_SELECTORS)) {
                            verifyPlannedAmount(selector, currentOrder[key], key);
                        }
                    }
                    // Cette phase survit à une navigation : ne jamais rejouer un envoi incertain.
                    updateRun(runId, {
                        phase: 'construction-confirm-send',
                        constructionSlotsBefore: readFleetSlotsNow()?.used ?? run.constructionSlotsBefore ?? null,
                        constructionHadSuccess: hasVisibleGameText(FLEET_SENT_MESSAGE),
                        constructionSendOrigin: window.location.origin,
                        constructionSendDeadline: Date.now() + ELEMENT_TIMEOUT_MS,
                        message: `Constructions — ligne ${orderIndex + 1}/${orders.length} : confirmation en attente…`,
                    });
                    sendButton.click();
                    refreshUi();
                    continue;
                }

                if (run.phase === 'construction-confirm-send') {
                    if (!(await waitForConstructionSend(run))) return;
                    const activeRun = getActiveRun(runId);
                    if (!activeRun) return;

                    const nextOrderIndex = orderIndex + 1;
                    if (nextOrderIndex < orders.length) {
                        const nextOrder = orders[nextOrderIndex];
                        const nextLink = config.namedLinks[nextOrder.selectedLinkIndex];
                        if (!nextLink) {
                            throw new Error(
                                `La destination Constructions de la ligne ${nextOrderIndex + 1} n’existe plus.`
                            );
                        }

                        GM_setValue(RUN_KEY, {
                            ...activeRun,
                            phase: 'construction-before-loading-page',
                            constructionOrderIndex: nextOrderIndex,
                            currentLinkIndex: nextOrder.selectedLinkIndex,
                            constructionR1: nextOrder.r1,
                            constructionR2: nextOrder.r2,
                            constructionR3: nextOrder.r3,
                            constructionTotal: nextOrder.total,
                            constructionTransporterType: nextOrder.transporterType,
                            constructionSmallTransporterCount: nextOrder.smallTransporterCount,
                            constructionLargeTransporterCount: nextOrder.largeTransporterCount,
                            constructionTransporterCount: nextOrder.transporterCount,
                            constructionPendingDelayMs: getRandomDelayMs(
                                CONSTRUCTION_DELAY_MIN_MS,
                                CONSTRUCTION_DELAY_MAX_MS
                            ),
                            constructionPendingDelayLabel:
                                `l’envoi de la ligne ${orderIndex + 1}/${orders.length}`,
                            updatedAt: Date.now(),
                            message:
                                `Constructions — ligne ${orderIndex + 1}/${orders.length} terminée. ` +
                                `La ligne ${nextOrderIndex + 1}/${orders.length} reprendra à l’action 4 ` +
                                'avec la Page de chargement.',
                        });
                        refreshUi();
                        continue;
                    }

                    GM_setValue(RUN_KEY, {
                        ...activeRun,
                        status: 'completed',
                        phase: 'construction-completed',
                        updatedAt: Date.now(),
                        message:
                            `Constructions terminée : ${orders.length} ligne` +
                            `${orders.length > 1 ? 's' : ''} exécutée${orders.length > 1 ? 's' : ''}.`,
                    });
                    void clearThisTabRunId(runId);
                    refreshUi();
                    await completeQueuedAction(runId);
                    return;
                }

                throw new Error(`Phase Constructions inconnue : ${run.phase}`);
            }
        } catch (error) {
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    async function waitForConstructionSend(run) {
        while (getActiveRun(run.runId) && window.location.origin === run.constructionSendOrigin) {
            if (!run.constructionHadSuccess && hasVisibleGameText(FLEET_SENT_MESSAGE)) return true;
            const slots = readFleetSlotsNow();
            if (Number.isInteger(run.constructionSlotsBefore) && slots?.used > run.constructionSlotsBefore) {
                const send = document.querySelector('#sendFleet');
                if (!send || !isElementVisible(send)) return true;
            }
            if (!Number.isFinite(run.constructionSendDeadline) || Date.now() >= run.constructionSendDeadline) break;
            await delay(100);
        }
        if (!getActiveRun(run.runId)) return false;
        throw new Error(`Constructions — ligne ${run.constructionOrderIndex + 1} : envoi non confirmé. Vérifiez les mouvements de flotte avant de relancer.`);
    }

    async function pauseConstructionForMissingActions(runId, message) {
        const run = getActiveRun(runId);
        if (!run) return;
        GM_setValue(RUN_KEY, {
            ...run,
            status: 'needs-actions',
            updatedAt: Date.now(),
            message,
        });
        await clearThisTabRunId(runId);
        GM_deleteValue(ACTION_SEQUENCE_KEY);
        refreshUi();
    }

    async function consumeConstructionDelay(runId) {
        const run = getActiveRun(runId);
        if (!run) return false;

        const delayMs = Math.max(0, Math.floor(Number(run.constructionPendingDelayMs) || 0));
        if (delayMs === 0) return true;

        const label = run.constructionPendingDelayLabel || 'l’action précédente';
        updateRun(runId, {
            message:
                `Constructions — attente aléatoire ${(delayMs / 1000).toFixed(2)} s après ${label}…`,
        });
        refreshUi();
        await delay(delayMs);
        if (!getActiveRun(runId)) return false;

        updateRun(runId, {
            constructionPendingDelayMs: 0,
            constructionPendingDelayLabel: '',
        });
        refreshUi();
        return true;
    }

    async function resumeAutomationForThisTab() {
        const run = getRunState();
        if (run.status !== 'running' || !run.runId) {
            return;
        }

        const tabRunId = await getThisTabRunId();
        if (tabRunId !== run.runId || !getActiveRun(run.runId)) {
            return;
        }

        const config = getStoredConfig(run.profileId);
        if (config.links.length === 0 || run.currentLinkIndex >= config.links.length) {
            await failRun(run.runId, 'Configuration de liens absente ou incohérente.');
            return;
        }
        if (run.profileId === 4) {
            await resumeLifeformAutomation(run.runId);
            return;
        }
        if (run.profileId === 6) {
            await resumeImportAutomation(run.runId);
            return;
        }
        if (run.profileId === 7) {
            await resumeConstructionAutomation(run.runId);
            return;
        }
        if (run.profileId === 8) {
            await resumeGhostAutomation(run.runId);
            return;
        }
        if (run.profileId === 9) {
            await resumeExpeditionV2Automation(run.runId);
            return;
        }
        if (run.profileId === 11) {
            await resumeRepatriationAutomation(run.runId);
            return;
        }
        if (run.profileId === 12) {
            await resumeMechaAutomation(run.runId);
            return;
        }
        if (run.profileId === 13) {
            await resumeAttackAutomation(run.runId);
            return;
        }
        if (run.profileId === 15) {
            await resumeSwitchFdvAutomation(run.runId);
            return;
        }
        if (run.profileId === 2 && !config.startUrl) {
            await failRun(run.runId, 'Lien de départ de la série 2 absent ou invalide.');
            return;
        }

        const currentUrl = config.links[run.currentLinkIndex];

        if (run.profileId === 2 && run.phase === 'open-start-page') {
            if (!isConfiguredPage(config.startUrl, window.location.href)) {
                navigateToUrl(config.startUrl, false);
                return;
            }

            const startPageResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);
            if (startPageResult.timedOut) {
                await failRun(run.runId, 'Le lien de départ ne s’est pas chargé à temps.');
                return;
            }
            if (!getActiveRun(run.runId)) return;

            let slots;
            try {
                slots = await readExpeditionSlots(ELEMENT_TIMEOUT_MS);
            } catch (error) {
                await failRun(
                    run.runId,
                    error instanceof Error ? error.message : String(error),
                    error
                );
                return;
            }
            if (!getActiveRun(run.runId)) return;

            if (slots.remaining === 0) {
                if (
                    run.combinedKind === 'expeditions-lifeform' &&
                    run.nextProfileId === 4
                ) {
                    await startLifeformAutomation({
                        combinedMode: true,
                        combinedKind: 'expeditions-lifeform',
                    });
                    return;
                }

                GM_setValue(RUN_KEY, {
                    ...getRunState(),
                    status: 'completed',
                    targetExecutions: 0,
                    updatedAt: Date.now(),
                    message:
                        `Série 2 terminée sans action : ${slots.used}/${slots.maximum} ` +
                        'expéditions sont déjà utilisées.',
                });
                await clearThisTabRunId(run.runId);
                refreshUi();
                await completeQueuedAction(run.runId);
                return;
            }

            updateRun(run.runId, {
                phase: 'open-link',
                targetExecutions: slots.remaining,
                message:
                    `Série 2 — créneaux ${slots.used}/${slots.maximum}, ` +
                    `${slots.remaining} exécution(s) prévue(s) — ` +
                    `ouverture du lien ${run.currentLinkIndex + 1}/${config.links.length} choisi aléatoirement…`,
            });
            refreshUi();
            navigateToUrl(currentUrl, false);
            return;
        }

        if (run.phase === 'open-link') {
            if (!isConfiguredPage(currentUrl, window.location.href)) {
                navigateToUrl(currentUrl, false);
                return;
            }

            const postLoadDelayMs = getRandomDelayMs(
                POST_ACTION_DELAY_MIN_MS,
                POST_ACTION_DELAY_MAX_MS
            );
            updateRun(run.runId, {
                phase: 'run-steps',
                nextStepIndex: 0,
                pendingPostActionDelayMs: postLoadDelayMs,
                pendingPostActionLabel: 'chargement de l’URL',
                message:
                    run.profileId === 2
                        ? `Série 2 — boucle ${run.cycleNumber}/${getExecutionTarget(run)} : URL chargée.`
                        : `Série 1 — boucle ${run.currentLinkIndex + 1}/${config.links.length} : URL chargée.`,
            });
        }

        await processCurrentLink(run.runId);
    }

    async function processCurrentLink(runId) {
        try {
            let run = getActiveRun(runId);
            if (!run) return;
            const config = getStoredConfig(run.profileId);
            const actionSteps = getActionSteps(run.profileId);

            refreshUi();
            const renderResult = await waitUntilPageUsable(PAGE_TIMEOUT_MS);

            run = getActiveRun(runId);
            if (!run) return;

            if (renderResult.timedOut) {
                throw new Error('La page ne s’est pas stabilisée dans le délai prévu.');
            }

            if (actionSteps.length === 0) {
                GM_setValue(RUN_KEY, {
                    ...run,
                    status: 'needs-actions',
                    updatedAt: Date.now(),
                    message:
                        `Série ${run.profileId} — lien ${run.currentLinkIndex + 1}/${config.links.length} chargé. ` +
                        'Les actions de cette série doivent maintenant être renseignées.',
                });
                await clearThisTabRunId(runId);
                refreshUi();
                return;
            }

            while (true) {
                run = getActiveRun(runId);
                if (!run) return;

                if (Number(run.pendingPostActionDelayMs) > 0) {
                    const canContinue = await consumePostActionDelay(runId);
                    if (!canContinue) return;
                    continue;
                }

                if (run.nextStepIndex >= actionSteps.length) {
                    await finishCurrentLink(runId);
                    return;
                }

                const stepIndex = run.nextStepIndex;
                const step = actionSteps[stepIndex];
                const progressLabel =
                    run.profileId === 2
                        ? `Série 2 — exécution ${run.cycleNumber}/${getExecutionTarget(run)}`
                        : `Série 1 — lien ${run.currentLinkIndex + 1}/${config.links.length}`;
                updateRun(runId, {
                    message:
                        `${progressLabel} — ` +
                        `action ${stepIndex + 1}/${actionSteps.length}` +
                        `${step.name ? ` : ${step.name}` : ''}…`,
                });
                refreshUi();

                const pageWillResume = await executeStep(runId, stepIndex, step);
                if (pageWillResume) {
                    return;
                }
            }
        } catch (error) {
            if (error instanceof ElementNotFoundError) {
                console.warn(`[Projet secret] ${error.message} Passage au lien suivant.`);
                await finishCurrentLink(runId, {
                    skipped: true,
                    reason: error.message,
                });
                return;
            }
            await failRun(runId, error instanceof Error ? error.message : String(error), error);
        }
    }

    async function executeStep(runId, stepIndex, step) {
        if (!step || typeof step.type !== 'string') {
            throw new Error(`Action ${stepIndex + 1} invalide.`);
        }

        if (step.type === 'waitPage') {
            const result = await waitUntilPageUsable(step.timeoutMs || PAGE_TIMEOUT_MS);
            if (result.timedOut) {
                throw new Error(`Délai dépassé pendant l’action ${stepIndex + 1}.`);
            }
            advanceStep(runId, stepIndex);
            return false;
        }

        if (step.type === 'waitFor') {
            await waitForElement(step.selector, {
                timeoutMs: step.elementTimeoutMs || ELEMENT_TIMEOUT_MS,
                clickable: false,
            });
            advanceStep(runId, stepIndex);
            return false;
        }

        if (step.type === 'setValue') {
            const element = await waitForElement(step.selector, {
                timeoutMs: step.elementTimeoutMs || ELEMENT_TIMEOUT_MS,
                clickable: false,
            });
            const activeRun = getActiveRun(runId);
            if (!activeRun) return true;

            const configuredValue = step.configValue
                ? getStoredConfig(activeRun.profileId)[step.configValue]
                : undefined;
            const value = String(configuredValue ?? step.value ?? step.defaultValue ?? '');
            setFormControlValue(element, value);
            console.info(
                `[Projet secret] Valeur ${value} saisie pour l’action ${stepIndex + 1} : ${step.name || step.selector}`,
                element
            );
            advanceStep(runId, stepIndex);
            return false;
        }

        if (step.type === 'delay') {
            await delay(scaleActionDelayMs(step.ms));
            advanceStep(runId, stepIndex);
            return false;
        }

        if (step.type === 'pause') {
            const run = getActiveRun(runId);
            if (!run) return true;

            GM_setValue(RUN_KEY, {
                ...run,
                status: 'needs-actions',
                updatedAt: Date.now(),
                message: step.message || `Pause après l’action ${stepIndex}.`,
            });
            await clearThisTabRunId(runId);
            refreshUi();
            return true;
        }

        if (step.type === 'click') {
            let element = await waitForElement(step.selector, {
                timeoutMs: step.elementTimeoutMs || ELEMENT_TIMEOUT_MS,
                clickable: true,
            });

            if (!getActiveRun(runId)) {
                return true;
            }

            if (step.randomDelayBefore) {
                const randomDelayMs = getRandomDelayMs(
                    step.randomDelayBefore.minMs,
                    step.randomDelayBefore.maxMs
                );
                const run = getActiveRun(runId);
                if (!run) return true;

                updateRun(runId, {
                    message:
                        (run.profileId === 2
                            ? `Série 2 — exécution ${run.cycleNumber}/${getExecutionTarget(run)} — `
                            : `Série 1 — lien ${run.currentLinkIndex + 1}/${getStoredConfig(1).links.length} — `) +
                        `attente aléatoire ${(randomDelayMs / 1000).toFixed(2)} s avant ${step.name || 'le clic'}…`,
                });
                refreshUi();
                console.info(
                    `[Projet secret] Attente aléatoire avant l’action ${stepIndex + 1} : ${randomDelayMs} ms`
                );
                await delay(randomDelayMs);

                if (!getActiveRun(runId)) {
                    return true;
                }
            }

            element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'auto' });
            await delay(scaleActionDelayMs(50));

            // Enregistrer l'action suivante avant le clic permet de reprendre
            // correctement après une navigation ou un rechargement de page.
            if (!advanceStep(runId, stepIndex)) return true;
            const waitsForPage = step.waitAfter === 'page';
            const pageExitPromise = waitsForPage
                ? waitForPageExit(3000, getActionSteps(getRunState().profileId)[stepIndex + 1]?.selector || '#sendall')
                : null;
            const clickCount = Math.max(1, Math.floor(Number(step.clickCount) || 1));
            const clickIntervalMs = scaleActionDelayMs(step.clickIntervalMs);

            for (let clickNumber = 1; clickNumber <= clickCount; clickNumber += 1) {
                if (!getActiveRun(runId)) {
                    return true;
                }

                if (clickNumber > 1) {
                    if (waitsForPage) {
                        const intervalResult = await Promise.race([
                            pageExitPromise.then((didExit) => (didExit ? 'page-exited' : 'no-exit')),
                            delay(clickIntervalMs).then(() => 'interval-finished'),
                        ]);
                        if (intervalResult === 'no-exit') break;
                        if (intervalResult === 'page-exited') {
                            console.info(
                                '[Projet secret] La page a été quittée avant le second clic ; le premier clic a été pris en compte.'
                            );
                            return true;
                        }
                    } else {
                        await delay(clickIntervalMs);
                    }

                    if (!getActiveRun(runId)) return true;
                    if (!element.isConnected) {
                        try {
                            element = await waitForElement(step.selector, {
                                timeoutMs: 1000,
                                clickable: true,
                            });
                        } catch (error) {
                            if (error instanceof ElementNotFoundError) {
                                console.info(
                                    '[Projet secret] Le bouton a disparu après le premier clic ; le second clic de sécurité est ignoré.'
                                );
                                break;
                            }
                            throw error;
                        }
                    }
                }

                console.info(
                    `[Projet secret] Clic ${clickNumber}/${clickCount} de l’action ${stepIndex + 1} : ` +
                        `${step.name || step.selector}`,
                    element
                );
                if (!getActiveRun(runId)) return true;
                element.click();
            }

            if (waitsForPage) {
                const pageExited = await pageExitPromise;
                if (pageExited) {
                    return true;
                }

                // Couvre aussi les applications monopages sans événement pagehide.
                const result = await waitUntilPageUsable(step.timeoutMs || PAGE_TIMEOUT_MS);
                if (result.timedOut) {
                    throw new Error(`La page attendue après l’action ${stepIndex + 1} ne s’est pas stabilisée.`);
                }
            }

            return false;
        }

        throw new Error(`Type d’action inconnu : ${step.type}`);
    }

    async function consumePostActionDelay(runId) {
        const run = getActiveRun(runId);
        if (!run) return false;

        const delayMs = Math.max(0, Math.floor(Number(run.pendingPostActionDelayMs) || 0));
        if (delayMs === 0) return true;

        const label = run.pendingPostActionLabel || 'l’action précédente';
        const progressLabel =
            run.profileId === 2
                ? `Série 2 — boucle ${run.cycleNumber}/${getExecutionTarget(run)}`
                : `Série 1 — boucle ${run.currentLinkIndex + 1}/${getStoredConfig(1).links.length}`;
        updateRun(runId, {
            message:
                `${progressLabel} — pause aléatoire de ${(delayMs / 1000).toFixed(2)} s ` +
                `après ${label}…`,
        });
        refreshUi();
        console.info(`[Projet secret] Pause après ${label} : ${delayMs} ms`);

        await delay(delayMs);
        if (!getActiveRun(runId)) return false;

        updateRun(runId, {
            pendingPostActionDelayMs: 0,
            pendingPostActionLabel: '',
        });
        refreshUi();
        return true;
    }

    async function finishCurrentLink(runId, outcome = {}) {
        const run = getActiveRun(runId);
        if (!run) return;

        const config = getStoredConfig(run.profileId);
        const nextIndex = run.currentLinkIndex + 1;
        const skippedCount = Number(run.skippedCount || 0) + (outcome.skipped ? 1 : 0);
        const outcomePrefix = outcome.skipped
            ? `Série ${run.profileId} — ` +
              `${run.profileId === 2 ? `exécution ${run.cycleNumber}` : `lien ${run.currentLinkIndex + 1}`} ignoré(e) : ` +
              `${outcome.reason || 'élément introuvable'}. `
            : '';

        if (run.profileId === 2) {
            const executionTarget = getExecutionTarget(run);
            const nextExecution = run.cycleNumber + 1;

            if (nextExecution <= executionTarget) {
                updateRun(runId, {
                    phase: 'open-link',
                    nextStepIndex: 0,
                    cycleNumber: nextExecution,
                    skippedCount,
                    pendingPostActionDelayMs: 0,
                    pendingPostActionLabel: '',
                    message:
                        `${outcomePrefix}Série 2 — boucle ${nextExecution}/${executionTarget} : ` +
                        'rechargement du lien choisi avant l’action 1…',
                });
                refreshUi();
                navigateToUrl(config.links[run.currentLinkIndex], true);
                return;
            }

            if (
                run.combinedKind === 'expeditions-lifeform' &&
                run.nextProfileId === 4
            ) {
                await startLifeformAutomation({
                    combinedMode: true,
                    combinedKind: 'expeditions-lifeform',
                });
                return;
            }

            GM_setValue(RUN_KEY, {
                ...run,
                status: 'completed',
                skippedCount,
                updatedAt: Date.now(),
                message:
                    `Série 2 terminée : ${executionTarget} exécution(s) sur le lien choisi, ` +
                    `${skippedCount} ignorée(s).`,
            });
            await clearThisTabRunId(runId);
            refreshUi();
            return;
        }

        if (nextIndex < config.links.length) {
            updateRun(runId, {
                phase: 'open-link',
                currentLinkIndex: nextIndex,
                nextStepIndex: 0,
                skippedCount,
                message:
                    `${outcomePrefix}Série ${run.profileId} — ` +
                    `ouverture du lien ${nextIndex + 1} sur ${config.links.length}…`,
            });
            refreshUi();
            navigateToUrl(config.links[nextIndex], false);
            return;
        }

        if (
            run.profileId === 1 &&
            run.combinedKind === 'expedition-v2-resources-lifeform' &&
            run.nextProfileId === 4
        ) {
            const lifeformConfig = getStoredConfig(4);
            if (lifeformConfig.links.length === 0) {
                await failRun(
                    runId,
                    'La configuration Forme de vie est devenue incomplète avant son démarrage.'
                );
                return;
            }

            await startLifeformAutomation({
                combinedMode: true,
                combinedKind: 'expedition-v2-resources-lifeform',
            });
            return;
        }

        if (run.profileId === 1 && run.combinedMode && run.nextProfileId === 2) {
            const expeditionsConfig = getStoredConfig(2);
            if (expeditionsConfig.links.length === 0 || !expeditionsConfig.startUrl) {
                await failRun(
                    runId,
                    'La configuration Expéditions est devenue incomplète avant son démarrage.'
                );
                return;
            }

            await startAutomation(2, expeditionsConfig.links, {
                combinedMode: true,
                combinedKind: 'resources-expeditions',
                nextProfileId: null,
            });
            return;
        }

        const sequence = GM_getValue(ACTION_SEQUENCE_KEY, null);
        const standalone = !run.actionSequence ||
            (sequence?.actions?.length === 1 && sequence.actions[0] === 1);
        if (config.repeat && !run.combinedMode && standalone) {
            updateRun(runId, {
                phase: 'open-link',
                currentLinkIndex: 0,
                nextStepIndex: 0,
                cycleNumber: run.cycleNumber + 1,
                skippedCount,
                message:
                    `${outcomePrefix}Série ${run.profileId} — nouveau cycle ${run.cycleNumber + 1} — ` +
                    'ouverture du premier lien…',
            });
            refreshUi();
            navigateToUrl(config.links[0], true);
            return;
        }

        GM_setValue(RUN_KEY, {
            ...run,
            status: 'completed',
            skippedCount,
            updatedAt: Date.now(),
            message:
                `Série ${run.profileId} terminée : ${config.links.length} lien(s) parcouru(s), ` +
                `${skippedCount} ignoré(s).`,
        });
        await clearThisTabRunId(runId);
        refreshUi();
        await completeQueuedAction(runId);
    }

    function advanceStep(runId, completedStepIndex) {
        const run = getActiveRun(runId);
        if (!run || run.nextStepIndex !== completedStepIndex) {
            return false;
        }

        const actionCount = getActionSteps(run.profileId).length;
        updateRun(runId, {
            nextStepIndex: completedStepIndex + 1,
            pendingPostActionDelayMs: getRandomDelayMs(
                POST_ACTION_DELAY_MIN_MS,
                POST_ACTION_DELAY_MAX_MS
            ),
            pendingPostActionLabel: `l’action ${completedStepIndex + 1}/${actionCount}`,
        });
        return true;
    }

    async function stopAutomation(message) {
        const run = getRunState();
        GM_deleteValue(ACTION_SEQUENCE_KEY);
        if (run.runId) {
            GM_setValue(RUN_KEY, {
                ...run,
                status: 'stopped',
                updatedAt: Date.now(),
                message,
            });
            await clearThisTabRunId(run.runId);
        }
        refreshUi();
    }

    async function cancelCurrentActionSequence() {
        const run = getRunState();
        const queuedSequence = GM_getValue(ACTION_SEQUENCE_KEY, null);
        if (run.status !== 'running' && !queuedSequence) return;

        const ui = await ensureUi();
        ui.closePendingRunners();
        if (run.status === 'running') {
            await stopAutomation('Action et suite de la séquence annulées depuis la barre.');
        } else {
            GM_deleteValue(ACTION_SEQUENCE_KEY);
            if (run.runId) {
                GM_setValue(RUN_KEY, {
                    ...run,
                    status: 'stopped',
                    updatedAt: Date.now(),
                    message: 'Séquence annulée avant le lancement de l’action suivante.',
                });
                await clearThisTabRunId(run.runId);
            }
            refreshUi();
        }
        ui.refresh();
    }

    async function failRun(runId, message, error) {
        const run = getActiveRun(runId);
        if (!run) return;

        GM_deleteValue(ACTION_SEQUENCE_KEY);
        GM_setValue(RUN_KEY, {
            ...run,
            status: 'error',
            updatedAt: Date.now(),
            message: `Erreur : ${message}`,
        });
        await clearThisTabRunId(runId);
        refreshUi();
        console.error('[Projet secret]', error || message);
    }

    function normalizeProfileId(profileId) {
        const value = Number(profileId);
        if (
            value === 4 || value === 6 || value === 7 || value === 8 ||
            value === 9 || value === 11 || value === 12 || value === 13 || value === 15
        ) return value;
        return value === 2 ? 2 : 1;
    }

    function normalizeEditorProfileId(profileId) {
        const value = Number(profileId);
        if (value === 3 || value === 10 || value === 14) return value;
        return normalizeProfileId(value);
    }

    function getProfileLabel(profileId) {
        const normalizedProfileId = normalizeProfileId(profileId);
        if (normalizedProfileId === 4) return 'Forme de vie';
        if (normalizedProfileId === 6) return 'Import';
        if (normalizedProfileId === 7) return 'Constructions';
        if (normalizedProfileId === 8) return 'Ghost';
        if (normalizedProfileId === 9) return 'Expédition V2';
        if (normalizedProfileId === 11) return 'Rappatriement';
        if (normalizedProfileId === 12) return 'Bâtiments Mecha';
        if (normalizedProfileId === 13) return 'Attaques';
        if (normalizedProfileId === 15) return 'Switch FDV';
        return normalizedProfileId === 2 ? 'Expéditions' : 'Ressources';
    }

    function getExecutionTarget(run) {
        const value = Math.floor(Number(run?.targetExecutions));
        return Number.isFinite(value) && value > 0 ? value : 8;
    }

    function getActionSteps(profileId) {
        const normalizedProfileId = normalizeProfileId(profileId);
        if (
            normalizedProfileId === 4 ||
            normalizedProfileId === 6 ||
            normalizedProfileId === 7 ||
            normalizedProfileId === 8 ||
            normalizedProfileId === 9 ||
            normalizedProfileId === 11 ||
            normalizedProfileId === 12 ||
            normalizedProfileId === 13 ||
            normalizedProfileId === 15
        ) return [];
        return normalizedProfileId === 2 ? ACTION_STEPS_2 : ACTION_STEPS_1;
    }

    function formatDebugProgress(run) {
        if (!run || !run.status || run.status === 'idle') return '';

        const profileId = normalizeProfileId(run.profileId);
        if (profileId === 4) {
            return formatLifeformDebugProgress(run);
        }
        if (profileId === 6) {
            return formatImportDebugProgress(run);
        }
        if (profileId === 7) {
            return formatConstructionDebugProgress(run);
        }
        if (profileId === 8) {
            return formatGhostDebugProgress(run);
        }
        if (profileId === 9) {
            return formatExpeditionV2DebugProgress(run);
        }
        if (profileId === 11) {
            return formatRepatriationDebugProgress(run);
        }
        if (profileId === 12) {
            return formatMechaDebugProgress(run);
        }
        if (profileId === 13) {
            return formatAttackDebugProgress(run);
        }
        if (profileId === 15) {
            return `Switch FDV → Roctas — Lien ${Number(run.currentLinkIndex) + 1}/13\n` +
                `État : ${run.status}\n${run.message || ''}`;
        }
        const config = getStoredConfig(profileId);
        const actionSteps = getActionSteps(profileId);
        const loopLabel =
            profileId === 2
                ? `${Math.max(1, Number(run.cycleNumber) || 1)}/${getExecutionTarget(run)}`
                : `${Math.max(1, Number(run.currentLinkIndex) + 1 || 1)}/${Math.max(1, config.links.length)}`;

        let actionLabel;
        if (run.status !== 'running') {
            actionLabel = `État : ${run.status}`;
        } else if (run.phase === 'open-start-page') {
            actionLabel = 'Préparation — chargement de l’URL de départ';
        } else if (run.phase === 'open-link') {
            actionLabel = 'Chargement du lien choisi';
        } else if (Number(run.pendingPostActionDelayMs) > 0) {
            actionLabel =
                `Pause après ${run.pendingPostActionLabel || 'l’action précédente'} — ` +
                `${(Number(run.pendingPostActionDelayMs) / 1000).toFixed(2)} s`;
        } else if (Number(run.nextStepIndex) < actionSteps.length) {
            const stepIndex = Math.max(0, Number(run.nextStepIndex) || 0);
            const step = actionSteps[stepIndex];
            actionLabel =
                `Action ${stepIndex + 1}/${actionSteps.length}` +
                `${step?.name ? ` — ${step.name}` : ''}`;
        } else {
            actionLabel = `Fin des ${actionSteps.length} actions`;
        }

        const message = typeof run.message === 'string' ? run.message : '';
        const combinedLabel =
            run.combinedKind === 'expedition-v2-resources-lifeform'
                ? 'Expéditions V2 & Ressources'
                : run.combinedKind === 'expeditions-lifeform'
                ? 'Expédition & Forme de vie'
                : 'Ressources & Expéditions';
        const runLabel = run.combinedMode
            ? `${combinedLabel} — étape ${getProfileLabel(profileId)}`
            : getProfileLabel(profileId);
        return (
            `${runLabel} — Boucle ${loopLabel}\n${actionLabel}` +
            (message ? `\n${message}` : '')
        );
    }

    function formatLifeformDebugProgress(run) {
        const loopNumber = Math.max(1, Math.floor(Number(run.lifeformLoopNumber) || 1));
        const directionLabel = run.lifeformDirection === 'next' ? 'suivante' : 'précédente';
        let actionLabel;

        if (run.status !== 'running') {
            actionLabel = `État : ${run.status}`;
        } else if (Number(run.lifeformPendingDelayMs) > 0) {
            actionLabel =
                `Pause après ${run.lifeformPendingDelayLabel || 'l’action précédente'} — ` +
                `${(Number(run.lifeformPendingDelayMs) / 1000).toFixed(2)} s`;
        } else {
            const labels = {
                'lifeform-open-link': 'Action 1/4 — charger l’URL choisie',
                'lifeform-discover': 'Action 2/4 — cliquer sur Découverte',
                'lifeform-direction': `Action 3/4 — direction ${directionLabel}`,
                'lifeform-precheck': 'Action 1/4 — vérifier les places libres',
                'lifeform-read-slots': 'Action 4/4 — lire les slots',
            };
            actionLabel = labels[run.phase] || `Phase inconnue : ${run.phase}`;
        }

        const runLabel = run.combinedKind === 'expedition-v2-resources-lifeform'
            ? 'Expéditions V2 & Ressources — étape Forme de vie'
            : run.combinedKind === 'expeditions-lifeform'
              ? 'Expédition & Forme de vie — étape Forme de vie'
            : run.combinedKind === 'expedition-v2-lifeform'
              ? 'Expédition V2 & Forme de vie — étape Forme de vie'
              : 'Forme de vie';
        const message = typeof run.message === 'string' ? run.message : '';
        return (
            `${runLabel} — Boucle ${loopNumber} — direction ${directionLabel}\n${actionLabel}` +
            (message ? `\n${message}` : '')
        );
    }

    function formatExpeditionV2DebugProgress(run) {
        const direction = run.expeditionV2Direction === 'next' ? 'suivante' : 'précédente';
        const directionTarget = Math.max(
            0,
            Math.min(6, Math.floor(Number(run.expeditionV2DirectionTarget) || 0))
        );
        const directionClicks = Math.max(
            0,
            Math.floor(Number(run.expeditionV2DirectionClicks) || 0)
        );
        const launchCount = Math.max(0, Math.floor(Number(run.expeditionV2LaunchCount) || 0));
        let actionLabel;

        if (run.status !== 'running') {
            actionLabel = `État : ${run.status}`;
        } else if (Number(run.expeditionV2PendingDelayMs) > 0) {
            const delayPosition = run.expeditionV2PendingDelayPosition === 'before'
                ? 'avant'
                : 'après';
            actionLabel =
                `Pause ${delayPosition} ` +
                `${run.expeditionV2PendingDelayLabel || 'l’action précédente'} — ` +
                `${(Number(run.expeditionV2PendingDelayMs) / 1000).toFixed(2)} s`;
        } else {
            const labels = {
                'expedition-v2-open-link': 'Étape 1/4 — charger l’URL',
                'expedition-v2-direction':
                    `Étape 2/4 — direction ${direction}, ${directionClicks}/${directionTarget} clic(s)`,
                'expedition-v2-open-template': 'Étape 3/4 — ouvrir la liste des modèles',
                'expedition-v2-select-expe': 'Étape 3/4 — sélectionner le modèle',
                'expedition-v2-confirm-expe': 'Étape 3/4 — confirmer le modèle',
                'expedition-v2-expeditions': 'Étape 4/4 — préparer l’envoi',
                'expedition-v2-await-send': 'Étape 4/4 — vérifier l’envoi',
                'expedition-v2-completed': 'Expédition V2 terminée',
            };
            actionLabel = labels[run.phase] || `Phase inconnue : ${run.phase}`;
        }

        const runLabel = run.combinedKind === 'expedition-v2-resources-lifeform'
            ? 'Expéditions V2 & Ressources — étape Expédition V2'
            : run.combinedKind === 'expedition-v2-lifeform'
              ? 'Expédition V2 & Forme de vie — étape Expédition V2'
            : run.combinedKind === 'expedition-v2-attacks'
              ? 'Expéditions V2 & Attaques — étape Expédition V2'
            : 'Expédition V2';
        const message = typeof run.message === 'string' ? run.message : '';
        return (
            `${runLabel}\nDirection ${direction} · Déplacements ${directionClicks}/${directionTarget} · ` +
            `Modèle : ${run.expeditionActiveModel?.name || run.expeditionTemplate?.name || EXPEDITION_DEFAULT_NAME}\n` +
            `Envois confirmés : ${launchCount} · Tentatives : ${run.expeditionAttempts || 0}\n${actionLabel}` +
            (message ? `\n${message}` : '')
        );
    }

    function formatImportDebugProgress(run) {
        let actionLabel;
        if (run.status !== 'running') {
            actionLabel = `État : ${run.status}`;
        } else if (Number(run.importPendingDelayMs) > 0) {
            actionLabel =
                `Pause après ${run.importPendingDelayLabel || 'l’action précédente'} — ` +
                `${(Number(run.importPendingDelayMs) / 1000).toFixed(2)} s`;
        } else {
            const labels = {
                'import-open-link': 'Action 1/4 — charger l’URL',
                'import-max': 'Action 2/4 — sélectionner le maximum',
                'import-pay': 'Action 3/4 — cliquer sur Payer',
                'import-take': 'Action 4/4 — prendre l’objet',
                'import-completed': 'Import terminé',
            };
            actionLabel = labels[run.phase] || `Phase inconnue : ${run.phase}`;
        }

        const message = typeof run.message === 'string' ? run.message : '';
        return `Import\n${actionLabel}` + (message ? `\n${message}` : '');
    }

    function formatRepatriationDebugProgress(run) {
        let actionLabel;
        if (run.status !== 'running') {
            actionLabel = `État : ${run.status}`;
        } else if (Number(run.repatriationPendingDelayMs) > 0) {
            const remaining = run.repatriationDelayUntil
                ? Math.max(0, run.repatriationDelayUntil - Date.now())
                : Number(run.repatriationPendingDelayMs);
            actionLabel =
                `Pause après ${run.repatriationPendingDelayLabel || 'l’action précédente'} — ` +
                `${(remaining / 1000).toFixed(2)} s`;
        } else {
            const fieldIndex = Math.min(
                REPATRIATION_FLEET_FIELDS.length,
                Math.max(0, Number(run.repatriationFleetFieldIndex) || 0)
            );
            const labels = {
                'repatriation-open-link': 'Action 1/3 — charger l’URL',
                'repatriation-send-all': 'Action 2/3 — sélectionner tous les vaisseaux',
                'repatriation-adjust-fleet':
                    `Action 2/3 — ajuster la flotte ${fieldIndex}/` +
                    `${REPATRIATION_FLEET_FIELDS.length}`,
                'repatriation-continue': 'Action 2/3 — cliquer sur Continuer',
                'repatriation-wait-page-2': 'Action 2/3 — attendre la seconde page',
                'repatriation-select-moon': 'Action 3/3 — sélectionner la Lune',
                'repatriation-select-station': 'Action 3/3 — sélectionner Stationner',
                'repatriation-load-resources': 'Action 3/3 — charger toutes les ressources',
                'repatriation-adjust-deuterium':
                    'Action 3/3 — conserver 5 000 000 de deutérium',
                'repatriation-send-fleet': 'Action 3/3 — envoyer la flotte',
                'repatriation-completed': 'Rappatriement terminé',
            };
            actionLabel = labels[run.phase] || `Phase inconnue : ${run.phase}`;
        }

        const message = typeof run.message === 'string' ? run.message : '';
        return `Rappatriement\n${actionLabel}` + (message ? `\n${message}` : '');
    }

    function formatMechaDebugProgress(run) {
        const round = Number(run.mechaRound) === 2 ? 2 : 1;
        const priorityCount = round === 2 ? MECHA_BUILDINGS_2.length : MECHA_BUILDINGS.length;
        const linkIndex = Math.max(0, Math.min(12, Number(run.currentLinkIndex) || 0));
        let actionLabel;
        if (run.status !== 'running') {
            actionLabel = `État : ${run.status}`;
        } else if (Number(run.mechaPendingDelayMs) > 0) {
            actionLabel = `Pause après ${run.mechaPendingDelayLabel || 'l’action précédente'} — ` +
                `${(Number(run.mechaPendingDelayMs) / 1000).toFixed(2)} s`;
        } else {
            const labels = {
                'mecha-before-open-link': 'Préparer le prochain lien',
                'mecha-open-link': 'Charger la page',
                'mecha-click-upgrade': `Chercher le premier bouton disponible (priorités 1 à ${priorityCount})`,
                'mecha-after-upgrade': 'Passer au lien suivant ou terminer',
                'mecha-completed': 'Bâtiments Mecha terminé',
            };
            actionLabel = labels[run.phase] || `Phase inconnue : ${run.phase}`;
        }
        return `Bâtiments Mecha — passage ${round}/2 — Lien ${linkIndex + 1}/13\n` +
            `${round === 2 ? 'Liens à traiter 2' : 'Liens à traiter'}\n${actionLabel}` +
            `\nClics : ${Number(run.mechaClickCount) || 0} · Sans bouton : ${Number(run.mechaSkippedCount) || 0}` +
            (run.message ? `\n${run.message}` : '');
    }

    function formatAttackDebugProgress(run) {
        const config = getStoredConfig(13);
        const completed = Math.max(0, Math.floor(Number(run.attackCompletedExecutions) || 0));
        const target = Math.max(0, Math.floor(Number(run.attackTargetExecutions) || 0));
        const currentLink = Math.max(0, Number(run.currentLinkIndex) || 0) + 1;
        let actionLabel;
        if (run.status !== 'running') {
            actionLabel = `État : ${run.status}`;
        } else if (Number(run.attackPendingDelayMs) > 0) {
            actionLabel =
                `Pause après ${run.attackPendingDelayLabel || 'l’action précédente'} — ` +
                `${(Number(run.attackPendingDelayMs) / 1000).toFixed(2)} s`;
        } else {
            const labels = {
                'attack-open-start': 'Préparation — charger la Page de départ fixe',
                'attack-read-slots': 'Préparation — lire les slots de flotte',
                'attack-choose-target': 'Choisir aléatoirement une URL au compteur minimal',
                'attack-open-target': `Charger l’URL cible ${currentLink}/${Math.max(1, config.links.length)}`,
                'attack-set-transporter': `Saisir ${ATTACK_TRANSPORTER_COUNT} petits transporteurs`,
                'attack-continue': 'Cliquer sur Continuer',
                'attack-wait-page-2': 'Attendre la page d’envoi',
                'attack-send': 'Cliquer sur Envoyer la flotte',
                'attack-wait-after-send': 'Attendre la page suivant l’envoi',
                'attack-retry-send': 'Envoi non abouti — attente de 5 secondes avant la seconde tentative',
                'attack-completed': 'Attaques terminée',
            };
            actionLabel = labels[run.phase] || `Phase inconnue : ${run.phase}`;
        }

        const runLabel = run.combinedKind === 'expedition-v2-attacks'
            ? 'Expéditions V2 & Attaques — étape Attaques'
            : 'Attaques';
        const loopLabel = target > 0
            ? `${Math.min(completed + 1, target)}/${target}`
            : 'préparation';
        const message = typeof run.message === 'string' ? run.message : '';
        return `${runLabel} — Tour ${loopLabel}\n${actionLabel}` +
            `\nURL ignorées après deux tentatives : ${Number(run.attackSkippedExecutions) || 0}` +
            (message ? `\n${message}` : '');
    }

    function formatGhostDebugProgress(run) {
        let actionLabel;
        if (run.status !== 'running') {
            actionLabel = `État : ${run.status}`;
        } else if (Number(run.ghostPendingDelayMs) > 0) {
            actionLabel =
                `Pause après ${run.ghostPendingDelayLabel || 'l’action précédente'} — ` +
                `${(Number(run.ghostPendingDelayMs) / 1000).toFixed(2)} s`;
        } else {
            const labels = {
                'ghost-open-link': 'Action 1/6 — charger l’URL',
                'ghost-send-all': 'Action 2/6 — sélectionner tous les vaisseaux',
                'ghost-after-send-all': 'Action 3/6 — reprendre sur Continuer',
                'ghost-set-fleet': 'Action 3/6 — reprendre sur Continuer',
                'ghost-continue': 'Action 3/6 — cliquer sur Continuer',
                'ghost-after-continue': 'Action 4/6 — attendre la page de destination',
                'ghost-wait-destination-page': 'Action 4/6 — attendre la page de destination',
                'ghost-set-position': 'Action 4/6 — renseigner la position 16',
                'ghost-select-mission': 'Action 4/6 — sélectionner Espionner',
                'ghost-set-system': 'Action 5/6 — vérifier le système et la vitesse',
                'ghost-load-all-resources': 'Action 6/6 (1/2) — charger toutes les ressources',
                'ghost-send-fleet': 'Action 6/6 (2/2) — envoyer la flotte',
                'ghost-completed': 'Ghost terminé',
            };
            actionLabel = labels[run.phase] || `Phase inconnue : ${run.phase}`;
        }

        const targetMs = getGhostTargetMs(run);
        const settings = run.ghostSettings || GHOST_DEFAULTS;
        const flight = run.ghostFlight;
        const route = flight || run.ghostSuggestedCoordinate;
        const lines = [
            'Ghost · lune ' + settings.origin + ' · ±' + settings.toleranceMinutes + ' min',
            actionLabel,
            'Cible : ' + formatGhostDateTimeWithJapan(targetMs),
        ];
        if (route) {
            lines.push((flight ? 'Trajet vérifié : ' : 'Proposition : ') +
                [ghostOrigin(settings).galaxy, route.system, GHOST_TARGET_POSITION].join(':') +
                ' · ' + route.speedPercent + ' %');
            const eta = flight ? flight.returnMs : route.returnTimestamp;
            if (Number.isFinite(eta)) lines.push((flight ? 'Retour OGame : ' : 'Estimation : ') +
                formatGhostDateTimeWithJapan(eta) + ' · ' + ghostDelta(eta, targetMs));
        }
        if (run.message) lines.push(run.message);
        return lines.join('\n');
    }

    function formatConstructionDebugProgress(run) {
        const config = getStoredConfig(7);
        const orders = getConstructionRunOrders(run);
        const orderIndex = getConstructionRunOrderIndex(run, orders);
        const currentOrder = orders[orderIndex];
        const destination = config.namedLinks[currentOrder?.selectedLinkIndex]?.name || 'destination inconnue';
        let actionLabel;

        if (run.status !== 'running') {
            actionLabel = `État : ${run.status}`;
        } else if (Number(run.constructionPendingDelayMs) > 0) {
            actionLabel =
                `Pause après ${run.constructionPendingDelayLabel || 'l’action précédente'} — ` +
                `${(Number(run.constructionPendingDelayMs) / 1000).toFixed(2)} s`;
        } else {
            const labels = {
                'construction-before-loading-page': orderIndex === 0
                    ? 'Actions 1–3/7 — paramètres, choix et calculs validés'
                    : 'Boucle suivante — reprise à l’action 4/7',
                'construction-open-loading-page':
                    'Action 4/7 — charger la Page de chargement',
                'construction-before-open-link': orderIndex === 0
                    ? 'Action 4/7 — préparer la destination'
                    : 'Action 4/7 — préparer la destination suivante',
                'construction-open-link': `Action 4/7 — charger ${destination}`,
                'construction-fill-transporters': 'Action 5/7 — saisir les voitures',
                'construction-continue': 'Action 5/7 — cliquer sur Continuer',
                'construction-wait-resources-page': 'Action 5/7 — charger la page des ressources',
                'construction-wait-send-page': 'Action 5/7 — charger la page des ressources',
                'construction-fill-resources': 'Action 6/7 — saisir R1, R2 et R3',
                'construction-send': 'Action 7/7 — cliquer sur Envoyer',
                'construction-confirm-send': 'Action 7/7 — vérifier l’envoi',
                'construction-completed': 'Constructions terminée',
            };
            actionLabel = labels[run.phase] || `Phase inconnue : ${run.phase}`;
        }

        const message = typeof run.message === 'string' ? run.message : '';
        const transporterCount = Number(currentOrder?.transporterCount) || 0;
        const transporterType = normalizeConstructionTransporterType(
            currentOrder?.transporterType
        );
        return (
            `Constructions — Boucle ${orderIndex + 1}/${orders.length} — ${destination}\n${actionLabel}\n` +
            `R1 ${formatMillions(currentOrder?.r1)} M · ` +
            `R2 ${formatMillions(currentOrder?.r2)} M · ` +
            `R3 ${formatMillions(currentOrder?.r3)} M\n` +
            `Transport : ${formatInteger(transporterCount)} ` +
            getConstructionTransporterLabel(transporterType, transporterCount) +
            ` · Petites ${formatInteger(currentOrder?.smallTransporterCount)}` +
            ` · Grandes ${formatInteger(currentOrder?.largeTransporterCount)}` +
            (message ? `\n${message}` : '')
        );
    }

    function getProfileLinkLimit(profileId) {
        return MAX_LINKS_BY_PROFILE[normalizeProfileId(profileId)];
    }

    function getStoredConfig(profileId = 1) {
        const normalizedProfileId = normalizeProfileId(profileId);
        const stored = normalizedProfileId === 13
            ? readAttackStorage()
            : normalizedProfileId === 9
                ? readExpeditionConfig()
            : GM_getValue(CONFIG_KEYS[normalizedProfileId], null);
        if (!stored || typeof stored !== 'object') {
            return {
                links: [],
                mechaLinks2: [],
                namedLinks: [],
                repeat: false,
                startUrl: '',
                smallVehicleCount: 6400,
                constructionLoadingUrl: '',
                smallTransporterCapacity: CONSTRUCTION_SMALL_TRANSPORTER_CAPACITY,
                largeTransporterCapacity: CONSTRUCTION_LARGE_TRANSPORTER_CAPACITY,
                repatriationCompletionDelaySeconds: 0,
                attackCounters: {},
                ghostSettings: GHOST_DEFAULTS,
            };
        }

        const maximum = getProfileLinkLimit(normalizedProfileId);
        const mechaLinks2 = normalizedProfileId === 12 && Array.isArray(stored.mechaLinks2)
            ? stored.mechaLinks2.map(validateHttpUrl).filter(Boolean).slice(0, 13)
            : [];
        const namedLinks = normalizedProfileId === 7
            ? normalizeStoredNamedLinks(stored.namedLinks)
            : [];
        const storedLinks = Array.isArray(stored.links)
            ? stored.links.filter((value) => typeof value === 'string')
            : [];
        const links = normalizedProfileId === 7
            ? namedLinks.map((entry) => entry.url)
            : normalizedProfileId === 13
            ? normalizeAttackTargetLinks(storedLinks).slice(0, maximum)
            : Array.isArray(stored.links)
            ? stored.links.filter((value) => typeof value === 'string').slice(0, maximum)
            : [];
        const startUrl = normalizedProfileId === 2 || normalizedProfileId === 13
            ? validateHttpUrl(stored.startUrl) || ''
            : '';
        const parsedSmallVehicleCount = parseSmallVehicleCount(stored.smallVehicleCount);
        const smallVehicleCount =
            normalizedProfileId === 2 && parsedSmallVehicleCount !== null
                ? parsedSmallVehicleCount
                : 6400;
        const repatriationCompletionDelaySeconds = normalizedProfileId === 11
            ? parseRepatriationCompletionDelay(stored.repatriationCompletionDelaySeconds) ?? 0
            : 0;
        const constructionLoadingUrl = normalizedProfileId === 7
            ? validateHttpUrl(stored.constructionLoadingUrl) || ''
            : '';
        const smallTransporterCapacity = normalizedProfileId === 7
            ? parseConstructionTransporterCapacity(stored.smallTransporterCapacity) ??
                CONSTRUCTION_SMALL_TRANSPORTER_CAPACITY
            : CONSTRUCTION_SMALL_TRANSPORTER_CAPACITY;
        const largeTransporterCapacity = normalizedProfileId === 7
            ? parseConstructionTransporterCapacity(stored.largeTransporterCapacity) ??
                CONSTRUCTION_LARGE_TRANSPORTER_CAPACITY
            : CONSTRUCTION_LARGE_TRANSPORTER_CAPACITY;
        const attackCounters = normalizedProfileId === 13
            ? normalizeAttackCounters(links, stored.attackCounters, storedLinks)
            : {};
        return {
            links,
            mechaLinks2,
            namedLinks,
            repeat: Boolean(stored.repeat),
            startUrl,
            smallVehicleCount,
            repatriationCompletionDelaySeconds,
            constructionLoadingUrl,
            smallTransporterCapacity,
            largeTransporterCapacity,
            attackCounters,
            expeditionTemplate: normalizedProfileId === 9 ? stored.expeditionTemplate || null : null,
            ghostSettings: normalizedProfileId === 8 ? parseGhostSettings(stored.ghostSettings) : undefined,
        };
    }

    function saveConfig(profileId, config) {
        const normalizedProfileId = normalizeProfileId(profileId);
        if (normalizedProfileId === 9) {
            const url = validateHttpUrl(config.links?.[0]);
            if (!url || new URL(url).origin !== window.location.origin) {
                throw new Error('Expédition V2 : URL de cet univers requise.');
            }
            GM_setValue(expeditionKey('config'), { links: [url], expeditionTemplate: config.expeditionTemplate || null });
            return;
        }
        if (normalizedProfileId === 12) {
            GM_setValue(CONFIG_KEYS[12], {
                links: config.links.slice(0, 13),
                mechaLinks2: (config.mechaLinks2 || []).slice(0, 13),
                repeat: false,
            });
            return;
        }
        if (normalizedProfileId === 7) {
            const namedLinks = normalizeStoredNamedLinks(config.namedLinks);
            const constructionLoadingUrl =
                validateHttpUrl(config.constructionLoadingUrl) || '';
            GM_setValue(CONFIG_KEYS[normalizedProfileId], {
                namedLinks,
                links: namedLinks.map((entry) => entry.url),
                repeat: false,
                startUrl: '',
                smallVehicleCount: 6400,
                constructionLoadingUrl,
                smallTransporterCapacity:
                    parseConstructionTransporterCapacity(config.smallTransporterCapacity) ??
                    CONSTRUCTION_SMALL_TRANSPORTER_CAPACITY,
                largeTransporterCapacity:
                    parseConstructionTransporterCapacity(config.largeTransporterCapacity) ??
                    CONSTRUCTION_LARGE_TRANSPORTER_CAPACITY,
            });
            return;
        }
        if (normalizedProfileId === 13) {
            const links = normalizeAttackTargetLinks(config.links).slice(0, getProfileLinkLimit(13));
            const origin = attackOrigin();
            const startUrl = validateHttpUrl(config.startUrl) || '';
            if ((startUrl && new URL(startUrl).origin !== origin) ||
                links.some(url => new URL(url).origin !== origin)) {
                throw new Error('Attaques : les liens doivent appartenir au même univers.');
            }
            const stored = readAttackStorage();
            const previousLinks = stored && Array.isArray(stored.links) ? stored.links : [];
            const sourceCounters = config.attackCounters && typeof config.attackCounters === 'object'
                ? config.attackCounters
                : stored && typeof stored === 'object'
                  ? stored.attackCounters
                  : {};
            GM_setValue(attackConfigKey(origin), {
                links,
                repeat: false,
                startUrl,
                smallVehicleCount: 6400,
                attackCounters: normalizeAttackCounters(links, sourceCounters, previousLinks),
            });
            attackReportButtonsRefresh?.();
            attackTargetsPanelRefresh?.();
            return;
        }

        GM_setValue(CONFIG_KEYS[normalizedProfileId], {
            links: config.links.slice(0, getProfileLinkLimit(normalizedProfileId)),
            ...(normalizedProfileId === 8 ? { ghostSettings: parseGhostSettings(config.ghostSettings) } : {}),
            repeat: Boolean(config.repeat),
            startUrl:
                normalizedProfileId === 2 ? validateHttpUrl(config.startUrl) || '' : '',
            smallVehicleCount:
                normalizedProfileId === 2
                    ? parseSmallVehicleCount(config.smallVehicleCount) ?? 6400
                    : 6400,
            repatriationCompletionDelaySeconds:
                normalizedProfileId === 11
                    ? parseRepatriationCompletionDelay(config.repatriationCompletionDelaySeconds) ?? 0
                    : 0,
        });

        if (normalizedProfileId === 1) {
            // Nettoyage des clés employées par les anciennes versions du script.
            GM_deleteValue('secretStartUrl');
            GM_deleteValue('secretRessUrl');
            GM_deleteValue('secretTargetUrl');
        }
    }

    function getLegacyLinks() {
        const possibleValues = [
            GM_getValue('secretStartUrl', ''),
            GM_getValue('secretRessUrl', ''),
            GM_getValue('secretTargetUrl', ''),
        ];

        const firstValid = possibleValues.find((value) => validateHttpUrl(value));
        return firstValid ? [validateHttpUrl(firstValid)] : [];
    }

    function isValidAttackCoordinates(coordinates) {
        return Number.isSafeInteger(coordinates?.galaxy) && coordinates.galaxy >= 1 &&
            coordinates.galaxy <= 99 && Number.isSafeInteger(coordinates?.system) &&
            coordinates.system >= 1 && coordinates.system <= 499 &&
            Number.isSafeInteger(coordinates?.position) && coordinates.position >= 1 &&
            coordinates.position <= 16;
    }

    function getAttackCoordinateKey(coordinates) {
        return isValidAttackCoordinates(coordinates)
            ? `${coordinates.galaxy}:${coordinates.system}:${coordinates.position}`
            : '';
    }

    function parseAttackCoordinatesFromUrl(value) {
        try {
            const url = new URL(String(value || ''), window.location.href);
            const coordinates = {
                galaxy: Number(url.searchParams.get('galaxy')),
                system: Number(url.searchParams.get('system')),
                position: Number(url.searchParams.get('position')),
            };
            return isValidAttackCoordinates(coordinates) ? coordinates : null;
        } catch {
            return null;
        }
    }

    function createAttackFleetDispatchUrl(coordinates, origin = window.location.origin) {
        if (!isValidAttackCoordinates(coordinates)) throw new Error('Coordonnées invalides pour Attaques.');
        const url = new URL('/game/index.php', origin);
        url.searchParams.set('page', 'ingame');
        url.searchParams.set('component', 'fleetdispatch');
        url.searchParams.set('galaxy', String(coordinates.galaxy));
        url.searchParams.set('system', String(coordinates.system));
        url.searchParams.set('position', String(coordinates.position));
        url.searchParams.set('type', '1');
        url.searchParams.set('mission', '1');
        return url.href;
    }

    function attackOrigin() {
        const origin = window.location.origin;
        return /^https:\/\/s\d+-[a-z0-9-]+\.ogame\.gameforge\.com$/i.test(origin)
            ? origin : ATTACK_NEW_TARGET_ORIGIN;
    }

    function attackConfigKey(origin) {
        return CONFIG_KEYS[13] + ':' + origin;
    }

    function readAttackStorage() {
        const origin = attackOrigin();
        // Migration paresseuse : ne jamais écraser la liste commune d’origine.
        const scoped = GM_getValue(attackConfigKey(origin), null);
        if (scoped) return scoped;
        const legacy = GM_getValue(CONFIG_KEYS[13], null);
        if (!legacy) return null;
        const matches = (url) => validateHttpUrl(url) && new URL(url).origin === origin;
        return {
            links: Array.isArray(legacy.links) ? legacy.links.filter(matches) : [],
            startUrl: matches(legacy.startUrl) ? legacy.startUrl : '',
            attackCounters: legacy.attackCounters,
        };
    }

    function getAttackTargetIdentity(value) {
        const coordinates = parseAttackCoordinatesFromUrl(value);
        if (coordinates) {
            const origin = new URL(value, window.location.href).origin;
            return `coord:${origin}:${getAttackCoordinateKey(coordinates)}`;
        }
        try {
            return `url:${new URL(String(value || ''), window.location.href).href}`;
        } catch {
            return `url:${String(value || '').trim()}`;
        }
    }

    function normalizeAttackTargetLinks(links) {
        const normalizedLinks = [];
        const seen = new Set();
        for (const value of Array.isArray(links) ? links : []) {
            const validUrl = validateHttpUrl(value);
            if (!validUrl) continue;
            const parsed = new URL(validUrl);
            const coordinates = parseAttackCoordinatesFromUrl(validUrl);
            const normalizedUrl = coordinates
                ? createAttackFleetDispatchUrl(coordinates, parsed.origin)
                : parsed.href;
            const identity = getAttackTargetIdentity(normalizedUrl);
            if (seen.has(identity)) continue;
            seen.add(identity);
            normalizedLinks.push(normalizedUrl);
        }
        return normalizedLinks;
    }

    function normalizeAttackCounters(links, counters, previousLinks = links) {
        const source = counters && typeof counters === 'object' ? counters : {};
        const previousByIdentity = new Map();
        for (const url of Array.isArray(previousLinks) ? previousLinks : []) {
            const countValue = Math.floor(Number(source[url]));
            const count = Number.isSafeInteger(countValue) && countValue >= 0 ? countValue : 0;
            const identity = getAttackTargetIdentity(url);
            if (!previousByIdentity.has(identity) || count < previousByIdentity.get(identity)) {
                previousByIdentity.set(identity, count);
            }
        }
        const baseline = previousByIdentity.size > 0
            ? Math.min(...previousByIdentity.values())
            : 0;
        return (Array.isArray(links) ? links : []).reduce((result, url) => {
            const identity = getAttackTargetIdentity(url);
            result[url] = previousByIdentity.has(identity) ? previousByIdentity.get(identity) : baseline;
            return result;
        }, {});
    }

    function chooseLeastUsedAttackTarget(config, excludedUrl = '') {
        if (!config || !Array.isArray(config.links) || config.links.length === 0) {
            throw new Error('Aucune URL cible Attaques n’est configurée.');
        }
        const counters = normalizeAttackCounters(config.links, config.attackCounters);
        const eligible = config.links
            .map((url, index) => ({ url, index, count: counters[url] }))
            .filter((entry) => config.links.length === 1 || entry.url !== excludedUrl);
        const minimum = Math.min(...eligible.map((entry) => entry.count));
        const candidates = eligible.filter((entry) => entry.count === minimum);
        return candidates[getSecureRandomIndex(candidates.length)];
    }

    function incrementAttackUrlCounter(url) {
        const config = getStoredConfig(13);
        if (!config.links.includes(url)) {
            throw new Error('Impossible d’incrémenter le compteur d’une URL Attaques inconnue.');
        }
        const counters = normalizeAttackCounters(config.links, config.attackCounters);
        const current = counters[url];
        if (!Number.isSafeInteger(current) || current >= Number.MAX_SAFE_INTEGER) {
            throw new Error('Le compteur de cette URL Attaques a atteint sa limite technique.');
        }
        counters[url] = current + 1;
        saveConfig(13, {
            links: config.links,
            startUrl: config.startUrl,
            attackCounters: counters,
        });
        return counters[url];
    }

    function parseLinks(text, maximumLinks) {
        const maximum = Math.max(1, Number(maximumLinks) || getProfileLinkLimit(1));
        const rawLinks = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

        if (rawLinks.length < 1) {
            return { links: [], error: 'Ajoutez au moins un lien.' };
        }
        if (rawLinks.length > maximum) {
            return { links: [], error: `Vous pouvez enregistrer au maximum ${maximum} liens.` };
        }

        const links = [];
        for (let index = 0; index < rawLinks.length; index += 1) {
            const normalized = validateHttpUrl(rawLinks[index]);
            if (!normalized) {
                return {
                    links: [],
                    error: `Le lien de la ligne ${index + 1} doit commencer par http:// ou https://.`,
                };
            }
            links.push(normalized);
        }

        return { links, error: '' };
    }

    function parseNamedLinks(rows) {
        const namedLinks = [];
        const usedNames = new Set();
        const sourceRows = Array.isArray(rows) ? rows.slice(0, getProfileLinkLimit(7)) : [];

        for (let index = 0; index < sourceRows.length; index += 1) {
            const name = typeof sourceRows[index]?.name === 'string'
                ? sourceRows[index].name.trim()
                : '';
            const rawUrl = typeof sourceRows[index]?.url === 'string'
                ? sourceRows[index].url.trim()
                : '';
            if (!name && !rawUrl) continue;
            if (!name) {
                return { namedLinks: [], error: `Ajoutez un nom à la destination de la ligne ${index + 1}.` };
            }
            if (!rawUrl) {
                return { namedLinks: [], error: `Ajoutez une URL à la destination « ${name} ».` };
            }

            const url = validateHttpUrl(rawUrl);
            if (!url) {
                return {
                    namedLinks: [],
                    error: `L’URL de « ${name} » doit commencer par http:// ou https://.`,
                };
            }

            const normalizedName = name.toLocaleLowerCase('fr-FR');
            if (usedNames.has(normalizedName)) {
                return { namedLinks: [], error: `Le nom « ${name} » est utilisé plusieurs fois.` };
            }
            usedNames.add(normalizedName);
            namedLinks.push({ name, url });
        }

        if (namedLinks.length === 0) {
            return { namedLinks: [], error: 'Ajoutez au moins une destination avec son nom et son URL.' };
        }
        return { namedLinks, error: '' };
    }

    function normalizeStoredNamedLinks(rows) {
        if (!Array.isArray(rows)) return [];
        const normalized = [];
        const usedNames = new Set();
        for (const row of rows.slice(0, getProfileLinkLimit(7))) {
            const name = typeof row?.name === 'string' ? row.name.trim() : '';
            const url = validateHttpUrl(row?.url);
            const normalizedName = name.toLocaleLowerCase('fr-FR');
            if (!name || !url || usedNames.has(normalizedName)) continue;
            usedNames.add(normalizedName);
            normalized.push({ name, url });
        }
        return normalized;
    }

    function fleetCenterMarkup() {
        const options = pairs => Object.entries(pairs).map(([key, label]) =>
            '<option value="' + key + '">' + label + '</option>').join('');
        const inputs = (entries, group) => entries.map(([key, label]) =>
            '<label>' + label + '<input inputmode="numeric" autocomplete="off" data-' + group + '="' + key + '" placeholder="0"></label>').join('');
        const ships = Object.entries(FC_SHIPS).map(([key, label]) =>
            '<label class="fc-ship">' + label + '<small data-stock="' + key + '">—</small>' +
            '<input inputmode="numeric" autocomplete="off" data-ship="' + key + '" placeholder="0"></label>');
        return `
            <div class="fc-row">
                <div><strong class="fc-mode"></strong><h2>Fleet Center</h2><small class="fc-origin"></small></div>
                <button type="button" class="fc-switch"></button>
                <button type="button" class="fc-close" aria-label="Fermer le Fleet Center">×</button>
            </div>
            <fieldset class="fc-edit">
                <div class="fc-grid">
                    <div class="fc-card">
                        <div class="fc-row"><strong>01 · Composition</strong><small>Dispo. / Envoi</small></div>
                        <div class="fc-row"><select aria-label="Modèle de flotte" class="fc-model"></select>
                            <button type="button" class="fc-clear">Vider</button></div>
                        ${ships.slice(0,4).join('')}
                        <details><summary>Autres vaisseaux · 11</summary>${ships.slice(4).join('')}</details>
                        <details><summary>Enregistrer un modèle</summary>
                            <div class="fc-row"><input aria-label="Nom du modèle" class="fc-name" maxlength="38" placeholder="Nom du modèle">
                            <button type="button" class="fc-save">Sauver</button>
                            <button type="button" class="fc-delete">Retirer</button></div>
                            <small>Vaisseaux, vitesse, mission et type de cible. Pas de coordonnées ni de cargaison.</small>
                        </details>
                    </div>
                    <div class="fc-card">
                        <div class="fc-row"><strong>02 · Destination</strong><small class="fc-count"></small></div>
                        <div class="fc-row"><select class="fc-target" aria-label="Cibles Attaques"></select>
                            <button type="button" class="fc-random">Tirer une cible</button></div>
                        <div class="fc-three">${inputs([['galaxy','Galaxie'],['system','Système'],['position','Position']], 'coord')}</div>
                        <div class="fc-three">
                            <label>Type<select class="fc-type">${options(FC_TYPES)}</select></label>
                            <label>Mission<select class="fc-mission">${options(FC_MISSIONS)}</select></label>
                            <label>Vitesse<select class="fc-speed">${Array.from({length:10}, (_,i) =>
                                '<option value="' + (10-i) + '">' + (100-i*10) + ' %</option>').join('')}</select></label>
                        </div>
                        <strong>03 · Cargaison</strong><small> · unités</small>
                        <div class="fc-three">${inputs(Object.entries(FC_RESOURCES), 'cargo')}</div>
                        <button type="button" class="fc-all" aria-pressed="false">Tout charger : non</button>
                    </div>
                </div>
            </fieldset>
            <div class="fc-metrics"></div>
            <details class="fc-native" hidden><summary>Vue Flotte OGame · contrôle du jeu</summary></details>
            <div class="fc-frame"></div>
            <div class="fc-footer">
                <p class="fc-status" role="status"></p>
                <div class="fc-row">
                    <button type="button" class="fc-go">Calculer le trajet</button>
                    <button type="button" class="fc-send" disabled>Envoyer la flotte</button>
                </div>
                <small class="fc-timing"></small>
            </div>`;
    }

    function fcNumber(value, label) {
        const raw = String(value ?? '').trim();
        if (!raw) return 0;
        if (!/^\d+(?:[\s.,]\d{3})*$/.test(raw)) throw new Error(label + ' : entier positif attendu.');
        const n = Number(raw.replace(/\D/g, ''));
        if (!Number.isSafeInteger(n)) throw new Error(label + ' : valeur trop élevée.');
        return n;
    }

    function fcValidate(plan) {
        if (!isValidAttackCoordinates(plan.coords)) throw new Error('Vérifie les trois coordonnées.');
        if (!FC_MISSIONS[plan.mission] || !FC_TYPES[plan.type] ||
            !Number.isInteger(plan.speed) || plan.speed < 1 || plan.speed > 10) throw new Error('Paramètres de vol invalides.');
        if (!Object.keys(FC_SHIPS).some(key => plan.ships[key] > 0)) throw new Error('Sélectionne des vaisseaux.');
        if ((plan.coords.position === 16) !== (plan.mission === 15) && plan.mission !== 6) {
            throw new Error('Vérifie la position 16 pour les expéditions.');
        }
        if ((plan.type === 2) !== (plan.mission === 8)) throw new Error('Sélectionne Recycler et Débris ensemble.');
        return plan;
    }

    function fcIdentity(doc) {
        const meta = name => doc.querySelector('meta[name="ogame-' + name + '"]')?.content;
        const player = meta('player-id');
        const id = meta('planet-id');
        const coords = planCoordinates(meta('planet-coordinates'));
        const kind = meta('planet-type');
        if (!player || !id || !coords || !kind) throw new Error('Départ OGame non identifié. Recharge la page du jeu.');
        return { player, id, coords, kind, name: meta('planet-name') || coords,
            key: [window.location.origin, player, id, coords, kind].join('|') };
    }

    function fcFleetPage(doc) {
        const url = new URL(doc.location.href);
        return url.origin === window.location.origin && url.searchParams.get('component') === 'fleetdispatch';
    }

    function fcUsable(el) {
        if (!el?.isConnected || el.disabled || el.getAttribute('aria-disabled') === 'true' ||
            el.matches('.disabled, .off, [hidden]')) return false;
        const style = el.ownerDocument.defaultView.getComputedStyle(el);
        return el.getClientRects().length && style.visibility !== 'hidden' && style.pointerEvents !== 'none';
    }

    function fcShip(doc, key) {
        return doc.querySelector('#fleet1 input[name="' + key + '"], #military input[name="' + key +
            '"], #civil input[name="' + key + '"]');
    }

    function fcAvailable(input) {
        const amount = input?.closest('li')?.querySelector('.amount[data-value]');
        return amount ? planNatural(amount.dataset.value) : null;
    }

    function fcFleetSlots(doc) {
        const slot = doc.querySelector(ATTACK_FLEET_SLOTS_SELECTOR) ||
            doc.querySelector('#slots > div:first-child span.tooltip.advice');
        const match = slot?.textContent?.match(/(\d+)\s*\/\s*(\d+)/);
        return match ? { used: Number(match[1]), max: Number(match[2]) } : null;
    }

    function fcMission(doc, dispatcher, mission) {
        const active = doc.querySelector('#missions [data-mission].selected, #missions [aria-pressed="true"][data-mission]');
        const selected = active?.dataset.mission || doc.querySelector('#missions .selected [data-mission]')?.dataset.mission;
        const values = [...doc.querySelectorAll('#fleet2 input[name="mission"]')].map(el => Number(el.value)).filter(n => n > 0);
        if (selected) values.push(Number(selected));
        const live = Number(dispatcher?.mission ?? dispatcher?.missionId);
        if (live > 0) values.push(live);
        return values.length > 0 && values.every(value => value === mission);
    }

    function fcReadSpeed(doc, dispatcher) {
        return Number(dispatcher?.realSpeedPercent || dispatcher?.speedPercent ||
            doc.querySelector('#speedPercentage .step.selected')?.dataset.step || doc.querySelector('#speed')?.value);
    }

    function fcReadCargo(doc) {
        return Object.fromEntries(Object.entries(FC_RESOURCES).map(([key,label]) => {
            const input = doc.querySelector('#fleet2 #' + key);
            if (!input) throw new Error('Champ manquant : ' + label);
            return [key, fcNumber(input.value, label)];
        }));
    }

    function fcCheckShips(doc, plan) {
        for (const [key, label] of Object.entries(FC_SHIPS)) {
            const input = fcShip(doc, key);
            if (fcNumber(input?.value, label) !== (plan.ships[key] || 0)) {
                throw new Error('Quantité non confirmée : ' + label + '. Vérifie la flotte disponible.');
            }
        }
    }

    function fcCheckFlight(doc, dispatcher, plan) {
        fcCheckShips(doc, plan);
        const slots = fcFleetSlots(doc);
        if (slots && slots.used >= slots.max) throw new Error('Aucun emplacement de flotte disponible.');
        for (const [key, n] of Object.entries(plan.coords)) {
            if (Number(doc.querySelector('#fleet2 #' + key)?.value) !== n) throw new Error('Coordonnées modifiées par le jeu.');
        }
        if (Number(doc.querySelector('#fleet2 #type')?.value) !== plan.type) throw new Error('Type de destination non confirmé.');
        if (!fcMission(doc, dispatcher, plan.mission)) throw new Error('Mission non confirmée dans OGame.');
        if (fcReadSpeed(doc, dispatcher) !== plan.speed) throw new Error('Vitesse non confirmée dans OGame.');
        const cargo = fcReadCargo(doc);
        if (Object.keys(cargo).some(key => cargo[key] !== plan.cargo[key])) throw new Error('Cargaison modifiée par le jeu.');
        const send = doc.querySelector('#sendFleet');
        if (!fcUsable(send) || !send.classList.contains('on')) throw new Error('OGame ne permet pas cet envoi.');
        return send;
    }

    function fcTrip(doc) {
        const read = id => doc.querySelector('#fleet2 #' + id)?.textContent.trim() || '—';
        const time = id => {
            const value = read(id);
            const stamp = parseGhostReturnTimeMs(value);
            if (!Number.isFinite(stamp)) return value;
            const display = timeZone => new Date(stamp).toLocaleString('fr-FR', {
                timeZone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
            });
            return display(GHOST_FRANCE_TIME_ZONE) + ' FR (' + display(GHOST_JAPAN_TIME_ZONE) + ' JP)';
        };
        return 'Durée : ' + read('duration') + ' · Conso. : ' + read('consumption') + ' · Soute libre : ' +
            read('storage') + '\nArrivée : ' + time('arrivalTime') + '\nRetour : ' + time('returnTime');
    }

    function fcSuccess(doc) {
        return [...doc.querySelectorAll('#notifyContent, #notification, .success, #fleetstatus, [role="alert"], [role="status"]')]
            .some(el => el.getClientRects().length && el.ownerDocument.defaultView.getComputedStyle(el).opacity !== '0' &&
                FLEET_SENT_MESSAGE.test(el.innerText || el.textContent));
    }

    async function fcWait(read, alive, failure, limit = ELEMENT_TIMEOUT_MS) {
        const end = Date.now() + limit;
        do {
            if (!alive()) throw new Error('Préparation interrompue.');
            const value = read();
            if (value) return value;
            await delay(80);
        } while (Date.now() < end);
        throw new Error(failure);
    }

    async function fcPrepare(doc, dispatcher, plan, alive) {
        const wait = (read, label) => fcWait(read, alive, label + ' : non confirmé par OGame.');
        const usable = selector => {
            const el = doc.querySelector(selector);
            return fcUsable(el) && el;
        };
        const field = id => doc.querySelector('#fleet2 #' + id);
        const touch = (input, n) => {
            if (!alive()) throw new Error('Préparation interrompue.');
            if (fcNumber(input.value, input.name) !== n) setFormControlValue(input, String(n));
        };
        const back = usable('#backToFleet1');
        if (back) back.click();
        await wait(() => doc.querySelector('#fleet1')?.getClientRects().length &&
            Object.keys(FC_SHIPS).some(key => fcShip(doc, key)),
            'Sélection de flotte');
        const slots = fcFleetSlots(doc);
        if (slots && slots.used >= slots.max) throw new Error('Tous les emplacements sont occupés.');
        for (const [key, label] of Object.entries(FC_SHIPS)) {
            const input = fcShip(doc, key);
            const available = fcAvailable(input);
            const requested = plan.ships[key] || 0;
            if (requested && (!input || input.disabled || (available != null && requested > available))) {
                throw new Error(label + ' : quantité indisponible' + (available == null ? '.' : ' (' + available + ').'));
            }
            if (input) touch(input, requested);
        }
        const next = await wait(() => usable('#continueToFleet2'), 'Continuer');
        fcCheckShips(doc, plan);
        next.click();
        await wait(() => usable('#fleet2 #position'), 'Destination');
        for (const [key, n] of Object.entries(plan.coords)) touch(field(key), n);
        if (Number(field('type')?.value) !== plan.type) {
            const type = await wait(() => usable(({1:'#pbutton',2:'#dbutton',3:'#mbutton'})[plan.type]), 'Type de cible');
            type.click();
        }
        await wait(() => Number(field('type')?.value) === plan.type, 'Type de cible');
        const mission = await wait(() => usable('#missionButton' + plan.mission), FC_MISSIONS[plan.mission]);
        if (!fcMission(doc, dispatcher, plan.mission)) mission.click();
        await wait(() => fcMission(doc, dispatcher, plan.mission), 'Mission');
        if (fcReadSpeed(doc, dispatcher) !== plan.speed) {
            const step = await wait(() => usable('#speedPercentage .step[data-step="' + plan.speed + '"]'), 'Vitesse');
            step.click();
            if (fcReadSpeed(doc, dispatcher) !== plan.speed && dispatcher?.setFleetPercent) {
                dispatcher.speedPercent = dispatcher.realSpeedPercent = plan.speed;
                dispatcher.setFleetPercent(plan.speed);
                dispatcher.percentageBarInstance?.setValue(plan.speed);
                dispatcher.refresh();
            }
            await wait(() => fcReadSpeed(doc, dispatcher) === plan.speed, 'Vitesse');
        }
        for (const key of Object.keys(FC_RESOURCES)) touch(field(key), 0);
        if (plan.all) {
            const all = await wait(() => usable('#allresources'), 'Chargement');
            all.click();
        } else {
            for (const [key,n] of Object.entries(plan.cargo)) touch(field(key), n);
        }
        await wait(() => usable('#sendFleet.on') && /\d+:\d{2}:\d{2}/.test(field('duration')?.textContent) &&
            /\d/.test(field('consumption')?.textContent), 'Trajet et autorisation d’envoi');
        // Attendre un second relevé après les mises à jour asynchrones des coordonnées.
        const metrics = () => ['duration','consumption','storage'].map(key => field(key)?.textContent).join('|');
        let last = metrics();
        let stableSince = Date.now();
        await wait(() => {
            const updated = metrics();
            if (updated !== last) { last = updated; stableSince = Date.now(); }
            return Date.now() - stableSince >= 250;
        }, 'Stabilisation du trajet');
        const resolved = plan.all ? { ...plan, cargo: fcReadCargo(doc) } : plan;
        if (resolved.all && !Object.values(resolved.cargo).some(Boolean)) throw new Error('Aucune ressource chargée.');
        fcCheckFlight(doc, dispatcher, resolved);
        return { plan: resolved, flight: metrics() };
    }

    function createFleetCenter(panel) {
        let initialized = false, mode, identity, modelKey, presets, generation = 0, started, prepared;
        let frame, busy = false, pending = false, uncertain = false;
        const q = selector => panel.querySelector(selector);
        const all = selector => [...panel.querySelectorAll(selector)];
        const view = () => mode === 'inline' ? document : frame?.contentDocument;
        const dispatcher = doc => doc === document ? unsafeWindow?.fleetDispatcher : doc.defaultView?.fleetDispatcher;
        const running = () => getRunState().status === 'running' || Boolean(GM_getValue(ACTION_SEQUENCE_KEY, null));
        const form = group => Object.fromEntries(all('[data-' + group + ']').map(input =>
            [input.dataset[group], fcNumber(input.value, input.dataset[group])]));
        const write = (group, data) => {
            for (const el of all('[data-' + group + ']')) el.value = data?.[el.dataset[group]] || '';
        };
        const say = (text, warn = false) => {
            q('.fc-status').textContent = text;
            q('.fc-status').dataset.warn = String(warn);
        };
        const error = e => say(e.message || String(e), true);
        function controls() {
            q('.fc-edit').disabled = busy || uncertain;
            q('.fc-go').disabled = busy;
            q('.fc-go').textContent = uncertain ? 'J’ai vérifié les mouvements · réinitialiser' : 'Calculer le trajet';
            q('.fc-send').disabled = busy || !prepared || uncertain;
            q('.fc-switch').disabled = busy || uncertain;
            q('.fc-close').disabled = pending;
        }
        function invalidate() {
            prepared = null;
            q('.fc-metrics').textContent = '';
            q('.fc-timing').textContent = '';
            controls();
        }
        function close() {
            if (!initialized || pending || panel.hidden) return;
            generation++;
            panel.hidden = true;
            frame?.remove();
            frame = null;
            busy = false;
            prepared = null;
        }
        function snapshot() {
            return {
                ships: form('ship'), coords: form('coord'), cargo: form('cargo'),
                speed: Number(q('.fc-speed').value), type: Number(q('.fc-type').value),
                mission: Number(q('.fc-mission').value), all: q('.fc-all').getAttribute('aria-pressed') === 'true',
            };
        }
        function setAll(enabled) {
            q('.fc-all').setAttribute('aria-pressed', String(enabled));
            q('.fc-all').textContent = 'Tout charger : ' + (enabled ? 'oui' : 'non');
            all('[data-cargo]').forEach(input => { input.disabled = enabled; });
            if (enabled) write('cargo', {});
        }

        function targetFor(coords) {
            const key = getAttackCoordinateKey(coords);
            return key && getStoredConfig(13).links.find(url =>
                getAttackCoordinateKey(parseAttackCoordinatesFromUrl(url)) === key);
        }
        function updateTarget() {
            const coords = form('coord');
            const url = targetFor(coords);
            q('.fc-target').value = url || '';
            q('.fc-count').textContent = url ? 'Compteur · ' + (getStoredConfig(13).attackCounters[url] || 0) : 'Manuelle';
        }
        function selectRandom() {
            const config = getStoredConfig(13);
            const old = q('.fc-target').value;
            const min = Math.min(...config.links.map(link => config.attackCounters[link] || 0));
            const hasAlternative = config.links.some(link => link !== old && (config.attackCounters[link] || 0) === min);
            const target = chooseLeastUsedAttackTarget(config, hasAlternative ? old : '');
            write('coord', parseAttackCoordinatesFromUrl(target.url));
            updateTarget();
        }
        function loadTargets() {
            const config = getStoredConfig(13);
            const select = q('.fc-target');
            select.replaceChildren(new Option('Saisie libre · ' + config.links.length + ' cibles', ''));
            for (const url of config.links) {
                const coords = parseAttackCoordinatesFromUrl(url);
                if (coords) select.add(new Option('[' + getAttackCoordinateKey(coords) + '] · ' +
                    (config.attackCounters[url] || 0), url));
            }
            q('.fc-random').disabled = config.links.length === 0;
        }

        function populateModels(selected = 0) {
            q('.fc-model').replaceChildren(...presets.map((p,i) => new Option(p.name, String(i))));
            q('.fc-model').selectedIndex = Math.max(0, Math.min(presets.length - 1, selected));
            q('.fc-delete').disabled = q('.fc-model').selectedIndex < 3;
        }
        function applyModel(p) {
            write('ship', p.ships);
            q('.fc-mission').value = String(p.mission);
            q('.fc-type').value = String(p.type);
            q('.fc-speed').value = String(p.speed);
            q('.fc-name').value = '';
            q('.fc-delete').disabled = q('.fc-model').selectedIndex < 3;
        }
        function saveModels() {
            GM_setValue(modelKey, { custom: presets.slice(3), selected: q('.fc-model').selectedIndex });
        }
        function syncStocks(doc) {
            const slots = doc && fcFleetSlots(doc);
            q('.fc-origin').textContent = identity.name + ' · ' + identity.coords + (identity.kind === 'moon' ? ' · Lune' : '') +
                (slots ? ' · Flottes ' + slots.used + '/' + slots.max : '');
            for (const label of all('[data-stock]')) {
                const stock = doc ? fcAvailable(fcShip(doc, label.dataset.stock)) : null;
                label.textContent = stock == null ? '—' : formatInteger(stock);
            }
        }
        function ensureSource(doc) {
            if (!doc || !fcFleetPage(doc) || fcIdentity(doc).key !== identity.key ||
                fcIdentity(document).key !== identity.key) throw new Error('Page ou planète de départ différente. Rouvre Fleet Center.');
            if (running()) throw new Error('Une séquence est déjà active.');
        }
        async function persist(state) {
            const tab = await getTabData();
            if (state) tab[FC_TAB_KEY] = { ...state, source: identity.key, created: Date.now() };
            else delete tab[FC_TAB_KEY];
            await saveTabData(tab);
        }
        function init() {
            if (initialized) return;
            initialized = true;
            panel.innerHTML = fleetCenterMarkup();
            const click = (name, action) => q('.fc-' + name).addEventListener('click', async () => {
                try { await action(); } catch (e) { error(e); }
            });
            click('close', close);
            click('go', preview);
            click('send', submit);
            click('switch', () => open(mode === 'inline' ? 'standalone' : 'inline', snapshot()));
            click('random', () => { invalidate(); selectRandom(); say('Nouvelle cible · vérifie le trajet.'); });
            click('clear', () => { invalidate(); write('ship', {}); say('Composition vidée.'); });
            click('all', () => { invalidate(); setAll(!snapshot().all); say('Cargaison à recalculer.'); });
            click('save', () => {
                const name = q('.fc-name').value.trim();
                if (!name || presets.some(p => p.name === name)) throw new Error('Choisis un nouveau nom unique.');
                const { ships, speed, mission, type } = snapshot();
                if (!Object.values(ships).some(Boolean)) throw new Error('Ajoute au moins un vaisseau.');
                presets.push({ name, ships, speed, mission, type });
                populateModels(presets.length - 1);
                saveModels();
                q('.fc-name').value = '';
                say('Modèle mémorisé pour ce compte et cet univers.');
            });
            click('delete', () => {
                const i = q('.fc-model').selectedIndex;
                if (i < 3) return;
                presets.splice(i,1);
                populateModels();
                saveModels();
                applyModel(presets[0]);
                invalidate();
                say('Modèle retiré.');
            });
            q('.fc-edit').addEventListener('input', event => {
                const input = event.target;
                if (input === q('.fc-name')) return;
                invalidate();
                try {
                    if (input === q('.fc-model')) {
                        applyModel(presets[input.selectedIndex]);
                        saveModels();
                    }
                    if (input === q('.fc-target')) write('coord', parseAttackCoordinatesFromUrl(input.value));
                    if (input === q('.fc-mission')) {
                        if (input.value === '15') q('[data-coord=position]').value = '16';
                        if (input.value === '8') q('.fc-type').value = '2';
                        else if (q('.fc-type').value === '2') q('.fc-type').value = '1';
                    }
                    if (input.hasAttribute('data-coord') || input.tagName === 'SELECT') updateTarget();
                    say('Paramètres modifiés · calcule le trajet avant envoi.');
                } catch (e) { error(e); }
            });
        }

        async function open(nextMode, draft, since = Date.now(), recovering = false) {
            if (pending) return;
            close();
            init();
            panel.hidden = false;
            panel.scrollTop = 0;
            mode = nextMode;
            started = since;
            uncertain = false;
            const opening = ++generation;
            q('.fc-native').hidden = true;
            q('.fc-native').open = false;
            q('.fc-mode').textContent = mode === 'inline' ? 'A · INTÉGRÉE' : 'B · INDÉPENDANTE';
            q('.fc-switch').textContent = mode === 'inline' ? 'Vers B' : 'Vers A';
            invalidate();
            try {
                if (running()) throw new Error('Termine ou arrête ta séquence avant d’ouvrir Fleet Center.');
                identity = fcIdentity(document);
                if (!recovering) {
                    const saved = (await getTabData())[FC_TAB_KEY];
                    if (opening !== generation || panel.hidden) return;
                    if (saved?.receipt && saved.source === identity.key) {
                        uncertain = true;
                        draft = saved.receipt.plan;
                    }
                }
                if (mode === 'inline' && !fcFleetPage(document) && !recovering && !uncertain) {
                    busy = true;
                    controls();
                    say('Ouverture de la vue Flotte…');
                    await persist({ draft, started });
                    if (opening !== generation || panel.hidden) return;
                    window.location.assign(new URL('/game/index.php?page=ingame&component=fleetdispatch', window.location.origin).href);
                    return;
                }
                modelKey = ['fleetCenterModels', window.location.origin, identity.player].join('|');
                const models = GM_getValue(modelKey, {});
                presets = [
                    { name:'Pillage standard', ships:{ transporterSmall:ATTACK_TRANSPORTER_COUNT }, speed:10, type:1, mission:1 },
                    { name:'Transport', ships:{ transporterLarge:1 }, speed:10, type:1, mission:3 },
                    { name:'Espionnage', ships:{ espionageProbe:1 }, speed:10, type:1, mission:6 },
                    ...(models.custom || []),
                ];
                populateModels(models.selected);
                applyModel(draft || presets[q('.fc-model').selectedIndex]);
                loadTargets();
                write('coord', draft?.coords || {});
                write('cargo', draft?.cargo || {});
                setAll(Boolean(draft?.all));
                if (!draft && getStoredConfig(13).links.length && q('.fc-mission').value === '1') selectRandom();
                updateTarget();
                syncStocks(mode === 'inline' && fcFleetPage(document) ? document : null);
                if (uncertain) {
                    controls();
                    say('Envoi précédent incertain. Vérifie les mouvements avant toute nouvelle mission.', true);
                    return;
                }
                say(mode === 'inline' ? 'Vue Flotte connectée · vérifie la cible.' :
                    'Préparation locale · la vue Flotte sera chargée au premier calcul.');
            } catch (e) {
                busy = false;
                controls();
                q('.fc-go').disabled = q('.fc-edit').disabled = q('.fc-switch').disabled = true;
                error(e);
            }
        }

        async function preview() {
            if (busy || panel.hidden) return;
            if (uncertain) {
                await persist(null);
                uncertain = false;
                invalidate();
                say('Aucune relance automatique. Vérifie ou change la cible.');
                return;
            }
            invalidate();
            const plan = fcValidate(snapshot());
            const tick = Date.now();
            const token = generation;
            const alive = () => generation === token && !panel.hidden && !running();
            busy = true;
            controls();
            let loading = false;
            try {
                if (!alive()) throw new Error('Séquence déjà active.');
                say('Calcul OGame en cours…');
                if (mode === 'standalone' && !frame) {
                    loading = true;
                    frame = document.createElement('iframe');
                    frame.title = 'Vue Flotte officielle';
                    frame.src = new URL('/game/index.php?page=ingame&component=fleetdispatch', window.location.origin).href;
                    q('.fc-native').hidden = false;
                    q('.fc-frame').replaceChildren(frame);
                }
                const doc = await fcWait(() => {
                    const d = view();
                    return d && fcFleetPage(d) && d.readyState !== 'loading' && d.querySelector('#fleet1') && d;
                }, alive, 'Vue Flotte indisponible. Essaie la vue intégrée (A).', 12000);
                ensureSource(doc);
                loading = false;
                syncStocks(doc);
                const ready = await fcPrepare(doc, dispatcher(doc), plan, () => alive() && view() === doc);
                if (!alive() || doc !== view()) return;
                ensureSource(doc);
                prepared = { ...ready, doc, original: JSON.stringify(plan), at: Date.now() };
                const resolved = ready.plan;
                if (plan.all) {
                    write('cargo', resolved.cargo);
                    prepared.original = JSON.stringify(snapshot());
                }
                const target = getAttackCoordinateKey(plan.coords);
                const manifest = Object.entries(plan.ships).filter(([,n]) => n)
                    .map(([key,n]) => formatInteger(n) + ' ' + FC_SHIPS[key]).join(' · ');
                q('.fc-metrics').textContent = manifest + '\n' + fcTrip(doc);
                q('.fc-timing').textContent = 'Ouverture et saisie : ' + ((tick - started) / 1000).toFixed(1) +
                    ' s · attente du jeu : ' + ((Date.now() - tick) / 1000).toFixed(2) + ' s';
                say(FC_MISSIONS[plan.mission] + ' · ' + identity.coords + ' → ' +
                    FC_TYPES[plan.type] + ' [' + target + '] à ' + plan.speed * 10 + ' %. Vérifie avant de confirmer.');
            } catch (e) {
                if (token !== generation) return;
                if (loading) {
                    frame?.remove();
                    frame = null;
                    q('.fc-native').hidden = true;
                }
                error(e);
            } finally {
                if (generation === token) { busy = false; controls(); }
            }
        }

        function checkedSend(record) {
            const doc = view();
            ensureSource(doc);
            if (doc !== record.doc || JSON.stringify(snapshot()) !== record.original ||
                Date.now() - record.at > 60000) throw new Error('Aperçu modifié ou expiré. Recalcule le trajet.');
            const metrics = ['duration','consumption','storage'].map(key =>
                doc.querySelector('#fleet2 #' + key)?.textContent).join('|');
            if (metrics !== record.flight) throw new Error('Le trajet a changé. Recalcule-le.');
            return fcCheckFlight(doc, dispatcher(doc), record.plan);
        }

        async function submit() {
            if (!prepared || busy || panel.hidden || uncertain) return;
            const record = prepared;
            prepared = null;
            pending = busy = true;
            controls();
            let clicked = false;
            try {
                checkedSend(record);
                const { doc, plan } = record;
                const receipt = {
                    plan, hadSuccess: fcSuccess(doc), slots: fcFleetSlots(doc),
                    target: plan.mission === 1 && plan.type === 1 ? targetFor(plan.coords) : null,
                    deadline: Date.now() + ELEMENT_TIMEOUT_MS,
                };
                await persist({ receipt });
                const send = checkedSend(record);
                say('Envoi demandé · attente de la réponse du jeu…');
                clicked = true;
                send.click();
                await confirm(receipt);
            } catch (e) {
                if (!clicked) await persist(null);
                uncertain = clicked;
                error(e);
            } finally {
                busy = pending = false;
                controls();
            }
        }

        async function confirm(receipt) {
            let oldNotice = receipt.hadSuccess;
            while (Date.now() <= receipt.deadline) {
                const doc = view();
                if (doc?.readyState !== 'loading' && doc?.querySelector('meta[name="ogame-planet-id"]')) {
                    if (fcIdentity(doc).key !== identity.key) throw new Error('Planète modifiée : vérifie les mouvements.');
                    const fresh = fcSuccess(doc);
                    const slots = fcFleetSlots(doc);
                    const returned = !fcUsable(doc.querySelector('#sendFleet')) &&
                        Boolean(doc.querySelector('#fleet1')?.getClientRects().length);
                    const progressed = slots && receipt.slots && slots.max === receipt.slots.max &&
                        slots.used === receipt.slots.used + 1 && returned;
                    if ((!oldNotice && fresh) || progressed) {
                        await persist(null);
                        const url = receipt.target;
                        if (url && getStoredConfig(13).links.includes(url)) incrementAttackUrlCounter(url);
                        syncStocks(doc);
                        loadTargets();
                        updateTarget();
                        say('Envoi confirmé vers [' + getAttackCoordinateKey(receipt.plan.coords) +
                            ']. Choisis la prochaine cible, puis recalcule.');
                        q('.fc-metrics').textContent = '';
                        started = Date.now();
                        return;
                    }
                    oldNotice = fresh;
                }
                await delay(160);
            }
            throw new Error('Envoi non confirmé. Vérifie les mouvements de flotte. Pas de nouvelle tentative automatique.');
        }

        async function restore() {
            if (!fcFleetPage(document) || running() || !panel.hidden) return;
            const state = (await getTabData())[FC_TAB_KEY];
            if (!state || running() || !panel.hidden) return;
            let current;
            try { current = fcIdentity(document); } catch { return; }
            if (state.source !== current.key) return;
            if (!state.receipt) {
                await persist(null);
                if (Date.now() - state.created < 60000) await open('inline', state.draft, state.started);
                return;
            }
            await open('inline', state.receipt.plan, state.created, true);
            pending = busy = true;
            controls();
            try {
                await confirm(state.receipt);
            } catch (e) {
                uncertain = true;
                error(e);
            } finally {
                pending = busy = false;
                controls();
            }
        }
        return { open, close, restore };
    }

    function hideTechnology(id) {
        const building = Object.keys(BUILDING_COSTS).find(key => planTech(key) === id);
        if (building) return { category: planRace(building) ? 'lifeBuildings' : 'buildings', building };
        if (id === 44) return { category: 'buildings', base: [20000, 20000, 1000, 200] };
        const base = HIDE_RESEARCH[id];
        return base ? { category: id >= 10000 ? 'lifeScience' : 'science', base } : null;
    }

    function hideLevelPrices(item, maxLevels) {
        const { id, level, rate } = item;
        const tech = hideTechnology(id);
        if (!tech || !Number.isInteger(level) || level < 0 || level > 150 ||
            !Number.isInteger(rate) || rate < 0 || rate > 10000) throw new Error('Niveau ou réduction invalide.');
        const [m, c, d, growth] = tech.base ?? BUILDING_COSTS[tech.building].slice(1);
        const values = [];
        for (let step = 1; step <= maxLevels; step++) {
            const n = level + step;
            const num = BigInt(growth) ** BigInt(n - 1) * (id >= 10000 ? BigInt(n) : 1n);
            const den = 100n ** BigInt(n - 1);
            values.push([m, c, d].map(amount => {
                const raw = BigInt(amount) * num;
                const cost = id === 124 ? (raw + den * 50n) / (den * 100n) * 100n : raw / den;
                return cost * BigInt(10000 - rate) / 10000n;
            }));
        }
        return values;
    }

    function hideConflict(a, b) {
        return (a.id === 31 && b.category === 'science') ||
            (a.id === 15 && b.category === 'lifeBuildings') ||
            (a.category === 'lifeBuildings' && a.id % 100 === 3 && b.category === 'lifeScience');
    }

    // Recherche exacte : une option (ou aucune) par file, sur un stock unique.
    function optimizeHiding(items, stock, maxLevels = 5, weights = [1n, 2n, 3n]) {
        if (!validStock(stock) || !validStock(weights) || weights.some(n => !n) ||
            !Number.isInteger(maxLevels) || maxLevels < 1 || maxLevels > 5) {
            throw new Error('Stock, poids ou nombre de niveaux invalide.');
        }
        const score = cost => cost.reduce((s, n, i) => s + weights[i] * n, 0n);
        const groups = new Map();
        const seen = new Set();
        for (const item of items) {
            const tech = hideTechnology(item.id);
            if (!tech || seen.has(item.id)) continue;
            seen.add(item.id);
            const { category } = tech;
            if (!groups.has(category)) groups.set(category, []);
            let cost = emptyStock();
            const prices = hideLevelPrices(item, maxLevels);
            for (let i = 0; i < prices.length; i++) {
                cost = addStock(cost, prices[i]);
                if (cost.some((n, k) => n > stock[k])) break;
                if (!sumStock(cost)) continue;
                groups.get(category).push({ ...item, category, steps: i + 1, cost, score: score(cost) });
            }
        }
        const lists = [...groups.values()].filter(list => list.length);
        for (const list of lists) list.sort((a, b) => Number(b.score - a.score));
        lists.sort((a, b) => a.length - b.length);
        const upper = [0n];
        const maxima = [emptyStock()];
        for (const list of [...lists].reverse()) {
            upper.unshift(upper[0] + list[0].score);
            maxima.unshift(addStock(maxima[0], emptyStock().map((zero, k) =>
                list.reduce((m, x) => x.cost[k] > m ? x.cost[k] : m, zero))));
        }
        const chosen = [];
        let best = { score: 0n, cost: emptyStock(), choices: [] };
        function visit(index, used, value) {
            if (value > best.score) best = { score: value, cost: used, choices: [...chosen] };
            if (index === lists.length || value + upper[index] <= best.score) return;
            const cap = maxima[index].map((m, k) => m < stock[k] - used[k] ? m : stock[k] - used[k]);
            if (value + score(cap) <= best.score) return;
            for (const choice of lists[index]) {
                const combined = value + choice.score;
                if (combined + upper[index + 1] <= best.score) break;
                if (choice.cost.some((n, k) => used[k] + n > stock[k])) continue;
                if (chosen.some(x => hideConflict(x, choice) || hideConflict(choice, x))) continue;
                chosen.push(choice);
                visit(index + 1, addStock(used, choice.cost), combined);
                chosen.pop();
                if (index + 1 === lists.length) break;
            }
            visit(index + 1, used, value);
        }
        visit(0, emptyStock(), 0n);
        return { ...best, remaining: deficit(stock, best.cost), stockScore: score(stock),
            candidates: lists.reduce((n, list) => n + list.length, 0) };
    }

    function hidePlanet(doc) {
        const meta = key => doc.querySelector('meta[name="ogame-' + key + '"]')?.content;
        const id = meta('planet-id');
        const coords = planCoordinates(meta('planet-coordinates'));
        if (meta('planet-type') !== 'planet' || !id || !coords || !meta('player-id')) return null;
        return { id, coords, player: meta('player-id'), name: meta('planet-name') || coords };
    }

    function hideStocks(doc) {
        return ['metal', 'crystal', 'deuterium'].map(key => {
            const raw = doc.querySelector('#resources_' + key)?.dataset.raw ?? '';
            return /^\d+(?:\.\d+)?$/.test(raw) ? BigInt(raw.split('.')[0]) : null;
        });
    }

    function readHideItems(doc, category) {
        const items = [];
        for (const node of doc.querySelectorAll('li[data-technology]')) {
            const id = Number(node.dataset.technology);
            const info = hideTechnology(id);
            if (info?.category !== category) continue;
            const level = planNatural(node.querySelector('.level[data-value]')?.dataset.value);
            if (level == null || level > 150) continue;
            const name = node.getAttribute('aria-label')?.trim() ||
                BUILDING_COSTS[info.building]?.[0] || 'Technologie ' + id;
            items.push({ id, category, name, level, available: node.dataset.status === 'on',
                running: node.dataset.status === 'active', rate: 0 });
        }
        return items;
    }

    function applyHideDiscounts(items) {
        const levels = new Map(items.filter(x => x.category === 'lifeBuildings').map(x => [x.id, x.level]));
        const lab = [11103, 12103, 13103, 14103].find(id => levels.has(id));
        for (const item of items) {
            const { building } = hideTechnology(item.id);
            if (building && levels.has(12108)) {
                item.rate = planDiscount(building, { race: 2, monument: levels.get(12108),
                    minerals: levels.get(12111) }, item.level);
            }
            if (lab && item.category === 'lifeScience') item.rate = Math.min(2500, levels.get(lab) * 25);
        }
    }

    async function loadHideSnapshot(planet, signal, report) {
        const items = [];
        const missing = [];
        let stock = hideStocks(document);
        const pages = [
            ['supplies', 'buildings', 'Ressources'],
            ['facilities', 'buildings', 'Installations'],
            ['research', 'science', 'Recherches'],
            ['lfbuildings', 'lifeBuildings', 'Bâtiments FDV'],
            ['lfresearch', 'lifeScience', 'Recherches FDV'],
        ];
        for (const [component, category, label] of pages) {
            report(label);
            let doc;
            try {
                // Lecture seule de la planète active : jamais de cp ni d’action dans l’URL.
                const url = new URL('/game/index.php?page=ingame&component=' + component, window.location.origin);
                const response = await fetch(url.href, { mode: 'same-origin', credentials: 'same-origin',
                    cache: 'no-store', signal });
                if (!response.ok) throw new Error('HTTP ' + response.status);
                const html = await response.text();
                doc = new DOMParser().parseFromString(html, 'text/html');
            } catch (error) {
                if (signal.aborted) throw error;
                missing.push(label);
                continue;
            }
            const active = hidePlanet(doc);
            if (!active || active.player !== planet.player || active.id !== planet.id || active.coords !== planet.coords) {
                throw new Error('Départ non confirmé ou planète modifiée. Recharge la planète mère.');
            }
            const values = readHideItems(doc, category);
            if (!values.length) missing.push(label);
            items.push(...values);
            const latest = hideStocks(doc);
            if (validStock(latest)) stock = latest;
        }
        if (!items.length) throw new Error('Aucun niveau lisible sur cette planète.');
        applyHideDiscounts(items);
        return { items, missing, stock };
    }

    function createHideCalculator(panel) {
        const one = selector => panel.querySelector(selector);
        const many = selector => [...panel.querySelectorAll(selector)];
        const read = one('.hide-read');
        const calculate = one('.hide-calculate');
        const state = one('.hide-state');
        const list = one('.hide-list');
        const result = one('.hide-result');
        const stocks = many('.hide-stock');
        const categories = many('.hide-cats input');
        const number = new Intl.NumberFormat('fr-FR');
        const format = amounts => amounts.map((n, i) =>
            ['Métal ', 'Cristal ', 'Deut. '][i] + number.format(n)).join(' · ');
        let planet, controller, fields = [];
        function close() {
            controller?.abort();
            controller = null;
            panel.classList.remove('open');
        }
        function open() {
            planet = hidePlanet(document);
            const url = getStoredConfig(7).constructionLoadingUrl;
            const sourceId = url && new URL(url).searchParams.get('cp');
            const mismatch = sourceId && new URL(url).origin === window.location.origin && sourceId !== planet?.id;
            panel.classList.add('open');
            panel.scrollTop = 0;
            list.replaceChildren();
            result.replaceChildren();
            fields = [];
            calculate.disabled = true;
            stocks.forEach(input => { input.value = ''; });
            one('.hide-planet').textContent = planet ? planet.name + ' [' + planet.coords + ']' : 'Planète non détectée';
            read.disabled = !planet || Boolean(mismatch);
            state.textContent = read.disabled ? 'Ouvre la planète mère configurée dans Constructions, pas sa lune.' :
                'Vérifie que tu es sur ta planète mère, puis lis les niveaux et les stocks. Les poids par défaut sont 1 / 2 / 3.';
        }

        function renderItems(items) {
            fields = [];
            list.replaceChildren();
            for (const category of categories) {
                const group = items.filter(x => x.category === category.value);
                const section = document.createElement('details');
                section.hidden = !category.checked;
                section.dataset.category = category.value;
                const summary = document.createElement('summary');
                const busy = group.some(x => x.running);
                const count = busy ? 0 : group.filter(x => x.available).length;
                summary.textContent = HIDE_CATEGORIES[category.value] + ' · ' +
                    (!group.length ? 'non lus' : busy ? 'file occupée' : count + ' disponibles sur ' + group.length);
                section.appendChild(summary);
                for (const item of group) {
                    const row = document.createElement('div');
                    row.className = 'hide-row';
                    row.innerHTML = `<label><input type="checkbox"><span></span></label>
                        <label>Niveau<input inputmode="numeric" maxlength="3"></label>
                        <label>Réduc. %<input inputmode="decimal"></label>`;
                    const [toggle, level, discount] = row.querySelectorAll('input');
                    row.querySelector('span').textContent = item.name + (item.running ? ' · en cours' : '');
                    toggle.checked = item.available && !busy;
                    level.value = item.level;
                    discount.value = item.rate / 100;
                    fields.push({ item, category, toggle, level, discount });
                    section.appendChild(row);
                }
                list.appendChild(section);
            }
        }

        read.addEventListener('click', async () => {
            const request = new AbortController();
            controller = request;
            read.disabled = calculate.disabled = true;
            list.replaceChildren();
            result.replaceChildren();
            fields = [];
            const timeout = window.setTimeout(() => request.abort(), 30000);
            try {
                const snapshot = await loadHideSnapshot(planet, request.signal, label => {
                    state.textContent = 'Lecture · ' + label + '…';
                });
                if (controller !== request) return;
                stocks.forEach((input, i) => { input.value = planMillions(snapshot.stock[i]); });
                renderItems(snapshot.items);
                state.textContent = (snapshot.missing.length ? 'Non lus : ' + snapshot.missing.join(', ') + '. ' : '') +
                    'Seules les améliorations signalées disponibles sont cochées. Vérifie les niveaux et réductions dans les listes. Les autres bonus sont à saisir.';
                calculate.disabled = false;
            } catch (error) {
                if (controller === request) state.textContent = request.signal.aborted ?
                    'Délai de lecture dépassé. Réessaie.' : error.message;
            } finally {
                window.clearTimeout(timeout);
                if (controller === request) {
                    controller = null;
                    read.disabled = false;
                }
            }
        });

        function line(title, detail) {
            const box = document.createElement('div');
            box.className = 'plan-line';
            const heading = document.createElement('strong');
            heading.textContent = title;
            box.append(heading, detail);
            result.appendChild(box);
        }

        function showBest() {
            result.replaceChildren();
            const current = hidePlanet(document);
            if (!current || current.id !== planet.id || current.player !== planet.player) {
                throw new Error('La planète a changé. Relis les données.');
            }
            const stock = stocks.map(input => parseBuildingBudget(input.value));
            if (!validStock(stock)) throw new Error('Indique les trois stocks en millions (jusqu’à 6 décimales).');
            const weights = many('.hide-weight').map(input => {
                if (!/^[1-9]\d{0,2}$/.test(input.value)) throw new Error('Poids entiers entre 1 et 999.');
                return BigInt(input.value);
            });
            const selected = fields.filter(f => f.category.checked && f.toggle.checked).map(f => {
                const level = planNatural(f.level.value.trim());
                const raw = f.discount.value.trim().replace(',', '.');
                if (level == null || level > 150 || !/^\d{1,2}(?:\.\d{1,2})?$/.test(raw) || Number(raw) > 99) {
                    throw new Error('Niveau ou réduction invalide : ' + f.item.name);
                }
                return { ...f.item, level, rate: Math.round(Number(raw) * 100) };
            });
            if (!selected.length) throw new Error('Coche au moins une catégorie et une amélioration disponible.');
            const best = optimizeHiding(selected, stock, Number(one('.hide-limit').value), weights);
            if (!best.choices.length) throw new Error('Aucun lot sélectionné ne rentre dans les trois stocks.');
            const percent = Number(best.score * 10000n / best.stockScore) / 100;
            line('Valeur engagée · ' + percent.toLocaleString('fr-FR') + ' %',
                number.format(best.score) + ' points · poids ' + weights.join(' / ') + '\n' + format(best.cost));
            for (const item of best.choices) {
                line(HIDE_CATEGORIES[item.category] + ' · ' + item.name + ' · ' + item.level + ' → ' +
                    (item.level + item.steps) + ' (+' + item.steps + ')',
                    format(item.cost) + (item.rate ? '\nRéduction : ' + item.rate / 100 + ' %' : ''));
            }
            line('Reste sur la planète', format(best.remaining));
            result.scrollIntoView?.({ block: 'nearest' });
        }
        panel.addEventListener('input', () => {
            result.replaceChildren();
            for (const category of categories) {
                const section = list.querySelector('[data-category="' + category.value + '"]');
                if (section) section.hidden = !category.checked;
            }
        });
        calculate.addEventListener('click', () => {
            try { showBest(); } catch (error) { result.textContent = error.message; }
        });
        one('.hide-close').addEventListener('click', close);
        return { open, close };
    }

    function planCoordinates(value) {
        const match = /^\[?(\d{1,2}):(\d{1,3}):(\d{1,2})\]?$/.exec(String(value).trim());
        const coords = match?.slice(1).map(Number);
        return coords?.every(n => n > 0) ? coords.join(':') : '';
    }

    function planUrlCoordinates(value) {
        const params = new URL(value, window.location.href).searchParams;
        return planCoordinates(['galaxy', 'system', 'position'].map(key => params.get(key)).join(':'));
    }

    function verifyPlannedDestination(url) {
        const expected = planUrlCoordinates(url);
        const inputs = ['#galaxy', '#system', '#position'].map(key => document.querySelector(key)?.value);
        if (expected && inputs.every(v => v != null) && planCoordinates(inputs.join(':')) !== expected) {
            throw new Error('Constructions : coordonnées de destination différentes. Envoi annulé.');
        }
        const selected = document.querySelector('a[data-mission].selected, a[data-mission][aria-pressed="true"]');
        if (selected && selected.dataset.mission !== '3') {
            throw new Error('Constructions : la mission sélectionnée n’est pas Transporter. Envoi annulé.');
        }
    }

    function planMeta(key) {
        return document.querySelector('meta[name="ogame-' + key + '"]')?.content || '';
    }

    function planNatural(value) {
        if (!/^\d+$/.test(String(value))) return null;
        const n = Number(value);
        return Number.isSafeInteger(n) ? n : null;
    }

    function lifeformCacheKey(coords) {
        const player = planMeta('player-id');
        return player && coords ? ['secretPlannerLF', window.location.origin, player, coords].join('|') : null;
    }

    function captureLifeformLevels() {
        const key = lifeformCacheKey(planCoordinates(planMeta('planet-coordinates')));
        if (!key || planMeta('planet-type') !== 'planet') return;
        const levels = {};
        for (const item of document.querySelectorAll('li[data-technology]')) {
            const id = item.dataset.technology;
            if (!Object.hasOwn(BUILDING_COSTS, 'lf' + id)) continue;
            const n = planNatural(item.querySelector('.level[data-value]')?.dataset.value);
            if (n != null) levels[id] = n;
        }
        const races = new Set(Object.keys(levels).map(id => Number(id[1])));
        if (races.size === 1) GM_setValue(key, { levels, race: [...races][0], time: Date.now() });
    }

    function parseEmpirePlanets(html) {
        // Lire uniquement le JSON du jeu ; ne jamais évaluer les scripts de la page.
        const data = /createImperiumHtml\s*\(\s*["']#mainWrapper["']\s*,\s*["']#loading["']\s*,\s*(\{[\s\S]*?\})\s*,\s*[01]\s*\)/.exec(html);
        if (!data) throw new Error('Vue Empire indisponible. Vérifie son accès ou complète les données à la main.');
        const raw = JSON.parse(data[1]);
        const planets = [];
        const seen = new Set();
        for (const planet of Object.values(raw.planets || {})) {
            if (!planet || Number(planet.type) !== 1) continue;
            const coords = planCoordinates(planet.coordinates) ||
                planCoordinates([planet.galaxy, planet.system, planet.position].join(':'));
            if (!coords || seen.has(coords)) throw new Error('Coordonnées Empire manquantes ou ambiguës.');
            seen.add(coords);
            const levels = {};
            for (const key of Object.keys(BUILDING_COSTS)) {
                const id = planTech(key);
                const n = planNatural(planet[id] ?? planet.buildings?.[id] ??
                    planet.lifeformBuildings?.[id] ?? planet.speciesBuildings?.[id]);
                if (n != null && n <= 150) levels[id] = n;
            }
            let race = planNatural(planet.lifeformId ?? planet.lifeform?.id ?? planet.lifeform ??
                planet.speciesId ?? planet.activeLifeform);
            if (!(race >= 1 && race <= 4)) race = null;
            const stock = ['metal', 'crystal', 'deuterium'].map(k => {
                const v = planet[k] ?? planet.resources?.[k];
                return planNatural(typeof v === 'number' ? Math.floor(v) : v);
            });
            planets.push({ coords, id: String(planet.id ?? ''), name: String(planet.name ?? coords),
                levels, race, stock, small: planNatural(planet[202]), large: planNatural(planet[203]) });
        }
        if (!planets.length) throw new Error('Aucune planète lisible dans Empire. Ouvre la vue des planètes, pas des lunes.');
        return planets;
    }

    async function readPlanEmpire() {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 12000);
        try {
            const url = new URL('/game/index.php?page=standalone&component=empire&planetType=0', window.location.origin);
            const response = await fetch(url.href, {
                credentials: 'same-origin', mode: 'same-origin', cache: 'no-store', signal: controller.signal,
            });
            if (!response.ok) throw new Error('Lecture Empire impossible (' + response.status + ').');
            const html = await response.text();
            const account = /<meta\s+name=["']ogame-player-id["']\s+content=["'](\d+)["']/i.exec(html)?.[1];
            if (account && planMeta('player-id') && account !== planMeta('player-id')) {
                throw new Error('Compte modifié : recharge la page.');
            }
            const planets = parseEmpirePlanets(html);
            for (const p of planets) {
                const key = lifeformCacheKey(p.coords);
                const cached = key && GM_getValue(key, null);
                if (cached && Date.now() - cached.time < PLAN_FRESH_MS && (!p.race || cached.race === p.race)) {
                    p.levels = { ...cached.levels, ...p.levels };
                    p.race = cached.race;
                }
            }
            return planets;
        } finally {
            window.clearTimeout(timer);
        }
    }

    function planMillions(n) {
        if (n == null) return '';
        return (BigInt(n) / 1000000n + '.' + String(BigInt(n) % 1000000n).padStart(6, '0'))
            .replace(/\.?0+$/, '');
    }

    function planStockFields(className) {
        return ['Métal', 'Cristal', 'Deutérium'].map(label =>
            '<label>' + label + '<input class="' + className + '" type="text" inputmode="decimal" autocomplete="off" placeholder="0 M"></label>').join('');
    }

    function planBuildingOptions() {
        return PLAN_RACES.map((name, race) =>
            '<optgroup label="' + name + '">' + Object.entries(BUILDING_COSTS)
                .filter(([key]) => planRace(key) === race)
                .map(([key, [label]]) => '<option value="' + key + '">' + label + '</option>').join('') +
            '</optgroup>').join('');
    }

    function verifyPlannedAmount(selector, expected, label) {
        const input = document.querySelector(selector);
        const raw = input?.value?.trim() || '';
        if (!input || (raw && !/^\d+(?:[.,\s]\d{3})*$/.test(raw)) ||
            readNonNegativeIntegerInput(input, label) !== expected) {
            throw new Error('Constructions : quantité modifiée par le jeu (' + label + '). Envoi annulé.');
        }
    }

    function createBuildingPlanner(runner, showError) {
        const find = selector => runner.querySelector(selector);
        const many = selector => [...runner.querySelectorAll(selector)];
        const modes = many('[data-mode]');
        const manual = find('.construction-manual');
        const panel = find('.building-planner');
        const editor = find('.plan-edit');
        const review = find('.plan-review');
        const summary = find('.plan-totals');
        const list = find('.plan-destinations');
        const stock = many('.plan-stock');
        const reserves = many('.plan-reserve');
        const limits = { small: find('.plan-small'), large: find('.plan-large') };
        const vehicle = find('.plan-ship');
        const priority = find('.plan-priority');
        const all = find('.plan-all');
        const sync = find('.plan-sync');
        const note = find('.plan-note');
        const source = find('.plan-source');
        const add = find('.plan-add');
        const start = find('.construction-runner-start');
        const back = find('.plan-back');
        const number = new Intl.NumberFormat('fr-FR');
        const format = amounts => amounts.map((n, i) =>
            ['Métal ', 'Cristal ', 'Deut. '][i] + (n == null ? '—' : number.format(n))).join('  ·  ');
        const active = () => !panel.hidden;
        const statuses = { done: 'Atteint', ready: 'Financé', local: 'Stock local suffisant',
            short: 'Budget insuffisant', fleet: 'Flotte insuffisante', race: 'Espèce différente',
            preview: 'Simulation', overflow: 'Montant hors limite' };
        let config, fields, goals, planets, snapshotTime, reviewedOrders, generation = 0;
        const mother = () => planets.find(p => p.coords === source.value);
        const nameOf = key => BUILDING_COSTS[key][0];

        function reset(settings) {
            generation++;
            sync.disabled = false;
            config = settings;
            planets = [];
            goals = [];
            snapshotTime = null;
            source.replaceChildren();
            find('.plan-source-row').hidden = true;
            note.textContent = 'Lecture à la demande ou saisie manuelle. La Page de chargement doit activer la planète mère.';
            [...stock, ...reserves, ...Object.values(limits)].forEach(input => { input.value = ''; });
            vehicle.value = 'large';
            priority.value = 'order';
            list.replaceChildren();
            find('.plan-goals').replaceChildren();
            fields = config.namedLinks.map(({ name, url }, selectedLinkIndex) => {
                const item = document.createElement('article');
                item.className = 'plan-item';
                item.innerHTML = `
                    <div class="plan-fields"><label><input type="checkbox"><span></span></label></div>
                    <p class="plan-origin"></p>
                    <div class="plan-contents">
                        <details><summary>Stock local et bonus</summary>
                            <div class="construction-resource-grid">${planStockFields('plan-local')}</div>
                            <div class="plan-settings">
                                <label>Forme de vie<select class="plan-race">
                                    <option value="">Non renseignée</option>
                                    ${PLAN_RACES.map((race, i) => i ? '<option value="' + i + '">' + race + '</option>' : '').join('')}
                                </select></label>
                                <label>Monument rocheux<input class="plan-monument" inputmode="numeric" placeholder="Niv. 0"></label>
                                <label>Centre minéraux<input class="plan-minerals" inputmode="numeric" placeholder="Niv. 0"></label>
                            </div>
                        </details>
                        <div class="plan-levels"></div>
                        <div class="plan-status"></div>
                        <details class="plan-result" hidden><summary>Détail des coûts</summary><div class="plan-breakdown"></div></details>
                    </div>`;
                const get = selector => item.querySelector(selector);
                const coords = planUrlCoordinates(url);
                get('span').textContent = name + (coords ? ' · ' + coords : '');
                const toggle = get('input');
                toggle.checked = selectedLinkIndex === 0;
                list.appendChild(item);
                return { item, toggle, selectedLinkIndex, name, url, coords, levels: new Map(),
                    contents: get('.plan-contents'), origin: get('.plan-origin'),
                    local: [...item.querySelectorAll('.plan-local')], race: get('.plan-race'),
                    monument: get('.plan-monument'), minerals: get('.plan-minerals'),
                    status: get('.plan-status'), details: get('.plan-result'), breakdown: get('.plan-breakdown') };
            });
            setMode(false);
            addGoal('metal');
            runner.scrollTop = 0;
        }

        function addGoal(key) {
            const row = document.createElement('div');
            row.className = 'plan-goal';
            row.innerHTML = `<label>Bâtiment<select class="plan-building">${planBuildingOptions()}</select></label>
                <label>Cible<input class="plan-objective" inputmode="numeric" maxlength="3" placeholder="+5"></label>
                <button type="button" aria-label="Retirer cet objectif">×</button>`;
            const goal = { row, building: row.querySelector('select'), target: row.querySelector('input') };
            goal.building.value = key;
            goals.push(goal);
            find('.plan-goals').appendChild(row);
            for (const f of fields) {
                const box = document.createElement('div');
                box.className = 'plan-goal-level';
                box.innerHTML = `<span></span>
                    <label>Actuel<input class="plan-current" inputmode="numeric" maxlength="3" placeholder="Niv."></label>
                    <label>Cible<input class="plan-target" inputmode="numeric" maxlength="3" placeholder="+5"></label>
                    <label>Réduc. %<input class="plan-rate" inputmode="decimal" placeholder="Auto"></label>`;
                const [current, target, rate] = box.querySelectorAll('input');
                f.item.querySelector('.plan-levels').appendChild(box);
                f.levels.set(goal, { box, current, target, rate });
            }
            row.querySelector('button').onclick = () => {
                if (goals.length === 1) return;
                for (const f of fields) {
                    f.levels.get(goal).box.remove();
                    f.levels.delete(goal);
                }
                row.remove();
                goals.splice(goals.indexOf(goal), 1);
                updateGoalControls();
                calculate();
            };
            goal.building.addEventListener('input', () => updateBuilding(goal));
            updateBuilding(goal);
            updateGoalControls();
        }

        function updateGoalControls() {
            for (const g of goals) g.row.querySelector('button').disabled = goals.length === 1;
            add.disabled = goals.length >= 8;
        }

        function updateBuilding(goal) {
            const key = goal.building.value;
            for (const f of fields) {
                const inputs = f.levels.get(goal);
                inputs.box.querySelector('span').textContent = nameOf(key);
                inputs.current.value = f.planet?.levels[planTech(key)] ?? '';
                inputs.rate.value = inputs.target.value = '';
            }
        }

        function setMode(planning) {
            manual.hidden = planning;
            panel.hidden = !planning;
            modes.forEach(button => button.setAttribute('aria-pressed',
                String((button.dataset.mode === 'planner') === planning)));
            edit();
        }

        function edit() {
            reviewedOrders = null;
            back.hidden = review.hidden = true;
            editor.hidden = false;
            showError('');
            start.disabled = false;
            start.textContent = active() ? 'Vérifier la tournée' : 'Démarrer';
            if (active()) calculate();
        }

        function loadMother() {
            const p = mother();
            stock.forEach((input, i) => { input.value = planMillions(p?.stock[i]); });
            for (const kind of ['small', 'large']) limits[kind].value = p?.[kind] ?? '';
            for (const f of fields) {
                f.toggle.disabled = Boolean(p && p.coords === f.coords);
                if (f.toggle.disabled) f.toggle.checked = false;
                f.origin.textContent = f.toggle.disabled ? 'Planète mère · exclue' :
                    f.planet ? 'Empire : ' + format(f.planet.stock) +
                        (f.planet.race ? ' · ' + PLAN_RACES[f.planet.race] : ' · Espèce à vérifier') :
                    planets.length ? 'Non identifiée dans Empire · saisie manuelle' : '';
            }
        }

        async function importEmpire() {
            const token = ++generation;
            sync.disabled = true;
            start.disabled = true;
            note.textContent = 'Lecture de la vue Empire…';
            try {
                const data = await readPlanEmpire();
                if (token !== generation || !active() || !runner.classList.contains('open')) return;
                planets = data;
                snapshotTime = Date.now();
                const params = new URL(config.constructionLoadingUrl).searchParams;
                const id = params.get('cp');
                const chosen = id && planets.find(p => p.id === id);
                source.replaceChildren(new Option('Choisir la planète mère…', ''));
                for (const p of planets) source.add(new Option(p.name + ' [' + p.coords + ']', p.coords));
                source.value = chosen?.coords || '';
                source.disabled = Boolean(id);
                find('.plan-source-row').hidden = false;
                for (const f of fields) {
                    f.planet = planets.find(p => p.coords === f.coords &&
                        new URL(f.url).searchParams.get('type') !== '3');
                    const p = f.planet;
                    f.toggle.checked = Boolean(p);
                    f.local.forEach((input, i) => { input.value = planMillions(p?.stock[i]); });
                    f.race.value = p?.race ?? '';
                    f.monument.value = p?.levels[12108] ?? '';
                    f.minerals.value = p?.levels[12111] ?? '';
                }
                for (const g of goals) updateBuilding(g);
                loadMother();
                note.textContent = id && !chosen
                    ? 'La planète de la Page de chargement est absente de la vue Empire. Vérifie son lien.'
                    : planets.length + ' planète(s) lue(s) à ' + new Date().toLocaleTimeString('fr-FR') +
                        ' · Données valables 15 min. Vérifie la mère et les champs manquants.';
            } catch (error) {
                if (token === generation) note.textContent = 'Empire : ' + error.message + ' Aucune donnée mise à jour.';
            } finally {
                if (token === generation) {
                    sync.disabled = false;
                    if (active()) calculate();
                }
            }
        }

        function readDestination(f) {
            const level = (value, label) => {
                const n = planNatural(value.trim());
                if (n == null || n > 150) throw new Error(f.name + ' · ' + label + ' : niveau requis entre 0 et 150.');
                return n;
            };
            const race = Number(f.race.value) || null;
            const local = f.local.map(input => parseBuildingBudget(input.value || (f.planet ? '' : '0')));
            if (!validStock(local)) throw new Error(f.name + ' : renseigne les stocks locaux dans « Stock local et bonus ».');
            const selected = goals.map(goal => {
                const key = goal.building.value;
                const inputs = f.levels.get(goal);
                const otherRace = race && planRace(key) && race !== planRace(key);
                inputs.box.hidden = Boolean(otherRace);
                inputs.target.placeholder = goal.target.value || '+5';
                if (otherRace) return { building: key, current: 0, target: 0 };
                const current = level(inputs.current.value, nameOf(key));
                const raw = inputs.target.value || goal.target.value;
                const target = raw ? Math.max(current, level(raw, 'objectif')) : Math.min(150, current + BUILDING_BATCH_SIZE);
                const text = inputs.rate.value.trim().replace(',', '.');
                if (text && (!/^\d{1,2}(?:\.\d{1,2})?$/.test(text) || Number(text) > 50)) {
                    throw new Error(f.name + ' : réduction totale attendue entre 0 et 50 %.');
                }
                return { building: key, current, target, rate: text ? Math.round(Number(text) * 100) : null };
            });
            return { selectedLinkIndex: f.selectedLinkIndex, stock: local, goals: selected, race,
                monument: level(f.monument.value || '0', 'Monument rocheux'),
                minerals: level(f.minerals.value || '0', 'Centre minéraux') };
        }

        function line(parent, title, detail) {
            const block = document.createElement('div');
            block.className = 'plan-line';
            const heading = document.createElement('strong');
            heading.textContent = title;
            block.append(heading, detail);
            parent.appendChild(block);
        }

        function taskTitle(task) {
            if (task.status === 'race') return nameOf(task.building) + ' · ' + statuses.race;
            const rate = task.levels[0]?.rate;
            return nameOf(task.building) + ' · ' + task.current + ' → ' + task.end +
                (rate ? ' · −' + (rate / 100).toLocaleString('fr-FR') + ' %' : '') + ' · ' + statuses[task.status];
        }

        function renderRow(f, row, unit) {
            const details = [];
            f.item.dataset.state = row.tasks.some(t => ['short', 'fleet', 'overflow'].includes(t.status)) ? 'short' : 'ready';
            for (const task of row.tasks) {
                const title = taskTitle(task);
                const missing = task.missing ? 'Manque : ' + format(task.missing) :
                    task.missingShips ? 'Manque : ' + number.format(task.missingShips) + ' ' + unit : '';
                line(f.status, title, missing || (task.levels.length ? format(task.next) : ''));
                if (!task.levels.length) continue;
                details.push(title);
                task.levels.forEach(({ level, cost, rate }, index) => {
                    if (index % BUILDING_BATCH_SIZE === 0) details.push('Lot ' + (1 + index / BUILDING_BATCH_SIZE));
                    details.push('Niv. ' + level + (rate ? ' (−' + rate / 100 + ' %)' : '') + ' : ' + format(cost));
                });
                details.push('Objectif : ' + format(task.total));
            }
            if (row.count) line(f.status, 'Envoi · ' + number.format(row.count) + ' ' + unit, format(row.shipment));
            f.details.hidden = !details.length;
            f.breakdown.textContent = details.join('\n');
        }

        function calculate() {
            summary.replaceChildren();
            start.disabled = true;
            showError('');
            const chosen = fields.filter(f => f.toggle.checked && !f.toggle.disabled);
            all.textContent = fields.some(f => !f.toggle.checked && !f.toggle.disabled) ? 'Tout cocher' : 'Tout décocher';
            for (const f of fields) {
                f.item.dataset.state = '';
                f.contents.hidden = !f.toggle.checked;
                f.status.replaceChildren();
                f.details.hidden = true;
                f.monument.disabled = f.minerals.disabled = f.race.value !== '2';
                for (const [g, inputs] of f.levels) {
                    const race = planRace(g.building.value);
                    inputs.box.hidden = Boolean(race && f.race.value && race !== Number(f.race.value));
                    inputs.target.placeholder = g.target.value || '+5';
                }
            }
            if (!chosen.length || sync.disabled) return null;
            try {
                const inputs = chosen.map(readDestination);
                const amounts = stock.map(input => parseBuildingBudget(input.value));
                const reserve = reserves.map(input => parseBuildingBudget(input.value || '0'));
                if (!validStock(reserve)) throw new Error('Réserve invalide. Utilise des millions, avec 6 décimales maximum.');
                const budget = validStock(amounts) ? deficit(amounts, reserve) : null;
                const kind = vehicle.value;
                const unit = kind === 'large' ? 'GT' : 'PT';
                const limit = limits[kind].value.trim();
                if (limit && planNatural(limit) == null) throw new Error('Nombre de ' + unit + ' invalide.');
                const shipLimit = limit ? BigInt(limit) : null;
                const plan = planConstructionTour(null, inputs, budget, config, kind,
                    { priority: priority.value, shipLimit });
                plan.rows.forEach((row, i) => renderRow(chosen[i], row, unit));
                line(summary, 'Objectifs complets · coût total', format(plan.total));
                line(summary, 'Prochains lots · avant stocks locaux', format(plan.requested));
                line(summary, 'Besoin après stocks locaux', format(plan.required));

                if (!budget) {
                    line(summary, 'Simulation', 'Renseigne les trois stocks de départ en millions, y compris les zéros.');
                    return null;
                }
                if (planets.length && !mother()) throw new Error('Sélectionne la planète mère.');
                if (planets.length && shipLimit == null) throw new Error('Complète la flotte disponible (' + unit + ').');
                if (snapshotTime && Date.now() - snapshotTime >= PLAN_FRESH_MS) throw new Error('Actualise Empire avant l’envoi.');
                line(summary, plan.orders.length + ' transport(s) · ' + number.format(plan.ships) +
                    (shipLimit == null ? '' : ' / ' + number.format(shipLimit)) + ' ' + unit, format(plan.allocated));
                line(summary, 'Budget restant après réserve, hors carburant', format(plan.remaining));
                start.disabled = !plan.orders.length;
                return plan;
            } catch (error) {
                showError(error.message);
                return null;
            }
        }

        function reviewOrConfirm() {
            const latest = getStoredConfig(7);
            if (latest.constructionLoadingUrl !== config.constructionLoadingUrl ||
                latest.smallTransporterCapacity !== config.smallTransporterCapacity ||
                latest.largeTransporterCapacity !== config.largeTransporterCapacity ||
                JSON.stringify(latest.namedLinks) !== JSON.stringify(config.namedLinks)) {
                showError('La configuration a changé. Ferme puis relance Constructions.');
                return null;
            }
            if (reviewedOrders) {
                if (snapshotTime && Date.now() - snapshotTime >= PLAN_FRESH_MS) {
                    edit();
                    return null;
                }
                start.disabled = true;
                return reviewedOrders;
            }
            const plan = calculate();
            if (!plan?.orders.length) return null;
            const p = mother();
            const origin = window.location.origin;
            if (new URL(config.constructionLoadingUrl).origin !== origin ||
                plan.orders.some(o => new URL(o.destinationUrl).origin !== origin)) {
                showError('Vérifie les liens : tous doivent appartenir à cet univers.');
                return null;
            }
            for (const order of plan.orders) {
                const params = new URL(order.destinationUrl).searchParams;
                if (params.has('mission') && params.get('mission') !== '3') {
                    showError('Choisis la mission Transporter (mission=3) pour ' + config.namedLinks[order.selectedLinkIndex].name + '.');
                    return null;
                }
                if (p && (!planUrlCoordinates(order.destinationUrl) || params.get('type') === '3' ||
                    (params.has('cp') && p.id && params.get('cp') !== p.id))) {
                    showError('Vérifie le départ et les coordonnées du lien : ' + config.namedLinks[order.selectedLinkIndex].name);
                    return null;
                }
            }
            reviewedOrders = plan.orders.map(o => ({ ...o, sourceCoords: p?.coords || '' }));
            review.replaceChildren();
            const heading = document.createElement('h3');
            heading.textContent = 'Départ · ' + (p ? p.name + ' [' + p.coords + ']' : 'Page de chargement');
            review.appendChild(heading);
            for (const order of plan.orders) {
                const row = plan.rows.find(r => r.selectedLinkIndex === order.selectedLinkIndex);
                line(review, row.name + ' · ' + number.format(row.count) + (vehicle.value === 'large' ? ' GT' : ' PT'),
                    format(row.shipment));
            }
            for (const row of plan.rows) line(review, row.name, row.tasks.map(taskTitle).join(' / '));
            editor.hidden = true;
            review.hidden = back.hidden = false;
            start.textContent = 'Confirmer ' + plan.orders.length + ' transport' + (plan.orders.length > 1 ? 's' : '');
            runner.scrollTop = 0;
            return null;
        }

        modes.forEach(button => button.addEventListener('click', () => setMode(button.dataset.mode === 'planner')));
        editor.addEventListener('input', calculate);
        source.addEventListener('input', loadMother);
        sync.addEventListener('click', importEmpire);
        add.addEventListener('click', () => {
            addGoal(Object.keys(BUILDING_COSTS).find(key => !goals.some(g => g.building.value === key)));
            calculate();
        });
        all.addEventListener('click', () => {
            const check = fields.some(f => !f.toggle.checked && !f.toggle.disabled);
            fields.forEach(f => { f.toggle.checked = check && !f.toggle.disabled; });
            calculate();
        });
        back.addEventListener('click', edit);
        return { active, reset, reviewOrConfirm };
    }

    function parseBuildingBudget(text) {
        const match = /^(\d{1,24})(?:[.,](\d{1,6}))?$/.exec(String(text).trim());
        if (!match) return null;
        return BigInt(match[1]) * 1000000n + BigInt((match[2] || '').padEnd(6, '0'));
    }

    function planDiscount(building, local, previousLevel) {
        if (local.rate != null) return local.rate;
        if (local.race !== 2) return 0;
        if (planRace(building) === 2) {
            const level = building === 'lf12108' ? previousLevel : local.monument ?? 0;
            return Math.min(5000, level * 100);
        }
        if (['metal', 'crystal', 'deuterium'].includes(building)) {
            return Math.min(5000, (local.minerals ?? 0) * 50);
        }
        return 0;
    }

    function buildingUpgradeCost(building, current, target, local = {}) {
        if (!Object.hasOwn(BUILDING_COSTS, building)) throw new Error('Bâtiment inconnu.');
        if (!Number.isInteger(current) || !Number.isInteger(target) || current < 0 ||
            target < current || target > 150) {
            throw new Error('Niveaux entiers entre 0 et 150, objectif supérieur ou égal au niveau actuel.');
        }
        const [, metal, crystal, deuterium, growth] = BUILDING_COSTS[building];
        const base = [metal, crystal, deuterium].map(BigInt);
        const total = [0n, 0n, 0n];
        const next = [0n, 0n, 0n];
        const end = Math.min(current + BUILDING_BATCH_SIZE, target);
        const levels = [];
        let numerator = BigInt(growth) ** BigInt(current);
        let denominator = 100n ** BigInt(current);
        for (let level = current + 1; level <= target; level++) {
            const rate = planDiscount(building, local, level - 1);
            if (!Number.isInteger(rate) || rate < 0 || rate > 10000) throw new Error('Réduction invalide.');
            const multiplier = BigInt(planRace(building) ? level : 1) * BigInt(10000 - rate);
            const cost = base.map(n => n * numerator * multiplier / (denominator * 10000n));
            cost.forEach((amount, i) => {
                total[i] += amount;
                if (level <= end) next[i] += amount;
            });
            levels.push({ level, cost, rate });
            numerator *= BigInt(growth);
            denominator *= 100n;
        }
        return { building, current, target, end, total, next, levels };
    }

    function emptyStock() { return [0n, 0n, 0n]; }
    function sumStock(amounts) { return amounts.reduce((sum, n) => sum + n, 0n); }
    function addStock(a, b) { return a.map((n, i) => n + b[i]); }
    function deficit(a, b) { return a.map((n, i) => n > b[i] ? n - b[i] : 0n); }
    function validStock(a) { return Array.isArray(a) && a.length === 3 && a.every(n => typeof n === 'bigint' && n >= 0n); }

    function planConstructionTour(building, destinations, budget, config, transporterType, options = {}) {
        if (!destinations.length || destinations.length > MAX_CONSTRUCTION_ORDERS) {
            throw new Error('Choisissez entre 1 et 13 destinations.');
        }
        if (budget && !validStock(budget)) throw new Error('Budget invalide.');
        const capacity = BigInt(transporterType === 'large'
            ? config.largeTransporterCapacity : config.smallTransporterCapacity);
        const shipsFor = amounts => (sumStock(amounts) + capacity - 1n) / capacity;
        let remaining = budget ? [...budget] : null;
        let ships = 0n;
        const seen = new Set();
        const rows = destinations.map(d => {
            const destination = config.namedLinks[d.selectedLinkIndex];
            const identity = destination && (planUrlCoordinates(destination.url) || destination.url);
            if (!Number.isInteger(d.selectedLinkIndex) || !destination || seen.has(identity)) {
                throw new Error('Destination absente ou en double. Vérifiez les liens sélectionnés.');
            }
            seen.add(identity);
            const stock = d.stock ?? emptyStock();
            if (!validStock(stock)) throw new Error('Stock local invalide : ' + destination.name);
            const goals = d.goals || [{ building, current: d.current, target: d.target }];
            if (!goals.length || new Set(goals.map(g => g.building)).size !== goals.length) {
                throw new Error('Chaque bâtiment ne peut être choisi qu’une fois.');
            }
            const tasks = goals.map(g => {
                const race = planRace(g.building);
                if (race && d.race != null && race !== d.race) {
                    return { ...g, levels: [], total: emptyStock(), next: emptyStock(), status: 'race' };
                }
                return buildingUpgradeCost(g.building, g.current, g.target, { ...d, rate: g.rate });
            });
            const total = tasks.reduce((v, t) => addStock(v, t.total), emptyStock());
            const next = tasks.reduce((v, t) => addStock(v, t.next), emptyStock());
            return { ...tasks[0], tasks, total, next, selectedLinkIndex: d.selectedLinkIndex,
                name: destination.name, url: destination.url, stock: [...stock], need: deficit(next, stock),
                shipment: emptyStock(), count: 0n };
        });

        // Faire d’abord le premier objectif sur toutes les planètes, puis le suivant.
        const ordered = [...rows];
        if (options.priority === 'cheap') ordered.sort((a, b) => Number(sumStock(a.need) - sumStock(b.need)));
        if (options.priority === 'low') ordered.sort((a, b) =>
            Math.min(...a.tasks.map(t => t.current)) - Math.min(...b.tasks.map(t => t.current)));
        for (let i = 0; i < Math.max(...rows.map(row => row.tasks.length)); i++) {
            for (const row of ordered) {
                const task = row.tasks[i];
                if (!task || task.status) continue;
                if (!task.levels.length) { task.status = 'done'; continue; }
                const load = deficit(task.next, row.stock);
                const combined = addStock(row.shipment, load);
                const count = shipsFor(combined);
                const extraShips = count - row.count;
                if (!sumStock(load)) task.status = 'local';
                else if (sumStock(combined) > BigInt(Number.MAX_SAFE_INTEGER)) task.status = 'overflow';
                else if (!remaining) task.status = 'preview';
                else if (sumStock(deficit(load, remaining))) {
                    task.status = 'short';
                    task.missing = deficit(load, remaining);
                } else if (options.shipLimit != null && ships + extraShips > options.shipLimit) {
                    task.status = 'fleet';
                    task.missingShips = ships + extraShips - options.shipLimit;
                } else task.status = 'ready';
                task.load = load;
                if (!['local', 'ready', 'preview'].includes(task.status)) continue;
                row.stock = deficit(row.stock, task.next);
                if (task.status !== 'ready') continue;
                remaining = deficit(remaining, load);
                row.shipment = combined;
                row.count = count;
                ships += extraShips;
            }
        }
        const orders = [];
        for (const row of ordered) {
            row.status = row.tasks[0].status;
            if (!row.count) continue;
            orders.push({
                selectedLinkIndex: row.selectedLinkIndex, transporterType, destinationUrl: row.url,
                r1: Number(row.shipment[0]), r2: Number(row.shipment[1]), r3: Number(row.shipment[2]),
            });
        }
        const aggregate = key => rows.reduce((v, r) => addStock(v, r[key]), emptyStock());
        return { rows, orders, total: aggregate('total'), requested: aggregate('next'), required: aggregate('need'),
            remaining, allocated: aggregate('shipment'), ships };
    }

    function parseConstructionMillions(value) {
        if (value === '' || value === null || value === undefined) return null;
        const normalized = String(value).trim().replace(',', '.');
        if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;

        const millions = Number(normalized);
        const baseAmount = Math.round(millions * 1000000);
        if (!Number.isFinite(millions) || millions < 0 || !Number.isSafeInteger(baseAmount)) {
            return null;
        }
        return baseAmount;
    }

    function parseConstructionAmount(value) {
        if (value === '' || value === null || value === undefined) return null;
        const parsed = Number(value);
        if (!Number.isSafeInteger(parsed) || parsed < 0) return null;
        return parsed;
    }

    function parseConstructionTransporterCapacity(value) {
        if (value === '' || value === null || value === undefined) return null;
        const parsed = Number(value);
        if (!Number.isSafeInteger(parsed) || parsed <= 0) return null;
        return parsed;
    }

    function normalizeConstructionTransporterType(value) {
        return value === 'large' ? 'large' : 'small';
    }

    function getConstructionTransporterLabel(type, count) {
        const isLarge = normalizeConstructionTransporterType(type) === 'large';
        const isSingular = Number(count) === 1;
        if (isLarge) return isSingular ? 'grande voiture' : 'grandes voitures';
        return isSingular ? 'petite voiture' : 'petites voitures';
    }

    function normalizeConstructionRunOrder(order) {
        const total = Math.max(0, Math.floor(Number(order?.total) || 0));
        const transporterType = normalizeConstructionTransporterType(order?.transporterType);
        const smallTransporterCount = Number.isSafeInteger(
            Number(order?.smallTransporterCount)
        )
            ? Math.max(0, Number(order.smallTransporterCount))
            : Math.ceil(total / CONSTRUCTION_SMALL_TRANSPORTER_CAPACITY);
        const largeTransporterCount = Number.isSafeInteger(
            Number(order?.largeTransporterCount)
        )
            ? Math.max(0, Number(order.largeTransporterCount))
            : Math.ceil(total / CONSTRUCTION_LARGE_TRANSPORTER_CAPACITY);
        return {
            ...order,
            selectedLinkIndex: Number(order?.selectedLinkIndex),
            r1: Math.max(0, Math.floor(Number(order?.r1) || 0)),
            r2: Math.max(0, Math.floor(Number(order?.r2) || 0)),
            r3: Math.max(0, Math.floor(Number(order?.r3) || 0)),
            total,
            transporterType,
            smallTransporterCount,
            largeTransporterCount,
            transporterCount: transporterType === 'large'
                ? largeTransporterCount
                : smallTransporterCount,
        };
    }

    function getConstructionRunOrders(run) {
        if (Array.isArray(run?.constructionOrders) && run.constructionOrders.length > 0) {
            return run.constructionOrders
                .slice(0, MAX_CONSTRUCTION_ORDERS)
                .map(normalizeConstructionRunOrder);
        }
        return [normalizeConstructionRunOrder({
            selectedLinkIndex: Number(run?.currentLinkIndex),
            r1: Number(run?.constructionR1) || 0,
            r2: Number(run?.constructionR2) || 0,
            r3: Number(run?.constructionR3) || 0,
            total: Number(run?.constructionTotal) || 0,
            transporterType: run?.constructionTransporterType,
            smallTransporterCount: run?.constructionSmallTransporterCount,
            largeTransporterCount: run?.constructionLargeTransporterCount,
            transporterCount: Number(run?.constructionTransporterCount) || 0,
        })];
    }

    function getConstructionRunOrderIndex(run, orders = getConstructionRunOrders(run)) {
        const index = Math.max(0, Math.floor(Number(run?.constructionOrderIndex) || 0));
        return Math.min(index, Math.max(0, orders.length - 1));
    }

    function formatMillions(value) {
        const parsed = Number(value);
        if (!Number.isFinite(parsed)) return '0';
        return (parsed / 1000000).toLocaleString('fr-FR', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 6,
        });
    }

    function formatInteger(value) {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? Math.trunc(parsed).toLocaleString('fr-FR') : '0';
    }

    function parseSmallVehicleCount(value) {
        if (value === '' || value === null || value === undefined) return null;
        const parsed = Number(value);
        if (!Number.isSafeInteger(parsed) || parsed < 0) return null;
        return parsed;
    }

    function parseRepatriationCompletionDelay(value) {
        if (value === '' || value === null || value === undefined) return null;
        const parsed = Number(value);
        if (!Number.isSafeInteger(parsed) || parsed < 0 ||
            parsed > MAX_REPATRIATION_COMPLETION_DELAY_SECONDS) return null;
        return parsed;
    }

    function getRunState() {
        const stored = GM_getValue(RUN_KEY, null);
        if (!stored || typeof stored !== 'object') {
            return { profileId: 1, status: 'idle', message: '' };
        }
        return {
            ...stored,
            profileId: normalizeProfileId(stored.profileId),
        };
    }

    function getActiveRun(runId) {
        const run = getRunState();
        return run.runId === runId && run.status === 'running' ? run : null;
    }

    function updateRun(runId, patch) {
        const run = getActiveRun(runId);
        if (!run) return false;

        GM_setValue(RUN_KEY, {
            ...run,
            ...patch,
            updatedAt: Date.now(),
        });
        return true;
    }

    function refreshUi() {
        if (uiPromise) {
            void uiPromise.then((ui) => ui.refresh());
        }
    }

    function navigateToUrl(url, forceReloadWhenCurrent) {
        if (isConfiguredPage(url, window.location.href) && forceReloadWhenCurrent) {
            window.location.reload();
        } else if (!isConfiguredPage(url, window.location.href)) {
            window.location.assign(url);
        } else {
            void resumeAutomationForThisTab();
        }
    }

    function isConfiguredPage(configuredUrl, currentUrl) {
        try {
            const target = new URL(configuredUrl);
            const current = new URL(currentUrl);
            const sameBase =
                target.protocol === current.protocol &&
                target.host === current.host &&
                normalizePath(target.pathname) === normalizePath(current.pathname);
            const compatibleSearch = !target.search || target.search === current.search;
            const compatibleHash = !target.hash || target.hash === current.hash;
            return sameBase && compatibleSearch && compatibleHash;
        } catch {
            return false;
        }
    }

    function validateHttpUrl(value) {
        if (typeof value !== 'string') return null;
        try {
            const url = new URL(value.trim());
            if (url.protocol !== 'http:' && url.protocol !== 'https:') {
                return null;
            }
            return url.href;
        } catch {
            return null;
        }
    }

    function normalizePath(pathname) {
        return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    }

    async function waitForElement(selector, options) {
        if (typeof selector !== 'string' || !selector.trim()) {
            throw new Error('Sélecteur CSS manquant dans une action.');
        }

        const deadline = Date.now() + options.timeoutMs;
        while (Date.now() < deadline) {
            let element;
            try {
                element = document.querySelector(selector);
            } catch {
                throw new Error(`Sélecteur CSS invalide : ${selector}`);
            }

            const visibilityMatches = options.visible === false || (element && isElementVisible(element));
            if (element && visibilityMatches && (!options.clickable || isElementClickable(element))) {
                return element;
            }
            await delay(75);
        }

        throw new ElementNotFoundError(selector, options.timeoutMs);
    }

    function expeditionKey(part) {
        return CONFIG_KEYS[9] + ':' + window.location.origin + ':' + part;
    }

    function readExpeditionConfig() {
        const current = GM_getValue(expeditionKey('config'), null);
        if (current) return current;
        const legacy = GM_getValue(CONFIG_KEYS[9], null);
        const url = validateHttpUrl(legacy?.links?.[0]);
        return url && new URL(url).origin === window.location.origin ? legacy : null;
    }

    function templateName(value) {
        return String(value || '').normalize('NFC').replace(/\s+/g, ' ').trim();
    }

    function expeditionDropdown() {
        const trigger = document.querySelector(EXPEDITION_V2_TEMPLATE_TRIGGER_SELECTOR);
        const id = trigger?.getAttribute('rel')?.trim().replace(/^#/, '');
        return (id && document.getElementById(id)) || document.querySelector(EXPEDITION_TEMPLATE_CONTAINER + ' ul');
    }

    function readExpeditionTemplates() {
        const select = document.querySelector(EXPEDITION_TEMPLATE_SELECT);
        const models = new Map();
        const collect = nodes => {
            for (const node of nodes || []) {
                const id = String(node.value ?? node.getAttribute('data-value') ?? '').trim();
                const name = templateName(node.textContent);
                if (node.disabled || node.hidden || !id || id === '0' || !name || name === '-') continue;
                models.set(id, { id, name });
            }
        };
        collect(select?.options);
        if (!models.size) collect(expeditionDropdown()?.querySelectorAll('a[data-value]'));
        return [...models.values()];
    }

    function cacheExpeditionTemplates(models) {
        if (!models.length) return false;
        const key = expeditionKey('models');
        if (JSON.stringify(GM_getValue(key, [])) === JSON.stringify(models)) return false;
        GM_setValue(key, models);
        return true;
    }

    function resolveExpeditionTemplate(models, saved) {
        const name = saved?.name || EXPEDITION_DEFAULT_NAME;
        const named = models.filter(item => item.name === name);
        return named.find(item => item.id === saved?.id) || (named.length === 1 ? named[0] : null);
    }

    function installExpeditionTemplateDiscovery() {
        const scan = () => {
            if (cacheExpeditionTemplates(readExpeditionTemplates())) {
                void uiPromise?.then(ui => ui.onExpeditionTemplatesChanged());
            }
        };
        watchGameArea(EXPEDITION_TEMPLATE_CONTAINER + ', ' + EXPEDITION_TEMPLATE_SELECT, area => {
            scan();
            const observer = new MutationObserver(scan);
            observer.observe(area, { childList: true, subtree: true, characterData: true,
                attributes: true, attributeFilter: ['value', 'data-value', 'hidden', 'disabled', 'rel'] });
            return () => observer.disconnect();
        });
    }

    function isExpeditionTemplateCleared() {
        const select = document.querySelector(EXPEDITION_TEMPLATE_SELECT);
        const trigger = document.querySelector(EXPEDITION_V2_TEMPLATE_TRIGGER_SELECTOR);
        if (!select && !trigger) return false;
        if (select && select.value !== '0') return false;
        return !trigger || (trigger.getAttribute('data-value') === '0' &&
            templateName(trigger.textContent) === '-');
    }

    function isExpeditionTemplateSelected(model) {
        if (!model) return false;
        const select = document.querySelector(EXPEDITION_TEMPLATE_SELECT);
        const trigger = document.querySelector(EXPEDITION_V2_TEMPLATE_TRIGGER_SELECTOR);
        if (!select && !trigger) return false;
        if (select && (String(select.value) !== model.id ||
            templateName(select.selectedOptions?.[0]?.textContent) !== model.name)) return false;
        if (trigger) {
            const id = trigger.getAttribute('data-value');
            if ((id != null && id !== model.id) || templateName(trigger.textContent) !== model.name) return false;
            if (!select && !id) return false;
        }
        return true;
    }

    async function waitForExpeditionModel(run) {
        const deadline = Date.now() + ELEMENT_TIMEOUT_MS;
        let models = [];
        do {
            if (!getActiveRun(run.runId)) return null;
            models = readExpeditionTemplates();
            const model = resolveExpeditionTemplate(models, run.expeditionTemplate);
            if (model) {
                cacheExpeditionTemplates(models);
                return model;
            }
            await delay(150);
        } while (Date.now() < deadline);
        cacheExpeditionTemplates(models);
        const name = run.expeditionTemplate?.name || EXPEDITION_DEFAULT_NAME;
        throw new Error('Modèle « ' + name + ' » absent ou ambigu. Choisissez le modèle dans la configuration Expédition V2.');
    }

    async function waitForExpeditionOption(run, model) {
        const deadline = Date.now() + ELEMENT_TIMEOUT_MS;
        while (Date.now() < deadline) {
            if (!getActiveRun(run.runId)) return null;
            const options = expeditionDropdown()?.querySelectorAll('a[data-value]') || [];
            const option = [...options].find(el => el.getAttribute('data-value') === model.id &&
                templateName(el.textContent) === model.name && isElementVisible(el) && isElementClickable(el));
            if (option) return option;
            await delay(100);
        }
        throw new Error('Option « ' + model.name + ' » introuvable dans le menu de flotte.');
    }

    function expeditionSlotsNow(doc = document) {
        const slot = doc.querySelector('#slots [data-tooltip-title*="expédition" i]') ||
            doc.querySelector(EXPEDITION_SLOTS_SELECTOR);
        const text = String(slot?.innerText || slot?.textContent || '');
        if (!/expédition/i.test(text + ' ' + (slot?.getAttribute?.('data-tooltip-title') || ''))) return null;
        const match = text.match(/(\d+)\s*\/\s*(\d+)/);
        if (!match || Number(match[2]) < 1 || Number(match[1]) > Number(match[2])) return null;
        return { used: Number(match[1]), maximum: Number(match[2]), remaining: Number(match[2]) - Number(match[1]) };
    }

    async function readExpeditionDocument(events, timeoutMs) {
        const player = planMeta('player-id');
        const planet = planMeta('planet-id');
        if (!player || !planet || timeoutMs <= 0) return null;
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), timeoutMs);
        let doc;
        try {
            // Lecture seule, sans changement de planète ni navigation dans l'onglet.
            const url = new URL(events
                ? '/game/index.php?page=componentOnly&component=eventList&ajax=1'
                : '/game/index.php?page=ingame&component=fleetdispatch', window.location.origin);
            const response = await fetch(url.href, {
                mode: 'same-origin', credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
            });
            if (!response.ok) return null;
            doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        } catch {
            return null;
        } finally {
            window.clearTimeout(timer);
        }
        const remotePlayer = doc.querySelector('meta[name="ogame-player-id"]')?.content;
        const remotePlanet = doc.querySelector('meta[name="ogame-planet-id"]')?.content;
        // La liste d'événements est un fragment sans les balises meta de Flotte.
        if (!events && (!remotePlayer || !remotePlanet)) return null;
        if ((remotePlayer && remotePlayer !== player) || (remotePlanet && remotePlanet !== planet) ||
            planMeta('player-id') !== player || planMeta('planet-id') !== planet) {
            throw new Error('Expédition V2 : compte ou planète modifiés. Vérifiez le départ.');
        }
        return doc;
    }

    async function readExpeditionFleetPage(timeoutMs = 3000) {
        const doc = await readExpeditionDocument(false, timeoutMs);
        return doc && expeditionSlotsNow(doc);
    }

    function expeditionRoute() {
        const origin = planCoordinates(planMeta('planet-coordinates'));
        const galaxy = document.querySelector('#galaxy_input, #galaxyHeader input[name="galaxy"]')?.value;
        const system = document.querySelector('#system_input, #galaxyHeader input[name="system"]')?.value;
        const target = planCoordinates([galaxy, system, 16].join(':'));
        return origin && target ? origin + '>' + target : null;
    }

    async function readExpeditionDepartures(route, timeoutMs) {
        const doc = await readExpeditionDocument(true, timeoutMs);
        if (!doc || route !== expeditionRoute()) return null;
        const rows = doc.querySelectorAll('.eventFleet');
        if (!rows.length && !doc.querySelector('#eventTable')) return null;
        const ids = new Set();
        for (const row of rows) {
            if (row.getAttribute('data-mission-type') !== '15' ||
                row.getAttribute('data-return-flight') !== 'false') continue;
            const origin = planCoordinates(row.querySelector('.coordsOrigin')?.textContent);
            const target = planCoordinates(row.querySelector('.destCoords')?.textContent);
            if (!origin || !target || !/^eventRow-\d+$/.test(row.id)) return null;
            if (origin + '>' + target === route) ids.add(row.id);
        }
        return [...ids];
    }

    function expeditionSnapshot(noticeNodes, replacements) {
        const slots = expeditionSlotsNow();
        const total = document.querySelector(LIFEFORM_SLOT_USED_SELECTOR);
        const value = String(total?.innerText || total?.textContent || '').trim();
        const fleetUsed = /^\d+$/.test(value) ? Number(value) : null;
        const notices = document.querySelectorAll?.(
            '#galaxyContent .success, #galaxyContent .error, #fleetstatus, #galaxyMessages, #galaxy_messages, ' +
            '#notifyContent, #notification, .ui-dialog-content, .message.success, .message.error, [role="alert"], [role="status"]'
        ) || [];
        const messages = [];
        for (const el of notices) {
            const visible = isElementVisible(el);
            const message = templateName(visible ? el.innerText : el.textContent);
            if (!message) continue;
            if (visible) messages.push(message);
            if (!noticeNodes || (replacements && !visible)) continue;
            const content = el.firstChild?.nodeType === 3 ? el.firstChild : el;
            const previous = noticeNodes.get(el);
            if (replacements && (previous?.message !== message || previous.content !== content)) {
                replacements.push(message);
            }
            noticeNodes.set(el, { message, content });
        }
        return { slots, fleetUsed, messages };
    }

    async function checkExpeditionProgress(run, increased, check) {
        const before = run.expeditionReceipt;
        const remaining = () => Math.min(1800, before.deadline - Date.now());
        const slots = before.slots ? await readExpeditionFleetPage(remaining()) : null;
        // Une expédition peut rentrer pendant que la suivante part : le total reste
        // identique. Seul un nouveau trajet aller de la même origine vers la même
        // position 16 peut alors confirmer le clic en l'absence de notification.
        if (!increased(slots) && before.departures && check <= 2 && remaining() > 0 &&
            getActiveRun(run.runId)?.expeditionReceipt?.deadline === before.deadline) {
            const { route, ids } = before.departures;
            const current = await readExpeditionDepartures(route, remaining());
            if (current?.filter(id => !ids.includes(id)).length === 1) return { departed: true };
        }
        return { slots };
    }

    async function waitForExpeditionReceipt(run, noticeNodes) {
        const before = run.expeditionReceipt;
        let previous = before?.messages || [];
        let fleetAcknowledged = false;
        const checkTimes = [900, 3500, 5550];
        let checks = 0;
        let reading = null;
        let verified = null;
        const increased = slots => before.slots && slots?.maximum === before.slots.maximum &&
            slots.used === before.slots.used + 1;
        while (before && getActiveRun(run.runId)) {
            if (hasExpeditionV2StopText()) return 'limit';
            const fresh = [];
            const now = expeditionSnapshot(noticeNodes, fresh);
            // Après rechargement, les nœuds sont tous nouveaux : comparer uniquement
            // le texte au dernier état enregistré, sans valider un ancien message.
            if (!noticeNodes) fresh.push(...now.messages.filter(msg => !previous.includes(msg)));
            previous = now.messages;
            if (fresh.some(msg => /impossible|insuffisant|aucun (?:slot|vaisseau)|pas assez|échec|erreur|refusé/i.test(msg))) {
                throw new Error('Expédition V2 : envoi refusé par OGame. Vérifiez la flotte et les ressources.');
            }
            if (increased(now.slots)) return { slots: now.slots };
            if (increased(verified)) return { slots: verified };
            if (fresh.some(msg => /expédition (?:a (?:bien )?été |est )?(?:lancée|envoyée|en route)/iu.test(msg))) {
                return { slots: null };
            }
            // Un slot de flotte générique peut aussi être pris par une autre mission.
            if (fresh.some(msg => FLEET_SENT_MESSAGE.test(msg))) fleetAcknowledged = true;
            if ((!before.slots || before.galaxyHasExpeditionSlots === false) &&
                fleetAcknowledged && Number.isInteger(before.fleetUsed) &&
                now.fleetUsed === before.fleetUsed + 1) {
                return { slots: null };
            }
            if (!Number.isFinite(before.deadline) || Date.now() >= before.deadline) break;
            // Une notification peut être brève ou identique à la précédente. Si Galaxie
            // reste muette, relire le compteur dédié, sans jamais rejouer l'envoi.
            const elapsed = Date.now() - (before.deadline - ELEMENT_TIMEOUT_MS);
            if (!reading && (before.slots || before.departures) &&
                checks < checkTimes.length && elapsed >= checkTimes[checks]) {
                checks++;
                // Continuer à lire Galaxie pendant la requête : une alerte peut disparaître
                // avant le retour de Flotte. Ne jamais lancer deux lectures simultanées.
                reading = checkExpeditionProgress(run, increased, checks)
                    .catch(error => ({ error }));
            }
            const tick = delay(Math.min(150, Math.max(1, before.deadline - Date.now())));
            const response = await (reading ? Promise.race([reading, tick]) : tick);
            if (response) {
                reading = null;
                if (response.error) throw response.error;
                verified = response.slots || verified;
                if (response.departed) return { slots: null };
            }
        }
        if (!getActiveRun(run.runId)) return null;
        const detail = !before?.slots ? 'Compteur d’expéditions introuvable.' :
            !verified ? 'Confirmation Flotte indisponible.' :
                `Créneaux : ${before.slots.used} → ${verified.used}/${verified.maximum}.`;
        throw new Error(`Expédition V2 : envoi non confirmé (n° ${run.expeditionAttempts}). ${detail} Vérifiez les mouvements avant de relancer.`);
    }

    async function readExpeditionSlots(timeoutMs) {
        const deadline = Date.now() + timeoutMs;

        while (Date.now() < deadline) {
            const element = document.querySelector(EXPEDITION_SLOTS_SELECTOR);
            const text = element ? String(element.innerText || element.textContent || '') : '';
            const match = text.match(/(\d+)\s*\/\s*(\d+)/);

            if (match) {
                const used = Number(match[1]);
                const maximum = Number(match[2]);
                if (
                    Number.isInteger(used) &&
                    Number.isInteger(maximum) &&
                    maximum > 0 &&
                    used >= 0 &&
                    used <= maximum
                ) {
                    return {
                        used,
                        maximum,
                        remaining: maximum - used,
                    };
                }
            }

            await delay(75);
        }

        throw new Error(
            `Impossible de lire les créneaux d’expédition dans ${EXPEDITION_SLOTS_SELECTOR} après ${timeoutMs} ms.`
        );
    }

    function readFleetSlotsNow() {
        const element = document.querySelector(ATTACK_FLEET_SLOTS_SELECTOR);
        const match = String(element?.innerText || element?.textContent || '').match(/(\d+)\s*\/\s*(\d+)/);
        if (!match) return null;
        const used = Number(match[1]);
        const maximum = Number(match[2]);
        return Number.isSafeInteger(used) && Number.isSafeInteger(maximum) && maximum > 0 && used <= maximum
            ? { used, maximum, remaining: maximum - used } : null;
    }

    async function readAttackFleetSlots(timeoutMs) {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
            const slots = readFleetSlotsNow();
            if (slots) return slots;
            await delay(75);
        }
        throw new Error(
            `Impossible de lire les slots de flotte dans ${ATTACK_FLEET_SLOTS_SELECTOR} après ${timeoutMs} ms.`
        );
    }

    async function readLifeformSlots(timeoutMs) {
        const deadline = Date.now() + timeoutMs;

        while (Date.now() < deadline) {
            const usedElement = document.querySelector(LIFEFORM_SLOT_USED_SELECTOR);
            const valueElement = document.querySelector(LIFEFORM_SLOT_VALUE_SELECTOR);
            const usedText = usedElement
                ? String(usedElement.innerText || usedElement.textContent || '').trim()
                : '';
            const valueText = valueElement
                ? String(valueElement.innerText || valueElement.textContent || '').trim()
                : '';
            const used = Number(usedText);
            const maximum = Number(valueText);

            if (
                /^\d+$/.test(usedText) &&
                /^\d+$/.test(valueText) &&
                Number.isSafeInteger(used) &&
                Number.isSafeInteger(maximum) &&
                maximum > 0 &&
                used >= 0 &&
                used <= maximum
            ) {
                return { used, maximum };
            }

            await delay(75);
        }

        throw new Error(
            `Impossible de lire ${LIFEFORM_SLOT_USED_SELECTOR} et ` +
            `${LIFEFORM_SLOT_VALUE_SELECTOR} après ${timeoutMs} ms.`
        );
    }

    function readNonNegativeIntegerInput(input, label) {
        const rawValue = String(input?.value ?? '').trim();
        if (!rawValue) return 0;
        const digits = rawValue.replace(/[^\d]/g, '');
        if (!digits) {
            throw new Error(`Impossible de lire la valeur actuelle de ${label}.`);
        }
        const value = Number(digits);
        if (!Number.isSafeInteger(value) || value < 0) {
            throw new Error(`La valeur actuelle de ${label} est invalide : ${rawValue}.`);
        }
        return value;
    }

    function setFormControlValue(element, value) {
        const prototype = Object.getPrototypeOf(element);
        const descriptor = prototype && Object.getOwnPropertyDescriptor(prototype, 'value');

        element.focus();
        if (descriptor?.set) {
            descriptor.set.call(element, value);
        } else {
            element.value = value;
        }

        try {
            element.dispatchEvent(
                new InputEvent('input', {
                    bubbles: true,
                    inputType: 'insertText',
                    data: value,
                })
            );
        } catch {
            element.dispatchEvent(new Event('input', { bubbles: true }));
        }
        element.dispatchEvent(
            new KeyboardEvent('keyup', {
                bubbles: true,
                key: value.slice(-1) || '0',
            })
        );
        element.dispatchEvent(new Event('change', { bubbles: true }));
        element.blur();
    }

    function isElementVisible(element) {
        const style = window.getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return (
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            Number(style.opacity) !== 0 &&
            rect.width > 0 &&
            rect.height > 0
        );
    }

    function isElementClickable(element) {
        return (
            !element.disabled &&
            element.getAttribute('aria-disabled') !== 'true' &&
            window.getComputedStyle(element).pointerEvents !== 'none'
        );
    }

    async function waitUntilPageUsable(timeoutMs) {
        const startedAt = Date.now();
        const deadline = startedAt + timeoutMs;

        await waitForDocumentReady();

        // Les polices ne doivent pas bloquer l'automatisation sur les pages qui
        // chargent ou modifient continuellement des ressources en arrière-plan.
        if (document.fonts?.ready) {
            await Promise.race([
                Promise.resolve(document.fonts.ready).catch(() => undefined),
                delay(Math.min(750, Math.max(0, deadline - Date.now()))),
            ]);
        }

        await nextAnimationFrame();
        await nextAnimationFrame();

        return {
            timedOut: Date.now() >= deadline,
            elapsedMs: Date.now() - startedAt,
        };
    }

    function waitForWindowLoad(deadline) {
        if (document.readyState === 'complete') return Promise.resolve();
        return waitForEventOrDeadline(window, 'load', deadline);
    }

    function waitForEventOrDeadline(target, eventName, deadline) {
        return new Promise((resolve) => {
            const remainingMs = Math.max(0, deadline - Date.now());
            let timerId;
            const finish = () => {
                target.removeEventListener(eventName, finish);
                window.clearTimeout(timerId);
                resolve();
            };
            target.addEventListener(eventName, finish, { once: true });
            timerId = window.setTimeout(finish, remainingMs);
        });
    }

    // Retourne true uniquement pour une navigation. Une transition AJAX
    // peut se poursuivre dès que le contrôle de l’étape suivante est visible.
    function waitForPageExit(timeoutMs, nextSelector = '') {
        return new Promise(resolve => {
            let timerId, checkId;
            const ready = () => {
                const el = document.querySelector(nextSelector);
                return el && isElementVisible(el) && isElementClickable(el) ? el : null;
            };
            const previous = nextSelector ? ready() : null;
            const finish = didExit => {
                window.removeEventListener('pagehide', onExit);
                window.removeEventListener('beforeunload', onExit);
                window.clearTimeout(timerId);
                window.clearTimeout(checkId);
                resolve(didExit);
            };
            const check = () => {
                const next = ready();
                if (next && next !== previous) finish(false);
                else checkId = window.setTimeout(check, 80);
            };
            const onExit = () => finish(true);
            window.addEventListener('pagehide', onExit, { once: true });
            window.addEventListener('beforeunload', onExit, { once: true });
            timerId = window.setTimeout(() => finish(false), timeoutMs);
            if (nextSelector) checkId = window.setTimeout(check, 40);
        });
    }

    function waitForDocumentReady() {
        if (document.readyState !== 'loading') return Promise.resolve();
        return new Promise((resolve) => {
            document.addEventListener('DOMContentLoaded', resolve, { once: true });
        });
    }

    function delay(milliseconds) {
        return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
    }

    function getSecureRandomIndex(itemCount) {
        const count = Math.floor(Number(itemCount));
        if (!Number.isFinite(count) || count < 1) {
            throw new Error('Impossible de choisir un lien dans une liste vide.');
        }

        if (globalThis.crypto?.getRandomValues) {
            const range = 0x100000000;
            const unbiasedLimit = range - (range % count);
            const values = new Uint32Array(1);
            let value;
            do {
                globalThis.crypto.getRandomValues(values);
                value = values[0];
            } while (value >= unbiasedLimit);
            return value % count;
        }

        return Math.floor(Math.random() * count);
    }

    function getSecureRandomFraction() {
        if (globalThis.crypto?.getRandomValues) {
            const values = new Uint32Array(1);
            globalThis.crypto.getRandomValues(values);
            return values[0] / 0x100000000;
        }
        return Math.random();
    }

    function getRandomDelayMs(minimumMs, maximumMs) {
        const minimum = scaleActionDelayMs(minimumMs);
        const maximum = Math.max(minimum, scaleActionDelayMs(maximumMs));
        return Math.round(minimum + getSecureRandomFraction() * (maximum - minimum));
    }

    function getExactRandomDelayMs(minimumMs, maximumMs) {
        const minimum = Math.max(0, Math.round(Number(minimumMs) || 0));
        const maximum = Math.max(minimum, Math.round(Number(maximumMs) || 0));
        return Math.round(minimum + getSecureRandomFraction() * (maximum - minimum));
    }

    function scaleActionDelayMs(delayMs) {
        return Math.max(0, Math.round((Number(delayMs) || 0) * ACTION_DELAY_FACTOR));
    }

    function nextAnimationFrame() {
        return new Promise((resolve) => window.requestAnimationFrame(resolve));
    }

    function createRunId() {
        if (typeof globalThis.crypto?.randomUUID === 'function') {
            return globalThis.crypto.randomUUID();
        }
        return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }

    function getTabData() {
        return new Promise((resolve) => {
            GM_getTab((tab) => resolve(tab && typeof tab === 'object' ? tab : {}));
        });
    }

    async function getThisTabRunId() {
        const tab = await getTabData();
        return tab[TAB_RUN_ID_KEY] || '';
    }

    async function setThisTabRunId(runId) {
        const tab = await getTabData();
        tab[TAB_RUN_ID_KEY] = runId;
        await saveTabData(tab);
    }

    async function clearThisTabRunId(runId) {
        const tab = await getTabData();
        if (!runId || tab[TAB_RUN_ID_KEY] === runId) {
            delete tab[TAB_RUN_ID_KEY];
            await saveTabData(tab);
        }
    }

    function saveTabData(tab) {
        return new Promise((resolve, reject) => {
            let settled = false;
            const finish = () => {
                if (settled) return;
                settled = true;
                resolve();
            };

            try {
                GM_saveTab(tab, finish);
                // Compatibilité avec les versions où le callback optionnel
                // n'est pas invoqué bien que l'enregistrement soit effectué.
                window.setTimeout(finish, 50);
            } catch (error) {
                reject(error);
            }
        });
    }
})();
