import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Download,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  Upload,
} from 'lucide-react';
import { DepthChart } from './components/DepthChart';
import { OrderBookLadder } from './components/OrderBookLadder';
import { OrderEntryTicket } from './components/OrderEntryTicket';
import { TradesAndOrdersPanel } from './components/TradesAndOrdersPanel';
import {
  aggregateLevels,
  cancelOrder,
  computeBookMetrics,
  createInitialState,
  createPresetScenario,
  type EngineState,
  type OrderType,
  type ScenarioSnapshot,
  type Side,
  stepSyntheticFlow,
  submitOrder,
} from './engine/matchingEngine';

type PresetKey = 'BALANCED' | 'THIN_VOLATILE' | 'BID_HEAVY';

export function App() {
  const [preset, setPreset] = useState<PresetKey>('BALANCED');
  const [seed, setSeed] = useState<number>(42069);
  const [engineState, setEngineState] = useState<EngineState>(() =>
    createInitialState('AAPL/USD', 42069)
  );

  // Replay controls
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(450);

  // Order ticket state
  const [side, setSide] = useState<Side>('BUY');
  const [orderType, setOrderType] = useState<OrderType>('LIMIT');
  const [priceInput, setPriceInput] = useState<string>('184.98');
  const [qtyInput, setQtyInput] = useState<string>('100');

  // Import status toast
  const [bannerMsg, setBannerMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setEngineState((prev) => stepSyntheticFlow(prev));
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMs]);

  useEffect(() => {
    if (!bannerMsg) return;
    const t = window.setTimeout(() => setBannerMsg(null), 3500);
    return () => window.clearTimeout(t);
  }, [bannerMsg]);

  const bidLevels = useMemo(
    () => aggregateLevels(engineState.bids, 'BUY'),
    [engineState.bids]
  );
  const askLevels = useMemo(
    () => aggregateLevels(engineState.asks, 'SELL'),
    [engineState.asks]
  );
  const metrics = useMemo(() => computeBookMetrics(engineState), [engineState]);

  const openOrders = useMemo(
    () => [...engineState.bids, ...engineState.asks].sort((a, b) => b.seq - a.seq),
    [engineState.bids, engineState.asks]
  );

  const handleSelectPrice = (price: number, suggestedSide: Side) => {
    setPriceInput(price.toFixed(2));
    setSide(suggestedSide);
    if (orderType === 'MARKET') {
      setOrderType('LIMIT');
    }
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(qtyInput);
    const price = parseFloat(priceInput);
    if (!Number.isFinite(qty) || qty <= 0) return;
    if (orderType !== 'MARKET' && (!Number.isFinite(price) || price <= 0)) return;

    setEngineState((prev) =>
      submitOrder(prev, {
        side,
        type: orderType,
        price: orderType === 'MARKET' ? undefined : price,
        qty,
        owner: 'USER',
      })
    );
  };

  const handleCancelOrder = (orderId: string) => {
    setEngineState((prev) => cancelOrder(prev, orderId));
  };

  const handleReset = (nextPreset: PresetKey = preset, nextSeed: number = seed) => {
    setIsPlaying(false);
    const nextState = createPresetScenario(nextPreset, nextSeed);
    setEngineState(nextState);
    const nextMetrics = computeBookMetrics(nextState);
    if (nextMetrics.bestBid !== null) {
      setPriceInput(nextMetrics.bestBid.toFixed(2));
    }
  };

  const handleExportScenario = () => {
    const snapshot: ScenarioSnapshot = {
      version: 1,
      name: `${engineState.symbol}-${preset}`,
      exportedAt: new Date().toISOString(),
      state: engineState,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lob-scenario-${engineState.symbol.replace('/', '-')}-seq${engineState.seq}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBannerMsg({ text: 'Exported JSON scenario snapshot.', ok: true });
  };

  const handleImportScenario = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as ScenarioSnapshot;
        if (
          parsed?.version !== 1 ||
          !parsed.state ||
          !Array.isArray(parsed.state.bids) ||
          !Array.isArray(parsed.state.asks)
        ) {
          throw new Error('Invalid LOB scenario JSON format');
        }
        setIsPlaying(false);
        setSeed(parsed.state.seed);
        setEngineState(parsed.state);
        setBannerMsg({ text: `Loaded scenario: ${parsed.name || file.name}`, ok: true });
      } catch (err) {
        setBannerMsg({
          text: err instanceof Error ? err.message : 'Failed to parse JSON scenario',
          ok: false,
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const imbalancePct = Math.round(((metrics.imbalance + 1) / 2) * 100);

  return (
    <div className="min-h-screen bg-[#090d14] text-slate-100">
      {/* Top Terminal Bar */}
      <header className="border-b border-slate-800/80 bg-[#0d121b] px-4 py-2.5">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-100">
                CLOB // Price-Time Matching Engine
              </h1>
              <p className="text-[11px] text-slate-400">
                Deterministic FIFO Limit Order Book Simulator
              </p>
            </div>
          </div>

          {/* Scenario & Replay Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Preset Selector */}
            <select
              aria-label="Scenario preset"
              value={preset}
              onChange={(e) => {
                const nextP = e.target.value as PresetKey;
                setPreset(nextP);
                handleReset(nextP, seed);
              }}
              className="rounded border border-slate-800 bg-[#090d14] px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:border-amber-500/60 focus:outline-none"
            >
              <option value="BALANCED">AAPL/USD — Balanced</option>
              <option value="THIN_VOLATILE">NVDA/USD — Thin Volatile</option>
              <option value="BID_HEAVY">BTC/USD — Bid-Heavy</option>
            </select>

            {/* Seed Input */}
            <div className="flex items-center rounded border border-slate-800 bg-[#090d14] px-2 py-1">
              <span className="mr-1.5 text-[10px] text-slate-500 uppercase">Seed</span>
              <input
                type="number"
                value={seed}
                onChange={(e) => {
                  const s = parseInt(e.target.value, 10) || 1;
                  setSeed(s);
                }}
                className="tabular-nums w-16 bg-transparent font-mono text-xs text-slate-200 focus:outline-none"
              />
            </div>

            {/* Play / Pause / Step / Reset */}
            <div className="flex items-center gap-1 rounded border border-slate-800 bg-[#090d14] p-0.5">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                  isPlaying
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                }`}
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isPlaying ? 'Pause' : 'Replay'}
              </button>
              <button
                type="button"
                disabled={isPlaying}
                onClick={() => setEngineState((prev) => stepSyntheticFlow(prev))}
                title="Step 1 deterministic order-flow event"
                className="flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40"
              >
                <StepForward className="h-3.5 w-3.5" />
                Step
              </button>
              <button
                type="button"
                onClick={() => handleReset(preset, seed)}
                title="Reset book to initial seed"
                className="flex items-center gap-1 rounded px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Speed Selector */}
            <select
              aria-label="Replay speed"
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
              className="tabular-nums rounded border border-slate-800 bg-[#090d14] px-2 py-1.5 font-mono text-xs text-slate-300 focus:outline-none"
            >
              <option value={800}>1x</option>
              <option value={450}>2x</option>
              <option value={150}>5x</option>
            </select>

            {/* Export / Import */}
            <button
              type="button"
              onClick={handleExportScenario}
              className="flex items-center gap-1.5 rounded border border-slate-800 bg-[#131b27] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded border border-slate-800 bg-[#131b27] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportScenario}
              className="hidden"
            />
          </div>
        </div>
      </header>

      {/* Banner Notification */}
      {bannerMsg && (
        <div
          className={`border-b px-4 py-1.5 text-center text-xs font-medium ${
            bannerMsg.ok
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
          }`}
        >
          {bannerMsg.text}
        </div>
      )}

      {/* Market Metrics Strip */}
      <div className="border-b border-slate-800/70 bg-[#0b1018] px-4 py-2">
        <div className="tabular-nums mx-auto grid max-w-[1440px] grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Best Bid</div>
            <div className="font-mono text-sm font-semibold text-emerald-400">
              {metrics.bestBid !== null ? `$${metrics.bestBid.toFixed(2)}` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Best Ask</div>
            <div className="font-mono text-sm font-semibold text-rose-400">
              {metrics.bestAsk !== null ? `$${metrics.bestAsk.toFixed(2)}` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Mid Price</div>
            <div className="font-mono text-sm font-semibold text-slate-100">
              {metrics.midPrice !== null ? `$${metrics.midPrice.toFixed(2)}` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Spread</div>
            <div className="font-mono text-sm font-semibold text-amber-400">
              {metrics.spread !== null ? `$${metrics.spread.toFixed(2)}` : '—'}
              {metrics.spreadBps !== null && (
                <span className="ml-1 text-[11px] font-normal text-slate-400">
                  ({metrics.spreadBps.toFixed(1)}bps)
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Session VWAP</div>
            <div className="font-mono text-sm font-semibold text-sky-400">
              {metrics.vwap !== null ? `$${metrics.vwap.toFixed(2)}` : '—'}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500 uppercase">Last / Volume</div>
            <div className="font-mono text-sm font-semibold text-slate-200">
              {metrics.lastTradePrice !== null ? `$${metrics.lastTradePrice.toFixed(2)}` : '—'}
              <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                ({metrics.totalVolume.toLocaleString()})
              </span>
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[10px] text-slate-500 uppercase">
              <span>Book Imbalance</span>
              <span className="font-mono text-slate-300">
                {imbalancePct}% / {100 - imbalancePct}%
              </span>
            </div>
            <div className="flex h-2 w-full overflow-hidden rounded-full bg-rose-500/40">
              <div
                className="bg-emerald-500 transition-all duration-200"
                style={{ width: `${imbalancePct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Main Terminal Grid */}
      <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-3 p-3 lg:grid-cols-12">
        {/* Left Column: Order Entry Ticket */}
        <div className="space-y-3 lg:col-span-3">
          <OrderEntryTicket
            symbol={engineState.symbol}
            side={side}
            setSide={setSide}
            orderType={orderType}
            setOrderType={setOrderType}
            priceInput={priceInput}
            setPriceInput={setPriceInput}
            qtyInput={qtyInput}
            setQtyInput={setQtyInput}
            metrics={metrics}
            onSubmit={handleSubmitOrder}
          />

          <div className="tabular-nums rounded-lg border border-slate-800/80 bg-[#0d121b] p-3 text-xs">
            <h3 className="mb-2 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              Engine Telemetry
            </h3>
            <div className="space-y-1.5 font-mono text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Sequence #</span>
                <span className="text-slate-200">{engineState.seq}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Bid Depth</span>
                <span className="text-emerald-400">{metrics.totalBidQty.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Total Ask Depth</span>
                <span className="text-rose-400">{metrics.totalAskQty.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Executions</span>
                <span className="text-slate-200">{metrics.tradeCount}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Center Column: Order Book Ladder */}
        <div className="min-h-[540px] lg:col-span-4">
          <OrderBookLadder
            bids={bidLevels}
            asks={askLevels}
            metrics={metrics}
            onSelectPrice={handleSelectPrice}
          />
        </div>

        {/* Right Column: Depth Chart + Trades/Orders */}
        <div className="flex flex-col gap-3 lg:col-span-5">
          <DepthChart bids={bidLevels} asks={askLevels} midPrice={metrics.midPrice} />
          <div className="min-h-[340px] flex-1">
            <TradesAndOrdersPanel
              trades={engineState.trades}
              openOrders={openOrders}
              orderHistory={engineState.orderHistory}
              events={engineState.events}
              onCancelOrder={handleCancelOrder}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
