const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = readFileSync(path.join(__dirname, '../outputs/projet-secret.user.js'), 'utf8');
const runKey = 'secretMultiLinkRun';
const sequenceKey = 'secretMultiLinkActionSequence';
const url = 'https://example.test/game';
const code = source.replace('void boot().catch(showStartupError);', `
    globalThis.api = {
        executeStep, stopAutomation, failRun, startActionSequence, finishCurrentLink,
        resumeConstructionAutomation, resumeLifeformAutomation, resumeRepatriationAutomation,
        buildingUpgradeCost, planConstructionTour, parseBuildingBudget, startConstructionAutomation,
        parseEmpirePlanets, readPlanEmpire, captureLifeformLevels, planMillions, planUrlCoordinates,
        optimizeHiding, hideLevelPrices, applyHideDiscounts, loadHideSnapshot, hideConflict,
        fcNumber, fcValidate, fcIdentity, fcFleetPage, fcCheckFlight, fcMission, fcWait, fcTrip,
        resumeExpeditionV2Automation, hasExpeditionV2StopText, readLifeformSlots,
        readExpeditionTemplates, resolveExpeditionTemplate, isExpeditionTemplateSelected,
        cacheExpeditionTemplates, expeditionKey, expeditionSnapshot, waitForPageExit,
        attachAttackReportControls,
        getGhostTargetMs, formatGhostDateTimeWithJapan, parseGhostReturnTimeMs,
        calculateGhostCoordinateSuggestion, startGhostAutomation, resumeGhostAutomation,
        getStoredConfig, saveConfig, parseGhostSettings, ghostDistance, ghostOrigin, nextGhostSystem,
        isGhostReturnWithinTolerance, waitForGhostFlight, formatGhostDebugProgress, calculateGhostFlightSeconds,
        mockGhostControls(applySpeed) {
            setOgameFleetSpeedPercent = applySpeed;
            setFormControlValue = (field, value) => { field.value = value; };
        },
        japanMs: value => ghostWallDateTimeToTimestamp(value, GHOST_JAPAN_TIME_ZONE),
        setup(h) {
            ensureUi = async () => ({ refresh() {} });
            refreshUi = () => {};
            navigateToUrl = (url) => h.navigations.push(url);
            waitUntilPageUsable = async () => ({ timedOut: false });
            waitForPageExit = () => new Promise(() => {});
            waitForElement = async selector => h.button(selector);
            delay = async ms => { h.now += ms; h.delays.push(ms); await h.onDelay?.(ms); };
        },
    };
    return;
`);

function node(innerText = '', children = []) {
    return {
        innerText, textContent: innerText, children, getAttribute: () => null,
        getBoundingClientRect: () => ({ width: 80, height: 24 }),
    };
}

function harness(profileId, phase, extra = {}) {
    const storage = new Map([
        [runKey, { runId: 'test', profileId, status: 'running', currentLinkIndex: 0, phase, ...extra }],
        ['secretMultiLinkConfig', { links: [url], repeat: true }],
        ['secretConstructionConfig', { constructionLoadingUrl: url, namedLinks: [{ name: 'P1', url }] }],
        ...['secretLifeformConfig', 'secretRepatriationConfig', 'secretGhostConfig',
            'secretExpeditionV2Config'].map(key => [key, { links: [url] }]),
    ]);
    const h = {
        storage, clicks: [], navigations: [], delays: [], now: Date.UTC(2027, 9, 30, 22, 30),
        get run() { return storage.get(runKey); },
        button(selector) {
            return {
                ...node(), scrollIntoView() {}, isConnected: true,
                click() {
                    h.clicks.push(selector);
                    if (h.clicks.length > 15) throw new Error('Unexpected loop');
                    h.onClick?.(selector);
                },
            };
        },
    };
    let tab = {};
    const sandbox = {
        MutationObserver: class {
            constructor(cb) { h.observer = this; this.notify = cb; }
            observe(target, options) { this.target = target; this.options = options; }
            disconnect() { this.target = null; }
        },
        NodeFilter: { SHOW_TEXT: 4 },
        AbortController,
        DOMParser: class {
            parseFromString(html, type) { return h.parseDocument(html, type); }
        },
        fetch: (...args) => h.fetch(...args),
        unsafeWindow: {},
        URL, Date: class extends Date { static now() { return h.now; } },
        window: {
            location: new URL(url), setTimeout: fn => fn(),
            clearTimeout() {},
            getComputedStyle: el => ({ display: 'block', visibility: 'visible', opacity: '1', ...el.style }),
        },
        document: { body: node(), querySelector: selector => h.query?.(selector) ?? null },
        console: { info() {}, error() {}, warn() {} },
        GM_getValue: (key, fallback) => storage.has(key) ? structuredClone(storage.get(key)) : fallback,
        GM_setValue: (key, value) => storage.set(key, structuredClone(value)),
        GM_deleteValue: key => storage.delete(key),
        GM_getTab: cb => cb(structuredClone(tab)),
        GM_saveTab: (value, cb) => { tab = value; cb(); },
    };
    vm.runInNewContext(code, sandbox);
    h.api = sandbox.api;
    h.window = sandbox.window;
    h.document = sandbox.document;
    h.game = sandbox.unsafeWindow;
    h.api.setup(h);
    return h;
}

test('cancellation between both Ressources clicks also suppresses late failures', async () => {
    const h = harness(1, 'run-steps', { nextStepIndex: 3 });
    h.onDelay = () => h.clicks.length && h.api.stopAutomation('Annulé');
    await h.api.executeStep('test', 3, {
        type: 'click', selector: '#sendFleet', clickCount: 2, clickIntervalMs: 500, waitAfter: 'page',
    });
    await h.api.failRun('test', 'late timeout');
    assert.deepEqual(h.clicks, ['#sendFleet']);
    assert.equal(h.run.status, 'stopped');
});

test('Ressources repeats when run alone through Exécuter', async () => {
    const h = harness(1);
    h.storage.delete(runKey);
    assert.equal(await h.api.startActionSequence([1]), true);
    await h.api.finishCurrentLink(h.run.runId);
    assert.equal(h.run.status, 'running');
    assert.equal(h.run.cycleNumber, 2);
    assert.deepEqual(h.navigations, [url, url]);
});

test('repeat does not block the next action in a queue', async () => {
    const h = harness(1);
    h.storage.delete(runKey);
    await h.api.startActionSequence([1, 11]);
    await h.api.finishCurrentLink(h.run.runId);
    assert.equal(h.run.profileId, 11);
    assert.equal(h.storage.get(sequenceKey).index, 1);
});

test('Rappatriement resumes only the remaining seconds, including legacy runs', async () => {
    for (const remaining of [10000, 0]) {
        const h = harness(11, 'repatriation-completion-delay', { repatriationPendingDelayMs: 300000 });
        h.run.updatedAt = h.now - 300000 + remaining;
        await h.api.resumeRepatriationAutomation('test');
        assert.deepEqual(h.delays, remaining ? [remaining] : []);
        assert.equal(h.run.status, 'completed');
    }
});

test('a second reload cannot extend the saved deadline', async () => {
    const h = harness(11, 'repatriation-completion-delay', { repatriationPendingDelayMs: 300000 });
    h.run.repatriationDelayUntil = h.now + 4000;
    h.run.updatedAt = h.now;
    await h.api.resumeRepatriationAutomation('test');
    assert.deepEqual(h.delays, [4000]);
});

test('Expédition V2 ignores a hidden old warning and stops on a visible warning', async () => {
    const h = expeditionPage('expedition-v2-expeditions');
    const msg = 'Trop d’expéditions simultanées';
    h.document.body.textContent = msg;
    assert.equal(h.api.hasExpeditionV2StopText(), false);
    const toast = node(msg);
    toast.style = { opacity: '0' };
    h.document.body = node(msg, [toast]);
    assert.equal(h.api.hasExpeditionV2StopText(), false);
    h.onClick = () => { toast.style.opacity = '1'; };
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.clicks.length, 1);
    assert.equal(h.run.status, 'completed');
    assert.equal(h.run.expeditionV2LaunchCount, 0);
});

test('Forme de vie makes no click if already full; stops after three stalled rounds', async () => {
    for (const [used, status, clicks] of [[25, 'completed', 0], [22, 'error', 6]]) {
        const h = harness(4, 'lifeform-open-link', { lifeformDirection: 'next', lifeformLoopNumber: 1 });
        h.query = selector => node(selector.endsWith('#slotUsed') ? String(used) : '25');
        await h.api.resumeLifeformAutomation('test');
        assert.equal(h.run.status, status);
        assert.equal(h.clicks.length, clicks);
        if (clicks) assert.match(h.run.message, /aucune progression/);
    }
});

test('Forme de vie ignores placeholders and resets the stalled counter after progress', async () => {
    const h = harness(4, 'lifeform-open-link', { lifeformDirection: 'prev', lifeformLoopNumber: 1 });
    h.query = () => node('—');
    await assert.rejects(h.api.readLifeformSlots(100), /Impossible de lire/);
    const series = [22, 22, 22, 24, 24, 25];
    h.query = selector => node(selector.endsWith('#slotUsed') ? String(series.shift()) : '25');
    await h.api.resumeLifeformAutomation('test');
    assert.equal(h.run.status, 'completed');
    assert.equal(h.clicks.length, 10);
});

function fleetCenterFixture() {
    const h = harness(13);
    const plan = {
        coords: { galaxy: 6, system: 115, position: 5 }, ships: { transporterSmall: 1135 },
        type: 1, mission: 1, speed: 10, cargo: { metal: 50, crystal: 0, deuterium: 0 },
    };
    const fields = { ...plan.coords, ...plan.cargo, type: plan.type };
    const send = { ...node(), isConnected: true, ownerDocument: { defaultView: h.window },
        getClientRects: () => [{}], matches: () => false, classList: { contains: () => true } };
    const doc = {
        location: new URL(url + '?component=fleetdispatch'),
        querySelector(selector) {
            if (selector === '#sendFleet') return send;
            if (selector.startsWith('#fleet1 input') && selector.includes('transporterSmall')) return { value: '1.135' };
            if (selector.startsWith('#fleet2 #')) return { value: String(fields[selector.slice(9)]) };
            if (selector.startsWith('#missions')) return { dataset: { mission: '1' } };
            return null;
        },
        querySelectorAll() { return [{ value: '1' }]; },
    };
    const dispatcher = { mission: 1, realSpeedPercent: 10 };
    return { h, doc, fields, plan, dispatcher, send };
}

test('Fleet Center only validates matching native fleet, destination, cargo, speed and mission', () => {
    const { h, doc, fields, plan, dispatcher, send } = fleetCenterFixture();
    const check = () => h.api.fcCheckFlight(doc, dispatcher, plan);
    assert.equal(check(), send);
    for (const key of ['galaxy', 'position', 'system', 'type', 'metal', 'crystal', 'deuterium']) {
        fields[key]++;
        assert.throws(check);
        fields[key]--;
    }
    dispatcher.mission = 3;
    assert.throws(check, /Mission/);
    dispatcher.mission = 1;
    dispatcher.realSpeedPercent = 8;
    assert.throws(check, /Vitesse/);
    dispatcher.realSpeedPercent = 10;
    plan.ships.transporterSmall++;
    assert.throws(check, /Quantité/);
});

test('Fleet Center blocks invalid forms and foreign frames before dispatch', () => {
    const { h, doc, plan } = fleetCenterFixture();
    assert.equal(h.api.fcFleetPage(doc), true);
    doc.location = new URL('https://another.test/game?component=fleetdispatch');
    assert.equal(h.api.fcFleetPage(doc), false);
    assert.equal(h.api.fcNumber('1 135', 'PT'), 1135);
    for (const raw of ['-2', '1.1', 'NaN', '9e9']) assert.throws(() => h.api.fcNumber(raw, 'PT'));
    assert.equal(h.api.fcValidate(plan), plan);
    for (const patch of [{ type: 2 }, { mission: 15 }, { ships: {} }, { coords: {} }, { speed: 11 }]) {
        assert.throws(() => h.api.fcValidate({ ...plan, ...patch }));
    }
});

test('Fleet Center waits for a frame only while the current panel is open', async () => {
    const { h } = fleetCenterFixture();
    await assert.rejects(h.api.fcWait(() => null, () => true, 'Cadre indisponible', 200), /Cadre indisponible/);
    await assert.rejects(h.api.fcWait(() => true, () => false, 'timeout'), /interrompue/);
});

test('resource simulation weights deuterium more than metal and admits just one batch per category', () => {
    const { optimizeHiding } = harness(7).api;
    const techs = [111, 108].map(id => ({ id, level: 0, rate: 0 }));
    const stock = [1000n, 400n, 600n];
    const plan = optimizeHiding(techs, stock, 5);
    assert.equal(plan.score, 2600n);
    assert.equal(plan.choices.length, 1);
    assert.equal(plan.choices[0].id, 108);
    assert.deepEqual([...plan.remaining], [1000n, 0n, 0n]);
    assert.equal(optimizeHiding(techs, stock, 5, [5n, 1n, 1n]).choices[0].id, 111);
    assert.equal(optimizeHiding(techs, [0n, 0n, 1600n], 5).choices.length, 0);
    assert.throws(() => optimizeHiding(techs, stock, 6));
});

test('resource simulation accounts for the next levels, local bonuses and blocked queues', () => {
    const { optimizeHiding, hideLevelPrices, applyHideDiscounts } = harness(7).api;
    const items = [31, 113].map(id => ({ id, rate: 0, level: 0 }));
    const stock = [10000n, 50000n, 50000n];
    const plan = optimizeHiding(items, stock, 5);
    assert.equal(plan.choices.length, 1);
    assert.equal(plan.choices[0].steps, 5);
    assert.deepEqual([...plan.cost], [0n, 24800n, 12400n]);
    assert.deepEqual([...hideLevelPrices({id: 124, level: 2, rate: 0}, 1)[0]], [12300n, 24500n, 12300n]);
    const lf = [{ id: 12103, category: 'lifeBuildings', level: 20 },
        { id: 12108, category: 'lifeBuildings', level: 10 },
        { id: 11201, category: 'lifeScience', level: 0, rate: 0 }];
    applyHideDiscounts(lf);
    assert.equal(lf[0].rate, 1000);
    assert.equal(lf[2].rate, 500);
    assert.deepEqual([...hideLevelPrices(lf[2], 1)[0]], [4750n, 2375n, 475n]);
});

test('pruned search matches exhaustive enumeration on shared stocks for four queues', () => {
    const { optimizeHiding, hideLevelPrices } = harness(7).api;
    const groups = [[1, 2], [108, 113], [11101, 11102], [11201, 11202]];
    const items = groups.flat().map(id => ({ id, level: id < 100 ? 9 : id === 11101 ? 15 : 0, rate: 0 }));
    const candidates = groups.map(ids => [[0n, 0n, 0n], ...ids.flatMap(id => {
        const [a,b] = hideLevelPrices(items.find(x => x.id === id), 2);
        return [a, a.map((n, i) => n + b[i])];
    })]);
    for (let k = 1n; k <= 20n; k++) {
        const stock = [k * 1800n, k * 1400n, k * 500n];
        let best = 0n;
        for (const a of candidates[0]) for (const b of candidates[1])
        for (const c of candidates[2]) for (const d of candidates[3]) {
            const cost = stock.map((_, i) => a[i] + b[i] + c[i] + d[i]);
            if (cost.some((n,i) => n > stock[i])) continue;
            const score = cost[0] + 2n * cost[1] + 3n * cost[2];
            if (score > best) best = score;
        }
        assert.equal(optimizeHiding(items, stock, 2).score, best);
    }
});

test('Construction prices each new level separately, never the current level', () => {
    const { buildingUpgradeCost: price } = harness(7).api;
    assert.deepEqual([...price('metal', 0, 5).total], [790n, 195n, 0n]);
    assert.deepEqual([...price('metal', 16, 17).total], [39410n, 9852n, 0n]);
    const mine = price('metal', 70, 75);
    assert.deepEqual(Array.from(mine.levels, row => row.level), [71, 72, 73, 74, 75]);
    assert.deepEqual([...mine.total], [1677651914996936n, 419412978749232n, 0n]);
    assert.deepEqual([...price('fusion', 0, 2).total], [2520n, 1008n, 504n]);
    assert.deepEqual([...price('crystal', 1, 2).total], [76n, 38n, 0n]);
    assert.deepEqual([...price('nanite', 2, 2).total], [0n, 0n, 0n]);
    assert.throws(() => price('metal', 45, 44));
    assert.throws(() => price('metal', 1, 1.5));
    assert.throws(() => price('metal', 0, 151));
    assert.throws(() => price('unknown', 0, 1));
});

test('Construction budget in millions keeps units exact and rejects invalid inputs', () => {
    const { parseBuildingBudget: parse } = harness(7).api;
    assert.equal(parse('0'), 0n);
    assert.equal(parse('3,3'), 3300000n);
    assert.equal(parse('0.000001'), 1n);
    for (const input of ['1.0000001', '-2', '', '1e3', 'NaN']) assert.equal(parse(input), null);
});

test('Construction funds one complete batch per destination in order without double-spending', () => {
    const { planConstructionTour: plan } = harness(7).api;
    const config = { largeTransporterCapacity: 1000, smallTransporterCapacity: 100,
        namedLinks: ['A', 'B', 'C', 'D'].map(name => ({ name, url: url + '?p=' + name })) };
    const targets = [8, 5, 1, 0].map((target, selectedLinkIndex) => ({ selectedLinkIndex, current: 0, target }));
    const funds = [850n, 210n, 0n];
    const result = plan('metal', targets, funds, config, 'large');
    assert.deepEqual(Array.from(result.rows, r => r.status), ['ready', 'short', 'ready', 'done']);
    assert.equal(result.rows[0].end, 5);
    assert.ok(result.total[0] > result.requested[0]);
    assert.deepEqual([...result.requested], [1640n, 405n, 0n]);
    assert.deepEqual([...result.allocated], funds);
    assert.deepEqual([...result.remaining], [0n, 0n, 0n]);
    assert.deepEqual(Array.from(result.orders, r => [r.selectedLinkIndex, r.r1, r.r2]), [[0, 790, 195], [2, 60, 15]]);
    assert.equal(result.ships, 2n);
    assert.equal(plan('metal', targets, funds, config, 'small').ships, 11n);
    assert.equal(plan('metal', targets, null, config, 'small').orders.length, 0);
    assert.throws(() => plan('metal', [targets[0], targets[0]], funds, config, 'small'));
    const huge = [{ selectedLinkIndex: 0, current: 80, target: 85 }];
    assert.equal(plan('crystal', huge, funds, config, 'large').rows[0].status, 'overflow');
});

test('planned transport retains the correct destination and stops if the game changes the load', async () => {
    const h = harness(7);
    const config = h.api.getStoredConfig(7);
    const { orders } = h.api.planConstructionTour('metal',
        [{ selectedLinkIndex: 0, current: 0, target: 8 }], [790n, 195n, 0n], config, 'large');
    await h.api.startConstructionAutomation({ planned: true, orders });
    assert.equal(h.run.constructionSourceUrl, url);
    assert.equal(h.run.constructionOrders[0].destinationUrl, url);
    assert.equal(h.run.constructionOrders[0].r1, 790);
    assert.equal(h.run.constructionOrders[0].transporterCount, 1);
    h.run.phase = 'construction-send';
    h.query = selector => selector === '#metal' ? { value: '789' } : null;
    await h.api.resumeConstructionAutomation(h.run.runId);
    assert.equal(h.run.status, 'error');
    assert.match(h.run.message, /quantité modifiée/);
    assert.deepEqual(h.clicks, []);
});

test('Empire parses exact stocks, identifiers and ship counts; ignores moons and never executes scripts', () => {
    const { parseEmpirePlanets: parse, planMillions, planUrlCoordinates } = harness(7).api;
    const planet = { type: 1, id: 18, coordinates: '[6:109:15]', 1: '70', 202: 0, 203: '10',
        metal: 12345000, crystal: 10, deuterium: 0, lifeformId: 2, lifeformBuildings: { 12108: 8 } };
    const page = planets => 'throw Error(); createImperiumHtml("#mainWrapper", "#loading", ' +
        JSON.stringify({ planets }) + ', 0 );';
    const results = parse(page([planet, { ...planet, type: 3 }]));
    assert.equal(results.length, 1);
    const [p] = results;
    assert.equal(p.coords, planUrlCoordinates(url + '?position=15&galaxy=6&system=109'));
    assert.deepEqual(Array.from(p.stock, planMillions), ['12.345', '0.00001', '0']);
    assert.equal(p.levels[1], 70);
    assert.equal(p.levels[12108], 8);
    assert.equal(p.small, 0);
    assert.equal(p.large, 10);
    assert.throws(() => parse(page([planet, planet])), /ambigu/);
    assert.throws(() => parse('<html></html>'), /indisponible/);
    assert.equal(parse(page([{ ...planet, crystal: '1.3M' }]))[0].stock[1], null);
});

test('Empire supplements missing levels only for a recent observation from the same account and planet', async () => {
    const h = harness(7);
    const meta = { 'planet-type': 'planet', 'player-id': '123', 'planet-coordinates': '6:109:15' };
    h.query = selector => ({ content: meta[selector.match(/ogame-([^"]+)/)[1]] });
    h.document.querySelectorAll = () => [{ dataset: { technology: '12108' },
        querySelector: () => ({ dataset: { value: '14' } }) }];
    h.window.setTimeout = () => 1;
    h.api.captureLifeformLevels();
    h.fetch = async (link, options) => {
        assert.equal(new URL(link).origin, h.window.location.origin);
        assert.equal(options.mode, 'same-origin');
        return { ok: true, text: async () =>
            'createImperiumHtml("#mainWrapper", "#loading", {"planets":[{"type":1,"coordinates":"[6:109:15]"}]},0)' };
    };
    const read = async () => (await h.api.readPlanEmpire())[0];
    assert.equal((await read()).levels[12108], 14);
    meta['player-id'] = '999';
    assert.equal((await read()).levels[12108], undefined);
    meta['player-id'] = '123';
    h.now += 16 * 60 * 1000;
    assert.equal((await read()).levels[12108], undefined);
});

test('Lifeforms use a level multiplier and apply discounts only to eligible local buildings', () => {
    const price = harness(7).api.buildingUpgradeCost;
    const rock = { race: 2, monument: 10, minerals: 20 };
    assert.deepEqual([...price('lf11101', 0, 2, rock).total], [23n, 6n, 0n]);
    assert.deepEqual([...price('lf12101', 0, 1, rock).total], [8n, 2n, 0n]);
    assert.deepEqual([...price('metal', 0, 1, rock).total], [54n, 13n, 0n]);
    assert.deepEqual([...price('metalStorage', 0, 1, rock).total], [1000n, 0n, 0n]);
    assert.equal(price('lf12108', 10, 12, rock).levels[1].rate, 1100);
    assert.equal(price('lf12108', 50, 52, rock).levels[1].rate, 5000);
    assert.equal(price('lf12101', 0, 1, { ...rock, rate: 450 }).levels[0].rate, 450);
});

test('a multi-goal tour shares stocks and cargo capacity without counting either twice', () => {
    const h = harness(7);
    const config = h.api.getStoredConfig(7);
    const destinations = [{ selectedLinkIndex: 0, stock: [10n, 15n, 0n], goals: [
        { building: 'metal', current: 0, target: 1 },
        { building: 'crystal', current: 0, target: 1 },
        { building: 'lf11101', current: 0, target: 5 },
    ], race: 2 }];
    const plan = h.api.planConstructionTour(null, destinations, [98n, 24n, 0n], config, 'large', { shipLimit: 1n });
    assert.equal(plan.orders.length, 1);
    assert.equal(plan.ships, 1n);
    assert.deepEqual([...plan.allocated], [98n, 24n, 0n]);
    assert.deepEqual(Array.from(plan.rows[0].tasks, t => t.status), ['ready', 'ready', 'race']);
    const blocked = h.api.planConstructionTour(null, destinations, [98n, 24n, 0n], config, 'large', { shipLimit: 0n });
    assert.equal(blocked.rows[0].tasks[0].status, 'fleet');
    assert.equal(blocked.orders.length, 0);
    assert.deepEqual([...blocked.remaining], [98n, 24n, 0n]);
});

test('the first priority wins scarce ships, local-only batches do not use a slot', () => {
    const { planConstructionTour } = harness(7).api;
    const config = { largeTransporterCapacity: 9000,
        namedLinks: [1, 2, 3].map(n => ({ url: url + '?n=' + n })) };
    const planets = [4, 1, 0].map((current, selectedLinkIndex) => ({
        selectedLinkIndex, current, target: current + 1, stock: current ? [0n, 0n, 0n] : [60n, 15n, 0n],
    }));
    for (const priority of ['order', 'low', 'cheap']) {
        const result = planConstructionTour('metal', planets, [500n, 500n, 0n], config, 'large',
            { priority, shipLimit: 1n });
        assert.equal(result.orders.length, 1);
        assert.equal(result.orders[0].selectedLinkIndex, priority === 'order' ? 0 : 1);
        assert.equal(result.rows[2].status, 'local');
    }
});

test('planned shipments stop if the selected planet is not the chosen mother', async () => {
    const h = harness(7, 'construction-fill-transporters', {
        constructionOrders: [{ selectedLinkIndex: 0, sourceCoords: '6:109:15', destinationUrl: url }],
        constructionSourceUrl: url,
    });
    h.query = () => ({ content: '6:109:14' });
    await h.api.resumeConstructionAutomation('test');
    assert.equal(h.run.status, 'error');
    assert.match(h.run.message, /planète mère/);
    assert.deepEqual(h.clicks, []);
});

test('planned shipments stop on an unexpected destination before sending', async () => {
    const h = harness(7, 'construction-send', { constructionSourceUrl: url });
    const link = url + '?galaxy=6&system=109&position=14';
    h.storage.get('secretConstructionConfig').namedLinks[0].url = link;
    h.run.constructionOrders = [{ selectedLinkIndex: 0, destinationUrl: link }];
    h.query = selector => ({ value: { '#galaxy': '6', '#system': '109', '#position': '12' }[selector] });
    await h.api.resumeConstructionAutomation('test');
    assert.equal(h.run.status, 'error');
    assert.match(h.run.message, /coordonnées de destination/);
    assert.deepEqual(h.clicks, []);
});

test('Constructions only marks completion after a new success message', async () => {
    const h = harness(7, 'construction-send', { constructionOrderIndex: 0 });
    let phaseAtClick;
    h.onClick = () => {
        phaseAtClick = [h.run.status, h.run.phase];
        h.document.body = node('La flotte a été envoyée !');
    };
    await h.api.resumeConstructionAutomation('test');
    assert.deepEqual(phaseAtClick, ['running', 'construction-confirm-send']);
    assert.equal(h.run.status, 'completed');
    assert.deepEqual(h.clicks, ['#sendFleet > span']);
});

test('Constructions does not advance after missing response or old success message', async () => {
    const h = harness(7, 'construction-send', {
        constructionOrderIndex: 0, constructionOrders: [{ selectedLinkIndex: 0 }, { selectedLinkIndex: 0 }],
    });
    h.document.body = node('Flotte envoyée');
    await h.api.resumeConstructionAutomation('test');
    assert.equal(h.run.status, 'error');
    assert.match(h.run.message, /ligne 1 : envoi non confirmé/);
    assert.deepEqual(h.navigations, []);
    assert.equal(h.clicks.length, 1);
});

test('Constructions can confirm via fleet slots after navigation without a repeat click', async () => {
    const h = harness(7, 'construction-confirm-send', {
        constructionOrderIndex: 0, constructionSendOrigin: new URL(url).origin, constructionSlotsBefore: 12,
    });
    h.query = selector => selector.startsWith('#slots') ? node('Flottes : 13/29') : null;
    await h.api.resumeConstructionAutomation('test');
    assert.equal(h.run.status, 'completed');
    assert.deepEqual(h.clicks, []);
});

test('Constructions does not continue after a failed click or cancellation during confirmation', async () => {
    for (const cancel of [true, false]) {
        const h = harness(7, 'construction-send', { constructionOrderIndex: 0 });
        if (cancel) h.onDelay = () => h.api.stopAutomation('Annulé');
        else h.onClick = () => { throw new Error('Click failed'); };
        await h.api.resumeConstructionAutomation('test');
        assert.equal(h.run.status, cancel ? 'stopped' : 'error');
        assert.equal(h.clicks.length, 1);
    }
});

test('Ghost preserves both Japanese instants on autumn clock change, including after reload', async () => {
    const h = harness(8);
    const first = h.api.japanMs('2027-10-31T09:30');
    const second = h.api.japanMs('2027-10-31T10:30');
    assert.equal(second - first, 3600000);
    for (const [ms, japan] of [[first, '09h30'], [second, '10h30']]) {
        h.now = Date.UTC(2027, 9, 29);
        const suggested = h.api.calculateGhostCoordinateSuggestion(ms, 550);
        assert.equal(Math.abs(suggested.returnTimestamp - ms), suggested.differenceMs);
        await h.api.startGhostAutomation(ms, suggested);
        assert.equal(h.run.ghostTargetDateTime, '2027-10-31T02:30');
        assert.equal(h.api.getGhostTargetMs(h.run), ms);
        assert.equal(h.api.formatGhostDateTimeWithJapan(ms), '31/10/2027 à 02:30 (' + japan + ' au Japon)');
    }
});

test('Ghost does not guess a folded French return without an independent flight duration', () => {
    const h = harness(8);
    const label = '31.10.27 02:30:00';
    assert.throws(() => h.api.parseGhostReturnTimeMs(label), /ambiguë/);
    h.query = () => node('01:00:00');
    assert.equal(h.api.parseGhostReturnTimeMs(label), h.api.japanMs('2027-10-31T09:30'));
    h.query = () => node('01:30:00');
    assert.equal(h.api.parseGhostReturnTimeMs(label), h.api.japanMs('2027-10-31T10:30'));
    assert.ok(Number.isNaN(h.api.parseGhostReturnTimeMs('28.03.27 02:30:00')));
    assert.equal(h.api.parseGhostReturnTimeMs('28.03.27 03:30:00'), h.api.japanMs('2027-03-28T10:30'));
});

function ghostPage(phase = 'ghost-send-fleet') {
    const h = harness(8, phase, {
        ghostOriginUrl: url,
        ghostSlowestSpeed: 550, ghostFlight: { system: 110, speedPercent: 20 },
        ghostTargetTimestamp: Date.UTC(2027, 9, 31, 1, 30),
    });
    h.run.ghostSettings = h.api.parseGhostSettings();
    const elements = {
        'meta[name="ogame-planet-type"]': { content: 'moon' },
        'meta[name="ogame-planet-coordinates"]': { content: '6:109:15' },
        '#duration': node('01:30:00'), '#returnTime': node('31.10.27 02:30:00'),
        '#galaxy': { value: 6 }, '#system': { value: 110 }, '#position': { value: 16 },
    };
    h.query = selector => elements[selector];
    h.elements = elements;
    h.game.fleetDispatcher = {
        mission: 6, realSpeedPercent: 2, speedPercent: 2,
        targetPlanet: { galaxy: 6, system: 110, position: 16 },
    };
    return h;
}

test('Ghost blocks a final return that is an hour off even with the same French wall time', async () => {
    const h = ghostPage();
    h.run.ghostTargetTimestamp = h.api.japanMs('2027-10-31T09:30');
    await h.api.resumeGhostAutomation('test');
    assert.deepEqual(h.clicks, []);
    assert.match(h.run.message, /hors ±15 min/);
    assert.equal(h.run.status, 'error');
});

test('Ghost settings persist; wrap, speed and tolerance are used by both checks', () => {
    const { api } = harness(8);
    const settings = api.parseGhostSettings({
        origin: '4.2.15', galaxies: 4, systems: 101, circular: true, fleetSpeed: 3, toleranceMinutes: 8,
    });
    api.saveConfig(8, { links: [url], ghostSettings: settings });
    const saved = api.getStoredConfig(8).ghostSettings;
    assert.deepEqual(saved, settings);
    assert.equal(saved.origin, '4:2:15');
    const origin = api.ghostOrigin(saved);
    assert.equal(api.ghostDistance(origin, 101, saved), 2890);
    assert.equal(api.ghostDistance(origin, 101, { ...saved, circular: false }), 12105);
    assert.equal(api.ghostDistance(origin, 2, saved), 1005);
    assert.equal(api.isGhostReturnWithinTolerance(480000, 0, saved), true);
    assert.equal(api.isGhostReturnWithinTolerance(480001, 0, saved), false);
    for (const invalid of [{ origin: '6:109:16' }, { systems: 90 }, { galaxies: 5 }, { fleetSpeed: 0 }, { toleranceMinutes: 0 }]) {
        assert.throws(() => api.parseGhostSettings(invalid));
    }
});

test('Ghost rejects unavailable returns and selects the slowest feasible speed, not the best fast match', async () => {
    const h = harness(8);
    const settings = h.api.parseGhostSettings({ origin: '1:2:15', systems: 3, fleetSpeed: 4 });
    const impossible = h.api.calculateGhostCoordinateSuggestion(h.now + 60000, 550, settings);
    assert.equal(impossible.withinTolerance, false);
    await assert.rejects(h.api.startGhostAutomation(h.now + 60000, impossible, settings), /tolérance/);
    assert.equal(h.navigations.length, 0);
    const target = h.now + 2000 * Math.round((35000 / 20 * Math.sqrt(1005000 / 550) + 10) / 4);
    const slowest = h.api.calculateGhostCoordinateSuggestion(target, 550, settings);
    assert.equal(slowest.system, 2);
    assert.equal(slowest.galaxy, 1);
    assert.equal(slowest.speedPercent, 20);
    assert.equal(slowest.returnTimestamp, target);
    assert.equal(slowest.withinTolerance, true);
});

test('Ghost refuses a planet, another moon, an unreadable origin, or another universe', async () => {
    for (const [type, coordinates, link] of [
        ['planet', '6:109:15', url], ['moon', '6:110:15', url], ['moon', '', url],
        ['moon', '6:109:15', 'https://other.test/game'],
    ]) {
        const h = ghostPage('ghost-send-all');
        h.elements['meta[name="ogame-planet-type"]'].content = type;
        h.elements['meta[name="ogame-planet-coordinates"]'].content = coordinates;
        h.run.ghostOriginUrl = link;
        h.storage.set('secretGhostConfig', { links: [link] });
        await h.api.resumeGhostAutomation('test');
        assert.deepEqual(h.clicks, []);
        assert.match(h.run.message, /Aucun envoi/);
    }
});

test('Ghost rejects a stale ETA even if its clock keeps ticking, then accepts a true recalculation', async () => {
    const h = ghostPage();
    const before = { ...h.run.ghostFlight, time: '31.10.27 02:29:59', seconds: 5400, at: h.now - 1000 };
    await assert.rejects(h.api.waitForGhostFlight(h.run, 110, 20, before), /non actualisés/);
    before.seconds = 1800;
    const result = await h.api.waitForGhostFlight(h.run, 110, 20, before);
    assert.equal(result.returnMs, h.run.ghostTargetTimestamp);
});

test('Ghost checks the live destination, speed, mission and moon immediately before sending', async () => {
    for (const change of [
        h => { h.elements['#system'].value = '109'; },
        h => { h.game.fleetDispatcher.targetPlanet.position = 15; },
        h => { h.game.fleetDispatcher.realSpeedPercent = 1; },
        h => { h.game.fleetDispatcher.mission = 3; },
        h => { h.elements['meta[name="ogame-planet-type"]'].content = 'planet'; },
    ]) {
        const h = ghostPage();
        h.onDelay = () => change(h);
        await h.api.resumeGhostAutomation('test');
        assert.deepEqual(h.clicks, []);
        assert.match(h.run.message, /Aucun envoi/);
    }
    const h = ghostPage();
    await h.api.resumeGhostAutomation('test');
    assert.equal(h.run.status, 'completed');
    assert.deepEqual(h.clicks, ['#sendFleet']);
    assert.match(h.api.formatGhostDebugProgress(h.run), /6:110:16 · 20 %/);
});

test('Ghost recalibrates on the real return and reports the measured destination, not the estimate', async () => {
    const h = ghostPage('ghost-set-system');
    h.now = Date.UTC(2027, 0, 4, 12);
    const target = h.now + 2000 * h.api.calculateGhostFlightSeconds(3650, 550, 10, 2);
    h.run.ghostTargetTimestamp = target;
    h.run.ghostFlight = null;
    h.run.ghostSuggestedCoordinate = h.api.calculateGhostCoordinateSuggestion(target, 550);
    assert.equal(h.run.ghostSuggestedCoordinate.system, 99);
    const dispatcher = h.game.fleetDispatcher;
    const pad = n => String(n).padStart(2, '0');
    function refresh() {
        const { system } = dispatcher.targetPlanet;
        const gap = Math.abs(system - 109);
        // Simulate two systems skipped on each route.
        const steps = Math.max(0, Math.min(gap, 499 - gap) - 2);
        const seconds = h.api.calculateGhostFlightSeconds(2700 + steps * 95, 550, dispatcher.speedPercent * 10, 2);
        const dt = new Date(h.now + 2000 * seconds + 3600000);
        h.elements['#duration'] = node([Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(pad).join(':'));
        h.elements['#returnTime'] = node(pad(dt.getUTCDate()) + '.01.27 ' + dt.toISOString().slice(11, 19));
    }
    h.api.mockGhostControls(speed => {
        dispatcher.realSpeedPercent = dispatcher.speedPercent = speed / 10;
        refresh();
    });
    const button = h.button;
    h.elements['#system'] = {
        get value() { return dispatcher.targetPlanet.system; },
        set value(n) { dispatcher.targetPlanet.system = Number(n); refresh(); },
    };
    h.button = selector => selector === '#system' ? h.elements[selector] : button(selector);
    h.onDelay = refresh;
    refresh();
    await h.api.resumeGhostAutomation('test');
    assert.equal(h.run.status, 'completed', h.run.message);
    assert.equal(h.run.ghostFlight.speedPercent, 10);
    assert.equal(h.run.ghostFlight.system, 97);
    assert.match(h.api.formatGhostDebugProgress(h.run), /6:97:16/);
    assert.equal(h.clicks.length, 2);
    assert.match(h.clicks[0], /allresources/);
    assert.equal(h.clicks[1], '#sendFleet');
});

test('Ghost searches both sides without retesting a system, including at a circular boundary', () => {
    const { api } = harness(8);
    const settings = api.parseGhostSettings({ origin: '2:1:9', systems: 7 });
    const samples = [{system: 7, returnMs: 100}];
    for (let i = 0; i < 7; i++) {
        const next = api.nextGhostSystem(settings, 7, samples, 300);
        if (next === null) break;
        assert.ok(next >= 1 && next <= 7);
        assert.ok(!samples.some(sample => sample.system === next));
        samples.push({system: next, returnMs: 100});
    }
    assert.ok(samples.some(s => s.system === 4));
    assert.ok(samples.some(s => s.system === 5));
    assert.equal(api.nextGhostSystem(settings, 7, samples, 300), null);
});

test('Ghost waits for a live clock without a duration and rejects a frozen return', async () => {
    const h = ghostPage();
    delete h.elements['#duration'];
    h.elements['#returnTime'] = node('31.10.27 03:30:00');
    h.run.ghostTargetTimestamp = Date.UTC(2027, 9, 31, 2, 30);
    await h.api.resumeGhostAutomation('test');
    assert.deepEqual(h.clicks, []);
    assert.match(h.run.message, /non actualisés/);
    h.run.status = 'running';
    h.onDelay = () => { h.elements['#returnTime'] = node('31.10.27 03:30:01'); };
    await h.api.resumeGhostAutomation('test');
    assert.deepEqual(h.clicks, ['#sendFleet']);
});

test('Ghost displays the Japanese date on the following day and preserves settings in progress', async () => {
    const h = harness(8);
    const settings = h.api.parseGhostSettings({ origin: '7:1:6', fleetSpeed: 3, toleranceMinutes: 20 });
    const target = h.api.japanMs('2027-11-01T05:00');
    const proposal = h.api.calculateGhostCoordinateSuggestion(target, 550, settings);
    await h.api.startGhostAutomation(target, proposal, settings);
    h.api.saveConfig(8, { links: [url], ghostSettings: { origin: '1:1:8' } });
    assert.equal(h.run.ghostSettings.origin, '7:1:6');
    assert.equal(h.run.ghostSettings.fleetSpeed, 3);
    assert.equal(h.run.ghostSettings.toleranceMinutes, 20);
    assert.match(h.api.formatGhostDateTimeWithJapan(target), /31\/10\/2027 à 21:00 \(01\/11\/2027 à 05:00 au Japon\)/);
});

function expeditionPage(phase = 'expedition-v2-open-template') {
    const model = { id: '42', name: 'EXPE 8H' };
    const h = harness(9, phase, {
        expeditionTemplate: model, expeditionActiveModel: model, expeditionV2LaunchCount: 0, expeditionAttempts: 0,
    });
    h.select = {
        options: [ { value: '0', textContent: '-' }, { value: '9', textContent: 'EXPE' },
            { value: '42', textContent: ' EXPE   8H ' }, { value: '22', textContent: 'EXPE 10H' } ],
        value: phase === 'expedition-v2-open-template' ? '0' : model.id,
        get selectedOptions() { return this.options.filter(entry => entry.value === this.value); },
    };
    h.trigger = {
        ...node(),
        get textContent() { return h.select.selectedOptions[0].textContent; },
        getAttribute(name) { return name === 'rel' ? 'dropdown28' : h.select.value; },
    };
    h.query = selector => {
        if (selector === '#expeditionFleetTemplateSelect') return h.select;
        if (selector.startsWith('#galaxyExpeditionFleetTemplateContainer')) return h.trigger;
        if (selector.startsWith('#slots [data-tooltip-title')) return h.slots;
        if (selector === '#slots #slotUsed') return h.used;
        return null;
    };
    h.document.getElementById = id => id === 'dropdown28' ? {
        querySelectorAll: () => h.select.options.map(opt => ({
            ...node(opt.textContent), getAttribute: () => opt.value, click() { h.select.value = opt.value; },
        })),
    } : null;
    return h;
}

test('Expédition V2 discovers only non-placeholder models and resolves an exact name after ID changes', () => {
    const h = expeditionPage();
    const models = h.api.readExpeditionTemplates();
    assert.deepEqual(Array.from(models, entry => entry.name), ['EXPE', 'EXPE 8H', 'EXPE 10H']);
    assert.equal(h.api.resolveExpeditionTemplate(models, null).id, '9');
    assert.equal(h.api.resolveExpeditionTemplate(models, { id: '9', name: 'EXPE 8H' }).id, '42');
    assert.equal(h.api.resolveExpeditionTemplate(models, { id: '9', name: 'Deleted' }), null);
    models.push({ id: '99', name: 'EXPE' });
    assert.equal(h.api.resolveExpeditionTemplate(models, null), null);
    assert.equal(h.api.resolveExpeditionTemplate(models, { name: 'EXPE', id: '99' }).id, '99');
    assert.equal(h.api.cacheExpeditionTemplates(models), true);
    assert.equal(h.api.cacheExpeditionTemplates(models), false);
    h.api.saveConfig(9, { links: [url], expeditionTemplate: models[2] });
    assert.equal(h.api.getStoredConfig(9).expeditionTemplate.name, 'EXPE 10H');
    h.window.location = new URL('https://other.test/game');
    assert.equal(h.api.getStoredConfig(9).links.length, 0);
    assert.equal(h.storage.has(h.api.expeditionKey('models')), false);
});

test('Expédition V2 checks the live model and confirms each send only after slots increase', async () => {
    const h = expeditionPage();
    h.run.expeditionTemplate = { name: 'EXPE 8H', id: '151' };
    h.slots = node('Expéditions : 6/8');
    const attempts = [];
    h.onClick = selector => {
        if (!selector.includes('sendExpedition')) return;
        attempts.push([h.select.value, h.run.expeditionV2LaunchCount, h.run.phase]);
    };
    h.onDelay = () => {
        if (h.run.phase === 'expedition-v2-await-send') h.slots = node('Expéditions : ' + (6 + attempts.length) + '/8');
    };
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'completed', h.run.message);
    assert.deepEqual(attempts, [['42', 0, 'expedition-v2-await-send'], ['42', 1, 'expedition-v2-await-send']]);
    assert.equal(h.run.expeditionV2LaunchCount, 2);
    assert.equal(h.run.expeditionAttempts, 2);
});

function galaxyWithFleetCounter(used, maximum = 11) {
    const h = expeditionPage('expedition-v2-expeditions');
    h.used = node('12');
    const query = h.query;
    const meta = { 'meta[name="ogame-player-id"]': '123', 'meta[name="ogame-planet-id"]': '456' };
    h.query = selector => meta[selector] ? { content: meta[selector] } : query(selector);
    h.window.setTimeout = () => 1;
    h.requests = [];
    h.fetch = async (link, options) => {
        h.requests.push([link, options]);
        return { ok: true, text: async () => String(used + h.clicks.length) };
    };
    h.parseDocument = count => ({
        querySelector: selector => selector === '#slots > div:nth-child(2) > span'
            ? node('Expéditions : ' + count + '/' + maximum)
            : meta[selector] ? { content: meta[selector] } : null,
    });
    h.onClick = () => { h.used = node(String(12 + h.clicks.length)); };
    return h;
}

function eventFleet(id, { origin = '6:109:15', target = '6:110:16', returning = false, mission = 15 } = {}) {
    return {
        id: 'eventRow-' + id,
        getAttribute(key) { return { 'data-mission-type': String(mission), 'data-return-flight': String(returning) }[key]; },
        querySelector(key) { return node('[' + (key === '.coordsOrigin' ? origin : target) + ']'); },
    };
}

function withExpeditionEvents(h, count, events) {
    const query = h.query, parse = h.parseDocument;
    h.query = selector => {
        if (selector === 'meta[name="ogame-planet-coordinates"]') return { content: '6:109:15' };
        if (selector.startsWith('#galaxy_input')) return { value: '6' };
        if (selector.startsWith('#system_input')) return { value: '110' };
        return query(selector);
    };
    h.fetch = async (url, options) => {
        h.requests.push([url, options]);
        return { ok: true, text: async () => url.includes('component=eventList') ? 'events' : String(count()) };
    };
    h.parseDocument = html => html !== 'events' ? parse(html) : {
        querySelector: selector => selector === '#eventTable' ? node() : null,
        querySelectorAll: selector => selector === '.eventFleet' ? events() : [],
    };
}

test('Expédition V2: a simultaneous return on click 1, 3, 5 or 6 does not interrupt the series', async () => {
    for (const simultaneous of [1, 3, 5, 6]) {
        const h = galaxyWithFleetCounter(3);
        const count = () => 3 + h.clicks.length - Number(h.clicks.length >= simultaneous);
        withExpeditionEvents(h, count, () => [
            eventFleet(1, { returning: true }),
            ...h.clicks.map((_, index) => eventFleet(10 + index)),
        ]);
        await h.api.resumeExpeditionV2Automation('test');
        assert.equal(h.run.status, 'completed', h.run.message);
        assert.equal(h.run.expeditionV2LaunchCount, 9);
        assert.equal(h.clicks.length, 9);
        assert.ok(h.requests.every(([url, opts]) => new URL(url).origin === 'https://example.test' &&
            (opts.method || 'GET') === 'GET' && opts.cache === 'no-store'));
    }
});

test('Expédition V2: unchanged count plus an unrelated, old or ambiguous movement is not proof', async () => {
    for (const rows of [
        [eventFleet(1)], [eventFleet(2, { returning: true })], [eventFleet(2, { mission: 6 })],
        [eventFleet(2, { origin: '6:109:14' })], [eventFleet(2, { target: '6:112:16' })],
        [eventFleet(2), eventFleet(3)],
    ]) {
        const h = galaxyWithFleetCounter(3);
        withExpeditionEvents(h, () => 3, () => h.clicks.length ? rows : [eventFleet(1)]);
        await h.api.resumeExpeditionV2Automation('test');
        assert.match(h.run.message, /non confirmé/);
        assert.equal(h.run.expeditionV2LaunchCount, 0);
        assert.equal(h.clicks.length, 1);
    }
});

test('Expédition V2: Galaxy shows only total slots; read fleet slots until the last expedition', async () => {
    const h = galaxyWithFleetCounter(8);
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'completed', h.run.message);
    assert.equal(h.run.expeditionV2LaunchCount, 3);
    assert.equal(h.clicks.length, 3);
    assert.equal(h.requests.length, 4);
    for (const [link, options] of h.requests) {
        assert.equal(link, 'https://example.test/game/index.php?page=ingame&component=fleetdispatch');
        assert.equal(options.method || 'GET', 'GET');
        assert.equal(options.cache, 'no-store');
    }
    assert.deepEqual(h.navigations, []);
});

test('Expédition V2: no click when fleet slots are already full or the check was cancelled', async () => {
    for (const cancel of [false, true]) {
        const h = galaxyWithFleetCounter(cancel ? 4 : 11);
        if (cancel) h.fetch = async () => { await h.api.stopAutomation('Annulé'); return { ok: false }; };
        await h.api.resumeExpeditionV2Automation('test');
        assert.equal(h.clicks.length, 0);
        assert.equal(h.run.status, cancel ? 'stopped' : 'completed');
    }
});

test('Expédition V2: a frozen Galaxy expedition counter must not mask confirmed fleet dispatches', async () => {
    const h = galaxyWithFleetCounter(9);
    h.slots = node('Expéditions : 9/11');
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'completed', h.run.message);
    assert.equal(h.clicks.length, 2);
    assert.equal(h.run.expeditionV2LaunchCount, 2);
});

test('Expédition V2 retries only the read when Flotte updates late, never the send', async () => {
    for (const success of [true, false]) {
        const h = galaxyWithFleetCounter(10);
        h.fetch = async link => {
            h.requests.push(link);
            return { ok: true, text: async () => success && h.requests.length === 3 ? '11' : '10' };
        };
        await h.api.resumeExpeditionV2Automation('test');
        assert.equal(h.requests.length, success ? 3 : 4);
        assert.equal(h.run.status, success ? 'completed' : 'error');
        assert.equal(h.run.expeditionV2LaunchCount, success ? 1 : 0);
        assert.equal(h.clicks.length, 1);
    }
});

test('Expédition V2 catches a slot that appears five seconds after the click', async () => {
    const h = galaxyWithFleetCounter(10);
    let clickedAt;
    h.onClick = () => { clickedAt = h.now; };
    h.fetch = async () => {
        const used = h.now - clickedAt >= 5000 ? '11' : '10';
        return { ok: true, text: async () => used };
    };
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'completed', h.run.message);
    assert.equal(h.run.expeditionV2LaunchCount, 1);
    assert.equal(h.clicks.length, 1);
    assert.ok(h.now - clickedAt <= 7000);
});

test('Expédition V2 still sees a short limit notification during a slow fleet read', async () => {
    const h = galaxyWithFleetCounter(8);
    h.slots = node('Expéditions : 8/11');
    h.fetch = async () => {
        h.document.body = node('Trop d’expéditions simultanées');
        await new Promise(resolve => setImmediate(resolve));
        h.document.body = node();
        return { ok: false };
    };
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'completed', h.run.message);
    assert.equal(h.run.expeditionV2LaunchCount, 0);
    assert.equal(h.clicks.length, 1);
});

test('Expédition V2 recovers from a failed initial read before sending', async () => {
    const h = galaxyWithFleetCounter(9);
    const fetch = h.fetch;
    let first = true;
    h.fetch = async (...args) => {
        if (first) { first = false; throw new Error('network'); }
        return fetch(...args);
    };
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'completed', h.run.message);
    assert.equal(h.clicks.length, 2);
    assert.equal(h.run.expeditionV2LaunchCount, 2);
});

test('Expédition V2 restores a cleared template but never replaces a different selection', async () => {
    for (const next of ['0', '9']) {
        const h = expeditionPage('expedition-v2-expeditions');
        const sent = [];
        h.slots = node('Expéditions : 6/8');
        h.onClick = selector => {
            if (!selector.includes('sendExpedition')) return;
            sent.push(h.select.value);
            h.select.value = next;
            h.slots = node('Expéditions : ' + (6 + sent.length) + '/8');
        };
        await h.api.resumeExpeditionV2Automation('test');
        assert.equal(h.run.status, next === '0' ? 'completed' : 'error', h.run.message);
        assert.deepEqual(sent, next === '0' ? ['42', '42'] : ['42']);
        assert.equal(h.select.value, next);
    }
});

test('Expédition V2 attempts to restore a cleared template just once per confirmed departure', async () => {
    const h = expeditionPage('expedition-v2-expeditions');
    h.slots = node('Expéditions : 6/8');
    h.onClick = selector => {
        if (!selector.includes('sendExpedition')) return;
        h.slots = node('Expéditions : 7/8');
        h.select.value = '0';
    };
    h.onDelay = () => {
        if (h.run.expeditionV2LaunchCount && h.run.phase === 'expedition-v2-expeditions') {
            h.select.value = '0';
        }
    };
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'error');
    assert.equal(h.clicks.filter(s => s.includes('sendExpedition')).length, 1);
    assert.equal(h.clicks.filter(s => s.includes('galaxyExpeditionFleetTemplateContainer')).length, 1);
});

test('Expédition V2 rejects a different planet even when its slot count would confirm the click', async () => {
    const h = galaxyWithFleetCounter(8);
    const parse = h.parseDocument;
    h.parseDocument = count => {
        const doc = parse(count);
        return { querySelector: selector => h.clicks.length && selector.includes('planet-id')
            ? { content: '789' } : doc.querySelector(selector) };
    };
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'error');
    assert.match(h.run.message, /planète modifiés/);
    assert.equal(h.run.expeditionV2LaunchCount, 0);
    assert.equal(h.clicks.length, 1);
});

test('Expédition V2 stops before sending if the displayed label hides an incorrect selection', async () => {
    const h = expeditionPage('expedition-v2-expeditions');
    h.select.value = '9';
    h.trigger = { ...node('EXPE 8H'), getAttribute: () => '42' };
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'error');
    assert.deepEqual(h.clicks, []);
});

test('Expédition V2 recognizes identical successive notices in new, stacked or reused elements', async () => {
    for (const mode of ['replace', 'stack', 'rewrite']) {
        const h = expeditionPage('expedition-v2-expeditions');
        const notice = () => ({ ...node('Expédition lancée'), firstChild: { nodeType: 3 } });
        const messages = [notice()];
        h.document.querySelectorAll = () => messages;
        h.onClick = () => {
            if (mode === 'replace') messages[0] = notice();
            if (mode === 'stack') messages.push(notice());
            if (mode === 'rewrite') messages[0].firstChild = { nodeType: 3 };
        };
        h.onDelay = () => {
            if (h.run.expeditionV2LaunchCount === 3) h.slots = node('Expéditions : 8/8');
        };
        await h.api.resumeExpeditionV2Automation('test');
        assert.equal(h.run.status, 'completed', mode + ': ' + h.run.message);
        assert.equal(h.run.expeditionV2LaunchCount, 3);
        assert.equal(h.clicks.length, 3);
    }
});

test('Expédition V2 ignores the same old expedition notice after it reappears or the page reloads', async () => {
    const h = expeditionPage('expedition-v2-expeditions');
    let toast = node('Expédition lancée');
    h.document.querySelectorAll = () => [toast];
    let pending;
    h.onClick = () => {
        pending = structuredClone(h.run);
        toast.style = { opacity: '0' };
    };
    h.onDelay = () => { toast.style = { opacity: '1' }; };
    await h.api.resumeExpeditionV2Automation('test');
    assert.match(h.run.message, /non confirmé/);
    h.storage.set(runKey, pending);
    toast = node('Expédition lancée');
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'error');
    assert.equal(h.run.expeditionV2LaunchCount, 0);
    assert.equal(h.clicks.length, 1);
});

test('Expédition V2 stops on missing acknowledgement; no automatic resend after a reload', async () => {
    const h = expeditionPage('expedition-v2-expeditions');
    h.used = node('11');
    const notice = node('Flotte envoyée');
    h.document.querySelectorAll = () => [notice];
    let pending;
    h.onClick = () => { pending = structuredClone(h.run); };
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'error');
    assert.match(h.run.message, /non confirmé/);
    assert.equal(h.run.expeditionV2LaunchCount, 0);
    assert.equal(h.clicks.length, 1);
    h.storage.set(runKey, pending);
    await h.api.resumeExpeditionV2Automation('test');
    assert.equal(h.run.status, 'error');
    assert.equal(h.clicks.length, 1);
});

test('Expédition V2 ignores unrelated fleet slots, accepts fresh game acknowledgements and stops on refusal', async () => {
    for (const [message, expected] of [
        ['', 0], ['Expédition lancée', 1], ['Flotte envoyée', 1], ['Erreur : flotte insuffisante', 0],
    ]) {
        const h = expeditionPage('expedition-v2-expeditions');
        h.used = node('11');
        h.document.querySelectorAll = () => h.clicks.length && message ? [node(message)] : [];
        h.onDelay = () => {
            if (h.clicks.length && !message.startsWith('Expédition')) h.used = node('12');
            if (h.run.expeditionV2LaunchCount) h.slots = node('Expéditions : 8/8');
        };
        await h.api.resumeExpeditionV2Automation('test');
        assert.equal(h.run.expeditionV2LaunchCount, expected, message);
        assert.equal(h.run.status, expected ? 'completed' : 'error');
        assert.equal(h.clicks.length, 1);
        if (message.startsWith('Erreur')) assert.match(h.run.message, /refusé/);
    }
});

test('a new usable element ends the transition early, without mistaking existing fields for navigation', async () => {
    const h = harness(1);
    const timers = new Map();
    const events = {};
    Object.assign(h.window, {
        addEventListener(type, cb) { events[type] = cb; },
        removeEventListener(type) { delete events[type]; },
        setTimeout(fn, ms) { timers.set(ms, fn); return ms; },
        clearTimeout(id) { timers.delete(id); },
    });
    let next = node();
    h.query = () => next;
    const ready = h.api.waitForPageExit(3000, '#position');
    const check = timers.get(40);
    timers.delete(40);
    check();
    assert.ok(timers.has(80));
    next = node();
    timers.get(80)();
    assert.equal(await ready, false);
    assert.equal(timers.size, 0);
    const exit = h.api.waitForPageExit(3000, '#position');
    events.pagehide();
    assert.equal(await exit, true);
    assert.equal(timers.size, 0);
    assert.deepEqual(events, {});
});

test('message scanning is scoped, batches changes and disconnects during its own updates', () => {
    const h = harness(13);
    let scans = 0;
    const timers = new Map();
    const area = {
        isConnected: true,
        addEventListener() {}, removeEventListener() {},
        querySelectorAll() {
            assert.equal(h.observer.target, null);
            return [];
        },
    };
    h.document.getElementById = () => ({});
    h.document.createTreeWalker = target => {
        assert.equal(target, area);
        scans++;
        return { nextNode() { return null; } };
    };
    h.window.setTimeout = cb => { timers.set(1, cb); return 1; };
    h.window.clearTimeout = id => timers.delete(id);
    const stop = h.api.attachAttackReportControls(area);
    assert.equal(h.observer.target, area);
    assert.equal(scans, 1);
    for (let i = 0; i < 50; i++) h.observer.notify();
    assert.equal(timers.size, 1);
    timers.get(1)();
    assert.equal(scans, 2);
    assert.equal(timers.size, 0);
    assert.equal(h.observer.target, area);
    h.observer.notify();
    stop();
    assert.equal(h.observer.target, null);
    assert.equal(timers.size, 0);
});

test('Expédition V2 reads a linked custom dropdown even without a native selector', () => {
    const h = expeditionPage();
    const query = h.query;
    h.query = selector => selector === '#expeditionFleetTemplateSelect' ? null : query(selector);
    const choices = h.api.readExpeditionTemplates();
    assert.deepEqual(Array.from(choices, entry => entry.id), ['9', '42', '22']);
    h.select.value = '42';
    assert.equal(h.api.isExpeditionTemplateSelected(choices[1]), true);
    assert.equal(h.api.isExpeditionTemplateSelected(choices[0]), false);
});
