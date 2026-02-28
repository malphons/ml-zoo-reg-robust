/* ============================================================
   Theil-Sen Estimator — Data & Configuration
   Linear data with outliers, Theil-Sen median slope fit,
   pairwise slope distribution.
   ============================================================ */
(function () {
    'use strict';

    var seed = 63;
    function pseudoRandom() {
        seed = (seed * 16807 + 0) % 2147483647;
        return (seed - 1) / 2147483646;
    }

    var trueSlope = 1.6;
    var trueIntercept = 3.0;
    var points = [];
    var n = 25;

    // Generate inlier points
    for (var i = 0; i < n; i++) {
        var x = 0.5 + (i / n) * 9;
        var noise = (pseudoRandom() - 0.5) * 3;
        var y = trueSlope * x + trueIntercept + noise;
        points.push({
            x: Math.round(x * 100) / 100,
            y: Math.round(y * 100) / 100,
            outlier: false,
            color: '#58a6ff'
        });
    }

    // Inject 4 outliers
    var outlierIndices = [4, 10, 17, 23];
    for (var oi = 0; oi < outlierIndices.length; oi++) {
        var idx = outlierIndices[oi];
        var shift = (pseudoRandom() > 0.5 ? 1 : -1) * (9 + pseudoRandom() * 7);
        points[idx].y = Math.round((trueSlope * points[idx].x + trueIntercept + shift) * 100) / 100;
        points[idx].outlier = true;
        points[idx].color = '#f85149';
    }

    // OLS fit (for comparison)
    var sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (var j = 0; j < points.length; j++) {
        sumX += points[j].x; sumY += points[j].y;
        sumXY += points[j].x * points[j].y;
        sumXX += points[j].x * points[j].x;
    }
    var olsSlope = (points.length * sumXY - sumX * sumY) / (points.length * sumXX - sumX * sumX);
    var olsIntercept = (sumY - olsSlope * sumX) / points.length;

    // Theil-Sen: compute all pairwise slopes
    var pairwiseSlopes = [];
    var pairwiseLines = []; // Store sample of line segments for visualization
    for (var a = 0; a < points.length; a++) {
        for (var b = a + 1; b < points.length; b++) {
            var dx = points[b].x - points[a].x;
            if (Math.abs(dx) < 1e-9) continue;
            var s = (points[b].y - points[a].y) / dx;
            pairwiseSlopes.push(s);
            // Store a subset for visualization (every 5th pair, up to 30)
            if (pairwiseLines.length < 30 && (a + b) % 5 === 0) {
                pairwiseLines.push({
                    slope: Math.round(s * 1000) / 1000,
                    intercept: Math.round((points[a].y - s * points[a].x) * 1000) / 1000,
                    i: a,
                    j: b
                });
            }
        }
    }

    // Sort and take median
    pairwiseSlopes.sort(function (a, b) { return a - b; });
    var medianIdx = Math.floor(pairwiseSlopes.length / 2);
    var tsSlope = pairwiseSlopes.length % 2 === 0
        ? (pairwiseSlopes[medianIdx - 1] + pairwiseSlopes[medianIdx]) / 2
        : pairwiseSlopes[medianIdx];

    // Intercept: median of (y_i - slope * x_i)
    var intercepts = [];
    for (var c = 0; c < points.length; c++) {
        intercepts.push(points[c].y - tsSlope * points[c].x);
    }
    intercepts.sort(function (a, b) { return a - b; });
    var medianIntIdx = Math.floor(intercepts.length / 2);
    var tsIntercept = intercepts.length % 2 === 0
        ? (intercepts[medianIntIdx - 1] + intercepts[medianIntIdx]) / 2
        : intercepts[medianIntIdx];

    tsSlope = Math.round(tsSlope * 1000) / 1000;
    tsIntercept = Math.round(tsIntercept * 1000) / 1000;

    // Residual statistics for Theil-Sen fit
    var sse = 0;
    var meanY = sumY / points.length;
    var sst = 0;
    for (var m = 0; m < points.length; m++) {
        var r = points[m].y - (tsSlope * points[m].x + tsIntercept);
        sse += r * r;
        sst += Math.pow(points[m].y - meanY, 2);
    }
    var rmse = Math.sqrt(sse / points.length);
    var rSquared = 1 - sse / sst;

    // Slope distribution for histogram (binned)
    var slopeMin = pairwiseSlopes[0];
    var slopeMax = pairwiseSlopes[pairwiseSlopes.length - 1];
    var numBins = 20;
    var binWidth = (slopeMax - slopeMin) / numBins;
    var slopeHistogram = [];
    for (var bi = 0; bi < numBins; bi++) {
        var binLow = slopeMin + bi * binWidth;
        var binHigh = binLow + binWidth;
        var count = 0;
        for (var si = 0; si < pairwiseSlopes.length; si++) {
            if (pairwiseSlopes[si] >= binLow && pairwiseSlopes[si] < binHigh) count++;
        }
        slopeHistogram.push({
            low: Math.round(binLow * 100) / 100,
            high: Math.round(binHigh * 100) / 100,
            count: count
        });
    }

    window.MLZoo = window.MLZoo || {};
    window.MLZoo.modelData = {
        config: {
            width: 800,
            height: 380,
            xDomain: [0, 10],
            yDomain: [-5, 28],
            accentColor: '#f0883e',
            xLabel: 'Feature (x)',
            yLabel: 'Target (y)'
        },
        points: points,
        params: {
            slope: tsSlope,
            intercept: tsIntercept
        },
        olsParams: {
            slope: Math.round(olsSlope * 1000) / 1000,
            intercept: Math.round(olsIntercept * 1000) / 1000
        },
        pairwiseLines: pairwiseLines,
        pairwiseSlopes: pairwiseSlopes,
        slopeHistogram: slopeHistogram,
        stats: {
            n: points.length,
            numPairs: pairwiseSlopes.length,
            rmse: Math.round(rmse * 1000) / 1000,
            rSquared: Math.round(rSquared * 1000) / 1000,
            trueSlope: trueSlope,
            trueIntercept: trueIntercept,
            medianSlope: tsSlope,
            numOutliers: outlierIndices.length
        },
        predict: function (x) {
            return this.params.slope * x + this.params.intercept;
        }
    };
})();
