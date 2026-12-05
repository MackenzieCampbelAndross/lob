import React, { useMemo, useState } from 'react';
import type { PriceLevel } from '../engine/matchingEngine';

interface DepthChartProps {
  bids: PriceLevel[];
  asks: PriceLevel[];
  midPrice: number | null;
}

export const DepthChart: React.FC<DepthChartProps> = ({ bids, asks, midPrice }) => {
  const [hoverIdx, setHoverIdx] = useState<{ side: 'BID' | 'ASK'; idx: number } | null>(null);

  const chartData = useMemo(() => {
    const bidPoints = [...bids].slice(0, 15).reverse(); // ascending price -> cumulative goes down towards mid
    const askPoints = [...asks].slice(0, 15); // ascending price -> cumulative goes up away from mid

    if (bidPoints.length === 0 && askPoints.length === 0) {
      return null;
    }

    const allPrices = [...bidPoints.map((b) => b.price), ...askPoints.map((a) => a.price)];
    const minPrice = Math.min(...allPrices);
    const maxPrice = Math.max(...allPrices);
    const priceSpan = Math.max(maxPrice - minPrice, 0.01);

    const maxVol = Math.max(
      bidPoints.length > 0 ? bidPoints[0].cumulativeQty : 0,
      askPoints.length > 0 ? askPoints[askPoints.length - 1].cumulativeQty : 0,
      1
    );

    const width = 640;
    const height = 220;
    const padL = 48;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const xOf = (p: number) => padL + ((p - minPrice) / priceSpan) * plotW;
    const yOf = (v: number) => padT + plotH - (v / maxVol) * plotH;

    // Build step-path for bids (from lowest price to highest bid price)
    let bidPath = '';
    let bidArea = '';
    if (bidPoints.length > 0) {
      const pts = bidPoints.map((b) => ({ x: xOf(b.price), y: yOf(b.cumulativeQty), level: b }));
      bidPath = `M ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        bidPath += ` L ${pts[i].x} ${pts[i - 1].y} L ${pts[i].x} ${pts[i].y}`;
      }
      // Drop to zero at best bid
      const last = pts[pts.length - 1];
      bidPath += ` L ${last.x} ${padT + plotH}`;
      bidArea = `${bidPath} L ${pts[0].x} ${padT + plotH} Z`;
    }

    // Build step-path for asks (from best ask to highest ask)
    let askPath = '';
    let askArea = '';
    if (askPoints.length > 0) {
      const pts = askPoints.map((a) => ({ x: xOf(a.price), y: yOf(a.cumulativeQty), level: a }));
      askPath = `M ${pts[0].x} ${padT + plotH} L ${pts[0].x} ${pts[0].y}`;
      for (let i = 1; i < pts.length; i++) {
        askPath += ` L ${pts[i].x} ${pts[i - 1].y} L ${pts[i].x} ${pts[i].y}`;
      }
      const last = pts[pts.length - 1];
      askArea = `${askPath} L ${last.x} ${padT + plotH} Z`;
    }

    const midX = midPrice !== null ? xOf(midPrice) : null;

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      minPrice,
      maxPrice,
      maxVol,
      bidPoints,
      askPoints,
      bidPath,
      bidArea,
      askPath,
      askArea,
      midX,
      xOf,
      yOf,
    };
  }, [bids, asks, midPrice]);

  if (!chartData) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-slate-800/80 bg-[#0d121b] text-xs text-slate-500">
        No order book liquidity to plot
      </div>
    );
  }

  const hoveredLevel =
    hoverIdx?.side === 'BID'
      ? chartData.bidPoints[hoverIdx.idx]
      : hoverIdx?.side === 'ASK'
        ? chartData.askPoints[hoverIdx.idx]
        : null;

  return (
    <div className="relative rounded-lg border border-slate-800/80 bg-[#0d121b] p-3">
      <div className="mb-2 flex items-center justify-between text-xs">
        <div className="flex items-center gap-3">
          <span className="font-semibold tracking-wide text-slate-300 uppercase">
            Cumulative Market Depth
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-emerald-400">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Bids
          </span>
          <span className="flex items-center gap-1.5 text-[11px] text-rose-400">
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            Asks
          </span>
        </div>
        {hoveredLevel && (
          <div className="tabular-nums flex items-center gap-3 rounded bg-slate-900/90 px-2 py-0.5 text-[11px] text-slate-200 ring-1 ring-slate-700/80">
            <span
              className={
                hoverIdx?.side === 'BID' ? 'font-semibold text-emerald-400' : 'font-semibold text-rose-400'
              }
            >
              {hoverIdx?.side}
            </span>
            <span>Px: ${hoveredLevel.price.toFixed(2)}</span>
            <span>Cum Qty: {hoveredLevel.cumulativeQty.toLocaleString()}</span>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${chartData.width} ${chartData.height}`}
        className="h-48 w-full overflow-visible select-none"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="bidGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="askGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#f43f5e" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = chartData.padT + chartData.plotH * (1 - ratio);
          const val = Math.round(chartData.maxVol * ratio);
          return (
            <g key={ratio}>
              <line
                x1={chartData.padL}
                y1={y}
                x2={chartData.width - chartData.padR}
                y2={y}
                stroke="#1e293b"
                strokeDasharray="2 3"
              />
              <text
                x={chartData.padL - 6}
                y={y + 3}
                textAnchor="end"
                className="tabular-nums fill-slate-500 text-[10px]"
              >
                {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
              </text>
            </g>
          );
        })}

        {/* Baseline */}
        <line
          x1={chartData.padL}
          y1={chartData.padT + chartData.plotH}
          x2={chartData.width - chartData.padR}
          y2={chartData.padT + chartData.plotH}
          stroke="#334155"
        />

        {/* Bid & Ask areas */}
        {chartData.bidArea && <path d={chartData.bidArea} fill="url(#bidGrad)" />}
        {chartData.bidPath && (
          <path d={chartData.bidPath} fill="none" stroke="#10b981" strokeWidth="1.75" />
        )}
        {chartData.askArea && <path d={chartData.askArea} fill="url(#askGrad)" />}
        {chartData.askPath && (
          <path d={chartData.askPath} fill="none" stroke="#f43f5e" strokeWidth="1.75" />
        )}

        {/* Mid-price vertical marker */}
        {chartData.midX !== null && (
          <g>
            <line
              x1={chartData.midX}
              y1={chartData.padT}
              x2={chartData.midX}
              y2={chartData.padT + chartData.plotH}
              stroke="#f59e0b"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text
              x={chartData.midX}
              y={chartData.padT - 3}
              textAnchor="middle"
              className="tabular-nums fill-amber-400 text-[10px] font-medium"
            >
              MID ${midPrice?.toFixed(2)}
            </text>
          </g>
        )}

        {/* Interactive hover targets */}
        {chartData.bidPoints.map((b, idx) => {
          const cx = chartData.xOf(b.price);
          const cy = chartData.yOf(b.cumulativeQty);
          const isHovered = hoverIdx?.side === 'BID' && hoverIdx.idx === idx;
          return (
            <g key={`b-${b.price}`}>
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 4.5 : 2.5}
                fill="#10b981"
                className="transition-all duration-100"
              />
              <circle
                cx={cx}
                cy={cy}
                r={12}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx({ side: 'BID', idx })}
              />
            </g>
          );
        })}

        {chartData.askPoints.map((a, idx) => {
          const cx = chartData.xOf(a.price);
          const cy = chartData.yOf(a.cumulativeQty);
          const isHovered = hoverIdx?.side === 'ASK' && hoverIdx.idx === idx;
          return (
            <g key={`a-${a.price}`}>
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 4.5 : 2.5}
                fill="#f43f5e"
                className="transition-all duration-100"
              />
              <circle
                cx={cx}
                cy={cy}
                r={12}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoverIdx({ side: 'ASK', idx })}
              />
            </g>
          );
        })}

        {/* X-axis price ticks */}
        {[0, 0.25, 0.5, 0.75, 1].map((r) => {
          const p = chartData.minPrice + (chartData.maxPrice - chartData.minPrice) * r;
          const x = chartData.padL + chartData.plotW * r;
          return (
            <text
              key={r}
              x={x}
              y={chartData.height - 8}
              textAnchor="middle"
              className="tabular-nums fill-slate-500 text-[10px]"
            >
              ${p.toFixed(2)}
            </text>
          );
        })}
      </svg>
    </div>
  );
};
