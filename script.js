const timeDisplay = document.getElementById('time');
const btnStart = document.getElementById('btn-start');
const btnReset = document.getElementById('btn-reset');
const btnWork = document.getElementById('btn-work');
const btnBreak = document.getElementById('btn-break');
const sessionCountDisplay = document.getElementById('session-count');
const progressCircle = document.getElementById('progress-circle');
const btnAmbient = document.getElementById('btn-ambient');

// Setup Progress Ring
const radius = progressCircle.r.baseVal.value;
const circumference = radius * 2 * Math.PI;
progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
progressCircle.style.strokeDashoffset = 0;

let WORK_TIME = 25 * 60;
let BREAK_TIME = 5 * 60;

let currentTime = WORK_TIME;
let isRunning = false;
let isWorkMode = true;
let timerId = null;
let sessionCount = 0;

function updateDisplay() {
    const minutes = Math.floor(currentTime / 60);
    const seconds = currentTime % 60;
    timeDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    
    // Update progress ring
    const totalTime = isWorkMode ? WORK_TIME : BREAK_TIME;
    const progress = currentTime / totalTime;
    const offset = circumference - (progress * circumference);
    progressCircle.style.strokeDashoffset = offset;
}

function switchMode(toWork) {
    isWorkMode = toWork;
    currentTime = isWorkMode ? WORK_TIME : BREAK_TIME;
    
    if (isWorkMode) {
        btnWork.classList.add('active');
        btnBreak.classList.remove('active');
        document.documentElement.style.setProperty('--sbux-green', '#00704A');
        
        // Update styling for mode change
        btnStart.classList.replace('secondary', 'primary');
        btnStart.textContent = 'スタート';
    } else {
        btnBreak.classList.add('active');
        btnWork.classList.remove('active');
        
        // Starbucks Caramel/Gold color for break
        document.documentElement.style.setProperty('--sbux-green', '#CBA258'); 
        
        btnStart.classList.replace('secondary', 'primary');
        btnStart.textContent = 'スタート';
    }
    
    if (isRunning) {
        pauseTimer();
    }
    updateDisplay();
}

function playNotification() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();
        
        osc.type = 'sine';
        // A pleasant two-tone chime could be better, but a simple sine wave for now
        osc.frequency.setValueAtTime(isWorkMode ? 880 : 1046.50, ctx.currentTime);
        
        gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1);
        
        osc.connect(gainNode);
        gainNode.connect(ctx.destination);
        
        osc.start();
        osc.stop(ctx.currentTime + 1);
    } catch (e) {
        console.error("Audio not supported or blocked", e);
    }
}

function completeSession() {
    playNotification();
    if (isWorkMode) {
        sessionCount++;
        sessionCountDisplay.textContent = sessionCount;
        switchMode(false); // Switch to Break
        // startTimer(); // Optional: Automatically start break
    } else {
        switchMode(true); // Switch to Work
    }
}

function tick() {
    if (currentTime > 0) {
        currentTime--;
        updateDisplay();
    } else {
        completeSession();
    }
}

function startTimer() {
    isRunning = true;
    btnStart.textContent = '一時停止';
    btnStart.classList.replace('primary', 'secondary');
    timerId = setInterval(tick, 1000);
}

function pauseTimer() {
    isRunning = false;
    btnStart.textContent = 'スタート';
    btnStart.classList.replace('secondary', 'primary');
    clearInterval(timerId);
}

btnStart.addEventListener('click', () => {
    if (isRunning) {
        pauseTimer();
    } else {
        startTimer();
    }
});

btnReset.addEventListener('click', () => {
    pauseTimer();
    currentTime = isWorkMode ? WORK_TIME : BREAK_TIME;
    updateDisplay();
});

btnWork.addEventListener('click', () => {
    if (!isWorkMode) switchMode(true);
});

btnBreak.addEventListener('click', () => {
    if (isWorkMode) switchMode(false);
});

// Ambient Sound Generator (Brown Noise for Cafe Vibe)
let ambientAudioCtx = null;
let brownNoiseNode = null;
let isAmbientPlaying = false;

function toggleAmbientSound() {
    if (!ambientAudioCtx) {
        ambientAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    if (ambientAudioCtx.state === 'suspended') {
        ambientAudioCtx.resume();
    }

    if (isAmbientPlaying) {
        // Stop audio
        if (brownNoiseNode) {
            brownNoiseNode.disconnect();
            brownNoiseNode = null;
        }
        isAmbientPlaying = false;
        btnAmbient.classList.remove('active');
        btnAmbient.querySelector('span').textContent = 'カフェ音：オンにする';
        btnAmbient.querySelector('svg').innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line>';
    } else {
        // Start audio
        const bufferSize = ambientAudioCtx.sampleRate * 2; // 2 seconds of noise
        const noiseBuffer = ambientAudioCtx.createBuffer(1, bufferSize, ambientAudioCtx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
            const white = Math.random() * 2 - 1;
            output[i] = (lastOut + (0.02 * white)) / 1.02;
            lastOut = output[i];
            output[i] *= 3.5; // (roughly) compensate for gain
        }

        brownNoiseNode = ambientAudioCtx.createBufferSource();
        brownNoiseNode.buffer = noiseBuffer;
        brownNoiseNode.loop = true;
        
        // Add a lowpass filter to make it sound more like distant cafe hum
        const filter = ambientAudioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 400;

        const gainNode = ambientAudioCtx.createGain();
        gainNode.gain.value = 0.5;

        brownNoiseNode.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(ambientAudioCtx.destination);
        
        brownNoiseNode.start(0);
        
        isAmbientPlaying = true;
        btnAmbient.classList.add('active');
        btnAmbient.querySelector('span').textContent = 'カフェ音：オフにする';
        btnAmbient.querySelector('svg').innerHTML = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path>';
    }
}

btnAmbient.addEventListener('click', toggleAmbientSound);

// Settings Modal Logic
const btnSettings = document.getElementById('btn-settings');
const settingsModal = document.getElementById('settings-modal');
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnSaveSettings = document.getElementById('btn-save-settings');
const inputWorkDuration = document.getElementById('work-duration');
const inputBreakDuration = document.getElementById('break-duration');

btnSettings.addEventListener('click', () => {
    if (isRunning) pauseTimer();
    settingsModal.classList.add('show');
    inputWorkDuration.value = WORK_TIME / 60;
    inputBreakDuration.value = BREAK_TIME / 60;
});

btnCloseSettings.addEventListener('click', () => {
    settingsModal.classList.remove('show');
});

settingsModal.addEventListener('click', (e) => {
    if (e.target === settingsModal) {
        settingsModal.classList.remove('show');
    }
});

btnSaveSettings.addEventListener('click', () => {
    const newWork = parseInt(inputWorkDuration.value, 10);
    const newBreak = parseInt(inputBreakDuration.value, 10);

    if (newWork > 0 && newBreak > 0) {
        WORK_TIME = newWork * 60;
        BREAK_TIME = newBreak * 60;
        
        btnWork.textContent = `作業 (${newWork}:00)`;
        btnBreak.textContent = `休憩 (${newBreak}:00)`;

        currentTime = isWorkMode ? WORK_TIME : BREAK_TIME;
        
        // Update display and completely reset progress ring to full
        const progress = currentTime / (isWorkMode ? WORK_TIME : BREAK_TIME);
        const offset = circumference - (progress * circumference);
        progressCircle.style.strokeDashoffset = offset;
        updateDisplay();
        
        settingsModal.classList.remove('show');
    } else {
        alert("1以上の数値を入力してください。");
    }
});

// Initialize
updateDisplay();
