/**
 * Devvio Auth Portal — front-end controller.
 *
 * Wires up the single-page UI, talks to the local `/api/*` proxy, and
 * keeps the access token in-memory only (cleared on reload/logout).
 */

// === Constants ===
const TEST_COIN_ID = '19235218356655104';
const TEST_COIN_CREATE_AMOUNT = 100;

const VIEWS = ['login-view', 'register-view', 'confirm-view', 'dashboard-view'];
const TABS = {
    'login-view': 'tab-login',
    'register-view': 'tab-register',
    'dashboard-view': 'tab-dashboard',
};

// Devvio returns `code: 4030` on a successful registration to signal
// "account created, awaiting email confirmation". Everything else with
// an explicit `code` field is treated as a failure.
const DEVVIO_REGISTRATION_PENDING_CODE = 4030;

// === Module state ===
const state = {
    accessToken: null,
    usernameToConfirm: null,
};

// === DOM cache ===
const $ = (id) => document.getElementById(id);
const el = {};

// === API client ===
const api = {
    async request(path, { body, auth = false } = {}) {
        const headers = { 'Content-Type': 'application/json' };
        if (auth) {
            if (!state.accessToken) throw new Error('Not authenticated.');
            headers['Authorization'] = `Bearer ${state.accessToken}`;
        }
        const response = await fetch(path, {
            method: 'POST',
            headers,
            body: JSON.stringify(body || {}),
        });
        return interpretResponse(response);
    },
    register: (data) => api.request('/api/register', { body: data }),
    confirm: (data) => api.request('/api/confirm', { body: data }),
    login: (data) => api.request('/api/login', { body: data }),
    checkBalance: () => api.request('/api/checkBalance', { body: { coinIds: [TEST_COIN_ID] }, auth: true }),
    createAsset: () => api.request('/api/createAsset', {
        body: {
            coinId: Number(TEST_COIN_ID),
            amount: TEST_COIN_CREATE_AMOUNT,
            clientId: crypto.randomUUID(),
        },
        auth: true,
    }),
};

/**
 * Normalize a proxy response into `{ success, result, error }`. Mirrors
 * the Devvio docs' `check_devvio_response` pattern.
 */
async function interpretResponse(response) {
    let result;
    try {
        result = await response.json();
    } catch {
        return { success: false, result: null, error: 'Failed to parse JSON response.' };
    }

    if (!response.ok) {
        const message = (result && result.message) || 'Request failed';
        return { success: false, result, error: `HTTP ${response.status}: ${message}` };
    }

    if (result && typeof result === 'object' && 'code' in result) {
        if (result.code === DEVVIO_REGISTRATION_PENDING_CODE) {
            return { success: true, result, error: null };
        }
        return { success: false, result, error: result.message || 'Unknown API error' };
    }

    return { success: true, result, error: null };
}

// === UI helpers ===
function showMessage(message, type = 'error') {
    el.messageArea.textContent = message;
    const base = 'p-4 rounded-lg mb-6 text-sm';
    el.messageArea.className = type === 'error'
        ? `${base} bg-red-100 text-red-700`
        : `${base} bg-green-100 text-green-700`;
    el.messageArea.classList.remove('hidden');
}

function hideMessage() {
    el.messageArea.classList.add('hidden');
    el.messageArea.textContent = '';
}

const TAB_ACTIVE_CLASSES = ['border-blue-500', 'text-blue-600'];
const TAB_IDLE_CLASSES = ['border-transparent', 'text-gray-500', 'hover:text-gray-700', 'hover:border-gray-300'];

function showView(viewId) {
    hideMessage();

    VIEWS.forEach((id) => $(id).classList.add('hidden'));
    Object.values(TABS).forEach((tabId) => {
        const tab = $(tabId);
        if (!tab) return;
        tab.classList.remove(...TAB_ACTIVE_CLASSES);
        tab.classList.add(...TAB_IDLE_CLASSES);
    });

    $(viewId).classList.remove('hidden');

    const activeTab = TABS[viewId] && $(TABS[viewId]);
    if (activeTab) {
        activeTab.classList.add(...TAB_ACTIVE_CLASSES);
        activeTab.classList.remove(...TAB_IDLE_CLASSES);
        if (TABS[viewId] === 'tab-dashboard') activeTab.classList.remove('hidden');
    }
}

function setButtonLoading(button, isLoading) {
    if (isLoading) {
        button.disabled = true;
        button.innerHTML = '<span class="animate-spin">⏳</span> Processing...';
    } else {
        button.disabled = false;
        button.innerHTML = button.dataset.originalText;
    }
}

/**
 * Run an async handler while toggling the given button's loading state.
 * Centralizes the try/catch/finally boilerplate across every form.
 */
async function withLoading(button, fn) {
    hideMessage();
    setButtonLoading(button, true);
    try {
        await fn();
    } catch (err) {
        showMessage('Network error: ' + err.message);
    } finally {
        setButtonLoading(button, false);
    }
}

// === Event handlers ===
function handleRegister(event) {
    event.preventDefault();
    const button = $('register-button');
    return withLoading(button, async () => {
        const { success, result, error } = await api.register({
            username: $('reg-username').value,
            password: $('reg-password').value,
            fullName: $('reg-fullname').value,
            email: $('reg-email').value,
        });
        if (!success) return showMessage(error);

        state.usernameToConfirm = result.username;
        showMessage(result.message || 'Registration successful! Check your email.', 'success');
        showView('confirm-view');
    });
}

function handleConfirm(event) {
    event.preventDefault();
    const button = $('confirm-button');
    return withLoading(button, async () => {
        const { success, error } = await api.confirm({
            username: state.usernameToConfirm,
            verifyCode: $('confirm-code').value,
        });
        if (!success) return showMessage(error);

        showMessage('Account confirmed successfully! Please log in.', 'success');
        showView('login-view');
        $('login-username').value = state.usernameToConfirm;
        state.usernameToConfirm = null;
    });
}

function handleLogin(event) {
    event.preventDefault();
    const button = $('login-button');
    return withLoading(button, async () => {
        const { success, result, error } = await api.login({
            username: $('login-username').value,
            password: $('login-password').value,
        });
        if (!success) return showMessage(error);

        state.accessToken = result.accessToken;
        $('dash-email').textContent = result.email;
        $('dash-username').textContent = result.username;
        $('dash-pub').textContent = result.pub;
        el.balanceDisplay.textContent = '';
        el.assetDisplay.textContent = '';
        showView('dashboard-view');
    });
}

function handleLogout() {
    state.accessToken = null;
    $('login-password').value = '';
    $('tab-dashboard').classList.add('hidden');
    showView('login-view');
    showMessage('You have been logged out.', 'success');
}

function handleCheckBalance() {
    const button = $('check-balance-button');
    if (!state.accessToken) return showMessage('You are not logged in.');
    el.balanceDisplay.textContent = 'Checking...';
    return withLoading(button, async () => {
        const { success, result, error } = await api.checkBalance();
        if (!success) {
            el.balanceDisplay.textContent = '';
            return showMessage(error);
        }
        const [first] = result.balances || [];
        el.balanceDisplay.textContent = first
            ? `Balance: ${first.balance} ${first.coinName}`
            : 'No balance found for Test Coin.';
    });
}

function handleCreateAsset() {
    const button = $('create-asset-button');
    if (!state.accessToken) return showMessage('You are not logged in.');
    el.assetDisplay.textContent = 'Creating asset...';
    return withLoading(button, async () => {
        const { success, result, error } = await api.createAsset();
        if (!success) {
            el.assetDisplay.textContent = '';
            return showMessage(error);
        }
        el.assetDisplay.textContent = `Success! Receipt: ${result.receiptUri}`;
        handleCheckBalance();
    });
}

// === Bootstrap ===
function cacheOriginalButtonText() {
    document.querySelectorAll('button[type="submit"], button[data-track-loading]').forEach((button) => {
        if (!button.dataset.originalText) button.dataset.originalText = button.innerHTML;
    });
}

function wireTabs() {
    document.querySelectorAll('[data-view]').forEach((button) => {
        button.addEventListener('click', () => showView(button.dataset.view));
    });
}

document.addEventListener('DOMContentLoaded', () => {
    Object.assign(el, {
        messageArea: $('message-area'),
        balanceDisplay: $('balance-display'),
        assetDisplay: $('asset-display'),
    });

    cacheOriginalButtonText();
    wireTabs();

    $('login-form').addEventListener('submit', handleLogin);
    $('register-form').addEventListener('submit', handleRegister);
    $('confirm-form').addEventListener('submit', handleConfirm);
    $('logout-button').addEventListener('click', handleLogout);
    $('check-balance-button').addEventListener('click', handleCheckBalance);
    $('create-asset-button').addEventListener('click', handleCreateAsset);

    showView('login-view');
});
