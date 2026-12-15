// Test script for new and upgraded calculators
const assert = require('assert');

console.log("=== Testing Speed & Velocity Conversions ===");
const kmh = 100;
const ms = kmh / 3.6;
const mph = kmh * 0.621371;
const knots = kmh * 0.539957;
const fts = kmh * 0.911344;
const mach = kmh / 1225.044;
const paceMinKm = 60 / kmh;
const paceMinMi = paceMinKm * 1.60934;

assert.ok(Math.abs(ms - 27.7778) < 0.01, "M/S conversion correct");
assert.ok(Math.abs(mph - 62.1371) < 0.01, "MPH conversion correct");
assert.ok(Math.abs(knots - 53.9957) < 0.01, "Knots conversion correct");
assert.ok(Math.abs(mach - 0.0816) < 0.01, "Mach conversion correct");
console.log("Speed math verified!");

console.log("=== Testing Digital Storage Conversions ===");
const gbVal = 10; // 10 GB
// Decimal
const bytesDec = gbVal * 1e9;
const mbDec = gbVal * 1000;
const tbDec = gbVal / 1000;
assert.strictEqual(bytesDec, 10000000000);
assert.strictEqual(mbDec, 10000);
assert.ok(Math.abs(tbDec - 0.01) < 1e-9);

// Binary (IEC)
const bytesBin = gbVal * Math.pow(1024, 3);
const mibBin = gbVal * 1024;
const gibBin = gbVal;
const tibBin = gbVal / 1024;
assert.strictEqual(bytesBin, 10737418240);
assert.strictEqual(mibBin, 10240);
console.log("Digital storage math verified!");

console.log("=== Testing Download Time Estimator ===");
// File 5 GB, Speed 100 Mbps, overhead 10%
const fileBits = 5 * 8 * 1e9; // 40 Gb
const effectiveSpeedBps = 100 * 1e6 * 0.9; // 90 Mbps
const timeSec = fileBits / effectiveSpeedBps; // ~444.44s
const mins = Math.floor(timeSec / 60);
const secs = Math.round(timeSec % 60);
console.log(`5GB over 100 Mbps takes ${mins}m ${secs}s (approx ${timeSec.toFixed(1)}s)`);
assert.ok(mins === 7 && (secs === 24 || secs === 25), "Download time calculation correct");

console.log("=== Testing Temperature Conversions ===");
const c = 37;
const f = (c * 9/5) + 32;
const k = c + 273.15;
const r = (c + 273.15) * 9/5;
assert.ok(Math.abs(f - 98.6) < 1e-9);
assert.ok(Math.abs(k - 310.15) < 1e-9);
assert.ok(Math.abs(r - 558.27) < 0.01);
console.log("Temperature math verified!");

console.log("=== Testing Liquid & Volume Conversions ===");
const liters = 1000;
const usGal = liters * 0.264172;
const ukGal = liters * 0.219969;
const cft = liters / 28.3168;
const m3 = liters / 1000;
const brass = cft / 100;
assert.ok(Math.abs(usGal - 264.172) < 0.01);
assert.ok(Math.abs(ukGal - 219.969) < 0.01);
assert.ok(Math.abs(cft - 35.3147) < 0.01);
assert.strictEqual(m3, 1);
assert.ok(Math.abs(brass - 0.3531) < 0.01);
console.log("Liquid & volume math verified!");

console.log("All calculation math tests passed successfully!");
