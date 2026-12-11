console.log("Listen to Page content.js loaded");

function getReadableRoot() {
  // 1. Try document.querySelector('article')
  let el = document.querySelector('article');
  if (el) return el;

  // 2. Then main
  el = document.querySelector('main');
  if (el) return el;

  // 3. Then any element whose innerText is over 200 characters
  const allElements = document.querySelectorAll('p, div, section, article, main');
  for (const element of allElements) {
    if (element.innerText && element.innerText.trim().length > 200) {
      return element;
    }
  }

  // 4. Fall back to scanning div, section, article, main elements for whichever has the most text,
  // skipping anything whose class or id name looks like nav, footer, sidebar, menu, or ad.
  const candidateTags = document.querySelectorAll('div, section, article, main');
  const skipPattern = /nav|footer|sidebar|menu|ad/i;

  let bestElement = null;
  let maxTextLength = 0;

  for (const element of candidateTags) {
    const className = typeof element.className === 'string' ? element.className : '';
    const id = element.id || '';
    const identifier = `${className} ${id}`;

    if (skipPattern.test(identifier)) {
      continue;
    }

    const textLength = element.innerText ? element.innerText.trim().length : 0;
    if (textLength > maxTextLength) {
      maxTextLength = textLength;
      bestElement = element;
    }
  }

  return bestElement || document.body;
}

function extractText() {
  const root = getReadableRoot();
  if (!root) return "";

  const clone = root.cloneNode(true);

  // Remove script, style, nav, header, footer, forms, buttons, inputs
  const selectorsToRemove = 'script, style, nav, header, footer, form, button, input, select, textarea';
  const unwanted = clone.querySelectorAll(selectorsToRemove);
  unwanted.forEach(el => el.remove());

  const rawText = clone.innerText || clone.textContent || "";
  // Clean and whitespace-normalize
  return rawText.replace(/\s+/g, ' ').trim();
}

function chunkText(text, targetLength = 200) {
  if (!text) return [];

  // Split into sentences ending with . ! ?
  const sentenceRegex = /[^.!?]+[.!?]+(\s|$)/g;
  let matches = text.match(sentenceRegex);

  if (!matches) {
    matches = [text];
  }

  const chunks = [];
  let currentChunk = "";

  for (const sentence of matches) {
    if ((currentChunk + sentence).length > targetLength && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = sentence;
    } else {
      currentChunk += sentence;
    }
  }

  if (currentChunk.trim().length > 0) {
    chunks.push(currentChunk.trim());
  }

  // Refine chunks to ensure no single chunk is excessively long while respecting word boundaries
  const finalChunks = [];
  for (const chunk of chunks) {
    if (chunk.length <= targetLength * 1.5) {
      finalChunks.push(chunk);
    } else {
      const words = chunk.split(' ');
      let subChunk = '';
      for (const word of words) {
        if ((subChunk + ' ' + word).length > targetLength && subChunk.length > 0) {
          finalChunks.push(subChunk.trim());
          subChunk = word;
        } else {
          subChunk = subChunk ? subChunk + ' ' + word : word;
        }
      }
      if (subChunk.trim()) {
        finalChunks.push(subChunk.trim());
      }
    }
  }

  return finalChunks;
}

// TTS Queue State & Controls
let speechQueue = [];
let currentIndex = 0;
let isPlaying = false;
let isPaused = false;
let currentUtterance = null;

function start() {
  const text = extractText();
  speechQueue = chunkText(text);
  currentIndex = 0;
  if (speechQueue.length === 0) {
    console.log("No text found to speak.");
    return;
  }
  isPlaying = true;
  isPaused = false;
  speechSynthesis.cancel();
  speakNext();
}

function speakNext() {
  if (!isPlaying || isPaused) return;

  if (currentIndex >= speechQueue.length) {
    stop();
    return;
  }

  const chunkTextStr = speechQueue[currentIndex];
  currentUtterance = new SpeechSynthesisUtterance(chunkTextStr);

  currentUtterance.onend = () => {
    currentIndex++;
    speakNext();
  };

  currentUtterance.onerror = (event) => {
    console.error("SpeechSynthesis error:", event);
    currentIndex++;
    speakNext();
  };

  chrome.storage.local.get(['selectedVoiceIndex', 'speechSpeed'], (result) => {
    if (!isPlaying || isPaused) return;
    const voices = speechSynthesis.getVoices();
    if (result.selectedVoiceIndex !== undefined && voices[result.selectedVoiceIndex]) {
      currentUtterance.voice = voices[result.selectedVoiceIndex];
    }
    if (result.speechSpeed !== undefined) {
      currentUtterance.rate = parseFloat(result.speechSpeed);
    }
    speechSynthesis.speak(currentUtterance);
  });
}

function stop() {
  isPlaying = false;
  isPaused = false;
  currentIndex = 0;
  currentUtterance = null;
  speechSynthesis.cancel();
}

function pause() {
  if (!isPlaying || isPaused) return;
  isPaused = true;
  speechSynthesis.pause();
}

function resume() {
  if (!isPlaying || !isPaused) return;
  isPaused = false;
  speechSynthesis.resume();
}

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const getStatus = () => ({
    isPlaying,
    isPaused,
    chunksLeft: Math.max(0, speechQueue.length - currentIndex),
    totalChunks: speechQueue.length,
    currentIndex
  });

  switch (request.action) {
    case 'ltp-start':
      start();
      sendResponse(getStatus());
      break;
    case 'ltp-stop':
      stop();
      sendResponse(getStatus());
      break;
    case 'ltp-pause':
      pause();
      sendResponse(getStatus());
      break;
    case 'ltp-resume':
      resume();
      sendResponse(getStatus());
      break;
    case 'ltp-get-status':
      sendResponse(getStatus());
      break;
    default:
      sendResponse({ status: 'unknown-action', ...getStatus() });
      break;
  }
  return true;
});

// Stop speech immediately when navigating away or closing the tab
window.addEventListener('pagehide', () => {
  speechSynthesis.cancel();
});
