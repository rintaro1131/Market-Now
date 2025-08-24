// Market Now (EOD) - Background Service Worker

const DEFAULT_SETTINGS = {
  pollMinutes: 5,
  fxProvider: "frankfurter"
};

const ALARM_NAME = "marketDataUpdate";

// Utility function for safe number parsing
function safeNumber(value) {
  const num = parseFloat(value);
  return isFinite(num) ? num : null;
}

// Fetch with timeout
async function fetchJson(url, timeoutMs = 7000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

async function fetchText(url, timeoutMs = 7000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.text();
  } catch (error) {
    clearTimeout(timeoutId);
    throw error;
  }
}

// Fetch USD/JPY exchange rate
async function fetchUsdJpy(provider) {
  try {
    if (provider === "frankfurter") {
      const data = await fetchJson("https://api.frankfurter.dev/latest?from=USD&to=JPY");
      return safeNumber(data.rates?.JPY);
    } else {
      const data = await fetchJson("https://open.er-api.com/v6/latest/USD");
      return safeNumber(data.rates?.JPY);
    }
  } catch (error) {
    console.warn(`Failed to fetch USD/JPY from ${provider}:`, error);
    throw error;
  }
}

// Fetch cryptocurrency prices from Coinbase
async function fetchCrypto() {
  try {
    const [btcUsd, btcJpy, ethUsd, ethJpy] = await Promise.all([
      fetchJson("https://api.coinbase.com/v2/prices/BTC-USD/spot"),
      fetchJson("https://api.coinbase.com/v2/prices/BTC-JPY/spot"),
      fetchJson("https://api.coinbase.com/v2/prices/ETH-USD/spot"),
      fetchJson("https://api.coinbase.com/v2/prices/ETH-JPY/spot")
    ]);

    return {
      btc: {
        usd: safeNumber(btcUsd.data?.amount),
        jpy: safeNumber(btcJpy.data?.amount)
      },
      eth: {
        usd: safeNumber(ethUsd.data?.amount),
        jpy: safeNumber(ethJpy.data?.amount)
      }
    };
  } catch (error) {
    console.warn("Failed to fetch crypto data:", error);
    throw error;
  }
}

// Fetch S&P 500 EOD data from Stooq
async function fetchSp500() {
  try {
    const csvText = await fetchText("https://stooq.com/q/d/l/?s=%5Espx&i=d");
    const lines = csvText.trim().split('\n');
    
    if (lines.length < 2) {
      throw new Error("Invalid CSV format");
    }
    
    // Get the last line (most recent data)
    const lastLine = lines[lines.length - 1];
    const columns = lastLine.split(',');
    
    if (columns.length < 5) {
      throw new Error("Invalid CSV row format");
    }
    
    // CSV format: Date,Open,High,Low,Close,Volume
    const date = columns[0];
    const close = safeNumber(columns[4]);
    
    return {
      close,
      date
    };
  } catch (error) {
    console.warn("Failed to fetch S&P 500 data:", error);
    throw error;
  }
}

// Main data fetching function
async function fetchAll() {
  console.log("Starting market data fetch...");
  
  try {
    // Get current settings
    const { pollMinutes = 5, fxProvider = "frankfurter" } = await chrome.storage.sync.get(DEFAULT_SETTINGS);
    
    // Get existing data for fallback
    const existingData = await chrome.storage.local.get();
    
    let hasErrors = false;
    let usd_jpy = existingData.usd_jpy || null;
    let crypto = { btc: existingData.btc || {}, eth: existingData.eth || {} };
    let sp500 = existingData.sp500 || {};
    
    // Fetch USD/JPY with fallback
    try {
      usd_jpy = await fetchUsdJpy(fxProvider);
    } catch (error) {
      console.warn(`Primary FX provider ${fxProvider} failed, trying fallback...`);
      hasErrors = true;
      
      try {
        const fallbackProvider = fxProvider === "frankfurter" ? "er-api" : "frankfurter";
        usd_jpy = await fetchUsdJpy(fallbackProvider);
        hasErrors = false; // Success with fallback
      } catch (fallbackError) {
        console.warn("Fallback FX provider also failed:", fallbackError);
        hasErrors = true;
      }
    }
    
    // Fetch crypto data
    try {
      crypto = await fetchCrypto();
    } catch (error) {
      console.warn("Crypto fetch failed, keeping existing data");
      hasErrors = true;
    }
    
    // Fetch S&P 500 data
    try {
      sp500 = await fetchSp500();
    } catch (error) {
      console.warn("S&P 500 fetch failed, keeping existing data");
      hasErrors = true;
    }
    
    // Save data to storage
    const dataToSave = {
      updatedAt: Date.now(),
      sources: { 
        fx: fxProvider, 
        crypto: "coinbase", 
        spx: "stooq" 
      },
      stale: hasErrors,
      usd_jpy,
      sp500,
      btc: crypto.btc,
      eth: crypto.eth
    };
    
    await chrome.storage.local.set(dataToSave);
    console.log("Market data updated successfully", dataToSave);
    
  } catch (error) {
    console.error("Failed to fetch market data:", error);
    
    // Mark data as stale if we have existing data
    const existingData = await chrome.storage.local.get();
    if (existingData.updatedAt) {
      await chrome.storage.local.set({
        ...existingData,
        stale: true,
        updatedAt: Date.now()
      });
    }
  }
}

// Setup periodic alarms
async function setupAlarm() {
  const { pollMinutes = 5 } = await chrome.storage.sync.get(['pollMinutes']);
  
  // Clear existing alarm
  await chrome.alarms.clear(ALARM_NAME);
  
  // Create new alarm (minimum 1 minute)
  const intervalMinutes = Math.max(1, Math.min(30, pollMinutes));
  await chrome.alarms.create(ALARM_NAME, {
    delayInMinutes: intervalMinutes,
    periodInMinutes: intervalMinutes
  });
  
  console.log(`Alarm set for every ${intervalMinutes} minutes`);
}

// Extension lifecycle events
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log("Extension installed/updated:", details.reason);
  
  // Set default settings on fresh install
  if (details.reason === 'install') {
    await chrome.storage.sync.set(DEFAULT_SETTINGS);
    console.log("Default settings saved");
  }
  
  // Setup alarm and fetch initial data
  await setupAlarm();
  await fetchAll();
});

chrome.runtime.onStartup.addListener(async () => {
  console.log("Extension startup");
  await setupAlarm();
});

// Alarm listener
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    console.log("Alarm triggered, fetching market data");
    fetchAll();
  }
});

// Message handling from popup and options
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'fetchNow') {
    console.log("Manual refresh requested from popup");
    fetchAll().then(() => {
      sendResponse({ success: true });
    }).catch((error) => {
      console.error("Manual fetch failed:", error);
      sendResponse({ success: false, error: error.message });
    });
    return true; // Keep message channel open for async response
  }
  
  if (message.action === 'settingsChanged') {
    console.log("Settings changed, updating alarm");
    setupAlarm().then(() => {
      sendResponse({ success: true });
    }).catch((error) => {
      console.error("Failed to update alarm:", error);
      sendResponse({ success: false, error: error.message });
    });
    return true;
  }
});