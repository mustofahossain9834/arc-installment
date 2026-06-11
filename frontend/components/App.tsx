"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther, isAddress, keccak256, toBytes } from "viem";
import { ConnectButton } from "./ConnectButton";
import { SendPanel } from "./SendPanel";
const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
const fmt = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const usd = (w?: bigint) => w === undefined ? "0.00" : Number(formatEther(w)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ZH = ("0x" + "0".repeat(64)) as `0x${string}`;
const ABI = [
  { name: "createPlan", type: "function", stateMutability: "nonpayable", inputs: [{ name: "name", type: "string" }, { name: "price", type: "uint256" }, { name: "periodDays", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "subscribe", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "get", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "provider", type: "address" }, { name: "name", type: "string" }, { name: "price", type: "uint256" }, { name: "periodDays", type: "uint256" }, { name: "subs", type: "uint256" }] }] },
  { name: "expiryOf", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "u", type: "address" }], outputs: [{ type: "uint256" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
function Row({ id, me, busy, write }: { id: bigint; me?: string; busy: boolean; write: (fn: string, args: any[], value?: bigint) => void }) {
  const { data: p } = useReadContract({ address: ADDR, abi: ABI, functionName: "get", args: [id] });
  const { data: exp } = useReadContract({ address: ADDR, abi: ABI, functionName: "expiryOf", args: me ? [id, me as `0x${string}`] : undefined, query: { enabled: !!me } });
  if (!p) return null;
  const active = exp && Number(exp) * 1000 > Date.now();
  return (<div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 flex items-center gap-3 hover:border-rose-500/40 transition-colors"><div className="w-10 h-10 rounded-md bg-rose-500/15 grid place-items-center text-lg shrink-0">📆</div><div className="flex-1 min-w-0"><div className="font-semibold truncate">{p.name || `#${id}`}</div><div className="text-[11px] text-gray-500" style={{ fontFamily: FONT }}>${usd(p.price)} / {p.periodDays.toString()}d · {p.subs.toString()} active{active ? " · yours ✓" : ""}</div></div><button onClick={() => write("subscribe", [id], p.price)} disabled={busy} className="text-xs bg-rose-500 text-white font-bold px-3 py-1.5 rounded-lg hover:opacity-90 disabled:opacity-40 shrink-0">{busy ? "…" : active ? "Renew" : "Pay"}</button></div>);
}
export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<string>("browse");
  const [form, setForm] = useState({ name: "", price: "", days: "30" });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "total" });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if (!isSuccess) return; reset(); setForm({ name: "", price: "", days: "30" }); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming; const n = total !== undefined ? Number(total) : 0;
  const write = (fn: string, args: any[], value?: bigint) => writeContract({ address: ADDR, abi: ABI, functionName: fn as any, args, value });
  return (<div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#0a0a0a]/80 border-b border-gray-800/80 px-5 sm:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="w-10 h-10 rounded-md bg-gradient-to-br from-rose-500 to-rose-700 grid place-items-center text-xl shadow-lg shadow-rose-500/30">📆</span><div className="leading-tight"><div className="text-[15px] font-bold text-rose-100" style={{ fontFamily: FONT }}>Arc Installment</div><div className="text-[10px] text-gray-500" style={{ fontFamily: FONT }}>Pay in installments</div></div></div>
        <ConnectButton />
      </header>
      <main className="flex-1 w-full max-w-md mx-auto px-4 py-10 space-y-7">
        <div className="text-center space-y-2"><h1 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-rose-300 to-rose-400" style={{ fontFamily: FONT }}>Installment plans</h1><p className="text-gray-400 text-sm">Split a purchase into installments and pay each in USDC.</p></div>
        <div className="flex gap-1 bg-gray-900/60 border border-gray-800 rounded-2xl p-1 w-fit mx-auto">{([["browse","Plans"],["new","New"],["send","Send"]] as const).map(([t, label]) => <button key={t} onClick={() => setTab(t as any)} className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${tab === t ? "bg-gradient-to-r from-rose-500 to-rose-600 text-white shadow-lg shadow-rose-500/20" : "text-gray-400 hover:text-gray-200"}`}>{label}</button>)}</div>
        {busy && <div className="text-center text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet…" : "Processing…"}</div>}
        {tab === "browse" && (n > 0 ? <div className="space-y-3">{Array.from({ length: n }, (_, i) => BigInt(n - 1 - i)).map(id => <Row key={id.toString()} id={id} me={address} busy={busy} write={write} />)}</div> : <div className="text-center text-sm text-gray-500 py-10">Nothing yet 📆</div>)}
        {tab === "new" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Plan name" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-rose-500" />
          <div className="grid grid-cols-2 gap-3"><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span><input value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} type="number" placeholder="Price" className="w-full bg-gray-800 border border-gray-700 rounded-xl pl-7 pr-3 py-2.5 text-sm focus:outline-none" /></div><input value={form.days} onChange={e => setForm(f => ({ ...f, days: e.target.value }))} type="number" placeholder="Days" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none" /></div>
          <button onClick={() => write("createPlan", [form.name, parseEther(form.price || "0"), BigInt(form.days || "0")])} disabled={!isConnected || busy || !form.name || !(Number(form.price) > 0)} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 text-white hover:opacity-90 disabled:opacity-40">{busy ? "…" : "Create 📆"}</button>
        </div>}
        {tab === "send" && <SendPanel heading="Send cross-chain" color="rose" />}
      </main>
      <footer className="border-t border-gray-800 py-5 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-rose-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}