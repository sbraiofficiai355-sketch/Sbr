export interface SbrTemplate {
  id: string;
  title: string;
  category: string; // 'all' | 'promotion' | 'review' | 'viral' | 'showcase' | 'custom'
  description: string;
  duration: string; // '9:16' or '16:9'
  audioStyle: string;
  voiceVibe: string; // 'ไทยมาตรฐาน' | 'วัยรุ่น' | 'สุภาพ' | 'ตลกสนุกสนาน' | 'สไตล์พอดแคสต์'
  isSbrPreset: boolean;
}

export interface VideoScene {
  timeRange: string;
  voiceover: string;
  visualDescription: string;
}

export interface VideoResult {
  videoTitle: string;
  slogan: string;
  scenes: VideoScene[];
  estimatedCtr: number;
  estimatedViews: string;
  targetUrl: string;
  templateTitle: string;
}

export interface SbrPartner {
  email: string;
  tier: string; // 'SBR Premium Partner' | 'SBR Standard' | 'Enterprise Infinite'
  credits: number;
  videosCount: number;
  joinedDate: string;
  isCurrentUser?: boolean;
}

export interface BroadcastLogItem {
  id: string;
  title: string;
  relatedProduct: string;
  platform: 'TikTok' | 'IG Reels' | 'YouTube Shorts';
  views: number;
  engagement: number;
  shares: number;
  ctr: number;
}
