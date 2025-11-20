import { useState, useEffect, useRef } from "react";
import { View, StyleSheet, Dimensions, Text } from "react-native";
import { Accelerometer } from "expo-sensors";
import { TouchableWithoutFeedback } from "react-native";

const { width: screenWidth, height: screenHeight } = Dimensions.get("window");
const PLAYER_WIDTH = 50;
const PLAYER_HEIGHT = 50;

const BULLET_WIDTH = 10;
const BULLET_HEIGHT = 20;

const BLOCK_WIDTH = 40;
const BLOCK_HEIGHT = 40;

const ENEMY_WIDTH = 40;
const ENEMY_HEIGHT = 40;

export default function App() {
  const [playerX, setPlayerX] = useState((screenWidth - PLAYER_WIDTH) / 2);
  const [bullet, setBullet] = useState([]);
  const [enemies, setEnemies] = useState([]);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const bulletsRef = useRef([]);
  const enemiesRef = useRef([]);
  const rafIdRef = useRef(null);
  const lastTimeRef = useRef(0);
  const uiLastPushRef = useRef(0);
  const spawnAccumRef = useRef(0);
  const MAX_BULLETS = 60;
  const MAX_ENEMIES = 40;
  const BULLET_SPEED = 520;

  useEffect(() => {
    Accelerometer.setUpdateInterval(20);

    const subscription = Accelerometer.addListener(({ x }) => {
      const a = x * 30;

      setPlayerX((prevX) => {
        const move = prevX + a;
        const allowedVal = Math.max(0, Math.min(move, screenWidth - PLAYER_WIDTH));
        return allowedVal;
      });
    });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const spawnPerSec = 2.2;
    const minX = 0;
    const loop = (t) => {
      if (!lastTimeRef.current) lastTimeRef.current = t;
      const dtMs = t - lastTimeRef.current;
      lastTimeRef.current = t;
      const dt = Math.min(0.05, Math.max(0, dtMs / 1000));

      if (!gameOver) {
        let nextBullets = bulletsRef.current;
        if (nextBullets.length) {
          nextBullets = nextBullets
            .map((b) => ({ ...b, y: b.y + BULLET_SPEED * dt }))
            .filter((b) => b.y < screenHeight + 50);
        }
        let nextEnemies = enemiesRef.current;
        if (nextEnemies.length) {
          nextEnemies = nextEnemies
            .map((e) => ({ ...e, y: e.y - e.speedY * dt }))
            .filter((e) => e.y + e.h > 0);
        }

        spawnAccumRef.current += dt;
        const expected = spawnAccumRef.current * spawnPerSec;
        if (expected >= 1) {
          const spawns = Math.floor(expected);
          spawnAccumRef.current -= spawns / spawnPerSec;
          for (let s = 0; s < spawns; s++) {
            if (nextEnemies.length >= MAX_ENEMIES) break;
            const type = Math.random() < 0.6 ? "car" : "bike";
            const w = type === "car" ? 40 : 22;
            const h = type === "car" ? 60 : 38;
            const base = type === "car" ? 180 : 240;
            const speedY = base + Math.random() * 80;
            const x = Math.max(minX, Math.min(Math.random() * (screenWidth - w), screenWidth - w));
            nextEnemies.push({ id: Date.now() + Math.random(), type, x, y: screenHeight + h, w, h, speedY });
          }
        }

        let filteredBullets = [];
        let scoreUp = 0;
        const aliveEnemies = [];
        const usedBullet = new Set();
        for (const e of nextEnemies) {
          let hit = false;
          for (let i = 0; i < nextBullets.length; i++) {
            if (usedBullet.has(i)) continue;
            const b = nextBullets[i];
            const overlapX = b.x < e.x + e.w && e.x < b.x + BULLET_WIDTH;
            const overlapY = b.y < e.y + e.h && e.y < b.y + BULLET_HEIGHT;
            if (overlapX && overlapY) {
              hit = true;
              usedBullet.add(i);
              scoreUp += 1;
              break;
            }
          }
          if (!hit) aliveEnemies.push(e);
        }
        for (let i = 0; i < nextBullets.length; i++) {
          if (!usedBullet.has(i)) filteredBullets.push(nextBullets[i]);
        }
        if (filteredBullets.length > MAX_BULLETS) {
          filteredBullets = filteredBullets.slice(-MAX_BULLETS);
        }
        if (scoreUp) setScore((s) => s + scoreUp);

        const playerRect = { x: playerX, y: 20, w: PLAYER_WIDTH, h: PLAYER_HEIGHT };
        for (const e of aliveEnemies) {
          const overlapX = playerRect.x < e.x + e.w && e.x < playerRect.x + playerRect.w;
          const overlapY = playerRect.y < e.y + e.h && e.y < playerRect.y + playerRect.h;
          if (overlapX && overlapY) {
            setGameOver(true);
            break;
          }
        }

        bulletsRef.current = filteredBullets;
        enemiesRef.current = aliveEnemies;
        const now = t;
        if (now - uiLastPushRef.current > 33) {
          uiLastPushRef.current = now;
          setBullet(filteredBullets);
          setEnemies(aliveEnemies);
        }
      }

      rafIdRef.current = requestAnimationFrame(loop);
    };

    rafIdRef.current = requestAnimationFrame(loop);
    return () => {
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    };
  }, [playerX, gameOver]);

  const handleBullet = () => {
    if (gameOver) {
      setEnemies([]);
      setBullet([]);
      setScore(0);
      setGameOver(false);
      bulletsRef.current = [];
      enemiesRef.current = [];
      return;
    }
    const newBullet = {
      id: Date.now(),
      x: playerX + (PLAYER_WIDTH - BULLET_WIDTH) / 2,
      y: PLAYER_HEIGHT + 20,
    };

    setBullet((prev) => {
      const next = [...prev, newBullet];
      bulletsRef.current = next;
      return next;
    });
  };

  return (
    <TouchableWithoutFeedback onPress={handleBullet}>
      <View style={styles.container}>
        {bullet.map((b) => (
          <View key={b.id} style={[styles.bullet, { left: b.x, bottom: b.y }]}>
            <View style={[styles.flame1, { left: (BULLET_WIDTH - 8) / 2, bottom: -8 }]} />
            <View style={[styles.flame2, { left: (BULLET_WIDTH - 6) / 2, bottom: -14 }]} />
          </View>
        ))}
        {enemies.map((e) => (
          <View
            key={e.id}
            style={[
              styles.enemy,
              {
                left: e.x,
                bottom: e.y,
                width: e.w,
                height: e.h,
                backgroundColor: e.type === "car" ? "#FF3B3B" : "#2EE6FF",
              },
            ]}
          />
        ))}
        <View style={[styles.player, { left: playerX }]}> 
          <View style={styles.windshield} />
          <View style={[styles.wheel, styles.wheelLF]} />
          <View style={[styles.wheel, styles.wheelRF]} />
          <View style={[styles.wheel, styles.wheelLR]} />
          <View style={[styles.wheel, styles.wheelRR]} />
        </View>
        <Text style={styles.instruction}>{gameOver ? "Game Over - Tap to Restart" : "Tap to Shoot | Tilt to Move"}</Text>
        <Text style={styles.score}>Score: {score}</Text>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "flex-end",
    alignItems: "center",
    paddingBottom: 60,
  },
  player: {
    position: "absolute",
    bottom: 20,
    width: PLAYER_WIDTH,
    height: PLAYER_HEIGHT,
    backgroundColor: "#FFF",
    borderWidth: 2,
    borderColor: "#000",
  },
  windshield: {
    position: "absolute",
    top: 6,
    left: 8,
    right: 8,
    height: 14,
    backgroundColor: "#87CEFA",
    borderRadius: 4,
  },
  wheel: {
    position: "absolute",
    width: 10,
    height: 10,
    backgroundColor: "#111",
    borderRadius: 2,
  },
  wheelLF: { left: -4, top: 8 },
  wheelRF: { right: -4, top: 8 },
  wheelLR: { left: -4, bottom: 8 },
  wheelRR: { right: -4, bottom: 8 },
  instruction: {
    position: "absolute",
    top: 70,
    color: "#fff",
    fontFamily: "Courier",
    fontSize: 14,
  },
  bullet: {
    position: "absolute",
    width: BULLET_WIDTH,
    height: BULLET_HEIGHT,
    backgroundColor: "#FFF",
    borderWidth: 1,
    borderColor: "#000",
    overflow: "visible",
  },
  enemy: {
    position: "absolute",
    width: ENEMY_WIDTH,
    height: ENEMY_HEIGHT,
    backgroundColor: "#F00",
    borderWidth: 1,
    borderColor: "#000",
  },
  score: {
    position: "absolute",
    top: 40,
    color: "#fff",
    fontFamily: "Courier",
    fontSize: 14,
  },
  flame1: {
    position: "absolute",
    width: 8,
    height: 8,
    backgroundColor: "#FFA500",
    borderRadius: 4,
  },
  flame2: {
    position: "absolute",
    width: 6,
    height: 6,
    backgroundColor: "#FF4500",
    borderRadius: 3,
  },
});
