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
                scrollIntoView() {}, isConnected: true,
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

test('Ghost blocks a final return that is an hour off even with the same French wall time', async () => {
    const h = harness(8, 'ghost-send-fleet');
    h.run.ghostTargetTimestamp = h.api.japanMs('2027-10-31T09:30');
    h.query = selector => node(selector === '#duration' ? '01:30:00' : '31.10.27 02:30:00');
    await h.api.resumeGhostAutomation('test');
    assert.deepEqual(h.clicks, []);
    assert.match(h.run.message, /Aucun envoi/);
    assert.equal(h.run.status, 'error');
});
