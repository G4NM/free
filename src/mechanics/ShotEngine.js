import * as THREE from 'three';
import { PhysicsConfig } from '../physics/PhysicsEngine.js';
import { SHOT_TYPES } from '../mechanics/TracingSystem.js';

export class ShotEngine {
    constructor(engine) {
        this.engine = engine;
        this.physics = engine.physics;

        // Shot configuration
        this.power = 60; // 20-100
        this.shotType = SHOT_TYPES.CURVE;
        this.aimDirection = new THREE.Vector3(0, 0, -1);
        this.shooterStats = { power: 0, accuracy: 0, curve: 0, technique: 0 };
        this.isLocalPlayerTurn = true;

        // Shot state
        this.shotting = false;
        this.shootComplete = null; // callback(success)
        this.shotResult = null;
        this.traceScore = 0; // 0-100 tracing accuracy
    }

    initFromStats(stats) {
        this.shooterStats = { ...stats };
        // Pick default shot type from specialty
        const specialty = stats.specialty || 'Curve shots';
        this.shotType = this._getShotType(specialty);
    }

    setPower(value) {
        this.power = Math.max(20, Math.min(100, value));
    }

    setShotType(type) {
        if (SHOT_TYPES[type] || SHOT_TYPES.TRIVELA) {
            this.shotType = type;
        }
    }

    setAimDirection(vec) {
        const len = vec.length();
        if (len > 0) {
            this.aimDirection.copy(vec).normalize();
        }
    }

    setTraceScore(score) {
        this.traceScore = Math.max(0, Math.min(100, score));
    }

    _getShotType(specialty) {
        const s = specialty.toLowerCase();
        if (s.includes('knuckleball')) return SHOT_TYPES.KNUCKLEBALL;
        if (s.includes('trivela')) return SHOT_TYPES.TRIVELA;
        if (s.includes('dip-trivela') || s.includes('dip trivela')) return SHOT_TYPES.DIP_TRIVELA;
        if (s.includes('dip-curve') || s.includes('dip curve')) return SHOT_TYPES.DIP_CURVE;
        if (s.includes('dip')) return SHOT_TYPES.DIP;
        return SHOT_TYPES.CURVE;
    }

    // Build launch vector for the ball
    buildLaunch() {
        const p = this.power / 100;
        const baseSpeed = 25 + p * 40; // 25 to 65 m/s equivalent

        // Combine aim with slight up angle
        const up = new THREE.Vector3(0, 0.3, 0);
        const dir = this.aimDirection.clone().add(up).normalize();

        // Speed scaled by player power stat too
        const speedMult = 0.7 + (this.shooterStats.power / 100) * 0.6;
        const force = dir.multiplyScalar(baseSpeed * speedMult * PhysicsConfig.ballMass);

        // Spin based on shot type
        const spin = this._calculateSpin();

        return { force, spin };
    }

    _calculateSpin() {
        const curve = this.shooterStats.curve / 100;
        const technique = this.shooterStats.technique / 100;

        switch (this.shotType) {
            case SHOT_TYPES.TRIVELA:
                return new THREE.Vector3(0, 0, -curve * 0.4);
            case SHOT_TYPES.CURVE:
                return new THREE.Vector3(0, 0, curve * 0.5);
            case SHOT_TYPES.DIP:
                return new THREE.Vector3(0, curve * 0.4, 0);
            case SHOT_TYPES.KNUCKLEBALL:
                return new THREE.Vector3(0, 0, 0);
            case SHOT_TYPES.DIP_TRIVELA:
                return new THREE.Vector3(0, curve * 0.2, -curve * 0.3);
            case SHOT_TYPES.DIP_CURVE:
                return new THREE.Vector3(0, curve * 0.2, curve * 0.4);
            default:
                return new THREE.Vector3(0, 0, 0);
        }
    }

    // Execute the shot with trace accuracy modifier
    execute(traceScore = null) {
        if (this.shotting) return;
        if (traceScore !== null) this.traceScore = traceScore;

        // Apply tracing accuracy to shot execution
        const accuracyModifier = this.traceScore / 100; // 0-1
        const playerAccuracy = this.shooterStats.accuracy / 100;

        // Combine power, accuracy, and trace quality for final aim adjustment
        const aimQuality = accuracyModifier * playerAccuracy;

        // Apply slight aim deviation based on trace quality
        // Poor trace = more random deviation
        const deviation = (1 - aimQuality) * 0.15; // max 15% deviation
        const randomX = (Math.random() - 0.5) * deviation;
        const randomZ = (Math.random() - 0.5) * deviation;

        const adjustedDir = this.aimDirection.clone();
        adjustedDir.x += randomX;
        adjustedDir.z += randomZ;
        adjustedDir.normalize();

        const { force, spin } = this.buildLaunchWithDir(adjustedDir);
        this.engine.ball.velocity.set(0, 0, 0);
        this.engine.ball.position.set(0, 0.11, 0);
        this.physics.applyInitialForce(this.engine.ball, force, spin);

        this.shotting = true;
        this.shotResult = null;
    }

    buildLaunchWithDir(dir) {
        const p = this.power / 100;
        const baseSpeed = 25 + p * 40;

        const up = new THREE.Vector3(0, 0.3, 0);
        const combined = dir.clone().add(up).normalize();

        const speedMult = 0.7 + (this.shooterStats.power / 100) * 0.6;
        const force = combined.multiplyScalar(baseSpeed * speedMult * PhysicsConfig.ballMass);

        const spin = this._calculateSpin();

        return { force, spin };
    }

    // Update shot state
    update(delta) {
        if (!this.shotting) return;

        const ball = this.engine.ball;
        const pos = ball.position;
        const vel = ball.velocity;

        // Check if ball stopped or went out of bounds
        const speed = vel.length();
        const inGoalZone = pos.z < -52 && pos.y > 0 && pos.y < 2.44 &&
            Math.abs(pos.x) < 3.66;

        if (speed < 0.05 || pos.z < -60 || pos.y < 0 || Math.abs(pos.x) > 15) {
            this.shotting = false;
            const goal = inGoalZone;
            this.shotResult = { goal, finalPos: pos.clone() };
            if (this.shootComplete) this.shootComplete(goal, this.shotResult);
        }
    }

    reset() {
        this.shotting = false;
        this.shotResult = null;
        this.traceScore = 0;
        this.engine.ball.velocity.set(0, 0, 0);
        this.engine.ball.position.set(0, 0.11, 0);
    }
}