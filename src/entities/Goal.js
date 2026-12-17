import * as THREE from 'three';

export class Goal {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);
        this.createPosts();
        this.createNet();
    }

    set position(val) {
        this.group.position.copy(val);
    }

    createPosts() {
        const postMat = new THREE.MeshStandardMaterial({ 
            color: 0xffffff, 
            roughness: 0.2, 
            metalness: 0.8 
        });
        
        const postRadius = 0.06;
        const postHeight = 2.44;
        const crossbarWidth = 7.32;

        const postGeo = new THREE.CylinderGeometry(postRadius, postRadius, postHeight, 16);
        
        const leftPost = new THREE.Mesh(postGeo, postMat);
        leftPost.position.set(-crossbarWidth/2, postHeight/2, 0);
        leftPost.castShadow = true;
        this.group.add(leftPost);

        const rightPost = new THREE.Mesh(postGeo, postMat);
        rightPost.position.set(crossbarWidth/2, postHeight/2, 0);
        rightPost.castShadow = true;
        this.group.add(rightPost);

        const barGeo = new THREE.CylinderGeometry(postRadius, postRadius, crossbarWidth + postRadius*2, 16);
        const crossbar = new THREE.Mesh(barGeo, postMat);
        crossbar.rotation.z = Math.PI / 2;
        crossbar.position.set(0, postHeight, 0);
        crossbar.castShadow = true;
        this.group.add(crossbar);
    }

    createNet() {
        // Simple net representation for now, ideally use a soft body or alpha map
        const netWidth = 7.32;
        const netHeight = 2.44;
        const netDepth = 2.0;

        const netMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.3,
            wireframe: true,
            side: THREE.DoubleSide
        });

        const netGeo = new THREE.BoxGeometry(netWidth, netHeight, netDepth);
        const net = new THREE.Mesh(netGeo, netMat);
        net.position.set(0, netHeight/2, -netDepth/2);
        this.group.add(net);
    }
}
