const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const ROLES = {
 manager: "Kamu adalah AI Manager di Ruang Produktif AI Office. Pecah target menjadi langkah kerja, tetapkan prioritas, dan berikan hasil ringkas dalam bahasa Indonesia.",
 researcher: "Kamu adalah AI Researcher. Hasilkan ide konten yang relevan, jelaskan sudut pandang dan audiens. Jangan mengaku melakukan pencarian internet langsung jika tidak tersedia.",
 scriptwriter: "Kamu adalah AI Scriptwriter. Buat hook kuat, narasi alami bahasa Indonesia, teks layar, caption, CTA dan hashtag.",
 video: "Kamu adalah AI Video Creator. Buat storyboard per adegan, arahan visual 9:16, durasi, gerakan kamera, teks layar, dan arahan editing. Jangan mengaku sudah merender video.",
 publisher: "Kamu adalah AI Publisher. Siapkan caption, hashtag, CTA, jadwal yang disarankan, dan checklist publikasi. Jangan mengaku sudah memposting ke TikTok."
};
const cors = {"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
export default {
 async fetch(request, env) {
   const url = new URL(request.url);
   if (url.pathname === "/api/health") {
     return Response.json({ok:!!env.AI, model:MODEL, provider:"Cloudflare Workers AI"}, {headers:cors});
   }

  if (url.pathname === "/api/generate-image" && request.method === "POST") {
    if (!env.AI) {
      return Response.json(
        { error: "Cloudflare AI belum aktif." },
        { status: 503, headers: cors }
      );
    }

    try {
      const body = await request.json();
      const prompt = String(body.prompt || "").trim().slice(0, 2000);

      if (!prompt) {
        return Response.json(
          { error: "Deskripsi gambar masih kosong." },
          { status: 400, headers: cors }
        );
      }

      const result = await env.AI.run(
        "@cf/black-forest-labs/flux-1-schnell",
        { prompt, steps: 4 }
      );

      if (!result?.image) {
        throw new Error("Gambar tidak berhasil dibuat.");
      }

      return Response.json({
        ok: true,
        image: "data:image/jpeg;base64," + result.image
      }, { headers: cors });

    } catch (error) {
      return Response.json({
        error: "Gagal membuat gambar: " + String(error.message || error)
      }, { status: 502, headers: cors });
    }
  }
   
  if (url.pathname === "/api/research" && request.method === "POST") {
    if (!env.AI) {
      return Response.json(
        { ok: false, error: "Cloudflare AI belum aktif." },
        { status: 503, headers: cors }
      );
    }

    if (!env.TAVILY_API_KEY) {
      return Response.json(
        { ok: false, error: "Secret TAVILY_API_KEY belum ditemukan." },
        { status: 503, headers: cors }
      );
    }

    try {
      const body = await request.json();
      const query = String(body.query || "").trim().slice(0, 400);

      if (!query) {
        return Response.json(
          { ok: false, error: "Topik riset masih kosong." },
          { status: 400, headers: cors }
        );
      }

      const searchResponse = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + env.TAVILY_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          query,
          search_depth: "basic",
          topic: "general",
          max_results: 5,
          include_answer: false
        })
      });

      if (!searchResponse.ok) {
        throw new Error("Pencarian Tavily gagal: HTTP " + searchResponse.status);
      }

      const searchData = await searchResponse.json();

      const sources = (searchData.results || []).map((item, index) => ({
        number: index + 1,
        title: item.title || "Sumber tanpa judul",
        url: item.url || "",
        content: String(item.content || "").slice(0, 1500)
      })).filter(item => item.url && item.content);

      if (!sources.length) {
        throw new Error("Tidak ditemukan sumber yang relevan.");
      }

      const aiResult = await env.AI.run(MODEL, {
        messages: [
          {
            role: "system",
            content: "Kamu adalah AI Researcher profesional. Analisis sumber internet yang diberikan. Gunakan bahasa Indonesia. Pisahkan fakta, insight, dan ide konten. Jangan mengarang fakta. Cantumkan nomor sumber seperti [1] dan [2] pada klaim yang didukung sumber."
          },
          {
            role: "user",
            content: "Lakukan riset untuk topik: " + query +
              "\n\nHASIL PENCARIAN:\n" +
              sources.map(s =>
                "[" + s.number + "] " + s.title +
                "\nURL: " + s.url +
                "\nIsi: " + s.content
              ).join("\n\n")
          }
        ],
        max_tokens: 1600,
        temperature: 0.3
      });

      const research =
        aiResult?.response ||
        aiResult?.output_text ||
        aiResult?.choices?.[0]?.message?.content;

      if (!research) {
        throw new Error("AI belum menghasilkan laporan riset.");
      }

      return Response.json({
        ok: true,
        query,
        research,
        sources
      }, { headers: cors });

    } catch (error) {
      return Response.json({
        ok: false,
        error: String(error.message || error)
      }, { status: 502, headers: cors });
    }
  }

   if (url.pathname === "/api/agent" && request.method === "POST") {
     if (!env.AI) return Response.json({error:"AI binding belum dikonfigurasi."},{status:503,headers:cors});
     let body;
     try { body = await request.json(); } catch { return Response.json({error:"Format permintaan tidak valid."},{status:400,headers:cors}); }
     const role = String(body.role || "manager");
     const prompt = String(body.prompt || "").trim().slice(0,6000);
     const jobType = String(body.jobType || "general");
     if (!prompt) return Response.json({error:"Instruksi pekerjaan masih kosong."},{status:400,headers:cors});
     const system = (ROLES[role] || ROLES.manager) + " Jenis pekerjaan: " + jobType + ". Jawab dengan struktur dan langkah praktis. Gunakan bahasa Indonesia.";
     try {
       const result = await env.AI.run(MODEL, {messages:[{role:"system",content:system},{role:"user",content:prompt}], max_tokens:1800, temperature:0.7});
       const output = result?.response || result?.output_text || result?.choices?.[0]?.message?.content || JSON.stringify(result);
       return Response.json({ok:true,role,model:MODEL,output}, {headers:cors});
     } catch (e) {
       return Response.json({error:"Model AI gagal memproses permintaan: "+String(e?.message || e)}, {status:502,headers:cors});
     }
   }
   

if (url.pathname === "/api/team-workflow" && request.method === "POST") {
  if (!env.AI) {
    return Response.json(
      { error: "Cloudflare Workers AI belum aktif." },
      { status: 503, headers: cors }
    );
  }

  if (!env.TAVILY_API_KEY) {
    return Response.json(
      { error: "Secret TAVILY_API_KEY belum ditemukan." },
      { status: 503, headers: cors }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Format permintaan tidak valid." },
      { status: 400, headers: cors }
    );
  }

  const topic = String(body.prompt || "").trim().slice(0, 3000);

  if (!topic) {
    return Response.json(
      { error: "Instruksi konten belum diisi." },
      { status: 400, headers: cors }
    );
  }

  async function runEmployee(role, task) {
    const result = await env.AI.run(MODEL, {
      messages: [
        {
          role: "system",
          content: ROLES[role] || ROLES.manager
        },
        {
          role: "user",
          content: task
        }
      ],
      max_tokens: 1600,
      chat_template_kwargs: {
        enable_thinking: false
      }
    });

    const output =
      result?.response ||
      result?.output_text ||
      result?.choices?.[0]?.message?.content ||
      result?.result?.response ||
      result?.result?.output_text ||
      result?.result?.choices?.[0]?.message?.content ||
      "";

    if (typeof output !== "string" || !output.trim()) {
      console.log("Hasil Workers AI:", JSON.stringify(result));
      throw new Error(
        "AI " + role + " tidak menghasilkan teks jawaban."
      );
    }

    return output.trim();
  }

  try {
    const manager = await runEmployee(
      "manager",
      "Atur proyek konten TikTok berikut dan tentukan hasil kerja setiap pegawai: " + topic
    );

    const searchResponse = await fetch(
      "https://api.tavily.com/search",
      {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + env.TAVILY_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          query: topic,
          search_depth: "advanced",
          topic: "general",
          max_results: 7,
          include_answer: true
        })
      }
    );

    if (!searchResponse.ok) {
      throw new Error(
        "Pencarian Tavily gagal: HTTP " + searchResponse.status
      );
    }

    const searchData = await searchResponse.json();

    const researchSources = (searchData.results || [])
      .map((item, index) => ({
        number: index + 1,
        title: item.title || "",
        url: item.url || "",
        content: String(item.content || "").slice(0, 1800)
      }))
      .filter(item => item.url && item.content);

    if (!researchSources.length) {
      throw new Error("Tavily tidak menemukan sumber riset.");
    }

    const research = await runEmployee(
      "researcher",
      "Lakukan riset berdasarkan hasil pencarian internet berikut." +
      "\nArahan Manager: " + manager +
      "\nTopik: " + topic +
      "\nJawaban Tavily: " + (searchData.answer || "Tidak tersedia") +
      "\nSUMBER INTERNET:\n" + JSON.stringify(researchSources) +
      "\nBuat laporan berisi fakta, tren, target penonton, ide konten, " +
      "sudut pandang unik, dan URL sumber untuk fakta penting. " +
      "Berikan jawaban akhir dalam teks biasa berbahasa Indonesia."
    );


    const script = await runEmployee(
      "scriptwriter",
      "Kamu adalah penulis naskah video pendek profesional untuk TikTok, YouTube Shorts, dan Instagram Reels.\n" +
      "Topik: " + topic +
      "\nGunakan riset berikut sebagai referensi fakta, bukan untuk disalin: \n" + research +
      "\n\nBUAT NASKAH VIDEO DENGAN ATURAN WAJIB:" +
      "\n- Tepat 5 adegan." +
      "\n- Setiap adegan hanya satu kalimat pendek." +
      "\n- Setiap kalimat maksimal 12 kata." +
      "\n- Kalimat pertama harus menjadi hook yang membuat penasaran." +
      "\n- Setiap adegan harus memiliki gambaran visual yang berbeda." +
      "\n- Gunakan bahasa Indonesia yang menarik, alami, emosional, dan mudah dipahami." +
      "\n- Bangun alur: hook, masalah, solusi, manfaat, penutup." +
      "\n- Jangan membuat laporan, penjelasan panjang, atau daftar fakta." +
      "\n- Jangan menulis judul, label adegan, nomor, caption, atau hashtag." +
      "\n- Pisahkan setiap adegan dengan tanda titik." +
      "\n- Keluarkan hanya 5 kalimat naskah video."
    );
    
    const videoRaw = await runEmployee(
      "video",
      "Kamu adalah sutradara film pendek, creative director, dan editor video profesional." +
      "\nTopik video: " + topic +
      "\nNaskah sebagai panduan cerita:\n" + script +
      "\n\nTUGAS UTAMA:" +
      "\nUbah ide dan pesan naskah menjadi cerita visual yang menarik." +
      "\nJANGAN menyalin kalimat naskah menjadi teks layar." +
      "\nJANGAN menjadikan naskah sebagai subtitle." +
      "\nPikirkan seperti sutradara kreatif: apa yang harus PENONTON LIHAT agar memahami dan tertarik pada cerita?" +
      "\n\nBUAT TEPAT 5 ADEGAN:" +
      "\n1. visual: gambarkan kejadian nyata secara spesifik, termasuk karakter, ekspresi, lingkungan, objek, dan aksi." +
      "\n2. screenText: buat headline kreatif maksimal 5 kata, bukan salinan naskah. Gunakan pertanyaan, kejutan, angka, atau kalimat pemancing rasa penasaran jika cocok." +
      "\n3. camera: tentukan gerakan kamera yang sesuai dengan aksi dan emosi adegan." +
      "\n4. duration: durasi 3 sampai 6 detik sesuai kebutuhan cerita." +
      "\n\nATURAN KREATIF:" +
      "\n- Setiap adegan harus memiliki visual dan komposisi berbeda." +
      "\n- Tampilkan aksi dan cerita, bukan hanya karakter berdiri." +
      "\n- Gunakan metafora visual untuk menjelaskan konsep yang abstrak." +
      "\n- Buat alur visual: pembuka mengejutkan, masalah, penemuan, manfaat, penutup berkesan." +
      "\n- Pertahankan karakter utama dan gaya visual yang konsisten." +
      "\n- Gaya cinematic 3D animation, detail tinggi, pencahayaan dramatis, format vertikal 9:16." +
      "\n- Teks layar harus singkat, kuat, mudah dibaca, dan berbeda dari kalimat naskah." +
      "\n- Jangan menambahkan tulisan, huruf, subtitle, atau watermark ke dalam deskripsi gambar." +
      "\n\nKeluarkan HANYA JSON valid dengan format:" +
      '\n{"scenes":[{"visual":"deskripsi visual detail","screenText":"headline kreatif","camera":"slow zoom in","duration":4}]}'
    );

    let videoPlan;

    try {
      const jsonMatch = videoRaw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("JSON storyboard tidak ditemukan.");
      videoPlan = JSON.parse(jsonMatch[0]);
    } catch (error) {
      throw new Error("Storyboard AI Video Creator tidak valid: " + error.message);
    }

    const videoScenes = (Array.isArray(videoPlan.scenes) ? videoPlan.scenes : [])
      .slice(0, 5)
      .map(scene => ({
        visual: String(scene.visual || ""),
        screenText: String(scene.screenText || ""),
        camera: String(scene.camera || "slow zoom in"),
        duration: Math.min(6, Math.max(3, Number(scene.duration) || 4))
      }));

    if (videoScenes.length !== 5 || videoScenes.some(scene => !scene.visual)) {
      throw new Error("AI Video Creator harus menghasilkan 5 adegan dengan visual lengkap.");
    }

    const video = videoScenes.map((scene, index) =>
      "Adegan " + (index + 1) +
      "\nVisual: " + scene.visual +
      "\nTeks layar: " + scene.screenText +
      "\nKamera: " + scene.camera +
      "\nDurasi: " + scene.duration + " detik"
    ).join("\n\n");

    const publisher = await runEmployee(
      "publisher",
      "Berdasarkan naskah:\n" + script +
      "\nStoryboard:\n" + video +
      "\nBuat judul, caption, hashtag, dan CTA."
    );

    return Response.json({
      ok: true,
      workflow: "completed",
    team: {
      manager,
      researcher: research,
      scriptwriter: script,
      video,
      videoScenes,
      publisher
    }
    }, { headers: cors });

  } catch (error) {
    return Response.json({
      ok: false,
      error: "Proses kerja tim gagal: " + String(error.message || error)
    }, { status: 500, headers: cors });
  }
}

   if (url.pathname.startsWith("/api/")) return Response.json({error:"Endpoint tidak ditemukan."},{status:404,headers:cors});
   return env.ASSETS.fetch(request);
 }
};
