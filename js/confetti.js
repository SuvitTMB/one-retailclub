/**
 * High-Performance Canvas Confetti and Star Particle System with Fireworks Rocket System
 * Optimized for smooth 60fps stage rendering without frame drops
 */

class ConfettiSystem {
    constructor(canvasId = 'confetti-canvas') {
        this.canvasId = canvasId;
        this.canvas = null;
        this.ctx = null;
        this.particles = [];
        this.rockets = [];
        this.animationId = null;
        this.activeIntervals = [];
        this.maxParticles = 680;
        this.onExplodeCallback = null;
        this._boundLoop = this.loop.bind(this);
        this.colors = [
            '#FFD700', '#FFA500', '#FF4500', '#00E5FF',
            '#00FF88', '#FF3366', '#A855F7', '#FFFFFF',
            '#F43F5E', '#EC4899', '#38BDF8', '#FBBF24'
        ];
    }

    init() {
        this.canvas = document.getElementById(this.canvasId);
        if (!this.canvas) {
            this.canvas = document.createElement('canvas');
            this.canvas.id = this.canvasId;
            this.canvas.style.position = 'fixed';
            this.canvas.style.top = '0';
            this.canvas.style.left = '0';
            this.canvas.style.width = '100vw';
            this.canvas.style.height = '100vh';
            this.canvas.style.pointerEvents = 'none';
            this.canvas.style.zIndex = '9999';
            document.body.appendChild(this.canvas);
        }

        this.ctx = this.canvas.getContext('2d', { alpha: true });
        this.resize();
        window.addEventListener('resize', () => this.resize());
    }

    resize() {
        if (!this.canvas) return;
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        // Cap DPR to 1 on large stage screens (>1280px) or 1.5 max to keep 60fps smooth
        const rawDpr = window.devicePixelRatio || 1;
        const dpr = this.width >= 1280 ? 1 : Math.min(rawDpr, 1.5);
        this.canvas.width = Math.floor(this.width * dpr);
        this.canvas.height = Math.floor(this.height * dpr);
        if (this.ctx) {
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
    }

    _pushParticle(p) {
        if (this.particles.length >= this.maxParticles) {
            // Replace oldest particle slot to keep memory & CPU bounded
            this.particles[Math.floor(Math.random() * this.particles.length)] = p;
            return;
        }
        this.particles.push(p);
    }

    _stopIntervals() {
        while (this.activeIntervals.length > 0) {
            clearInterval(this.activeIntervals.pop());
        }
    }

    launchRocket(startX, targetX, targetY, color) {
        if (!this.canvas) this.init();
        const startY = this.height || window.innerHeight;
        const distY = startY - targetY;
        const gravity = 0.38;
        const vy = -Math.sqrt(2 * gravity * Math.max(100, distY)) * (0.95 + Math.random() * 0.1);
        const time = Math.abs(vy / gravity);
        const vx = (targetX - startX) / (time || 1);

        this.rockets.push({
            x: startX,
            y: startY,
            vx: vx,
            vy: vy,
            gravity: gravity,
            targetY: targetY,
            color: color || this.colors[Math.floor(Math.random() * this.colors.length)]
        });

        if (!this.animationId) {
            this.animationId = requestAnimationFrame(this._boundLoop);
        }
    }

    explodeRocket(x, y, baseColor) {
        const count = 56;
        const secColor = this.colors[Math.floor(Math.random() * this.colors.length)];

        if (typeof this.onExplodeCallback === 'function') {
            try { this.onExplodeCallback(); } catch (e) {}
        }

        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 11.5 + 3.2;
            this._pushParticle({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: Math.random() * 6 + 3.2,
                color: Math.random() > 0.35 ? baseColor : secColor,
                gravity: 0.15,
                drag: 0.95,
                opacity: 1,
                decay: Math.random() * 0.016 + 0.01,
                isStar: Math.random() > 0.65,
                isSparkle: true
            });
        }
    }

    burst(x = window.innerWidth / 2, y = window.innerHeight * 0.45, count = 55) {
        if (!this.canvas) this.init();

        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 13 + 4;
            this._pushParticle({
                x: x,
                y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 5,
                size: Math.random() * 9 + 5,
                color: this.colors[Math.floor(Math.random() * this.colors.length)],
                rotation: Math.random() * 360,
                rotationSpeed: (Math.random() - 0.5) * 10,
                gravity: 0.26,
                drag: 0.96,
                opacity: 1,
                decay: Math.random() * 0.014 + 0.01,
                isStar: Math.random() > 0.78
            });
        }

        if (!this.animationId) {
            this.animationId = requestAnimationFrame(this._boundLoop);
        }
    }

    celebrate(durationMs = 4000) {
        if (!this.canvas) this.init();

        const end = Date.now() + durationMs;
        const interval = setInterval(() => {
            if (Date.now() > end) {
                clearInterval(interval);
                return;
            }
            this.burst(this.width * 0.2, this.height * 0.5, 16);
            this.burst(this.width * 0.8, this.height * 0.5, 16);
        }, 450);
        this.activeIntervals.push(interval);

        // Immediate central burst
        this.burst(this.width / 2, this.height * 0.4, 50);
    }

    fireworks(durationMs = 6000, onExplode = null) {
        if (!this.canvas) this.init();
        this._stopIntervals();
        this.onExplodeCallback = typeof onExplode === 'function' ? onExplode : null;

        const end = Date.now() + durationMs;
        const w = this.width || window.innerWidth;
        const h = this.height || window.innerHeight;

        // Grand wave launches of 2-3 rockets across screen
        const interval = setInterval(() => {
            if (Date.now() > end) {
                clearInterval(interval);
                return;
            }

            const ratios = [0.15, 0.32, 0.5, 0.68, 0.85];
            const waveCount = Math.random() > 0.45 ? 3 : 2;
            for (let k = 0; k < waveCount; k++) {
                const ratio = ratios[Math.floor(Math.random() * ratios.length)];
                const startX = w * ratio + (Math.random() - 0.5) * 70;
                const targetX = startX + (Math.random() - 0.5) * 110;
                const targetY = h * (0.14 + Math.random() * 0.32);
                this.launchRocket(startX, targetX, targetY);
            }

            // Dual side confetti cannons
            this.burst(w * 0.14, h * 0.42, 22);
            this.burst(w * 0.86, h * 0.42, 22);
        }, 340);
        this.activeIntervals.push(interval);

        // Grand opening salvo (5 rockets + center confetti explosion)
        this.launchRocket(w * 0.18, w * 0.22, h * 0.24);
        this.launchRocket(w * 0.34, w * 0.36, h * 0.18);
        this.launchRocket(w * 0.50, w * 0.50, h * 0.20);
        this.launchRocket(w * 0.66, w * 0.64, h * 0.18);
        this.launchRocket(w * 0.82, w * 0.78, h * 0.24);
        this.burst(w / 2, h * 0.36, 75);
    }

    drawStar(cx, cy, outerRadius, innerRadius, color, rotation) {
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.beginPath();
        let rot = (Math.PI / 2) * 3;
        const step = Math.PI / 5;

        ctx.moveTo(0, -outerRadius);
        for (let i = 0; i < 5; i++) {
            ctx.lineTo(Math.cos(rot) * outerRadius, Math.sin(rot) * outerRadius);
            rot += step;
            ctx.lineTo(Math.cos(rot) * innerRadius, Math.sin(rot) * innerRadius);
            rot += step;
        }
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
    }

    loop() {
        const ctx = this.ctx;
        if (!ctx) return;

        ctx.clearRect(0, 0, this.width, this.height);

        // 1. Process and draw ascending firework rockets
        for (let r = this.rockets.length - 1; r >= 0; r--) {
            const rk = this.rockets[r];
            rk.x += rk.vx;
            rk.y += rk.vy;
            rk.vy += rk.gravity;

            // Single lightweight tail spark
            if (Math.random() > 0.35) {
                this._pushParticle({
                    x: rk.x + (Math.random() - 0.5) * 3,
                    y: rk.y + (Math.random() - 0.5) * 3,
                    vx: (Math.random() - 0.5) * 1.2,
                    vy: Math.random() * 1.8 + 0.8,
                    size: 2.5,
                    color: '#FFF275',
                    gravity: 0.05,
                    drag: 0.95,
                    opacity: 0.75,
                    decay: 0.08,
                    isStar: false,
                    isSparkle: true
                });
            }

            // Rocket head (no save/restore needed)
            ctx.globalAlpha = 1;
            ctx.fillStyle = rk.color;
            ctx.beginPath();
            ctx.arc(rk.x, rk.y, 4, 0, Math.PI * 2);
            ctx.fill();

            // Explode at apex or when passing target
            if (rk.vy >= -1.5 || rk.y <= rk.targetY) {
                this.explodeRocket(rk.x, rk.y, rk.color);
                this.rockets[r] = this.rockets[this.rockets.length - 1];
                this.rockets.pop();
            }
        }

        // 2. Process and draw particles (swap-and-pop removal for O(1) speed)
        const particles = this.particles;
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];

            p.vx *= p.drag;
            p.vy *= p.drag;
            p.vy += p.gravity;
            p.x += p.vx;
            p.y += p.vy;
            if (p.rotation !== undefined) {
                p.rotation += (p.rotationSpeed || 2);
            }
            p.opacity -= p.decay;

            if (p.opacity <= 0 || p.y > this.height + 40) {
                particles[i] = particles[particles.length - 1];
                particles.pop();
                continue;
            }

            let currentAlpha = p.opacity;
            if (p.isSparkle) {
                currentAlpha = Math.min(1, currentAlpha * (0.7 + Math.random() * 0.35));
            }

            ctx.globalAlpha = currentAlpha;

            if (p.isStar) {
                this.drawStar(p.x, p.y, p.size * 0.8, p.size * 0.4, p.color, p.rotation || 0);
            } else if (p.isSparkle) {
                ctx.fillStyle = p.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(((p.rotation || 0) * Math.PI) / 180);
                ctx.fillStyle = p.color;
                ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
                ctx.restore();
            }
        }

        ctx.globalAlpha = 1;

        if (particles.length > 0 || this.rockets.length > 0) {
            this.animationId = requestAnimationFrame(this._boundLoop);
        } else {
            this.animationId = null;
        }
    }

    clear() {
        this._stopIntervals();
        this.particles = [];
        this.rockets = [];
        if (this.ctx) {
            this.ctx.clearRect(0, 0, this.width, this.height);
        }
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
    }
}

// Global confetti & fireworks instance
const instance = new ConfettiSystem();
window.confettiSystem = instance;
window.confetti = instance;

// Auto-initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => instance.init());
} else {
    instance.init();
}
