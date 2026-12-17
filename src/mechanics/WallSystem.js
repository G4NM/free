import * as THREE from 'three';

export class WallSystem {
    constructor(scene, camera, engine) {
        this.scene = scene;
        this.camera = camera;
        this.engine = engine;
        
        this.wallPlayers = [];
        this.wallCount = 3;
        this.isPlacing = false;
        this.selectedWallIndex = 0;
        this.minDistanceFromGoal = 9.15;
        this.maxDistanceFromGoal = 25;
        this.formation = 'line';
        this.jumpTime = 0;
        this.isJumping = false;
        
        this.createWallPlayers();
    }

    createWallPlayers() {
        for (let i = 0; i < this.wallCount; i++) {
            const group = new THREE.Group();
            const bodyMat = new THREE.MeshStandardMaterial({ color: 0x444444 });
            const headMat = new THREE.MeshStandardMaterial({ color: 0xffdbac });
            
            const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.2), bodyMat);
            body.position.y = 0.4;
            body.castShadow = true;
            body.receiveShadow = true;
            group.add(body);
            
            const head = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.25), headMat);
            head.position.y = 0.95;
            head.castShadow = true;
            group.add(head);
            
            group.position.set(0, 0, 0);
            group.visible = false;
            
            this.scene.add(group);
            this.wallPlayers.push({ group, body, head });
        }
    }

    placeWall(position = new THREE.Vector3(0, 0, -35), angle = 0) {
        const wallPositions = this.calculateWallPositions(position, angle);
        this.wallPlayers.forEach((wp, i) => {
            if (i < wallPositions.length) {
                wp.group.position.copy(wallPositions[i]);
                wp.group.visible = true;
            }
        });
        this.isPlacing = true;
    }

    calculateWallPositions(position, angle) {
        const positions = [];
        const spacing = 0.4;
        const forward = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).normalize();
        const right = new THREE.Vector3(-forward.z, 0, forward.x);
        
        for (let i = 0; i < this.wallCount; i++) {
            const offset = (i - (this.wallCount - 1) / 2) * spacing;
            const pos = position.clone().add(right.clone().multiplyScalar(offset));
            positions.push(pos);
        }
        return positions;
    }

    setWallCount(count) {
        this.wallCount = Math.max(2, Math.min(5, count));
    }

    getWallBounds() {
        const bounds = [];
        this.wallPlayers.forEach(wp => {
            if (wp.group.visible) {
                bounds.push({
                    position: wp.group.position.clone(),
                    radius: 0.3
                });
            }
        });
        return bounds;
    }

    jump() {
        this.isJumping = true;
        this.jumpTime = 0;
    }

    update(delta) {
        if (this.isJumping) {
            this.jumpTime += delta;
            const jumpHeight = Math.sin(this.jumpTime * 10) * 0.8;
            
            this.wallPlayers.forEach(wp => {
                if (wp.group.visible) {
                    wp.group.position.y = jumpHeight;
                }
            });
            
            if (this.jumpTime > Math.PI / 10) {
                this.isJumping = false;
                this.wallPlayers.forEach(wp => {
                    wp.group.position.y = 0;
                });
            }
        }
    }

    hide() {
        this.wallPlayers.forEach(wp => {
            wp.group.visible = false;
        });
        this.isPlacing = false;
    }

    dispose() {
        this.wallPlayers.forEach(wp => {
            this.scene.remove(wp.group);
        });
        this.wallPlayers = [];
    }
}
