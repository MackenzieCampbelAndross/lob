import React, { useState } from 'react';
import { Activity, ListOrdered, Terminal, XCircle } from 'lucide-react';
import type { EngineEvent, Order, Trade } from '../engine/matchingEngine';

interface TradesAndOrdersPanelProps {
  trades: Trade[];
  openOrders: Order[];
  orderHistory: Order[];
  events: EngineEvent[];
  onCancelOrder: (orderId: string) => void;
}

type TabId = 'TRADES' | 'OPEN' | 'HISTORY' | 'EVENTS';

export const TradesAndOrdersPanel: React.FC<TradesAndOrdersPanelProps> = ({
  trades,
  openOrders,
  orderHistory,
  events,
  onCancelOrder,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('TRADES');

  const formatTime = (ms: number) => {
    const d = new Date(ms);
    return d.toISOString().slice(11, 23);
  };

  const tabs: { id: TabId; label: string; count: number; icon: React.ReactNode }[] = [
    { id: 'TRADES', label: 'Trades Tape', count: trades.length, icon: <Activity className="h-3.5 w-3.5" /> },
    { id: 'OPEN', label: 'Resting Orders', count: openOrders.length, icon: <ListOrdered className="h-3.5 w-3.5" /> },
    { id: 'HISTORY', label: 'Order History', count: orderHistory.length, icon: <ListOrdered className="h-3.5 w-3.5" /> },
    { id: 'EVENTS', label: 'Engine Log', count: events.length, icon: <Terminal className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="flex h-full flex-col rounded-lg border border-slate-800/80 bg-[#0d121b]">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-800/80 px-2 py-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            <span className="tabular-nums rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {activeTab === 'TRADES' && (
          <table className="tabular-nums w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800/60 text-[10px] text-slate-500 uppercase">
                <th className="py-1.5 pr-2">Time (UTC)</th>
                <th className="py-1.5 pr-2">Side</th>
                <th className="py-1.5 pr-2 text-right">Price</th>
                <th className="py-1.5 pr-2 text-right">Qty</th>
                <th className="py-1.5 text-right">Taker / Maker</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {trades.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center font-sans text-slate-500">
                    No executions yet. Submit an aggressive order or step the replay.
                  </td>
                </tr>
              ) : (
                trades.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-800/30">
                    <td className="py-1 pr-2 text-slate-500">{formatTime(t.timestamp)}</td>
                    <td
                      className={`py-1 pr-2 font-semibold ${
                        t.takerSide === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {t.takerSide}
                    </td>
                    <td
                      className={`py-1 pr-2 text-right font-medium ${
                        t.takerSide === 'BUY' ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      ${t.price.toFixed(2)}
                    </td>
                    <td className="py-1 pr-2 text-right text-slate-200">{t.qty}</td>
                    <td className="py-1 text-right text-[10px] text-slate-500">
                      {t.takerOrderId.replace('ORD-', '')} / {t.makerOrderId.replace('ORD-', '')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {activeTab === 'OPEN' && (
          <table className="tabular-nums w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800/60 text-[10px] text-slate-500 uppercase">
                <th className="py-1.5 pr-2">Order ID</th>
                <th className="py-1.5 pr-2">Owner</th>
                <th className="py-1.5 pr-2">Side</th>
                <th className="py-1.5 pr-2 text-right">Price</th>
                <th className="py-1.5 pr-2 text-right">Rem / Qty</th>
                <th className="py-1.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {openOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center font-sans text-slate-500">
                    No resting orders on the book.
                  </td>
                </tr>
              ) : (
                openOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-800/30">
                    <td className="py-1 pr-2 text-slate-300">{o.id}</td>
                    <td className="py-1 pr-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] ${
                          o.owner === 'USER'
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {o.owner}
                      </span>
                    </td>
                    <td
                      className={`py-1 pr-2 font-semibold ${
                        o.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {o.side}
                    </td>
                    <td className="py-1 pr-2 text-right text-slate-200">${o.price.toFixed(2)}</td>
                    <td className="py-1 pr-2 text-right text-slate-300">
                      {o.remainingQty}/{o.qty}
                    </td>
                    <td className="py-1 text-right">
                      <button
                        type="button"
                        onClick={() => onCancelOrder(o.id)}
                        className="inline-flex items-center gap-1 rounded bg-rose-500/15 px-2 py-0.5 text-[10px] text-rose-300 hover:bg-rose-500/30"
                      >
                        <XCircle className="h-3 w-3" />
                        Cancel
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}

        {activeTab === 'HISTORY' && (
          <table className="tabular-nums w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800/60 text-[10px] text-slate-500 uppercase">
                <th className="py-1.5 pr-2">Order ID</th>
                <th className="py-1.5 pr-2">Type</th>
                <th className="py-1.5 pr-2">Side</th>
                <th className="py-1.5 pr-2 text-right">Limit</th>
                <th className="py-1.5 pr-2 text-right">Filled</th>
                <th className="py-1.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/40">
              {orderHistory.map((o) => (
                <tr key={o.id} className="hover:bg-slate-800/30">
                  <td className="py-1 pr-2 text-slate-300">{o.id}</td>
                  <td className="py-1 pr-2 text-slate-400">{o.type}</td>
                  <td
                    className={`py-1 pr-2 font-semibold ${
                      o.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {o.side}
                  </td>
                  <td className="py-1 pr-2 text-right text-slate-300">
                    {o.type === 'MARKET' ? 'MKT' : `$${o.price.toFixed(2)}`}
                  </td>
                  <td className="py-1 pr-2 text-right text-slate-200">
                    {o.filledQty}/{o.qty}
                  </td>
                  <td className="py-1 text-right">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        o.status === 'FILLED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : o.status === 'PARTIAL'
                            ? 'bg-amber-500/20 text-amber-300'
                            : o.status === 'OPEN'
                              ? 'bg-sky-500/20 text-sky-300'
                              : o.status === 'REJECTED'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {activeTab === 'EVENTS' && (
          <div className="space-y-1 font-mono text-[11px]">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start gap-2 rounded px-1.5 py-0.5 hover:bg-slate-800/40"
              >
                <span className="tabular-nums shrink-0 text-slate-600">
                  {formatTime(ev.timestamp)}
                </span>
                <span
                  className={`shrink-0 rounded px-1 text-[10px] font-semibold ${
                    ev.type === 'TRADE'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : ev.type === 'ORDER_REJECTED'
                        ? 'bg-rose-500/15 text-rose-400'
                        : ev.type === 'ORDER_CANCELLED'
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-sky-500/15 text-sky-400'
                  }`}
                >
                  {ev.type.replace('ORDER_', '')}
                </span>
                <span className="text-slate-300">{ev.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
