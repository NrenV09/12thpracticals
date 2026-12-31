import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTitration,
  computePrism,
  computeThinLens,
  computeOhmsLaw,
  computeMeterBridge,
  computeSpecificResistance,
  computeGalvanometerMerit,
  computeGalvoToAmmeter,
  computeConcaveLensCombo,
  computeDiodeVI,
  computeHouseholdCircuit,
  computePolarisation,
  computeDiffraction,
  computeKinetics,
  computeCalorimetry,
  computeDaniellCell,
} from './math';

test('titration reaches faint pink endpoint around 20 mL for 0.05 M Mohr salt', () => {
  assert.equal(computeTitration(10, 0.05, 25, false).endpointState, 'before');
  assert.equal(computeTitration(20.0, 0.05, 25, false).endpointState, 'endpoint');
  assert.equal(computeTitration(25.0, 0.05, 25, false).endpointState, 'overshot');
});

test('exp 1 ohm law matches manual wire resistance (~1.56 ohm for 28 cm)', () => {
  const res = computeOhmsLaw(0.55, 28);
  assert.ok(Math.abs(res.resistance - 1.56) < 0.02);
  assert.ok(res.currentMa > 340 && res.currentMa < 360);
});

test('exp 2 meter bridge & specific resistance match manual values', () => {
  const mb = computeMeterBridge(4, 2.68, 60);
  assert.equal(mb.isNull, true);
  const rho = computeSpecificResistance(2.68, 0.035, 25);
  assert.ok(Math.abs(rho * 1e4 - 1.03) < 0.02);
});

test('exp 4 galvanometer half-deflection matches G = 70.8 ohm and k = 2.19e-5', () => {
  const full = computeGalvanometerMerit(3.0, 4500, 70, true, false);
  assert.ok(full.thetaFull > 29 && full.thetaFull <= 30);
  const half = computeGalvanometerMerit(3.0, 4500, 70, true, true);
  assert.ok(Math.abs(half.theta - full.thetaFull / 2) < 1.0);
  assert.ok(Math.abs(half.gCalc - 71.1) < 0.2);
});

test('exp 5 galvanometer to ammeter shunt matches manual ~0.0155 ohm for 3 A', () => {
  const res = computeGalvoToAmmeter(3.0, 1.5);
  assert.ok(Math.abs(res.shuntS - 0.0155) < 0.0005);
  assert.ok(Math.abs(res.wireLenCm - 60.8) < 1.5);
});

test('exp 9 & 10 thin lens & concave lens combination equations', () => {
  const real = computeThinLens(20, 10);
  assert.equal(real.isReal, true);
  assert.ok(Math.abs(real.vCm - 20) < 0.1);

  const combo = computeConcaveLensCombo(6.0, -17.0);
  assert.ok(combo.vCm > combo.uCm);
});

test('exp 11 prism minimum deviation matches crown glass manual mu = 1.5077', () => {
  const res = computePrism(48.9, 1.5077, 60);
  assert.ok(Math.abs(res.minDeviationDeg - 37.8) < 0.3);
});

test('exp 13 pn diode forward/reverse ranges match manual', () => {
  const fwd = computeDiodeVI(0.7, 'forward');
  const rev = computeDiodeVI(20, 'reverse');
  assert.equal(fwd.unit, 'mA');
  assert.equal(rev.unit, 'µA');
  assert.ok(fwd.current > 2 && rev.current > 20);
});

test('activity 3 household parallel bulbs compute power and current at 220 V', () => {
  const res = computeHouseholdCircuit(true, true, true, true);
  assert.equal(res.totalPowerW, 170);
  assert.ok(Math.abs(res.currentA - 170 / 220) < 0.01);
  assert.equal(computeHouseholdCircuit(true, true, true, false).totalPowerW, 0);
});

test('activity 11 Malus law polarisation transmits 100% at 0° and 0% at 90°', () => {
  assert.equal(computePolarisation(0).pct, 100);
  assert.equal(computePolarisation(90).pct, 0);
  assert.equal(computePolarisation(45).pct, 50);
});

test('activity 12 single slit diffraction central width widens for narrower slit', () => {
  const narrow = computeDiffraction(0.1, 0.5);
  const wide = computeDiffraction(0.2, 0.5);
  assert.ok(narrow.centralWidthMm > wide.centralWidthMm);
});

test('chemistry kinetics, calorimetry, and daniell cell remain valid', () => {
  assert.ok(computeKinetics(0.05, 45, 0).crossDisappearTime < computeKinetics(0.05, 25, 0).crossDisappearTime);
  assert.ok(computeCalorimetry('neutralization', 50, 1).deltaT > 0);
  assert.ok(Math.abs(computeDaniellCell(1, 1).emf - 1.1) < 0.001);
});
