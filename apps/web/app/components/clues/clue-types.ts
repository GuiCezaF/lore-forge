import type { JSONContent } from "@tiptap/core";

export const clueStyles = [
  "plain-document",
  "handwritten-letter",
  "typewritten-report",
  "newspaper-clipping",
  "confidential-dossier",
] as const;

export type ClueStyle = (typeof clueStyles)[number];

type CampaignClueCommon = {
  campaignId: string;
  createdAt: string;
  gmLabel: string;
  id: string;
  title: string | null;
  updatedAt: string;
  custody?: {
    characterId: string | null;
    characterName: string | null;
    isDormant: boolean;
    updatedAt: string | null;
  };
};

export type CampaignClueImageMetadata = {
  height: number;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
  width: number;
};

export type TextCampaignClueSummary = CampaignClueCommon & {
  kind: "text";
  style: ClueStyle;
};

export type ImageCampaignClueSummary = CampaignClueCommon & {
  image: CampaignClueImageMetadata;
  kind: "image";
};

export type CampaignClueSummary =
  TextCampaignClueSummary | ImageCampaignClueSummary;

export type TextCampaignClue = TextCampaignClueSummary & {
  content: JSONContent;
  privateNotes: string | null;
};

export type ImageCampaignClue = ImageCampaignClueSummary & {
  altText: string;
  privateNotes: string | null;
  transcription: string | null;
};

export type CampaignClue = TextCampaignClue | ImageCampaignClue;

type ClueDraftCommon = {
  gmLabel: string;
  privateNotes: string;
  title: string;
};

export type TextClueDraft = ClueDraftCommon & {
  content: JSONContent;
  kind: "text";
  style: ClueStyle;
};

export type ImageClueDraft = ClueDraftCommon & {
  altText: string;
  file: File | null;
  kind: "image";
  transcription: string;
};

export type ClueDraft = TextClueDraft | ImageClueDraft;

export const emptyClueContent: JSONContent = {
  type: "doc",
  content: [{ type: "paragraph" }],
};

export const emptyTextClueDraft: TextClueDraft = {
  kind: "text",
  gmLabel: "",
  title: "",
  privateNotes: "",
  style: "plain-document",
  content: emptyClueContent,
};
