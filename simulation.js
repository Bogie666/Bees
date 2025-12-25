// AI-Powered Bee Hive Simulation
class BeeSimulation {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.tooltip = document.getElementById('tooltip');

        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.canvas.addEventListener('click', (e) => this.handleClick(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));

        // Simulation state
        this.bees = [];
        this.flowers = [];
        this.particles = [];
        this.pheromones = [];
        this.dances = [];
        this.hive = { x: this.canvas.width / 2, y: this.canvas.height / 2 };

        // Resources
        this.honey = 0;
        this.pollen = 0;
        this.foodStorage = 0;
        this.maxStorage = 1000;

        // Time
        this.time = 0;
        this.dayLength = 1000; // frames per day
        this.paused = false;
        this.speed = 1.0;
        this.flowerSpawnRate = 0.003;

        // Initialize
        this.init();
        this.animate();
    }

    init() {
        // Create queen bee
        this.bees.push(new Bee(this.hive.x, this.hive.y, 'queen', this));

        // Create initial worker bees
        for (let i = 0; i < 20; i++) {
            this.bees.push(new Bee(this.hive.x, this.hive.y, this.randomWorkerRole(), this));
        }

        // Create initial flowers
        for (let i = 0; i < 15; i++) {
            this.addFlower();
        }
    }

    randomWorkerRole() {
        const roles = ['forager', 'forager', 'forager', 'scout', 'nurse'];
        return roles[Math.floor(Math.random() * roles.length)];
    }

    resize() {
        this.canvas.width = this.canvas.offsetWidth;
        this.canvas.height = this.canvas.offsetHeight;
        if (this.hive) {
            this.hive = { x: this.canvas.width / 2, y: this.canvas.height / 2 };
        }
    }

    handleClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        this.flowers.push(new Flower(x, y, this));
    }

    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Check for bee hover
        for (let bee of this.bees) {
            const dx = bee.x - x;
            const dy = bee.y - y;
            if (Math.sqrt(dx*dx + dy*dy) < 15) {
                this.tooltip.style.display = 'block';
                this.tooltip.style.left = (e.clientX + 10) + 'px';
                this.tooltip.style.top = (e.clientY + 10) + 'px';
                this.tooltip.textContent = `${bee.role.toUpperCase()} | Energy: ${Math.floor(bee.energy)} | Load: ${Math.floor(bee.carryingPollen)}`;
                return;
            }
        }

        this.tooltip.style.display = 'none';
    }

    addFlower(x, y) {
        if (x === undefined) {
            x = Math.random() * this.canvas.width;
            y = Math.random() * this.canvas.height;
        }
        this.flowers.push(new Flower(x, y, this));
    }

    spawnBee() {
        if (this.foodStorage >= 50) {
            this.bees.push(new Bee(this.hive.x, this.hive.y, this.randomWorkerRole(), this));
            this.foodStorage -= 50;
        }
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
        this.pheromones = [];
        this.dances = [];
        this.honey = 0;
        this.pollen = 0;
        this.foodStorage = 0;
        this.time = 0;
        this.init();
    }

    update() {
        if (this.paused) return;

        for (let i = 0; i < this.speed; i++) {
            this.time++;

            // Random flower spawning
            if (Math.random() < this.flowerSpawnRate) {
                this.addFlower();
            }

            // Update all entities
            this.bees.forEach(bee => bee.update());
            this.flowers.forEach(flower => flower.update());
            this.particles.forEach(particle => particle.update());
            this.pheromones.forEach(pheromone => pheromone.update());
            this.dances.forEach(dance => dance.update());

            // Remove dead entities
            this.particles = this.particles.filter(p => p.life > 0);
            this.pheromones = this.pheromones.filter(p => p.strength > 0);
            this.flowers = this.flowers.filter(f => f.nectar > 0 || f.pollen > 0);
            this.dances = this.dances.filter(d => d.duration > 0);

            // Colony growth
            if (this.foodStorage > 100 && this.bees.length < 200 && Math.random() < 0.001 * this.speed) {
                this.spawnBee();
            }
        }
    }

    draw() {
        // Background gradient based on time of day
        const dayProgress = (this.time % this.dayLength) / this.dayLength;
        const isDaytime = dayProgress < 0.5;

        let bgColor1, bgColor2;
        if (isDaytime) {
            const t = dayProgress * 2;
            bgColor1 = this.lerpColor('#87CEEB', '#FFD700', Math.abs(t - 0.5) * 2);
            bgColor2 = this.lerpColor('#E0F6FF', '#FFA500', Math.abs(t - 0.5) * 2);
        } else {
            bgColor1 = '#1a1a2e';
            bgColor2 = '#0f3460';
        }

        const gradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        gradient.addColorStop(0, bgColor1);
        gradient.addColorStop(1, bgColor2);
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw honeycomb pattern
        this.drawHoneycomb();

        // Draw pheromones
        this.pheromones.forEach(pheromone => pheromone.draw(this.ctx));

        // Draw hive
        this.drawHive();

        // Draw flowers
        this.flowers.forEach(flower => flower.draw(this.ctx));

        // Draw particles
        this.particles.forEach(particle => particle.draw(this.ctx));

        // Draw dances
        this.dances.forEach(dance => dance.draw(this.ctx));

        // Draw bees
        this.bees.forEach(bee => bee.draw(this.ctx));

        // Update UI
        this.updateUI();
    }

    drawHoneycomb() {
        const size = 30;
        this.ctx.strokeStyle = 'rgba(255, 215, 0, 0.05)';
        this.ctx.lineWidth = 1;

        for (let y = -size; y < this.canvas.height + size; y += size * 0.866) {
            for (let x = -size; x < this.canvas.width + size; x += size * 1.5) {
                const offsetX = (y / (size * 0.866)) % 2 ? size * 0.75 : 0;
                this.drawHex(this.ctx, x + offsetX, y, size);
            }
        }
    }

    drawHex(ctx, x, y, size) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i;
            const hx = x + size * Math.cos(angle);
            const hy = y + size * Math.sin(angle);
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.stroke();
    }

    drawHive() {
        const size = 60;

        // Glow effect
        this.ctx.shadowBlur = 20;
        this.ctx.shadowColor = '#FFD700';

        // Main hive
        this.ctx.fillStyle = '#8B4513';
        this.ctx.beginPath();
        this.ctx.arc(this.hive.x, this.hive.y, size, 0, Math.PI * 2);
        this.ctx.fill();

        // Stripes
        this.ctx.strokeStyle = '#654321';
        this.ctx.lineWidth = 3;
        for (let i = -2; i <= 2; i++) {
            this.ctx.beginPath();
            this.ctx.arc(this.hive.x, this.hive.y, size - Math.abs(i) * 8, 0, Math.PI * 2);
            this.ctx.stroke();
        }

        // Entrance
        this.ctx.fillStyle = '#000';
        this.ctx.beginPath();
        this.ctx.arc(this.hive.x, this.hive.y + 20, 15, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.shadowBlur = 0;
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
        const roleCounts = { queen: 0, forager: 0, nurse: 0, scout: 0 };
        this.bees.forEach(bee => roleCounts[bee.role]++);

        document.getElementById('total-bees').textContent = this.bees.length;
        document.getElementById('honey').textContent = Math.floor(this.honey);
        document.getElementById('pollen').textContent = Math.floor(this.pollen);
        document.getElementById('flowers').textContent = this.flowers.length;
        document.getElementById('dances').textContent = this.dances.length;
        document.getElementById('queen-count').textContent = roleCounts.queen;
        document.getElementById('forager-count').textContent = roleCounts.forager;
        document.getElementById('nurse-count').textContent = roleCounts.nurse;
        document.getElementById('scout-count').textContent = roleCounts.scout;

        const dayProgress = (this.time % this.dayLength) / this.dayLength;
        const isDaytime = dayProgress < 0.5;
        document.getElementById('time').textContent = isDaytime ? '☀️ Day' : '🌙 Night';

        const storagePercent = Math.min(100, (this.foodStorage / this.maxStorage) * 100);
        document.getElementById('food-storage').style.width = storagePercent + '%';
        document.getElementById('food-storage').textContent = Math.floor(storagePercent) + '%';
    }

    animate() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.animate());
    }
}

class Bee {
    constructor(x, y, role, simulation) {
        this.x = x;
        this.y = y;
        this.role = role;
        this.sim = simulation;

        // Movement
        this.vx = 0;
        this.vy = 0;
        this.angle = Math.random() * Math.PI * 2;
        this.speed = role === 'scout' ? 3 : 2;

        // AI State
        this.state = 'idle';
        this.target = null;
        this.memory = []; // Known flower locations
        this.energy = 100;
        this.maxEnergy = 100;
        this.carryingPollen = 0;
        this.carryingNectar = 0;
        this.maxCarry = 50;

        // Behavior timers
        this.stateTimer = 0;
        this.danceTimer = 0;

        // Visual
        this.size = role === 'queen' ? 12 : 8;
        this.wingAngle = 0;
    }

    update() {
        // Energy consumption
        this.energy -= 0.05;

        if (this.energy <= 0) {
            // Return to hive if out of energy
            this.state = 'returning';
            this.target = null;
        }

        // Role-specific AI
        switch (this.role) {
            case 'queen':
                this.updateQueen();
                break;
            case 'forager':
                this.updateForager();
                break;
            case 'scout':
                this.updateScout();
                break;
            case 'nurse':
                this.updateNurse();
                break;
        }

        // Apply movement
        this.x += this.vx;
        this.y += this.vy;

        // Wrap around screen
        if (this.x < 0) this.x = this.sim.canvas.width;
        if (this.x > this.sim.canvas.width) this.x = 0;
        if (this.y < 0) this.y = this.sim.canvas.height;
        if (this.y > this.sim.canvas.height) this.y = 0;

        // Wing animation
        this.wingAngle += 0.5;

        // Leave pheromone trail when carrying resources
        if (this.carryingPollen > 0 || this.carryingNectar > 0) {
            if (Math.random() < 0.1) {
                this.sim.pheromones.push(new Pheromone(this.x, this.y, 'food', this.sim));
            }
        }

        // Create particle trail
        if (Math.random() < 0.2) {
            this.sim.particles.push(new Particle(this.x, this.y, this.getRoleColor(), this.sim));
        }
    }

    updateQueen() {
        // Queen stays near hive
        const dx = this.sim.hive.x - this.x;
        const dy = this.sim.hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist > 50) {
            this.vx = (dx / dist) * 1;
            this.vy = (dy / dist) * 1;
        } else {
            // Gentle wandering
            this.vx = Math.cos(this.angle) * 0.5;
            this.vy = Math.sin(this.angle) * 0.5;
            if (Math.random() < 0.02) {
                this.angle = Math.random() * Math.PI * 2;
            }
        }
    }

    updateForager() {
        switch (this.state) {
            case 'idle':
                this.idleBehavior();
                break;
            case 'seeking':
                this.seekFlower();
                break;
            case 'foraging':
                this.forage();
                break;
            case 'returning':
                this.returnToHive();
                break;
            case 'dancing':
                this.performDance();
                break;
            case 'watching':
                this.watchDance();
                break;
        }
    }

    updateScout() {
        // Scouts explore and find new flowers
        if (this.state === 'exploring' || this.state === 'idle') {
            this.vx = Math.cos(this.angle) * this.speed;
            this.vy = Math.sin(this.angle) * this.speed;

            if (Math.random() < 0.03) {
                this.angle += (Math.random() - 0.5) * Math.PI / 2;
            }

            // Look for flowers
            const flower = this.findNearestFlower(200);
            if (flower && !this.memory.includes(flower)) {
                this.memory.push(flower);
                this.state = 'returning';
                this.target = flower;
            }
        } else {
            this.updateForager();
        }
    }

    updateNurse() {
        // Nurses stay near hive and tend to it
        const dx = this.sim.hive.x - this.x;
        const dy = this.sim.hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist > 80) {
            this.vx = (dx / dist) * 1.5;
            this.vy = (dy / dist) * 1.5;
        } else {
            this.vx = Math.cos(this.angle) * 0.8;
            this.vy = Math.sin(this.angle) * 0.8;
            if (Math.random() < 0.03) {
                this.angle = Math.random() * Math.PI * 2;
            }
        }
    }

    idleBehavior() {
        // Check for ongoing dances to watch
        const dance = this.sim.dances.find(d => {
            const dx = d.x - this.x;
            const dy = d.y - this.y;
            return Math.sqrt(dx*dx + dy*dy) < 100;
        });

        if (dance && Math.random() < 0.1) {
            this.state = 'watching';
            this.target = dance;
            return;
        }

        // Check memory for known flowers
        if (this.memory.length > 0) {
            const randomFlower = this.memory[Math.floor(Math.random() * this.memory.length)];
            if (this.sim.flowers.includes(randomFlower)) {
                this.state = 'seeking';
                this.target = randomFlower;
                return;
            } else {
                this.memory = this.memory.filter(f => this.sim.flowers.includes(f));
            }
        }

        // Wander near hive
        const dx = this.sim.hive.x - this.x;
        const dy = this.sim.hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist > 150) {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        } else {
            this.vx = Math.cos(this.angle) * 1;
            this.vy = Math.sin(this.angle) * 1;
            if (Math.random() < 0.03) {
                this.angle = Math.random() * Math.PI * 2;
            }
        }

        // Occasionally start seeking
        if (Math.random() < 0.01) {
            this.state = 'seeking';
        }
    }

    seekFlower() {
        if (!this.target) {
            this.target = this.findNearestFlower(300);
        }

        if (this.target) {
            const dx = this.target.x - this.x;
            const dy = this.target.y - this.y;
            const dist = Math.sqrt(dx*dx + dy*dy);

            if (dist < 20) {
                this.state = 'foraging';
                this.stateTimer = 60;
            } else {
                this.vx = (dx / dist) * this.speed;
                this.vy = (dy / dist) * this.speed;
            }
        } else {
            this.state = 'idle';
        }
    }

    forage() {
        this.stateTimer--;

        if (this.target && (this.target.nectar > 0 || this.target.pollen > 0)) {
            // Collect resources
            const collectAmount = 1;
            if (this.target.nectar > 0 && this.carryingNectar < this.maxCarry) {
                const amount = Math.min(collectAmount, this.target.nectar, this.maxCarry - this.carryingNectar);
                this.target.nectar -= amount;
                this.carryingNectar += amount;
            }
            if (this.target.pollen > 0 && this.carryingPollen < this.maxCarry) {
                const amount = Math.min(collectAmount, this.target.pollen, this.maxCarry - this.carryingPollen);
                this.target.pollen -= amount;
                this.carryingPollen += amount;
            }

            // Orbit the flower
            this.angle += 0.1;
            this.vx = Math.cos(this.angle) * 1;
            this.vy = Math.sin(this.angle) * 1;
        }

        if (this.stateTimer <= 0 || this.carryingPollen >= this.maxCarry) {
            this.state = 'returning';
            this.target = null;
        }
    }

    returnToHive() {
        const dx = this.sim.hive.x - this.x;
        const dy = this.sim.hive.y - this.y;
        const dist = Math.sqrt(dx*dx + dy*dy);

        if (dist < 70) {
            // Deposit resources
            this.sim.honey += this.carryingNectar;
            this.sim.pollen += this.carryingPollen;
            this.sim.foodStorage += this.carryingNectar + this.carryingPollen;

            const hadResources = this.carryingNectar > 0 || this.carryingPollen > 0;

            this.carryingNectar = 0;
            this.carryingPollen = 0;
            this.energy = this.maxEnergy;

            // Perform waggle dance if found good source
            if (hadResources && this.memory.length > 0 && Math.random() < 0.3) {
                this.state = 'dancing';
                this.danceTimer = 120;
                const bestFlower = this.memory[this.memory.length - 1];
                this.sim.dances.push(new WaggleDance(this.x, this.y, bestFlower, this.sim));
            } else {
                this.state = 'idle';
            }
        } else {
            this.vx = (dx / dist) * this.speed;
            this.vy = (dy / dist) * this.speed;
        }
    }

    performDance() {
        this.danceTimer--;

        // Figure-8 dance pattern
        const t = (120 - this.danceTimer) / 120;
        this.x = this.sim.hive.x + Math.cos(t * Math.PI * 4) * 30;
        this.y = this.sim.hive.y + Math.sin(t * Math.PI * 8) * 30;

        if (this.danceTimer <= 0) {
            this.state = 'idle';
        }
    }

    watchDance() {
        if (this.target && this.sim.dances.includes(this.target)) {
            // Learn flower location from dance
            if (this.target.flower && !this.memory.includes(this.target.flower)) {
                this.memory.push(this.target.flower);
            }

            // Move towards dance
            const dx = this.target.x - this.x;
            const dy = this.target.y - this.y;
            const dist = Math.sqrt(dx*dx + dy*dy);

            if (dist > 50) {
                this.vx = (dx / dist) * 1;
                this.vy = (dy / dist) * 1;
            }
        } else {
            this.state = 'idle';
            this.target = null;
        }
    }

    findNearestFlower(maxDist) {
        let nearest = null;
        let nearestDist = maxDist;

        for (let flower of this.sim.flowers) {
            if (flower.nectar <= 0 && flower.pollen <= 0) continue;

            const dx = flower.x - this.x;
            const dy = flower.y - this.y;
            const dist = Math.sqrt(dx*dx + dy*dy);

            if (dist < nearestDist) {
                nearest = flower;
                nearestDist = dist;
            }
        }

        if (nearest && !this.memory.includes(nearest)) {
            this.memory.push(nearest);
        }

        return nearest;
    }

    getRoleColor() {
        switch (this.role) {
            case 'queen': return '#ff1493';
            case 'forager': return '#ffd700';
            case 'scout': return '#00bfff';
            case 'nurse': return '#00ff00';
            default: return '#ffff00';
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(Math.atan2(this.vy, this.vx));

        // Body
        ctx.fillStyle = this.getRoleColor();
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

        ctx.restore();

        // Energy bar
        if (this.role !== 'queen') {
            const barWidth = 20;
            const barHeight = 3;
            const energyPercent = this.energy / this.maxEnergy;

            ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
            ctx.fillRect(this.x - barWidth/2, this.y - this.size - 8, barWidth, barHeight);

            ctx.fillStyle = energyPercent > 0.5 ? '#00ff00' : energyPercent > 0.25 ? '#ffff00' : '#ff0000';
            ctx.fillRect(this.x - barWidth/2, this.y - this.size - 8, barWidth * energyPercent, barHeight);
        }
    }
}

class Flower {
    constructor(x, y, simulation) {
        this.x = x;
        this.y = y;
        this.sim = simulation;

        this.nectar = 50 + Math.random() * 50;
        this.pollen = 50 + Math.random() * 50;
        this.maxNectar = this.nectar;
        this.maxPollen = this.pollen;

        this.size = 15;
        this.petalCount = 5 + Math.floor(Math.random() * 3);
        this.color = this.randomFlowerColor();
        this.angle = Math.random() * Math.PI * 2;
        this.growth = 0;
    }

    randomFlowerColor() {
        const colors = ['#ff69b4', '#ff1493', '#ff6347', '#ffa500', '#ffff00', '#9370db', '#ee82ee'];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    update() {
        // Grow to full size
        if (this.growth < 1) {
            this.growth += 0.02;
        }

        // Slowly regenerate resources
        if (this.nectar < this.maxNectar) {
            this.nectar += 0.01;
        }
        if (this.pollen < this.maxPollen) {
            this.pollen += 0.01;
        }

        // Sway gently
        this.angle += 0.01;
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
        ctx.lineTo(0, 20);
        ctx.stroke();

        // Petals
        ctx.fillStyle = this.color;
        for (let i = 0; i < this.petalCount; i++) {
            const angle = (Math.PI * 2 / this.petalCount) * i;
            const px = Math.cos(angle) * size * 0.6;
            const py = Math.sin(angle) * size * 0.6;

            ctx.beginPath();
            ctx.ellipse(px, py, size * 0.5, size * 0.7, angle, 0, Math.PI * 2);
            ctx.fill();
        }

        // Center
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Resource indicator
        const resourcePercent = ((this.nectar + this.pollen) / (this.maxNectar + this.maxPollen));
        if (resourcePercent < 1) {
            ctx.strokeStyle = 'rgba(255, 215, 0, 0.5)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x, this.y, size + 5, 0, Math.PI * 2 * resourcePercent);
            ctx.stroke();
        }
    }
}

class Particle {
    constructor(x, y, color, simulation) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 2;
        this.vy = (Math.random() - 0.5) * 2;
        this.life = 30;
        this.maxLife = 30;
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
        ctx.fillStyle = this.color.replace('rgb', 'rgba').replace(')', `, ${alpha})`);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

class Pheromone {
    constructor(x, y, type, simulation) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.strength = 100;
        this.maxStrength = 100;
        this.sim = simulation;
    }

    update() {
        this.strength -= 0.5;
    }

    draw(ctx) {
        const alpha = (this.strength / this.maxStrength) * 0.3;
        const radius = 10;

        const gradient = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, radius);
        gradient.addColorStop(0, `rgba(255, 215, 0, ${alpha})`);
        gradient.addColorStop(1, `rgba(255, 215, 0, 0)`);

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
        ctx.fill();
    }
}

class WaggleDance {
    constructor(x, y, flower, simulation) {
        this.x = x;
        this.y = y;
        this.flower = flower;
        this.duration = 120;
        this.sim = simulation;
        this.angle = 0;
    }

    update() {
        this.duration--;
        this.angle += 0.2;
    }

    draw(ctx) {
        const alpha = this.duration / 120;

        // Dance indicator
        ctx.save();
        ctx.translate(this.x, this.y);

        // Figure-8 pattern
        ctx.strokeStyle = `rgba(255, 215, 0, ${alpha * 0.5})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let t = 0; t < Math.PI * 2; t += 0.1) {
            const x = Math.cos(t) * 30;
            const y = Math.sin(t * 2) * 30;
            if (t === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Rotating indicator
        ctx.rotate(this.angle);
        ctx.strokeStyle = `rgba(255, 215, 0, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -40);
        ctx.lineTo(0, 40);
        ctx.stroke();

        ctx.restore();
    }
}

// Initialize simulation
const simulation = new BeeSimulation();
