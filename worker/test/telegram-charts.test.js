import test from "node:test";
import assert from "node:assert/strict";
import { renderDailyChart, renderRankChart } from "../src/telegram-charts.js";

function pngDimensions(bytes) {
  assert.deepEqual([...bytes.slice(0,8)],[137,80,78,71,13,10,26,10]);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  return {width:view.getUint32(16),height:view.getUint32(20)};
}
test("daily analytics chart is generated as a valid PNG without external services", async () => {
  const png=await renderDailyChart([
    {stat_date:"2026-12-01",requests:4},
    {stat_date:"2026-12-02",requests:9}
  ]);
  assert.deepEqual(pngDimensions(png),{width:1000,height:560});
  assert.ok(png.length>1000);
});
test("ranking chart handles empty and populated data", async () => {
  const populated=await renderRankChart([{episode_id:"ep-1",requests:12},{episode_id:"ep-2",requests:5}],"TOP EPISODES");
  const empty=await renderRankChart([],"TOP APPS");
  assert.deepEqual(pngDimensions(populated),{width:1000,height:560});
  assert.deepEqual(pngDimensions(empty),{width:1000,height:560});
});
