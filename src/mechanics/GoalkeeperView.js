import * as THREE from 'three';

export class GoalkeeperView {
    constructor(scene, camera, engine) {
        this.scene = scene;
        this.camera = camera;
        this.engine = engine;
        this.isActive = false;
        this.horizontalAngle = 0;
        this.maxHorizontalAngle = Math.PI / 4;
        this.horizontalSpeed = 0.05;
        this.gkPosition = new THREE.Vector3(0, 0, -48);
        this.isDiving = false;
        this.diveDirection = new THREE.Vector3(0, 0, 0);
        this.diveTime = 0;
        this.diveDuration = 0.6;
        this.reach = 2.5;
        this.cameraOffset = new THREE.Vector3(0, 1.7, 0);
    }

    activate() {
        this.isActive = true;
        this.horizontalAngle = 0;
        this.isDiving = false;
    }

    deactivate() {
        this.isActive = false;
    }

    moveHorizontal(direction) {
        if (!this.isActive) return;
        this.horizontalAngle += direction * this.horizontalSpeed;
        this.horizontalAngle = Math.max(-this.maxHorizontalAngle, Math.min(this.maxHorizontalAngle, this.horizontalAngle));
    }

    dive(direction) {
        if (!this.isActive || this.isDiving) return;
        this.isDiving = true;
        this.diveTime = 0;
        this.diveDirection.set(direction.x, 0, direction.z).normalize();
    }

    update(delta) {
        if (!this.isActive) return;

        const camPos = this.gkPosition.clone().add(this.cameraOffset);
        camPos.x += Math.sin(this.horizontalAngle) * 0.5;
        
        const ballPos = this.engine.ball ? this.engine.ball.position : new THREE.Vector3(0, 0, 0);
        this.camera.position.copy(camPos);
        this.camera.lookAt(ballPos);

        if (this.isDiving) {
            this.diveTime += delta;
            const progress = this.diveTime / this.diveDuration;
            
            if (progress < 1) {
                const diveDist = progress * this.reach;
                this.gkPosition.copy(this.engine.goal ? this.engine.goal.group.position : new THREE.Vector3(0, 0, -48));
                this.gkPosition.add(this.diveDirection.clone().multiplyScalar(diveDist));
                this.gkPosition.y = Math.sin(progress * Math.PI) * 1.5;
            } else {
                this.isDiving = false;
                this.gkPosition.set(0, 0, -48);
            }
        }

        if (this.engine.ball) {
            this.checkSave();
        }
    }

    checkSave() {
        if (!this.engine.ball) return;
        const ballPos = this.engine.ball.position;
        const distToGK = ballPos.distanceTo(this.gkPosition);
        const saveReach = this.reach * 1.5;
        
        if (distToGK < saveReach && ballPos.z < -45 && ballPos.z > -52) {
            const deflectDir = new THREE.Vector3(
                (Math.random() - 0.5) * 2,
                0.5,
                1
            ).normalize();
            
            this.engine.ball.velocity.copy(deflectDir.multiplyScalar(15));
            this.engine.ball.position.z = -48;
            return true;
        }
        return false;
    }

    dispose() {
        this.deactivate();
    }
}
