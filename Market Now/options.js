// Market Now (EOD) - Options Script

// Default settings
const DEFAULT_SETTINGS = {
  pollMinutes: 5,
  fxProvider: "frankfurter"
};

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

// Show toast notification
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  const toastMessage = document.getElementById('toastMessage');
  
  if (!toast || !toastMessage) return;
  
  toastMessage.textContent = message;
  toast.className = `toast ${type}`;
  toast.classList.add('show');
  
  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// Load current settings
async function loadSettings() {
  try {
    console.log('Loading settings...');
    
    // Load sync settings
    const syncSettings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
    console.log('Loaded sync settings:', syncSettings);
    
    // Load local data for status display
    const localData = await chrome.storage.local.get();
    console.log('Loaded local data:', localData);
    
    // Update form values
    const pollMinutesSlider = document.getElementById('pollMinutes');
    const pollMinutesValue = document.getElementById('pollMinutesValue');
    
    if (pollMinutesSlider && pollMinutesValue) {
      pollMinutesSlider.value = syncSettings.pollMinutes || 5;
      pollMinutesValue.textContent = syncSettings.pollMinutes || 5;
    }
    
    // Update FX provider radio buttons
    const fxProviderRadios = document.querySelectorAll('input[name="fxProvider"]');
    fxProviderRadios.forEach(radio => {
      if (radio.value === (syncSettings.fxProvider || 'frankfurter')) {
        radio.checked = true;
      }
    });
    
    // Update status display
    updateStatus(localData, syncSettings);
    
  } catch (error) {
    console.error('Failed to load settings:', error);
    showToast('設定の読み込みに失敗しました', 'error');
  }
}

// Update status display
function updateStatus(localData, settings) {
  // Last update
  const lastUpdateElement = document.getElementById('lastUpdate');
  if (lastUpdateElement) {
    lastUpdateElement.textContent = formatDateTime(localData.updatedAt);
  }
  
  // Data status
  const dataStatusElement = document.getElementById('dataStatus');
  if (dataStatusElement) {
    if (!localData.updatedAt) {
      dataStatusElement.textContent = '未取得';
      dataStatusElement.style.color = 'var(--text-secondary)';
    } else if (localData.stale) {
      dataStatusElement.textContent = '古いデータ';
      dataStatusElement.style.color = 'var(--warning-color)';
    } else {
      dataStatusElement.textContent = '正常';
      dataStatusElement.style.color = 'var(--success-color)';
    }
  }
  
  // Next update (approximate)
  const nextUpdateElement = document.getElementById('nextUpdate');
  if (nextUpdateElement && localData.updatedAt) {
    const nextUpdate = new Date(localData.updatedAt + (settings.pollMinutes || 5) * 60 * 1000);
    nextUpdateElement.textContent = formatDateTime(nextUpdate.getTime());
  } else if (nextUpdateElement) {
    nextUpdateElement.textContent = '--';
  }
}

// Save settings
async function saveSettings(formData) {
  try {
    console.log('Saving settings:', formData);
    
    // Save to sync storage
    await chrome.storage.sync.set(formData);
    
    // Notify background script about settings change
    const response = await chrome.runtime.sendMessage({ 
      action: 'settingsChanged' 
    });
    
    if (response.success) {
      showToast('設定を保存しました');
      console.log('Settings saved successfully');
      
      // Reload settings to update status
      setTimeout(loadSettings, 1000);
    } else {
      throw new Error(response.error || 'Unknown error');
    }
    
  } catch (error) {
    console.error('Failed to save settings:', error);
    showToast('設定の保存に失敗しました', 'error');
  }
}

// Reset to default settings
async function resetSettings() {
  try {
    console.log('Resetting to default settings');
    
    await chrome.storage.sync.set(DEFAULT_SETTINGS);
    
    // Notify background script
    const response = await chrome.runtime.sendMessage({ 
      action: 'settingsChanged' 
    });
    
    if (response.success) {
      showToast('設定をリセットしました');
      loadSettings(); // Reload form
    } else {
      throw new Error(response.error || 'Unknown error');
    }
    
  } catch (error) {
    console.error('Failed to reset settings:', error);
    showToast('設定のリセットに失敗しました', 'error');
  }
}

// Manual refresh
async function refreshData() {
  try {
    console.log('Requesting manual refresh...');
    
    const response = await chrome.runtime.sendMessage({ action: 'fetchNow' });
    
    if (response.success) {
      showToast('データを更新しました');
      
      // Reload status after a delay
      setTimeout(loadSettings, 2000);
    } else {
      throw new Error(response.error || 'Unknown error');
    }
    
  } catch (error) {
    console.error('Failed to refresh data:', error);
    showToast('データの更新に失敗しました', 'error');
  }
}

// Initialize options page
document.addEventListener('DOMContentLoaded', () => {
  console.log('Options page DOM loaded');
  
  // Load initial settings
  loadSettings();
  
  // Set up slider update
  const pollMinutesSlider = document.getElementById('pollMinutes');
  const pollMinutesValue = document.getElementById('pollMinutesValue');
  
  if (pollMinutesSlider && pollMinutesValue) {
    pollMinutesSlider.addEventListener('input', (e) => {
      pollMinutesValue.textContent = e.target.value;
    });
  }
  
  // Set up form submission
  const settingsForm = document.getElementById('settingsForm');
  if (settingsForm) {
    settingsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const formData = new FormData(settingsForm);
      const settings = {
        pollMinutes: parseInt(formData.get('pollMinutes'), 10),
        fxProvider: formData.get('fxProvider')
      };
      
      // Validate settings
      settings.pollMinutes = Math.max(1, Math.min(30, settings.pollMinutes || 5));
      
      if (!['frankfurter', 'er-api'].includes(settings.fxProvider)) {
        settings.fxProvider = 'frankfurter';
      }
      
      // Add loading state
      const saveBtn = document.getElementById('saveBtn');
      if (saveBtn) {
        saveBtn.classList.add('loading');
        saveBtn.disabled = true;
      }
      
      try {
        await saveSettings(settings);
      } finally {
        if (saveBtn) {
          saveBtn.classList.remove('loading');
          saveBtn.disabled = false;
        }
      }
    });
  }
  
  // Set up reset button
  const resetBtn = document.getElementById('resetBtn');
  if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
      if (confirm('設定をデフォルト値にリセットしますか？')) {
        resetBtn.classList.add('loading');
        resetBtn.disabled = true;
        
        try {
          await resetSettings();
        } finally {
          resetBtn.classList.remove('loading');
          resetBtn.disabled = false;
        }
      }
    });
  }
  
  // Set up refresh button
  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      refreshBtn.classList.add('loading');
      refreshBtn.disabled = true;
      
      try {
        await refreshData();
      } finally {
        refreshBtn.classList.remove('loading');
        refreshBtn.disabled = false;
      }
    });
  }
  
  // Set up feedback link
  const feedbackLink = document.getElementById('feedbackLink');
  if (feedbackLink) {
    feedbackLink.addEventListener('click', (e) => {
      e.preventDefault();
      showToast('フィードバックは GitHub Issues でお送りください');
    });
  }
  
  // Listen for storage changes
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local') {
      console.log('Local storage changed, updating status');
      loadSettings();
    }
  });
  
  console.log('Options page initialized');
});