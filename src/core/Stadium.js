import * as THREE from 'three';

export class Stadium {
    constructor(scene) {
        this.scene = scene;
    }

    async init() {
        this.createPitch();
        this.createLighting();
        this.createSky();
    }

    createPitch() {
        // Pitch size: 105m x 68m
        const width = 105;
        const height = 68;
        
        const geometry = new THREE.PlaneGeometry(width, height, 100, 100);
        
        // Mowed pattern shader material
        const material = new THREE.MeshStandardMaterial({
            color: 0x2d5a27,
            roughness: 0.8,
            metalness: 0.1
        });

        // Add some noise/texture to grass
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#2d5a27';
        ctx.fillRect(0, 0, 512, 512);
        
        // Horizontal stripes for mowed look
        for (let i = 0; i < 512; i += 64) {
            ctx.fillStyle = i % 128 === 0 ? '#356a2e' : '#2d5a27';
            ctx.fillRect(0, i, 512, 32);
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(1, 10);
        material.map = texture;

        const pitch = new THREE.Mesh(geometry, material);
        pitch.rotation.x = -Math.PI / 2;
        pitch.receiveShadow = true;
        this.scene.add(pitch);

        // Pitch markings
        this.createMarkings(width, height);
    }

    createMarkings(w, h) {
        // Simple white lines for now
        const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        
        // Goal line
        const goalLine = new THREE.Mesh(new THREE.PlaneGeometry(h, 0.12), lineMat);
        goalLine.rotation.x = -Math.PI / 2;
        goalLine.position.z = -50;
        this.scene.add(goalLine);

        // Penalty box
        const boxGeo = new THREE.PlaneGeometry(40.3, 0.12);
        const pBoxFront = new THREE.Mesh(boxGeo, lineMat);
        pBoxFront.rotation.x = -Math.PI / 2;
        pBoxFront.position.z = -50 + 16.5;
        this.scene.add(pBoxFront);

        const boxSideGeo = new THREE.PlaneGeometry(0.12, 16.5);
        const pBoxLeft = new THREE.Mesh(boxSideGeo, lineMat);
        pBoxLeft.rotation.x = -Math.PI / 2;
        pBoxLeft.position.set(-20.15, 0.01, -50 + 16.5/2);
        this.scene.add(pBoxLeft);

        const pBoxRight = new THREE.Mesh(boxSideGeo, lineMat);
        pBoxRight.rotation.x = -Math.PI / 2;
        pBoxRight.position.set(20.15, 0.01, -50 + 16.5/2);
        this.scene.add(pBoxRight);
    }

    createLighting() {
        const ambient = new THREE.AmbientLight(0xffffff, 0.3);
        this.scene.add(ambient);

        // 4 Stadium floodlights
        this.addFloodlight(-40, 30, -40);
        this.addFloodlight(40, 30, -40);
        this.addFloodlight(-40, 30, 40);
        this.addFloodlight(40, 30, 40);
    }

    addFloodlight(x, y, z) {
        const light = new THREE.SpotLight(0xffffff, 2000);
        light.position.set(x, y, z);
        light.angle = Math.PI / 4;
        light.penumbra = 0.3;
        light.decay = 2;
        light.distance = 200;
        light.castShadow = true;
        light.shadow.mapSize.width = 1024;
        light.shadow.mapSize.height = 1024;
        light.target.position.set(0, 0, -25);
        this.scene.add(light);
        this.scene.add(light.target);
    }

    createSky() {
        // Starry night sky or simple gradient
        this.scene.fog = new THREE.Fog(0x050505, 50, 150);
    }
}
