/* ============================================================
   ML Zoo — Shared Scatter + Line Diagram for Robust Regression
   Reusable D3 visualization with outlier highlighting, inlier
   subset display, and residual drawing for robust models.
   ============================================================ */
(function () {
    'use strict';

    var svg, g, width, height, xScale, yScale, zoom;
    var config = {};
    var margin = { top: 20, right: 30, bottom: 45, left: 55 };

    /* ---------- init ---------- */

    function init(containerSelector, cfg) {
        config = cfg || {};
        var container = document.querySelector(containerSelector);
        if (!container) return;

        width  = config.width  || container.clientWidth || 800;
        height = config.height || 380;

        svg = d3.select(containerSelector)
            .append('svg')
            .attr('viewBox', '0 0 ' + width + ' ' + height)
            .attr('preserveAspectRatio', 'xMidYMid meet')
            .style('width', '100%')
            .style('max-height', height + 'px');

        // Clip path
        svg.append('defs')
            .append('clipPath')
            .attr('id', 'plot-clip')
            .append('rect')
            .attr('x', margin.left)
            .attr('y', margin.top)
            .attr('width', width - margin.left - margin.right)
            .attr('height', height - margin.top - margin.bottom);

        g = svg.append('g').attr('clip-path', 'url(#plot-clip)');

        var xDomain = config.xDomain || [0, 10];
        var yDomain = config.yDomain || [0, 10];

        xScale = d3.scaleLinear().domain(xDomain).range([margin.left, width - margin.right]);
        yScale = d3.scaleLinear().domain(yDomain).range([height - margin.bottom, margin.top]);

        // Grid lines
        var xGrid = svg.append('g')
            .attr('transform', 'translate(0,' + (height - margin.bottom) + ')')
            .call(d3.axisBottom(xScale).ticks(8).tickSize(-(height - margin.top - margin.bottom)).tickFormat(''))
            .attr('opacity', 0.08);
        xGrid.select('.domain').remove();

        var yGrid = svg.append('g')
            .attr('transform', 'translate(' + margin.left + ',0)')
            .call(d3.axisLeft(yScale).ticks(6).tickSize(-(width - margin.left - margin.right)).tickFormat(''))
            .attr('opacity', 0.08);
        yGrid.select('.domain').remove();

        // Axes
        var axisColor = getComputedStyle(document.documentElement).getPropertyValue('--text-muted') || '#6e7681';

        svg.append('g')
            .attr('class', 'x-axis')
            .attr('transform', 'translate(0,' + (height - margin.bottom) + ')')
            .call(d3.axisBottom(xScale).ticks(8))
            .selectAll('text,line,path')
            .attr('stroke', axisColor).attr('fill', axisColor);

        svg.append('g')
            .attr('class', 'y-axis')
            .attr('transform', 'translate(' + margin.left + ',0)')
            .call(d3.axisLeft(yScale).ticks(6))
            .selectAll('text,line,path')
            .attr('stroke', axisColor).attr('fill', axisColor);

        // Axis labels
        if (config.xLabel) {
            svg.append('text')
                .attr('x', width / 2).attr('y', height - 5)
                .attr('text-anchor', 'middle')
                .attr('fill', axisColor).attr('font-size', '12px')
                .text(config.xLabel);
        }
        if (config.yLabel) {
            svg.append('text')
                .attr('x', -height / 2).attr('y', 15)
                .attr('transform', 'rotate(-90)')
                .attr('text-anchor', 'middle')
                .attr('fill', axisColor).attr('font-size', '12px')
                .text(config.yLabel);
        }

        // Zoom
        zoom = d3.zoom()
            .scaleExtent([0.5, 5])
            .on('zoom', function (event) {
                g.attr('transform', event.transform);
            });
        svg.call(zoom);
    }

    /* ---------- Draw data points ---------- */

    function drawPoints(points, opts) {
        opts = opts || {};
        var color = opts.color || config.accentColor || '#f0883e';
        var radius = opts.radius || 5;

        g.selectAll('.data-point').remove();

        var pts = g.selectAll('.data-point')
            .data(points)
            .enter()
            .append('circle')
            .attr('class', 'data-point')
            .attr('cx', function (d) { return xScale(d.x); })
            .attr('cy', function (d) { return yScale(d.y); })
            .attr('r', 0)
            .attr('fill', function (d) { return d.color || color; })
            .attr('opacity', 0.75)
            .attr('stroke', function (d) { return d.color || color; })
            .attr('stroke-width', 1.5);

        // Animate in
        pts.transition()
            .duration(400)
            .delay(function (d, i) { return i * 30; })
            .attr('r', radius);

        // Tooltip
        pts.on('mouseover', function (event, d) {
                d3.select(this).attr('r', radius + 3).attr('opacity', 1);
                showTooltip(event, d);
            })
            .on('mouseout', function () {
                d3.select(this).attr('r', radius).attr('opacity', 0.75);
                hideTooltip();
            });
    }

    /* ---------- Draw fitted line ---------- */

    function drawFitLine(slope, intercept, opts) {
        opts = opts || {};
        var cssClass = opts.cssClass || 'fit-line';
        g.selectAll('.' + cssClass).remove();

        var xd = config.xDomain || [0, 10];
        var x1 = xd[0], x2 = xd[1];
        var y1 = slope * x1 + intercept;
        var y2 = slope * x2 + intercept;

        var line = g.append('line')
            .attr('class', cssClass)
            .attr('x1', xScale(x1)).attr('y1', yScale(y1))
            .attr('x2', xScale(x1)).attr('y2', yScale(y1))
            .attr('stroke', opts.color || config.accentColor || '#f0883e')
            .attr('stroke-width', opts.width || 2.5)
            .attr('stroke-dasharray', opts.dash || 'none')
            .attr('opacity', 0);

        line.transition()
            .duration(600)
            .attr('x2', xScale(x2)).attr('y2', yScale(y2))
            .attr('opacity', opts.opacity || 0.85);
    }

    /* ---------- Draw outlier highlights ---------- */

    function drawOutlierHighlight(points) {
        g.selectAll('.outlier-ring').remove();

        var outliers = points.filter(function (d) { return d.outlier; });

        g.selectAll('.outlier-ring')
            .data(outliers)
            .enter()
            .append('circle')
            .attr('class', 'outlier-ring')
            .attr('cx', function (d) { return xScale(d.x); })
            .attr('cy', function (d) { return yScale(d.y); })
            .attr('r', 0)
            .attr('fill', 'none')
            .attr('stroke', '#f85149')
            .attr('stroke-width', 2)
            .attr('opacity', 0.9)
            .transition()
            .duration(500)
            .attr('r', 12);
    }

    /* ---------- Draw inlier subset highlight ---------- */

    function drawInlierSubset(points, inlierMask) {
        g.selectAll('.inlier-ring').remove();

        var inliers = points.filter(function (d, i) { return inlierMask[i]; });

        g.selectAll('.inlier-ring')
            .data(inliers)
            .enter()
            .append('circle')
            .attr('class', 'inlier-ring')
            .attr('cx', function (d) { return xScale(d.x); })
            .attr('cy', function (d) { return yScale(d.y); })
            .attr('r', 0)
            .attr('fill', 'none')
            .attr('stroke', '#58a6ff')
            .attr('stroke-width', 2)
            .attr('stroke-dasharray', '3 2')
            .attr('opacity', 0.8)
            .transition()
            .duration(400)
            .attr('r', 10);
    }

    /* ---------- Draw residual lines ---------- */

    function drawResiduals(points, predictFn, opts) {
        opts = opts || {};
        g.selectAll('.residual-line').remove();

        g.selectAll('.residual-line')
            .data(points)
            .enter()
            .append('line')
            .attr('class', 'residual-line')
            .attr('x1', function (d) { return xScale(d.x); })
            .attr('y1', function (d) { return yScale(d.y); })
            .attr('x2', function (d) { return xScale(d.x); })
            .attr('y2', function (d) { return yScale(d.y); })
            .attr('stroke', opts.color || '#f85149')
            .attr('stroke-width', 1.2)
            .attr('stroke-dasharray', '4 2')
            .attr('opacity', 0.6)
            .transition()
            .duration(400)
            .delay(function (d, i) { return i * 40; })
            .attr('y2', function (d) { return yScale(predictFn(d.x)); });
    }

    /* ---------- Draw curve ---------- */

    function drawCurve(curvePoints, opts) {
        opts = opts || {};
        g.selectAll('.fit-curve').remove();

        var lineGen = d3.line()
            .x(function (d) { return xScale(d.x); })
            .y(function (d) { return yScale(d.y); })
            .curve(d3.curveBasis);

        var path = g.append('path')
            .attr('class', 'fit-curve')
            .attr('d', lineGen(curvePoints))
            .attr('fill', 'none')
            .attr('stroke', opts.color || config.accentColor || '#f0883e')
            .attr('stroke-width', opts.width || 2.5)
            .attr('opacity', 0);

        var totalLen = path.node().getTotalLength();
        path.attr('stroke-dasharray', totalLen + ' ' + totalLen)
            .attr('stroke-dashoffset', totalLen)
            .attr('opacity', opts.opacity || 0.85)
            .transition()
            .duration(800)
            .attr('stroke-dashoffset', 0);
    }

    /* ---------- Draw confidence band ---------- */

    function drawBand(upper, lower, opts) {
        opts = opts || {};
        g.selectAll('.confidence-band').remove();

        var area = d3.area()
            .x(function (d, i) { return xScale(upper[i].x); })
            .y0(function (d, i) { return yScale(lower[i].y); })
            .y1(function (d) { return yScale(d.y); })
            .curve(d3.curveBasis);

        g.append('path')
            .attr('class', 'confidence-band')
            .attr('d', area(upper))
            .attr('fill', opts.color || config.accentColor || '#f0883e')
            .attr('opacity', 0)
            .transition()
            .duration(500)
            .attr('opacity', opts.opacity || 0.12);
    }

    /* ---------- Tooltip ---------- */

    var tooltipEl = null;

    function showTooltip(event, d) {
        if (!tooltipEl) {
            tooltipEl = document.createElement('div');
            tooltipEl.style.cssText = 'position:fixed;padding:6px 10px;background:rgba(0,0,0,.8);' +
                'color:#fff;font-size:12px;border-radius:4px;pointer-events:none;z-index:999;';
            document.body.appendChild(tooltipEl);
        }
        var label = '(' + d.x.toFixed(2) + ', ' + d.y.toFixed(2) + ')';
        if (d.outlier) label += ' [outlier]';
        tooltipEl.textContent = label;
        tooltipEl.style.left = event.clientX + 12 + 'px';
        tooltipEl.style.top = event.clientY - 28 + 'px';
        tooltipEl.style.display = 'block';
    }

    function hideTooltip() {
        if (tooltipEl) tooltipEl.style.display = 'none';
    }

    /* ---------- Clear & reset ---------- */

    function clear() {
        if (g) g.selectAll('.data-point,.fit-line,.ols-line,.fit-curve,.residual-line,.confidence-band,.outlier-ring,.inlier-ring,.slope-line,.iteration-line').remove();
    }

    function resetZoom() {
        if (svg && zoom) svg.transition().duration(500).call(zoom.transform, d3.zoomIdentity);
    }

    /* ---------- Public API ---------- */

    window.MLZoo = window.MLZoo || {};
    window.MLZoo.diagram = {
        init: init,
        drawPoints: drawPoints,
        drawFitLine: drawFitLine,
        drawOutlierHighlight: drawOutlierHighlight,
        drawInlierSubset: drawInlierSubset,
        drawResiduals: drawResiduals,
        drawCurve: drawCurve,
        drawBand: drawBand,
        clear: clear,
        resetZoom: resetZoom,
        getScales: function () { return { x: xScale, y: yScale }; },
        getGroup: function () { return g; },
        getSvg: function () { return svg; }
    };
})();
