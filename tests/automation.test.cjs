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
        resumeExpeditionV2Automation, hasExpeditionV2StopText, readLifeformSlots,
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
        unsafeWindow: {},
        URL, Date: class extends Date { static now() { return h.now; } },
        window: {
            location: new URL(url), setTimeout: fn => fn(),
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
    const h = harness(9, 'expedition-v2-expeditions');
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
