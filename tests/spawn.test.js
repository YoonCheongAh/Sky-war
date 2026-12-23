/* Ải viễn chinh: người chơi xuất phát quanh giữa màn (quái bay vào từ mép), không đè lên núi / miệng núi lửa / tia laser / tháp pháo */
import { test } from "node:test";
import assert from "node:assert/strict";
import { STAGES, expSpots } from "../src/SkyWar/skyWarExpedition.js";
import { spawnOf } from "../src/SkyWar/skyWarTeams.js";
import { terrainHit, W, H } from "../src/SkyWar/skyWarPhysics.js";
import { getMap } from "../src/SkyWar/skyWarMaps.js";

const ROLES = ["player1", "player2", "player3"];

test("mọi ải, 1–3 người: có chỗ xuất phát gần giữa màn, cách mép và cách núi", () => {
  for (const st of STAGES) {
    const map = getMap(st.map);
    for (let k = 1; k <= 3; k++) {
      const roles = ROLES.slice(0, k);
      const spots = expSpots(st.n, roles);
      for (const r of roles) {
        const p = spots[r];
        assert.ok(p, `ải ${st.n}, ${k} người: thiếu chỗ cho ${r}`);
        assert.ok(p.x >= 140 && p.x <= W - 140 && p.y >= 160 && p.y <= H - 140, `ải ${st.n}: ${r} sát mép (${p.x}, ${p.y})`);
        assert.equal(terrainHit(map, p.x, p.y, 40), null, `ải ${st.n}: ${r} sát núi`);
        assert.ok(Math.hypot(p.x - W / 2, p.y - H / 2) < 420, `ải ${st.n}: ${r} xa giữa màn`);
        assert.deepEqual(spawnOf({ spots }, r), p);
      }
      // không ai đè lên ai
      for (let i = 0; i < k; i++) for (let j = i + 1; j < k; j++) {
        assert.ok(Math.hypot(spots[roles[i]].x - spots[roles[j]].x, spots[roles[i]].y - spots[roles[j]].y) > 80);
      }
    }
  }
});

test("ngoài ải vẫn xuất phát ở góc như cũ", () => {
  const p = spawnOf({ spawns: { player1: 0 } }, "player1");
  assert.deepEqual(p, { x: 110, y: 130, a: 0 });
});
