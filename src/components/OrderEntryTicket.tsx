import React from 'react';
import { ArrowDownRight, ArrowUpRight, Zap } from 'lucide-react';
import type { BookMetrics, OrderType, Side } from '../engine/matchingEngine';

interface OrderEntryTicketProps {
  symbol: string;
  side: Side;
  setSide: (s: Side) => void;
  orderType: OrderType;
  setOrderType: (t: OrderType) => void;
  priceInput: string;
  setPriceInput: (p: string) => void;
  qtyInput: string;
  setQtyInput: (q: string) => void;
  metrics: BookMetrics;
  onSubmit: (e: React.FormEvent) => void;
}

const ORDER_TYPES: { id: OrderType; label: string; desc: string }[] = [
  { id: 'LIMIT', label: 'LIMIT', desc: 'Rests on book if unfilled' },
  { id: 'MARKET', label: 'MKT', desc: 'Sweeps book at best price' },
  { id: 'IOC', label: 'IOC', desc: 'Immediate-or-Cancel' },
  { id: 'FOK', label: 'FOK', desc: 'Fill-or-Kill (all or none)' },
];

export const OrderEntryTicket: React.FC<OrderEntryTicketProps> = ({
  symbol,
  side,
  setSide,
  orderType,
  setOrderType,
  priceInput,
  setPriceInput,
  qtyInput,
  setQtyInput,
  metrics,
  onSubmit,
}) => {
  const isMarket = orderType === 'MARKET';
  const parsedQty = parseFloat(qtyInput) || 0;
  const parsedPrice = isMarket
    ? (side === 'BUY' ? metrics.bestAsk : metrics.bestBid) ?? metrics.midPrice ?? 0
    : parseFloat(priceInput) || 0;
  const estNotional = parsedQty * parsedPrice;

  const isValid =
    parsedQty > 0 && (isMarket || (Number.isFinite(parseFloat(priceInput)) && parseFloat(priceInput) > 0));

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col rounded-lg border border-slate-800/80 bg-[#0d121b] p-3.5"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold tracking-wide text-slate-300 uppercase">
          Order Entry
        </h2>
        <span className="rounded bg-slate-800/80 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-300">
          {symbol}
        </span>
      </div>

      {/* Side Toggle */}
      <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-md bg-[#090d14] p-1 ring-1 ring-slate-800/80">
        <button
          type="button"
          onClick={() => setSide('BUY')}
          className={`flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-semibold transition-all ${
            side === 'BUY'
              ? 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/50'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
          BUY / BID
        </button>
        <button
          type="button"
          onClick={() => setSide('SELL')}
          className={`flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-semibold transition-all ${
            side === 'SELL'
              ? 'bg-rose-500/20 text-rose-400 ring-1 ring-rose-500/50'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ArrowDownRight className="h-3.5 w-3.5" />
          SELL / ASK
        </button>
      </div>

      {/* Order Type Selector */}
      <div className="mb-3">
        <label className="mb-1 block text-[10px] font-medium tracking-wider text-slate-500 uppercase">
          Order Type / TIF
        </label>
        <div className="grid grid-cols-4 gap-1">
          {ORDER_TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              title={t.desc}
              onClick={() => setOrderType(t.id)}
              className={`rounded py-1.5 font-mono text-[11px] font-semibold transition-colors ${
                orderType === t.id
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50'
                  : 'bg-[#131b27] text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          {ORDER_TYPES.find((t) => t.id === orderType)?.desc}
        </p>
      </div>

      {/* Price Input */}
      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between">
          <label className="text-[10px] font-medium tracking-wider text-slate-500 uppercase">
            Limit Price (USD)
          </label>
          {!isMarket && (
            <div className="flex gap-1.5 text-[10px]">
              {metrics.bestBid !== null && (
                <button
                  type="button"
                  onClick={() => setPriceInput(metrics.bestBid!.toFixed(2))}
                  className="font-mono text-emerald-400 hover:underline"
                >
                  Bid
                </button>
              )}
              {metrics.midPrice !== null && (
                <button
                  type="button"
                  onClick={() => setPriceInput(metrics.midPrice!.toFixed(2))}
                  className="font-mono text-amber-400 hover:underline"
                >
                  Mid
                </button>
              )}
              {metrics.bestAsk !== null && (
                <button
                  type="button"
                  onClick={() => setPriceInput(metrics.bestAsk!.toFixed(2))}
                  className="font-mono text-rose-400 hover:underline"
                >
                  Ask
                </button>
              )}
            </div>
          )}
        </div>
        <input
          type="number"
          step="0.01"
          min="0.01"
          disabled={isMarket}
          value={isMarket ? '' : priceInput}
          placeholder={isMarket ? 'MARKET (Best Available)' : '0.00'}
          onChange={(e) => setPriceInput(e.target.value)}
          className="tabular-nums w-full rounded-md border border-slate-800 bg-[#090d14] px-3 py-2 font-mono text-sm text-slate-100 placeholder-slate-600 focus:border-amber-500/60 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      {/* Quantity Input */}
      <div className="mb-3">
        <div className="mb-1 flex items-center justify-between">
          <label className="text-[10px] font-medium tracking-wider text-slate-500 uppercase">
            Quantity
          </label>
          <div className="flex gap-1">
            {[10, 50, 100, 500].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setQtyInput(String(preset))}
                className="tabular-nums rounded bg-[#131b27] px-1.5 py-0.5 font-mono text-[10px] text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
        <input
          type="number"
          step="any"
          min="0.0001"
          value={qtyInput}
          placeholder="100"
          onChange={(e) => setQtyInput(e.target.value)}
          className="tabular-nums w-full rounded-md border border-slate-800 bg-[#090d14] px-3 py-2 font-mono text-sm text-slate-100 placeholder-slate-600 focus:border-amber-500/60 focus:outline-none"
        />
      </div>

      {/* Summary */}
      <div className="tabular-nums mb-3 space-y-1 rounded-md border border-slate-800/70 bg-[#090d14]/70 px-3 py-2 text-xs">
        <div className="flex justify-between text-slate-400">
          <span>Est. Notional</span>
          <span className="font-mono text-slate-200">
            ${estNotional.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
        <div className="flex justify-between text-slate-400">
          <span>Priority</span>
          <span className="font-mono text-slate-300">Price-Time (FIFO)</span>
        </div>
      </div>

      <button
        type="submit"
        disabled={!isValid}
        className={`flex w-full items-center justify-center gap-2 rounded-md py-2.5 text-xs font-bold tracking-wide uppercase transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
          side === 'BUY'
            ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
            : 'bg-rose-500 text-white hover:bg-rose-400'
        }`}
      >
        <Zap className="h-3.5 w-3.5" />
        Submit {side} {orderType}
      </button>
    </form>
  );
};
