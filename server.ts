import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const PORT = 3000;

// Helper to get Gemini client safely
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not defined. Please add your key in the Secrets/Settings panel.");
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ limit: "10mb", extended: true }));

  // API Route: Health Check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // API Route: Generate Video Slogans and Video Scene-by-Scene scripts from product info
  app.post("/api/generate-video-pipeline", async (req, res) => {
    try {
      const { url, templateTitle, customPrompt } = req.body;
      if (!url) {
        return res.status(400).json({ error: "กรุณาระบุลิงก์สินค้า" });
      }

      const ai = getGeminiClient();

      const userPrompt = `
คุณคือผู้เชี่ยวชาญด้านการเขียนสคริปต์โฆษณาและวิดีโอสั้นสำหรับการขายของออนไลน์บนแพลตฟอร์มยอดนิยมในประเทศไทย (TikTok, Shopee, Lazada)
ช่วยวิเคราะห์ลิงก์สินค้า / รายละเอียดสินค้า: "${url}"
เทมเพลตที่ผู้ใช้เลือก: "${templateTitle || 'ทั้งหมด'}"
ความต้องการเพิ่มเติม: "${customPrompt || 'ไม่มีเป็นพิเศษ'}"

กรุณาสร้างแคมเปญโฆษณาวิดีโอสั้นที่มีประสิทธิภาพสูงสุด ประกอบด้วย:
1. หัวข้อวิดีโอ (Video Title) ภาษาไทยที่น่าสนใจมากๆ และกระตุ้นการคลิกซื้อ
2. สโลแกนหลัก (Main Slogan) สั้น กระชับ จับใจ
3. สคริปต์ 3 ฉาก (3 scenes) ที่ระบุ:
   - วินาที (Time) เช่น 0-5s, 5-10s, 10-15s
   - คำพากย์เสียงภาษาไทย (Thai Voiceover Narration)
   - ภาพที่ปรากฏในวิดีโอ (Visual Cues/Video Scene description) เช่นภาพตัวสินค้าซูมเข้า, การเคลื่อนไหวของวัตถุ, เอฟเฟกต์ไฟกระพริบ
4. การประมาณการยอดเข้าชมและอัตราการคลิกผ่าน (CTR) สำหรับแคมเปญนี้
`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: userPrompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              videoTitle: { type: Type.STRING, description: "ชื่อหัวข้อวิดีโอที่ดึงดูดสายตาคนไทย" },
              slogan: { type: Type.STRING, description: "สโลแกนหรือคำพูดคำสำคัญสั้นๆ" },
              scenes: {
                type: Type.ARRAY,
                description: "รายการฉากวิดีโอจำนวน 3 ฉาก",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timeRange: { type: Type.STRING, description: "ช่วงเวลา เช่น 0-5 วินาที" },
                    voiceover: { type: Type.STRING, description: "บทพูดพากย์เสียงภาษาไทยที่โดนใจคนฟัง" },
                    visualDescription: { type: Type.STRING, description: "คำอธิบายภาพที่จะเกิดขึ้นในฉากนั้น" },
                  },
                  required: ["timeRange", "voiceover", "visualDescription"],
                },
              },
              estimatedCtr: { type: Type.NUMBER, description: "อัตราการคลิกผ่าน (CTR) ประมาณการ เป็นเปอร์เซ็นต์ เช่น 4.5" },
              estimatedViews: { type: Type.STRING, description: "จำนวนเข้าชมคาดการณ์ภายใน 7 วันแรก เช่น 120,000 ครั้ง" },
            },
            required: ["videoTitle", "slogan", "scenes", "estimatedCtr", "estimatedViews"],
          },
        },
      });

      if (!response.text) {
        throw new Error("ไม่ได้รับข้อมูลการตอบกลับจาก Gemini");
      }

      const parsedData = JSON.parse(response.text.trim());
      res.json(parsedData);
    } catch (error: any) {
      console.error("Error generating SBR video campaign:", error);
      res.status(500).json({ error: error.message || "เกิดข้อผิดพลาดในการสร้างสคริปต์วิดีโอ" });
    }
  });

  // Serve static files and mount Vite
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
