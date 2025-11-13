// API Configuration
const API_URL = 'http://localhost:5000/api';

// State Management
let currentCustomerToken = null;
let allTokens = [];
let currentServing = null;
let selectedCounter = '1';

// DOM Elements
const customerNameInput = document.getElementById('customerName');
const serviceTypeSelect = document.getElementById('serviceType');
const getTokenBtn = document.getElementById('getTokenBtn');
const tokenInfo = document.getElementById('tokenInfo');
const tokenDisplay = document.getElementById('tokenDisplay');
const positionInfo = document.getElementById('positionInfo');
const cancelTokenBtn = document.getElementById('cancelTokenBtn');
const currentTokenDisplay = document.getElementById('currentToken');
const totalInQueueDisplay = document.getElementById('totalInQueue');
const averageWaitDisplay = document.getElementById('averageWait');
const queueListDiv = document.getElementById('queueList');
const counterSelect = document.getElementById('counterNumber');
const callNextBtn = document.getElementById('callNextBtn');
const skipTokenBtn = document.getElementById('skipTokenBtn');
const servedCountDisplay = document.getElementById('servedCount');
const skippedCountDisplay = document.getElementById('skippedCount');
const pendingCountDisplay = document.getElementById('pendingCount');
const refreshBtn = document.getElementById('refreshBtn');
const resetBtn = document.getElementById('resetBtn');

// Event Listeners
getTokenBtn.addEventListener('click', getToken);
cancelTokenBtn.addEventListener('click', cancelToken);
callNextBtn.addEventListener('click', callNextToken);
skipTokenBtn.addEventListener('click', skipToken);
refreshBtn.addEventListener('click', refreshQueue);
resetBtn.addEventListener('click', resetAllTokens);
counterSelect.addEventListener('change', (e) => {
    selectedCounter = e.target.value;
});

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    refreshQueue();
    // Auto-refresh queue every 2 seconds
    setInterval(refreshQueue, 2000);
});

/**
 * Get a new token for the customer
 */
async function getToken() {
    const name = customerNameInput.value.trim();
    const service = serviceTypeSelect.value;

    if (!name) {
        showAlert('Please enter your name', 'error');
        return;
    }

    try {
        const response = await fetch(`${API_URL}/tokens`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                customer_name: name,
                service_type: service,
            }),
        });

        if (!response.ok) {
            throw new Error('Failed to get token');
        }

        const data = await response.json();
        currentCustomerToken = data.token_number;

        // Update UI
        tokenDisplay.textContent = `T-${String(currentCustomerToken).padStart(4, '0')}`;
        updatePosition();
        tokenInfo.classList.remove('hidden');
        getTokenBtn.disabled = true;
        customerNameInput.disabled = true;
        serviceTypeSelect.disabled = true;

        showAlert(`Token T-${String(currentCustomerToken).padStart(4, '0')} issued successfully!`, 'success');
        refreshQueue();
    } catch (error) {
        console.error('Error getting token:', error);
        showAlert('Error getting token. Please try again.', 'error');
    }
}

/**
 * Cancel the customer's token
 */
async function cancelToken() {
    if (!currentCustomerToken) return;

    if (!confirm('Are you sure you want to cancel your token?')) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/tokens/${currentCustomerToken}`, {
            method: 'DELETE',
        });

        if (!response.ok) {
            throw new Error('Failed to cancel token');
        }

        // Reset UI
        currentCustomerToken = null;
        tokenInfo.classList.add('hidden');
        getTokenBtn.disabled = false;
        customerNameInput.disabled = false;
        serviceTypeSelect.disabled = false;
        customerNameInput.value = '';

        showAlert('Token cancelled successfully', 'success');
        refreshQueue();
    } catch (error) {
        console.error('Error cancelling token:', error);
        showAlert('Error cancelling token. Please try again.', 'error');
    }
}

/**
 * Call the next token (staff function)
 */
async function callNextToken() {
    try {
        const response = await fetch(`${API_URL}/tokens/call-next`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                counter_number: selectedCounter,
            }),
        });

        if (!response.ok) {
            throw new Error('No more tokens in queue');
        }

        const data = await response.json();
        showAlert(`Calling Token: T-${String(data.token_number).padStart(4, '0')}`, 'success');
        refreshQueue();
    } catch (error) {
        console.error('Error calling next token:', error);
        showAlert('No more tokens in queue or error occurred', 'error');
    }
}

/**
 * Skip the current token (staff function)
 */
async function skipToken() {
    try {
        const response = await fetch(`${API_URL}/tokens/skip`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                counter_number: selectedCounter,
            }),
        });

        if (!response.ok) {
            throw new Error('Failed to skip token');
        }

        showAlert('Token skipped successfully', 'success');
        refreshQueue();
    } catch (error) {
        console.error('Error skipping token:', error);
        showAlert('Error skipping token', 'error');
    }
}

/**
 * Refresh the queue display
 */
async function refreshQueue() {
    try {
        const response = await fetch(`${API_URL}/tokens`);

        if (!response.ok) {
            throw new Error('Failed to fetch tokens');
        }

        const data = await response.json();
        allTokens = data.tokens;
        currentServing = data.current_serving;

        // Update statistics
        updateStatistics(data);

        // Update queue display
        updateQueueDisplay();

        // Update customer position if they have a token
        if (currentCustomerToken) {
            updatePosition();
        }
    } catch (error) {
        console.error('Error refreshing queue:', error);
    }
}

/**
 * Update statistics display
 */
function updateStatistics(data) {
    currentTokenDisplay.textContent = currentServing
        ? `T-${String(currentServing).padStart(4, '0')}`
        : 'None';

    const waitingTokens = data.tokens.filter(t => t.status === 'waiting');
    totalInQueueDisplay.textContent = waitingTokens.length;
    
    // Calculate average wait time (simple estimate)
    const avgWait = waitingTokens.length > 0 ? Math.ceil(waitingTokens.length * 3) : 0;
    averageWaitDisplay.textContent = avgWait > 0 ? `~${avgWait} min` : 'No wait';

    // Update summary stats
    const served = data.tokens.filter(t => t.status === 'served').length;
    const skipped = data.tokens.filter(t => t.status === 'skipped').length;
    const pending = data.tokens.filter(t => t.status === 'waiting').length;

    servedCountDisplay.textContent = served;
    skippedCountDisplay.textContent = skipped;
    pendingCountDisplay.textContent = pending;
}

/**
 * Update queue display
 */
function updateQueueDisplay() {
    if (allTokens.length === 0) {
        queueListDiv.innerHTML = '<p class="empty-state">No tokens in queue</p>';
        return;
    }

    queueListDiv.innerHTML = '';

    // Show current serving token at top
    if (currentServing) {
        const currentToken = allTokens.find(t => t.token_number === currentServing);
        if (currentToken) {
            queueListDiv.appendChild(createQueueItem(currentToken, true));
        }
    }

    // Show waiting tokens
    const waitingTokens = allTokens
        .filter(t => t.status === 'waiting')
        .sort((a, b) => a.token_number - b.token_number);

    if (waitingTokens.length === 0 && currentServing) {
        const emptyMsg = document.createElement('p');
        emptyMsg.className = 'empty-state';
        emptyMsg.textContent = 'Queue is empty';
        queueListDiv.appendChild(emptyMsg);
    } else {
        waitingTokens.forEach(token => {
            queueListDiv.appendChild(createQueueItem(token, false));
        });
    }
}

/**
 * Create a queue item element
 */
function createQueueItem(token, isCurrent) {
    const item = document.createElement('div');
    item.className = `queue-item ${isCurrent ? 'current' : ''} ${token.status === 'served' ? 'served' : ''}`;

    const info = document.createElement('div');
    info.className = 'queue-item-info';

    const tokenNum = document.createElement('div');
    tokenNum.className = 'queue-item-token';
    tokenNum.textContent = `T-${String(token.token_number).padStart(4, '0')}`;

    const name = document.createElement('div');
    name.className = 'queue-item-name';
    name.textContent = token.customer_name;

    const service = document.createElement('div');
    service.className = 'queue-item-service';
    service.textContent = capitalizeFirstLetter(token.service_type);

    info.appendChild(tokenNum);
    info.appendChild(name);
    info.appendChild(service);

    const status = document.createElement('div');
    status.className = `queue-item-status status-${token.status}`;
    status.textContent = isCurrent ? 'Now Serving' : capitalizeFirstLetter(token.status);

    item.appendChild(info);
    item.appendChild(status);

    return item;
}

/**
 * Update customer's position in queue
 */
function updatePosition() {
    if (!currentCustomerToken) return;

    const token = allTokens.find(t => t.token_number === currentCustomerToken);
    if (!token) {
        positionInfo.textContent = 'Token not found';
        return;
    }

    if (token.token_number === currentServing) {
        positionInfo.textContent = 'Now Serving!';
        positionInfo.style.color = 'var(--success-color)';
    } else {
        const position = allTokens
            .filter(t => t.status === 'waiting' && t.token_number < currentCustomerToken)
            .length + 1;
        positionInfo.textContent = `${position}`;
        positionInfo.style.color = '';
    }
}

/**
 * Reset all tokens (admin function)
 */
async function resetAllTokens() {
    if (!confirm('Are you sure you want to reset all tokens? This action cannot be undone.')) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/tokens/reset`, {
            method: 'POST',
        });

        if (!response.ok) {
            throw new Error('Failed to reset tokens');
        }

        // Reset customer UI
        currentCustomerToken = null;
        tokenInfo.classList.add('hidden');
        getTokenBtn.disabled = false;
        customerNameInput.disabled = false;
        serviceTypeSelect.disabled = false;
        customerNameInput.value = '';

        showAlert('All tokens have been reset', 'success');
        refreshQueue();
    } catch (error) {
        console.error('Error resetting tokens:', error);
        showAlert('Error resetting tokens', 'error');
    }
}

/**
 * Utility function to show alerts
 */
function showAlert(message, type = 'info') {
    // Create alert element
    const alert = document.createElement('div');
    alert.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 6px;
        font-weight: 600;
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
        box-shadow: var(--shadow-lg);
    `;

    if (type === 'success') {
        alert.style.backgroundColor = 'var(--success-color)';
        alert.style.color = 'white';
    } else if (type === 'error') {
        alert.style.backgroundColor = 'var(--danger-color)';
        alert.style.color = 'white';
    } else {
        alert.style.backgroundColor = 'var(--primary-color)';
        alert.style.color = 'white';
    }

    alert.textContent = message;
    document.body.appendChild(alert);

    // Remove alert after 3 seconds
    setTimeout(() => {
        alert.remove();
    }, 3000);
}

/**
 * Capitalize first letter of a string
 */
function capitalizeFirstLetter(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}
