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
    return Response.json({ error: "Cloudflare Workers AI belum aktif" }, { status: 503 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Format permintaan tidak valid" }, { status: 400 });
  }

  const topic = String(body.prompt || "").trim().slice(0, 3000);
  if (!topic) {
    return Response.json({ error: "Instruksi konten belum diisi" }, { status: 400 });
  }


const runEmployee = async (role, task) => {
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
    max_tokens: 1000
  });

  const output =
    typeof result === "string" ? result :
    result?.response ??
    result?.result?.response ??
    result?.output_text ??
    result?.result?.output_text ??
    result?.choices?.[0]?.message?.content ??
    result?.result?.choices?.[0]?.message?.content;

  if (typeof output !== "string" || !output.trim()) {
    console.log("Hasil Workers AI:", JSON.stringify(result));
    throw new Error("Hasil AI kosong atau format jawaban tidak dikenali.");
  }

  return output.trim();
};

  try {
    const manager = await runEmployee(
      "manager",
      "Atur proyek konten TikTok berikut dan tentukan hasil yang harus dibuat setiap pegawai: " + topic
    );

    const research = await runEmployee(
      "researcher",
      "Berdasarkan arahan Manager:\n" + manager + "\nTopik: " + topic +
      "\nBuat riset ide, target penonton, dan sudut konten."
    );

    const script = await runEmployee(
      "scriptwriter",
      "Berdasarkan riset berikut:\n" + research +
      "\nBuat hook 3 detik, naskah narasi, dan teks layar untuk topik: " + topic
    );

    const video = await runEmployee(
      "video",
      "Berdasarkan naskah berikut:\n" + script +
      "\nBuat storyboard video vertikal TikTok 9:16, adegan, visual, gerakan, dan durasi."
    );

    const publisher = await runEmployee(
      "publisher",
      "Siapkan paket publikasi berdasarkan naskah:\n" + script +
      "\nStoryboard:\n" + video +
      "\nBuat caption, hashtag relevan, CTA, dan judul."
    );

    return Response.json({
      ok: true,
      workflow: "completed",
      team: { manager, researcher: research, scriptwriter: script, video, publisher }
    });
  } catch (error) {
    return Response.json({
      ok: false,
      error: "Proses kerja tim gagal: " + String(error.message || error)
    }, { status: 500 });
  }
}

   if (url.pathname.startsWith("/api/")) return Response.json({error:"Endpoint tidak ditemukan."},{status:404,headers:cors});
   return env.ASSETS.fetch(request);
 }
};
