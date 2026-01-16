import * as THREE from "three";

// === CONFIGURATION ===
const CONFIG = {
  roadWidth: 20,
  laneWidth: 6,
  speed: 0,
  maxSpeed: 299,
  acceleration: 40,
  fogDensity: 0.02,
  cameraHeight: 8,
  cameraDistance: 15,
  trafficSpawnRate: 0.03, // Default
};

const DIFFICULTY_SETTINGS = {
    easy: {
        startSpeed: 10,
        acceleration: 10,
        trafficSpawnRate: 0.01 // Very sparse
    },
    medium: {
        startSpeed: 30,
        acceleration: 20,
        trafficSpawnRate: 0.03 // Normal
    },
    hard: {
        startSpeed: 50,
        acceleration: 40,
        trafficSpawnRate: 10 // Chaos
    }
};

// === STATE ===
const state = {
  isPlaying: false,
  score: 0,
  distance: 0,
  speed: 0,
  stage: 1,
  nextStageScore: 3000,
  isBraking: false,
  highScore: parseInt(localStorage.getItem('thumbrider_highscore')) || 0
};

// === DOM ELEMENTS ===
const container = document.getElementById("game-container");
const scoreEl = document.getElementById("score");
const speedEl = document.getElementById("speed");
const startScreen = document.getElementById("start-screen");
const gameOverScreen = document.getElementById("game-over-screen");
const finalScoreEl = document.getElementById("final-score");
const restartBtn = document.getElementById("restart-btn");
const stageEl = document.getElementById("stage");
const levelUpMsgEl = document.getElementById("level-up-msg");
const startHighScoreEl = document.getElementById("start-high-score");
const gameOverHighScoreEl = document.getElementById("game-over-high-score");

// === THREE.JS SETUP ===
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb); // Sky blue
scene.fog = new THREE.FogExp2(0x87ceeb, CONFIG.fogDensity);

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, CONFIG.cameraHeight, CONFIG.cameraDistance);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

// === LIGHTING ===
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(10, 20, 10);
dirLight.castShadow = true;
scene.add(dirLight);

// === WORLD OBJECTS ===

// === TEXTURE GENERATION ===
// === TEXTURES & MATERIALS ===
function createHDRoadTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    
    // 1. Asphalt Base (Dark Grey with Noise)
    ctx.fillStyle = '#1a1a1a'; 
    ctx.fillRect(0,0,1024,1024);
    
    // Noise
    for(let i=0; i<30000; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? '#222' : '#111';
        ctx.fillRect(Math.random()*1024, Math.random()*1024, 2, 2);
    }
    
    // 2. Oil Stains / Wear
    for(let i=0; i<20; i++) {
        const x = 200 + Math.random() * 600;
        const y = Math.random() * 1024;
        const size = 50 + Math.random() * 100;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, size);
        grad.addColorStop(0, 'rgba(0,0,0,0.4)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x-size, y-size, size*2, size*2);
    }

    // 3. Markings
    ctx.shadowBlur = 0;
    
    // Side Lines (Solid White)
    ctx.fillStyle = '#cccccc';
    ctx.fillRect(20, 0, 15, 1024);
    ctx.fillRect(989, 0, 15, 1024);
    
    // Lane Lines (Dashed White)
    // Lane 1 divider (at 33%)
    // Lane 2 divider (at 66%)
    // Lane Lines (Dashed White) - 4 Lanes means 3 Dividers?
    // Width 1024. 4 Lanes = 256 each. 
    // Dividers at 256, 512, 768.
    ctx.fillStyle = '#eeeeee';
    for(let y=0; y<1024; y+=120) {
        ctx.fillRect(256, y, 10, 80); 
        ctx.fillRect(512, y, 10, 80); 
        ctx.fillRect(768, y, 10, 80);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 4); 
    tex.anisotropy = 16;
    return tex;
}
const roadTexture = createHDRoadTexture();
const roadMaterial = new THREE.MeshStandardMaterial({ 
    map: roadTexture, 
    roughness: 0.2, // Wet/Reflective look
    metalness: 0.1 
});

function createModernBuildingTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    // Glass Facade Base
    const hue = 200 + Math.random() * 40; // Blue/Cyan variants
    ctx.fillStyle = `hsl(${hue}, 40%, 15%)`;
    ctx.fillRect(0,0,128,256);
    
    // Grid Patter n (Windows)
    const cols = 4 + Math.floor(Math.random()*3); // 4-6 columns
    const rowHeight = 8 + Math.random()*8; 
    const colWidth = 128/cols;

    for(let y=0; y<256; y+=rowHeight) {
        // Floor line
        ctx.fillStyle = '#000';
        ctx.fillRect(0, y, 128, 2);
        
        for(let x=0; x<128; x+=colWidth) {
             // Column line
             ctx.fillStyle = '#000';
             ctx.fillRect(x, y, 2, rowHeight);
             
             // Lit Window?
             if(Math.random() < 0.3) {
                 const lightHue = 40 + Math.random()*20; // Warm Yellows
                 ctx.fillStyle = `hsl(${lightHue}, 100%, ${60 + Math.random()*40}%)`;
                 ctx.fillRect(x+2, y+2, colWidth-4, rowHeight-4);
             }
        }
    }
    
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
}

// === SCENE OBJECT CREATION ===
// === SCENE OBJECT CREATION ===
function createPlayer() {
    const group = new THREE.Group();

    // --- MATERIALS ---
    const bikeBodyMat = new THREE.MeshPhongMaterial({ color: 0x111111, shininess: 150 }); // Shiny Black
    const mechanicalMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.8 }); // Grey metal
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.2 });
    
    // Rider Materials
    const helmetMat = new THREE.MeshPhongMaterial({ color: 0xFFEB3B, shininess: 100 }); // Yellow VR46 style
    const jacketMat = new THREE.MeshPhongMaterial({ color: 0x1a1a1a, shininess: 10 }); // Matte Black Leather
    const logoMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); // White Logo
    const jeansMat = new THREE.MeshLambertMaterial({ color: 0x1565C0 }); // Denim Blue
    const bootsMat = new THREE.MeshPhongMaterial({ color: 0xD32F2F }); // Red Racing Boots
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xd2a679 });

    // --- BIKE ---
    // Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 2.2), bikeBodyMat);
    chassis.position.y = 0.6;
    chassis.castShadow = true;
    group.add(chassis);

    // Rear Swingarm / Exhaust area
    const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.8), mechanicalMat);
    engineBlock.position.set(0, 0.4, 0);
    group.add(engineBlock);

    // Exhaust Pipe (Right side)
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 1.5), mechanicalMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.rotation.z = -0.1;
    exhaust.position.set(0.45, 0.4, -0.8);
    group.add(exhaust);
    
    // License Plate
    const plateGroup = new THREE.Group();
    const plateHolder = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.4), new THREE.MeshLambertMaterial({color:0x111111}));
    plateHolder.position.set(0, 0.8, -1.2);
    plateGroup.add(plateHolder);
    
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.02), new THREE.MeshBasicMaterial({color: 0xffffff}));
    plate.position.set(0, 0.7, -1.35); // Hanging down back
    plate.rotation.x = -0.2;
    plateGroup.add(plate);
    group.add(plateGroup);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.3, 24);
    wheelGeo.rotateZ(Math.PI / 2);
    
    const frontWheel = new THREE.Mesh(wheelGeo, rimMat);
    frontWheel.position.set(0, 0.65, 1.3);
    group.add(frontWheel);

    const rearWheel = new THREE.Mesh(wheelGeo, rimMat);
    rearWheel.position.set(0, 0.65, -1.1);
    group.add(rearWheel);

    // Handlebars/Dash
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4), mechanicalMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.25, 1.0);
    group.add(bar);

    // --- RIDER ---
    const riderGroup = new THREE.Group();
    riderGroup.position.y = 0.1; // Seated offset

    // Legs (Jeans)
    const legGeo = new THREE.CylinderGeometry(0.18, 0.15, 1.2);
    legGeo.rotateX(Math.PI/2); // Cylinder along Z by default, rotate to fit leg pose
    
    // Left Leg
    const lLeg = new THREE.Mesh(legGeo, jeansMat);
    lLeg.position.set(-0.4, 0.9, -0.2);
    lLeg.rotation.y = -0.2;
    lLeg.rotation.x = 0.5; // Knee bent forward/down
    riderGroup.add(lLeg);

    // Right Leg
    const rLeg = new THREE.Mesh(legGeo, jeansMat);
    rLeg.position.set(0.4, 0.9, -0.2);
    rLeg.rotation.y = 0.2;
    rLeg.rotation.x = 0.5;
    riderGroup.add(rLeg);

    // Boots
    const bootGeo = new THREE.BoxGeometry(0.25, 0.3, 0.5);
    const lBoot = new THREE.Mesh(bootGeo, bootsMat);
    lBoot.position.set(-0.45, 0.5, -0.6); // Feet back on pegs
    lBoot.rotation.x = 0.3;
    riderGroup.add(lBoot);

    const rBoot = new THREE.Mesh(bootGeo, bootsMat);
    rBoot.position.set(0.45, 0.5, -0.6);
    rBoot.rotation.x = 0.3;
    riderGroup.add(rBoot);

    // Torso (Jacket)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.1, 0.5), jacketMat);
    torso.position.set(0, 1.5, -0.1);
    torso.rotation.x = 0.4; // Leaning forward
    riderGroup.add(torso);

    // Logo on Back (Triangle ish)
    const logoShape = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 3), logoMat);
    logoShape.rotation.x = -Math.PI/2; // Flat on back
    logoShape.rotation.z = Math.PI; // Point down
    logoShape.scale.z = 0.1; // Flatten
    logoShape.position.set(0, 1.7, -0.36); 
    logoShape.rotation.x += 0.4; // Match torso lean
    riderGroup.add(logoShape);

    // Head (Yellow Helmet)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 24), helmetMat);
    head.position.set(0, 2.15, 0.2);
    head.rotation.x = 0.1; // Look slightly down/forward
    riderGroup.add(head);

    // Helmet Detail (Visor/Strap)
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.2, 24, 1, true, 0, Math.PI), new THREE.MeshPhongMaterial({color:0x000000}));
    visor.rotation.y = -Math.PI/2;
    visor.rotation.z = Math.PI/2; // Horizontal strip
    visor.position.set(0, 2.15, 0.2);
    riderGroup.add(visor);

    // Arms (Jacket)
    const armGeo = new THREE.CylinderGeometry(0.14, 0.12, 1.1);
    armGeo.rotateZ(Math.PI/2);
    
    // Left Arm
    const lArm = new THREE.Mesh(armGeo, jacketMat);
    lArm.position.set(-0.55, 1.7, 0.6);
    lArm.rotation.y = -0.5;
    lArm.rotation.z = -0.3;
    lArm.rotation.x = 0.4;
    riderGroup.add(lArm);

    // Right Arm
    const rArm = new THREE.Mesh(armGeo, jacketMat);
    rArm.position.set(0.55, 1.7, 0.6);
    rArm.rotation.y = 0.5;
    rArm.rotation.z = 0.3;
    rArm.rotation.x = 0.4;
    riderGroup.add(rArm);

    group.add(riderGroup);

    // Light
    const headlight = new THREE.SpotLight(0xffffff, 5, 60, 0.6, 0.5, 1);
    headlight.position.set(0, 1.2, 1.5);
    headlight.target.position.set(0, 0, 20);
    group.add(headlight);
    group.add(headlight.target);

    // Shadow
    group.traverse(obj => {
        if(obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
        }
    });

    // Store materials for customization
    group.userData = {
        jacketMat: jacketMat,
        bikeBodyMat: bikeBodyMat,
        helmetMat: helmetMat
    };

    return group;
}

// === WORLD OBJECTS ===
// 1. Road
// 1. Road
// roadTexture and roadMaterial are defined above in Textures section
const roadGeometry = new THREE.PlaneGeometry(CONFIG.roadWidth, 1000);
const road = new THREE.Mesh(roadGeometry, roadMaterial);
road.rotation.x = -Math.PI / 2;
road.receiveShadow = true;
scene.add(road);

// 2. Simple Grid Floor (Grass/City ground)
const grassGeometry = new THREE.PlaneGeometry(500, 1000);
const grassMaterial = new THREE.MeshPhongMaterial({ color: 0x050505 }); // Dark city ground
const grass = new THREE.Mesh(grassGeometry, grassMaterial);
grass.rotation.x = -Math.PI / 2;
grass.position.y = -0.1;
scene.add(grass);

// 3. Player
const player = createPlayer();
player.position.y = 0; // Wheels on ground handled by offset
player.castShadow = true;
scene.add(player);



// === TRAFFIC SYSTEM (MODERN CARS) ===
const traffic = [];
const CAR_COLORS = [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xffffff, 0x000000, 0x555555, 0x00aadd];

function createModernCar() {
    const group = new THREE.Group();
    const color = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)];
    
    // Smooth Sedan Body
    // Bottom chassis
    const chassisGeo = new THREE.BoxGeometry(2.5, 0.5, 4.2);
    const paintMat = new THREE.MeshPhongMaterial({ color: color, shininess: 100, specular: 0x555555 });
    const chassis = new THREE.Mesh(chassisGeo, paintMat);
    chassis.position.y = 0.5;
    group.add(chassis);

    // Top Cabin (Tapered)
    const cabinGeo = new THREE.BoxGeometry(1.7, 0.7, 2.2);
    const windowMat = new THREE.MeshPhongMaterial({ color: 0x111111, shininess: 120 });
    const cabin = new THREE.Mesh(cabinGeo, windowMat);
    cabin.position.set(0, 1.1, -0.2);
    group.add(cabin);

    // Wheels (Detailed)
    const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.4, 16);
    wheelGeo.rotateZ(Math.PI/2);
    const rubberMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.2, metalness: 0.8 });
    
    const positions = [
        [0.9, 0.35, 1.4], [-0.9, 0.35, 1.4], 
        [0.9, 0.35, -1.4], [-0.9, 0.35, -1.4]
    ];
    
    positions.forEach(pos => {
        const w = new THREE.Mesh(wheelGeo, rubberMat);
        w.position.set(...pos);
        group.add(w);
        
        // Rim caps
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.41, 8), rimMat);
        cap.rotation.z = Math.PI/2;
        cap.position.set(...pos);
        group.add(cap);
    });

    // Lights
    const lightGeo = new THREE.BoxGeometry(0.4, 0.2, 0.1);
    
    // Headlights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); // Glows
    const hl1 = new THREE.Mesh(lightGeo, hlMat); hl1.position.set(0.6, 0.6, 2.1); group.add(hl1);
    const hl2 = new THREE.Mesh(lightGeo, hlMat); hl2.position.set(-0.6, 0.6, 2.1); group.add(hl2);
    
    // Taillights
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const tl1 = new THREE.Mesh(lightGeo, tlMat); tl1.position.set(0.6, 0.6, -2.1); group.add(tl1);
    const tl2 = new THREE.Mesh(lightGeo, tlMat); tl2.position.set(-0.6, 0.6, -2.1); group.add(tl2);

    // Fake light glow sprite or point light?
    // Point light is expensive for many cars. Let's just stick to emissive material bloom if post-processing was on.
    
    group.castShadow = true;
    return group;
}

function spawnCar() {
    const car = createModernCar();
    
    const lanes = [-9, -3, 3, 9];
    const laneIdx = Math.floor(Math.random() * lanes.length);
    const laneX = lanes[laneIdx];
    
    // Z Position: Far ahead
    car.position.set(laneX, 0, -150 - Math.random() * 100); 
    
    scene.add(car);
    traffic.push({
        mesh: car,
        lane: laneX > 0 ? 1 : -1, // Simplified for panning
        speed: (30 + Math.random() * 40) * (state.trafficMultiplier || 1),
        laneIndex: laneIdx,
        targetX: laneX,
        isChangingLane: false
    });
}

function updateTraffic(delta) {
    // Spawn logic: higher traffic on higher speeds?
    if (Math.random() < CONFIG.trafficSpawnRate && traffic.length < 10) { 
        spawnCar();
    }

    for (let i = traffic.length - 1; i >= 0; i--) {
        const carObj = traffic[i];
        const mesh = carObj.mesh;

        // Relative speed logic
        // World moves +Z at PlayerSpeed.
        // Car moves +Z at RelativeSpeed = (PlayerSpeed - CarSpeed).
        // If Player (100) > Car (40), Car appears to move +Z (towards camera) at 60.
        // If Player (20) < Car (40), Car moves -Z (away from camera) at 20.
        
        const relativeSpeed = state.speed - carObj.speed;
        
        // Check for passing (Approaching Z=0) based on previous position
        // If car Z was < 0 and now > 0 (or vice versa), it passed.
        // Since we don't store prev pos, let's just trigger when close to 0 IF relative speed is high enough
        if(!carObj.hasPassed && Math.abs(mesh.position.z) < 10) {
            carObj.hasPassed = true;
            // Pan based on lane (Lane -1 is Left, 1 is Right)
            // carObj.lane is -1, 0, 1. Normalize to -0.8, 0, 0.8
            const pan = carObj.lane * 0.8;
            audio.playCarPass(pan);
        }

        // --- LANE CHANGING LOGIC ---
        // Lanes: [-9, -3, 3, 9] (Indices 0, 1, 2, 3)
        const LANES = [-9, -3, 3, 9];
        
        if (!carObj.isChangingLane) {
            // Random chance to switch lane (higher chance at higher stages/traffic multiplier?)
            // 0.5% chance per frame (approx once every 3-4 seconds)
            if (Math.random() < 0.005) {
                // Pick direction
                const direction = Math.random() > 0.5 ? 1 : -1;
                const newLaneIdx = carObj.laneIndex + direction;
                
                // Check bounds
                if (newLaneIdx >= 0 && newLaneIdx < LANES.length) {
                    carObj.laneIndex = newLaneIdx;
                    carObj.targetX = LANES[newLaneIdx];
                    carObj.isChangingLane = true;
                    
                    // Rotate car slightly for visual effect
                    mesh.rotation.y = direction * -0.1;
                }
            }
        } else {
            // Move towards target
            const speedX = 15 * delta; // Lateral speed
            if (mesh.position.x < carObj.targetX) {
                mesh.position.x += speedX;
                if (mesh.position.x >= carObj.targetX) {
                    mesh.position.x = carObj.targetX;
                    carObj.isChangingLane = false;
                    mesh.rotation.y = 0; // Reset rotation
                }
            } else {
                mesh.position.x -= speedX;
                if (mesh.position.x <= carObj.targetX) {
                    mesh.position.x = carObj.targetX;
                    carObj.isChangingLane = false;
                    mesh.rotation.y = 0; // Reset rotation
                }
            }
        }

        mesh.position.z += relativeSpeed * delta;

        // Cleanup if behind camera OR too far ahead
        if (mesh.position.z > 30 || mesh.position.z < -300) {
            scene.remove(mesh);
            traffic.splice(i, 1);
        }
    }
}

function checkCollisions() {
    const playerBox = new THREE.Box3().setFromObject(player);
    // Shrink player box slightly for forgiveness
    playerBox.expandByScalar(-0.3);

    for (const carObj of traffic) {
        const carBox = new THREE.Box3().setFromObject(carObj.mesh);
        carBox.expandByScalar(-0.2);

        if (playerBox.intersectsBox(carBox)) {
            gameOver();
        }
    }
}

function resetGame() {
    // Clear traffic
    for(const t of traffic) scene.remove(t.mesh);
    traffic.length = 0;
    
    player.position.set(0, 0, 0);
    targetX = 0;
    roadTexture.offset.y = 0;
}





// === ENVIRONMENT (BUILDINGS & LIGHTS) ===
const buildings = [];
// We won't use a single geometry anymore, we'll generate interesting shapes per building.

function spawnBuilding() {
    // Procedurally generate a modern skyscraper
    const height = 40 + Math.random() * 80;
    const width = 10 + Math.random() * 10;
    const depth = 10 + Math.random() * 10;
    
    const group = new THREE.Group();
    
    // Main Tower
    const geo = new THREE.BoxGeometry(width, height, depth);
    const mat = new THREE.MeshPhongMaterial({ 
        map: createModernBuildingTexture(),
        shininess: 80 
    });
    const tower = new THREE.Mesh(geo, mat);
    tower.position.y = height / 2;
    group.add(tower);
    
    // Rooftop Element? (Antenna, Box, etc)
    if(Math.random() > 0.5) {
        const topGeo = new THREE.BoxGeometry(width*0.6, 5, depth*0.6);
        const top = new THREE.Mesh(topGeo, new THREE.MeshPhongMaterial({color:0x111111}));
        top.position.y = height + 2.5;
        group.add(top);
        
        // Red Collision Light
        const lightGeo = new THREE.SphereGeometry(0.5);
        const lightMat = new THREE.MeshBasicMaterial({color: 0xff0000});
        const light = new THREE.Mesh(lightGeo, lightMat);
        light.position.y = height + 6;
        group.add(light);
    }
    
    const side = Math.random() > 0.5 ? 1 : -1;
    group.position.set(
        side * (30 + Math.random() * 20),
        0, // Ground level
        -200 // Spawn far ahead
    );
    
    scene.add(group);
    buildings.push(group);
}

// === STREET LIGHTS ===
const streetLights = [];
const poleGeo = new THREE.CylinderGeometry(0.2, 0.2, 10);
const poleMat = new THREE.MeshPhongMaterial({ color: 0x222222 });
const bulbGeo = new THREE.SphereGeometry(0.5, 8, 8);
const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffaa00 }); // Emissive yellow

function spawnStreetLight() {
    const group = new THREE.Group();
    
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 5;
    group.add(pole);
    
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(0, 10, 2); // Overhanging road slightly
    group.add(bulb);
    
    // Add an actual light? Expensive but nice. Let's add one every few lights?
    // Optimization: No real light for now, rely on emission bloom if we had it.
    // Let's add a SpotLight looking down!
    if(Math.random() < 0.3) { // 30% chance for real light
        const spot = new THREE.SpotLight(0xffaa00, 2, 20, 0.5, 0.5, 1);
        spot.position.set(0, 10, 2);
        spot.target.position.set(0, 0, 2);
        group.add(spot);
        group.add(spot.target);
    }
    
    const side = Math.random() > 0.5 ? 1 : -1;
    group.position.set(
        side * 12, // Sidewalk area
        0,
        -150
    );
    if(side === 1) group.rotation.y = Math.PI; // Face road
    
    scene.add(group);
    streetLights.push(group);
}

function updateEnvironment(delta) {
    // 1. Buildings
    if (Math.random() < 0.15) spawnBuilding();
    // 2. Lights
    if (Math.random() < 0.05) spawnStreetLight();

    // Update Buildings
    for(let i = buildings.length - 1; i >= 0; i--) {
        const b = buildings[i];
        b.position.z += state.speed * delta * 0.5;
        if(b.position.z > 20) {
            scene.remove(b);
            buildings.splice(i, 1);
        }
    }
    
    // Update Lights
    for(let i = streetLights.length - 1; i >= 0; i--) {
        const l = streetLights[i];
        l.position.z += state.speed * delta * 0.5;
        if(l.position.z > 20) {
            scene.remove(l);
            streetLights.splice(i, 1);
        }
    }
}


// === SKY & LIGHTING UPDATE ===
// Call this once to set the "Night Mode" vibe
// === SKY & LIGHTING UPDATE ===
function setDayMode() {
    scene.background = new THREE.Color(0x87ceeb); // Sky Blue
    scene.fog = new THREE.FogExp2(0x87ceeb, 0.005); // Light Fog
    
    // Bright sun
    hemiLight.intensity = 0.6; 
    
    // Strong directional sun
    dirLight.intensity = 1.2;
    dirLight.color.setHex(0xffffee); // Warm Sun
    dirLight.position.set(20, 50, 20);
}
setDayMode();


// === PARTICLES (WIND/SPEED) ===
const particles = [];
const particleGeo = new THREE.BufferGeometry();
const particleCount = 100;
const posArray = new Float32Array(particleCount * 3);
// Initialize random positions
for(let i=0; i<particleCount*3; i++) {
    posArray[i] = (Math.random() - 0.5) * 100;
}
particleGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
const particleMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.2,
    transparent: true,
    opacity: 0.5
});
const particleSystem = new THREE.Points(particleGeo, particleMat);
scene.add(particleSystem);

function updateParticles(delta) {
    const positions = particleSystem.geometry.attributes.position.array;
    for(let i=0; i<particleCount; i++) {
        // Move z towards camera
        const zIndex = i * 3 + 2;
        positions[zIndex] += state.speed * delta; // Move fast

        // Reset if passed camera
        if (positions[zIndex] > 20) {
            positions[zIndex] = -100;
            positions[i*3] = (Math.random() - 0.5) * 40; // Random X reset
            positions[i*3+1] = (Math.random()) * 20; // Random Y reset
        }
    }
    particleSystem.geometry.attributes.position.needsUpdate = true;
}

// === INPUT HANDLERS ===
let targetX = 0;

function onPointerMove(event) {
    if (!state.isPlaying) return;
    
    // Normalize mouse X to road width range (-1 to 1) -> (-roadWidth/2 to roadWidth/2)
    const clientX = event.clientX || (event.touches ? event.touches[0].clientX : 0);
    
    // Slight deadzone/scale adjustment for better feel
    let ndc = (clientX / window.innerWidth) * 2 - 1;
    targetX = ndc * (CONFIG.roadWidth / 2);
}

window.addEventListener('pointermove', onPointerMove);
window.addEventListener('touchmove', onPointerMove, {passive: false});

// Resize handler
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// === GAME LOOP ===
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    
    const delta = Math.min(clock.getDelta(), 0.1); // Cap delta to prevent huge jumps

    // Idle
    if(!state.isPlaying) {
       player.rotation.y = Math.sin(Date.now()*0.002) * 0.1;
       renderer.render(scene, camera);
       return;
    }

    if (state.isPlaying) {
        // --- PHYSICS & CONTROLS ---
        // Smooth Damping for Player X (Inertia)
        // Move current X towards target X with a lerp factor
        const smoothing = 10.0 * delta; // Adjust for responsiveness
        const diff = targetX - player.position.x;
        player.position.x += diff * Math.min(smoothing, 1.0);
        
        // Clamp position
        player.position.x = Math.max(-CONFIG.roadWidth/2 + 0.5, Math.min(CONFIG.roadWidth/2 - 0.5, player.position.x));

        // Realistic Banking (Lean)
        // Lean based on the velocity (diff) rather than just position
        // High speed = more lean needed for same turn
        const turnVelocity = (diff * smoothing) / delta; // approx velocity
        const targetLean = -diff * 0.5; // Reduced lean (was 1.5)
        
        // Smooth changes in lean
        player.rotation.z += (targetLean - player.rotation.z) * 5 * delta;
        
        // Clamp lean to realistic limit (~30 degrees)
        player.rotation.z = Math.max(-0.5, Math.min(0.5, player.rotation.z));
        
        // Steering visual (turn bars slightly)
        player.rotation.y = -player.rotation.z * 0.5;

        // --- CAMERA PHYSICS (LAG) ---
        // Camera follows player X with delay
        const camTargetX = player.position.x * 0.3; // Slight follow
        camera.position.x += (camTargetX - camera.position.x) * 2.0 * delta;
        
        // Camera shake/noise at high speed
        const shake = (state.speed / CONFIG.maxSpeed) * 0.1;
        if(state.speed > 60) {
            camera.position.x += (Math.random()-0.5) * shake;
            camera.position.y = CONFIG.cameraHeight + (Math.random()-0.5) * shake;
        } else {
            // Smooth return to height
             camera.position.y += (CONFIG.cameraHeight - camera.position.y) * 2.0 * delta;
        }

        // --- SCROLLING ---
        // Scroll Road
        const speedFactor = state.speed * delta * 0.5; 
        roadTexture.offset.y -= speedFactor * 0.1;

        updateTraffic(delta);
        updateEnvironment(delta);
        updateParticles(delta);
        checkCollisions();

        // Update Score
        state.score += Math.floor(state.speed * delta);
        scoreEl.innerText = `SCORE: ${state.score}`;
        
        checkLevelUp();
        
        // Speed Control (Accel / Brake)
        // Off-Road Penalty (Strict: Edge is +/- 10. Penalty starts at 9.0)
        const isOffRoad = Math.abs(player.position.x) > 9.0;
        
        if (state.isBraking) {
            state.speed -= CONFIG.acceleration * 3 * delta; // Brake hard
            if (state.speed < 0) state.speed = 0;
        } else if (isOffRoad) {
            // Friction on shoulder
            state.speed -= CONFIG.acceleration * 2 * delta;
            if(state.speed < 10 && state.speed > 0) state.speed = 10; // Crawl speed
            if(state.speed < 0) state.speed = 0;
            
            // Rumble Effect
            camera.position.y += (Math.random()-0.5) * 0.2;
            
            // Dirt Particles
            if(Math.random() > 0.5) {
               createParticle(player.position.x + (Math.random()-0.5), 0.5, player.position.z - 2, 0x8B4513); // SaddleBrown
            }
        } else if (state.speed < CONFIG.maxSpeed) {
            state.speed += CONFIG.acceleration * delta;
        }
        speedEl.innerText = `${Math.floor(state.speed)} MPH`;
        
        // Update Audio
        audio.updateEngine(state.speed);
    }

    renderer.render(scene, camera);
}

// === GAME CONTROLS ===
// === AUDIO SYSTEM ===
class SoundManager {
    constructor() {
        this.ctx = null;
        this.engineOsc = null;
        this.engineGain = null;
        this.isMuted = false;
    }

    init() {
        if (this.ctx) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
        
        // Engine Sound Setup (Sawtooth for grit)
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 50;
        
        // Lowpass filter to muffle the harsh sawtooth
        this.filter = this.ctx.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.frequency.value = 400;

        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0; // Start silent

        this.engineOsc.connect(this.filter);
        this.filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        
        this.engineOsc.start();
    }

    startEngine() {
        if (!this.ctx) this.init();
        if(this.ctx.state === 'suspended') this.ctx.resume();
        this.engineGain.gain.setTargetAtTime(0.1, this.ctx.currentTime, 0.1);
    }

    stopEngine() {
        if (this.engineGain) {
            this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
        }
    }

    updateEngine(speed) {
        if (!this.engineOsc) return;
        // Pitch based on speed (50Hz base + speed*2)
        const targetFreq = 50 + (speed * 3);
        this.engineOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.1);
        
        // Filter opens up as speed increases
        this.filter.frequency.setTargetAtTime(400 + (speed * 10), this.ctx.currentTime, 0.1);
    }

    playCrash() {
        if (!this.ctx) return;
        
        // White noise burst
        const bufferSize = this.ctx.sampleRate * 1.0; // 1 sec
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.5, this.ctx.currentTime);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

        noise.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);
        noise.start();
    }

    startMusic() {
        if (!this.ctx) return;
        this.stopMusic();
        
        this.musicTempo = 120; // BPM
        this.beatInterval = 60 / this.musicTempo;
        this.nextNoteTime = this.ctx.currentTime;
        this.beatCount = 0;
        
        this.musicTimer = setInterval(() => {
            const time = this.ctx.currentTime;
            if(time >= this.nextNoteTime) {
                this.playBeat(time);
                this.nextNoteTime += this.beatInterval;
            }
        }, 25);
    }

    stopMusic() {
        if(this.musicTimer) clearInterval(this.musicTimer);
    }

    playBeat(time) {
        // Simple Synthwave Kick
        if(this.beatCount % 4 === 0) {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.frequency.setValueAtTime(150, time);
            osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
            gain.gain.setValueAtTime(1, time);
            gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(time);
            osc.stop(time + 0.5);
        }
        
        // Hi-hat
         if(this.beatCount % 2 === 1) { // Off-beats
            const bufferSize = this.ctx.sampleRate * 0.05;
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            const noise = this.ctx.createBufferSource();
            noise.buffer = buffer;
            // Highpass filter for hat
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.value = 5000;
            
            const gain = this.ctx.createGain();
            gain.gain.value = 0.3;
            gain.gain.exponentialRampToValueAtTime(0.01, time + 0.05);
            
            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            noise.start(time);
        }
        
        // Bass (Rolling)
        const bassOsc = this.ctx.createOscillator();
        const bassGain = this.ctx.createGain();
        bassOsc.type = 'sawtooth';
        // F - G# - A - C progression loop
        const notes = [43.65, 51.91, 55.00, 65.41]; 
        const note = notes[Math.floor(this.beatCount / 8) % notes.length];
        
        bassOsc.frequency.setValueAtTime(note, time);
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(400, time);
        filter.frequency.linearRampToValueAtTime(100, time + 0.2);
        
        bassGain.gain.setValueAtTime(0.3, time);
        bassGain.gain.linearRampToValueAtTime(0, time + 0.2);
        
        bassOsc.connect(filter);
        filter.connect(bassGain);
        bassGain.connect(this.ctx.destination);
        bassOsc.start(time);
        bassOsc.stop(time + 0.2);
        
        this.beatCount++;
    }
    
    playScore() {
        if (!this.ctx) return;
        // Simple high pitch ping
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(800, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.1);
        
        gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.5);
    }

    playCarPass(pan = 0) {
        if (!this.ctx) return;
        
        // Whoosh Sound (Filtered Noise with Pan)
        const bufferSize = this.ctx.sampleRate * 0.5;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(400, this.ctx.currentTime);
        noiseFilter.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 0.5);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0, this.ctx.currentTime);
        noiseGain.gain.linearRampToValueAtTime(0.8, this.ctx.currentTime + 0.1);
        noiseGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5);

        // Panning
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = pan; // -1 (left) to 1 (right)

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(panner);
        panner.connect(this.ctx.destination);

        noise.start();
    }
}

const audio = new SoundManager();

// === GAME CONTROLS ===
const diffButtons = document.querySelectorAll('.diff-btn');

function startGame(difficulty = 'medium') {
    if(!state.isPlaying) {
        resetGame();
        audio.startEngine(); // Start engine sound
        audio.startMusic();
    }
    
    // Apply Difficulty Settings
    const settings = DIFFICULTY_SETTINGS[difficulty];
    CONFIG.acceleration = settings.acceleration;
    CONFIG.trafficSpawnRate = settings.trafficSpawnRate;
    // We can also allow higher max speeds for harder levels if we want
    // CONFIG.maxSpeed = settings.maxSpeed; 

    state.isPlaying = true;
    state.score = 0;
    state.speed = settings.startSpeed;
    
    // Reset Stage
    state.stage = 1;
    state.nextStageScore = 3000;
    stageEl.innerText = `STAGE: 1`;
    updateEnvironmentDecor(1);
    
    startScreen.classList.remove('active');
    gameOverScreen.classList.remove('active');
}

function checkLevelUp() {
    if (state.score >= state.nextStageScore) {
        state.stage++;
        state.nextStageScore += 3000 + (state.stage * 1000); // Increasing gap
        
        // Update Difficulty
        CONFIG.acceleration += 5;
        CONFIG.trafficSpawnRate += 0.005;
        // Cap max spawn rate
        if(CONFIG.trafficSpawnRate > 0.1) CONFIG.trafficSpawnRate = 0.1;
        
        // Scale Traffic Speed
        DIFFICULTY_SETTINGS.medium.startSpeed += 5; // Base traffic speed increase? 
        // Better: Add a global traffic multiplier
        if(!state.trafficMultiplier) state.trafficMultiplier = 1;
        state.trafficMultiplier += 0.1;
        
        // Visuals
        updateEnvironmentDecor(state.stage);
        
        // UI
        stageEl.innerText = `STAGE: ${state.stage}`;
        showLevelUpMsg();
        
        // Sound
        audio.playScore(); // Reuse score or add level up sound? Let's use Score for now or Engine rev
        // Actually, let's just make engine rev up
        audio.updateEngine(state.speed + 20); 
    }
}

function showLevelUpMsg() {
    levelUpMsgEl.classList.add('show');
    setTimeout(() => {
        levelUpMsgEl.classList.remove('show');
    }, 2000);
}

function updateEnvironmentDecor(stage) {
    // Cycle Time of Day
    const cycle = stage % 4; // 1=Day, 2=Sunset, 3=Night, 0=Neon
    
    if (cycle === 1) { // Day
        scene.background = new THREE.Color(0x87ceeb);
        scene.fog.color.setHex(0x87ceeb);
        dirLight.intensity = 1.2;
        dirLight.color.setHex(0xffffee);
    } else if (cycle === 2) { // Sunset
        scene.background = new THREE.Color(0xfd5e53);
        scene.fog.color.setHex(0xfd5e53);
        dirLight.intensity = 0.8;
        dirLight.color.setHex(0xffaa00);
    } else if (cycle === 3) { // Night
        scene.background = new THREE.Color(0x050510);
        scene.fog.color.setHex(0x050510);
        dirLight.intensity = 0.2;
        dirLight.color.setHex(0x4444ff);
    } else { // Neon (Stage 4, 8, etc)
        scene.background = new THREE.Color(0x220033);
        scene.fog.color.setHex(0x220033);
        dirLight.intensity = 0.5;
        dirLight.color.setHex(0xff00ff);
    }
    
    // Bike Color Change (Every 5 levels)
    if (stage > 1 && stage % 5 === 0) {
        if(player.userData && player.userData.bikeBodyMat) {
            const hue = Math.random();
            player.userData.bikeBodyMat.color.setHSL(hue, 1.0, 0.5);
            player.userData.jacketMat.color.setHSL((hue + 0.5) % 1, 0.8, 0.2); // Complementary jacket
        }
    }
}

function gameOver() {
    state.isPlaying = false;
    state.speed = 0;
    
    // Audio FX
    audio.stopEngine();
    audio.stopMusic();
    audio.playCrash();

    // Check High Score
    if(state.score > state.highScore) {
        state.highScore = state.score;
        localStorage.setItem('thumbrider_highscore', state.highScore);
    }
    
    // Update UI
    gameOverScreen.classList.add('active');
    finalScoreEl.innerText = `FINAL SCORE: ${state.score}`;
    if(gameOverHighScoreEl) gameOverHighScoreEl.innerText = `BEST: ${state.highScore}`;
}

// Listeners
// Remove old start listener
// startScreen.addEventListener('click', startGame);

diffButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent bubbling if necessary
        const diff = btn.getAttribute('data-diff');
        startGame(diff);
    });
});

restartBtn.addEventListener('click', () => {
    // restart with medium or last used? Let's just go to menu or restart default?
    // Simply showing the menu again might be better, but for now let's restart with Medium default
    // Or better, make the restart button go back to the start screen (Menu)
    gameOverScreen.classList.remove('active');
    startScreen.classList.add('active');
});

// Brake Logic
const brakeBtn = document.getElementById("brake-btn");

if(brakeBtn) {
    brakeBtn.addEventListener("mousedown", () => state.isBraking = true);
    brakeBtn.addEventListener("mouseup", () => state.isBraking = false);
    brakeBtn.addEventListener("touchstart", (e) => { e.preventDefault(); state.isBraking = true; });
    brakeBtn.addEventListener("touchend", (e) => { e.preventDefault(); state.isBraking = false; });
}

// Init High Score Display
if(startHighScoreEl) startHighScoreEl.innerText = `BEST: ${state.highScore}`;
   
// Start loop
animate();
