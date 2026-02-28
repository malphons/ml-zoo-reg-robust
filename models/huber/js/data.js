/* ============================================================
   Huber Regression — Data & Configuration
   Linear data with ~4 outliers, OLS vs Huber fit comparison.
   ============================================================ */
(function () {
    'use strict';

    var seed = 77;
    function pseudoRandom() {
        seed = (seed * 16807 + 0) % 2147483647;
        return (seed - 1) / 2147483646;
    }

    var trueSlope = 1.8;
    var trueIntercept = 2.0;
    var points = [];
    var n = 30;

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
    var outlierIndices = [5, 12, 20, 26];
    for (var oi = 0; oi < outlierIndices.length; oi++) {
        var idx = outlierIndices[oi];
        var shift = (pseudoRandom() > 0.5 ? 1 : -1) * (8 + pseudoRandom() * 6);
        points[idx].y = Math.round((trueSlope * points[idx].x + trueIntercept + shift) * 100) / 100;
        points[idx].outlier = true;
        points[idx].color = '#f85149';
    }

    // OLS fit (distorted by outliers)
    var sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (var j = 0; j < points.length; j++) {
        sumX += points[j].x; sumY += points[j].y;
        sumXY += points[j].x * points[j].y;
        sumXX += points[j].x * points[j].x;
    }
    var olsSlope = (points.length * sumXY - sumX * sumY) / (points.length * sumXX - sumX * sumX);
    var olsIntercept = (sumY - olsSlope * sumX) / points.length;

    // Huber fit via IRLS (Iteratively Reweighted Least Squares)
    function huberFit(pts, epsilon) {
        var slope = olsSlope;
        var intercept = olsIntercept;

        for (var iter = 0; iter < 50; iter++) {
            var wSumX = 0, wSumY = 0, wSumXY = 0, wSumXX = 0, wSum = 0;
            for (var k = 0; k < pts.length; k++) {
                var resid = pts[k].y - (slope * pts[k].x + intercept);
                var absR = Math.abs(resid);
                var w = absR <= epsilon ? 1.0 : epsilon / absR;
                wSum += w;
                wSumX += w * pts[k].x;
                wSumY += w * pts[k].y;
                wSumXY += w * pts[k].x * pts[k].y;
                wSumXX += w * pts[k].x * pts[k].x;
            }
            slope = (wSum * wSumXY - wSumX * wSumY) / (wSum * wSumXX - wSumX * wSumX);
            intercept = (wSumY - slope * wSumX) / wSum;
        }
        return { slope: Math.round(slope * 1000) / 1000, intercept: Math.round(intercept * 1000) / 1000 };
    }

    var defaultEpsilon = 1.35;
    var huberParams = huberFit(points, defaultEpsilon);

    // Residual statistics for Huber fit
    var sse = 0;
    var meanY = sumY / points.length;
    var sst = 0;
    for (var m = 0; m < points.length; m++) {
        var r = points[m].y - (huberParams.slope * points[m].x + huberParams.intercept);
        sse += r * r;
        sst += Math.pow(points[m].y - meanY, 2);
    }
    var rmse = Math.sqrt(sse / points.length);
    var rSquared = 1 - sse / sst;

    window.MLZoo = window.MLZoo || {};
    window.MLZoo.modelData = {
        config: {
            width: 800,
            height: 380,
            xDomain: [0, 10],
            yDomain: [-5, 30],
            accentColor: '#f0883e',
            xLabel: 'Feature (x)',
            yLabel: 'Target (y)'
        },
        points: points,
        params: {
            slope: huberParams.slope,
            intercept: huberParams.intercept
        },
        olsParams: {
            slope: Math.round(olsSlope * 1000) / 1000,
            intercept: Math.round(olsIntercept * 1000) / 1000
        },
        stats: {
            n: points.length,
            rmse: Math.round(rmse * 1000) / 1000,
            rSquared: Math.round(rSquared * 1000) / 1000,
            trueSlope: trueSlope,
            trueIntercept: trueIntercept,
            epsilon: defaultEpsilon,
            numOutliers: outlierIndices.length
        },
        huberFit: huberFit,
        predict: function (x) {
            return this.params.slope * x + this.params.intercept;
        }
    };
})();
