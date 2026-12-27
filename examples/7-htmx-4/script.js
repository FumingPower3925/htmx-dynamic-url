const appState = { userId: 'htmx4_1', itemId: 'h4_item_A' };

function updateDisplay() {
    document.getElementById('user-id').textContent = appState.userId;
    document.getElementById('item-id').textContent = appState.itemId;
}

function resolveAppVariable(varName) {
    return Object.prototype.hasOwnProperty.call(appState, varName) ? appState[varName] : undefined;
}

// Make sure to include the htmx library before this script
htmx.config.dynamicUrlResolver = resolveAppVariable;

function changeState() {
    appState.userId = `htmx4_${Math.random().toString(36).substring(2, 7)}`;
    appState.itemId = `h4_item_${Math.random() < 0.5 ? 'X' : 'Y'}`;
    updateDisplay();
}

document.addEventListener('DOMContentLoaded', () => {
    updateDisplay();
    document.getElementById('change-state-btn').addEventListener('click', changeState);
});
