console.log("Listen to Page background.js loaded");

chrome.commands.on.addListener(async (command) => {
  if (command === 'toggle-reading') {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return;

      // Ensure content.js is injected
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['content.js']
        });
      } catch (e) {
        console.log("Script injection note:", e);
      }

      // Check current status of the content script
      chrome.tabs.sendMessage(tab.id, { action: 'ltp-get-status' }, (response) => {
        if (chrome.runtime.lastError) {
          console.log("Error getting status:", chrome.runtime.lastError.message);
          return;
        }

        const isPlaying = response && response.isPlaying;
        const isPaused = response && response.isPaused;

        let targetAction = 'ltp-start';
        if (isPlaying && !isPaused) {
          targetAction = 'ltp-stop';
        } else if (isPlaying && isPaused) {
          targetAction = 'ltp-resume';
        } else {
          targetAction = 'ltp-start';
        }

        chrome.tabs.sendMessage(tab.id, { action: targetAction }, (res) => {
          if (chrome.runtime.lastError) {
            console.log("Error executing action:", chrome.runtime.lastError.message);
          }
        });
      });
    } catch (err) {
      console.error("Error handling toggle-reading command:", err);
    }
  }
});
