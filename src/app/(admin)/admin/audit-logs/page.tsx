"use client";

import { useEffect, useState } from "react";
import { apiGetAdmin } from "@/lib/api";

type Entry = {
  id: string;
  createdAt: string;
  actorId: string | null;
  actor: { email: string; role: string } | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: {
    request?: { ip?: string; userAgent?: string; method?: string; path?: string; sessionRef?: string; source?: string };
    attemptedEmail?: string;
    sessionRef?: string;
  } | null;
};

export default function AuditLogs() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState({ q: "", scope: "all", cursors: [] as string[] });
  const [page, setPage] = useState<{ logs: Entry[]; next: string | null }>();
  const [error, setError] = useState("");
  const { q, scope, cursors } = query;

  useEffect(() => {
    let active = true;
    setPage(undefined);
    setError("");
    const params = new URLSearchParams({ q, scope });
    if (cursors.length) params.set("cursor", cursors[cursors.length - 1]);
    apiGetAdmin("/admin/audit-logs?" + params)
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (active) setPage(data);
      })
      .catch(() => {
        if (active) setError("Could not load audit logs. Check your admin session and try again.");
      });
    return () => { active = false; };
  }, [query, q, scope, cursors]);

  const button = "rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/5 disabled:opacity-40";
  return (
    <section className="space-y-5 text-white">
      <h1 className="text-2xl font-semibold">Audit logs</h1>
      <p className="text-sm text-white/60">
        Times are in UTC. Expand an event for request and change details. IP addresses may belong to a proxy or shared network.
      </p>
      <form className="flex flex-wrap gap-2" onSubmit={event => {
        event.preventDefault();
        setQuery({ q: search.trim(), scope, cursors: [] });
      }}>
        <select aria-label="Event type" className="input-dark px-3 py-2 text-sm" value={scope}
          onChange={event => setQuery({ q: search.trim(), scope: event.target.value, cursors: [] })}>
          <option value="all">All activity</option>
          <option value="admin">Admin activity</option>
          <option value="login">Admin sign-ins</option>
        </select>
        <input className="input-dark min-w-0 flex-1 px-3 py-2 text-sm" aria-label="Search logs"
          placeholder="Email, action, IP, session or target ID" value={search} maxLength={254}
          onChange={event => setSearch(event.target.value)} />
        <button className="btn-primary px-4 py-2 text-sm">Search</button>
        <button type="button" className={button} onClick={() => setQuery({ q, scope, cursors: [] })}>Refresh</button>
      </form>
      {error && <p role="alert" className="text-red-400">{error}</p>}
      {!page && !error && <p role="status">Loading events…</p>}
      {page && !page.logs.length && <p>No matching events.</p>}
      <div className="divide-y divide-white/10 rounded-xl bg-white/[0.03]">
        {page?.logs.map(row => {
          const { request, attemptedEmail, sessionRef, ...details } = row.metadata ?? {};
          const failed = row.action === "ADMIN_LOGIN_FAILED";
          return (
            <details key={row.id} className="p-4 text-sm [overflow-wrap:anywhere]">
              <summary className="cursor-pointer">
                <span className={failed ? "text-red-400" : "text-violet-300"}>{row.action.replace(/_/g, " ")}</span>
                <time className="ml-3 text-xs text-white/60">{new Date(row.createdAt).toISOString().slice(0,19).replace("T"," ")} UTC</time>
                <div className="mt-2 grid gap-2 md:grid-cols-3">
                  <span>{failed ? "Attempted account · " + attemptedEmail : row.actor ? row.actor.role + " · " + row.actor.email : request?.source || "Actor unavailable"}</span>
                  <span className="text-white/70">{row.targetType} {row.targetId}</span>
                  <span className="font-mono text-white/70">{request?.ip || request?.source || "IP unavailable"}</span>
                </div>
              </summary>
              <div className="mt-3 space-y-2 rounded-lg bg-black/25 p-3 text-white/75">
                <p>Actor ID · {row.actorId || "Unavailable"}</p>
                <p>Session · {request?.sessionRef || sessionRef || "Unavailable"}</p>
                <p>Browser · {request?.userAgent || "Unavailable"}</p>
                {request?.path && <p>{request.method} {request.path}</p>}
                {!!Object.keys(details).length && <pre className="whitespace-pre-wrap text-xs">{JSON.stringify(details, null, 2)}</pre>}
                <p className="text-xs">Event ID · {row.id}</p>
              </div>
            </details>
          );
        })}
      </div>
      {page && <div className="flex items-center justify-between">
        <button className={button} disabled={!cursors.length} onClick={() => setQuery({ q, scope, cursors: cursors.slice(0,-1) })}>Newer</button>
        <span>Page {cursors.length + 1}</span>
        <button className={button} disabled={!page.next} onClick={() => page.next && setQuery({ q, scope, cursors: [...cursors, page.next] })}>Older</button>
      </div>}
    </section>
  );
}
