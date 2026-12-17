import * as THREE from 'three';
import { Stadium } from './Stadium.js';
import { Goal } from '../entities/Goal.js';
import { Ball } from '../entities/Ball.js';
import { PhysicsEngine, PhysicsConfig } from '../physics/PhysicsEngine.js';
import { TracingSystem } from '../mechanics/TracingSystem.js';
import { ShotEngine } from '../mechanics/ShotEngine.js';
import { GameManager } from './GameManager.js';
import { WallSystem } from '../mechanics/WallSystem.js';
import { GoalkeeperView } from '../mechanics/GoalkeeperView.js';
import { TrajectoryPreview } from '../mechanics/TrajectoryPreview.js';

export class Engine {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
        this.clock = new THREE.Clock();
        this.gameManager = null;
        this.ball = null;
        this.tracingSystem = null;
        this.shotEngine = null;
        this.wallSystem = null;
        this.goalkeeperView = null;
        this.trajectoryPreview = null;
        this.physics = null;

        this.timeAccumulator = 0;
        this.stepId = 0;
        this.lastState = null;
    }

    async init(container = null) {
        if (!container) {
            container = document.getElementById('canvas-container');
        }
        this.container = container;

        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;
        container.appendChild(this.renderer.domElement);

        this.stadium = new Stadium(this.scene);
        await this.stadium.init();

        this.goal = new Goal(this.scene);
        this.goal.position.set(0, 0, -50);

        this.ball = new Ball(this.scene);
        this.ball.position.set(0, 0.11, 0);

        this.camera.position.set(0, 1.8, 10);
        this.camera.lookAt(0, 1, -50);

        this.tracingSystem = new TracingSystem(this.scene, this.camera, this.renderer.domElement);
        this.shotEngine = new ShotEngine(this);
        this.wallSystem = new WallSystem(this.scene, this.camera, this);
        this.goalkeeperView = new GoalkeeperView(this.scene, this.camera, this);
        this.trajectoryPreview = new TrajectoryPreview(this.scene, this);
        this.physics = new PhysicsEngine(PhysicsConfig);

        this.gameManager = new GameManager(this);
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    update() {
        const delta = this.clock.getDelta();
        this.timeAccumulator += delta;

        if (this.trajectoryPreview && this.trajectoryPreview.isVisible) {
            this.trajectoryPreview.update(this.shotEngine, this.ball);
        }

        if (this.ball && this.physics) {
            this.physics.step(this.ball, delta);
            this.ball.syncFromPhysics();

            if (this.wallSystem && this.wallSystem.isPlacing) {
                this.checkWallCollision();
            }
        }

        if (this.wallSystem) {
            this.wallSystem.update(delta);
        }

        if (this.goalkeeperView) {
            this.goalkeeperView.update(delta);
        }

        if (this.shotEngine && this.shotEngine.update) {
            this.shotEngine.update(delta);
        }

        this.renderer.render(this.scene, this.camera);
    }

    checkWallCollision() {
        if (!this.ball || !this.wallSystem) return;
        const ballPos = this.ball.position;
        const ballRadius = this.ball.radius;
        const wallBounds = this.wallSystem.getWallBounds();
        
        wallBounds.forEach(bound => {
            const dist = ballPos.distanceTo(bound.position);
            if (dist < ballRadius + bound.radius) {
                const normal = new THREE.Vector3().subVectors(ballPos, bound.position).normalize();
                this.ball.velocity.reflect(normal);
                this.ball.velocity.multiplyScalar(0.6);
            }
        });
    }

    start() {
        this.renderer.setAnimationLoop(() => this.update());
    }
}
