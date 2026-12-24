export function campaignRoom(campaignId: string): string {
  return `campaign:${campaignId}`;
}

export function campaignGmRoom(campaignId: string): string {
  return `campaign:${campaignId}:gm`;
}

export function campaignUserRoom(campaignId: string, userId: string): string {
  return `campaign:${campaignId}:user:${userId}`;
}

export function userRoom(userId: string): string {
  return `user:${userId}`;
}
