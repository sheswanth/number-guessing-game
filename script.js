/**
 * Number Guessing Game - Detective Mode
 * Game Controller Engine
 */

// --- CONFIG & STATE ---
const CONFIG = {
    easy: { attempts: 10, time: 60 },
    medium: { attempts: 7, time: 60 },
    hard: { attempts: 5, time: 40 }
};

const state = {
    difficulty: 'easy',
    targetNumber: 0,
    attemptsLeft: 0,
    timeRemaining: 0,
    guesses: [],
    gameState: 'menu', // menu | playing | over
    timerInterval: null,
    soundEnabled: true
};

// --- DOM ELEMENTS ---
const elements = {
    cursorTrail: document.getElementById('cursorTrail'),
    homeContainer: document.getElementById('homeContainer'),
    gameContainer: document.getElementById('gameContainer'),
    
    // Header Telemetry
    timeDisplay: document.getElementById('timeDisplay'),
    attemptsCount: document.getElementById('attemptsCount'),
    
    // Inputs & Control
    guessInput: document.getElementById('guessInput'),
    submitGuess: document.getElementById('submitGuess'),
    message: document.getElementById('message'),
    hint: document.getElementById('hint'),
    
    // Controls
    restart: document.getElementById('restart'),
    backToHome: document.getElementById('backToHome'),
    
    // Difficulty
    diffButtons: document.querySelectorAll('.difficulty-selector button')
};

// --- WEB AUDIO API SFX ENGINE ---
const audio = {
    ctx: null,
    
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },
    
    play(type) {
        try {
            this.init();
            const now = this.ctx.currentTime;
            
            switch(type) {
                case 'click': {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(500, now);
                    osc.frequency.exponentialRampToValueAtTime(120, now + 0.08);
                    gain.gain.setValueAtTime(0.1, now);
                    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
                    osc.start(now);
                    osc.stop(now + 0.08);
                    break;
                }
                case 'success': {
                    const notes = [329.63, 392.00, 523.25, 659.25]; // E4, G4, C5, E5
                    notes.forEach((freq, idx) => {
                        const osc = this.ctx.createOscillator();
                        const gain = this.ctx.createGain();
                        osc.connect(gain);
                        gain.connect(this.ctx.destination);
                        osc.type = 'sine';
                        osc.frequency.setValueAtTime(freq, now + idx * 0.07);
                        gain.gain.setValueAtTime(0.0, now + idx * 0.07);
                        gain.gain.linearRampToValueAtTime(0.12, now + idx * 0.07 + 0.02);
                        gain.gain.exponentialRampToValueAtTime(0.01, now + idx * 0.07 + 0.2);
                        osc.start(now + idx * 0.07);
                        osc.stop(now + idx * 0.07 + 0.2);
                    });
                    break;
                }
                case 'failure': {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(180, now);
                    osc.frequency.linearRampToValueAtTime(70, now + 0.3);
                    gain.gain.setValueAtTime(0.15, now);
                    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
                    osc.start(now);
                    osc.stop(now + 0.3);
                    break;
                }
                case 'error': {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(130, now);
                    gain.gain.setValueAtTime(0.1, now);
                    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
                    osc.start(now);
                    osc.stop(now + 0.12);
                    break;
                }
                case 'tick': {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(800, now);
                    gain.gain.setValueAtTime(0.04, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
                    osc.start(now);
                    osc.stop(now + 0.03);
                    break;
                }
            }
        } catch(e) {
            console.warn("Audio Context init blocked:", e);
        }
    }
};

// --- INITIALIZE GAME RUN ---
function init() {
    setupEventListeners();
    setupCursorTrail();
}

// Custom mousemove cursor trail particles
function setupCursorTrail() {
    window.addEventListener('mousemove', (e) => {
        const dot = document.createElement('div');
        dot.classList.add('trail-dot');
        dot.style.left = `${e.clientX}px`;
        dot.style.top = `${e.clientY}px`;
        
        elements.cursorTrail.appendChild(dot);
        
        // Remove from DOM after animation completes
        setTimeout(() => {
            dot.remove();
        }, 600);
    });
}

// --- GAME LOGIC ---
function startGame(difficulty) {
    audio.play('click');
    clearInterval(state.timerInterval);
    
    // Store configurations
    state.difficulty = difficulty;
    state.attemptsLeft = CONFIG[difficulty].attempts;
    state.timeRemaining = CONFIG[difficulty].time;
    state.targetNumber = Math.floor(Math.random() * 100) + 1;
    state.guesses = [];
    state.gameState = 'playing';
    
    // Layout Swaps
    elements.homeContainer.style.display = 'none';
    elements.gameContainer.style.display = 'block';
    
    // Elements Reset
    elements.attemptsCount.textContent = state.attemptsLeft;
    elements.timeDisplay.textContent = state.timeRemaining;
    elements.guessInput.value = '';
    elements.guessInput.disabled = false;
    elements.submitGuess.style.display = 'block';
    elements.restart.style.display = 'none';
    
    // Status text
    elements.message.textContent = 'SYSTEM ACTIVE: READY';
    elements.message.className = 'message-feed';
    elements.hint.textContent = 'Decryption limits set. Make your first guess.';
    
    // Start countdown timer
    startTimer();
    
    elements.guessInput.focus();
}

function startTimer() {
    state.timerInterval = setInterval(() => {
        state.timeRemaining--;
        elements.timeDisplay.textContent = state.timeRemaining;
        
        if (state.timeRemaining <= 5 && state.timeRemaining > 0) {
            audio.play('tick');
            elements.timeDisplay.parentElement.classList.add('shake-card');
            setTimeout(() => {
                elements.timeDisplay.parentElement.classList.remove('shake-card');
            }, 300);
        }
        
        if (state.timeRemaining <= 0) {
            clearInterval(state.timerInterval);
            handleGameOver(false, 'TIME EXPIRED');
        }
    }, 1000);
}

function checkGuess() {
    if (state.gameState !== 'playing') return;
    
    const val = parseInt(elements.guessInput.value);
    
    // Verification checks
    if (isNaN(val) || val < 1 || val > 100) {
        audio.play('error');
        elements.message.textContent = 'OUT OF RANGE';
        elements.message.className = 'message-feed';
        elements.hint.textContent = 'Target number must be an integer between 1 and 100.';
        triggerShake();
        return;
    }
    
    if (state.guesses.includes(val)) {
        audio.play('error');
        elements.message.textContent = 'DUPLICATE ENTRY';
        elements.hint.textContent = `You've already tested code ${val}. Try another.`;
        triggerShake();
        return;
    }
    
    // Update State
    state.attemptsLeft--;
    state.guesses.push(val);
    elements.attemptsCount.textContent = state.attemptsLeft;
    
    if (val === state.targetNumber) {
        handleGameOver(true);
    } else {
        if (state.attemptsLeft <= 0) {
            handleGameOver(false, 'OUT OF ATTEMPTS');
        } else {
            handleIncorrectGuess(val);
        }
    }
}

function handleIncorrectGuess(guess) {
    audio.play('failure');
    
    const isHigh = guess > state.targetNumber;
    const direction = isHigh ? 'LOWER' : 'HIGHER';
    const diff = Math.abs(guess - state.targetNumber);
    let warmth = '';
    
    if (diff >= 40) {
        warmth = 'Freezing Cold ❄️';
    } else if (diff >= 20) {
        warmth = 'Cold 🌬️';
    } else if (diff >= 10) {
        warmth = 'Warm 🔥';
    } else if (diff >= 5) {
        warmth = 'Hot 🥵';
    } else {
        warmth = 'Burning Hot 🩸';
    }
    
    elements.message.textContent = `CLUE: TARGET IS ${direction}`;
    elements.message.className = 'message-feed warm';
    elements.hint.textContent = `Code ${guess} is wrong. Proximity Scan: ${warmth}.`;
    
    elements.guessInput.value = '';
    elements.guessInput.focus();
}

function handleGameOver(isWin, reason = '') {
    state.gameState = 'over';
    clearInterval(state.timerInterval);
    
    elements.guessInput.disabled = true;
    elements.submitGuess.style.display = 'none';
    elements.restart.style.display = 'block';
    
    if (isWin) {
        audio.play('success');
        elements.message.textContent = 'CASE SOLVED!';
        elements.message.className = 'message-feed win';
        elements.hint.textContent = `Success! Target key ${state.targetNumber} decrypted in ${CONFIG[state.difficulty].attempts - state.attemptsLeft} attempts.`;
    } else {
        audio.play('failure');
        elements.message.textContent = `CASE UNSOLVED: ${reason}`;
        elements.message.className = 'message-feed loss';
        elements.hint.textContent = `Decryption firewall locked. The correct number code was ${state.targetNumber}.`;
        triggerShake();
    }
}

function triggerShake() {
    elements.gameContainer.classList.add('shake-card');
    setTimeout(() => {
        elements.gameContainer.classList.remove('shake-card');
    }, 450);
}

// --- EVENT ROUTING ---
function setupEventListeners() {
    // Difficulty Selections
    elements.diffButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const diff = btn.dataset.difficulty;
            startGame(diff);
        });
    });
    
    // Guess button click
    elements.submitGuess.addEventListener('click', () => {
        checkGuess();
    });
    
    // Enter key submits guess
    elements.guessInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            checkGuess();
        }
    });
    
    // Back to Menu button
    elements.backToHome.addEventListener('click', () => {
        audio.play('click');
        clearInterval(state.timerInterval);
        state.gameState = 'menu';
        
        elements.gameContainer.style.display = 'none';
        elements.homeContainer.style.display = 'flex';
    });
    
    // Restart / Play Again
    elements.restart.addEventListener('click', () => {
        startGame(state.difficulty);
    });
}

// Run init
window.addEventListener('DOMContentLoaded', init);
