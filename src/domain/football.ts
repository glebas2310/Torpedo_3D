const halfLength = 52.5;
const halfWidth = 34;
export const ballRadius = 0.115;
const ground = 0.012 + ballRadius;
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const formation = [
  [-49, 0],
  [-32, -24],
  [-34, -8],
  [-34, 8],
  [-32, 24],
  [-14, -23],
  [-13, -7],
  [-13, 7],
  [-14, 23],
  [0, -8],
  [0, 8],
];
export interface Player {
  team: number;
  role: number;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  facing: number;
  speed: number;
  stride: number;
  kick: number;
}
type Phase = "play" | "restart";
interface Flight {
  team: number;
  shooter: Player;
  receiver?: Player;
  age: number;
  shot: boolean;
}

export function createFootball() {
  const players: Player[] = [0, 1].flatMap((team) =>
    formation.map(([x, z], role) => ({
      team,
      role,
      x: x * (team ? -1 : 1),
      z: z * (team ? -1 : 1),
      homeX: x * (team ? -1 : 1),
      homeZ: z * (team ? -1 : 1),
      facing: team ? -Math.PI / 2 : Math.PI / 2,
      speed: 0,
      stride: 0,
      kick: 0,
    })),
  );
  const ball = { x: 0, y: ground, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
  const score = [0, 0];
  const activity = { passes: 0, shots: 0, turnovers: 0 };
  let time = 0,
    held = 0.9,
    exchange = 0,
    idle = 0,
    restartTeam = 0;
  let phase: Phase = "play",
    owner: Player | undefined = players[9];
  players[9].x = -0.56;
  players[9].z = 0;
  let flight: Flight | undefined;
  const toBall = (p: Player) => Math.hypot(p.x - ball.x, p.z - ball.z);
  const direction = (team: number) => (team ? -1 : 1);
  function closest(team: number, fieldOnly = false) {
    let best: Player | undefined,
      distance = Infinity;
    for (const p of players) {
      if (p.team !== team || (fieldOnly && p.role === 0)) continue;
      const next = toBall(p);
      if (next < distance) {
        best = p;
        distance = next;
      }
    }
    return best!;
  }
  function claim(p: Player) {
    if (flight && flight.team !== p.team) activity.turnovers++;
    owner = p;
    held = 0;
    flight = undefined;
    ball.vx = ball.vy = ball.vz = 0;
  }
  function strike(
    p: Player,
    x: number,
    z: number,
    power: number,
    lift: number,
    receiver?: Player,
  ) {
    const angle = Math.atan2(x - ball.x, z - ball.z);
    p.kick = 0.38;
    p.facing = angle;
    ball.vx = Math.sin(angle) * power;
    ball.vz = Math.cos(angle) * power;
    ball.vy = lift;
    flight = { team: p.team, shooter: p, receiver, age: 0, shot: !receiver };
    owner = undefined;
    exchange++;
    idle = 0;
    if (receiver) activity.passes++;
    else activity.shots++;
  }
  function move(p: Player, x: number, z: number, limit: number, dt: number) {
    const dx = x - p.x,
      dz = z - p.z,
      distance = Math.hypot(dx, dz);
    const target = Math.min(limit, Math.max(0, (distance - 0.3) * 2.6));
    p.speed += clamp(target - p.speed, -10 * dt, 9 * dt);
    const step = Math.min(distance, p.speed * dt);
    if (distance > 0.1) {
      p.x += (dx / distance) * step;
      p.z += (dz / distance) * step;
    }
    if (p.kick <= 0.21) {
      const yaw =
        p.speed > 0.65 && distance > 0.45
          ? Math.atan2(dx, dz)
          : Math.atan2(ball.x - p.x, ball.z - p.z);
      const angle = Math.atan2(
        Math.sin(yaw - p.facing),
        Math.cos(yaw - p.facing),
      );
      p.facing += clamp(angle, -8 * dt, 8 * dt);
    }
    p.stride += p.speed * dt * 3.15;
    p.kick = Math.max(0, p.kick - dt);
  }
  function scheduleRestart(team: number) {
    phase = "restart";
    idle = 0;
    restartTeam = team;
    owner = undefined;
    flight = undefined;
  }
  function update(dt: number) {
    time += dt;
    idle += dt;
    const attack = owner?.team ?? flight?.team ?? restartTeam;
    const chasers = [closest(0, true), closest(1, true)];
    const restarting = phase === "restart";
    for (const p of players) {
      const dir = direction(p.team);
      let x = p.homeX,
        z = p.homeZ;
      let speed = 4.9;
      if (!restarting && p.role === 0) {
        x += dir * clamp(6 - Math.abs(ball.x - p.homeX) * 0.08, 0, 5);
        z = clamp(ball.z * 0.27, -6, 6);
        if (
          flight?.shot &&
          flight.team !== p.team &&
          Math.abs(p.x - ball.x) < 12
        ) {
          z = clamp(ball.z + ball.vz * 0.16, -4.6, 4.6);
        }
        speed = 4.6;
      } else if (!restarting) {
        x += clamp(ball.x * 0.4, -20, 20) + dir * (attack === p.team ? 9 : 5);
        z += ball.z * 0.19 + Math.sin(time * 0.6 + p.role) * 2.8;
        if (p === owner) {
          x = p.x + dir * 13;
          z = p.z * 0.55 + Math.sin(exchange * 1.4) * 5;
          speed = 5.1;
        } else if (
          p === flight?.receiver ||
          (p === chasers[p.team] && (!owner || owner.team !== p.team))
        ) {
          const predict = p === flight?.receiver ? 0.42 : 0.19;
          x = ball.x + ball.vx * predict;
          z = ball.z + ball.vz * predict;
          speed = p === flight?.receiver ? 6.6 : 5.9;
        }
      } else if (p === players[restartTeam * 11 + 9]) {
        x = -direction(restartTeam) * 0.45;
        z = 0;
      }
      move(p, clamp(x, -50.5, 50.5), clamp(z, -32, 32), speed, dt);
    }

    if (owner) {
      held += dt;
      const p = owner,
        dir = direction(p.team);
      const toe = 0.56 + Math.sin(p.stride * 1.65) * 0.23;
      const follow = Math.min(1, dt * 19);
      ball.x +=
        (clamp(p.x + Math.sin(p.facing) * toe, -52, 52) - ball.x) * follow;
      ball.z +=
        (clamp(p.z + Math.cos(p.facing) * toe, -33.5, 33.5) - ball.z) * follow;
      ball.y = ground;
      ball.spin += (p.speed * dt) / ballRadius;
      const defender = closest(1 - p.team);
      if (
        held > 0.7 &&
        toBall(defender) < 0.69 &&
        p.role !== 0 &&
        Math.sin(time * 8 + p.role) > 0.3
      ) {
        activity.turnovers++;
        claim(defender);
      } else if (
        p.role !== 0 &&
        p.x * dir > 27 &&
        held > 0.65 &&
        Math.abs(p.z) < 24
      ) {
        strike(p, dir * 55, Math.sin(exchange * 2.34) * 3, 26, 3.8);
      } else if (held > (p.role === 0 ? 0.65 : 1.65 + (exchange % 4) * 0.31)) {
        let best = players[p.team * 11 + 9],
          merit = -Infinity;
        for (const candidate of players) {
          if (
            candidate.team !== p.team ||
            candidate === p ||
            candidate.role === 0
          )
            continue;
          const span = Math.hypot(candidate.x - p.x, candidate.z - p.z);
          if (span < 5 || span > 43) continue;
          const nearest = Math.min(
            ...players
              .filter((def) => def.team !== p.team)
              .map((def) =>
                Math.hypot(def.x - candidate.x, def.z - candidate.z),
              ),
          );
          const value =
            clamp(dir * (candidate.x - p.x), -18, 24) * 0.84 +
            nearest * 0.9 -
            Math.abs(span - 18) * 0.38 +
            Math.sin(exchange * 0.91 + candidate.role) * 7;
          if (value > merit) {
            merit = value;
            best = candidate;
          }
        }
        const length = Math.hypot(best.x - p.x, best.z - p.z);
        strike(
          p,
          best.x + dir * 1.3,
          best.z,
          clamp(7 + length * 0.51, 10, 25),
          length > 29 ? 3.4 : 1.15,
          best,
        );
      }
      return;
    }

    const oldX = ball.x,
      oldZ = ball.z;
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    ball.y += ball.vy * dt;
    ball.vy -= 9.81 * dt;
    if (ball.y <= ground) {
      ball.y = ground;
      ball.vy = ball.vy < -1.05 ? -ball.vy * 0.47 : 0;
      const resistance = Math.exp(-0.96 * dt);
      ball.vx *= resistance;
      ball.vz *= resistance;
    }
    ball.spin += (Math.hypot(ball.vx, ball.vz) * dt) / ballRadius;
    if (restarting) {
      // After the ball goes out, a new ball rolls into the restart point.
      if (idle > 0.65) {
        ball.vx = clamp(-ball.x * 1.6, -24, 24);
        ball.vz = clamp(-ball.z * 1.6, -24, 24);
        if (
          Math.hypot(ball.x, ball.z) < 0.7 &&
          toBall(players[restartTeam * 11 + 9]) < 1.1
        ) {
          phase = "play";
          claim(players[restartTeam * 11 + 9]);
        }
      }
      return;
    }
    if (flight) flight.age += dt;
    if (Math.abs(ball.x) > halfLength || Math.abs(ball.z) > halfWidth) {
      const line = Math.sign(ball.x) * halfLength;
      const cross =
        oldZ +
        (ball.z - oldZ) * clamp((line - oldX) / (ball.x - oldX || 1), 0, 1);
      if (
        Math.abs(ball.x) > halfLength &&
        Math.abs(cross) < 3.55 &&
        ball.y < 2.33
      ) {
        score[ball.x > 0 ? 0 : 1]++;
        ball.vx *= 0.16;
        ball.vz *= 0.23;
      }
      scheduleRestart(
        ball.x > halfLength ? 1 : ball.x < -halfLength ? 0 : 1 - attack,
      );
    } else if (ball.y < 0.48 && (!flight || flight.age > 0.33)) {
      const fast = Math.hypot(ball.vx, ball.vz) > 8;
      for (const p of players) {
        if (p === flight?.shooter && flight.age < 0.7) continue;
        if (toBall(p) < (p.role === 0 ? 1.03 : fast ? 0.65 : 0.91)) {
          claim(p);
          break;
        }
      }
    }
  }
  return {
    players,
    ball,
    score,
    activity,
    update,
    get time() {
      return time;
    },
  };
}
