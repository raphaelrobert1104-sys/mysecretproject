const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = readFileSync(path.join(__dirname, '../outputs/projet-secret.user.js'), 'utf8');
const bootstrap = 'void boot().catch(showStartupError);';
assert.equal(source.split(bootstrap).length, 2);
const testSource = source.replace(bootstrap, `
    globalThis.mechaApi = {
        startMechaAutomation,
        resumeMechaAutomation,
        hooks(hooks) {
            ensureUi = hooks.ensureUi;
            clearThisTabRunId = hooks.clearThisTabRunId;
            refreshUi = hooks.refreshUi;
        },
    };
    return;
`);

function harness(initialValues = []) {
    const storage = new Map(initialValues);
    const errors = [];
    const sandbox = {
        URL,
        console: { error: (...args) => errors.push(args) },
        GM_getValue: (key, fallback) => storage.has(key) ? structuredClone(storage.get(key)) : fallback,
        GM_setValue: (key, value) => storage.set(key, structuredClone(value)),
        GM_deleteValue: (key) => storage.delete(key),
    };
    vm.createContext(sandbox);
    vm.runInContext(testSource, sandbox);
    sandbox.mechaApi.hooks({
        ensureUi: async () => ({ showError: (message) => errors.push(message), refresh: () => {} }),
        clearThisTabRunId: async () => {},
        refreshUi: () => {},
    });
    return { api: sandbox.mechaApi, storage, errors };
}

test('Bâtiments Mecha ne démarre plus et signale que l’action a été retirée', async () => {
    const h = harness();
    await h.api.startMechaAutomation();
    assert.equal(h.storage.has('secretMultiLinkRun'), false);
    assert.ok(h.errors.some((message) => String(message).includes('retiré')));
});

test('une ancienne exécution Mecha sauvegardée est arrêtée sans reprendre ses clics', async () => {
    const oldRun = {
        runId: 'ancienne-execution',
        profileId: 12,
        status: 'running',
        currentLinkIndex: 4,
        phase: 'mecha-click-upgrade',
    };
    const h = harness([['secretMultiLinkRun', oldRun]]);
    await h.api.resumeMechaAutomation(oldRun.runId);
    const run = h.storage.get('secretMultiLinkRun');
    assert.equal(run.status, 'error');
    assert.match(run.message, /Bâtiments Mecha a été retiré/);
});

test('Bâtiments Mecha est absent de la liste des actions sélectionnables', () => {
    assert.match(source, /const ACTION_SEQUENCE_PROFILES = \[9, 13, 1, 11, 8, 6, 7, 4, 15\]/);
    assert.match(source, /\.control-group\.mecha-buildings \{ display: none !important; \}/);
});
