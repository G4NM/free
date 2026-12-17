import * as THREE from 'three';

export const PhysicsConfig = {
    gravity: 9.81,
    airDensity: 1.225,
    dragCoefficient: 0.25,
    liftCoefficient: 0.2,
    ballRadius: 0.11,
    ballMass: 0.45,
    groundRestitution: 0.3,
    groundFriction: 0.4,
    rollingFriction: 0.02,
    minVelocityThreshold: 0.01,
    minSpinThreshold: 0.01,
    maxTimeStep: 1 / 60,
    subSteps: 4,
};

export class PhysicsEngine {
    constructor(config = {}) {
        this.config = { ...PhysicsConfig, ...config };
        this.timeAccumulator = 0;
        this.stepId = 0;
    }

    applyInitialForce(ball, force, spin) {
        if (force) {
            ball.velocity.add(force.clone().divideScalar(this.config.ballMass));
        }
        if (spin) {
            ball.angularVelocity.copy(spin);
        }
    }

    step(ball, delta) {
        const fixedDelta = this.config.maxTimeStep;
        this.timeAccumulator += delta;

        while (this.timeAccumulator >= fixedDelta) {
            this.fixedStep(ball, fixedDelta);
            this.timeAccumulator -= fixedDelta;
            this.stepId++;
        }

        const alpha = this.timeAccumulator / fixedDelta;
        if (alpha > 0 && this.lastState) {
            this.interpolateState(ball, alpha);
        }
    }

    fixedStep(ball, dt) {
        this.lastState = this.captureState(ball);
        
        this.applyForces(ball, dt);
        this.integrate(ball, dt);
        this.handleCollisions(ball, dt);
        this.applyFriction(ball, dt);
        this.dampenSpin(ball, dt);
    }

    applyForces(ball, dt) {
        const v = ball.velocity;
        const w = ball.angularVelocity;
        const r = this.config.ballRadius;
        const m = this.config.ballMass;
        const rho = this.config.airDensity;
        const Cd = this.config.dragCoefficient;
        const Cl = this.config.liftCoefficient;
        const A = Math.PI * r * r;

        const speed = v.length();
        if (speed < this.config.minVelocityThreshold) {
            v.set(0, 0, 0);
        } else {
            const vDir = v.clone().normalize();
            
            const dragForce = vDir.clone().multiplyScalar(-0.5 * rho * Cd * A * speed * speed);
            
            const spinAxis = w.clone().normalize();
            const spinSpeed = w.length();
            
            if (spinSpeed > this.config.minSpinThreshold) {
                const magnusDir = new THREE.Vector3().crossVectors(spinAxis, vDir).normalize();
                const magnusForce = magnusDir.clone().multiplyScalar(0.5 * rho * Cl * A * r * spinSpeed * speed);
                v.addScaledVector(magnusForce, dt / m);
            }
            
            v.addScaledVector(dragForce, dt / m);
        }

        v.y -= this.config.gravity * dt;
    }

    integrate(ball, dt) {
        ball.position.addScaledVector(ball.velocity, dt);
    }

    handleCollisions(ball, dt) {
        const r = this.config.ballRadius;
        const pos = ball.position;
        const vel = ball.velocity;
        const spin = ball.angularVelocity;
        const e = this.config.groundRestitution;
        const mu = this.config.groundFriction;

        if (pos.y <= r) {
            const penetration = r - pos.y;
            pos.y = r;

            if (vel.y < 0) {
                vel.y = -vel.y * e;
            }

            const vTangent = new THREE.Vector3(vel.x, 0, vel.z);
            const vTangentSpeed = vTangent.length();

            if (vTangentSpeed > this.config.minVelocityThreshold) {
                const spinTangent = new THREE.Vector3(-spin.z, 0, spin.x).multiplyScalar(r);
                const relativeV = vTangent.clone().sub(spinTangent);
                const relSpeed = relativeV.length();

                if (relSpeed > this.config.minVelocityThreshold) {
                    const frictionDir = relativeV.clone().normalize().multiplyScalar(-1);
                    const frictionImpulse = Math.min(mu * Math.abs(vel.y) / dt, relSpeed / dt);
                    vel.addScaledVector(frictionDir, frictionImpulse * dt);
                } else {
                    vTangent.multiplyScalar(1 - this.config.rollingFriction * dt);
                    vel.x = vTangent.x;
                    vel.z = vTangent.z;
                }
            }

            const spinAxisY = new THREE.Vector3(0, 1, 0);
            const spinY = spin.dot(spinAxisY);
            spin.sub(spinAxisY.clone().multiplyScalar(spinY * 0.95 * dt));
        }
    }

    applyFriction(ball, dt) {
        const vel = ball.velocity;
        const speed = vel.length();
        
        if (speed > this.config.minVelocityThreshold && ball.position.y > this.config.ballRadius + 0.001) {
            const dragFactor = 1 - 0.02 * dt;
            vel.multiplyScalar(dragFactor);
        }
    }

    dampenSpin(ball, dt) {
        const spin = ball.angularVelocity;
        const spinSpeed = spin.length();
        
        if (spinSpeed > this.config.minSpinThreshold) {
            const airDrag = 1 - 0.1 * dt;
            spin.multiplyScalar(airDrag);
        } else {
            spin.set(0, 0, 0);
        }
    }

    captureState(ball) {
        return {
            position: ball.position.clone(),
            velocity: ball.velocity.clone(),
            angularVelocity: ball.angularVelocity.clone(),
            stepId: this.stepId,
        };
    }

    interpolateState(ball, alpha) {
        if (!this.lastState) return;
        
        const current = this.captureState(ball);
        ball.position.lerpVectors(this.lastState.position, current.position, alpha);
        ball.velocity.lerpVectors(this.lastState.velocity, current.velocity, alpha);
        ball.angularVelocity.lerpVectors(this.lastState.angularVelocity, current.angularVelocity, alpha);
    }

    getState(ball) {
        return {
            position: ball.position.toArray(),
            velocity: ball.velocity.toArray(),
            angularVelocity: ball.angularVelocity.toArray(),
            stepId: this.stepId,
        };
    }

    setState(ball, state) {
        ball.position.fromArray(state.position);
        ball.velocity.fromArray(state.velocity);
        ball.angularVelocity.fromArray(state.angularVelocity);
        this.stepId = state.stepId;
        this.timeAccumulator = 0;
        this.lastState = null;
    }

    reset() {
        this.timeAccumulator = 0;
        this.stepId = 0;
        this.lastState = null;
    }
}

export function createPhysicsEngine(config) {
    return new PhysicsEngine(config);
}