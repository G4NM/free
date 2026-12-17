import * as THREE from 'three';

export class Player {
    constructor(scene, isGoalkeeper = false) {
        this.scene = scene;
        this.isGoalkeeper = isGoalkeeper;
        this.group = new THREE.Group();
        this.scene.add(this.group);
        
        this.parts = {};
        this.createModel();
        
        this.animationTime = 0;
        this.currentAnimation = 'idle';
    }

    createModel() {
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xffdbac });
        const kitMat = new THREE.MeshStandardMaterial({ color: this.isGoalkeeper ? 0xffff00 : 0xff0000 });
        const shortMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
        const bootMat = new THREE.MeshStandardMaterial({ color: 0x111111 });

        // Head
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), skinMat);
        head.position.y = 1.75;
        this.group.add(head);
        this.parts.head = head;

        // Torso
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.2), kitMat);
        torso.position.y = 1.35;
        this.group.add(torso);
        this.parts.torso = torso;

        // Arms
        const armGeo = new THREE.BoxGeometry(0.12, 0.5, 0.12);
        const leftArm = new THREE.Mesh(armGeo, skinMat);
        leftArm.position.set(-0.26, 1.35, 0);
        this.group.add(leftArm);
        this.parts.leftArm = leftArm;

        const rightArm = new THREE.Mesh(armGeo, skinMat);
        rightArm.position.set(0.26, 1.35, 0);
        this.group.add(rightArm);
        this.parts.rightArm = rightArm;

        // Legs
        const legGeo = new THREE.BoxGeometry(0.18, 0.7, 0.18);
        const leftLeg = new THREE.Mesh(legGeo, shortMat);
        leftLeg.position.set(-0.11, 0.7, 0);
        this.group.add(leftLeg);
        this.parts.leftLeg = leftLeg;

        const rightLeg = new THREE.Mesh(legGeo, shortMat);
        rightLeg.position.set(0.11, 0.7, 0);
        this.group.add(rightLeg);
        this.parts.rightLeg = rightLeg;

        // Boots
        const bootGeo = new THREE.BoxGeometry(0.18, 0.1, 0.3);
        const leftBoot = new THREE.Mesh(bootGeo, bootMat);
        leftBoot.position.set(-0.11, 0.05, 0.05);
        this.group.add(leftBoot);
        
        const rightBoot = new THREE.Mesh(bootGeo, bootMat);
        rightBoot.position.set(0.11, 0.05, 0.05);
        this.group.add(rightBoot);

        this.group.traverse(child => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });
    }

    update(delta) {
        this.animationTime += delta;
        this.animate();
    }

    animate() {
        const time = this.animationTime;
        
        if (this.currentAnimation === 'idle') {
            // Subtle breathing
            this.parts.torso.scale.y = 1 + Math.sin(time * 2) * 0.02;
            this.parts.leftArm.rotation.x = Math.sin(time * 1.5) * 0.05;
            this.parts.rightArm.rotation.x = Math.sin(time * 1.5) * 0.05;
        } else if (this.currentAnimation === 'run-up') {
            // Running animation
            const freq = 10;
            this.parts.leftLeg.rotation.x = Math.sin(time * freq) * 0.5;
            this.parts.rightLeg.rotation.x = Math.sin(time * freq + Math.PI) * 0.5;
            this.parts.leftArm.rotation.x = Math.sin(time * freq + Math.PI) * 0.6;
            this.parts.rightArm.rotation.x = Math.sin(time * freq) * 0.6;
        }
    }

    setAnimation(name) {
        this.currentAnimation = name;
        this.animationTime = 0;
    }

    setPosition(x, y, z) {
        this.group.position.set(x, y, z);
    }
}
