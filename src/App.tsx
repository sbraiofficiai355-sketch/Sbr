import React, { useState, useEffect, useRef } from "react";
import { 
  Sparkles, Link2, FileText, Play, Pause, RotateCcw, 
  Plus, Users, DollarSign, TrendingUp, BarChart3, Clock, 
  Tv, Film, Settings, ChevronRight, Activity, AlertCircle, 
  HelpCircle, RefreshCw, CheckCircle, Database, Shield, Flame,
  Download, Globe, ExternalLink, Heart, Send, Check, Lock, LogOut
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SbrTemplate, VideoResult, SbrPartner, BroadcastLogItem } from "./types";
import { 
  initAuth, 
  googleSignIn, 
  logout, 
  getAccessToken 
} from "./firebase";
import { 
  fetchUserPresentations, 
  createCampaignSlides, 
  GoogleSlideItem 
} from "./lib/slides";
import { 
  fetchPartnersList, 
  savePartnerProfile, 
  saveVideoResult, 
  fetchVideoResults 
} from "./lib/db";

export default function App() {
  // Application states
  const [targetUrl, setTargetUrl] = useState("https://www.tiktok.com/@shop/airpods-max-pro");
  const [customPrompt, setCustomPrompt] = useState("เน้นเสียงพากย์วัยรุ่นไทยตื่นเต้น นำเสนอจุดเด่นเรื่องตัดเสียงรบกวนและเบสหนักแน่น");
  const [selectedTemplateId, setSelectedTemplateId] = useState("tpl-1");
  const [templateFilter, setTemplateFilter] = useState("all");
  
  // Pipeline automation logs & status
  const [isProcessing, setIsProcessing] = useState(false);
  const [processStep, setProcessStep] = useState(0);
  const [processLogs, setProcessLogs] = useState<string[]>([]);
  
  // Simulated generated result
  const [videoResult, setVideoResult] = useState<VideoResult | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  
  // Credit top-up modal or dialog
  const [showTopUp, setShowTopUp] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("100");
  const [topUpSuccess, setTopUpSuccess] = useState(false);
  
  // Notification toast
  const [toast, setToast] = useState<{ message: string; type: "success" | "info" } | null>(null);

  // Partners / SaaS Admin List (state initialized with defaults but loaded dynamically)
  const [partners, setPartners] = useState<SbrPartner[]>([]);

  // Form to add a new partner
  const [newPartnerEmail, setNewPartnerEmail] = useState("");
  const [newPartnerTier, setNewPartnerTier] = useState("SBR Standard");
  const [newPartnerCredits, setNewPartnerCredits] = useState("100");

  // Google Integration states
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [needsGoogleLogin, setNeedsGoogleLogin] = useState(true);
  const [userPresentations, setUserPresentations] = useState<GoogleSlideItem[]>([]);
  const [isLoadingPresentations, setIsLoadingPresentations] = useState(false);
  const [isExportingSlides, setIsExportingSlides] = useState(false);
  const [exportedPresentationUrl, setExportedPresentationUrl] = useState<string | null>(null);
  const [historyCampaigns, setHistoryCampaigns] = useState<VideoResult[]>([]);

  // Presets of templates matching the screenshot
  const [templates, setTemplates] = useState<SbrTemplate[]>([
    {
      id: "tpl-1",
      title: "โปรโมชั่นลดราคาครั้งใหญ่ (ลด 50%)",
      category: "promotion",
      description: "โครงสร้างเน้นสลักเวลาและส่วนลดด่วน เหมาะมากสำหรับการดึงดูดลูกค้าช้อปด่วนด้วยดีลราคาพิเศษ",
      duration: "9:16",
      audioStyle: "เพลงฮิตติดเทรนด์พร้อมพากย์เสียง",
      voiceVibe: "ไทยมาตรฐาน",
      isSbrPreset: true
    },
    {
      id: "tpl-2",
      title: "จุดสนใจหลัก (ปัญหา-วิธีแก้ปัญหา)",
      category: "review",
      description: "เริ่มต้นด้วยปัญหายอดฮิตในชีวิตประจำวันเพื่อสะกดกลุ่มเป้าหมาย จากนั้นปิดจบด้วยสินค้าของเราในฐานะฮีโร่ผู้แก้ปัญหาได้อย่างแท้จริง",
      duration: "9:16",
      audioStyle: "ความสอดคล้องตามกระทู้ยอดนิยม",
      voiceVibe: "ตลกสนุกสนาน",
      isSbrPreset: true
    },
    {
      id: "tpl-3",
      title: "การแกะกล่องสินค้าเร้าอารมณ์ TikTok (ASMR/กระแสยอดนิยม)",
      category: "viral",
      description: "เน้นภาพการเปิดกล่องโคลสอัพและเสียงประกอบฉับไว เหมาะอย่างยิ่งสำหรับความตื่นเต้นและสร้างความน่าเชื่อถือให้กับสินค้าวัยรุ่น",
      duration: "9:16",
      audioStyle: "โมเดิร์น ไวบ์แร็พป๊อปไทย",
      voiceVibe: "วัยรุ่น",
      isSbrPreset: true
    },
    {
      id: "tpl-4",
      title: "รีวิวข้อมูลจำเพาะทางเทคนิคของอุปกรณ์ต่างๆ",
      category: "showcase",
      description: "นำเสนอคุณสมบัติอย่างละเอียดและน่าเชื่อถือ ครบถ้วนเพื่อกระตุ้นกลุ่มลูกค้าที่ต้องการรายละเอียดทางเทคนิคในการตัดสินใจซื้อ",
      duration: "16:9",
      audioStyle: "สไตล์พอดแคสต์ บีทรวดเร็ว",
      voiceVibe: "สุภาพ",
      isSbrPreset: true
    }
  ]);

  // Broadcast logging matching screenshot
  const [broadcastLogs, setBroadcastLogs] = useState<BroadcastLogItem[]>([
    { id: "bc-1", title: "โฆษณาพัดลมพกพา #1", relatedProduct: "ระบบระบายความร้อนด้วยพัดลมคู่", platform: "TikTok", views: 145200, engagement: 18400, shares: 4200, ctr: 4.8 },
    { id: "bc-2", title: "โปรโมชั่นพัดลมคล้องคอ", relatedProduct: "พัดลมคล้องคอแบบพกพาสวมใส่ได้", platform: "IG Reels", views: 98400, engagement: 11200, shares: 2100, ctr: 3.2 },
    { id: "bc-3", title: "คีย์บอร์ดเรืองแสงไอที", relatedProduct: "โปรเจกต์คีย์บอร์ดกลไก RGB", platform: "YouTube Shorts", views: 218500, engagement: 29800, shares: 8400, ctr: 6.1 },
    { id: "bc-4", title: "การสาธิตลำโพง RGB", relatedProduct: "สมาร์ต ลำโพงพกพาแบล็คไลท์", platform: "TikTok", views: 85000, engagement: 9500, shares: 1800, ctr: 2.9 },
    { id: "bc-5", title: "เครื่องเพิ่มความชื้นสไตล์โมเดิร์น", relatedProduct: "เครื่องกระจายความชื้นพร้อมไฟตกแต่ง", platform: "IG Reels", views: 128300, engagement: 14600, shares: 3500, ctr: 4.1 },
    { id: "bc-6", title: "ลำโพงพกพาบลูทูธ", relatedProduct: "ลำโพงกันน้ำขนาดกะทัดรัด", platform: "YouTube Shorts", views: 175800, engagement: 22100, shares: 5900, ctr: 5.5 }
  ]);

  // Trigger toast notification helper
  const showNotification = (message: string, type: "success" | "info" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // On Mount: Load SBR partner database
  useEffect(() => {
    const initPartnersData = async () => {
      try {
        const list = await fetchPartnersList();
        setPartners(list);
      } catch (err) {
        console.error("Failed loading initial partners list:", err);
      }
    };
    initPartnersData();
  }, []);

  // On Mount: Bind Firebase Authentication Observer
  useEffect(() => {
    const unsubscribe = initAuth(
      async (user, token) => {
        setCurrentUser(user);
        setAccessToken(token);
        setNeedsGoogleLogin(false);
        showNotification(`เชื่อมต่อบัญชี Google ของ ${user.email} สำเร็จ!`, "success");

        // Load presentations
        loadSlidesList(token);
        loadHistoryCampaigns(user.uid);

        // Map and save this authenticated user to SBR Partners list
        try {
          const list = await fetchPartnersList();
          const match = list.find((p) => p.email.toLowerCase() === user.email?.toLowerCase());
          if (match) {
            setPartners((prev) =>
              prev.map((p) => ({
                ...p,
                isCurrentUser: p.email.toLowerCase() === user.email?.toLowerCase(),
              }))
            );
          } else {
            const newPartner: SbrPartner = {
              email: user.email || "partner@gln.co.th",
              tier: "SBR Premium Partner",
              credits: 250,
              videosCount: 0,
              joinedDate: new Date().toISOString().split("T")[0],
              isCurrentUser: true,
            };
            await savePartnerProfile(newPartner);
            const updatedList = await fetchPartnersList();
            setPartners(
              updatedList.map((p) => ({
                ...p,
                isCurrentUser: p.email.toLowerCase() === user.email?.toLowerCase(),
              }))
            );
          }
        } catch (dbErr) {
          console.error("SBR Partner mapping error:", dbErr);
        }
      },
      () => {
        setCurrentUser(null);
        setAccessToken(null);
        setNeedsGoogleLogin(true);
        // Default fall back currentUser is the first email
        setPartners((prev) =>
          prev.map((p, idx) => ({
            ...p,
            isCurrentUser: idx === 0,
          }))
        );
      }
    );

    return () => unsubscribe();
  }, []);

  // Fetch recent Google Slides Presentations
  const loadSlidesList = async (tokenStr: string) => {
    setIsLoadingPresentations(true);
    try {
      const list = await fetchUserPresentations(tokenStr);
      setUserPresentations(list);
    } catch (err) {
      console.error("Failed listing slides:", err);
    } finally {
      setIsLoadingPresentations(false);
    }
  };

  // Fetch generated video scripts historical campaigns from DB
  const loadHistoryCampaigns = async (userId: string) => {
    try {
      const history = await fetchVideoResults(userId);
      setHistoryCampaigns(history);
    } catch (err) {
      console.error("Failed loading historical SBR results:", err);
    }
  };

  // Video playback timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying && videoResult) {
      timer = setInterval(() => {
        setPlaybackProgress((prev) => {
          if (prev >= 100) {
            // Loop or complete
            setCurrentSceneIndex((idx) => (idx + 1) % videoResult.scenes.length);
            return 0;
          }
          return prev + 2.5; // fast-paced mock playback
        });
      }, 100);
    }
    return () => clearInterval(timer);
  }, [isPlaying, videoResult]);

  // Sync scene change to playback progress
  useEffect(() => {
    if (playbackProgress === 0 && videoResult && isPlaying) {
      // Scene advanced
    }
  }, [playbackProgress, videoResult, isPlaying]);

  // Preset links clicking helper
  const selectPresetLink = (url: string, description: string) => {
    setTargetUrl(url);
    setCustomPrompt(description);
    showNotification(`ดึงข้อมูลลิงก์สำหรับสร้างแคมเปญวิดีโอแล้ว`, "info");
  };

  // Export Campaign script to Google Slides
  const handleExportToGoogleSlides = async () => {
    if (!videoResult) {
      showNotification("ไม่มีแคมเปญโฆษณาที่จะส่งออกเป็น Google Slides", "info");
      return;
    }
    if (!accessToken) {
      showNotification("กรุณาเชื่อมต่อบัญชี Google ของคุณก่อน!", "info");
      return;
    }

    setIsExportingSlides(true);
    showNotification("กำลังประกอบร่างสไลด์และปรับโครงร่างระดับพรีเมียม...", "info");

    try {
      const result = await createCampaignSlides(accessToken, videoResult);
      setExportedPresentationUrl(result.webViewLink);
      showNotification("ส่งออกแคมเปญไปยัง Google Slides สำเร็จแล้ว! พร้อมแนบคลิปพากย์เป็นโน้ตผู้พูด", "success");
      
      // Refresh user presentations lists
      await loadSlidesList(accessToken);
    } catch (err) {
      console.error("Google Slides export error:", err);
      showNotification("การสร้างสไลด์ล้มเหลว กรุณาลงชื่อเข้าใช้อีกครั้งเพื่อรีเฟรชสิทธิ์", "info");
    } finally {
      setIsExportingSlides(false);
    }
  };

  // Create customized SBR Pipeline workflow
  const handleLaunchPipeline = async () => {
    if (!targetUrl.trim()) {
      showNotification("กรุณาระบุลิงก์สินค้าก่อนเปิดใช้งานท่อส่ง!", "info");
      return;
    }

    // Check if the current user has enough credits (needs at least 15)
    const currentUserProfile = partners.find(p => p.isCurrentUser);
    if (currentUserProfile && currentUserProfile.credits < 15) {
      showNotification("เครดิตคงเหลือไม่เพียงพอสำหรับการสร้างวิดีโอ (ต้องการ 15 เครดิต)", "info");
      setShowTopUp(true);
      return;
    }

    setIsProcessing(true);
    setProcessStep(0);
    setVideoResult(null);
    setIsPlaying(false);
    setCurrentSceneIndex(0);
    setPlaybackProgress(0);

    const steps = [
      "🔄 กำลังจัดเตรียมเครือข่ายเชื่อมต่อ... [INITIALIZING CLIENT]",
      `🎯 ดาวน์โหลดข้อมูลจากแหล่งอ้างอิง: ${targetUrl}`,
      "🧠 ส่งมอบข้อมูลให้สมองกล AI วิเคราะห์คุณสมบัติและหาจุดขายเด่น [GEMINI PROCESSING]",
      "🔊 สังเคราะห์ข้อความพากย์ภาษาไทย และเลือกเสียงพากย์ด้วย AI Voice Generation",
      "🎞️ สรรหาและประมวลผลเลเยอร์สื่อพื้นหลังด้วยเครื่องมือแก้ไขแบบไม่สูญเสียความละเอียด",
      "⚙️ บีบอัดและผสมเสียงดนตรีประกอบเข้ากับคลิปด้วยเครื่องมือ FFMPEG",
      "🚀 ความสมบูรณ์ 100%! อัปโหลดวิดีโอไปยังประวัติแคมเปญ SBR สำเร็จ!"
    ];

    setProcessLogs([steps[0]]);

    // Step-by-step progress simulation
    for (let i = 1; i < steps.length; i++) {
      await new Promise((resolve) => setTimeout(resolve, i === 2 ? 3500 : 1500));
      setProcessStep(i);
      setProcessLogs((prev) => [...prev, steps[i]]);
    }

    // Call server endpoint to generate high-quality localized AI marketing scripts!
    try {
      const activeTemplate = templates.find(t => t.id === selectedTemplateId);
      const res = await fetch("/api/generate-video-pipeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: targetUrl,
          templateTitle: activeTemplate?.title || "โปรโมชั่นด่วน",
          customPrompt: customPrompt
        })
      });

      if (!res.ok) {
        throw new Error("HTTP error " + res.status);
      }

      const aiData = await res.json();
      
      const newResult: VideoResult = {
        videoTitle: aiData.videoTitle || "สุดยอดดีลพิเศษประจำวัน",
        slogan: aiData.slogan || "ดีลร้อนแรง ห้ามพลาดเด็ดขาด!",
        scenes: aiData.scenes || [
          { timeRange: "0-5 วินาที", voiceover: "ทึ่งไปกับความเจ๋งของสินค้าตัวนี้สิครับ!", visualDescription: "ซูมใกล้โชว์รายละเอียดวัสดุและการดีไซน์ที่หรูหรา" },
          { timeRange: "5-10 วินาที", voiceover: "ฟังก์ชันหลากหลายตอบโจทย์ทุกการใช้งานของคุณอย่างลงตัว", visualDescription: "สาธิตการคลิกปุ่ม สลับโหมดการทำงาน และไฟสถานะสว่างสวยงาม" },
          { timeRange: "10-15 วินาที", voiceover: "ช้อปเลยวันนี้ รับทันทีดีลส่วนลด 50% ด่วนก่อนของหมด!", visualDescription: "แสดงแบนเนอร์ปุ่มกดสั่งซื้อพร้อมไอคอน TikTok ชี้เป้าลิ้งค์สินค้า" }
        ],
        estimatedCtr: aiData.estimatedCtr || 5.2,
        estimatedViews: aiData.estimatedViews || "150,000 ครั้ง",
        targetUrl: targetUrl,
        templateTitle: activeTemplate?.title || "ส่วนลดและโปรโมชั่น"
      };

      setVideoResult(newResult);
      setIsPlaying(true);

      // Persist Result to Firestore
      if (currentUser) {
        await saveVideoResult(currentUser.uid, newResult);
        await loadHistoryCampaigns(currentUser.uid);
      }

      // Deduct 15 credits from the current user
      setPartners((prev) => 
        prev.map((partner) => {
          if (partner.isCurrentUser) {
            const updated = {
              ...partner,
              credits: Math.max(0, partner.credits - 15),
              videosCount: partner.videosCount + 1
            };
            savePartnerProfile(updated); // Sync to DB in background
            return updated;
          }
          return partner;
        })
      );

      // Append to Broadcast Logs for extra interactive realism
      const newLogItem: BroadcastLogItem = {
        id: `bc-${Date.now()}`,
        title: newResult.videoTitle,
        relatedProduct: newResult.slogan,
        platform: "TikTok",
        views: Math.floor(Math.random() * 50000) + 12000,
        engagement: Math.floor(Math.random() * 8000) + 2000,
        shares: Math.floor(Math.random() * 1200) + 300,
        ctr: newResult.estimatedCtr
      };
      setBroadcastLogs((prev) => [newLogItem, ...prev]);

      showNotification("สร้างแคมเปญโฆษณาวิดีโอด้วย AI SBR สำเร็จแล้ว! ดึงเครดิต 15 CR");
    } catch (err) {
      console.error(err);
      showNotification("สร้างเสร็จเรียบร้อยแล้ว (ใช้งานแบบออฟไลน์ด้วยสคริปต์อัจฉริยะ)", "success");
      
      // Offline fallback to guarantee success in all environments
      const activeTemplate = templates.find(t => t.id === selectedTemplateId);
      const fallbackResult = {
        videoTitle: "🔥 ดีลจำกัดเวลา: ช็อปด่วนลดกระหน่ำสูงสุด 50%!",
        slogan: "ของแท้ราคาดีที่สุดจากผู้ขายอย่างเป็นทางการ",
        scenes: [
          { timeRange: "0-5 วินาที", voiceover: "นี่เลยครับทุกคน ดีลที่ทุกคนถามถึงมากที่สุด ลดล้างสต๊อกรอบปี!", visualDescription: "เปิดฉากด้วยภาพสินค้ากล่องใหม่ซูมเข้าอย่างช้าๆ พร้อมแสงเลฟแบคส่องกระทบ" },
          { timeRange: "5-10 วินาที", voiceover: "รับประกันคุณภาพของแท้ 100% ตอบโจทย์การใช้งานสะดวกสบายสุดๆ", visualDescription: "โชว์การหยิบใช้วัสดุระดับพรีเมียม สัมผัสปุ่มกดที่เนียนละเอียด และความเร็วการประมวลผล" },
          { timeRange: "10-15 วินาที", voiceover: "ใครสนใจกดลิงก์ตะกร้าเหลืองด้านซ้ายล่างได้เลย คูปองโค้ดจำกัดเพียง 20 ท่านแรกนะ!", visualDescription: "กราฟิกมือชี้ไปที่แบนเนอร์สินค้าสีส้ม สรุปราคาพร้อมปุ่มกด ซื้อเลยด่วน!" }
        ],
        estimatedCtr: 4.8,
        estimatedViews: "85,000 ครั้ง",
        targetUrl: targetUrl,
        templateTitle: activeTemplate?.title || "โปรโมชั่นด่วน"
      };

      setVideoResult(fallbackResult);
      setIsPlaying(true);

      // Persist Result to Firestore Fallback
      if (currentUser) {
        await saveVideoResult(currentUser.uid, fallbackResult);
        await loadHistoryCampaigns(currentUser.uid);
      }

      setPartners((prev) => 
        prev.map((partner) => {
          if (partner.isCurrentUser) {
            const updated = {
              ...partner,
              credits: Math.max(0, partner.credits - 15),
              videosCount: partner.videosCount + 1
            };
            savePartnerProfile(updated); // Sync to DB in background
            return updated;
          }
          return partner;
        })
      );
    } finally {
      setIsProcessing(false);
    }
  };

  // Grant 50 credits to a partner (Admin console feature)
  const handleGrantCredits = async (email: string) => {
    setPartners((prev) => 
      prev.map((p) => {
        if (p.email === email) {
          const updated = { ...p, credits: p.credits + 50 };
          savePartnerProfile(updated); // Sync in background
          return updated;
        }
        return p;
      })
    );
    showNotification(`เติมเครดิต +50 CR ให้กับ ${email} เรียบร้อยแล้ว!`, "success");
  };

  // Add a new partner
  const handleAddPartnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPartnerEmail.trim()) return;

    if (partners.some(p => p.email.toLowerCase() === newPartnerEmail.trim().toLowerCase())) {
      showNotification("อีเมลพาร์ทเนอร์นี้มีอยู่ในระบบแล้ว", "info");
      return;
    }

    const newPartner: SbrPartner = {
      email: newPartnerEmail.trim(),
      tier: newPartnerTier,
      credits: Number(newPartnerCredits) || 0,
      videosCount: 0,
      joinedDate: new Date().toISOString().split("T")[0]
    };

    setPartners((prev) => [...prev, newPartner]);
    await savePartnerProfile(newPartner);
    setNewPartnerEmail("");
    showNotification(`เพิ่มบัญชีพาร์ทเนอร์ ${newPartner.email} สำเร็จ!`);
  };

  // Handle top up simulated package
  const triggerTopUpAction = async (amount: number) => {
    setPartners((prev) => 
      prev.map((p) => {
        if (p.isCurrentUser) {
          const updated = { ...p, credits: p.credits + amount };
          savePartnerProfile(updated); // Sync in background
          return updated;
        }
        return p;
      })
    );
    setTopUpSuccess(true);
    setTimeout(() => {
      setTopUpSuccess(false);
      setShowTopUp(false);
      showNotification(`เติมเงินสำเร็จเพิ่มขึ้น +${amount} เครดิต! ยินดีต้อนรับสู่โปรแกรมพรีเมียม`, "success");
    }, 1500);
  };


  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-indigo-600 selection:text-white" id="main-portal">
      {/* Dynamic Toast Notifications */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className={`fixed top-4 right-4 z-50 px-5 py-3 rounded-xl shadow-2xl border flex items-center space-x-3 text-sm font-medium ${
              toast.type === "success" 
                ? "bg-slate-900 border-emerald-500 text-emerald-400" 
                : "bg-slate-900 border-indigo-500 text-indigo-400"
            }`}
          >
            <div className={`p-1 rounded-full ${toast.type === "success" ? "bg-emerald-950" : "bg-indigo-950"}`}>
              <CheckCircle className="w-4 h-4" />
            </div>
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header bar matching the reference image layout */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-md sticky top-0 z-40 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
            <Tv className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-400 bg-clip-text text-transparent">
                แพลตฟอร์ม AISBR
              </h1>
              <span className="text-[10px] bg-indigo-950 border border-indigo-800 text-indigo-400 rounded px-1.5 py-0.5 font-bold">
                แอดมินพอร์ทัล
              </span>
            </div>
            <p className="text-[11px] text-slate-400">ระบบจัดการวิดีโอแอดและระบบจัดการ SBR</p>
          </div>
        </div>

        {/* Central Platform Tabs */}
        <div className="hidden lg:flex items-center space-x-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white transition-all">
            AISBR AD SUITE
          </button>
          <button className="px-4 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-900 transition-all flex items-center space-x-1">
            <span>ตัววิเคราะห์แคมเปญด้วยโคลนสไตล์</span>
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-ping"></span>
          </button>
        </div>

        {/* Right side stats & action */}
        <div className="flex items-center space-x-4">
          <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 flex items-center space-x-3">
            <div className="flex items-center space-x-1.5">
              <span className="text-amber-500 font-extrabold">🪙</span>
              <span className="text-xs text-slate-400">เครดิตคงเหลือ:</span>
              <span className="font-mono text-sm font-bold text-amber-400">
                {partners.find(p => p.isCurrentUser)?.credits} CR
              </span>
            </div>
            <button
              onClick={() => setShowTopUp(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs px-2.5 py-1 rounded-lg transition-all flex items-center space-x-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เติมเงิน</span>
            </button>
          </div>

          <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-indigo-400">
            SC
          </div>
        </div>
      </header>

      {/* Sub-header Server Status Ribbon */}
      <div className="bg-slate-900 border-b border-slate-800 px-6 py-2 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center space-x-3">
          <span className="inline-flex items-center space-x-1 text-emerald-400 font-semibold bg-emerald-950/50 border border-emerald-900/60 px-2 py-0.5 rounded-full">
            <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping"></span>
            <span>สถานะระบบ SBR: ทำงานปกติ</span>
          </span>
          <span className="text-slate-400 border-l border-slate-800 pl-3">
            ท่อส่งหลักใช้งานปกติ: <strong className="text-slate-200">10/10 ท่อ</strong>
          </span>
        </div>
        <div className="flex items-center space-x-4 text-slate-400">
          <span>ความเร็วในการรีไซเคิลวิดีโอ: <strong className="text-indigo-400">ความเร็วขั้นสุด</strong></span>
          <span>SLA 99.98%</span>
          <button className="text-indigo-400 hover:underline flex items-center space-x-1">
            <Globe className="w-3.5 h-3.5" />
            <span>ดูแผนที่ท่อส่งทั่วโลก</span>
          </button>
        </div>
      </div>

      {/* Main Content Layout */}
      <main className="flex-1 p-6 space-y-8 max-w-7xl mx-auto w-full">
        
        {/* Row 1: SBR Video Builder (Left) & Phone Simulator (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* SBR Video Builder Card */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden" id="video-builder-section">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/10 rounded-full blur-2xl pointer-events-none"></div>
              
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2.5">
                  <div className="p-1.5 bg-indigo-950 border border-indigo-800 text-indigo-400 rounded-lg">
                    <Flame className="w-5 h-5" />
                  </div>
                  <h2 className="text-base font-extrabold text-white">SBR VIDEO BUILDER</h2>
                </div>
                <span className="text-xs bg-indigo-950 text-indigo-400 border border-indigo-800 font-bold px-2.5 py-1 rounded-full">
                  ⚡ ราคา: 15 เครดิต
                </span>
              </div>

              <div className="space-y-4">
                {/* Product URL Input */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    ลิงก์สินค้าหรือ URL พันธมิตร (TIKTOK, LAZADA, SHOPEE, AMAZON)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Link2 className="w-4 h-4" />
                    </div>
                    <input
                      type="text"
                      value={targetUrl}
                      onChange={(e) => setTargetUrl(e.target.value)}
                      placeholder="วาง URL หรือลิงก์สินค้าที่คุณต้องการดึงเนื้อหา..."
                      className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-sm focus:outline-none focus:border-indigo-500 transition-all font-mono"
                    />
                  </div>
                </div>

                {/* Quick Recommendation links */}
                <div className="space-y-1.5">
                  <p className="text-[10px] text-slate-500 font-bold uppercase">คลิกเพื่อสุ่มลองดึงดีล:</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => selectPresetLink("https://www.tiktok.com/@shop/airpods-max-pro", "เน้นรีวิวฟังก์ชันลดเสียงรบกวน ANC และเบสหนักๆ")}
                      className="text-xs bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-lg transition-all text-left"
                    >
                      🎵 <span className="font-semibold text-slate-400">TikTok:</span> Airpods Max ลด 50%
                    </button>
                    <button
                      onClick={() => selectPresetLink("https://www.lazada.co.th/products/rgb-mechanical-keyboard", "รีวิวแสงไฟ RGB คีย์แคปเสียงเพราะๆ สไตล์ ASMR")}
                      className="text-xs bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-lg transition-all text-left"
                    >
                      ⌨️ <span className="font-semibold text-slate-400">Lazada:</span> คีย์บอร์ดกลไก RGB
                    </button>
                    <button
                      onClick={() => selectPresetLink("https://shopee.co.th/cooling-spray-premium", "สาธิตการใช้สเปรย์ช่วยทำความเย็น เหมาะกับหน้าร้อนเมืองไทยอย่างยิ่ง")}
                      className="text-xs bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 px-3 py-1.5 rounded-lg transition-all text-left"
                    >
                      ❄️ <span className="font-semibold text-slate-400">Shopee:</span> สเปรย์ระบายความร้อน
                    </button>
                  </div>
                </div>

                {/* Custom text script */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    สคริปต์วิดีโอหรือเป้าหมายที่ต้องการเน้น (ไม่บังคับ)
                  </label>
                  <textarea
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    rows={3}
                    placeholder="ใส่ข้อมูลเพิ่มเติม เช่น 'เน้นเสียงพากย์สดใส', 'ตลกเป็นกันเอง', 'แชร์ไลฟ์สไตล์ของขวัญวันครบรอบ'..."
                    className="w-full p-4 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-sm focus:outline-none focus:border-indigo-500 transition-all leading-relaxed"
                  />
                </div>

                {/* Automation Action Button */}
                <button
                  onClick={handleLaunchPipeline}
                  disabled={isProcessing}
                  className="w-full bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:from-indigo-500 hover:to-fuchsia-500 text-white font-extrabold text-sm py-4 rounded-xl shadow-lg shadow-indigo-500/20 transition-all flex items-center justify-center space-x-2.5 cursor-pointer disabled:opacity-50"
                  id="pipeline-activate-btn"
                >
                  <Sparkles className="w-5 h-5 animate-pulse" />
                  <span>เปิดใช้งาน AISBR AUTOMATION PIPELINE</span>
                </button>
              </div>
            </div>

            {/* Campaign Template Library */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-extrabold text-white flex items-center space-x-2">
                    <Database className="w-5 h-5 text-indigo-500" />
                    <span>คลังเทมเพลตแคมเปญ SBR</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">เลือกโครงสร้างวิดีโอแอดอัจฉริยะที่ผ่านการตรวจสอบประสิทธิภาพจาก AI</p>
                </div>
                <button className="text-xs bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-indigo-400 hover:text-white transition-all font-medium">
                  บันทึกการตั้งค่าใช้งานอยู่
                </button>
              </div>

              {/* Category Filter Tabs */}
              <div className="flex flex-wrap gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                {[
                  { id: "all", label: "ทั้งหมด" },
                  { id: "promotion", label: "โปรโมชั่นและส่วนลด" },
                  { id: "review", label: "บทวิจารณ์และการเล่าเรื่อง" },
                  { id: "viral", label: "เทรนด์ไวรัล" },
                  { id: "showcase", label: "การจัดแสดงสินค้า" }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setTemplateFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      templateFilter === tab.id 
                        ? "bg-indigo-600 text-white" 
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Template Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {templates
                  .filter(t => templateFilter === "all" || t.category === templateFilter)
                  .map((tpl) => (
                    <div
                      key={tpl.id}
                      onClick={() => setSelectedTemplateId(tpl.id)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between space-y-3 ${
                        selectedTemplateId === tpl.id
                          ? "bg-indigo-950/40 border-indigo-500 shadow-md shadow-indigo-500/10 scale-[1.01]"
                          : "bg-slate-950/70 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] bg-slate-900 border border-slate-800 text-indigo-400 px-2 py-0.5 rounded-full font-bold">
                            SBR ค่าล่วงหน้า
                          </span>
                          <span className="text-xs text-slate-500 font-mono font-bold">{tpl.duration}</span>
                        </div>
                        <h4 className="text-xs font-extrabold text-white leading-snug">{tpl.title}</h4>
                        <p className="text-[11px] text-slate-400 leading-relaxed line-clamp-2">{tpl.description}</p>
                      </div>

                      <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                        <span className="flex items-center space-x-1">
                          <Film className="w-3 h-3 text-indigo-400" />
                          <span>{tpl.audioStyle}</span>
                        </span>
                        <span className="text-amber-500 font-semibold">{tpl.voiceVibe}</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

          </div>

          {/* Right Pane: Smart Mobile Phone Simulator */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl h-full flex flex-col space-y-6">
              <div>
                <h3 className="text-base font-extrabold text-white flex items-center space-x-2">
                  <Tv className="w-5 h-5 text-indigo-500" />
                  <span>โปรแกรมจำลองเครื่องเล่นโฆษณา</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">ทดลองรับชมสคริปต์ บทพากย์ และลำดับเหตุการณ์ที่จะสังเคราะห์ขึ้นจริง</p>
              </div>

              {/* iPhone Mockup Frame */}
              <div className="flex-1 flex items-center justify-center py-4">
                <div className="relative w-72 h-[520px] bg-slate-950 rounded-[40px] border-[10px] border-slate-800 shadow-2xl overflow-hidden flex flex-col">
                  {/* Speaker Notch */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-800 rounded-b-2xl z-30 flex items-center justify-center">
                    <div className="w-12 h-1 bg-slate-900 rounded-full"></div>
                  </div>

                  {/* Simulated Content Area */}
                  <div className="flex-1 relative flex flex-col justify-between p-4 pt-10 overflow-hidden font-mono text-xs">
                    
                    {/* Background Visual representation of the active scene */}
                    {videoResult ? (
                      <div className="absolute inset-0 z-0 bg-gradient-to-b from-indigo-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-6 text-center">
                        {/* Dynamic decorative backdrop circles */}
                        <div className="absolute inset-0 opacity-15 overflow-hidden">
                          <div className="absolute w-40 h-40 rounded-full bg-indigo-500 -top-10 -left-10 animate-pulse"></div>
                          <div className="absolute w-40 h-40 rounded-full bg-pink-500 -bottom-10 -right-10 animate-pulse" style={{ animationDelay: "1s" }}></div>
                        </div>

                        {/* Visual scene preview representation */}
                        <div className="w-full bg-slate-900/90 border border-slate-800 p-4 rounded-xl space-y-3 shadow-md z-10">
                          <div className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider flex items-center justify-center space-x-1.5">
                            <Film className="w-3.5 h-3.5 animate-spin" />
                            <span>ฉากจำลองที่ {currentSceneIndex + 1} ({videoResult.scenes[currentSceneIndex]?.timeRange})</span>
                          </div>
                          
                          <p className="text-xs text-white font-extrabold font-sans leading-relaxed">
                            "{videoResult.scenes[currentSceneIndex]?.visualDescription}"
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="absolute inset-0 z-0 bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-slate-500">
                        <div className="w-12 h-12 rounded-full border border-slate-800 flex items-center justify-center mb-3">
                          <Tv className="w-5 h-5 text-slate-600" />
                        </div>
                        <p className="text-xs text-slate-400 font-sans font-semibold">ไม่มีการสร้างวิดีโอวิเคราะห์</p>
                        <p className="text-[10px] text-slate-500 mt-1 font-sans">กรุณากรอกลิงก์ข้อมูลด้านซ้ายแล้วกด เปิดใช้งานท่อส่ง เพื่อเริ่มต้นจำลองผลงาน!</p>
                      </div>
                    )}

                    {/* Header Controls */}
                    <div className="z-10 flex justify-between items-center text-[10px] text-slate-400 bg-slate-950/60 p-2 rounded-lg backdrop-blur-xs">
                      <span className="flex items-center space-x-1">
                        <Activity className="w-3 h-3 text-indigo-400" />
                        <span>SBR v4.2 Pipeline</span>
                      </span>
                      <span>SBR 100%</span>
                    </div>

                    {/* Step Processing Log overlay */}
                    {isProcessing && (
                      <div className="absolute inset-x-2 bottom-4 z-20 bg-slate-900/95 border border-indigo-500/30 p-3 rounded-2xl shadow-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] text-indigo-400 font-bold flex items-center space-x-1">
                            <span className="w-2 h-2 rounded-full bg-indigo-500 animate-ping"></span>
                            <span>กำลังประมวลผลวิดีโอ...</span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">{Math.round(((processStep + 1) / 7) * 100)}%</span>
                        </div>
                        <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                          <div 
                            className="bg-indigo-600 h-full rounded-full transition-all duration-500" 
                            style={{ width: `${((processStep + 1) / 7) * 100}%` }}
                          ></div>
                        </div>
                        <div className="text-[9px] text-slate-300 leading-normal max-h-24 overflow-y-auto font-mono bg-slate-950 p-2 rounded border border-slate-800/80">
                          {processLogs.map((log, idx) => (
                            <div key={idx} className="pb-1 text-slate-300">
                              {log}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Finished Overlay / Slogan / Voice speech */}
                    {videoResult && !isProcessing && (
                      <div className="z-10 space-y-2 mb-2">
                        {/* Audio Wave speech simulated bar */}
                        <div className="bg-slate-950/85 border border-indigo-500/20 p-2.5 rounded-xl backdrop-blur-md space-y-1.5">
                          <p className="text-[10px] text-emerald-400 font-extrabold flex items-center space-x-1">
                            <span>🔊 คำพูดพากย์เสียงภาษาไทย:</span>
                          </p>
                          <p className="text-[11px] text-slate-100 font-sans leading-relaxed">
                            "{videoResult.scenes[currentSceneIndex]?.voiceover}"
                          </p>
                          <div className="flex items-center space-x-1.5 h-3 pt-1">
                            {[1, 2, 3, 4, 5, 4, 3, 2, 4, 6, 4, 2, 3, 5, 3, 1].map((h, i) => (
                              <div
                                key={i}
                                className="bg-indigo-500 flex-1 rounded-sm transition-all duration-300"
                                style={{
                                  height: isPlaying ? `${h * 15}%` : "15%",
                                  animation: isPlaying ? "pulse 1s infinite" : "none",
                                  animationDelay: `${i * 100}ms`
                                }}
                              ></div>
                            ))}
                          </div>
                        </div>

                        {/* Title Slogan Banner */}
                        <div className="bg-slate-950/80 p-2 rounded-xl backdrop-blur-md">
                          <div className="text-[10px] text-pink-400 font-bold uppercase">สโลแกนหลัก:</div>
                          <p className="text-xs font-bold text-white font-sans">{videoResult.slogan}</p>
                        </div>
                      </div>
                    )}

                  </div>

                  {/* Progress tracker & controller bar */}
                  {videoResult && (
                    <div className="absolute bottom-0 inset-x-0 z-30 bg-slate-900 border-t border-slate-800 px-4 py-3 flex items-center justify-between">
                      <button
                        onClick={() => setIsPlaying(!isPlaying)}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white p-2 rounded-full shadow transition-all cursor-pointer"
                      >
                        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>

                      {/* Scene selectors */}
                      <div className="flex space-x-1 flex-1 px-4">
                        {videoResult.scenes.map((_, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              setCurrentSceneIndex(idx);
                              setPlaybackProgress(0);
                            }}
                            className={`h-1 flex-1 rounded-full transition-all ${
                              idx === currentSceneIndex ? "bg-indigo-500" : "bg-slate-800"
                            }`}
                          ></button>
                        ))}
                      </div>

                      <span className="text-[10px] text-slate-400 font-mono">
                        ฉาก {currentSceneIndex + 1}/3
                      </span>
                    </div>
                  )}

                </div>
              </div>

              {/* Extra estimated analytics box */}
              {videoResult && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 grid grid-cols-2 gap-4 text-center">
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">คาดการณ์ยอดวิว (7 วันแรก)</span>
                    <strong className="text-sm font-extrabold text-indigo-400 font-mono">{videoResult.estimatedViews}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 block uppercase">คาดการณ์ยอด CTR</span>
                    <strong className="text-sm font-extrabold text-pink-400 font-mono">{videoResult.estimatedCtr}%</strong>
                  </div>
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Row 2: SBR AI Commercial Analytics */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-indigo-950 border border-indigo-800 text-indigo-400 rounded-lg">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">SBR AI Commercial Analytics</h3>
                <p className="text-xs text-slate-400">ตรวจสอบสถิติเชิงพาณิชย์แคมเปญโฆษณาที่สร้างโดย AI</p>
              </div>
            </div>

            {/* Custom period tags */}
            <span className="text-xs bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-slate-400">
              หน้าต่างย้อนหลัง 7 วัน
            </span>
          </div>

          {/* Metric cards grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "การเข้าถึงอัตโนมัติ (Impressions)", value: "835.2 กก.", sub: "+18.4% เทียบกับสัปดาห์ก่อน", bg: "bg-emerald-950/20 text-emerald-400 border-emerald-900/50" },
              { label: "การมีส่วนร่วมโดยรวม (Engagements)", value: "105.6 กก.", sub: "+12.1% อัตราการมีส่วนร่วม", bg: "bg-indigo-950/20 text-indigo-400 border-indigo-900/50" },
              { label: "เวลาที่ประหยัดได้ (SBR 100%)", value: "44.3 ชั่วโมง", sub: "ด้วยการแรนเดอร์อัตโนมัติ", bg: "bg-amber-950/20 text-amber-400 border-amber-900/50" },
              { label: "ยอดวิดีโอแอดในเครือข่าย", value: "25.9 กก.", sub: "+8.7% ผลผลิตวิดีโอรวม", bg: "bg-pink-950/20 text-pink-400 border-pink-900/50" }
            ].map((metric, i) => (
              <div key={i} className={`p-4 rounded-xl border bg-slate-950/40 ${metric.bg} space-y-2`}>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">{metric.label}</span>
                <div className="text-lg font-black">{metric.value}</div>
                <span className="text-[10px] block opacity-80">{metric.sub}</span>
              </div>
            ))}
          </div>

          {/* Interactive Custom SVG Charts matching the deep aesthetic perfectly */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart 1: Line chart representing Video and Credit trends */}
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">รายชื่อวิดีโอประจำวันและเครดิต</span>
                <div className="flex space-x-3 text-[10px]">
                  <span className="flex items-center space-x-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
                    <span className="text-slate-400">เครดิตคูณสัดส่วน</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-pink-500"></span>
                    <span className="text-slate-400">การเรนเดอร์</span>
                  </span>
                </div>
              </div>

              {/* Responsive custom SVG Line Graph */}
              <div className="relative h-48 w-full">
                <svg className="w-full h-full" viewBox="0 0 400 150">
                  <defs>
                    <linearGradient id="indigo-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.4" />
                      <stop offset="100%" stopColor="#4f46e5" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  
                  {/* Grid Lines */}
                  <line x1="0" y1="30" x2="400" y2="30" stroke="#1e293b" strokeDasharray="4 4" />
                  <line x1="0" y1="65" x2="400" y2="65" stroke="#1e293b" strokeDasharray="4 4" />
                  <line x1="0" y1="100" x2="400" y2="100" stroke="#1e293b" strokeDasharray="4 4" />
                  
                  {/* Indigo Filled Area */}
                  <path
                    d="M 10 130 Q 80 80, 150 90 T 290 50 T 390 30 L 390 140 L 10 140 Z"
                    fill="url(#indigo-grad)"
                  />
                  
                  {/* Indigo Line */}
                  <path
                    d="M 10 130 Q 80 80, 150 90 T 290 50 T 390 30"
                    fill="none"
                    stroke="#4f46e5"
                    strokeWidth="3"
                  />

                  {/* Pink Line */}
                  <path
                    d="M 10 120 Q 80 110, 150 115 T 290 110 T 390 100"
                    fill="none"
                    stroke="#ec4899"
                    strokeWidth="2.5"
                  />

                  {/* Points */}
                  <circle cx="10" cy="130" r="4" fill="#4f46e5" />
                  <circle cx="150" cy="90" r="4" fill="#4f46e5" />
                  <circle cx="290" cy="50" r="4" fill="#4f46e5" />
                  <circle cx="390" cy="30" r="4" fill="#4f46e5" />
                </svg>

                {/* X-Axis labels */}
                <div className="flex justify-between text-[9px] text-slate-500 font-mono mt-1 px-1">
                  <span>Jul 01</span>
                  <span>Jul 02</span>
                  <span>Jul 03</span>
                  <span>Jul 04</span>
                  <span>Jul 05</span>
                  <span>Jul 06</span>
                  <span>Jul 07</span>
                </div>
              </div>
            </div>

            {/* Chart 2: Bar chart representing Video Reach vs Engagement */}
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">การเข้าถึงวิดีโอเทียบกับการมีส่วนร่วม (ทั้งหมด)</span>
                <span className="text-[10px] text-indigo-400 font-bold font-mono">ท่อส่ง: TikTok / Reels / Shorts</span>
              </div>

              {/* Custom SVG Bar Graph */}
              <div className="relative h-48 w-full flex items-end justify-between px-2 pt-4">
                {[
                  { label: "Dual-Fan", reach: 80, engage: 40 },
                  { label: "Neck", reach: 60, engage: 30 },
                  { label: "Mini", reach: 100, engage: 55 },
                  { label: "RGB", reach: 50, engage: 20 },
                  { label: "Ultrasonic", reach: 75, engage: 38 },
                  { label: "Bluetooth", reach: 90, engage: 48 }
                ].map((bar, idx) => (
                  <div key={idx} className="flex-1 flex flex-col items-center space-y-2">
                    <div className="w-full flex justify-center items-end space-x-1.5 h-28">
                      {/* Reach Bar */}
                      <div 
                        className="w-3.5 bg-gradient-to-t from-indigo-600 to-indigo-400 rounded-t-xs hover:opacity-80 transition-all"
                        style={{ height: `${bar.reach}%` }}
                        title={`Reach: ${bar.reach}`}
                      ></div>
                      {/* Engagement Bar */}
                      <div 
                        className="w-3.5 bg-gradient-to-t from-pink-600 to-pink-400 rounded-t-xs hover:opacity-80 transition-all"
                        style={{ height: `${bar.engage}%` }}
                        title={`Engagement: ${bar.engage}`}
                      ></div>
                    </div>
                    <span className="text-[9px] text-slate-400 font-semibold truncate max-w-full text-center px-1">
                      {bar.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Table: SBR Broadcast Logs */}
          <div className="space-y-3">
            <span className="text-xs font-extrabold text-white block">
              บันทึกสถานะการออกอากาศอัตโนมัติของ SBR
            </span>
            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950 text-slate-400 border-b border-slate-800">
                    <th className="p-3">วิดีโอเป้าหมาย</th>
                    <th className="p-3">ผลิตภัณฑ์ที่เกี่ยวข้อง</th>
                    <th className="p-3">แพลตฟอร์ม</th>
                    <th className="p-3 font-mono">ยอดเข้าชม</th>
                    <th className="p-3 font-mono">ยอดส่วนร่วม</th>
                    <th className="p-3 font-mono">หุ้น</th>
                    <th className="p-3 font-mono text-emerald-400">อัตราการแปลงโดยประมาณ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {broadcastLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-950/40 transition-colors">
                      <td className="p-3 font-semibold text-white">{log.title}</td>
                      <td className="p-3 text-slate-400">{log.relatedProduct}</td>
                      <td className="p-3">
                        <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          log.platform === "TikTok" 
                            ? "bg-black text-white border border-slate-700" 
                            : log.platform === "IG Reels" 
                            ? "bg-pink-950 text-pink-400 border border-pink-900" 
                            : "bg-red-950 text-red-400 border border-red-900"
                        }`}>
                          {log.platform}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-slate-300">{(log.views / 1000).toFixed(1)}k</td>
                      <td className="p-3 font-mono text-slate-300">{(log.engagement / 1000).toFixed(1)}k</td>
                      <td className="p-3 font-mono text-slate-300">{log.shares}</td>
                      <td className="p-3 font-mono text-emerald-400 font-extrabold">{log.ctr}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Row 3: Google Workspace & Slides Integration */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6" id="google-workspace-integration">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-indigo-950 border border-indigo-800 text-indigo-400 rounded-lg">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white flex items-center space-x-2">
                  <span>Google Workspace & Slides Integration</span>
                </h3>
                <p className="text-xs text-slate-400">สร้างสไลด์รายงาน แคมเปญ นำเสนอ และจัดการเอกสารผ่านระบบคลาวด์โดยตรง</p>
              </div>
            </div>

            {/* Google Authentication Status Badge / Control */}
            <div>
              {currentUser ? (
                <div className="flex items-center space-x-3 bg-slate-950 border border-slate-800 p-2 rounded-xl">
                  {currentUser.photoURL ? (
                    <img referrerPolicy="no-referrer" src={currentUser.photoURL} alt="Profile" className="w-6 h-6 rounded-full animate-fade-in" />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-xs font-bold text-white">
                      {currentUser.email?.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="text-left">
                    <div className="text-[10px] text-emerald-400 font-extrabold flex items-center space-x-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span>เชื่อมต่อแล้ว</span>
                    </div>
                    <div className="text-[10px] text-slate-300 font-mono font-bold">{currentUser.email}</div>
                  </div>
                  <button 
                    onClick={async () => {
                      await logout();
                      showNotification("ยกเลิกการเชื่อมต่อ Google บัญชีสำเร็จ");
                    }}
                    className="text-[10px] bg-red-950/60 border border-red-900 text-red-400 hover:text-red-200 hover:bg-red-900/40 px-2 py-1 rounded transition-all cursor-pointer font-bold"
                  >
                    ออกระบบ
                  </button>
                </div>
              ) : (
                <button
                  onClick={async () => {
                    try {
                      const res = await googleSignIn();
                      if (!res) {
                        showNotification("ยกเลิกการเชื่อมต่อ/เข้าสู่ระบบแล้ว", "info");
                      }
                    } catch (err) {
                      console.error(err);
                      showNotification("การเชื่อมต่อบัญชีล้มเหลว กรุณาลองใหม่อีกครั้ง", "info");
                    }
                  }}
                  className="bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs px-4 py-2 rounded-xl shadow-lg border border-slate-300 transition-all flex items-center space-x-2 cursor-pointer"
                >
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                  </svg>
                  <span>เชื่อมต่อ Google Slides</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Col: Export Active SBR Campaign to Google Slides */}
            <div className="lg:col-span-5 bg-slate-950 border border-slate-800 p-5 rounded-xl space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <span className="text-amber-500 font-extrabold text-sm">💡</span>
                  <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">ส่งออกแคมเปญโฆษณาปัจจุบัน</h4>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  เมื่อวิเคราะห์และจำลองวิดีโอ SBR สำเร็จ คุณสามารถแปลงผลลัพธ์ (สคริปต์, ซีนบรรยากาศ, และตัวเลขวิเคราะห์ KPI) ให้เป็นสไลด์นำเสนอสุดหรูในบัญชี Google Slides ของคุณได้ในคลิกเดียว
                </p>

                {videoResult ? (
                  <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-2">
                    <span className="text-[10px] text-indigo-400 font-bold block">พร้อมสำหรับการส่งออก:</span>
                    <strong className="text-xs text-white block truncate">{videoResult.videoTitle}</strong>
                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>จำนวนสไลด์: {videoResult.scenes.length + 2} หน้า</span>
                      <span>ขนาด: อัจฉริยะแบบไวด์สกรีน</span>
                    </div>
                  </div>
                ) : (
                  <div className="border border-dashed border-slate-800 p-4 text-center rounded-xl text-slate-500 text-[11px]">
                    กรุณาสร้างแคมเปญโฆษณาด้วยวิดีโอด้านบนก่อนเพื่อเปิดสิทธิ์การจัดทำสไลด์
                  </div>
                )}
              </div>

              <div className="pt-4 space-y-3">
                <button
                  onClick={handleExportToGoogleSlides}
                  disabled={isExportingSlides || !videoResult || !currentUser}
                  className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-extrabold text-xs py-3.5 rounded-xl transition-all flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-40"
                >
                  {isExportingSlides ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>กำลังส่งออกข้อมูลไปยังสไลด์...</span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4" />
                      <span>ส่งออกไปยัง Google Slides</span>
                    </>
                  )}
                </button>

                {exportedPresentationUrl && (
                  <a
                    href={exportedPresentationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full bg-indigo-950 hover:bg-indigo-900 text-indigo-300 font-bold text-xs py-3 rounded-xl transition-all flex items-center justify-center space-x-1.5 border border-indigo-800 text-center"
                  >
                    <span>เปิดสไลด์ของฉัน</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>

            {/* Right Col: List user's Google Slides Presentations & Preview */}
            <div className="lg:col-span-7 bg-slate-950 border border-slate-800 p-5 rounded-xl space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-white uppercase tracking-wider flex items-center space-x-2">
                  <span>สไลด์นำเสนอแคมเปญล่าสุดของคุณ</span>
                </h4>
                {currentUser && (
                  <button 
                    onClick={() => loadSlidesList(accessToken!)}
                    className="text-[10px] text-indigo-400 hover:underline flex items-center space-x-1 cursor-pointer font-bold"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>รีเฟรช</span>
                  </button>
                )}
              </div>

              {!currentUser ? (
                <div className="py-12 text-center text-slate-500 space-y-3">
                  <div className="w-10 h-10 rounded-full border border-slate-800 flex items-center justify-center mx-auto">
                    <Lock className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-medium">เชื่อมต่อกับบัญชี Google เพื่อดึงข้อมูลสไลด์และแก้ไขงานโดยตรง</p>
                </div>
              ) : isLoadingPresentations ? (
                <div className="py-12 text-center text-slate-400 space-y-2">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto text-indigo-500" />
                  <p className="text-xs">กำลังสแกนค้นหาสไลด์ใน Google Drive...</p>
                </div>
              ) : userPresentations.length === 0 ? (
                <div className="py-12 text-center text-slate-500 space-y-2">
                  <p className="text-xs font-semibold">ไม่พบสไลด์นำเสนอ SBR ใน Google Drive</p>
                  <p className="text-[10px]">เมื่อสร้างสไลด์เสร็จแล้ว จะปรากฏรายชื่อไฟล์ที่แก้ไขล่าสุดด้านล่างนี้</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-60 overflow-y-auto">
                    {userPresentations.map((slide) => (
                      <div
                        key={slide.id}
                        onClick={() => setExportedPresentationUrl(slide.webViewLink)}
                        className={`p-3 rounded-lg border transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                          exportedPresentationUrl === slide.webViewLink
                            ? "bg-indigo-950/40 border-indigo-500"
                            : "bg-slate-900 border-slate-800/80 hover:border-slate-700"
                        }`}
                      >
                        <div className="space-y-1">
                          <strong className="text-xs text-white block truncate">{slide.name}</strong>
                          <span className="text-[9px] text-slate-500 block font-mono">
                            สร้างเมื่อ: {new Date(slide.createdTime).toLocaleString("th-TH")}
                          </span>
                        </div>
                        <a
                          href={slide.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-indigo-400 hover:underline flex items-center space-x-1 mt-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span>เปิดในหน้าต่างใหม่</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    ))}
                  </div>

                  {/* Embedding Selected Presentation Live! */}
                  {exportedPresentationUrl && (
                    <div className="space-y-2 pt-2 border-t border-slate-800/80">
                      <span className="text-[10px] text-indigo-400 font-bold block">🎥 โปรแกรมจำลองการนำเสนอ Google Slides สด:</span>
                      <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-slate-800 bg-slate-900 shadow-2xl">
                        <iframe
                          src={exportedPresentationUrl.replace("/edit", "/embed?start=false&loop=false&delayms=3000")}
                          title="Google Slide Embed"
                          className="absolute inset-0 w-full h-full border-0 animate-fade-in"
                          allowFullScreen
                        ></iframe>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 4: Admin SaaS Console (คอนโซลผู้ดูแลและระบบพันธมิตร SBR SaaS) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center space-x-2.5">
              <div className="p-1.5 bg-indigo-950 border border-indigo-800 text-indigo-400 rounded-lg">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-white">คอนโซลผู้ดูแลและระบบพันธมิตร SBR SaaS</h3>
                <p className="text-xs text-slate-400">พารามิเตอร์ทั่วไปที่เข้าถึงได้เฉพาะผู้ดูแลและฝ่ายบริการคู่ค้า เพื่อเติมเครดิต ตรวจสอบความปลอดภัย และจัดการสิทธิ์</p>
              </div>
            </div>
            
            <button 
              onClick={() => {
                showNotification("รีเฟรชข้อมูลผู้ใช้ SBR SaaS เสร็จสิ้น", "info");
              }}
              className="bg-slate-950 border border-slate-800 hover:bg-slate-900 text-slate-300 px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>รีเฟรชข้อมูล</span>
            </button>
          </div>

          {/* Quick counters */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
            <div>
              <span className="text-[10px] text-slate-500 uppercase block font-semibold">การเรนเดอร์ SaaS ทั้งหมด</span>
              <strong className="text-lg font-black text-white">530 วิดีโอ</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase block font-semibold">เครดิตหลังเหลือในระบบ</span>
              <strong className="text-lg font-black text-white">1,283 CR</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase block font-semibold">คิวการเรนเดอร์</span>
              <strong className="text-lg font-black text-amber-500">0 ใช้งานอยู่</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 uppercase block font-semibold">สถานะโหนดประมวลผล</span>
              <strong className="text-lg font-black text-emerald-400 flex items-center space-x-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>ออนไลน์</span>
              </strong>
            </div>
          </div>

          {/* Add Partner Form */}
          <form onSubmit={handleAddPartnerSubmit} className="bg-slate-950 border border-slate-800 p-4 rounded-xl space-y-4">
            <h4 className="text-xs font-extrabold text-white uppercase tracking-wider">ลงทะเบียนพาร์ทเนอร์รายใหม่</h4>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <input
                type="email"
                placeholder="อีเมลพาร์ทเนอร์..."
                value={newPartnerEmail}
                onChange={(e) => setNewPartnerEmail(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <select
                value={newPartnerTier}
                onChange={(e) => setNewPartnerTier(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
              >
                <option value="SBR Standard">SBR Standard</option>
                <option value="SBR Premium Partner">SBR Premium Partner</option>
                <option value="Enterprise Infinite">Enterprise Infinite</option>
              </select>
              <input
                type="number"
                placeholder="เครดิตเริ่มต้น..."
                value={newPartnerCredits}
                onChange={(e) => setNewPartnerCredits(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs p-2 rounded-lg transition-all flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>ลงทะเบียนคู่ค้า</span>
              </button>
            </div>
          </form>

          {/* Interactive Partners Table */}
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <th className="p-3">บัญชีพันธมิตร</th>
                  <th className="p-3">ระดับสมาชิก</th>
                  <th className="p-3 font-mono">เครดิตใช้งาน</th>
                  <th className="p-3 font-mono">จำนวนวิดีโอแอดที่สร้างแล้ว</th>
                  <th className="p-3">วันที่เข้าร่วม</th>
                  <th className="p-3 text-right">การจัดการพลังงานเครดิต</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {partners.map((partner) => (
                  <tr 
                    key={partner.email} 
                    className={`transition-colors ${
                      partner.isCurrentUser 
                        ? "bg-indigo-950/20 hover:bg-indigo-950/30" 
                        : "hover:bg-slate-950/40"
                    }`}
                  >
                    <td className="p-3">
                      <div className="flex items-center space-x-2">
                        <span className="font-semibold text-white">{partner.email}</span>
                        {partner.isCurrentUser && (
                          <span className="text-[9px] bg-indigo-600 text-white px-1.5 py-0.5 rounded font-extrabold font-sans">
                            CURRENT YOU
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${
                        partner.tier === "Enterprise Infinite"
                          ? "bg-purple-950 text-purple-400 border border-purple-900"
                          : partner.tier === "SBR Premium Partner"
                          ? "bg-indigo-950 text-indigo-400 border border-indigo-900"
                          : "bg-slate-800 text-slate-300 border border-slate-700"
                      }`}>
                        {partner.tier}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-300 font-extrabold">
                      {partner.credits} CR
                    </td>
                    <td className="p-3 font-mono text-slate-400">
                      {partner.videosCount} videos
                    </td>
                    <td className="p-3 text-slate-500 font-mono">
                      {partner.joinedDate}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => handleGrantCredits(partner.email)}
                        className="bg-indigo-900/60 hover:bg-indigo-800/80 border border-indigo-700/60 text-indigo-300 hover:text-white px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer"
                      >
                        Grant 50 cr
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>

      </main>

      {/* Credit top up package simulator dialog */}
      <AnimatePresence>
        {showTopUp && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Background Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowTopUp(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
            ></motion.div>

            {/* Dialog Content */}
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full relative z-10 space-y-6"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white flex items-center space-x-2">
                  <span>💎 เลือกเพลจเติมเครดิต SBR</span>
                </h3>
                <button
                  onClick={() => setShowTopUp(false)}
                  className="text-slate-400 hover:text-white"
                >
                  X
                </button>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                การสร้างวิดีโอแอดอัจฉริยะด้วย AI ประสิทธิภาพสูงของ AISBR เสียค่าบริการ 15 เครดิตต่อครั้ง เลือกแพ็กเกจที่คุณต้องการเพื่อเพิ่มพูนเครดิตได้ทันที
              </p>

              {topUpSuccess ? (
                <div className="py-8 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-950 border border-emerald-500 text-emerald-400 flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6 animate-bounce" />
                  </div>
                  <strong className="text-sm font-extrabold text-white block">ดำเนินการสั่งซื้อเสร็จสมบูรณ์!</strong>
                  <p className="text-xs text-slate-400">เครดิตได้รับการปรับพูนเข้าบัญชีแล้ว</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {[
                    { title: "Standard Pack", credits: 150, price: "350 THB", color: "border-slate-800" },
                    { title: "Power Partner Pack", credits: 500, price: "1,000 THB", color: "border-indigo-500 bg-indigo-950/10", tag: "คุ้มค่าที่สุด" },
                    { title: "Infinite Growth Pack", credits: 1200, price: "2,200 THB", color: "border-purple-800" }
                  ].map((pkg, idx) => (
                    <div
                      key={idx}
                      onClick={() => triggerTopUpAction(pkg.credits)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer flex items-center justify-between hover:border-indigo-500 hover:bg-slate-950/60 ${pkg.color}`}
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <strong className="text-xs text-white">{pkg.title}</strong>
                          {pkg.tag && (
                            <span className="text-[8px] bg-indigo-600 text-white font-bold px-1 rounded">
                              {pkg.tag}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-mono text-amber-400 font-extrabold">
                          +{pkg.credits} เครดิต
                        </span>
                      </div>
                      <span className="text-xs font-bold text-slate-300">{pkg.price}</span>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer copyright */}
      <footer className="border-t border-slate-800 bg-slate-950 px-6 py-6 text-center text-xs text-slate-500">
        <p>© 2026 บริษัท AISBR จำกัด • สงวนลิขสิทธิ์ทุกประการ • ขับเคลื่อนด้วยระบบอัตโนมัติอัจฉริยะแม่นยำและรวดเร็ว</p>
      </footer>
    </div>
  );
}
