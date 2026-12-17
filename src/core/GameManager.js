import * as THREE from 'three';
import { SHOT_TYPES } from '../mechanics/TracingSystem.js';
import { ShotEngine } from '../mechanics/ShotEngine.js';

export const MATCH_CONFIG = {
    WIN_SCORE: 7,
    WIN_MARGIN: 2,
    TOTAL_POSITIONS: 7,
    POWER_MIN: 20,
    POWER_MAX: 100,
    POWER_DEFAULT: 60,
};

export class GameManager {
    constructor(engine) {
        this.engine = engine;
        this.localMode = true;

        // Match state
        this.state = 'menu'; // menu, lobby, selection, wall, aim, trace, shoot, replay, result
        this.players = [];
        this.localPlayerIndex = 0;
        this.activePlayerIndex = 0; // who controls now
        this.shooterIndex = 0;
        this.positionIndex = 0;

        // Scores
        this.scores = [0, 0];

        // Selections
        this.selections = [null, null]; // { shooters: [3 ids], goalkeeper: id }

        // Current shot data
        this.currentShot = null;
        this.traceResult = null;
        this.shotEngine = null;

        // Wall
        this.wallPlayers = [];
        this.wallPlaced = false;

        // Callbacks
        this.onStateChange = null;
        this.onScoreUpdate = null;
        this.onMatchEnd = null;
        this.onTurnChange = null;
    }

    // --- Match setup ---

    addPlayer(username, side) {
        const index = this.players.length;
        this.players.push({ username, side, index, ready: false });
        if (this.onStateChange) this.onStateChange(this.state, this);
        return index;
    }

    setLocalPlayer(index) {
        this.localPlayerIndex = index;
    }

    setSelections(index, shooters, goalkeeper) {
        this.selections[index] = { shooters, goalkeeper };
        if (this.onStateChange) this.onStateChange(this.state, this);
    }

    areSelectionsComplete() {
        return this.selections[0] && this.selections[1] &&
            this.selections[0].shooters.length === 3 &&
            this.selections[1].shooters.length === 3 &&
            this.selections[0].goalkeeper &&
            this.selections[1].goalkeeper;
    }

    startMatch() {
        this.scores = [0, 0];
        this.positionIndex = 0;
        this.shooterIndex = 0;
        this.shotEngine = new ShotEngine(this.engine);
        this.state = 'wall';
        this.wallPlaced = false;
        if (this.onStateChange) this.onStateChange(this.state, this);
        if (this.onTurnChange) this.onTurnChange(this.activePlayerIndex, this);
    }

    // --- Position logic ---

    getCurrentPosition() {
        return { distance: 25, angle: 0 };
    }

    getShooterFirst() {
        // Alternate each position
        return this.positionIndex % 2 === 0 ? 0 : 1;
    }

    getCurrentShooter() {
        return this.getShooterFirst() === this.activePlayerIndex
            ? this.activePlayerIndex
            : 1 - this.activePlayerIndex;
    }

    getCurrentGoalkeeper() {
        return 1 - this.getCurrentShooter();
    }

    getShooterPlayer() {
        const pIndex = this.getCurrentShooter();
        const sel = this.selections[pIndex];
        return sel ? sel.shooters[this.shooterIndex % sel.shooters.length] : null;
    }

    getGoalkeeperPlayer() {
        const pIndex = this.getCurrentGoalkeeper();
        const sel = this.selections[pIndex];
        return sel ? sel.goalkeeper : null;
    }

    // --- Wall placement ---

    placeWall() {
        if (this.wallPlaced) return;
        this.wallPlaced = true;
        if (this.onStateChange) this.onStateChange(this.state, this);
    }

    // --- Shot flow ---

    beginShootPhase() {
        this.state = 'shoot';
        if (this.onStateChange) this.onStateChange(this.state, this);
    }

    completeShoot() {
        const goalScored = this.shotEngine.execute();
        if (this.onScoreUpdate) this.onScoreUpdate(this.scores, this);
        this.shotEngine.reset();
        this.state = 'wall';
        this.wallPlaced = false;
        if (this.onStateChange) this.onStateChange(this.state, this);
        return goalScored;
    }

    isMatchOver() {
        const [a, b] = this.scores;
        return (a >= MATCH_CONFIG.WIN_SCORE || b >= MATCH_CONFIG.WIN_SCORE) &&
            Math.abs(a - b) >= MATCH_CONFIG.WIN_MARGIN;
    }

    getWinner() {
        const [a, b] = this.scores;
        if (a > b) return 0;
        if (b > a) return 1;
        return null;
    }

    // --- Network sync ---

    getSyncState() {
        return {
            state: this.state,
            scores: this.scores,
            positionIndex: this.positionIndex,
            shooterIndex: this.shooterIndex,
            activePlayerIndex: this.activePlayerIndex,
            selections: this.selections,
            wallPlaced: this.wallPlaced,
            traceResult: this.traceResult,
        };
    }

    applySyncState(state) {
        this.state = state.state;
        this.scores = state.scores;
        this.positionIndex = state.positionIndex;
        this.shooterIndex = state.shooterIndex;
        this.activePlayerIndex = state.activePlayerIndex;
        this.selections = state.selections;
        this.wallPlaced = state.wallPlaced;
        this.traceResult = state.traceResult;
        if (this.onStateChange) this.onStateChange(this.state, this);
        if (this.onTurnChange) this.onTurnChange(this.activePlayerIndex, this);
    }
}
