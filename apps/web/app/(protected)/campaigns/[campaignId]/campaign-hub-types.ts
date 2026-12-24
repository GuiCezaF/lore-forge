export type CampaignHubMember = {
  userId: string;
  shortCode: string;
  name: string;
  picture?: string;
  role: "player";
};

export type CampaignHubCharacter = {
  id: string;
  ownerUserId: string | null;
  name: string;
  status: string;
  archiveReason: string | null;
  campaignAttachedAt: string | null;
  statusChangedAt: string;
};

export type CampaignHubNpc = {
  id: string;
  name: string;
  npcMode: "narrative" | "threat" | null;
  status: string;
  concept: string | null;
  archiveReason: string | null;
  campaignAttachedAt: string | null;
  statusChangedAt: string;
};

export type CampaignHubDetail = {
  id: string;
  ownerUserId: string | null;
  name: string;
  description: string | null;
  coverImageAssetId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  viewerRole: "gm" | "player";
  playSession: {
    status: "idle" | "active";
    activeSessionId: string | null;
  };
  members: CampaignHubMember[];
  characters: CampaignHubCharacter[];
  npcs?: CampaignHubNpc[];
  spectatorAccess?: {
    isActive: boolean;
  };
};

export type ManagedInvitation = {
  id: string;
  invitedUserId: string;
  invitedUserName: string;
  invitedUserShortCode: string;
  expiresAt: string;
  status?: string;
};

export type EligibleSheet = {
  id: string;
  name: string;
  campaignId: string | null;
  kind: string;
  status: string;
};

export type NpcTemplateOption = {
  id: string;
  name: string;
  status: string;
  campaignId?: string | null;
};

export type HubNotice = {
  tone: "info" | "error";
  text: string;
};
