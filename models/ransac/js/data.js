/* ============================================================
   RANSAC Regression — Data & Configuration
   Linear data with ~5 gross outliers, RANSAC fit, iteration history.
   ============================================================ */
(function () {
    'use strict';

    var seed = 91;
    function pseudoRandom() {
        seed = (seed * 16807 + 0) % 2147483647;
        return (seed - 1) / 2147483646;
    }

    var trueSlope = 2.0;
    var trueIntercept = 1.5;
    var points = [];
    var n = 30;

    // Generate inlier points
    for (var i = 0; i < n; i++) {
        var x = 0.5 + (i / n) * 9;
        var noise = (pseudoRandom() - 0.5) * 2.5;
        var y = trueSlope * x + trueIntercept + noise;
        points.push({
            x: Math.round(x * 100) / 100,
            y: Math.round(y * 100) / 100,
            outlier: false,
            color: '#58a6ff'
        });
    }

    // Inject 5 gross outliers
    var outlierIndices = [3, 9, 15, 22, 27];
    for (var oi = 0; oi < outlierIndices.length; oi++) {
        var idx = outlierIndices[oi];
        var shift = (pseudoRandom() > 0.5 ? 1 : -1) * (10 + pseudoRandom() * 8);
        points[idx].y = Math.round((trueSlope * points[idx].x + trueIntercept + shift) * 100) / 100;
        points[idx].outlier = true;
        points[idx].color = '#f85149';
    }

    // Simple RANSAC implementation
    function ransacFit(pts, residualThreshold, maxIter) {
        residualThreshold = residualThreshold || 2.5;
        maxIter = maxIter || 100;

        var bestSlope = 0, bestIntercept = 0, bestInlierCount = 0;
        var bestInlierMask = [];
        var iterHistory = [];

        // Seeded random for reproducibility
        var rSeed = 42;
        function rng() {
            rSeed = (rSeed * 16807 + 0) % 2147483647;
            return (rSeed - 1) / 2147483646;
        }

        for (var iter = 0; iter < maxIter; iter++) {
            // Random sample of 2 points
            var i1 = Math.floor(rng() * pts.length);
            var i2 = Math.floor(rng() * pts.length);
            while (i2 === i1) i2 = Math.floor(rng() * pts.length);

            var p1 = pts[i1], p2 = pts[i2];
            if (Math.abs(p2.x - p1.x) < 1e-9) continue;

            // Fit line through two points
            var s = (p2.y - p1.y) / (p2.x - p1.x);
            var ic = p1.y - s * p1.x;

            // Count inliers
            var inlierMask = [];
            var inlierCount = 0;
            for (var k = 0; k < pts.length; k++) {
                var resid = Math.abs(pts[k].y - (s * pts[k].x + ic));
                if (resid < residualThreshold) {
                    inlierMask.push(true);
                    inlierCount++;
                } else {
                    inlierMask.push(false);
                }
            }

            // Record iteration (keep first 20 for animation)
            if (iter < 20) {
                iterHistory.push({
                    slope: Math.round(s * 1000) / 1000,
                    intercept: Math.round(ic * 1000) / 1000,
                    inlierCount: inlierCount,
                    inlierMask: inlierMask.slice()
                });
            }

            if (inlierCount > bestInlierCount) {
                bestInlierCount = inlierCount;
                bestSlope = s;
                bestIntercept = ic;
                bestInlierMask = inlierMask.slice();
            }
        }

        // Refit using all inliers
        var sX = 0, sY = 0, sXY = 0, sXX = 0, cnt = 0;
        for (var m = 0; m < pts.length; m++) {
            if (bestInlierMask[m]) {
                sX += pts[m].x; sY += pts[m].y;
                sXY += pts[m].x * pts[m].y;
                sXX += pts[m].x * pts[m].x;
                cnt++;
            }
        }
        if (cnt > 1) {
            bestSlope = (cnt * sXY - sX * sY) / (cnt * sXX - sX * sX);
            bestIntercept = (sY - bestSlope * sX) / cnt;
        }

        return {
            slope: Math.round(bestSlope * 1000) / 1000,
            intercept: Math.round(bestIntercept * 1000) / 1000,
            inlierMask: bestInlierMask,
            inlierCount: bestInlierCount,
            iterHistory: iterHistory
        };
    }

    var defaultThreshold = 2.5;
    var result = ransacFit(points, defaultThreshold, 100);

    // Statistics
    var inliers = points.filter(function (d, i) { return result.inlierMask[i]; });
    var sse = 0, meanY = 0;
    for (var j = 0; j < inliers.length; j++) meanY += inliers[j].y;
    meanY /= inliers.length;
    var sst = 0;
    for (var k = 0; k < inliers.length; k++) {
        var r = inliers[k].y - (result.slope * inliers[k].x + result.intercept);
        sse += r * r;
        sst += Math.pow(inliers[k].y - meanY, 2);
    }
    var rmse = Math.sqrt(sse / inliers.length);
    var rSquared = 1 - sse / sst;

    window.MLZoo = window.MLZoo || {};
    window.MLZoo.modelData = {
        config: {
            width: 800,
            height: 380,
            xDomain: [0, 10],
            yDomain: [-10, 30],
            accentColor: '#f0883e',
            xLabel: 'Feature (x)',
            yLabel: 'Target (y)'
        },
        points: points,
        params: {
            slope: result.slope,
            intercept: result.intercept
        },
        inlierMask: result.inlierMask,
        iterHistory: result.iterHistory,
        stats: {
            n: points.length,
            inlierCount: result.inlierCount,
            numOutliers: outlierIndices.length,
            rmse: Math.round(rmse * 1000) / 1000,
            rSquared: Math.round(rSquared * 1000) / 1000,
            trueSlope: trueSlope,
            trueIntercept: trueIntercept,
            threshold: defaultThreshold
        },
        ransacFit: ransacFit,
        predict: function (x) {
            return this.params.slope * x + this.params.intercept;
        }
    };
})();
