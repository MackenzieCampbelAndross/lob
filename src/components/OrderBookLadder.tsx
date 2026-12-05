import React from 'react';
import type { BookMetrics, PriceLevel } from '../engine/matchingEngine';

interface OrderBookLadderProps {
  bids: PriceLevel[];
  asks: PriceLevel[];
  metrics: BookMetrics;
  onSelectPrice: (price: number, side: 'BUY' | 'SELL') => void;
}

export const OrderBookLadder: React.FC<OrderBookLadderProps> = ({
  bids,
  asks,
  metrics,
  onSelectPrice,
}) => {
  // Show top 10 asks (highest at top, best ask at bottom near spread) and top 10 bids
  const visibleAsks = [...asks].slice(0, 10).reverse();
  const visibleBids = [...bids].slice(0, 10);

  const maxAskCum = visibleAsks.length > 0 ? visibleAsks[0].cumulativeQty : 1;
  const maxBidCum =
    visibleBids.length > 0 ? visibleBids[visibleBids.length - 1].cumulativeQty : 1;
  const maxCum = Math.max(maxAskCum, maxBidCum, 1);

  return (
    <div className="flex h-full flex-col rounded-lg border border-slate-800/80 bg-[#0d121b]">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-3 py-2">
        <h2 className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
          Order Book Ladder
        </h2>
        <span className="tabular-nums text-[11px] text-slate-400">
          {asks.length + bids.length} Price Levels
        </span>
      </div>

      {/* Column Headers */}
      <div className="grid grid-cols-4 border-b border-slate-800/60 px-3 py-1.5 text-[10px] font-medium tracking-wider text-slate-500 uppercase">
        <span>Price (USD)</span>
        <span className="text-right">Size</span>
        <span className="text-right">Cum. Qty</span>
        <span className="text-right">Orders</span>
      </div>

      {/* Asks (Sell side) */}
      <div className="flex-1 overflow-y-auto px-1.5 py-1">
        {visibleAsks.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-600">No resting asks</div>
        ) : (
          <div className="space-y-0.5">
            {visibleAsks.map((lvl) => {
              const barPct = Math.min(100, (lvl.cumulativeQty / maxCum) * 100);
              return (
                <button
                  key={`ask-${lvl.price}`}
                  type="button"
                  onClick={() => onSelectPrice(lvl.price, 'BUY')}
                  title="Click to populate BUY ticket at this ask price"
                  className="tabular-nums group relative grid w-full grid-cols-4 items-center rounded px-2 py-1 text-left text-xs transition-colors hover:bg-rose-500/10"
                >
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 rounded-r bg-rose-500/15 transition-all duration-150"
                    style={{ width: `${barPct}%` }}
                  />
                  <span className="relative z-10 font-mono font-medium text-rose-400">
                    {lvl.price.toFixed(2)}
                  </span>
                  <span className="relative z-10 text-right font-mono text-slate-200">
                    {lvl.totalQty.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                  </span>
                  <span className="relative z-10 text-right font-mono text-slate-400">
                    {lvl.cumulativeQty.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                  </span>
                  <span className="relative z-10 text-right font-mono text-slate-500">
                    {lvl.orderCount}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Spread & Mid-Price Divider */}
      <div className="tabular-nums flex items-center justify-between border-y border-slate-800 bg-[#131b27] px-3 py-1.5 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-medium tracking-wider text-slate-500 uppercase">
            Spread
          </span>
          <span className="font-mono font-semibold text-amber-400">
            {metrics.spread !== null ? `$${metrics.spread.toFixed(2)}` : '—'}
          </span>
          {metrics.spreadBps !== null && (
            <span className="rounded bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
              {metrics.spreadBps.toFixed(1)} bps
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-slate-500 uppercase">Mid</span>
          <span className="font-mono font-semibold text-slate-200">
            {metrics.midPrice !== null ? `$${metrics.midPrice.toFixed(2)}` : '—'}
          </span>
        </div>
      </div>

      {/* Bids (Buy side) */}
      <div className="flex-1 overflow-y-auto px-1.5 py-1">
        {visibleBids.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-600">No resting bids</div>
        ) : (
          <div className="space-y-0.5">
            {visibleBids.map((lvl) => {
              const barPct = Math.min(100, (lvl.cumulativeQty / maxCum) * 100);
              return (
                <button
                  key={`bid-${lvl.price}`}
                  type="button"
                  onClick={() => onSelectPrice(lvl.price, 'SELL')}
                  title="Click to populate SELL ticket at this bid price"
                  className="tabular-nums group relative grid w-full grid-cols-4 items-center rounded px-2 py-1 text-left text-xs transition-colors hover:bg-emerald-500/10"
                >
                  <div
                    className="pointer-events-none absolute inset-y-0 right-0 rounded-r bg-emerald-500/15 transition-all duration-150"
                    style={{ width: `${barPct}%` }}
                  />
                  <span className="relative z-10 font-mono font-medium text-emerald-400">
                    {lvl.price.toFixed(2)}
                  </span>
                  <span className="relative z-10 text-right font-mono text-slate-200">
                    {lvl.totalQty.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                  </span>
                  <span className="relative z-10 text-right font-mono text-slate-400">
                    {lvl.cumulativeQty.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                  </span>
                  <span className="relative z-10 text-right font-mono text-slate-500">
                    {lvl.orderCount}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
