import Dexie, { type EntityTable } from "dexie";
import type { SiteAnalysis } from "./analyze";
import type { Intent, LeadStatus, Stage } from "./types";

export type Company = {
  id: string;
  dedupKey: string;
  name: string;
  category: string;
  country: string;
  region: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  instagram: string;
  telegram: string;
  whatsapp: string;
  source: string;
  sourceId: string;
  campaignId: string;
  stage: Stage;
  status: LeadStatus;
  score: number;
  suggestedService: string;
  analysis: SiteAnalysis | null;
  analyzedAt: number | null;
  consentToContact: boolean;
  doNotContact: boolean;
  excluded: boolean;
  followUpStep: number;
  lastContactAt: number | null;
  nextActionAt: number | null;
  nextAction: string;
  comments: string;
  aiLikelihood: "" | "low" | "medium" | "high";
  createdAt: number;
  updatedAt: number;
};

export type Message = {
  id: string;
  companyId: string;
  direction: "OUT" | "IN";
  channel: string;
  language: string;
  body: string;
  intent: Intent | null;
  createdAt: number;
};

export type CampaignStatus = "DRAFT" | "RUNNING" | "PAUSED" | "STOPPED" | "DONE";

export type Campaign = {
  id: string;
  name: string;
  country: string;
  region: string;
  city: string;
  categories: string[];
  limit: number;
  siteFilter: "any" | "none" | "has";
  requirePhone: boolean;
  status: CampaignStatus;
  found: number;
  saved: number;
  lastError: string;
  createdAt: number;
};

export type LogEntry = { id?: number; action: string; entity: string; entityId: string; meta: unknown; createdAt: number };
export type Setting = { key: string; value: string };

export const db = new Dexie("client-hunter") as Dexie & {
  companies: EntityTable<Company, "id">;
  messages: EntityTable<Message, "id">;
  campaigns: EntityTable<Campaign, "id">;
  logs: EntityTable<LogEntry, "id">;
  settings: EntityTable<Setting, "key">;
};

db.version(1).stores({
  companies: "id, &dedupKey, status, stage, city, category, campaignId, score, createdAt, nextActionAt",
  messages: "id, companyId, direction, createdAt",
  campaigns: "id, status, createdAt",
  logs: "++id, createdAt",
  settings: "key",
});

export const uid = () => crypto.randomUUID();
