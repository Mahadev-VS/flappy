const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('high-score');
const finalScoreElement = document.getElementById('final-score');
const bestScoreElement = document.getElementById('best-score');
const gameOverScreen = document.getElementById('game-over');
const instructionsScreen = document.getElementById('instructions');
const restartButton = document.getElementById('restart-button');
const startButton = document.getElementById('start-button');

// Parallax Background
class BackgroundLayer {
    constructor(y, height, speed, color) {
        this.y = y;
        this.height = height;
        this.speed = speed;
        this.color = color;
        this.x = 0;
    }

    update(dt, currentSpeed) {
        this.x -= currentSpeed * this.speed * dt;
        if (this.x <= -canvas.width) {
            this.x = 0;
        }
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, canvas.width, this.height);
        ctx.fillRect(this.x + canvas.width, this.y, canvas.width, this.height);
    }
}

let backgroundLayers = [];
function initBackground() {
    backgroundLayers = [
        new BackgroundLayer(0, canvas.height - 20, 0.1, '#87CEEB'), // Sky
        new BackgroundLayer(canvas.height - 150, 130, 0.3, '#bdc3c7'), // Mountains
        new BackgroundLayer(canvas.height - 80, 60, 0.5, '#7f8c8d') // Closer hills
    ];
}

// Update game constants and variables
const GRAVITY = 469; // Pixels per second squared
const FLAP = -225;   // Pixels per second
const BASE_PIPE_SPEED = 150; // Starting speed
const MAX_PIPE_SPEED = 230;  // Maximum speed cap
const PIPE_SPAWN_DISTANCE = 300;
const BASE_PIPE_GAP = 170;   // Starting gap
const MIN_PIPE_GAP = 120;    // Minimum gap cap
const PIPE_WIDTH = 70;
const BIRD_X = 100;
const BIRD_SIZE = 24;

// Load / save high score
let highScore = localStorage.getItem('flappyBirdHighScore') ? parseInt(localStorage.getItem('flappyBirdHighScore'), 10) : 0;
highScoreElement.textContent = highScore;

let score = 0;
let isGameOver = false;
let isStarted = false;
let bird;
let pipes = [];
let lastTime = 0;
let animationFrameId = null;

class Bird {
    constructor() {
        this.x = BIRD_X;
        this.y = canvas.height / 2;
        this.size = BIRD_SIZE;
        this.velocity = 0;
        this.rotation = 0;
        this.alive = true;
    }

    flap() {
        if (!this.alive) return;
        this.velocity = FLAP;
    }

    update(dt) {
        this.velocity += GRAVITY * dt;
        this.y += this.velocity * dt;

        // Tilt based on velocity
        const targetRotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, this.velocity * 0.005));
        this.rotation += (targetRotation - this.rotation) * 10 * dt;

        // Die if hits ground or ceiling
        if (this.y + this.size > canvas.height - 20 || this.y < 0) {
            this.die();
        }
    }

    die() {
        this.alive = false;
        this.velocity = 0;
        this.y = canvas.height - 20 - this.size;
        gameOver();
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.size / 2, this.y + this.size / 2);
        ctx.rotate(this.rotation);
        ctx.translate(-(this.x + this.size / 2), -(this.y + this.size / 2));

        // Body
        ctx.fillStyle = '#f1c40f';
        ctx.beginPath();
        ctx.arc(this.x + this.size / 2, this.y + this.size / 2, this.size / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Wing
        ctx.fillStyle = '#f39c12';
        ctx.beginPath();
        ctx.ellipse(this.x + 8, this.y + this.size / 2 + 6, 7, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Eye
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(this.x + 18, this.y + 4, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Pupil
        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.arc(this.x + 20, this.y + 4, 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Beak
        ctx.fillStyle = '#e67e22';
        ctx.beginPath();
        ctx.moveTo(this.x + 28, this.y + 8);
        ctx.lineTo(this.x + 36, this.y + 12);
        ctx.lineTo(this.x + 28, this.y + 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.restore();
    }

    getBounds() {
        return {
            left: this.x + 4,
            right: this.x + this.size - 4,
            top: this.y + 4,
            bottom: this.y + this.size - 4,
        };
    }
}

class Pipe {
    constructor(x) {
        this.x = x;
        this.width = PIPE_WIDTH;
        this.passed = false;

        // Gap narrows as score increases, but stays within playable limits
        const currentGap = Math.max(MIN_PIPE_GAP, BASE_PIPE_GAP - (score * 0.8));
        this.gap = currentGap;

        const minHeight = 60;
        const maxHeight = canvas.height - this.gap - minHeight - 60;
        this.topHeight = Math.floor(Math.random() * (maxHeight - minHeight + 1)) + minHeight;
        this.bottomY = this.topHeight + this.gap;
    }

    update(dt, currentSpeed) {
        this.x -= currentSpeed * dt;
    }

    draw() {
        ctx.fillStyle = '#27ae60';
        ctx.strokeStyle = '#1e8449';
        ctx.lineWidth = 3;

        // Top pipe
        ctx.fillRect(this.x, 0, this.width, this.topHeight);
        ctx.strokeRect(this.x, 0, this.width, this.topHeight);
        ctx.fillRect(this.x - 4, this.topHeight - 24, this.width + 8, 24);
        ctx.strokeRect(this.x - 4, this.topHeight - 24, this.width + 8, 24);

        // Bottom pipe
        ctx.fillRect(this.x, this.bottomY, this.width, canvas.height - this.bottomY - 20);
        ctx.strokeRect(this.x, this.bottomY, this.width, canvas.height - this.bottomY - 20);
        ctx.fillRect(this.x - 4, this.bottomY, this.width + 8, 24);
        ctx.strokeRect(this.x - 4, this.bottomY, this.width + 8, 24);
    }

    getTopBounds() {
        return { left: this.x, right: this.x + this.width, top: 0, bottom: this.topHeight };
    }

    getBottomBounds() {
        return { left: this.x, right: this.x + this.width, top: this.bottomY, bottom: canvas.height - 20 };
    }
}

function spawnPipe() {
    pipes.push(new Pipe(canvas.width));
}

function resetGame() {
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
    bird = new Bird();
    pipes = [];
    score = 0;
    scoreElement.textContent = '0';
    isGameOver = false;
    gameOverScreen.classList.add('hidden');
    spawnPipe();
    initBackground();
}

function startGame() {
    resetGame();
    isStarted = true;
    instructionsScreen.classList.add('hidden');
    lastTime = performance.now();
    animationFrameId = requestAnimationFrame(loop);
}

function restartGame() {
    resetGame();
    isStarted = true;
    lastTime = performance.now();
    animationFrameId = requestAnimationFrame(loop);
}

function gameOver() {
    isGameOver = true;
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('flappyBirdHighScore', highScore.toString());
        highScoreElement.textContent = highScore;
    }
    finalScoreElement.textContent = score;
    bestScoreElement.textContent = highScore;
    gameOverScreen.classList.remove('hidden');
    cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
}

function checkCollision(rect1, rect2) {
    return rect1.left < rect2.right &&
           rect1.right > rect2.left &&
           rect1.top < rect2.bottom &&
           rect1.bottom > rect2.top;
}

function update(dt) {
    if (isGameOver) return;

    bird.update(dt);

    // Calculate current speed based on score - increases slowly for better feel
    const currentSpeed = Math.min(MAX_PIPE_SPEED, BASE_PIPE_SPEED + (score * 1.5));

    backgroundLayers.forEach(layer => layer.update(dt, currentSpeed));

    const lastPipe = pipes[pipes.length - 1];
    if (!lastPipe || canvas.width - lastPipe.x >= PIPE_SPAWN_DISTANCE) {
        spawnPipe();
    }

    for (let i = pipes.length - 1; i >= 0; i--) {
        pipes[i].update(dt, currentSpeed);

        const birdBounds = bird.getBounds();
        if (checkCollision(birdBounds, pipes[i].getTopBounds()) ||
            checkCollision(birdBounds, pipes[i].getBottomBounds())) {
            bird.die();
            return;
        }

        if (!pipes[i].passed && pipes[i].x + pipes[i].width < bird.x) {
            pipes[i].passed = true;
            score++;
            scoreElement.textContent = score;
        }

        if (pipes[i].x + pipes[i].width < 0) {
            pipes.splice(i, 1);
        }
    }
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    backgroundLayers.forEach(layer => layer.draw());

    // Ground line
    ctx.fillStyle = '#7f8c8d';
    ctx.fillRect(0, canvas.height - 20, canvas.width, 20);
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, canvas.height - 20, canvas.width, 20);

    pipes.forEach(p => p.draw());
    bird.draw();
}

function loop(timestamp) {
    let dt = (timestamp - lastTime) / 1000;
    if (dt > 0.05) dt = 0.05; // Clamp delta time
    lastTime = timestamp;

    update(dt);
    draw();

    if (!isGameOver) {
        animationFrameId = requestAnimationFrame(loop);
    }
}

// Controls
function handleFlap() {
    if (!isStarted || isGameOver) return;
    bird.flap();
}

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        handleFlap();
    }
});

canvas.addEventListener('mousedown', handleFlap);
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    handleFlap();
}, { passive: false });

restartButton.addEventListener('click', restartGame);
startButton.addEventListener('click', startGame);

// Initial draw
bird = new Bird();
initBackground();
bird.draw();
