// Market Now (EOD) - Popup Script

// Utility function for safe number parsing
function safeNumber(value) {
  const num = parseFloat(value);
  return isFinite(num) ? num : null;
}

// Format number with commas and specified decimal places
function formatNumber(value, decimals = 2) {
  if (value === null || value === undefined || !isFinite(value)) {
    return '--';
  }
  
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

// Format currency values
function formatUSD(value) {
  if (value === null || value === undefined || !isFinite(value)) {
    return '--';
  }
  return formatNumber(value, 2);
}

function formatJPY(value) {
  if (value === null || value === undefined || !isFinite(value)) {
    return '--';
  }
  return formatNumber(value, 2);
}

// Format date in Asia/Tokyo timezone
function formatDateTime(timestamp) {
  if (!timestamp) return '--';
  
  try {
    const date = new Date(timestamp);
    return new Intl.DateTimeFormat('ja-JP', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(date);
  } catch (error) {
    console.warn('Date formatting error:', error);
    return '--';
  }
}

// Format date only
function formatDate(dateString) {
  if (!dateString) return '--';
  
  try {
    // Assuming dateString is in YYYY-MM-DD format
    const [year, month, day] = dateString.split('-');
    return `${year}/${month}/${day}`;
  } catch (error) {
    console.warn('Date parsing error:', error);
    return dateString;
  }
}

// Update stale badge visibility
function updateStaleBadge(elementId, isStale) {
  const badge = document.getElementById(elementId);
  if (badge) {
    badge.classList.toggle('visible', isStale);
  }
}

// Update market data display
function updateDisplay(data) {
  console.log('Updating display with data:', data);
  
  const isStale = data.stale || false;
  
  // USD/JPY
  const usdJpyValue = document.getElementById('usdJpyValue');
  if (usdJpyValue) {
    usdJpyValue.textContent = formatJPY(data.usd_jpy);
  }
  updateStaleBadge('usdJpyStale', isStale);
  
  // S&P 500
  const sp500Value = document.getElementById('sp500Value');
  const sp500Date = document.getElementById('sp500Date');
  if (sp500Value) {
    sp500Value.textContent = formatUSD(data.sp500?.close);
  }
  if (sp500Date) {
    sp500Date.textContent = formatDate(data.sp500?.date);
  }
  updateStaleBadge('sp500Stale', isStale);
  
  // BTC
  const btcUsdValue = document.getElementById('btcUsdValue');
  const btcJpyValue = document.getElementById('btcJpyValue');
  if (btcUsdValue) {
    btcUsdValue.textContent = formatUSD(data.btc?.usd);
  }
  if (btcJpyValue) {
    btcJpyValue.textContent = formatJPY(data.btc?.jpy);
  }
  updateStaleBadge('btcStale', isStale);
  
  // ETH
  const ethUsdValue = document.getElementById('ethUsdValue');
  const ethJpyValue = document.getElementById('ethJpyValue');
  if (ethUsdValue) {
    ethUsdValue.textContent = formatUSD(data.eth?.usd);
  }
  if (ethJpyValue) {
    ethJpyValue.textContent = formatJPY(data.eth?.jpy);
  }
  updateStaleBadge('ethStale', isStale);
  
  // Last updated time
  const lastUpdated = document.getElementById('lastUpdated');
  if (lastUpdated) {
    lastUpdated.textContent = formatDateTime(data.updatedAt);
  }
}

// Load and display market data
async function loadData() {
  try {
    const data = await chrome.storage.local.get();
    console.log('Loaded data from storage:', data);
    
    if (data.updatedAt) {
      updateDisplay(data);
    } else {
      console.log('No data available, showing placeholder');
      // Show placeholder data
      updateDisplay({
        updatedAt: null,
        stale: false,
        usd_jpy: null,
        sp500: { close: null, date: null },
        btc: { usd: null, jpy: null },
        eth: { usd: null, jpy: null }
      });
    }
  } catch (error) {
    console.error('Failed to load data:', error);
  }
}

// Manual refresh function
async function refreshData() {
  const refreshBtn = document.getElementById('refreshBtn');
  const container = document.querySelector('.container');
  
  if (!refreshBtn || !container) return;
  
  try {
    // Add loading state
    container.classList.add('loading');
    refreshBtn.disabled = true;
    
    console.log('Requesting manual refresh...');
    
    // Send message to background script
    const response = await chrome.runtime.sendMessage({ action: 'fetchNow' });
    
    if (response.success) {
      console.log('Manual refresh successful');
      // Wait a bit for the data to be saved, then reload
      setTimeout(loadData, 1000);
    } else {
      console.warn('Manual refresh failed:', response.error);
    }
    
  } catch (error) {
    console.error('Failed to request manual refresh:', error);
  } finally {
    // Remove loading state
    container.classList.remove('loading');
    refreshBtn.disabled = false;
  }
}

// Open options page
function openOptions() {
  chrome.runtime.openOptionsPage();
}

// Initialize popup
document.addEventListener('DOMContentLoaded', () => {
  console.log('Popup DOM loaded');
  
  // Load initial data
  loadData();
  
  // Set up event listeners
  const refreshBtn = document.getElementById('refreshBtn');
  const optionsBtn = document.getElementById('optionsBtn');
  
  if (refreshBtn) {
    refreshBtn.addEventListener('click', refreshData);
  }
  
  if (optionsBtn) {
    optionsBtn.addEventListener('click', openOptions);
  }
  
  // Listen for storage changes (when background updates data)
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') {
      console.log('Storage changed, reloading data');
      loadData();
    }
  });
  
  console.log('Popup initialized');
});

// Handle runtime messages (if needed)
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'dataUpdated') {
    console.log('Received data update notification');
    loadData();
    sendResponse({ success: true });
  }
});