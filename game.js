// 坦克大战游戏引擎
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 游戏常量
const TILE_SIZE = 40;
const MAP_WIDTH = 20;
const MAP_HEIGHT = 15;
const CANVAS_WIDTH = TILE_SIZE * MAP_WIDTH;
const CANVAS_HEIGHT = TILE_SIZE * MAP_HEIGHT;

// 方向常量
const DIR = { UP: 0, RIGHT: 1, DOWN: 2, LEFT: 3 };

// 地图元素类型
const TILE = {
    EMPTY: 0,
    BRICK: 1,
    STEEL: 2,
    WATER: 3,
    TREE: 4,
    ICE: 5,
    BASE: 9
};

// 游戏状态
let gameState = {
    player: null,
    enemies: [],
    bullets: [],
    enemyBullets: [],
    map: [],
    score: 0,
    lives: 3,
    level: 1,
    enemiesRemaining: 0,
    enemiesSpawned: 0,
    maxEnemies: 5,
    spawnTimer: 0,
    spawnInterval: 120,
    gameOver: false,
    paused: false,
    keys: {},
    animFrame: 0
};

// 坦克类
class Tank {
    constructor(x, y, direction, speed, isPlayer = false) {
        this.x = x;
        this.y = y;
        this.direction = direction;
        this.speed = speed;
        this.isPlayer = isPlayer;
        this.width = TILE_SIZE - 4;
        this.height = TILE_SIZE - 4;
        this.cooldown = 0;
        this.maxCooldown = isPlayer ? 15 : 60;
        this.health = isPlayer ? 1 : 1;
        this.moving = false;
        this.animOffset = 0;
        this.color = isPlayer ? '#4CAF50' : '#F44336';
    }

    update() {
        if (this.cooldown > 0) this.cooldown--;

        if (this.isPlayer) {
            this.handleInput();
        } else {
            this.aiUpdate();
        }
    }

    handleInput() {
        this.moving = false;
        let newX = this.x;
        let newY = this.y;

        if (gameState.keys['KeyW'] || gameState.keys['ArrowUp']) {
            this.direction = DIR.UP;
            newY -= this.speed;
            this.moving = true;
        } else if (gameState.keys['KeyS'] || gameState.keys['ArrowDown']) {
            this.direction = DIR.DOWN;
            newY += this.speed;
            this.moving = true;
        } else if (gameState.keys['KeyA'] || gameState.keys['ArrowLeft']) {
            this.direction = DIR.LEFT;
            newX -= this.speed;
            this.moving = true;
        } else if (gameState.keys['KeyD'] || gameState.keys['ArrowRight']) {
            this.direction = DIR.RIGHT;
            newX += this.speed;
            this.moving = true;
        }

        if (gameState.keys['Space']) {
            this.shoot();
        }

        if (this.canMoveTo(newX, newY)) {
            this.x = newX;
            this.y = newY;
        }
    }

    aiUpdate() {
        // 简单的AI逻辑
        if (Math.random() < 0.02) {
            this.direction = Math.floor(Math.random() * 4);
        }

        let newX = this.x;
        let newY = this.y;

        switch (this.direction) {
            case DIR.UP: newY -= this.speed; break;
            case DIR.DOWN: newY += this.speed; break;
            case DIR.LEFT: newX -= this.speed; break;
            case DIR.RIGHT: newX += this.speed; break;
        }

        if (this.canMoveTo(newX, newY)) {
            this.x = newX;
            this.y = newY;
        } else {
            this.direction = Math.floor(Math.random() * 4);
        }

        // 随机射击
        if (Math.random() < 0.03) {
            this.shoot();
        }
    }

    canMoveTo(newX, newY) {
        // 边界检查
        if (newX < 0 || newX + this.width > CANVAS_WIDTH ||
            newY < 0 || newY + this.height > CANVAS_HEIGHT) {
            return false;
        }

        // 地图碰撞检查
        const corners = [
            { x: newX, y: newY },
            { x: newX + this.width, y: newY },
            { x: newX, y: newY + this.height },
            { x: newX + this.width, y: newY + this.height }
        ];

        for (let corner of corners) {
            const tileX = Math.floor(corner.x / TILE_SIZE);
            const tileY = Math.floor(corner.y / TILE_SIZE);

            if (tileX >= 0 && tileX < MAP_WIDTH && tileY >= 0 && tileY < MAP_HEIGHT) {
                const tile = gameState.map[tileY][tileX];
                if (tile === TILE.BRICK || tile === TILE.STEEL || tile === TILE.WATER || tile === TILE.BASE) {
                    return false;
                }
            }
        }

        // 与其他坦克碰撞检查
        const allTanks = [gameState.player, ...gameState.enemies].filter(t => t && t !== this);
        for (let tank of allTanks) {
            if (this.checkCollision(newX, newY, tank)) {
                return false;
            }
        }

        return true;
    }

    checkCollision(x1, y1, tank2) {
        return x1 < tank2.x + tank2.width &&
               x1 + this.width > tank2.x &&
               y1 < tank2.y + tank2.height &&
               y1 + this.height > tank2.y;
    }

    shoot() {
        if (this.cooldown > 0) return;

        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;
        let bulletX = centerX;
        let bulletY = centerY;
        let velocityX = 0;
        let velocityY = 0;
        const bulletSpeed = 6;

        switch (this.direction) {
            case DIR.UP:
                bulletY = this.y;
                velocityY = -bulletSpeed;
                break;
            case DIR.DOWN:
                bulletY = this.y + this.height;
                velocityY = bulletSpeed;
                break;
            case DIR.LEFT:
                bulletX = this.x;
                velocityX = -bulletSpeed;
                break;
            case DIR.RIGHT:
                bulletX = this.x + this.width;
                velocityX = bulletSpeed;
                break;
        }

        const bullet = {
            x: bulletX - 3,
            y: bulletY - 3,
            width: 6,
            height: 6,
            velocityX,
            velocityY,
            owner: this.isPlayer ? 'player' : 'enemy',
            damage: 1
        };

        if (this.isPlayer) {
            gameState.bullets.push(bullet);
        } else {
            gameState.enemyBullets.push(bullet);
        }

        this.cooldown = this.maxCooldown;
    }

    draw() {
        ctx.save();

        // 绘制坦克主体
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.width, this.height);

        // 绘制坦克炮管
        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;
        const barrelLength = 15;
        const barrelWidth = 4;

        ctx.fillStyle = this.isPlayer ? '#2E7D32' : '#C62828';

        switch (this.direction) {
            case DIR.UP:
                ctx.fillRect(centerX - barrelWidth / 2, centerY - barrelLength, barrelWidth, barrelLength);
                break;
            case DIR.DOWN:
                ctx.fillRect(centerX - barrelWidth / 2, centerY, barrelWidth, barrelLength);
                break;
            case DIR.LEFT:
                ctx.fillRect(centerX - barrelLength, centerY - barrelWidth / 2, barrelLength, barrelWidth);
                break;
            case DIR.RIGHT:
                ctx.fillRect(centerX, centerY - barrelWidth / 2, barrelLength, barrelWidth);
                break;
        }

        // 绘制履带
        ctx.fillStyle = this.isPlayer ? '#1B5E20' : '#B71C1C';
        const trackWidth = 4;

        switch (this.direction) {
            case DIR.UP:
            case DIR.DOWN:
                ctx.fillRect(this.x, this.y, trackWidth, this.height);
                ctx.fillRect(this.x + this.width - trackWidth, this.y, trackWidth, this.height);
                break;
            case DIR.LEFT:
            case DIR.RIGHT:
                ctx.fillRect(this.x, this.y, this.width, trackWidth);
                ctx.fillRect(this.x, this.y + this.height - trackWidth, this.width, trackWidth);
                break;
        }

        // 绘制细节装饰
        ctx.fillStyle = this.isPlayer ? '#81C784' : '#E57373';
        ctx.fillRect(this.x + 4, this.y + 4, 6, 6);
        ctx.fillRect(this.x + this.width - 10, this.y + this.height - 10, 6, 6);

        ctx.restore();
    }
}

// 初始化地图
function initMap(level) {
    const map = [];

    for (let y = 0; y < MAP_HEIGHT; y++) {
        map[y] = [];
        for (let x = 0; x < MAP_WIDTH; x++) {
            // 边界
            if (x === 0 || x === MAP_WIDTH - 1 || y === 0 || y === MAP_HEIGHT - 1) {
                map[y][x] = TILE.BRICK;
            }
            // 基地保护
            else if (y === MAP_HEIGHT - 2 && (x >= 8 && x <= 11)) {
                map[y][x] = TILE.BRICK;
            } else if (y === MAP_HEIGHT - 3 && (x === 9 || x === 10)) {
                map[y][x] = TILE.BRICK;
            }
            // 基地
            else if (y === MAP_HEIGHT - 1 && x >= 9 && x <= 10) {
                map[y][x] = TILE.BASE;
            }
            // 随机生成障碍物
            else if (Math.random() < 0.15) {
                const rand = Math.random();
                if (rand < 0.6) {
                    map[y][x] = TILE.BRICK;
                } else if (rand < 0.8) {
                    map[y][x] = TILE.STEEL;
                } else if (rand < 0.9) {
                    map[y][x] = TILE.WATER;
                } else {
                    map[y][x] = TILE.TREE;
                }
            } else {
                map[y][x] = TILE.EMPTY;
            }
        }
    }

    // 确保玩家出生点清空
    map[MAP_HEIGHT - 3][5] = TILE.EMPTY;
    map[MAP_HEIGHT - 2][5] = TILE.EMPTY;

    return map;
}

// 初始化游戏
function initGame() {
    gameState.score = 0;
    gameState.lives = 3;
    gameState.level = 1;
    gameState.gameOver = false;
    gameState.enemiesSpawned = 0;
    gameState.spawnTimer = 0;

    initLevel();
}

// 初始化关卡
function initLevel() {
    gameState.map = initMap(gameState.level);
    gameState.enemies = [];
    gameState.bullets = [];
    gameState.enemyBullets = [];
    gameState.enemiesRemaining = gameState.maxEnemies + gameState.level;
    gameState.enemiesSpawned = 0;
    gameState.spawnTimer = 0;

    // 创建玩家坦克
    gameState.player = new Tank(5 * TILE_SIZE + 2, (MAP_HEIGHT - 3) * TILE_SIZE + 2, DIR.UP, 2, true);
}

// 生成敌人
function spawnEnemy() {
    if (gameState.enemiesSpawned >= gameState.maxEnemies + gameState.level) return;
    if (gameState.enemies.length >= 4) return;

    const spawnPoints = [
        { x: 0, y: 0 },
        { x: 9 * TILE_SIZE, y: 0 },
        { x: 19 * TILE_SIZE, y: 0 }
    ];

    const point = spawnPoints[Math.floor(Math.random() * spawnPoints.length)];

    // 检查出生点是否被占用
    const isOccupied = gameState.enemies.some(enemy =>
        Math.abs(enemy.x - point.x) < TILE_SIZE && Math.abs(enemy.y - point.y) < TILE_SIZE
    );

    if (!isOccupied) {
        const enemy = new Tank(
            point.x + 2,
            point.y + 2,
            DIR.DOWN,
            1 + gameState.level * 0.2,
            false
        );
        enemy.color = ['#F44336', '#FF9800', '#9C27B0', '#2196F3'][gameState.enemiesSpawned % 4];
        gameState.enemies.push(enemy);
        gameState.enemiesSpawned++;
    }
}

// 更新游戏状态
function update() {
    if (gameState.gameOver || gameState.paused) return;

    gameState.animFrame++;

    // 更新玩家
    if (gameState.player) {
        gameState.player.update();
    }

    // 更新敌人
    gameState.enemies.forEach(enemy => enemy.update());

    // 生成敌人
    gameState.spawnTimer++;
    if (gameState.spawnTimer >= gameState.spawnInterval) {
        spawnEnemy();
        gameState.spawnTimer = 0;
    }

    // 更新子弹
    updateBullets(gameState.bullets, 'player');
    updateBullets(gameState.enemyBullets, 'enemy');

    // 检查敌人死亡
    gameState.enemies = gameState.enemies.filter(enemy => enemy.health > 0);

    // 检查玩家死亡
    if (gameState.player && gameState.player.health <= 0) {
        gameState.lives--;
        updateUI();

        if (gameState.lives <= 0) {
            endGame();
        } else {
            respawnPlayer();
        }
    }

    // 检查胜利条件
    if (gameState.enemiesRemaining <= 0 && gameState.enemies.length === 0) {
        nextLevel();
    }
}

// 更新子弹
function updateBullets(bullets, owner) {
    for (let i = bullets.length - 1; i >= 0; i--) {
        const bullet = bullets[i];
        bullet.x += bullet.velocityX;
        bullet.y += bullet.velocityY;

        // 边界检查
        if (bullet.x < 0 || bullet.x > CANVAS_WIDTH ||
            bullet.y < 0 || bullet.y > CANVAS_HEIGHT) {
            bullets.splice(i, 1);
            continue;
        }

        // 地图碰撞
        const tileX = Math.floor((bullet.x + bullet.width / 2) / TILE_SIZE);
        const tileY = Math.floor((bullet.y + bullet.height / 2) / TILE_SIZE);

        if (tileX >= 0 && tileX < MAP_WIDTH && tileY >= 0 && tileY < MAP_HEIGHT) {
            const tile = gameState.map[tileY][tileX];

            if (tile === TILE.BRICK) {
                gameState.map[tileY][tileX] = TILE.EMPTY;
                bullets.splice(i, 1);
                continue;
            } else if (tile === TILE.STEEL) {
                if (owner === 'player') {
                    // 玩家子弹不能摧毁钢铁
                }
                bullets.splice(i, 1);
                continue;
            } else if (tile === TILE.BASE) {
                // 基地被摧毁
                gameState.map[tileY][tileX] = TILE.EMPTY;
                endGame();
                return;
            }
        }

        // 子弹碰撞检查
        if (owner === 'player') {
            for (let j = gameState.enemies.length - 1; j >= 0; j--) {
                const enemy = gameState.enemies[j];
                if (bulletCollidesWith(bullet, enemy)) {
                    enemy.health -= bullet.damage;
                    bullets.splice(i, 1);

                    if (enemy.health <= 0) {
                        gameState.score += 100 * gameState.level;
                        gameState.enemiesRemaining--;
                        updateUI();
                    }
                    break;
                }
            }
        } else {
            if (gameState.player && bulletCollidesWith(bullet, gameState.player)) {
                gameState.player.health -= bullet.damage;
                bullets.splice(i, 1);
                updateUI();
            }
        }
    }
}

// 子弹碰撞检测
function bulletCollidesWith(bullet, tank) {
    return bullet.x < tank.x + tank.width &&
           bullet.x + bullet.width > tank.x &&
           bullet.y < tank.y + tank.height &&
           bullet.y + bullet.height > tank.y;
}

// 重生玩家
function respawnPlayer() {
    if (gameState.lives > 0) {
        gameState.player = new Tank(
            5 * TILE_SIZE + 2,
            (MAP_HEIGHT - 3) * TILE_SIZE + 2,
            DIR.UP,
            2,
            true
        );
    }
}

// 下一关
function nextLevel() {
    gameState.level++;
    gameState.maxEnemies += 2;
    gameState.spawnInterval = Math.max(60, 120 - gameState.level * 10);
    initLevel();
    updateUI();
}

// 结束游戏
function endGame() {
    gameState.gameOver = true;
    document.getElementById('finalScore').textContent = `最终得分: ${gameState.score}`;
    document.getElementById('gameOver').style.display = 'block';
}

// 绘制游戏
function draw() {
    // 清空画布
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 绘制地图
    drawMap();

    // 绘制敌人
    gameState.enemies.forEach(enemy => enemy.draw());

    // 绘制玩家
    if (gameState.player && gameState.player.health > 0) {
        gameState.player.draw();
    }

    // 绘制子弹
    drawBullets(gameState.bullets, '#4CAF50');
    drawBullets(gameState.enemyBullets, '#F44336');
}

// 绘制地图
function drawMap() {
    for (let y = 0; y < MAP_HEIGHT; y++) {
        for (let x = 0; x < MAP_WIDTH; x++) {
            const tile = gameState.map[y][x];
            const posX = x * TILE_SIZE;
            const posY = y * TILE_SIZE;

            switch (tile) {
                case TILE.BRICK:
                    ctx.fillStyle = '#8B4513';
                    ctx.fillRect(posX, posY, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = '#A0522D';
                    ctx.fillRect(posX + 2, posY + 2, TILE_SIZE - 4, TILE_SIZE - 4);
                    break;
                case TILE.STEEL:
                    ctx.fillStyle = '#708090';
                    ctx.fillRect(posX, posY, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = '#B0C4DE';
                    ctx.fillRect(posX + 2, posY + 2, TILE_SIZE - 4, TILE_SIZE - 4);
                    break;
                case TILE.WATER:
                    ctx.fillStyle = '#1E90FF';
                    ctx.fillRect(posX, posY, TILE_SIZE, TILE_SIZE);
                    // 水波纹效果
                    const waveOffset = Math.sin(gameState.animFrame * 0.05 + x + y) * 3;
                    ctx.fillStyle = '#87CEEB';
                    ctx.fillRect(posX + 5, posY + 10 + waveOffset, TILE_SIZE - 10, 3);
                    break;
                case TILE.TREE:
                    ctx.fillStyle = '#228B22';
                    ctx.fillRect(posX, posY, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = '#32CD32';
                    for (let i = 0; i < 3; i++) {
                        for (let j = 0; j < 3; j++) {
                            if ((i + j) % 2 === 0) {
                                ctx.fillRect(posX + i * 12 + 2, posY + j * 12 + 2, 8, 8);
                            }
                        }
                    }
                    break;
                case TILE.BASE:
                    ctx.fillStyle = '#FFD700';
                    ctx.fillRect(posX, posY, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = '#FFA500';
                    ctx.fillRect(posX + 4, posY + 4, TILE_SIZE - 8, TILE_SIZE - 8);
                    // 绘制星星
                    ctx.fillStyle = '#FFF';
                    ctx.font = '16px Arial';
                    ctx.textAlign = 'center';
                    ctx.fillText('★', posX + TILE_SIZE / 2, posY + TILE_SIZE / 2 + 5);
                    break;
            }
        }
    }
}

// 绘制子弹
function drawBullets(bullets, color) {
    bullets.forEach(bullet => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(bullet.x + bullet.width / 2, bullet.y + bullet.height / 2, 3, 0, Math.PI * 2);
        ctx.fill();
    });
}

// 更新UI
function updateUI() {
    document.getElementById('lives').textContent = gameState.lives;
    document.getElementById('score').textContent = gameState.score;
    document.getElementById('level').textContent = gameState.level;
    document.getElementById('enemiesLeft').textContent = gameState.enemiesRemaining;
}

// 游戏主循环
function gameLoop() {
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

// 事件监听
document.addEventListener('keydown', (e) => {
    gameState.keys[e.code] = true;

    if (e.code === 'KeyR') {
        initGame();
        updateUI();
    }

    // 防止空格键滚动页面
    if (e.code === 'Space') {
        e.preventDefault();
    }
});

document.addEventListener('keyup', (e) => {
    gameState.keys[e.code] = false;
});

// 重新开始按钮
document.getElementById('restartBtn').addEventListener('click', () => {
    initGame();
    updateUI();
    document.getElementById('gameOver').style.display = 'none';
});

// 启动游戏
initGame();
updateUI();
gameLoop();

console.log('坦克大战已启动！使用WASD移动，空格键射击，R键重新开始。');
