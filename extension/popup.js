document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('start-btn');
  const pauseBtn = document.getElementById('pause-btn');
  const stopBtn = document.getElementById('stop-btn');
  const voiceSelect = document.getElementById('voice-select');
  const speedSlider = document.getElementById('speed-slider');
  const speedValue = document.getElementById('speed-value');
  const statusDisplay = document.getElementById('status-display');

  let voices = [];
  function loadVoices() {
    voices = speechSynthesis.getVoices();
    voiceSelect.innerHTML = '<option value="">Default Voice</option>';
    voices.forEach((voice, index) => {
      const option = document.createElement('option');
      option.value = index;
      option.textContent = `${voice.name} (${voice.lang})`;
      voiceSelect.appendChild(option);
    });
    
    // Restore saved settings
    chrome.storage.local.get(['selectedVoiceIndex', 'speechSpeed'], (result) => {
      if (result.selectedVoiceIndex !== undefined) {
        voiceSelect.value = result.selectedVoiceIndex;
      }
      if (result.speechSpeed !== undefined) {
        speedSlider.value = result.speechSpeed;
        speedValue.textContent = `${parseFloat(result.speechSpeed).toFixed(1)}x`;
      }
    });
  }

  loadVoices();
  if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = loadVoices;
  }

  speedSlider.addEventListener('input', () => {
    const val = parseFloat(speedSlider.value).toFixed(1);
    speedValue.textContent = `${val}x`;
    chrome.storage.local.set({ speechSpeed: speedSlider.value });
  });

  voiceSelect.addEventListener('change', () => {
    chrome.storage.local.set({ selectedVoiceIndex: voiceSelect.value });
  });

  function setUIState(isPlaying, isPaused) {
    if (isPlaying) {
      startBtn.disabled = true;
      startBtn.style.opacity = '0.6';
      pauseBtn.disabled = false;
      pauseBtn.style.opacity = '1';
      stopBtn.disabled = false;
      stopBtn.style.opacity = '1';
      pauseBtn.textContent = isPaused ? "Resume" : "Pause";
    } else {
      startBtn.disabled = false;
      startBtn.style.opacity = '1';
      pauseBtn.disabled = true;
      pauseBtn.style.opacity = '0.6';
      stopBtn.disabled = true;
      stopBtn.style.opacity = '0.6';
      pauseBtn.textContent = "Pause";
    }
  }

  function updateStatus(res) {
    setUIState(res.isPlaying, res.isPaused);
    if (res.isPlaying && !res.isPaused) {
      statusDisplay.textContent = `Playing (${res.chunksLeft} chunks left)`;
    } else if (res.isPlaying && res.isPaused) {
      statusDisplay.textContent = `Paused (${res.chunksLeft} chunks left)`;
    } else {
      statusDisplay.textContent = "Ready";
    }
  }

  async function sendTabMessage(action) {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        statusDisplay.textContent = "Error: No active tab";
        return;
      }

      if (action === 'ltp-start') {
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content.js']
          });
        } catch (e) {
          console.log("Script injection note:", e);
        }
      }

      chrome.tabs.sendMessage(tab.id, { action }, (response) => {
        if (chrome.runtime.lastError) {
          statusDisplay.textContent = "Error: Cannot read this page";
          setUIState(false, false);
          return;
        }
        if (response) {
          updateStatus(response);
        }
      });
    } catch (err) {
      console.error(err);
      statusDisplay.textContent = "Error occurred";
    }
  }

  startBtn.addEventListener('click', () => {
    // Save chosen voice and speed to chrome.storage.local when Start is clicked
    chrome.storage.local.set({
      selectedVoiceIndex: voiceSelect.value,
      speechSpeed: speedSlider.value
    }, () => {
      statusDisplay.textContent = "Starting...";
      sendTabMessage('ltp-start');
    });
  });

  pauseBtn.addEventListener('click', () => {
    if (pauseBtn.textContent === "Resume") {
      sendTabMessage('ltp-resume');
    } else {
      sendTabMessage('ltp-pause');
    }
  });

  stopBtn.addEventListener('click', () => {
    sendTabMessage('ltp-stop');
    statusDisplay.textContent = "Stopped";
  });

  setUIState(false, false);
  sendTabMessage('ltp-get-status');
});
