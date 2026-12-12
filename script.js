// Global state
const RECORDING_DURATION_MS = 5000;
const RECORD_BUTTON_LABEL = `🎤 錄音（最長 ${(RECORDING_DURATION_MS / 1000).toFixed(0)} 秒）`;
const STOP_RECORD_BUTTON_LABEL = '■ 停止錄音';
let tasksData = [];
let currentCategory = null;
let currentPhoneme = null;
let currentWordIndex = 0;
let currentWords = [];
let mediaRecorder = null;
let recordedChunks = [];
let isRecording = false;
let recordingStopController = null;
let recordingTimerInterval = null;
let recordingStartedAt = null;
let trackerFrameRequested = false;
let trackerFrameReady = false;
let trackerPendingCommands = [];
let recordingUrl = null;

// DOM Elements
const mainView = document.getElementById('mainView');
const categoryView = document.getElementById('categoryView');
const taskListView = document.getElementById('taskListView');
const practiceView = document.getElementById('practiceView');

const startBtn = document.getElementById('startBtn');
const backFromCategoryBtn = document.getElementById('backFromCategoryBtn');
const backFromTasksBtn = document.getElementById('backFromTasksBtn');
const backFromPracticeBtn = document.getElementById('backFromPracticeBtn');

const categoryList = document.getElementById('categoryList');
const categoryTitle = document.getElementById('categoryTitle');
const phonemeList = document.getElementById('phonemeList');
const practiceTitle = document.getElementById('practiceTitle');
const practiceImage = document.getElementById('practiceImage');
const imageCounter = document.getElementById('imageCounter');
const imageTotal = document.getElementById('imageTotal');
const wordOutput = document.getElementById('wordOutput');
const showWordBtn = document.getElementById('showWordBtn');
const recordBtn = document.getElementById('recordBtn');
const simulateMouthBtn = document.getElementById('simulateMouthBtn');
const articulationHintBtn = document.getElementById('articulationHintBtn');
const nextBtn = document.getElementById('nextBtn');
const retakeRecordingBtn = document.getElementById('retakeRecordingBtn');
const recordedAudio = document.getElementById('recordedAudio');
const playbackArea = document.getElementById('playbackArea');
const recordingFeedback = document.getElementById('recordingFeedback');
const recordingStatus = document.getElementById('recordingStatus');
const recordingTimer = document.getElementById('recordingTimer');
const recordingProgress = document.getElementById('recordingProgress');
const recordingTimerText = document.getElementById('recordingTimerText');
const practiceContent = document.querySelector('.practice-content');
const rightPanel = document.getElementById('rightPanel');
const vowelFeedbackCard = document.getElementById('vowelFeedbackCard');
const vowelTrackerFrame = document.getElementById('vowelTrackerFrame');
const trackerCameraOnBtn = document.getElementById('trackerCameraOnBtn');
const trackerCameraOffBtn = document.getElementById('trackerCameraOffBtn');
const trackerCameraStatus = document.getElementById('trackerCameraStatus');
const completionView = document.getElementById('completionView');
const playAgainBtn = document.getElementById('playAgainBtn');
const backToMainBtn = document.getElementById('backToMainBtn');
const hintCard = document.getElementById('hintCard');
const articulationHintText = document.getElementById('articulationHintText');

// Load tasks data on page load
document.addEventListener('DOMContentLoaded', () => {
    loadTasks();
    setupEventListeners();
});

// Setup event listeners
function setupEventListeners() {
    startBtn.addEventListener('click', goToCategories);
    backFromCategoryBtn.addEventListener('click', goToMain);
    backFromTasksBtn.addEventListener('click', goToCategories);
    backFromPracticeBtn.addEventListener('click', leavePractice);
    showWordBtn.addEventListener('click', showCurrentWord);
    recordBtn.addEventListener('click', toggleRecording);
    if (articulationHintBtn) articulationHintBtn.addEventListener('click', toggleArticulationHint);
    nextBtn.addEventListener('click', nextImage);
    retakeRecordingBtn.addEventListener('click', retakeRecording);
    playAgainBtn.addEventListener('click', restartPractice);
    backToMainBtn.addEventListener('click', goToMainFromCompletion);
    vowelTrackerFrame.addEventListener('load', handleTrackerFrameLoad);
    window.addEventListener('message', handleTrackerMessage);
    trackerCameraOnBtn.addEventListener('click', () => sendTrackerCommand('camera-open'));
    trackerCameraOffBtn.addEventListener('click', () => sendTrackerCommand('camera-close'));
    recordedAudio.addEventListener('play', syncTrackerReplay);
    recordedAudio.addEventListener('pause', stopTrackerReplay);
    recordedAudio.addEventListener('ended', stopTrackerReplay);
    recordedAudio.addEventListener('seeking', syncTrackerReplay);
    window.addEventListener('resize', () => {
        requestAnimationFrame(() => requestAnimationFrame(resizeTrackerFrame));
    });
}

function isVowelPractice() {
    return currentCategory === '元音';
}

function ensureTrackerLoaded() {
    if (trackerFrameRequested) return;
    trackerFrameRequested = true;
    vowelTrackerFrame.src = vowelTrackerFrame.dataset.src;
}

function handleTrackerFrameLoad() {
    if (!trackerFrameRequested) return;
    trackerFrameReady = true;
    flushTrackerCommands();
    requestAnimationFrame(resizeTrackerFrame);
}

function resizeTrackerFrame() {
    if (!trackerFrameReady || vowelFeedbackCard.hidden) return;
    const trackerContent = vowelTrackerFrame.contentDocument?.querySelector('.wrap');
    if (!trackerContent) return;

    const trackerCanvas = vowelTrackerFrame.contentDocument.querySelector('.tracker-chart-card canvas');
    if (trackerCanvas && !practiceContent.classList.contains('practice-content-single')) {
        const contentStyle = getComputedStyle(practiceContent);
        const panelStyle = getComputedStyle(rightPanel);
        const contentTop = Math.max(0, practiceContent.getBoundingClientRect().top);
        const pixels = value => Number.parseFloat(value) || 0;
        const contentPadding = pixels(contentStyle.paddingTop) + pixels(contentStyle.paddingBottom);
        const panelPadding = pixels(panelStyle.paddingTop) + pixels(panelStyle.paddingBottom);
        const panelBorders = pixels(panelStyle.borderTopWidth) + pixels(panelStyle.borderBottomWidth);
        const sectionHeight = vowelFeedbackCard.getBoundingClientRect().height;
        const frameHeight = vowelTrackerFrame.getBoundingClientRect().height;
        const availablePanelHeight = window.innerHeight - contentTop - contentPadding;
        const panelChrome = sectionHeight - frameHeight + panelPadding + panelBorders;
        const wrapChrome = trackerContent.getBoundingClientRect().height
            - trackerCanvas.getBoundingClientRect().height;
        const playbackReserve = 40; // Reserve room for playback controls after a take.
        const canvasHeight = availablePanelHeight - panelChrome - wrapChrome - playbackReserve;
        const aspectRatio = trackerCanvas.width / trackerCanvas.height;

        if (canvasHeight > 0 && aspectRatio > 0) {
            const maxWidth = `${Math.max(300, canvasHeight * aspectRatio)}px`;
            if (trackerCanvas.style.maxWidth !== maxWidth) {
                trackerCanvas.style.maxWidth = maxWidth;
            }
        }
    }

    const height = Math.ceil(trackerContent.getBoundingClientRect().height);
    if (height > 0) vowelTrackerFrame.style.height = `${height}px`;
}

function flushTrackerCommands() {
    if (!trackerFrameReady || !vowelTrackerFrame.contentWindow) return;
    const pending = trackerPendingCommands;
    trackerPendingCommands = [];
    pending.forEach(command => {
        vowelTrackerFrame.contentWindow.postMessage(command, location.origin);
    });
}

function sendTrackerCommand(type, details = {}) {
    if (!trackerFrameRequested) return;
    const command = { source: 'cantonese-practice', type, ...details };
    if (!trackerFrameReady || !vowelTrackerFrame.contentWindow) {
        trackerPendingCommands.push(command);
        return;
    }
    vowelTrackerFrame.contentWindow.postMessage(command, location.origin);
}

function handleTrackerMessage(event) {
    if (event.origin !== location.origin || event.source !== vowelTrackerFrame.contentWindow) return;
    const message = event.data;
    if (!message || message.source !== 'cantonese-vowel-tracker') return;

    if (message.type === 'ready') {
        trackerFrameReady = true;
        flushTrackerCommands();
    } else if (message.type === 'tracker-layout') {
        const height = Number(message.height);
        if (Number.isFinite(height) && height > 0) {
            vowelTrackerFrame.style.height = `${Math.ceil(height)}px`;
        }
    } else if (vowelFeedbackCard.hidden) {
        return;
    } else if (message.type === 'camera-state') {
        trackerCameraStatus.classList.remove('is-replaying');
        trackerCameraStatus.textContent = message.message || '鏡頭狀態未明';
        trackerCameraOnBtn.disabled = message.active || message.busy;
        trackerCameraOffBtn.disabled = !message.active || message.busy;
    } else if (message.type === 'replay-state') {
        trackerCameraStatus.classList.toggle('is-replaying', Boolean(message.active));
        trackerCameraStatus.textContent = message.active
            ? message.hasCameraFeedback
                ? '重播中：同步重現錄音時的鏡頭量度（不儲存影像）。'
                : '重播中：這段錄音未有鏡頭量度，只重播元音軌跡。'
            : message.cameraActive ? '鏡頭已開啟' : '鏡頭未開啟';
    } else if (message.type === 'tracker-error') {
        trackerCameraStatus.textContent = `即時追蹤提示：${message.message}`;
        requestAnimationFrame(resizeTrackerFrame);
    }
}

function setTrackerVisibility(visible) {
    if (visible) {
        vowelFeedbackCard.hidden = false;
        ensureTrackerLoaded();
        requestAnimationFrame(resizeTrackerFrame);
    } else {
        if (trackerFrameRequested) {
            trackerPendingCommands = [];
            sendTrackerCommand('stop');
            sendTrackerCommand('clear');
            sendTrackerCommand('camera-close');
        }
        vowelFeedbackCard.hidden = true;
        trackerCameraStatus.classList.remove('is-replaying');
        trackerCameraStatus.textContent = '鏡頭未開啟';
        trackerCameraOnBtn.disabled = false;
        trackerCameraOffBtn.disabled = true;
    }
    updatePracticePanelVisibility();
}

function updatePracticePanelVisibility() {
    const showRightPanel = !vowelFeedbackCard.hidden;
    rightPanel.hidden = !showRightPanel;
    practiceContent.classList.toggle('practice-content-single', !showRightPanel);
}

function syncTrackerReplay() {
    if (!isVowelPractice() || !recordedAudio.src) return;
    if (recordedAudio.paused) {
        sendTrackerCommand('replay-stop');
        return;
    }
    sendTrackerCommand('replay', {
        durationMs: Number.isFinite(recordedAudio.duration) ? recordedAudio.duration * 1000 : RECORDING_DURATION_MS,
        currentTimeMs: recordedAudio.currentTime * 1000
    });
}

function stopTrackerReplay() {
    if (isVowelPractice()) sendTrackerCommand('replay-stop');
}

// Load tasks from JSON
async function loadTasks() {
    try {
        const manifestResp = await fetch('data/index.json');
        if (!manifestResp.ok) throw new Error('No data manifest found');
        const files = await manifestResp.json();
        if (!Array.isArray(files)) throw new Error('Data manifest must be an array');
        const all = [];

        for (const f of files) {
            try {
                const r = await fetch(f);
                if (!r.ok) {
                    console.warn('Failed to load', f);
                    continue;
                }
                const text = await r.text();
                if (!text.trim()) {
                    console.warn('Skipping empty data file', f);
                    continue;
                }

                const part = JSON.parse(text);
                if (Array.isArray(part)) all.push(...part);
                else all.push(part);
            } catch (err) {
                console.warn('Error loading', f, err);
            }
        }

        tasksData = all;
        console.log('Loaded data files from manifest, total entries:', tasksData.length);
        if (tasksData.length === 0) throw new Error('No practice data found');
    } catch (error) {
        console.error('Error loading tasks:', error);
        wordOutput.innerHTML = '<p class="load-error">暫時未能載入練習內容，請重新整理頁面再試。</p>';
    }
}

// Navigation functions
function showView(view) {
    mainView.classList.remove('active');
    categoryView.classList.remove('active');
    taskListView.classList.remove('active');
    practiceView.classList.remove('active');
    completionView.classList.remove('active');
    view.classList.add('active');
}

function goToMain() {
    showView(mainView);
}

function goToCategories() {
    if (tasksData.length === 0) {
        alert('練習內容仍在載入中，請稍候再試。');
        return;
    }
    showView(categoryView);
    renderCategoryList();
}

function getMergedCategories() {
    const merged = new Map();

    tasksData.forEach((categoryItem) => {
        // Handle legacy/alternate format where items may be phoneme objects
        // (have `phoneme` directly) instead of wrapped in a `category` object.
        if (!categoryItem.category && categoryItem.phoneme) {
            const catName = '聲母';
            if (!merged.has(catName)) {
                merged.set(catName, { category: catName, phonemes: [] });
            }

            const targetCategory = merged.get(catName);
            const existingPhoneme = targetCategory.phonemes.find(p => p.phoneme === categoryItem.phoneme);
            if (!existingPhoneme) {
                // preserve any extra keys on legacy phoneme objects
                targetCategory.phonemes.push(Object.assign({}, categoryItem, { words: [...(categoryItem.words || [])] }));
            } else {
                existingPhoneme.words.push(...(categoryItem.words || []));
            }

            return;
        }

            if (!merged.has(categoryItem.category)) {
                merged.set(categoryItem.category, {
                    category: categoryItem.category,
                    phonemes: []
                });
            }

        const targetCategory = merged.get(categoryItem.category);
        (categoryItem.phonemes || []).forEach((phonemeItem) => {
            const existingPhoneme = targetCategory.phonemes.find(
                (p) => p.phoneme === phonemeItem.phoneme
            );

            if (!existingPhoneme) {
                // preserve any extra keys (e.g., mouth_shape_image, articulation_hint)
                targetCategory.phonemes.push(Object.assign({}, phonemeItem, { words: [...(phonemeItem.words || [])] }));
                return;
            }

            existingPhoneme.words.push(...(phonemeItem.words || []));
        });
    });

    return Array.from(merged.values());
}

function getCurrentPhonemeItem() {
    if (!currentCategory || !currentPhoneme) return null;
    const category = getMergedCategories().find(c => c.category === currentCategory);
    if (!category) return null;
    return category.phonemes.find(p => p.phoneme === currentPhoneme) || null;
}

function updateHintControls() {
    const phonemeItem = getCurrentPhonemeItem();
    const hasVowelHint = isVowelPractice() && Boolean(phonemeItem && phonemeItem.articulation_hint);
    simulateMouthBtn.hidden = !isVowelPractice();
    articulationHintBtn.hidden = !hasVowelHint;
    articulationHintBtn.setAttribute('aria-expanded', String(hasVowelHint));
}

function resetPracticeHints() {
    const phonemeItem = getCurrentPhonemeItem();
    const hint = isVowelPractice() ? phonemeItem?.articulation_hint : '';
    articulationHintText.textContent = hint || '';
    hintCard.hidden = !hint;
    articulationHintBtn.setAttribute('aria-expanded', String(Boolean(hint)));
    requestAnimationFrame(resizeTrackerFrame);
}

function toggleArticulationHint() {
    const phonemeItem = getCurrentPhonemeItem();
    if (!phonemeItem || !phonemeItem.articulation_hint) return;
    if (!hintCard.hidden) {
        hintCard.hidden = true;
        articulationHintText.textContent = '';
    } else {
        articulationHintText.textContent = phonemeItem.articulation_hint;
        hintCard.hidden = false;
    }
    articulationHintBtn.setAttribute('aria-expanded', String(!hintCard.hidden));
    requestAnimationFrame(resizeTrackerFrame);
}

function renderCategoryList() {
    categoryList.innerHTML = '';
    const mergedCategories = getMergedCategories();

    mergedCategories.forEach(categoryItem => {
        const btn = document.createElement('button');
        btn.className = 'phoneme-btn';
        btn.textContent = categoryItem.category;
        btn.addEventListener('click', () => goToTaskList(categoryItem.category));
        categoryList.appendChild(btn);
    });
}

function goToTaskList(category) {
    currentCategory = category;
    categoryTitle.textContent = `${category} - 選擇音素`;
    showView(taskListView);
    renderPhonemeList();
}

function leavePractice() {
    resetRecording();
    setTrackerVisibility(false);
    goToTaskList(currentCategory);
}

function renderPhonemeList() {
    phonemeList.innerHTML = '';
    const category = getMergedCategories().find(c => c.category === currentCategory);
    if (!category) return;

    category.phonemes.forEach(phonemeItem => {
        const btn = document.createElement('button');
        btn.className = 'phoneme-btn';
        btn.textContent = phonemeItem.phoneme;
        btn.addEventListener('click', () => startPractice(phonemeItem.phoneme));
        phonemeList.appendChild(btn);
    });
}

function startPractice(phoneme) {
    currentPhoneme = phoneme;
    const category = getMergedCategories().find(c => c.category === currentCategory);
    if (!category) return;

    const phonemeItem = category.phonemes.find(p => p.phoneme === phoneme);
    if (!phonemeItem) return;

    currentWords = phonemeItem.words;
    currentWordIndex = 0;

    practiceTitle.textContent = `練習: ${phoneme}`;
    showView(practiceView);
    updateHintControls();
    setTrackerVisibility(isVowelPractice());
    displayCurrentImage();
    clearWordOutput();
    resetRecording();
}

function displayCurrentImage() {
    if (currentWords.length === 0) return;

    resetPracticeHints();
    const word = currentWords[currentWordIndex];
    setPracticeImage(word);
    practiceImage.style.objectFit = 'contain';
    practiceImage.style.objectPosition = 'center';
    imageCounter.textContent = currentWordIndex + 1;
    imageTotal.textContent = currentWords.length;
    nextBtn.textContent = currentWordIndex === currentWords.length - 1 ? '完成' : '下一個 →';
    clearWordOutput();
}

function getImageCandidates(word) {
    const candidates = [];
    const imagePath = word.image || '';

    if (imagePath) {
        candidates.push(imagePath);
    }

    if (imagePath.startsWith('img/')) {
        candidates.push(`img/元音/${imagePath.slice(4)}`);
    }

    const fileName = imagePath.split('/').pop();
    const phonemeFolder = currentPhoneme ? currentPhoneme.replace(/^\//, '').replace(/\/$/, '') : '';
    if (fileName && phonemeFolder) {
        candidates.push(`img/元音/${phonemeFolder}/${fileName}`);
    }

    return [...new Set(candidates)].map((candidate) => {
        try {
            return encodeURI(candidate);
        } catch (error) {
            return candidate;
        }
    });
}

function setPracticeImage(word) {
    const candidates = getImageCandidates(word);
    let candidateIndex = 0;

    const tryLoadNextCandidate = () => {
        if (candidateIndex >= candidates.length) {
            practiceImage.removeAttribute('src');
            practiceImage.alt = `Missing image for ${word.word}`;
            return;
        }

        const nextCandidate = candidates[candidateIndex];
        candidateIndex += 1;

        practiceImage.onerror = () => {
            tryLoadNextCandidate();
        };

        practiceImage.onload = () => {
            practiceImage.onerror = null;
        };

        practiceImage.src = nextCandidate;
    };

    tryLoadNextCandidate();
}

function clearWordOutput() {
    wordOutput.innerHTML = '';
}

function showCurrentWord() {
    if (currentWords.length === 0) return;

    const word = currentWords[currentWordIndex];
    let html = `<div class="target">${word.word}</div>`;
    html += `<div class="jyutping">${word.jyutping}</div>`;

    if (word.example) {
        // Highlight the target word in the example
        const highlightedExample = word.example.replace(
            new RegExp(`\\b${word.word}\\b`),
            `<span class="target">${word.word}</span>`
        );
        html += `<div class="example">Example: ${highlightedExample}</div>`;
    }

    wordOutput.innerHTML = html;
}

function nextImage() {
    if (currentWords.length === 0) return;

    if (currentWordIndex >= currentWords.length - 1) {
        showCompletionView();
        return;
    }

    currentWordIndex += 1;
    displayCurrentImage();
    resetRecording();
}

function showCompletionView() {
    resetRecording();
    setTrackerVisibility(false);
    const completionCardTitle = completionView.querySelector('.completion-card h1');
    if (completionCardTitle) {
        completionCardTitle.textContent = `你已完成全部 ${currentWords.length} 張圖片嘅練習`;
    }
    showView(completionView);
}

function restartPractice() {
    if (!currentPhoneme) return;

    currentWordIndex = 0;
    practiceTitle.textContent = `練習: ${currentPhoneme}`;
    showView(practiceView);
    setTrackerVisibility(isVowelPractice());
    displayCurrentImage();
    clearWordOutput();
    resetRecording();
}

function goToMainFromCompletion() {
    resetRecording();
    setTrackerVisibility(false);
    showView(mainView);
}

// Recording functionality
function setRecordingFeedback(message, state = 'info') {
    recordingFeedback.hidden = !message;
    recordingFeedback.className = `recording-feedback${state ? ` is-${state}` : ''}`;
    recordingStatus.textContent = message;
}

function updateRecordingTimer() {
    if (recordingStartedAt === null) return;
    const elapsedMs = Math.min(RECORDING_DURATION_MS, performance.now() - recordingStartedAt);
    recordingProgress.value = elapsedMs;
    recordingTimerText.textContent = `${(elapsedMs / 1000).toFixed(1)} / ${(RECORDING_DURATION_MS / 1000).toFixed(1)} 秒`;
}

function startRecordingTimer() {
    stopRecordingTimer();
    recordingStartedAt = performance.now();
    recordingTimer.hidden = false;
    updateRecordingTimer();
    recordingTimerInterval = window.setInterval(updateRecordingTimer, 100);
}

function stopRecordingTimer() {
    if (recordingTimerInterval !== null) {
        window.clearInterval(recordingTimerInterval);
        recordingTimerInterval = null;
    }
    if (recordingStartedAt !== null) updateRecordingTimer();
    recordingStartedAt = null;
}

function resetRecordingTimer() {
    stopRecordingTimer();
    recordingTimer.hidden = true;
    recordingProgress.value = 0;
    recordingTimerText.textContent = `0.0 / ${(RECORDING_DURATION_MS / 1000).toFixed(1)} 秒`;
}

function toggleRecording() {
    if (isRecording) {
        recordBtn.disabled = true;
        recordBtn.textContent = '正在處理錄音…';
        setRecordingFeedback('正在停止並整理錄音，請稍候…', 'processing');
        recordingStopController?.abort();
        return;
    }
    void startRecording();
}

async function startRecording() {
    if (!window.recorder || typeof window.recorder.recordAndTranscribe !== 'function') {
        alert('錄音功能暫時無法使用。');
        return;
    }

    resetRecording();
    isRecording = true;
    recordBtn.disabled = false;
    nextBtn.disabled = true;
    backFromPracticeBtn.disabled = true;
    retakeRecordingBtn.disabled = true;
    recordBtn.classList.add('recording');
    recordBtn.textContent = STOP_RECORD_BUTTON_LABEL;
    setRecordingFeedback('正在連接麥克風…', 'pending');

    const stopController = new AbortController();
    recordingStopController = stopController;
    let trackerCaptureStarted = false;
    try {
        const recording = window.recorder.recordAndTranscribe({
            durationMs: RECORDING_DURATION_MS,
            signal: stopController.signal,
            onStart: () => {
                startRecordingTimer();
                setRecordingFeedback('正在錄音；按「停止錄音」可提早結束。', 'recording');
                if (!isVowelPractice()) return;
                sendTrackerCommand('start');
                trackerCaptureStarted = true;
            },
            onStop: () => {
                stopRecordingTimer();
                setRecordingFeedback('正在整理錄音…', 'processing');
                if (!trackerCaptureStarted) return;
                sendTrackerCommand('stop');
                trackerCaptureStarted = false;
            }
        });
        const result = await recording;

        if (result && result.blob) {
            recordingUrl = URL.createObjectURL(result.blob);
            recordedAudio.src = recordingUrl;
            playbackArea.hidden = false;
            practiceContent.classList.add('practice-content-recorded');
            setRecordingFeedback('錄音完成。按播放重聽，或選「重新錄音」再試。', 'complete');
            requestAnimationFrame(resizeTrackerFrame);
        }
    } catch (err) {
        const errorName = err && err.name;
        if (errorName === 'AbortError' && stopController.signal.aborted) {
            resetRecordingTimer();
            setRecordingFeedback('錄音已取消。', 'info');
        } else {
            console.error('Recording error:', err);
            const errorMessage = errorName === 'NotAllowedError' || errorName === 'SecurityError'
                    ? '請允許使用麥克風後再試。'
                    : errorName === 'NotFoundError'
                        ? '找不到可用的麥克風。'
                        : errorName === 'NotReadableError'
                            ? '麥克風目前無法使用，請檢查裝置是否被其他程式占用。'
                            : err && err.message === 'Recording was too short'
                                ? '錄音太短，請至少說出一個字後再停止。'
                                : '錄音未能完成，請確認麥克風權限與裝置狀態後再試。';
            resetRecordingTimer();
            setRecordingFeedback(`錄音失敗：${errorMessage}`, 'error');
        }
    } finally {
        stopRecordingTimer();
        if (trackerCaptureStarted) sendTrackerCommand('stop');
        if (recordingStopController === stopController) recordingStopController = null;
        isRecording = false;
        recordBtn.disabled = false;
        nextBtn.disabled = false;
        backFromPracticeBtn.disabled = false;
        retakeRecordingBtn.disabled = false;
        recordBtn.classList.remove('recording');
        recordBtn.textContent = RECORD_BUTTON_LABEL;
    }
}

function resetRecording() {
    resetRecordingTimer();
    recordBtn.textContent = RECORD_BUTTON_LABEL;
    recordBtn.classList.remove('recording');
    recordBtn.disabled = false;
    nextBtn.disabled = false;
    backFromPracticeBtn.disabled = false;
    retakeRecordingBtn.disabled = false;
    playbackArea.hidden = true;
    practiceContent.classList.remove('practice-content-recorded');
    setRecordingFeedback('', '');
    recordedAudio.pause();
    recordedAudio.removeAttribute('src');
    recordedAudio.load();
    if (recordingUrl) {
        URL.revokeObjectURL(recordingUrl);
        recordingUrl = null;
    }
    recordedChunks = [];
    if (isVowelPractice() && !vowelFeedbackCard.hidden) sendTrackerCommand('clear');
}

function retakeRecording() {
    void startRecording();
}

// Initialize
console.log('Cantonese Speaking Practice App loaded');
