"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatUSDC, type ActivityEvent, type ActivityKind } from "@labquorum/sdk";
import {
  Activity,
  Award,
  CircleDollarSign,
  Clock,
  FileUp,
  Gavel,
  Hand,
  Rss,
  ShieldAlert,
  UserCheck,
  Vote,
  XCircle,
} from "lucide-react";
import { getLabQuorumClient, shortAddr } from "@/lib/config";

type FeedQuery = {
  bountyId?: number;
  certId?: number;
  actor?: string;
};

const ICONS: Partial<Record<ActivityKind, typeof Activity>> = {
  bounty_created: CircleDollarSign,
  bounty_topped_up: CircleDollarSign,
  bounty_pool_topped_up: CircleDollarSign,
  bounty_deadline_extended: Clock,
  bounty_expired: Clock,
  bounty_cancelled: XCircle,
  bounty_claimed: Hand,
  claim_slashed: ShieldAlert,
  replication_submitted: FileUp,
  submission_rejected: XCircle,
  verdict_committed: Vote,
  verdict_cast: Vote,
  bounty_finalized: Award,
  certificate_minted: Award,
  certificate_disputed: ShieldAlert,
  challenge_opened: Gavel,
  challenge_resolved: Gavel,
  challenge_bond_settled: CircleDollarSign,
  challenge_bond_updated: CircleDollarSign,
  reviewer_registered: UserCheck,
  reviewer_status_updated: UserCheck,
  reviewer_affiliation_updated: UserCheck,
  steward_updated: UserCheck,
};

function usdc(amount?: number): string {
  return amount ? `$${formatUSDC(amount)}` : "";
}

/** Plain-language sentence for one event. Exported for tests and reuse. */
export function describeActivity(e: ActivityEvent): string {
  const who = e.actor ? shortAddr(e.actor) : "Someone";
  const bounty = e.bounty_id !== undefined ? `bounty #${e.bounty_id}` : "a bounty";
  const cert = e.cert_id !== undefined ? `certificate #${e.cert_id}` : "a certificate";
  switch (e.kind) {
    case "bounty_created":
      return `${who} posted ${bounty} with a ${usdc(e.amount)} reward`;
    case "bounty_topped_up":
      return `${who} added ${usdc(e.amount)} to the reward on ${bounty}`;
    case "bounty_pool_topped_up":
      return `${who} added ${usdc(e.amount)} to the reviewer pool on ${bounty}`;
    case "bounty_deadline_extended":
      return `Claim deadline extended on ${bounty}`;
    case "bounty_cancelled":
      return `${bounty[0].toUpperCase()}${bounty.slice(1)} was cancelled`;
    case "bounty_expired":
      return `${bounty[0].toUpperCase()}${bounty.slice(1)} expired unclaimed`;
    case "bounty_claimed":
      return `${who} claimed ${bounty}, bonding ${usdc(e.amount)}`;
    case "claim_slashed":
      return `${who} lost a ${usdc(e.amount)} claim bond on ${bounty}`;
    case "replication_submitted":
      return `${who} submitted a replication report for ${bounty}`;
    case "submission_rejected":
      return `Submission on ${bounty} was rejected${e.detail === "reopened" ? " and the bounty reopened" : ""}`;
    case "verdict_committed":
      return `${who} committed a sealed verdict on ${bounty}`;
    case "verdict_cast":
      return `${who} voted ${e.detail || "a verdict"} on ${bounty}`;
    case "bounty_finalized":
      return `${bounty[0].toUpperCase()}${bounty.slice(1)} finalized as ${e.detail || "settled"}`;
    case "certificate_minted":
      return `${cert[0].toUpperCase()}${cert.slice(1)} issued to ${who} (${e.detail || "outcome recorded"})`;
    case "certificate_disputed":
      return `${cert[0].toUpperCase()}${cert.slice(1)} flagged as disputed`;
    case "challenge_opened":
      return `${who} opened challenge #${e.challenge_id} against ${cert}${e.amount ? `, bonding ${usdc(e.amount)}` : ""}`;
    case "challenge_bond_settled":
      return e.detail === "refunded"
        ? `Challenge #${e.challenge_id} bond of ${usdc(e.amount)} refunded to ${who}`
        : `Challenge #${e.challenge_id} bond of ${usdc(e.amount)} paid to replicator ${who}`;
    case "challenge_bond_updated":
      return e.amount ? `Challenge bond set to ${usdc(e.amount)}` : "Challenge bond removed";
    case "challenge_resolved":
      return `Challenge #${e.challenge_id} on ${cert} was ${e.detail === "Upheld" ? "upheld" : "rejected"}`;
    case "reviewer_registered":
      return `${who} joined the ${e.domain || ""} reviewer pool`.replace("  ", " ");
    case "reviewer_status_updated":
      return `${who} was marked ${e.detail || "updated"}`;
    case "reviewer_affiliation_updated":
      return `${who} updated their affiliation`;
    case "steward_updated":
      return e.actor ? `${who} became steward of ${e.domain}` : `Steward for ${e.domain} was removed`;
    default:
      return e.kind;
  }
}

function timeAgo(at: number): string {
  const secs = Math.max(0, Math.floor(Date.now() / 1000) - at);
  if (secs < 60) return "just now";
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

function eventHref(e: ActivityEvent): string | null {
  if (e.kind.startsWith("challenge_") && e.cert_id !== undefined) return `/challenges?cert=${e.cert_id}`;
  if ((e.kind === "certificate_minted" || e.kind === "certificate_disputed") && e.cert_id !== undefined)
    return `/certificates/${e.cert_id}`;
  if (e.bounty_id !== undefined) return `/bounties/${e.bounty_id}`;
  if (e.actor && e.kind.startsWith("reviewer_")) return `/reviewers/${e.actor}`;
  if (e.kind === "steward_updated") return "/steward";
  if (e.actor && e.kind === "certificate_minted") return `/replicators/${e.actor}`;
  return null;
}

/** Atom feed URL on the indexer for the same query, for feed readers. */
export function activityFeedUrl(indexerUrl: string, query?: FeedQuery): string {
  const qs = new URLSearchParams();
  if (query?.bountyId !== undefined) qs.set("bounty_id", String(query.bountyId));
  if (query?.certId !== undefined) qs.set("cert_id", String(query.certId));
  if (query?.actor) qs.set("actor", query.actor);
  const s = qs.toString();
  return `${indexerUrl.replace(/\/$/, "")}/api/v1/activity/feed.xml${s ? `?${s}` : ""}`;
}

export function ActivityFeed({
  query,
  limit = 10,
  title = "Recent activity",
}: {
  query?: FeedQuery;
  limit?: number;
  title?: string;
}) {
  const [events, setEvents] = useState<ActivityEvent[] | null>(null);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState(false);
  const bountyId = query?.bountyId;
  const certId = query?.certId;
  const actor = query?.actor;

  useEffect(() => {
    let active = true;
    getLabQuorumClient()
      .listActivity({ bountyId, certId, actor, limit })
      .then((page) => {
        if (!active) return;
        setEvents(page.events);
        setTotal(page.total);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [bountyId, certId, actor, limit]);

  return (
    <section className="rounded-xl border border-[#dfdcd3] bg-white p-5" data-testid="activity-feed">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Activity className="h-4 w-4 text-[#1e40af]" /> {title}
          {total > 0 && <span className="text-xs font-normal text-[#525b6c]">({total} events)</span>}
        </h2>
        {!failed && (
          <a
            href={activityFeedUrl(getLabQuorumClient().config.indexerUrl, query)}
            target="_blank"
            rel="noreferrer"
            title="Follow this activity in a feed reader (Atom)"
            className="inline-flex items-center gap-1 text-xs text-[#1e40af] hover:underline"
          >
            <Rss className="h-3.5 w-3.5" /> Subscribe
          </a>
        )}
      </div>
      {failed ? (
        <p className="mt-3 text-xs text-[#525b6c]">Activity needs the indexer, which is unreachable right now.</p>
      ) : events === null ? (
        <p className="mt-3 text-xs text-[#525b6c]">Loading activity…</p>
      ) : events.length === 0 ? (
        <p className="mt-3 text-xs text-[#525b6c]">No activity yet.</p>
      ) : (
        <ol className="mt-3 space-y-2">
          {events.map((e) => {
            const Icon = ICONS[e.kind] ?? Activity;
            const href = eventHref(e);
            const text = describeActivity(e);
            return (
              <li key={e.id} className="flex items-start gap-2 text-xs">
                <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#525b6c]" />
                <span className="flex-1">
                  {href ? (
                    <Link href={href} className="text-[#14181f] hover:text-[#1e40af] hover:underline">
                      {text}
                    </Link>
                  ) : (
                    text
                  )}
                </span>
                <span
                  className="shrink-0 font-mono text-[11px] text-[#525b6c]"
                  title={`Ledger ${e.ledger} · ${new Date(e.at * 1000).toISOString()}`}
                >
                  {timeAgo(e.at)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
