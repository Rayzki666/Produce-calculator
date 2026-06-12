/* Verifies calc.js against the worked examples in the project brief.
   Run: node test.js */
'use strict';
const assert = require('assert');
const C = require('./calc.js');

const r2 = (n) => Math.round(n * 100) / 100;
const r1 = (n) => Math.round(n * 10) / 10;
let passed = 0;
const check = (name, actual, expected) => {
  assert.strictEqual(actual, expected, `${name}: expected ${expected}, got ${actual}`);
  passed++;
};

// 1. GP%: cost $10, sell $14 → GP = 28.6%, markup = 40%
{
  const g = C.gpFromCostSell(10, 14);
  check('GP%', r1(g.gp), 28.6);
  check('markup%', r1(g.markup), 40);
  // bidirectional round-trips
  check('sell from cost+GP', r2(C.sellFromCostGp(10, g.gp)), 14);
  check('cost from sell+GP', r2(C.costFromSellGp(14, g.gp)), 10);
}

// 2. GST: $23 incl → $20 excl, GST $3
{
  const g = C.gstRemove(23);
  check('GST excl', r2(g.excl), 20);
  check('GST component', r2(g.gst), 3);
  const a = C.gstAdd(20);
  check('GST incl', r2(a.incl), 23);
}

// 3. Retailer: retail $4.99 incl, GP 30% → retailExGST $4.34 → max sell $3.04
{
  const r = C.maxSellFromRetail(4.99, 30);
  check('retail ex GST', r2(r.retailExGST), 4.34);
  check('max sell price', r2(r.maxSell), 3.04);
  // reverse: that sell price should give back ≈ the retail
  const rev = C.retailFromSell(r.maxSell, 30);
  check('reverse retail', r2(rev.retailIncl), 4.99);
}

// 4. Carton: 12kg at $30/carton → $2.50/kg; 7 units → $4.29/unit
{
  const c = C.cartonPrices(12, 7, 30, 'carton');
  check('$/kg', r2(c.kg), 2.5);
  check('$/unit', r2(c.unit), 4.29);
  const fromKg = C.cartonPrices(12, 7, 2.5, 'kg');
  check('$/carton from $/kg', r2(fromKg.carton), 30);
}

// 5. Count: 5.5kg tray, count 24 → 229g/fruit; $28/tray → $1.17/fruit
{
  const s = C.countSize(5.5, 24, 28);
  check('g/fruit', Math.round(s.gramsPerFruit), 229);
  check('$/fruit', r2(s.costPerFruit), 1.17);
}

// 6. Pallet: TI 10 × HI 8 = 80 cartons; 12kg → 960kg/pallet
{
  const p = C.pallet({ ti: 10, hi: 8, cartonKg: 12, palletsPerTruck: 24, pricePerCarton: 30 });
  check('cartons/pallet', p.cartonsPerPallet, 80);
  check('kg/pallet', p.kgPerPallet, 960);
  check('cartons/truck', p.cartonsPerTruck, 1920);
  check('kg/truck', p.kgPerTruck, 23040);
  check('value/pallet', p.valuePerPallet, 2400);
}

// 7. Promo: retail $3.99 incl, GP 28%, normal sell $2.80, 12 units/carton
//    → retailExGST $3.47 → required sell $2.50 → funding $0.30/unit = $3.62/carton
{
  const f = C.promoFunding({ promoRetail: 3.99, retailerGp: 28, normalSell: 2.8, perCarton: 12, volume: 1000, cost: 2.0 });
  check('promo retail ex GST', r2(f.retailExGST), 3.47);
  check('required sell', r2(f.requiredSell), 2.5);
  check('funding/unit', r2(f.fundingPerUnit), 0.3);
  check('funding/carton', r2(f.fundingPerCarton), 3.62);
  check('total funding', r2(f.totalFunding), 301.91);
  check('no funding flag', f.noFundingNeeded, false);
  // edge case: normal sell below required sell → no funding needed
  const none = C.promoFunding({ promoRetail: 3.99, retailerGp: 28, normalSell: 2.4 });
  check('no funding needed', none.noFundingNeeded, true);
}

// 8. Markdown vs dump: 100 units, cost $2, markdown $1.50 @ 70%, dump $0.20
//    → markdown loss $101 (incl $6 dump on 30 unsold); dump loss $220 → markdown by $119
{
  const m = C.markdownVsDump({ cost: 2, qty: 100, markdownPrice: 1.5, sellThroughPct: 70, dumpCost: 0.2 });
  check('revenue', r2(m.revenue), 105);
  check('dump on unsold', r2(m.dumpOnUnsold), 6);
  check('markdown loss', r2(m.markdownLoss), 101);
  check('dump loss', r2(m.dumpLoss), 220);
  check('winner', m.winner, 'markdown');
  check('difference', r2(m.difference), 119);
}

console.log(`All ${passed} checks passed ✓`);
