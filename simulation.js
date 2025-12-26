// Realistic Bee Hive Simulation
// Features: Pan/zoom, visible hive cells, age-based roles, predators

class BeeSimulation {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.tooltip = document.getElementById('tooltip');

        // World size (much larger than screen)
        this.worldWidth = 4000;
        this.worldHeight = 3000;

        // Camera/viewport
        this.camera = {
            x: 0,
            y: 0,
            zoom: 1,
            minZoom: 0.3,
            maxZoom: 2,
            dragging: false,
            dragStart: { x: 0, y: 0 },
            lastPos: { x: 0, y: 0 }
        };

        this.resize();
        window.addEventListener('resize', () => this.resize());

        // Mouse controls
        this.canvas.addEventListener('mousedown', (e) => this.handleMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        this.canvas.addEventListener('mouseup', (e) => this.handleMouseUp(e));
        this.canvas.addEventListener('mouseleave', () => this.handleMouseUp());
        this.canvas.addEventListener('wheel', (e) => this.handleWheel(e));
        this.canvas.addEventListener('click', (e) => this.handleClick(e));

        // Simulation state
        this.bees = [];
        this.flowers = [];
        this.particles = [];
        this.predators = [];

        // Hive structure
        this.hive = null;

        // Time (1 "bee day" = ~1000 frames at normal speed, bee lives ~35 days)
        this.time = 0;
        this.dayLength = 1000;
        this.paused = false;
        this.speed = 1.0;
        this.flowerSpawnRate = 0.002;
        this.predatorSpawnRate = 0.0003;

        // Initialize
        this.init();
        this.animate();
    }

    init() {
        // Create hive at center of world
        this.hive = new Hive(this.worldWidth / 2, this.worldHeight / 2, this);

        // Center camera on hive
        this.camera.x = this.worldWidth / 2 - this.canvas.width / 2;
        this.camera.y = this.worldHeight / 2 - this.canvas.height / 2;

        // Create queen bee
        this.bees.push(new Bee(this.hive.x, this.hive.y, 'queen', this, 1000));

        // Create initial worker bees of various ages
        for (let i = 0; i < 30; i++) {
            const age = Math.floor(Math.random() * 25) + 1; // Random age 1-25 days
            this.bees.push(new Bee(this.hive.x, this.hive.y, 'worker', this, age));
        }

        // Create some initial drones
        for (let i = 0; i < 5; i++) {
            this.bees.push(new Bee(this.hive.x, this.hive.y, 'drone', this, Math.floor(Math.random() * 10) + 1));
        }

        // Create initial flowers scattered around the world
        for (let i = 0; i < 40; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 300 + Math.random() * 1500;
            const x = this.worldWidth / 2 + Math.cos(angle) * dist;
            const y = this.worldHeight / 2 + Math.sin(angle) * dist;
            this.flowers.push(new Flower(x, y, this));
        }
    }

    resize() {
        this.canvas.width = this.canvas.offsetWidth;
        this.canvas.height = this.canvas.offsetHeight;
    }

    // Convert screen coordinates to world coordinates
    screenToWorld(screenX, screenY) {
        return {
            x: (screenX / this.camera.zoom) + this.camera.x,
            y: (screenY / this.camera.zoom) + this.camera.y
        };
    }

    // Convert world coordinates to screen coordinates
    worldToScreen(worldX, worldY) {
        return {
            x: (worldX - this.camera.x) * this.camera.zoom,
            y: (worldY - this.camera.y) * this.camera.zoom
        };
    }

    handleMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        this.camera.dragging = true;
        this.camera.dragStart = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        this.camera.lastPos = { x: this.camera.x, y: this.camera.y };
    }

    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        if (this.camera.dragging) {
            const dx = (mouseX - this.camera.dragStart.x) / this.camera.zoom;
            const dy = (mouseY - this.camera.dragStart.y) / this.camera.zoom;
            this.camera.x = this.camera.lastPos.x - dx;
            this.camera.y = this.camera.lastPos.y - dy;

            // Clamp camera to world bounds
            this.camera.x = Math.max(0, Math.min(this.worldWidth - this.canvas.width / this.camera.zoom, this.camera.x));
            this.camera.y = Math.max(0, Math.min(this.worldHeight - this.canvas.height / this.camera.zoom, this.camera.y));
        }

        // Tooltip for hovering over bees
        const worldPos = this.screenToWorld(mouseX, mouseY);
        for (let bee of this.bees) {
            const dx = bee.x - worldPos.x;
            const dy = bee.y - worldPos.y;
            if (Math.sqrt(dx*dx + dy*dy) < 15 / this.camera.zoom) {
                this.tooltip.style.display = 'block';
                this.tooltip.style.left = (e.clientX + 10) + 'px';
                this.tooltip.style.top = (e.clientY + 10) + 'px';
                const role = bee.type === 'worker' ? bee.getCurrentRole() : bee.type;
                this.tooltip.textContent = `${role.toUpperCase()} | Age: ${bee.age} days | Energy: ${Math.floor(bee.energy)}`;
                return;
            }
        }
        this.tooltip.style.display = 'none';
    }

    handleMouseUp(e) {
        this.camera.dragging = false;
    }

    handleWheel(e) {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Get world position before zoom
        const worldBefore = this.screenToWorld(mouseX, mouseY);

        // Adjust zoom
        const zoomDelta = e.deltaY > 0 ? 0.9 : 1.1;
        this.camera.zoom = Math.max(this.camera.minZoom, Math.min(this.camera.maxZoom, this.camera.zoom * zoomDelta));

        // Get world position after zoom
        const worldAfter = this.screenToWorld(mouseX, mouseY);

        // Adjust camera to keep mouse position stable
        this.camera.x += worldBefore.x - worldAfter.x;
        this.camera.y += worldBefore.y - worldAfter.y;

        // Clamp camera
        this.camera.x = Math.max(0, Math.min(this.worldWidth - this.canvas.width / this.camera.zoom, this.camera.x));
        this.camera.y = Math.max(0, Math.min(this.worldHeight - this.canvas.height / this.camera.zoom, this.camera.y));
    }

    handleClick(e) {
        if (this.camera.dragging) return;

        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // Check if it was a drag or a click
        const dragDist = Math.sqrt(
            Math.pow(mouseX - this.camera.dragStart.x, 2) +
            Math.pow(mouseY - this.camera.dragStart.y, 2)
        );

        if (dragDist < 5) {
            const worldPos = this.screenToWorld(mouseX, mouseY);
            this.flowers.push(new Flower(worldPos.x, worldPos.y, this));
        }
    }

    addFlower() {
        const angle = Math.random() * Math.PI * 2;
        const dist = 200 + Math.random() * 1500;
        const x = this.hive.x + Math.cos(angle) * dist;
        const y = this.hive.y + Math.sin(angle) * dist;

        // Keep within world bounds
        const clampedX = Math.max(50, Math.min(this.worldWidth - 50, x));
        const clampedY = Math.max(50, Math.min(this.worldHeight - 50, y));

        this.flowers.push(new Flower(clampedX, clampedY, this));
    }

    spawnPredator() {
        const angle = Math.random() * Math.PI * 2;
        const dist = 800 + Math.random() * 500;
        const x = this.hive.x + Math.cos(angle) * dist;
        const y = this.hive.y + Math.sin(angle) * dist;

        const types = ['wasp', 'hornet', 'bird'];
        const type = types[Math.floor(Math.random() * types.length)];

        this.predators.push(new Predator(x, y, type, this));
    }

    togglePause() {
        this.paused = !this.paused;
        document.getElementById('pause-text').textContent = this.paused ? 'Resume ▶' : 'Pause ⏸';
    }

    setSpeed(value) {
        this.speed = parseFloat(value);
        document.getElementById('speed-value').textContent = value + 'x';
    }

    setFlowerRate(value) {
        this.flowerSpawnRate = parseFloat(value) / 10000;
    }

    reset() {
        this.bees = [];
        this.flowers = [];
        this.particles = [];
        this.predators = [];
        this.time = 0;
        this.init();
    }

    isNight() {
        const dayProgress = (this.time % this.dayLength) / this.dayLength;
        return dayProgress >= 0.5;
    }

    update() {
        if (this.paused) return;

        for (let i = 0; i < this.speed; i++) {
            this.time++;

            // Age bees each day
            if (this.time % this.dayLength === 0) {
                this.bees.forEach(bee => bee.age++);
            }

            // Random flower spawning
            if (Math.random() < this.flowerSpawnRate && !this.isNight()) {
                this.addFlower();
            }

            // Random predator spawning (only during day, less frequent)
            if (Math.random() < this.predatorSpawnRate && !this.isNight()) {
                this.spawnPredator();
            }

            // Update hive
            this.hive.update();

            // Update all entities
            this.bees.forEach(bee => bee.update());
            this.flowers.forEach(flower => flower.update());
            this.particles.forEach(particle => particle.update());
            this.predators.forEach(predator => predator.update());

            // Remove dead entities
            this.particles = this.particles.filter(p => p.life > 0);
            this.flowers = this.flowers.filter(f => f.isAlive());
            this.bees = this.bees.filter(b => b.isAlive());
            this.predators = this.predators.filter(p => p.isAlive());

            // Eject drones when food is low
            if (this.hive.honey < 100 && !this.isNight()) {
                const drones = this.bees.filter(b => b.type === 'drone');
                drones.forEach(d => d.ejected = true);
            }
        }
    }

    draw() {
        // Sky gradient based on time of day
        const dayProgress = (this.time % this.dayLength) / this.dayLength;
        const isDaytime = dayProgress < 0.5;

        let bgColor1, bgColor2;
        if (isDaytime) {
            const t = dayProgress * 2;
            bgColor1 = this.lerpColor('#87CEEB', '#135e96', Math.abs(t - 0.5) * 0.5);
            bgColor2 = this.lerpColor('#228B22', '#145214', Math.abs(t - 0.5) * 0.5);
        } else {
            bgColor1 = '#0a1628';
            bgColor2 = '#0a200a';
        }

        const gradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        gradient.addColorStop(0, bgColor1);
        gradient.addColorStop(0.6, bgColor1);
        gradient.addColorStop(1, bgColor2);
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Apply camera transform
        this.ctx.save();
        this.ctx.scale(this.camera.zoom, this.camera.zoom);
        this.ctx.translate(-this.camera.x, -this.camera.y);

        // Draw ground
        this.ctx.fillStyle = isDaytime ? '#228B22' : '#0a200a';
        this.ctx.fillRect(0, this.worldHeight * 0.6, this.worldWidth, this.worldHeight * 0.4);

        // Draw flowers
        this.flowers.forEach(flower => flower.draw(this.ctx));

        // Draw hive
        this.hive.draw(this.ctx);

        // Draw particles
        this.particles.forEach(particle => particle.draw(this.ctx));

        // Draw predators
        this.predators.forEach(predator => predator.draw(this.ctx));

        // Draw bees
        this.bees.forEach(bee => bee.draw(this.ctx));

        this.ctx.restore();

        // Draw minimap
        this.drawMinimap();

        // Update UI
        this.updateUI();
    }

    drawMinimap() {
        const mapSize = 150;
        const mapX = 10;
        const mapY = this.canvas.height - mapSize - 10;
        const scale = mapSize / Math.max(this.worldWidth, this.worldHeight);

        // Background
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        this.ctx.fillRect(mapX, mapY, mapSize * (this.worldWidth / Math.max(this.worldWidth, this.worldHeight)),
                          mapSize * (this.worldHeight / Math.max(this.worldWidth, this.worldHeight)));

        // Hive
        this.ctx.fillStyle = '#8B4513';
        this.ctx.beginPath();
        this.ctx.arc(mapX + this.hive.x * scale, mapY + this.hive.y * scale, 5, 0, Math.PI * 2);
        this.ctx.fill();

        // Flowers
        this.ctx.fillStyle = '#ff69b4';
        this.flowers.forEach(f => {
            this.ctx.beginPath();
            this.ctx.arc(mapX + f.x * scale, mapY + f.y * scale, 2, 0, Math.PI * 2);
            this.ctx.fill();
        });

        // Predators
        this.ctx.fillStyle = '#ff0000';
        this.predators.forEach(p => {
            this.ctx.beginPath();
            this.ctx.arc(mapX + p.x * scale, mapY + p.y * scale, 3, 0, Math.PI * 2);
            this.ctx.fill();
        });

        // Viewport rectangle
        this.ctx.strokeStyle = '#fff';
        this.ctx.lineWidth = 1;
        this.ctx.strokeRect(
            mapX + this.camera.x * scale,
            mapY + this.camera.y * scale,
            (this.canvas.width / this.camera.zoom) * scale,
            (this.canvas.height / this.camera.zoom) * scale
        );
    }

    lerpColor(color1, color2, t) {
        const c1 = this.hexToRgb(color1);
        const c2 = this.hexToRgb(color2);
        const r = Math.floor(c1.r + (c2.r - c1.r) * t);
        const g = Math.floor(c1.g + (c2.g - c1.g) * t);
        const b = Math.floor(c1.b + (c2.b - c1.b) * t);
        return `rgb(${r}, ${g}, ${b})`;
    }

    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 0, g: 0, b: 0 };
    }

    updateUI() {
        const workers = this.bees.filter(b => b.type === 'worker');
        const roleCounts = {
            queen: this.bees.filter(b => b.type === 'queen').length,
            drone: this.bees.filter(b => b.type === 'drone').length,
            cleaner: workers.filter(b => b.getCurrentRole() === 'cleaner').length,
            nurse: workers.filter(b => b.getCurrentRole() === 'nurse').length,
            builder: workers.filter(b => b.getCurrentRole() === 'builder').length,
            guard: workers.filter(b => b.getCurrentRole() === 'guard').length,
            forager: workers.filter(b => b.getCurrentRole() === 'forager').length
        };

        document.getElementById('total-bees').textContent = this.bees.length;
        document.getElementById('honey').textContent = Math.floor(this.hive.honey);
        document.getElementById('pollen').textContent = Math.floor(this.hive.pollen);
        document.getElementById('flowers').textContent = this.flowers.length;
        document.getElementById('queen-count').textContent = roleCounts.queen;
        document.getElementById('forager-count').textContent = roleCounts.forager;
        document.getElementById('nurse-count').textContent = roleCounts.nurse + roleCounts.cleaner + roleCounts.builder;
        document.getElementById('scout-count').textContent = roleCounts.guard;

        const dayProgress = (this.time % this.dayLength) / this.dayLength;
        const isDaytime = dayProgress < 0.5;
        document.getElementById('time').textContent = isDaytime ? '☀️ Day' : '🌙 Night';

        const storagePercent = Math.min(100, (this.hive.honey / this.hive.maxHoney) * 100);
        document.getElementById('food-storage').style.width = storagePercent + '%';
        document.getElementById('food-storage').textContent = Math.floor(storagePercent) + '%';
    }

    animate() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.animate());
    }
}

// ============ HIVE CLASS ============
class Hive {
    constructor(x, y, simulation) {
        this.x = x;
        this.y = y;
        this.sim = simulation;

        // Resources
        this.honey = 500;
        this.pollen = 200;
        this.maxHoney = 2000;
        this.maxPollen = 1000;

        // Hive structure - hexagonal cells
        this.cells = [];
        this.cellSize = 20;
        this.hiveRadius = 8; // Number of cell rings
        this.createCells();

        // Hive stats
        this.cleanliness = 100;
        this.temperature = 35; // Ideal is 35°C
    }

    createCells() {
        // Create hexagonal grid of cells
        for (let ring = 0; ring <= this.hiveRadius; ring++) {
            if (ring === 0) {
                this.cells.push(new HiveCell(this.x, this.y, this));
            } else {
                for (let i = 0; i < 6 * ring; i++) {
                    const angle = (Math.PI / 3) * Math.floor(i / ring) + (Math.PI / 6);
                    const ringOffset = (i % ring) / ring;
                    const nextAngle = angle + Math.PI / 3;

                    const startX = this.x + Math.cos(angle) * ring * this.cellSize * 1.7;
                    const startY = this.y + Math.sin(angle) * ring * this.cellSize * 1.7;
                    const endX = this.x + Math.cos(nextAngle) * ring * this.cellSize * 1.7;
                    const endY = this.y + Math.sin(nextAngle) * ring * this.cellSize * 1.7;

                    const cellX = startX + (endX - startX) * ringOffset;
                    const cellY = startY + (endY - startY) * ringOffset;

                    this.cells.push(new HiveCell(cellX, cellY, this));
                }
            }
        }
    }

    update() {
        // Update cells
        this.cells.forEach(cell => cell.update());

        // Slowly decrease cleanliness
        if (Math.random() < 0.001) {
            this.cleanliness = Math.max(0, this.cleanliness - 0.1);
        }

        // Temperature fluctuation
        this.temperature += (Math.random() - 0.5) * 0.1;
    }

    getEmptyCell(type) {
        const emptyCells = this.cells.filter(c => c.state === 'empty' && c.clean);
        if (emptyCells.length === 0) return null;
        return emptyCells[Math.floor(Math.random() * emptyCells.length)];
    }

    getDirtyCell() {
        const dirtyCells = this.cells.filter(c => !c.clean);
        if (dirtyCells.length === 0) return null;
        return dirtyCells[Math.floor(Math.random() * dirtyCells.length)];
    }

    getCellNeedingCare() {
        const broodCells = this.cells.filter(c =>
            (c.state === 'egg' || c.state === 'larva') &&
            c.lastFed > 50
        );
        if (broodCells.length === 0) return null;
        return broodCells.reduce((a, b) => a.lastFed > b.lastFed ? a : b);
    }

    getCellWithHoney() {
        const honeyCells = this.cells.filter(c => c.state === 'honey' && c.contents > 0);
        if (honeyCells.length === 0) return null;
        return honeyCells[Math.floor(Math.random() * honeyCells.length)];
    }

    draw(ctx) {
        // Draw hive background (tree/structure)
        ctx.fillStyle = '#5D4037';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y - 100, 80, 200, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw hive entrance
        ctx.fillStyle = '#3E2723';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y + 80, 40, 25, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw cells
        this.cells.forEach(cell => cell.draw(ctx));

        // Draw hive border glow
        ctx.strokeStyle = 'rgba(255, 200, 0, 0.3)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.hiveRadius * this.cellSize * 1.8, 0, Math.PI * 2);
        ctx.stroke();
    }
}

// ============ HIVE CELL CLASS ============
class HiveCell {
    constructor(x, y, hive) {
        this.x = x;
        this.y = y;
        this.hive = hive;
        this.size = hive.cellSize;

        // Cell state: empty, egg, larva, pupa, honey, pollen
        this.state = 'empty';
        this.contents = 0;
        this.maxContents = 100;
        this.clean = true;
        this.progress = 0; // Development progress for brood
        this.lastFed = 0; // Frames since last feeding
    }

    update() {
        if (this.state === 'egg') {
            this.progress++;
            this.lastFed++;
            if (this.progress > 300) { // 3 days to hatch
                this.state = 'larva';
                this.progress = 0;
            }
        } else if (this.state === 'larva') {
            this.lastFed++;
            // Larvae need feeding to progress
            if (this.contents > 0) {
                this.progress++;
                this.contents -= 0.1;
            }
            if (this.progress > 600) { // 6 days as larva
                this.state = 'pupa';
                this.progress = 0;
            }
            // Larva dies if not fed
            if (this.lastFed > 200) {
                this.state = 'empty';
                this.clean = false;
                this.progress = 0;
                this.contents = 0;
            }
        } else if (this.state === 'pupa') {
            this.progress++;
            if (this.progress > 1200) { // 12 days as pupa
                // Emerge as new bee!
                const sim = this.hive.sim;
                const isWorker = Math.random() < 0.9;
                sim.bees.push(new Bee(this.x, this.y, isWorker ? 'worker' : 'drone', sim, 1));
                this.state = 'empty';
                this.clean = false;
                this.progress = 0;
            }
        }
    }

    draw(ctx) {
        // Draw hexagon
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 6;
            const hx = this.x + this.size * Math.cos(angle);
            const hy = this.y + this.size * Math.sin(angle);
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.closePath();

        // Fill based on state
        let fillColor;
        switch (this.state) {
            case 'empty':
                fillColor = this.clean ? '#F5DEB3' : '#8B7355';
                break;
            case 'egg':
                fillColor = '#FFFAF0';
                break;
            case 'larva':
                fillColor = '#FFF8DC';
                break;
            case 'pupa':
                fillColor = '#DEB887';
                break;
            case 'honey':
                const honeyAlpha = Math.min(1, this.contents / this.maxContents);
                fillColor = `rgba(255, 200, 0, ${0.3 + honeyAlpha * 0.7})`;
                break;
            case 'pollen':
                fillColor = '#DAA520';
                break;
            default:
                fillColor = '#F5DEB3';
        }

        ctx.fillStyle = fillColor;
        ctx.fill();

        ctx.strokeStyle = '#8B7355';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Draw contents indicator
        if (this.state === 'egg') {
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.ellipse(this.x, this.y, 3, 6, 0, 0, Math.PI * 2);
            ctx.fill();
        } else if (this.state === 'larva') {
            ctx.fillStyle = '#FFFACD';
            ctx.beginPath();
            ctx.arc(this.x, this.y, 6, 0, Math.PI * 2);
            ctx.fill();
            // Draw C-shape
            ctx.strokeStyle = '#F0E68C';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x, this.y, 4, 0.5, Math.PI * 1.5);
            ctx.stroke();
        } else if (this.state === 'pupa') {
            ctx.fillStyle = '#D2B48C';
            ctx.beginPath();
            ctx.ellipse(this.x, this.y, 5, 8, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}

// ============ BEE CLASS ============
class Bee {
    constructor(x, y, type, simulation, age = 1) {
        this.x = x;
        this.y = y;
        this.type = type; // queen, worker, drone
        this.sim = simulation;
        this.age = age; // Age in days

        // Movement
        this.vx = 0;
        this.vy = 0;
        this.angle = Math.random() * Math.PI * 2;
        this.speed = type === 'queen' ? 1 : (type === 'drone' ? 1.5 : 2);

        // State
        this.state = 'idle';
        this.target = null;
        this.energy = 100;
        this.maxEnergy = 100;
        this.carryingPollen = 0;
        this.carryingNectar = 0;
        this.maxCarry = 30;

        // Lifespan (workers live ~35 days as adults, queen lives years)
        this.maxAge = type === 'queen' ? 10000 : (type === 'drone' ? 50 : 40);
        this.ejected = false; // For drones being ejected

        // Visual
        this.size = type === 'queen' ? 14 : (type === 'drone' ? 10 : 8);
        this.wingAngle = 0;

        // Work timer
        this.workTimer = 0;
    }

    getCurrentRole() {
        if (this.type !== 'worker') return this.type;

        // Age-based role assignment
        if (this.age <= 2) return 'cleaner';
        if (this.age <= 10) return 'nurse';
        if (this.age <= 17) return 'builder';
        if (this.age <= 21) return 'guard';
        return 'forager';
    }

    isAlive() {
        if (this.energy <= 0) return false;
        if (this.age >= this.maxAge) return false;
        if (this.ejected) {
            // Ejected drones wander and die
            this.energy -= 0.5;
        }
        return true;
    }

    update() {
        // Energy consumption
        this.energy -= 0.02;

        // Wing animation
        this.wingAngle += 0.5;

        // Role-based behavior
        if (this.type === 'queen') {
            this.updateQueen();
        } else if (this.type === 'drone') {
            this.updateDrone();
        } else {
            this.updateWorker();
        }

        // Apply movement
        this.x += this.vx;
        this.y += this.vy;

        // Keep within world bounds
        this.x = Math.max(20, Math.min(this.sim.worldWidth - 20, this.x));
        this.y = Math.max(20, Math.min(this.sim.worldHeight - 20, this.y));

        // Create particle trail when flying fast
        if (Math.sqrt(this.vx*this.vx + this.vy*this.vy) > 1 && Math.random() < 0.1) {
            this.sim.particles.push(new Particle(this.x, this.y, this.getRoleColor(), this.sim));
        }
    }

    updateQueen() {
        const hive = this.sim.hive;
        const dx = hive.x - this.x;
        const dy = hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        // Queen stays in hive
        if (dist > 100) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        } else {
            // Wander slowly
            if (Math.random() < 0.02) {
                this.angle += (Math.random() - 0.5) * Math.PI / 2;
            }
            this.vx = Math.cos(this.angle) * 0.3;
            this.vy = Math.sin(this.angle) * 0.3;

            // Recover energy
            this.energy = Math.min(this.maxEnergy, this.energy + 0.05);

            // Lay eggs periodically
            if (Math.random() < 0.002 && hive.honey > 10 && !this.sim.isNight()) {
                const cell = hive.getEmptyCell();
                if (cell) {
                    cell.state = 'egg';
                    cell.progress = 0;
                    cell.lastFed = 0;
                    hive.honey -= 5;
                }
            }
        }

        // Pull back toward center
        if (dist > 50) {
            this.vx += (dx / dist) * 0.3;
            this.vy += (dy / dist) * 0.3;
        }
    }

    updateDrone() {
        const hive = this.sim.hive;

        if (this.ejected) {
            // Wander aimlessly
            if (Math.random() < 0.02) {
                this.angle += (Math.random() - 0.5) * Math.PI;
            }
            this.vx = Math.cos(this.angle) * this.speed;
            this.vy = Math.sin(this.angle) * this.speed;
            return;
        }

        const dx = hive.x - this.x;
        const dy = hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        // Stay near hive, consume resources
        if (dist > 120) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        } else {
            // Wander
            if (Math.random() < 0.02) {
                this.angle += (Math.random() - 0.5) * Math.PI / 2;
            }
            this.vx = Math.cos(this.angle) * 0.5;
            this.vy = Math.sin(this.angle) * 0.5;

            // Consume honey
            if (Math.random() < 0.01 && hive.honey > 0) {
                hive.honey -= 0.5;
                this.energy = Math.min(this.maxEnergy, this.energy + 5);
            }
        }
    }

    updateWorker() {
        const role = this.getCurrentRole();
        const hive = this.sim.hive;

        // Night behavior - everyone returns to hive
        if (this.sim.isNight()) {
            this.returnToHiveAndRest();
            return;
        }

        switch (role) {
            case 'cleaner':
                this.updateCleaner();
                break;
            case 'nurse':
                this.updateNurse();
                break;
            case 'builder':
                this.updateBuilder();
                break;
            case 'guard':
                this.updateGuard();
                break;
            case 'forager':
                this.updateForager();
                break;
        }
    }

    updateCleaner() {
        const hive = this.sim.hive;
        const dx = hive.x - this.x;
        const dy = hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        // Stay in hive
        if (dist > 150) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
            return;
        }

        // Find dirty cell to clean
        if (!this.target || this.target.clean) {
            this.target = hive.getDirtyCell();
        }

        if (this.target) {
            const tdx = this.target.x - this.x;
            const tdy = this.target.y - this.y;
            const tdist = Math.sqrt(tdx*tdx + tdy*tdy);

            if (tdist < 10) {
                // Clean the cell
                this.workTimer++;
                this.vx *= 0.5;
                this.vy *= 0.5;
                if (this.workTimer > 100) {
                    this.target.clean = true;
                    this.target = null;
                    this.workTimer = 0;
                }
            } else {
                this.vx = (tdx / tdist) * this.speed * 0.7;
                this.vy = (tdy / tdist) * this.speed * 0.7;
            }
        } else {
            // Wander in hive
            this.wanderInHive();
        }

        this.recoverEnergyInHive(dist);
    }

    updateNurse() {
        const hive = this.sim.hive;
        const dx = hive.x - this.x;
        const dy = hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        // Stay in hive
        if (dist > 150) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
            return;
        }

        // Find cell needing care
        if (!this.target) {
            this.target = hive.getCellNeedingCare();
        }

        if (this.target && (this.target.state === 'egg' || this.target.state === 'larva')) {
            const tdx = this.target.x - this.x;
            const tdy = this.target.y - this.y;
            const tdist = Math.sqrt(tdx*tdx + tdy*tdy);

            if (tdist < 10) {
                // Feed the larva
                if (hive.pollen > 0 && hive.honey > 0) {
                    this.target.contents += 1;
                    this.target.lastFed = 0;
                    hive.pollen -= 0.5;
                    hive.honey -= 0.5;
                }
                this.target = null;
            } else {
                this.vx = (tdx / tdist) * this.speed * 0.7;
                this.vy = (tdy / tdist) * this.speed * 0.7;
            }
        } else {
            this.target = null;
            this.wanderInHive();
        }

        this.recoverEnergyInHive(dist);
    }

    updateBuilder() {
        const hive = this.sim.hive;
        const dx = hive.x - this.x;
        const dy = hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        // Stay in hive
        if (dist > 150) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
            return;
        }

        // Process nectar into honey
        if (this.state === 'idle' && hive.pollen > 50) {
            // Find honey cell or empty cell
            const cell = hive.cells.find(c => c.state === 'honey' && c.contents < c.maxContents) ||
                        hive.cells.find(c => c.state === 'empty' && c.clean);
            if (cell) {
                this.target = cell;
                this.state = 'building';
            }
        }

        if (this.state === 'building' && this.target) {
            const tdx = this.target.x - this.x;
            const tdy = this.target.y - this.y;
            const tdist = Math.sqrt(tdx*tdx + tdy*tdy);

            if (tdist < 10) {
                // Store honey
                this.workTimer++;
                if (this.workTimer > 50) {
                    if (this.target.state === 'empty') {
                        this.target.state = 'honey';
                        this.target.contents = 0;
                    }
                    this.target.contents += 10;
                    hive.honey += 5; // Net gain from processing
                    this.workTimer = 0;
                    this.state = 'idle';
                    this.target = null;
                }
            } else {
                this.vx = (tdx / tdist) * this.speed * 0.7;
                this.vy = (tdy / tdist) * this.speed * 0.7;
            }
        } else {
            this.wanderInHive();
        }

        this.recoverEnergyInHive(dist);
    }

    updateGuard() {
        const hive = this.sim.hive;
        const entranceX = hive.x;
        const entranceY = hive.y + 80;

        const dx = entranceX - this.x;
        const dy = entranceY - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        // Check for nearby predators
        let nearestPredator = null;
        let nearestDist = 200;

        for (const predator of this.sim.predators) {
            const pdx = predator.x - this.x;
            const pdy = predator.y - this.y;
            const pdist = Math.sqrt(pdx*pdx + pdy*pdy);
            if (pdist < nearestDist) {
                nearestPredator = predator;
                nearestDist = pdist;
            }
        }

        if (nearestPredator) {
            // Attack the predator!
            const pdx = nearestPredator.x - this.x;
            const pdy = nearestPredator.y - this.y;
            const pdist = Math.sqrt(pdx*pdx + pdy*pdy);

            if (pdist < 15) {
                // Sting! Guard dies but damages predator
                nearestPredator.health -= 30;
                this.energy = 0; // Guard dies after stinging
            } else {
                this.vx = (pdx / pdist) * this.speed * 1.5;
                this.vy = (pdy / pdist) * this.speed * 1.5;
            }
            return;
        }

        // Patrol near entrance in a smooth circular pattern
        if (dist > 80) {
            // Too far, move back toward entrance
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        } else {
            // Smooth circular patrol around entrance
            this.angle += 0.03;
            const patrolRadius = 50;
            const targetX = entranceX + Math.cos(this.angle) * patrolRadius;
            const targetY = entranceY + Math.sin(this.angle) * patrolRadius;

            const tdx = targetX - this.x;
            const tdy = targetY - this.y;
            const tdist = Math.sqrt(tdx*tdx + tdy*tdy);

            if (tdist > 1) {
                this.vx = (tdx / tdist) * this.speed * 0.6;
                this.vy = (tdy / tdist) * this.speed * 0.6;
            } else {
                this.vx *= 0.9;
                this.vy *= 0.9;
            }
        }

        this.recoverEnergyInHive(dist);
    }

    updateForager() {
        const hive = this.sim.hive;

        // Apply separation from other bees to avoid overlapping
        this.applySeparation();

        switch (this.state) {
            case 'idle':
                // Leave hive to find flowers after brief rest
                this.workTimer++;
                if (this.workTimer > 30) {
                    this.state = 'leaving';
                    this.workTimer = 0;
                    // Pick a random direction to leave
                    this.angle = Math.random() * Math.PI * 2;
                }
                // Wander slightly while idle
                this.wanderInHive();
                break;

            case 'leaving':
                // Fly away from hive first before seeking
                const leaveDx = this.x - hive.x;
                const leaveDy = this.y - hive.y;
                const leaveDist = Math.sqrt(leaveDx*leaveDx + leaveDy*leaveDy);

                if (leaveDist < 200) {
                    // Keep flying outward
                    this.vx = Math.cos(this.angle) * this.speed;
                    this.vy = Math.sin(this.angle) * this.speed;
                } else {
                    // Far enough, start seeking flowers
                    this.state = 'seeking';
                }
                break;

            case 'seeking':
                // Find a good flower (not necessarily nearest - add some randomness)
                if (!this.target) {
                    const availableFlowers = this.sim.flowers.filter(f => f.nectar > 5 || f.pollen > 5);
                    if (availableFlowers.length > 0) {
                        // Pick a random flower from the closest 5
                        availableFlowers.sort((a, b) => {
                            const adx = a.x - this.x, ady = a.y - this.y;
                            const bdx = b.x - this.x, bdy = b.y - this.y;
                            return (adx*adx + ady*ady) - (bdx*bdx + bdy*bdy);
                        });
                        const candidates = availableFlowers.slice(0, Math.min(5, availableFlowers.length));
                        this.target = candidates[Math.floor(Math.random() * candidates.length)];
                    }
                }

                if (this.target && (this.target.nectar > 0 || this.target.pollen > 0)) {
                    const fdx = this.target.x - this.x;
                    const fdy = this.target.y - this.y;
                    const fdist = Math.sqrt(fdx*fdx + fdy*fdy);

                    if (fdist < 20) {
                        this.state = 'foraging';
                        this.workTimer = 0;
                    } else {
                        this.vx = (fdx / fdist) * this.speed;
                        this.vy = (fdy / fdist) * this.speed;
                    }
                } else {
                    // No flowers or target depleted, wander and search
                    this.target = null;
                    if (Math.random() < 0.02) {
                        this.angle += (Math.random() - 0.5) * Math.PI;
                    }
                    this.vx = Math.cos(this.angle) * this.speed;
                    this.vy = Math.sin(this.angle) * this.speed;

                    // If wandered too far, return home
                    const homeDx = hive.x - this.x;
                    const homeDy = hive.y - this.y;
                    const homeDist = Math.sqrt(homeDx*homeDx + homeDy*homeDy);
                    if (homeDist > 1500) {
                        this.state = 'returning';
                    }
                }
                break;

            case 'foraging':
                if (this.target) {
                    this.workTimer++;
                    // Collect resources
                    if (this.target.nectar > 0 && this.carryingNectar < this.maxCarry) {
                        const amount = Math.min(0.5, this.target.nectar);
                        this.target.nectar -= amount;
                        this.carryingNectar += amount;
                    }
                    if (this.target.pollen > 0 && this.carryingPollen < this.maxCarry) {
                        const amount = Math.min(0.5, this.target.pollen);
                        this.target.pollen -= amount;
                        this.carryingPollen += amount;
                    }

                    // Orbit flower while foraging
                    this.angle += 0.08;
                    const orbitDist = 15;
                    const targetX = this.target.x + Math.cos(this.angle) * orbitDist;
                    const targetY = this.target.y + Math.sin(this.angle) * orbitDist;
                    this.vx = (targetX - this.x) * 0.1;
                    this.vy = (targetY - this.y) * 0.1;

                    // Done foraging?
                    if (this.workTimer > 80 ||
                        (this.target.nectar <= 0 && this.target.pollen <= 0) ||
                        (this.carryingNectar >= this.maxCarry && this.carryingPollen >= this.maxCarry)) {
                        this.state = 'returning';
                        this.target = null;
                    }
                } else {
                    this.state = 'seeking';
                }
                break;

            case 'returning':
                const dx = hive.x - this.x;
                const dy = hive.y - this.y;
                const dist = Math.sqrt(dx*dx + dy*dy);

                if (dist < 50) {
                    // Deposit resources
                    hive.honey += this.carryingNectar * 0.8;
                    hive.pollen += this.carryingPollen;
                    this.carryingNectar = 0;
                    this.carryingPollen = 0;
                    this.energy = Math.min(this.maxEnergy, this.energy + 20);
                    this.state = 'idle';
                    this.workTimer = 0;
                } else {
                    this.vx = (dx / dist) * this.speed;
                    this.vy = (dy / dist) * this.speed;
                }
                break;
        }
    }

    applySeparation() {
        const separationRadius = 20;
        const separationForce = 0.3;

        for (const other of this.sim.bees) {
            if (other === this) continue;

            const dx = this.x - other.x;
            const dy = this.y - other.y;
            const dist = Math.sqrt(dx*dx + dy*dy);

            if (dist < separationRadius && dist > 0) {
                // Push away from other bee
                this.vx += (dx / dist) * separationForce * (1 - dist / separationRadius);
                this.vy += (dy / dist) * separationForce * (1 - dist / separationRadius);
            }
        }
    }

    returnToHiveAndRest() {
        const hive = this.sim.hive;
        const dx = hive.x - this.x;
        const dy = hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist > 80) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        } else {
            // Rest
            this.vx *= 0.9;
            this.vy *= 0.9;
            this.energy = Math.min(this.maxEnergy, this.energy + 0.1);

            // Deposit any carried resources
            if (this.carryingNectar > 0 || this.carryingPollen > 0) {
                hive.honey += this.carryingNectar * 0.8;
                hive.pollen += this.carryingPollen;
                this.carryingNectar = 0;
                this.carryingPollen = 0;
            }
        }
    }

    wanderInHive() {
        const hive = this.sim.hive;
        if (Math.random() < 0.02) {
            this.angle += (Math.random() - 0.5) * Math.PI / 2;
        }
        this.vx = Math.cos(this.angle) * 0.5;
        this.vy = Math.sin(this.angle) * 0.5;

        // Stay in hive
        const dx = hive.x - this.x;
        const dy = hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist > 120) {
            this.vx += (dx / dist) * 0.5;
            this.vy += (dy / dist) * 0.5;
        }
    }

    recoverEnergyInHive(distToHive) {
        if (distToHive < 150) {
            this.energy = Math.min(this.maxEnergy, this.energy + 0.05);
        }
    }

    getRoleColor() {
        if (this.type === 'queen') return '#FF1493';
        if (this.type === 'drone') return '#4169E1';

        const role = this.getCurrentRole();
        switch (role) {
            case 'cleaner': return '#98FB98';
            case 'nurse': return '#FFB6C1';
            case 'builder': return '#DEB887';
            case 'guard': return '#FF6347';
            case 'forager': return '#FFD700';
            default: return '#FFD700';
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(Math.atan2(this.vy, this.vx));

        const color = this.getRoleColor();

        // Body
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(0, 0, this.size, this.size * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Stripes
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-this.size * 0.3, -this.size * 0.6);
        ctx.lineTo(-this.size * 0.3, this.size * 0.6);
        ctx.moveTo(this.size * 0.3, -this.size * 0.6);
        ctx.lineTo(this.size * 0.3, this.size * 0.6);
        ctx.stroke();

        // Wings
        const wingFlap = Math.sin(this.wingAngle) * 0.3;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.beginPath();
        ctx.ellipse(-this.size * 0.3, 0, this.size * 0.8, this.size * 0.4, -0.5 + wingFlap, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-this.size * 0.3, 0, this.size * 0.8, this.size * 0.4, 0.5 - wingFlap, 0, Math.PI * 2);
        ctx.fill();

        // Pollen baskets (if carrying)
        if (this.carryingPollen > 0) {
            ctx.fillStyle = '#DAA520';
            ctx.beginPath();
            ctx.arc(this.size * 0.5, this.size * 0.4, 3, 0, Math.PI * 2);
            ctx.arc(this.size * 0.5, -this.size * 0.4, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();

        // Energy bar (not for queen)
        if (this.type !== 'queen') {
            const barWidth = 16;
            const barHeight = 2;
            const energyPercent = this.energy / this.maxEnergy;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.fillRect(this.x - barWidth/2, this.y - this.size - 6, barWidth, barHeight);

            ctx.fillStyle = energyPercent > 0.5 ? '#00ff00' : energyPercent > 0.25 ? '#ffff00' : '#ff0000';
            ctx.fillRect(this.x - barWidth/2, this.y - this.size - 6, barWidth * energyPercent, barHeight);
        }
    }
}

// ============ FLOWER CLASS ============
class Flower {
    constructor(x, y, simulation) {
        this.x = x;
        this.y = y;
        this.sim = simulation;

        this.nectar = 30 + Math.random() * 30;
        this.pollen = 30 + Math.random() * 30;
        this.maxNectar = this.nectar;
        this.maxPollen = this.pollen;

        this.size = 12 + Math.random() * 8;
        this.petalCount = 5 + Math.floor(Math.random() * 3);
        this.color = this.randomFlowerColor();
        this.angle = Math.random() * Math.PI * 2;
        this.growth = 0;

        this.lifespan = 5000 + Math.random() * 3000;
        this.age = 0;
    }

    randomFlowerColor() {
        const colors = ['#ff69b4', '#ff1493', '#ff6347', '#ffa500', '#ffff00', '#9370db', '#ee82ee', '#87CEEB'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    update() {
        if (this.growth < 1) {
            this.growth += 0.01;
        }
        this.age++;
        this.angle += 0.005;
    }

    isAlive() {
        return this.age < this.lifespan && (this.nectar > 0 || this.pollen > 0);
    }

    draw(ctx) {
        const size = this.size * this.growth;

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(Math.sin(this.angle) * 0.1);

        // Stem
        ctx.strokeStyle = '#228b22';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 25);
        ctx.stroke();

        // Petals
        ctx.fillStyle = this.color;
        for (let i = 0; i < this.petalCount; i++) {
            const angle = (Math.PI * 2 / this.petalCount) * i;
            const px = Math.cos(angle) * size * 0.5;
            const py = Math.sin(angle) * size * 0.5;

            ctx.beginPath();
            ctx.ellipse(px, py, size * 0.4, size * 0.6, angle, 0, Math.PI * 2);
            ctx.fill();
        }

        // Center
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Resource indicator
        const resourcePercent = (this.nectar + this.pollen) / (this.maxNectar + this.maxPollen);
        if (resourcePercent < 1) {
            ctx.globalAlpha = 0.5;
            ctx.strokeStyle = '#ffd700';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x, this.y, size + 5, -Math.PI/2, -Math.PI/2 + Math.PI * 2 * resourcePercent);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
    }
}

// ============ PREDATOR CLASS ============
class Predator {
    constructor(x, y, type, simulation) {
        this.x = x;
        this.y = y;
        this.type = type; // wasp, hornet, bird
        this.sim = simulation;

        this.health = type === 'bird' ? 200 : (type === 'hornet' ? 100 : 50);
        this.maxHealth = this.health;
        this.speed = type === 'bird' ? 4 : (type === 'hornet' ? 2.5 : 2);
        this.size = type === 'bird' ? 25 : (type === 'hornet' ? 15 : 10);

        this.angle = Math.random() * Math.PI * 2;
        this.state = 'approaching';
        this.attackTimer = 0;
        this.fleeTimer = 0;
    }

    isAlive() {
        return this.health > 0 && this.fleeTimer < 300;
    }

    update() {
        const hive = this.sim.hive;
        const dx = hive.x - this.x;
        const dy = hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        // Check if being attacked by guards
        const nearbyGuards = this.sim.bees.filter(b => {
            if (b.type !== 'worker' || b.getCurrentRole() !== 'guard') return false;
            const gdx = b.x - this.x;
            const gdy = b.y - this.y;
            return Math.sqrt(gdx*gdx + gdy*gdy) < 100;
        });

        if (nearbyGuards.length > 3 || this.health < this.maxHealth * 0.3) {
            // Flee!
            this.state = 'fleeing';
            this.fleeTimer++;
        }

        if (this.state === 'approaching') {
            if (dist > 150) {
                this.x += (dx / dist) * this.speed;
                this.y += (dy / dist) * this.speed;
            } else {
                this.state = 'attacking';
            }
        } else if (this.state === 'attacking') {
            // Try to catch bees
            this.attackTimer++;

            // Circle around hive
            this.angle += 0.02;
            this.x = hive.x + Math.cos(this.angle) * 120;
            this.y = hive.y + Math.sin(this.angle) * 120;

            // Occasionally catch a bee
            if (this.attackTimer % 60 === 0) {
                const nearbyBees = this.sim.bees.filter(b => {
                    const bdx = b.x - this.x;
                    const bdy = b.y - this.y;
                    return Math.sqrt(bdx*bdx + bdy*bdy) < 30 && b.type === 'worker';
                });
                if (nearbyBees.length > 0) {
                    // Kill a bee
                    nearbyBees[0].energy = 0;
                }
            }

            // Leave after a while
            if (this.attackTimer > 500) {
                this.state = 'fleeing';
            }
        } else if (this.state === 'fleeing') {
            this.fleeTimer++;
            // Fly away from hive
            this.x -= (dx / dist) * this.speed * 1.5;
            this.y -= (dy / dist) * this.speed * 1.5;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        if (this.type === 'bird') {
            // Simple bird shape
            ctx.fillStyle = '#8B4513';
            ctx.beginPath();
            ctx.ellipse(0, 0, this.size, this.size * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Beak
            ctx.fillStyle = '#FFA500';
            ctx.beginPath();
            ctx.moveTo(this.size, 0);
            ctx.lineTo(this.size + 10, 0);
            ctx.lineTo(this.size, 5);
            ctx.closePath();
            ctx.fill();

            // Wings
            ctx.fillStyle = '#654321';
            ctx.beginPath();
            ctx.ellipse(-5, -this.size * 0.3, this.size * 0.8, this.size * 0.3, -0.3, 0, Math.PI * 2);
            ctx.ellipse(-5, this.size * 0.3, this.size * 0.8, this.size * 0.3, 0.3, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // Wasp/hornet
            ctx.fillStyle = this.type === 'hornet' ? '#FF4500' : '#FFD700';
            ctx.beginPath();
            ctx.ellipse(0, 0, this.size, this.size * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();

            // Stripes
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            for (let i = -2; i <= 2; i++) {
                ctx.beginPath();
                ctx.moveTo(i * 4, -this.size * 0.5);
                ctx.lineTo(i * 4, this.size * 0.5);
                ctx.stroke();
            }

            // Stinger
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.moveTo(-this.size, 0);
            ctx.lineTo(-this.size - 5, 0);
            ctx.lineTo(-this.size, 2);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();

        // Health bar
        const barWidth = this.size * 2;
        const barHeight = 3;
        const healthPercent = this.health / this.maxHealth;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(this.x - barWidth/2, this.y - this.size - 10, barWidth, barHeight);

        ctx.fillStyle = '#ff0000';
        ctx.fillRect(this.x - barWidth/2, this.y - this.size - 10, barWidth * healthPercent, barHeight);
    }
}

// ============ PARTICLE CLASS ============
class Particle {
    constructor(x, y, color, simulation) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 2;
        this.vy = (Math.random() - 0.5) * 2;
        this.life = 20;
        this.maxLife = 20;
        this.color = color;
        this.size = 2 + Math.random() * 2;
        this.sim = simulation;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
        this.vx *= 0.95;
        this.vy *= 0.95;
    }

    draw(ctx) {
        const alpha = this.life / this.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

// Initialize simulation
const simulation = new BeeSimulation();
