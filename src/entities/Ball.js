import * as THREE from 'three';

export class Ball {
    constructor(scene) {
        this.scene = scene;
        this.mesh = this.createMesh();
        this.scene.add(this.mesh);

        // Physics state
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.angularVelocity = new THREE.Vector3(0, 0, 0);
        this.radius = 0.11;
        this.mass = 0.45; // kg
    }

    set position(val) {
        this.mesh.position.copy(val);
    }

    get position() {
        return this.mesh.position;
    }

    createMesh() {
        const geo = new THREE.SphereGeometry(0.11, 32, 32);

        // Classic football texture canvas
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 512, 256);
        ctx.fillStyle = '#000000';

        // Pentagons (simplified)
        for (let i = 0; i < 20; i++) {
            ctx.beginPath();
            const x = Math.random() * 512;
            const y = Math.random() * 256;
            ctx.arc(x, y, 20, 0, Math.PI * 2);
            ctx.fill();
        }

        const texture = new THREE.CanvasTexture(canvas);
        const mat = new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.4,
            metalness: 0.1
        });

        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
    }

    // Sync mesh position/rotation from physics state (called by Engine/PhysicsEngine)
    syncFromPhysics() {
        this.mesh.position.copy(this.position);

        // Rotate based on angular velocity
        const spinSpeed = this.angularVelocity.length();
        if (spinSpeed > 0.01) {
            const axis = this.angularVelocity.clone().normalize();
            this.mesh.rotateOnWorldAxis(axis, spinSpeed * 0.016);
        }
    }
}
