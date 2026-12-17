import * as THREE from 'three';

export const SHOT_TYPES = {
    TRIVELA: 'trivela',
    CURVE: 'curve',
    DIP: 'dip',
    KNUCKLEBALL: 'knuckleball',
    DIP_TRIVELA: 'dip_trivela',
    DIP_CURVE: 'dip_curve',
};

export const SHOT_LABELS = {
    [SHOT_TYPES.TRIVELA]: 'Trivela',
    [SHOT_TYPES.CURVE]: 'Curve',
    [SHOT_TYPES.DIP]: 'Dip',
    [SHOT_TYPES.KNUCKLEBALL]: 'Knuckleball',
    [SHOT_TYPES.DIP_TRIVELA]: 'Dip-Trivela',
    [SHOT_TYPES.DIP_CURVE]: 'Dip-Curve',
};

const SHOT_PATHS = {
    [SHOT_TYPES.TRIVELA]: generateTrivelaPath,
    [SHOT_TYPES.CURVE]: generateCurvePath,
    [SHOT_TYPES.DIP]: generateDipPath,
    [SHOT_TYPES.KNUCKLEBALL]: generateKnuckleballPath,
    [SHOT_TYPES.DIP_TRIVELA]: generateDipTrivelaPath,
    [SHOT_TYPES.DIP_CURVE]: generateDipCurvePath,
};

export class TracingSystem {
    constructor(scene, camera, canvas) {
        this.scene = scene;
        this.camera = camera;
        this.canvas = canvas;

        this.active = false;
        this.shotType = SHOT_TYPES.CURVE;

        this.pathPoints = [];
        this.userPoints = [];
        this.rawPoints = [];

        this.lineMesh = null;
        this.userLineMesh = null;
        this.targetLineMesh = null;

        this.startTime = 0;
        this.endTime = 0;
        this.minDuration = 400;
        this.maxDuration = 3500;

        this.tolerance = 25; // base tolerance in world units (scaled by technique)

        this.onComplete = null;
        this.onUpdate = null;

        this.technique = 50; // 0-100, affects line width

        this._boundPointerDown = this._onPointerDown.bind(this);
        this._boundPointerMove = this._onPointerMove.bind(this);
        this._boundPointerUp = this._onPointerUp.bind(this);
    }

    setTechnique(value) {
        this.technique = Math.max(0, Math.min(100, value));
        // Wider line = more forgiving tolerance
        this.tolerance = 18 + (this.technique / 100) * 14; // 18 to 32
    }

    setShotType(type) {
        if (SHOT_PATHS[type]) {
            this.shotType = type;
            this._generatePath();
        }
    }

    start(shotType = null) {
        if (shotType) this.setShotType(shotType);
        this._generatePath();
        this._createVisuals();
        this._attachListeners();

        this.active = true;
        this.userPoints = [];
        this.rawPoints = [];
        this.startTime = performance.now();
    }

    stop() {
        if (!this.active) return 0;
        this.active = false;
        this._detachListeners();
        this._cleanupVisuals();

        this.endTime = performance.now();
        const score = this._calculateScore();

        if (this.onComplete) {
            this.onComplete(score, this._getMetrics());
        }

        return score;
    }

    _generatePath() {
        const generator = SHOT_PATHS[this.shotType];
        this.pathPoints = generator();
    }

    _createVisuals() {
        this._cleanupVisuals();

        const targetGeometry = new THREE.BufferGeometry();
        const targetPositions = new Float32Array(this.pathPoints.length * 3);
        this.pathPoints.forEach((p, i) => {
            targetPositions[i * 3] = p.x;
            targetPositions[i * 3 + 1] = p.y;
            targetPositions[i * 3 + 2] = p.z;
        });
        targetGeometry.setAttribute('position', new THREE.BufferAttribute(targetPositions, 3));

        const targetMaterial = new THREE.LineBasicMaterial({
            color: 0x00ff88,
            opacity: 0.5,
            transparent: true,
        });
        this.targetLineMesh = new THREE.Line(targetGeometry, targetMaterial);
        this.scene.add(this.targetLineMesh);

        const userGeometry = new THREE.BufferGeometry();
        userGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
        userGeometry.setDrawRange(0, 0);

        const lineWidth = 2 + (this.technique / 100) * 3; // wider for higher technique

        const userMaterial = new THREE.LineBasicMaterial({
            color: 0xffaa00,
            opacity: 0.9,
            transparent: true,
            linewidth: lineWidth,
        });
        this.userLineMesh = new THREE.Line(userGeometry, userMaterial);
        this.scene.add(this.userLineMesh);

        this._createGuidanceCircles();
    }

    _createGuidanceCircles() {
        this.guidanceCircles = [];
        const step = Math.max(1, Math.floor(this.pathPoints.length / 8));

        for (let i = 0; i < this.pathPoints.length; i += step) {
            const p = this.pathPoints[i];
            const ringGeo = new THREE.RingGeometry(this.tolerance * 0.7, this.tolerance, 16);
            const ringMat = new THREE.MeshBasicMaterial({
                color: 0x00ff88,
                opacity: 0.25,
                transparent: true,
                side: THREE.DoubleSide,
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.position.set(p.x, p.y, p.z);
            ring.rotation.x = -Math.PI / 2;
            ring.userData.index = i;
            ring.userData.hit = false;
            this.scene.add(ring);
            this.guidanceCircles.push(ring);
        }

        if (this.pathPoints.length > 0) {
            const last = this.pathPoints[this.pathPoints.length - 1];
            const endGeo = new THREE.RingGeometry(this.tolerance * 0.5, this.tolerance * 1.5, 32);
            const endMat = new THREE.MeshBasicMaterial({
                color: 0xff4444,
                opacity: 0.5,
                transparent: true,
                side: THREE.DoubleSide,
            });
            this.endRing = new THREE.Mesh(endGeo, endMat);
            this.endRing.position.set(last.x, last.y, last.z);
            this.endRing.rotation.x = -Math.PI / 2;
            this.endRing.userData.hit = false;
            this.scene.add(this.endRing);
        }
    }

    _cleanupVisuals() {
        const dispose = (obj) => {
            if (obj) {
                this.scene.remove(obj);
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) obj.material.dispose();
            }
        };
        dispose(this.targetLineMesh);
        dispose(this.userLineMesh);
        dispose(this.endRing);
        this.targetLineMesh = null;
        this.userLineMesh = null;
        this.endRing = null;
        if (this.guidanceCircles) {
            this.guidanceCircles.forEach(c => dispose(c));
            this.guidanceCircles = [];
        }
    }

    _attachListeners() {
        this.canvas.addEventListener('pointerdown', this._boundPointerDown);
        this.canvas.addEventListener('pointermove', this._boundPointerMove);
        this.canvas.addEventListener('pointerup', this._boundPointerUp);
        this.canvas.addEventListener('pointerleave', this._boundPointerUp);
        this.canvas.addEventListener('pointercancel', this._boundPointerUp);
    }

    _detachListeners() {
        this.canvas.removeEventListener('pointerdown', this._boundPointerDown);
        this.canvas.removeEventListener('pointermove', this._boundPointerMove);
        this.canvas.removeEventListener('pointerup', this._boundPointerUp);
        this.canvas.removeEventListener('pointerleave', this._boundPointerUp);
        this.canvas.removeEventListener('pointercancel', this._boundPointerUp);
    }

    _onPointerDown(e) {
        if (!this.active) return;
        e.preventDefault();
        this._addPoint(e);
    }

    _onPointerMove(e) {
        if (!this.active) return;
        if (e.buttons !== 1) return;
        this._addPoint(e);
    }

    _onPointerUp(e) {
        if (!this.active) return;
        this.stop();
    }

    _addPoint(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        const ndc = new THREE.Vector2(x, y);
        const ray = new THREE.Raycaster();
        ray.setFromCamera(ndc, this.camera);

        const planeY = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const intersect = new THREE.Vector3();
        ray.ray.intersectPlane(planeY, intersect);

        if (intersect) {
            this.rawPoints.push({ x: intersect.x, y: intersect.y, z: intersect.z, t: performance.now() });

            if (this.rawPoints.length === 1 ||
                this._distance(this.rawPoints[this.rawPoints.length - 1], this.rawPoints[this.rawPoints.length - 2]) > 0.5) {
                this.userPoints.push({ x: intersect.x, y: intersect.y, z: intersect.z, t: performance.now() });
                this._updateUserLine();
                this._checkGuidanceCircles(intersect);

                if (this.onUpdate) {
                    this.onUpdate(this._getLiveMetrics());
                }
            }
        }
    }

    _updateUserLine() {
        if (this.userPoints.length < 2) return;

        const positions = new Float32Array(this.userPoints.length * 3);
        this.userPoints.forEach((p, i) => {
            positions[i * 3] = p.x;
            positions[i * 3 + 1] = p.y;
            positions[i * 3 + 2] = p.z;
        });

        this.userLineMesh.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.userLineMesh.geometry.setDrawRange(0, this.userPoints.length);
        this.userLineMesh.geometry.attributes.position.needsUpdate = true;
    }

    _checkGuidanceCircles(point) {
        if (!this.guidanceCircles) return;

        this.guidanceCircles.forEach(circle => {
            if (circle.userData.hit) return;
            const idx = circle.userData.index;
            const target = this.pathPoints[idx];
            const dist = this._distance(point, target);
            if (dist <= this.tolerance) {
                circle.userData.hit = true;
                circle.material.color.setHex(0x00ff88);
                circle.material.opacity = 0.8;
            }
        });

        if (this.endRing && !this.endRing.userData.hit) {
            const last = this.pathPoints[this.pathPoints.length - 1];
            const dist = this._distance(point, last);
            if (dist <= this.tolerance * 1.5) {
                this.endRing.userData.hit = true;
                this.endRing.material.color.setHex(0x00ff88);
                this.endRing.material.opacity = 0.9;
            }
        }
    }

    _distance(a, b) {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dz = a.z - b.z;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    _calculateScore() {
        if (this.userPoints.length < 2 || this.pathPoints.length < 2) return 0;

        const accuracyScore = this._calculateAccuracy();
        const smoothnessScore = this._calculateSmoothness();
        const completionScore = this._calculateCompletion();
        const timeScore = this._calculateTimeScore();

        const weights = { accuracy: 0.45, smoothness: 0.25, completion: 0.2, time: 0.1 };

        const finalScore = Math.round(
            accuracyScore * weights.accuracy +
            smoothnessScore * weights.smoothness +
            completionScore * weights.completion +
            timeScore * weights.time
        );

        return Math.max(0, Math.min(100, finalScore));
    }

    _calculateAccuracy() {
        let totalDist = 0;
        let validComparisons = 0;

        for (const userPt of this.userPoints) {
            let minDist = Infinity;
            for (const pathPt of this.pathPoints) {
                const d = this._distance(userPt, pathPt);
                if (d < minDist) minDist = d;
            }
            totalDist += minDist;
            validComparisons++;
        }

        const avgDist = totalDist / validComparisons;
        const score = Math.max(0, 100 - (avgDist / this.tolerance) * 100);
        return score;
    }

    _calculateSmoothness() {
        if (this.userPoints.length < 3) return 100;

        let totalCurvature = 0;
        let segments = 0;

        for (let i = 1; i < this.userPoints.length - 1; i++) {
            const p0 = new THREE.Vector3(this.userPoints[i - 1].x, this.userPoints[i - 1].y, this.userPoints[i - 1].z);
            const p1 = new THREE.Vector3(this.userPoints[i].x, this.userPoints[i].y, this.userPoints[i].z);
            const p2 = new THREE.Vector3(this.userPoints[i + 1].x, this.userPoints[i + 1].y, this.userPoints[i + 1].z);

            const v1 = new THREE.Vector3().subVectors(p1, p0);
            const v2 = new THREE.Vector3().subVectors(p2, p1);

            const len1 = v1.length();
            const len2 = v2.length();
            if (len1 < 0.1 || len2 < 0.1) continue;

            v1.normalize();
            v2.normalize();

            const angle = Math.acos(Math.max(-1, Math.min(1, v1.dot(v2))));
            totalCurvature += angle;
            segments++;
        }

        if (segments === 0) return 100;

        const avgCurvature = totalCurvature / segments;
        const maxExpectedCurvature = Math.PI / 3;
        return Math.max(0, 100 - (avgCurvature / maxExpectedCurvature) * 100);
    }

    _calculateCompletion() {
        if (this.pathPoints.length === 0) return 0;

        const lastPathPt = this.pathPoints[this.pathPoints.length - 1];
        const lastUserPt = this.userPoints[this.userPoints.length - 1];

        const distToEnd = this._distance(lastUserPt, lastPathPt);
        const pathLength = this._getPathLength(this.pathPoints);
        const userLength = this._getPathLength(this.userPoints);

        const lengthRatio = Math.min(1, userLength / pathLength);
        const endProximity = Math.max(0, 1 - distToEnd / (this.tolerance * 2));

        return Math.round((lengthRatio * 0.7 + endProximity * 0.3) * 100);
    }

    _calculateTimeScore() {
        const duration = this.endTime - this.startTime;
        if (duration < this.minDuration) return 50;
        if (duration > this.maxDuration) return 70;
        return 100;
    }

    _getPathLength(points) {
        let len = 0;
        for (let i = 1; i < points.length; i++) {
            len += this._distance(points[i], points[i - 1]);
        }
        return len;
    }

    _getMetrics() {
        return {
            accuracy: this._calculateAccuracy(),
            smoothness: this._calculateSmoothness(),
            completion: this._calculateCompletion(),
            time: this._calculateTimeScore(),
            duration: this.endTime - this.startTime,
            pointsRecorded: this.userPoints.length,
            shotType: this.shotType,
        };
    }

    _getLiveMetrics() {
        return {
            currentAccuracy: this._calculateAccuracy(),
            currentSmoothness: this._calculateSmoothness(),
            progress: this._calculateCompletion(),
            pointsCount: this.userPoints.length,
        };
    }

    dispose() {
        this.stop();
        this._cleanupVisuals();
    }
}

function generateTrivelaPath() {
    const points = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        // Outside-foot curve: wide arc that bends out then in
        const curve = Math.sin(t * Math.PI) * 3.5;
        points.push({
            x: curve * t,
            y: 0.11 + t * 0.45,
            z: -t * 15,
        });
    }
    return points;
}

function generateCurvePath() {
    const points = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const curve = Math.sin(t * Math.PI) * 4;
        points.push({
            x: -curve * t,
            y: 0.11 + t * 0.5 + Math.sin(t * Math.PI) * 0.3,
            z: -t * 15,
        });
    }
    return points;
}

function generateDipPath() {
    const points = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const dip = Math.sin(t * Math.PI) * 1.8;
        points.push({
            x: 0,
            y: 0.11 + t * 0.7 - dip,
            z: -t * 15,
        });
    }
    return points;
}

function generateKnuckleballPath() {
    const points = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const wobbleX = Math.sin(t * Math.PI * 5) * 0.4 * (1 - t);
        const wobbleZ = Math.cos(t * Math.PI * 3) * 0.3 * (1 - t);
        points.push({
            x: wobbleX,
            y: 0.11 + t * 0.5,
            z: -t * 15 + wobbleZ,
        });
    }
    return points;
}

function generateDipTrivelaPath() {
    const points = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const curve = Math.sin(t * Math.PI) * 3;
        const dip = Math.sin(t * Math.PI) * 1.5;
        points.push({
            x: curve * t,
            y: 0.11 + t * 0.55 - dip,
            z: -t * 15,
        });
    }
    return points;
}

function generateDipCurvePath() {
    const points = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const curve = Math.sin(t * Math.PI) * 3.5;
        const dip = Math.sin(t * Math.PI) * 1.2;
        points.push({
            x: -curve * t,
            y: 0.11 + t * 0.6 - dip,
            z: -t * 15,
        });
    }
    return points;
}
