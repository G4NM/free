import * as THREE from 'three';
import { Engine } from './core/Engine.js';
import { NetworkManager } from './multiplayer/NetworkManager.js';

import { SHOOTERS, GOALKEEPERS } from './data/Footballers.js';

window.addEventListener('DOMContentLoaded', () => {
    const engine = new Engine();
    const network = new NetworkManager(engine);
    const gameManager = engine.gameManager;

    // UI elements
    const menuScreen = document.getElementById('menu-screen');
    const selectionScreen = document.getElementById('selection-screen');
    const gameHud = document.getElementById('game-hud');
    const lobbyScreen = document.getElementById('lobby-screen');

    // Shot type buttons
    const shotTypeButtons = {
        trivela: document.getElementById('shot-trivela'),
        curve: document.getElementById('shot-curve'),
        dip: document.getElementById('shot-dip'),
        knuckleball: document.getElementById('shot-knuckleball'),
        'dip-trivela': document.getElementById('shot-dip-trivela'),
        'dip-curve': document.getElementById('shot-dip-curve')
    };

    // Power bar
    const powerBarFill = document.getElementById('power-fill');
    const powerValText = document.getElementById('power-val');
    let powerTimer = null;
    let currentPower = 60;

    // Aim state
    let aimAngle = 0;
    let aimLeftPressed = false;
    let aimRightPressed = false;

    // Instruction banner
    const instructionBanner = document.getElementById('instruction-banner');

    // ============================================
    // GAME STATE CALLBACKS
    // ============================================
    gameManager.onStateChange = (state, gm) => {
        switch (state) {
            case 'menu':
                menuScreen.style.display = 'block';
                selectionScreen.style.display = 'none';
                gameHud.style.display = 'none';
                break;
            case 'selection':
                menuScreen.style.display = 'none';
                selectionScreen.style.display = 'block';
                gameHud.style.display = 'none';
                populateSelection();
                break;
            case 'wall':
                menuScreen.style.display = 'none';
                selectionScreen.style.display = 'none';
                gameHud.style.display = 'block';
                instructionBanner.textContent = 'DEFENDER: PLACE THE WALL — Press ENTER to confirm';
                break;
            case 'aim':
                instructionBanner.textContent = 'SHOOTER: [A/D] to AIM | [SPACE] to start tracing';
                break;
            case 'trace':
                instructionBanner.textContent = 'TRACE THE PATH — Follow the green line with your mouse';
                break;
            case 'shoot':
                instructionBanner.textContent = 'SHOT IN PROGRESS...';
                break;
            case 'replay':
                instructionBanner.textContent = 'REPLAY...';
                break;
            case 'result':
                instructionBanner.textContent = 'MATCH OVER';
                break;
        }
    };

    gameManager.onScoreUpdate = (scores, gm) => {
        document.getElementById('score-display').textContent = `${scores[0]} - ${scores[1]}`;
    };

    gameManager.onMatchEnd = (scores, gm) => {
        const winner = gm.getWinner();
        alert(`Match Over! ${winner === 0 ? 'Player 1' : 'Player 2'} wins ${scores[0]}-${scores[1]}`);
    };

    gameManager.onTurnChange = (activePlayerIndex, gm) => {
        console.log('Turn changed to player', activePlayerIndex);
    };

    // ============================================
    // PLAYER SELECTION
    // ============================================
    let selectedShooters = [];
    let selectedGK = null;

    function populateSelection() {
        const shootersList = document.getElementById('shooters-list');
        const gksList = document.getElementById('goalkeepers-list');

        shootersList.innerHTML = '';
        gksList.innerHTML = '';

        SHOOTERS.forEach(player => {
            const card = createPlayerCard(player);
            card.onclick = () => {
                if (selectedShooters.includes(player.id)) {
                    selectedShooters = selectedShooters.filter(id => id !== player.id);
                    card.classList.remove('selected');
                } else if (selectedShooters.length < 3) {
                    selectedShooters.push(player.id);
                    card.classList.add('selected');
                }
                updateSelectionState();
            };
            shootersList.appendChild(card);
        });

        GOALKEEPERS.forEach(player => {
            const card = createPlayerCard(player);
            card.onclick = () => {
                if (selectedGK === player.id) {
                    selectedGK = null;
                    card.classList.remove('selected');
                } else {
                    const prev = gksList.querySelector('.selected');
                    if (prev) prev.classList.remove('selected');
                    selectedGK = player.id;
                    card.classList.add('selected');
                }
                updateSelectionState();
            };
            gksList.appendChild(card);
        });

        function updateSelectionState() {
            document.getElementById('shooter-count').innerText = selectedShooters.length;
            document.getElementById('gk-count').innerText = selectedGK ? 1 : 0;
            document.getElementById('ready-btn').disabled = !(selectedShooters.length === 3 && selectedGK);
        }
    }

    function createPlayerCard(player) {
        const div = document.createElement('div');
        div.className = 'player-card';
        div.innerHTML = `
            <div class="rating">${player.rating}</div>
            <div class="name">${player.name}</div>
            <div class="specialty">${player.specialty || player.nationality}</div>
        `;
        return div;
    }

    // Ready button
    document.getElementById('ready-btn').addEventListener('click', () => {
        gameManager.setSelections(0, selectedShooters, selectedGK);
        gameManager.setSelections(1, selectedShooters, selectedGK);
        gameManager.startMatch();
    });

    // ============================================
    // SHOT TYPE SELECTION
    // ============================================
    Object.entries(shotTypeButtons).forEach(([type, btn]) => {
        btn.addEventListener('click', () => {
            Object.values(shotTypeButtons).forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');

            const shotType = type === 'trivela' ? 'trivela' :
                type === 'curve' ? 'curve' :
                type === 'dip' ? 'dip' :
                type === 'knuckleball' ? 'knuckleball' :
                type === 'dip-trivela' ? 'dip_trivela' : 'dip_curve';

            engine.shotEngine.setShotType(shotType);
        });
    });

    shotTypeButtons.curve.classList.add('selected');

    // ============================================
    // POWER BAR
    // ============================================
    function startPowerBar() {
        clearInterval(powerTimer);
        currentPower = 20;
        updatePowerBar();

        powerTimer = setInterval(() => {
            currentPower += 2;
            if (currentPower > 100) currentPower = 20;
            updatePowerBar();
        }, 50);
    }

    function stopPowerBar() {
        clearInterval(powerTimer);
        return currentPower;
    }

    function updatePowerBar() {
        powerBarFill.style.width = `${currentPower}%`;
        powerValText.textContent = `${currentPower}%`;

        if (currentPower < 40) {
            powerBarFill.style.background = '#fbbf24';
        } else if (currentPower < 80) {
            powerBarFill.style.background = '#f97316';
        } else {
            powerBarFill.style.background = '#ef4444';
        }
    }

    // ============================================
    // AIM CONTROLS
    // ============================================
    function updateAim() {
        if (gameManager.state !== 'aim' && gameManager.state !== 'trace') return;

        if (aimLeftPressed) aimAngle += 0.02;
        if (aimRightPressed) aimAngle -= 0.02;

        const camX = Math.sin(aimAngle) * 10;
        const camZ = Math.cos(aimAngle) * 10;
        engine.camera.position.set(camX, 2.5, camZ);
        engine.camera.lookAt(0, 1, -50);

        const targetDir = new THREE.Vector3(-camX, 0, -camZ - 50).normalize();
        engine.shotEngine.setAimDirection(targetDir.x, targetDir.y, targetDir.z);
    }

    document.addEventListener('keydown', (e) => {
        // Aim movement
        if ((gameManager.state === 'aim' || gameManager.state === 'trace') && !e.repeat) {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') aimLeftPressed = true;
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') aimRightPressed = true;
        }

        // Wall phase: press ENTER to confirm wall placement and go to aim
        if (gameManager.state === 'wall' && e.key === 'Enter') {
            gameManager.placeWall();
            gameManager.state = 'aim';
            if (gameManager.onStateChange) gameManager.onStateChange(gameManager.state, gameManager);
            startPowerBar();
        }

        // Aim phase: press SPACE to start tracing
        if (gameManager.state === 'aim' && e.key === ' ' && !e.repeat) {
            gameManager.state = 'trace';
            if (gameManager.onStateChange) gameManager.onStateChange(gameManager.state, gameManager);
            startTracing();
        }
    });

    document.addEventListener('keyup', (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') aimLeftPressed = false;
        if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') aimRightPressed = false;
    });

    // ============================================
    // TRACING SYSTEM INTEGRATION
    // ============================================
    function startTracing() {
        const tracingSystem = engine.tracingSystem;
        const currentShooter = getCurrentShooter();

        tracingSystem.setTechnique(currentShooter.technique);
        tracingSystem.start(engine.shotEngine.shotType);

        engine.shotEngine.initFromStats(currentShooter);
        engine.shotEngine.setPower(currentPower);
        engine.shotEngine.setShotType(engine.shotEngine.shotType);
    }

    function getCurrentShooter() {
        const pIndex = gameManager.getCurrentShooter();
        const sel = gameManager.selections[pIndex];
        if (!sel) return { power: 0, accuracy: 0, curve: 0, technique: 50, id: 'default' };

        const playerId = sel.shooters[gameManager.shooterIndex % sel.shooters.length];
        return SHOOTERS.find(p => p.id === playerId) || { power: 0, accuracy: 0, curve: 0, technique: 50, id: 'default' };
    }

    // Hook into tracing system - when user finishes tracing, execute shot
    engine.tracingSystem.onComplete = (score) => {
        engine.shotEngine.setTraceScore(score);
        engine.shotEngine.execute();
        gameManager.state = 'shoot';
        if (gameManager.onStateChange) gameManager.onStateChange(gameManager.state, gameManager);
    };

    // When shot completes (ball stops or scores), advance match
    engine.shotEngine.shootComplete = (goal, result) => {
        const scorerIdx = gameManager.getCurrentShooter();
        if (goal) {
            gameManager.scores[scorerIdx]++;
            if (gameManager.onScoreUpdate) gameManager.onScoreUpdate(gameManager.scores, gameManager);
        }

        gameManager.shooterIndex++;
        gameManager.positionIndex++;

        if (gameManager.isMatchOver()) {
            gameManager.state = 'result';
            if (gameManager.onMatchEnd) gameManager.onMatchEnd(gameManager.scores, gameManager);
        } else {
            gameManager.state = 'wall';
            gameManager.wallPlaced = false;
        }

        engine.shotEngine.reset();
    };

    // ============================================
    // MENU / NETWORK BUTTONS
    // ============================================
    const createBtn = document.getElementById('create-room-btn');
    const joinBtn = document.getElementById('join-room-btn');
    const confirmJoinBtn = document.getElementById('confirm-join-btn');
    const usernameInput = document.getElementById('username-input');
    const roomIdInput = document.getElementById('room-id-input');
    const joinInputContainer = document.getElementById('join-input-container');

    createBtn.addEventListener('click', () => {
        const username = usernameInput.value.trim() || 'Player 1';
        network.createRoom(username);
        gameManager.addPlayer(username, 'home');
        gameManager.setLocalPlayer(0);
        // For local play, go directly to selection
        gameManager.state = 'selection';
        if (gameManager.onStateChange) gameManager.onStateChange(gameManager.state, gameManager);
    });

    joinBtn.addEventListener('click', () => {
        joinInputContainer.style.display = 'block';
        joinBtn.style.display = 'none';
    });

    confirmJoinBtn.addEventListener('click', () => {
        const username = usernameInput.value.trim() || 'Player 2';
        const roomId = roomIdInput.value.trim();
        if (roomId) {
            network.joinRoom(roomId, username);
            gameManager.addPlayer(username, 'away');
            gameManager.setLocalPlayer(1);
            // For local play, go directly to selection
            gameManager.state = 'selection';
            if (gameManager.onStateChange) gameManager.onStateChange(gameManager.state, gameManager);
        }
    });

    // ============================================
    // MAIN GAME LOOP
    // ============================================
    let lastTime = 0;
    function gameLoop(time) {
        const delta = time - lastTime;
        lastTime = time;
        updateAim();
        engine.update(delta);
        requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);

    // Initialize engine
    engine.init().then(() => {
        engine.start();
        network.connect();
    }).catch(err => {
        console.error('Failed to initialize engine:', err);
    });

    // Export for external access
    window.engine = engine;
    window.gameManager = gameManager;
    window.network = network;
    window.startPowerBar = startPowerBar;
    window.stopPowerBar = stopPowerBar;
    window.selectedShooters = selectedShooters;
    window.selectedGK = selectedGK;
    window.getCurrentShooter = getCurrentShooter;
});