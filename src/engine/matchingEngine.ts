export type Side = 'BUY' | 'SELL';
export type OrderType = 'LIMIT' | 'MARKET' | 'IOC' | 'FOK';
export type OrderStatus = 'OPEN' | 'PARTIAL' | 'FILLED' | 'CANCELLED' | 'REJECTED';
export type OrderOwner = 'USER' | 'SYNTH';

export interface OrderInput {
  side: Side;
  type: OrderType;
  price?: number;
  qty: number;
  owner?: OrderOwner;
}

export interface Order {
  id: string;
  seq: number;
  side: Side;
  type: OrderType;
  price: number; // 0 for MARKET orders
  qty: number;
  remainingQty: number;
  filledQty: number;
  avgFillPrice: number;
  status: OrderStatus;
  timestamp: number;
  owner: OrderOwner;
}

export interface Trade {
  id: string;
  seq: number;
  price: number;
  qty: number;
  takerOrderId: string;
  makerOrderId: string;
  takerSide: Side;
  timestamp: number;
}

export interface PriceLevel {
  price: number;
  totalQty: number;
  cumulativeQty: number;
  orderCount: number;
  orders: Order[];
}

export interface BookMetrics {
  bestBid: number | null;
  bestAsk: number | null;
  spread: number | null;
  spreadBps: number | null;
  midPrice: number | null;
  vwap: number | null;
  lastTradePrice: number | null;
  totalBidQty: number;
  totalAskQty: number;
  imbalance: number;
  tradeCount: number;
  totalVolume: number;
  totalNotional: number;
}

export interface EngineEvent {
  id: string;
  seq: number;
  type:
    | 'ORDER_ACCEPTED'
    | 'ORDER_FILLED'
    | 'ORDER_PARTIAL'
    | 'ORDER_CANCELLED'
    | 'ORDER_REJECTED'
    | 'TRADE';
  message: string;
  timestamp: number;
}

export interface EngineState {
  symbol: string;
  seed: number;
  prngState: number;
  seq: number;
  simTime: number;
  bids: Order[]; // Sorted price desc, seq asc
  asks: Order[]; // Sorted price asc, seq asc
  orderHistory: Order[]; // Most recent first (capped for UI perf, all active orders always in bids/asks)
  trades: Trade[]; // Most recent first
  events: EngineEvent[]; // Most recent first
  totalVolume: number;
  totalNotional: number;
  tradeCount: number;
}

export interface ScenarioSnapshot {
  version: 1;
  name: string;
  exportedAt: string;
  state: EngineState;
}

const QTY_SCALE = 10000;
const PRICE_SCALE = 100;

export function roundPrice(price: number): number {
  return Math.round(price * PRICE_SCALE) / PRICE_SCALE;
}

export function roundQty(qty: number): number {
  return Math.round(qty * QTY_SCALE) / QTY_SCALE;
}

function toQtyInt(qty: number): number {
  return Math.round(qty * QTY_SCALE);
}

function fromQtyInt(qInt: number): number {
  return qInt / QTY_SCALE;
}

/**
 * Deterministic Mulberry32 PRNG step.
 * Returns [nextFloatIn01, nextPrngState].
 */
export function nextRandom(prngState: number): [number, number] {
  let t = (prngState + 0x6d2b79f5) | 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const val = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [val, nextState];
}

function cloneOrder(o: Order): Order {
  return { ...o };
}

function sortBids(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => {
    if (b.price !== a.price) return b.price - a.price;
    return a.seq - b.seq;
  });
}

function sortAsks(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => {
    if (a.price !== b.price) return a.price - b.price;
    return a.seq - b.seq;
  });
}

export function createInitialState(symbol = 'AAPL/USD', seed = 42069): EngineState {
  const baseTime = 1700000000000;
  let state: EngineState = {
    symbol,
    seed,
    prngState: seed | 0,
    seq: 0,
    simTime: baseTime,
    bids: [],
    asks: [],
    orderHistory: [],
    trades: [],
    events: [],
    totalVolume: 0,
    totalNotional: 0,
    tradeCount: 0,
  };

  // Seed a realistic initial book around $185.00
  const mid = 185.0;
  const levels = [
    { offset: -0.02, qty: 120 },
    { offset: -0.05, qty: 240 },
    { offset: -0.09, qty: 380 },
    { offset: -0.14, qty: 510 },
    { offset: -0.21, qty: 650 },
    { offset: -0.30, qty: 820 },
    { offset: -0.42, qty: 940 },
  ];

  for (const lvl of levels) {
    state = submitOrder(state, {
      side: 'BUY',
      type: 'LIMIT',
      price: roundPrice(mid + lvl.offset),
      qty: lvl.qty,
      owner: 'SYNTH',
    });
    state = submitOrder(state, {
      side: 'SELL',
      type: 'LIMIT',
      price: roundPrice(mid - lvl.offset),
      qty: lvl.qty,
      owner: 'SYNTH',
    });
  }

  return state;
}

export function createPresetScenario(
  preset: 'BALANCED' | 'THIN_VOLATILE' | 'BID_HEAVY',
  seed = 42069
): EngineState {
  if (preset === 'BALANCED') {
    return createInitialState('AAPL/USD', seed);
  }

  const baseTime = 1700000000000;
  let state: EngineState = {
    symbol: preset === 'THIN_VOLATILE' ? 'NVDA/USD' : 'BTC/USD',
    seed,
    prngState: seed | 0,
    seq: 0,
    simTime: baseTime,
    bids: [],
    asks: [],
    orderHistory: [],
    trades: [],
    events: [],
    totalVolume: 0,
    totalNotional: 0,
    tradeCount: 0,
  };

  if (preset === 'THIN_VOLATILE') {
    const bidPrices = [138.4, 138.1, 137.75, 137.2, 136.5];
    const askPrices = [138.95, 139.35, 139.8, 140.4, 141.1];
    bidPrices.forEach((p, idx) => {
      state = submitOrder(state, {
        side: 'BUY',
        type: 'LIMIT',
        price: p,
        qty: 45 + idx * 30,
        owner: 'SYNTH',
      });
    });
    askPrices.forEach((p, idx) => {
      state = submitOrder(state, {
        side: 'SELL',
        type: 'LIMIT',
        price: p,
        qty: 40 + idx * 25,
        owner: 'SYNTH',
      });
    });
  } else {
    // BID_HEAVY
    const bids = [
      [94250, 1.8],
      [94240, 2.5],
      [94225, 4.2],
      [94200, 6.0],
      [94170, 8.5],
      [94120, 11.0],
    ];
    const asks = [
      [94265, 0.45],
      [94280, 0.7],
      [94305, 1.1],
      [94340, 1.6],
      [94390, 2.2],
    ];
    for (const [p, q] of bids) {
      state = submitOrder(state, {
        side: 'BUY',
        type: 'LIMIT',
        price: p,
        qty: q,
        owner: 'SYNTH',
      });
    }
    for (const [p, q] of asks) {
      state = submitOrder(state, {
        side: 'SELL',
        type: 'LIMIT',
        price: p,
        qty: q,
        owner: 'SYNTH',
      });
    }
  }

  return state;
}

function canCross(incomingSide: Side, incomingType: OrderType, incomingPrice: number, restingPrice: number): boolean {
  if (incomingType === 'MARKET') return true;
  if (incomingSide === 'BUY') {
    return restingPrice <= incomingPrice;
  }
  return restingPrice >= incomingPrice;
}

/**
 * Submit an order into the Price-Time Priority (FIFO) Matching Engine.
 * Pure function returning a new immutable EngineState.
 */
export function submitOrder(prevState: EngineState, input: OrderInput): EngineState {
  const qty = roundQty(input.qty);
  const price = input.type === 'MARKET' ? 0 : roundPrice(input.price ?? 0);

  if (!Number.isFinite(qty) || qty <= 0) {
    return prevState;
  }
  if (input.type !== 'MARKET' && (!Number.isFinite(price) || price <= 0)) {
    return prevState;
  }

  let seq = prevState.seq + 1;
  const simTime = prevState.simTime + 25;
  const orderId = `ORD-${String(seq).padStart(6, '0')}`;
  const owner: OrderOwner = input.owner ?? 'USER';

  const incoming: Order = {
    id: orderId,
    seq,
    side: input.side,
    type: input.type,
    price,
    qty,
    remainingQty: qty,
    filledQty: 0,
    avgFillPrice: 0,
    status: 'OPEN',
    timestamp: simTime,
    owner,
  };

  const oppositeBook =
    input.side === 'BUY'
      ? prevState.asks.map(cloneOrder)
      : prevState.bids.map(cloneOrder);
  const sameBook =
    input.side === 'BUY'
      ? prevState.bids.map(cloneOrder)
      : prevState.asks.map(cloneOrder);

  const newEvents: EngineEvent[] = [];
  const newTrades: Trade[] = [];
  let addedVolume = 0;
  let addedNotional = 0;
  let addedTrades = 0;

  // FOK pre-flight liquidity check
  if (input.type === 'FOK') {
    let availableInt = 0;
    const neededInt = toQtyInt(qty);
    for (const resting of oppositeBook) {
      if (!canCross(input.side, input.type, price, resting.price)) break;
      availableInt += toQtyInt(resting.remainingQty);
      if (availableInt >= neededInt) break;
    }

    if (availableInt < neededInt) {
      incoming.status = 'REJECTED';
      const rejEvent: EngineEvent = {
        id: `EVT-${seq}-REJ`,
        seq,
        type: 'ORDER_REJECTED',
        message: `FOK ${input.side} ${qty} @ ${price.toFixed(2)} killed (insufficient liquidity: ${fromQtyInt(availableInt)})`,
        timestamp: simTime,
      };
      return {
        ...prevState,
        seq,
        simTime,
        orderHistory: [incoming, ...prevState.orderHistory].slice(0, 200),
        events: [rejEvent, ...prevState.events].slice(0, 200),
      };
    }
  }

  // Execute matching in strict Price-Time Priority (FIFO)
  let incomingNotional = 0;
  const updatedOpposite: Order[] = [];
  const touchedHistoryUpdates = new Map<string, Order>();

  for (const resting of oppositeBook) {
    if (toQtyInt(incoming.remainingQty) <= 0) {
      updatedOpposite.push(resting);
      continue;
    }

    if (!canCross(input.side, input.type, price, resting.price)) {
      updatedOpposite.push(resting);
      continue;
    }

    const matchInt = Math.min(toQtyInt(incoming.remainingQty), toQtyInt(resting.remainingQty));
    const matchQty = fromQtyInt(matchInt);
    const execPrice = resting.price; // Maker price

    incoming.remainingQty = fromQtyInt(toQtyInt(incoming.remainingQty) - matchInt);
    incoming.filledQty = fromQtyInt(toQtyInt(incoming.filledQty) + matchInt);
    incomingNotional += matchQty * execPrice;

    const prevRestingNotional = resting.avgFillPrice * resting.filledQty;
    resting.remainingQty = fromQtyInt(toQtyInt(resting.remainingQty) - matchInt);
    resting.filledQty = fromQtyInt(toQtyInt(resting.filledQty) + matchInt);
    resting.avgFillPrice = (prevRestingNotional + matchQty * execPrice) / resting.filledQty;
    resting.status = toQtyInt(resting.remainingQty) === 0 ? 'FILLED' : 'PARTIAL';

    touchedHistoryUpdates.set(resting.id, resting);

    seq += 1;
    addedTrades += 1;
    addedVolume = roundQty(addedVolume + matchQty);
    addedNotional += matchQty * execPrice;

    const trade: Trade = {
      id: `TRD-${String(prevState.tradeCount + addedTrades).padStart(6, '0')}`,
      seq,
      price: execPrice,
      qty: matchQty,
      takerOrderId: incoming.id,
      makerOrderId: resting.id,
      takerSide: input.side,
      timestamp: simTime,
    };
    newTrades.unshift(trade);
    newEvents.unshift({
      id: `EVT-${seq}-TRD`,
      seq,
      type: 'TRADE',
      message: `${input.side} ${matchQty} @ ${execPrice.toFixed(2)} (Maker ${resting.id})`,
      timestamp: simTime,
    });

    if (toQtyInt(resting.remainingQty) > 0) {
      updatedOpposite.push(resting);
    }
  }

  if (incoming.filledQty > 0) {
    incoming.avgFillPrice = incomingNotional / incoming.filledQty;
  }

  // Determine final state of incoming order
  if (toQtyInt(incoming.remainingQty) === 0) {
    incoming.status = 'FILLED';
    newEvents.unshift({
      id: `EVT-${seq}-FIL`,
      seq,
      type: 'ORDER_FILLED',
      message: `${incoming.id} ${incoming.type} ${incoming.side} ${incoming.qty} filled @ avg ${incoming.avgFillPrice.toFixed(2)}`,
      timestamp: simTime,
    });
  } else if (input.type === 'IOC' || input.type === 'MARKET') {
    if (incoming.filledQty === 0) {
      incoming.status = input.type === 'MARKET' ? 'REJECTED' : 'CANCELLED';
      newEvents.unshift({
        id: `EVT-${seq}-CAN`,
        seq,
        type: input.type === 'MARKET' ? 'ORDER_REJECTED' : 'ORDER_CANCELLED',
        message: `${incoming.id} ${incoming.type} ${incoming.side} ${incoming.qty} ${incoming.status.toLowerCase()} (no crossing liquidity)`,
        timestamp: simTime,
      });
    } else {
      incoming.status = 'CANCELLED';
      newEvents.unshift({
        id: `EVT-${seq}-CAN`,
        seq,
        type: 'ORDER_CANCELLED',
        message: `${incoming.id} ${incoming.type} ${incoming.side} filled ${incoming.filledQty}/${incoming.qty}, remainder cancelled`,
        timestamp: simTime,
      });
    }
  } else {
    // LIMIT order rests on the book
    incoming.status = incoming.filledQty > 0 ? 'PARTIAL' : 'OPEN';
    sameBook.push(incoming);
    newEvents.unshift({
      id: `EVT-${seq}-ACC`,
      seq,
      type: incoming.status === 'PARTIAL' ? 'ORDER_PARTIAL' : 'ORDER_ACCEPTED',
      message: `${incoming.id} LIMIT ${incoming.side} ${incoming.remainingQty} @ ${incoming.price.toFixed(2)} resting`,
      timestamp: simTime,
    });
  }

  const nextBids = input.side === 'BUY' ? sortBids(sameBook) : sortBids(updatedOpposite);
  const nextAsks = input.side === 'SELL' ? sortAsks(sameBook) : sortAsks(updatedOpposite);

  const updatedHistory = prevState.orderHistory.map((h) => touchedHistoryUpdates.get(h.id) ?? h);

  return {
    ...prevState,
    seq,
    simTime,
    bids: nextBids,
    asks: nextAsks,
    orderHistory: [incoming, ...updatedHistory].slice(0, 200),
    trades: [...newTrades, ...prevState.trades].slice(0, 150),
    events: [...newEvents, ...prevState.events].slice(0, 200),
    totalVolume: roundQty(prevState.totalVolume + addedVolume),
    totalNotional: prevState.totalNotional + addedNotional,
    tradeCount: prevState.tradeCount + addedTrades,
  };
}

export function cancelOrder(prevState: EngineState, orderId: string): EngineState {
  const bidIdx = prevState.bids.findIndex((o) => o.id === orderId);
  const askIdx = prevState.asks.findIndex((o) => o.id === orderId);

  if (bidIdx === -1 && askIdx === -1) {
    return prevState;
  }

  const target = bidIdx !== -1 ? prevState.bids[bidIdx] : prevState.asks[askIdx];
  const cancelled: Order = { ...target, status: 'CANCELLED' };
  const seq = prevState.seq + 1;
  const simTime = prevState.simTime + 10;

  const nextBids =
    bidIdx !== -1 ? prevState.bids.filter((o) => o.id !== orderId) : prevState.bids;
  const nextAsks =
    askIdx !== -1 ? prevState.asks.filter((o) => o.id !== orderId) : prevState.asks;

  const nextHistory = prevState.orderHistory.map((o) => (o.id === orderId ? cancelled : o));
  const cancelEvent: EngineEvent = {
    id: `EVT-${seq}-CXL`,
    seq,
    type: 'ORDER_CANCELLED',
    message: `Cancelled ${cancelled.id} (${cancelled.side} ${cancelled.remainingQty} @ ${cancelled.price.toFixed(2)})`,
    timestamp: simTime,
  };

  return {
    ...prevState,
    seq,
    simTime,
    bids: nextBids,
    asks: nextAsks,
    orderHistory: nextHistory,
    events: [cancelEvent, ...prevState.events].slice(0, 200),
  };
}

export function aggregateLevels(orders: Order[], side: Side): PriceLevel[] {
  const map = new Map<number, Order[]>();
  for (const order of orders) {
    const list = map.get(order.price);
    if (list) {
      list.push(order);
    } else {
      map.set(order.price, [order]);
    }
  }

  const prices = Array.from(map.keys()).sort((a, b) => (side === 'BUY' ? b - a : a - b));
  let cumulative = 0;

  return prices.map((price) => {
    const levelOrders = map.get(price)!;
    const totalQty = roundQty(levelOrders.reduce((acc, o) => acc + o.remainingQty, 0));
    cumulative = roundQty(cumulative + totalQty);
    return {
      price,
      totalQty,
      cumulativeQty: cumulative,
      orderCount: levelOrders.length,
      orders: levelOrders,
    };
  });
}

export function computeBookMetrics(state: EngineState): BookMetrics {
  const bestBid = state.bids.length > 0 ? state.bids[0].price : null;
  const bestAsk = state.asks.length > 0 ? state.asks[0].price : null;

  const spread = bestBid !== null && bestAsk !== null ? roundPrice(bestAsk - bestBid) : null;
  const midPrice =
    bestBid !== null && bestAsk !== null ? (bestBid + bestAsk) / 2 : bestBid ?? bestAsk ?? null;
  const spreadBps =
    spread !== null && midPrice !== null && midPrice > 0 ? (spread / midPrice) * 10000 : null;

  const totalBidQty = roundQty(state.bids.reduce((sum, o) => sum + o.remainingQty, 0));
  const totalAskQty = roundQty(state.asks.reduce((sum, o) => sum + o.remainingQty, 0));
  const totalDepth = totalBidQty + totalAskQty;
  const imbalance = totalDepth > 0 ? (totalBidQty - totalAskQty) / totalDepth : 0;

  const vwap = state.totalVolume > 0 ? state.totalNotional / state.totalVolume : null;
  const lastTradePrice = state.trades.length > 0 ? state.trades[0].price : null;

  return {
    bestBid,
    bestAsk,
    spread,
    spreadBps,
    midPrice,
    vwap,
    lastTradePrice,
    totalBidQty,
    totalAskQty,
    imbalance,
    tradeCount: state.tradeCount,
    totalVolume: state.totalVolume,
    totalNotional: state.totalNotional,
  };
}

/**
 * Advances the simulation by 1 deterministic synthetic order-flow event.
 * Uses Mulberry32 PRNG stored in state.prngState so Play/Pause/Step is 100% reproducible.
 */
export function stepSyntheticFlow(prevState: EngineState): EngineState {
  let prng = prevState.prngState;
  const rand = (): number => {
    const [v, next] = nextRandom(prng);
    prng = next;
    return v;
  };

  const metrics = computeBookMetrics(prevState);
  const refPrice = metrics.midPrice ?? metrics.lastTradePrice ?? 185.0;

  const actionRoll = rand();
  const side: Side = rand() < 0.5 ? 'BUY' : 'SELL';

  // 12% chance to cancel a random synthetic resting order if book has depth
  const synthResting = [...prevState.bids, ...prevState.asks].filter((o) => o.owner === 'SYNTH');
  if (actionRoll < 0.12 && synthResting.length > 8) {
    const idx = Math.floor(rand() * synthResting.length);
    const target = synthResting[idx];
    const nextState = cancelOrder({ ...prevState, prngState: prng }, target.id);
    return { ...nextState, prngState: prng };
  }

  // 16% chance aggressive IOC or MARKET order to generate realistic trades
  if (actionRoll < 0.28) {
    const isMarket = rand() < 0.55;
    const qty = roundQty(10 + Math.floor(rand() * 140));
    if (isMarket) {
      const nextState = submitOrder(
        { ...prevState, prngState: prng },
        { side, type: 'MARKET', qty, owner: 'SYNTH' }
      );
      return { ...nextState, prngState: prng };
    }
    const aggressiveOffset = (rand() * 0.08 + 0.01) * (side === 'BUY' ? 1 : -1);
    const price = roundPrice(Math.max(0.05, refPrice + aggressiveOffset));
    const nextState = submitOrder(
      { ...prevState, prngState: prng },
      { side, type: 'IOC', price, qty, owner: 'SYNTH' }
    );
    return { ...nextState, prngState: prng };
  }

  // 72% chance resting LIMIT order near the inside quote
  const tickSpread = Math.max(0.02, (metrics.spread ?? 0.06) * 0.5);
  const distance = (rand() * 0.32 - 0.03) + tickSpread * 0.35;
  const price =
    side === 'BUY'
      ? roundPrice(Math.max(0.05, refPrice - distance))
      : roundPrice(Math.max(0.05, refPrice + distance));
  const qty = roundQty(25 + Math.floor(rand() * 250));

  const nextState = submitOrder(
    { ...prevState, prngState: prng },
    { side, type: 'LIMIT', price, qty, owner: 'SYNTH' }
  );
  return { ...nextState, prngState: prng };
}
