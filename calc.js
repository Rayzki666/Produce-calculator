/* Produce Calc NZ — pure calculation functions.
   Loaded in the browser as window.Calc, and require()-able from Node for tests. */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.Calc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var GST = 1.15; // NZ GST 15%

  /* ---- Module 1: Pricing & Margin ---- */

  // GP% = (sell − cost) / sell × 100; markup% = (sell − cost) / cost × 100
  function gpFromCostSell(cost, sell) {
    return {
      gp: sell !== 0 ? (sell - cost) / sell * 100 : NaN,
      markup: cost !== 0 ? (sell - cost) / cost * 100 : NaN,
      margin: sell - cost,
    };
  }

  function sellFromCostGp(cost, gpPct) {
    return gpPct < 100 ? cost / (1 - gpPct / 100) : NaN;
  }

  function costFromSellGp(sell, gpPct) {
    return sell * (1 - gpPct / 100);
  }

  function gstAdd(excl) {
    var incl = excl * GST;
    return { excl: excl, incl: incl, gst: incl - excl };
  }

  function gstRemove(incl) {
    var excl = incl / GST;
    return { excl: excl, incl: incl, gst: incl - excl };
  }

  // Retail (incl GST) + retailer GP% → max supplier sell price
  function maxSellFromRetail(retailIncl, gpPct) {
    var retailExGST = retailIncl / GST;
    return { retailExGST: retailExGST, maxSell: retailExGST * (1 - gpPct / 100) };
  }

  // Supplier sell price + retailer GP% → retail the retailer would set
  function retailFromSell(sell, gpPct) {
    if (gpPct >= 100) return { retailExGST: NaN, retailIncl: NaN };
    var retailExGST = sell / (1 - gpPct / 100);
    return { retailExGST: retailExGST, retailIncl: retailExGST * GST };
  }

  /* ---- Module 2: Unit Conversion ---- */

  // One known price (basis: 'carton'|'kg'|'unit') → the other two
  function cartonPrices(weightKg, units, price, basis) {
    var carton = NaN, kg = NaN, unit = NaN;
    if (basis === 'carton') {
      carton = price;
      if (weightKg > 0) kg = price / weightKg;
      if (units > 0) unit = price / units;
    } else if (basis === 'kg') {
      kg = price;
      if (weightKg > 0) {
        carton = price * weightKg;
        if (units > 0) unit = carton / units;
      }
    } else if (basis === 'unit') {
      unit = price;
      if (units > 0) {
        carton = price * units;
        if (weightKg > 0) kg = carton / weightKg;
      }
    }
    return { carton: carton, kg: kg, unit: unit };
  }

  function countSize(trayKg, count, trayPrice) {
    return {
      gramsPerFruit: count > 0 ? trayKg * 1000 / count : NaN,
      costPerFruit: count > 0 && isFinite(trayPrice) ? trayPrice / count : NaN,
    };
  }

  function pallet(opts) {
    var cartons = opts.ti * opts.hi;
    var out = {
      cartonsPerPallet: cartons,
      kgPerPallet: isFinite(opts.cartonKg) ? cartons * opts.cartonKg : NaN,
      valuePerPallet: isFinite(opts.pricePerCarton) ? cartons * opts.pricePerCarton : NaN,
    };
    if (isFinite(opts.palletsPerTruck) && opts.palletsPerTruck > 0) {
      out.cartonsPerTruck = cartons * opts.palletsPerTruck;
      out.kgPerTruck = out.kgPerPallet * opts.palletsPerTruck;
      out.valuePerTruck = out.valuePerPallet * opts.palletsPerTruck;
    }
    return out;
  }

  /* ---- Module 3: Promo & Negotiation ---- */

  function promoFunding(opts) {
    var retailExGST = opts.promoRetail / GST;
    var requiredSell = retailExGST * (1 - opts.retailerGp / 100);
    var funding = opts.normalSell - requiredSell;
    var out = {
      retailExGST: retailExGST,
      requiredSell: requiredSell,
      fundingPerUnit: funding,
      noFundingNeeded: funding <= 0,
    };
    if (isFinite(opts.perCarton) && opts.perCarton > 0) out.fundingPerCarton = funding * opts.perCarton;
    if (isFinite(opts.volume) && opts.volume > 0) out.totalFunding = funding * opts.volume;
    if (isFinite(opts.cost) && requiredSell > 0) out.fundedGp = (requiredSell - opts.cost) / requiredSell * 100;
    return out;
  }

  function markdownVsDump(opts) {
    var dumpCost = isFinite(opts.dumpCost) ? opts.dumpCost : 0;
    var stockCost = opts.qty * opts.cost;
    var sold = opts.qty * opts.sellThroughPct / 100;
    var unsold = opts.qty - sold;
    var revenue = sold * opts.markdownPrice;
    var dumpOnUnsold = unsold * dumpCost;
    var markdownLoss = stockCost - revenue + dumpOnUnsold;
    var dumpLoss = stockCost + opts.qty * dumpCost;
    return {
      stockCost: stockCost,
      sold: sold,
      unsold: unsold,
      revenue: revenue,
      dumpOnUnsold: dumpOnUnsold,
      markdownLoss: markdownLoss,
      dumpLoss: dumpLoss,
      winner: markdownLoss <= dumpLoss ? 'markdown' : 'dump',
      difference: Math.abs(markdownLoss - dumpLoss),
    };
  }

  return {
    GST: GST,
    gpFromCostSell: gpFromCostSell,
    sellFromCostGp: sellFromCostGp,
    costFromSellGp: costFromSellGp,
    gstAdd: gstAdd,
    gstRemove: gstRemove,
    maxSellFromRetail: maxSellFromRetail,
    retailFromSell: retailFromSell,
    cartonPrices: cartonPrices,
    countSize: countSize,
    pallet: pallet,
    promoFunding: promoFunding,
    markdownVsDump: markdownVsDump,
  };
});
