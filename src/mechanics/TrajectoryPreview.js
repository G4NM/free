import * as THREE from 'three';
import { PhysicsConfig } from '../physics/PhysicsEngine.js';

export class TrajectoryPreview {
    constructor(scene, engine) {
        this.scene = scene;
        this.engine = engine;
        
        this.previewLine = null;
        this.previewPoints = [];
        this.isVisible = false;
        this.maxPoints = 60;
        this.maxTime = 3.0; // seconds
        
        // Materials
        this.previewMat = new THREE.LineBasicMaterial({
            color: 0xffff00,
            opacity: 0.6,
            transparent: true
        });
        
        // Target indicator at goal
        this.targetIndicator = null;
        this.createTargetIndicator();
    }

    createTargetIndicator() {
        const geo = new THREE.RingGeometry(0.3, 0.5, 32);
        const mat = new THREE.MeshBasicMaterial({
            color: 0xff0000,
            opacity: 0.7,
            transparent: true,
            side: THREE.DoubleSide
        });
        this.targetIndicator = new THREE.Mesh(geo, mat);
        this.targetIndicator.rotation.x = -Math.PI / 2;
        this.targetIndicator.position.set(0, 1, -50);
        this.targetIndicator.visible = false;
        this.scene.add(this.targetIndicator);
    }

    show() {
        this.isVisible = true;
        if (this.targetIndicator) this.targetIndicator.visible = true;
    }

    hide() {
        this.isVisible = false;
        if (this.previewLine) {
            this.scene.remove(this.previewLine);
            if (this.previewLine.geometry) this.previewLine.geometry.dispose();
            if (this.previewLine.material) this.previewLine.material.dispose();
            this.previewLine = null;
        }
        if (this.targetIndicator) this.targetIndicator.visible = false;
    }

    update(shotEngine, ball) {
        if (!this.isVisible || !shotEngine) return;

        const { force, spin } = shotEngine.buildLaunch();
        
        // Simulate trajectory
        const points = this.simulateTrajectory(ball.position.clone(), force, spin);
        this.previewPoints = points;

        // Draw preview line
        this.drawPreview(points);

        // Show target indicator at predicted impact
        if (points.length > 0) {
            const last = points[points.length - 1];
            this.targetIndicator.position.set(last.x, last.y, last.z);
            this.targetIndicator.visible = true;
        }
    }

    simulateTrajectory(startPos, force, spin) {
        const points = [];
        const dt = 0.05;
        const maxSteps = Math.floor(this.maxTime / dt);
        
        const vel = force.clone().divideScalar(PhysicsConfig.ballMass);
        const pos = startPos.clone();
        const angVel = spin.clone();
        
        const r = PhysicsConfig.ballRadius;
        const m = PhysicsConfig.ballMass;
        const rho = PhysicsConfig.airDensity;
        const Cd = PhysicsConfig.dragCoefficient;
        const Cl = PhysicsConfig.liftCoefficient;
        const A = Math.PI * r * r;
        
        for (let i = 0; i < maxSteps; i++) {
            points.push(pos.clone());
            
            const speed = vel.length();
            if (speed < 0.01) break;
            
            const vDir = vel.clone().normalize();
            
            // Drag
            const dragForce = vDir.clone().multiplyScalar(-0.5 * rho * Cd * A * speed * speed);
            
            // Magnus
            const spinAxis = angVel.clone().normalize();
            const spinSpeed = angVel.length();
            let magnusForce = new THREE.Vector3(0, 0, 0);
            if (spinSpeed > 0.001) {
                const magnusDir = new THREE.Vector3().crossVectors(spinAxis, vDir).normalize();
                magnusForce = magnusDir.clone().multiplyScalar(0.5 * rho * Cl * A * r * spinSpeed * speed);
            }
            
            // Gravity
            const gravity = new THREE.Vector3(0, -PhysicsConfig.gravity, 0);
            
            const totalForce = new THREE.Vector3().addVectors(dragForce, magnusForce);
            const accel = totalForce.clone().divideScalar(m).add(gravity);
            
            vel.addScaledVector(accel, dt);
            pos.addScaledVector(vel, dt);
            
            // Ground collision
            if (pos.y <= r) {
                pos.y = r;
                vel.y = -vel.y * PhysicsConfig.groundRestitution;
                if (Math.abs(vel.y) < 0.1) vel.y = 0;
                
                // Rolling friction
                const vTan = new THREE.Vector3(vel.x, 0, vel.z);
                const vTanSpeed = vTan.length();
                if (vTanSpeed > 0.01) {
                    const frictionDir = vTan.clone().normalize().multiplyScalar(-1);
                    vel.addScaledVector(frictionDir, PhysicsConfig.groundFriction * dt);
                }
            }
            
            // Stop if went too far
            if (Math.abs(pos.x) > 20 || pos.z < -70 || pos.z > 10) break;
        }
        
        return points;
    }

    drawPreview(points) {
        if (this.previewLine) {
            this.scene.remove(this.previewLine);
            if (this.previewLine.geometry) this.previewLine.geometry.dispose();
            if (this.previewLine.material) this.previewLine.material.dispose();
        }

        if (points.length < 2) return;

        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(points.length * 3);
        points.forEach((p, i) => {
            positions[i * 3] = p.x;
            positions[i * 3 + 1] = p.y;
            positions[i * 3 + 2] = p.z;
        });
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        this.previewLine = new THREE.Line(geometry, this.previewMat);
        this.scene.add(this.previewLine);
    }

    dispose() {
        this.hide();
        if (this.targetIndicator) {
            this.scene.remove(this.targetIndicator);
        }
    }
}
