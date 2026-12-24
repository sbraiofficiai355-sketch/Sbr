import { db } from "../firebase";
import { collection, addDoc, getDocs, query, where, doc, setDoc } from "firebase/firestore";
import { VideoResult, SbrPartner, BroadcastLogItem } from "../types";

// Fallback to localStorage if Firestore operations fail
const isLocalStorageAvailable = typeof window !== "undefined" && window.localStorage;

export const saveVideoResult = async (userId: string, video: VideoResult): Promise<string> => {
  try {
    const videoData = {
      ...video,
      userId,
      createdAt: new Date().toISOString()
    };
    const docRef = await addDoc(collection(db, "videoResults"), videoData);
    return docRef.id;
  } catch (error) {
    console.warn("Firestore save failed, falling back to localStorage:", error);
    if (isLocalStorageAvailable) {
      const stored = localStorage.getItem("sbr_video_results") || "[]";
      const list = JSON.parse(stored);
      const newId = `local-${Date.now()}`;
      list.unshift({ ...video, id: newId, userId, createdAt: new Date().toISOString() });
      localStorage.setItem("sbr_video_results", JSON.stringify(list));
      return newId;
    }
    return `temp-${Date.now()}`;
  }
};

export const fetchVideoResults = async (userId: string): Promise<any[]> => {
  try {
    const q = query(collection(db, "videoResults"), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    const results: any[] = [];
    snapshot.forEach((doc) => {
      results.push({ id: doc.id, ...doc.data() });
    });
    return results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (error) {
    console.warn("Firestore fetch failed, returning localStorage:", error);
    if (isLocalStorageAvailable) {
      const stored = localStorage.getItem("sbr_video_results") || "[]";
      const list = JSON.parse(stored);
      return list.filter((item: any) => item.userId === userId);
    }
    return [];
  }
};

export const savePartnerProfile = async (partner: SbrPartner): Promise<void> => {
  try {
    const partnerId = partner.email.replace(/\./g, "_");
    await setDoc(doc(db, "partners", partnerId), partner);
  } catch (error) {
    console.warn("Firestore partner save failed:", error);
    if (isLocalStorageAvailable) {
      const stored = localStorage.getItem("sbr_partners") || "[]";
      const list = JSON.parse(stored) as SbrPartner[];
      const filtered = list.filter((p) => p.email.toLowerCase() !== partner.email.toLowerCase());
      filtered.push(partner);
      localStorage.setItem("sbr_partners", JSON.stringify(filtered));
    }
  }
};

export const fetchPartnersList = async (): Promise<SbrPartner[]> => {
  try {
    const snapshot = await getDocs(collection(db, "partners"));
    const results: SbrPartner[] = [];
    snapshot.forEach((doc) => {
      results.push(doc.data() as SbrPartner);
    });
    if (results.length > 0) return results;
    throw new Error("No partners in DB, use default list");
  } catch (error) {
    console.warn("Firestore partners fetch failed, using local list:", error);
    if (isLocalStorageAvailable) {
      const stored = localStorage.getItem("sbr_partners");
      if (stored) {
        return JSON.parse(stored);
      }
    }
    const defaults: SbrPartner[] = [
      { email: "sinchai010240@gmail.com", tier: "SBR Premium Partner", credits: 250, videosCount: 28, joinedDate: "2026-05-12", isCurrentUser: true },
      { email: "thailand_seller@gln.co.th", tier: "SBR Standard", credits: 15, videosCount: 128, joinedDate: "2026-06-01" },
      { email: "influencer_tiktok_99@gmail.com", tier: "Enterprise Infinite", credits: 898, videosCount: 310, joinedDate: "2026-04-20" },
      { email: "bkk_gadgets_affiliate@outlook.com", tier: "SBR Standard", credits: 0, videosCount: 9, joinedDate: "2026-07-01" },
      { email: "social_master_th@yahoo.com", tier: "SBR Premium Partner", credits: 120, videosCount: 55, joinedDate: "2026-03-15" }
    ];
    if (isLocalStorageAvailable) {
      localStorage.setItem("sbr_partners", JSON.stringify(defaults));
    }
    return defaults;
  }
};
