/* ============================================================
   SAPA Sesama — Integrasi Tahap 2 (Supabase)
   Dimuat SETELAH script utama situs. Bila database belum aktif
   atau gagal dijangkau, situs tetap memakai data bawaan (Tahap 1).
   ============================================================ */
const SUPABASE_URL = "https://ltnzgftbhkhnxokbqyem.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_kJN92pUB20UKvT4pCFbInQ_YTm4YRKC";
const SNAP_AKTIF = true; // diaktifkan setelah Edge Functions + Server Key siap

(async function integrasiTahap2(){
  if (SUPABASE_ANON_KEY.startsWith("ISI_")) return; // belum dikonfigurasi
  try {
    const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    const [cmp, bnr, lap, setelan, don] = await Promise.all([
      sb.from("campaigns").select("*").in("status",["aktif","selesai"]).order("id"),
      sb.from("banners").select("*").eq("aktif",true).order("urutan"),
      sb.from("reports").select("*").order("id",{ascending:false}),
      sb.from("settings").select("*"),
      sb.from("donations").select("id,campaign_id,nama_tampil,jumlah").eq("status","sukses").order("id",{ascending:false}).limit(300),
    ]);
    if (cmp.error || !cmp.data || !cmp.data.length) return; // pakai data bawaan

    const donaturPer = {};
    (don.data||[]).forEach(d=>{
      (donaturPer[d.campaign_id] = donaturPer[d.campaign_id] || []);
      if (donaturPer[d.campaign_id].length < 10)
        donaturPer[d.campaign_id].push([d.nama_tampil, d.jumlah, "", d.id]);
    });

    CAMPAIGNS.length = 0;
    cmp.data.forEach(c=>CAMPAIGNS.push({
      id: c.id, judul: c.judul, kategori: c.kategori, penggalang: c.penggalang,
      target: c.target, terkumpul: c.terkumpul, sisaHari: c.sisa_hari,
      darurat: c.prioritas || [8,9,10,11,12,13].includes(c.id), warna: "linear-gradient(120deg,#0a5a84,#0aa6bd)",
      foto: c.foto || "", galeri: c.galeri || [], cerita: c.cerita || "",
      donatur: donaturPer[c.id] || [], rincian: c.rincian || [], emailPengaju: c.email_pengaju || null, terverifikasi: !!c.terverifikasi, statusCampaign: c.status, dicairkan: c.dicairkan||0, iklanTerpakai: c.iklan_terpakai||0, adminBankTerpotong: c.admin_bank_terpotong||0, kunciYayasan: c.kunci_yayasan, kunciPlatform: c.kunci_platform,
    }));

    if (lap.data && lap.data.length) {
      LAPORAN.length = 0;
      lap.data.forEach(r=>LAPORAN.push({
        judul: r.judul, kategori: r.kategori, tanggal: r.tanggal,
        foto: r.foto || "", campaign: r.campaign_id, ringkas: r.ringkasan || "",
      }));
    }

    (window.PROGRAM_SAPA||[]).forEach(c=>{ if(c.sisaHari>=365) c.tanpaBatas=true; if(!CAMPAIGNS.some(x=>x.judul===c.judul)) CAMPAIGNS.push(c); });
    renderKategori(); renderCampaign(); renderDaftar();
    renderSlider(); renderLaporan(); renderProgram();
    const pc=new URLSearchParams(location.search).get("campaign");
    if(pc) bukaCampaign(Number(pc));

    // Statistik nyata: hilangkan label "(contoh)" & pakai dana tersalurkan dari database
    const setMap = {}; (setelan.data||[]).forEach(s=>setMap[s.kunci]=s.nilai);
    const elTersalur = document.getElementById("stat-tersalurkan");
    if (elTersalur && setMap.dana_tersalurkan !== undefined)
      elTersalur.textContent = rp(Number(setMap.dana_tersalurkan||0));
    if (window.sesuaikanStat) sesuaikanStat();
    document.querySelectorAll(".stat small").forEach(sm=>{
      sm.textContent = sm.textContent.replace(" (contoh)", "");
    });

    pasangVideo(setMap);

    // Banner dari database: gambar desain utuh, tanpa tombol di atas foto
    if (bnr.data && bnr.data.length) pasangBannerDB(bnr.data);
    window.__sb = sb;
  } catch(e) { /* diam: situs tetap pada data bawaan */ }
})();

function pasangBannerDB(daftar){
  const wadah = document.getElementById("bannerUtama");
  const titik = document.getElementById("bannerTitik");
  if (!wadah) return;
  wadah.querySelectorAll(".banner-slide").forEach(el=>el.remove());
  titik.innerHTML = "";
  daftar.forEach((b,i)=>{
    const d = document.createElement("div");
    d.className = "banner-slide" + (i===0 ? " aktif" : "");
    d.style.backgroundImage = `url('${b.foto}')`;
    if (b.campaign_id) d.onclick = ()=>bukaCampaign(b.campaign_id);
    wadah.insertBefore(d, titik);
    const t = document.createElement("button");
    if (i===0) t.classList.add("aktif");
    t.setAttribute("aria-label","Banner "+(i+1));
    t.onclick = e=>{ e.stopPropagation(); keBannerDB(i); };
    titik.appendChild(t);
  });
  titik.classList.toggle("sembunyi", daftar.length < 2);
  let bi = 0, slides = wadah.querySelectorAll(".banner-slide");
  let timer = null;
  const mulai = ()=>{ if (daftar.length > 1 && !timer) timer = setInterval(()=>window.keBannerDB(bi+1), 2000); };
  const berhenti = ()=>{ if (timer){ clearInterval(timer); timer = null; } };
  window.keBannerDB = i=>{
    slides[bi].classList.remove("aktif"); titik.children[bi].classList.remove("aktif");
    bi = (i + daftar.length) % daftar.length;
    slides[bi].classList.add("aktif"); titik.children[bi].classList.add("aktif");
  };
  if (daftar.length > 1) {
    wadah.style.touchAction = "pan-y";
    let x0 = null, terseret = false;
    wadah.addEventListener("pointerdown", e=>{ x0 = e.clientX; terseret = false; berhenti(); });
    wadah.addEventListener("pointermove", e=>{ if (x0 !== null && Math.abs(e.clientX - x0) > 10) terseret = true; });
    const lepas = e=>{
      if (x0 === null) return;
      const dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) window.keBannerDB(bi + (dx < 0 ? 1 : -1));
      mulai();
    };
    wadah.addEventListener("pointerup", lepas);
    wadah.addEventListener("pointercancel", ()=>{ x0 = null; mulai(); });
    wadah.addEventListener("click", e=>{ if (terseret){ e.stopPropagation(); e.preventDefault(); terseret = false; } }, true);
    mulai();
  }
}

/* ===== Donasi Snap per-campaign (diaktifkan pada langkah pembayaran) =====
   Menggantikan kirimDonasi bawaan HANYA bila SNAP_AKTIF = true.
   Butuh: Edge Functions midtrans-create & midtrans-notify terpasang,
   secret MIDTRANS_SERVER_KEY terisi, dan Snap.js dimuat di index.html. */
if (SNAP_AKTIF) {
  window.kirimDonasi = async function(){
    const namaEl = document.getElementById("dNama");
    const jumlahEl = document.getElementById("dNominal");
    const sembunyiEl = document.getElementById("dSembunyi");
    const jumlah = Number(jumlahEl?.value || 0);
    if (!campaignAktif || jumlah < 1000) { alert("Isi nominal donasi minimal Rp1.000 terlebih dahulu."); return; }
    try {
      const r = await fetch(SUPABASE_URL + "/functions/v1/midtrans-create", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
        body: JSON.stringify({
          campaign_id: campaignAktif.id, jumlah,
          nama: sembunyiEl?.checked ? (document.getElementById("dNamaSamaran")?.value || "Hamba Allah") : (namaEl?.value || ""),
          sembunyikan_nama: false,
          pesan: document.getElementById("dPesan")?.value || "",
        }),
      });
      const hasil = await r.json();
      if (!hasil.token) throw new Error(hasil.error || "Gagal membuat transaksi");
      window.snap.pay(hasil.token, {
        onSuccess: ()=>{ alert("Terima kasih! Donasi Anda berhasil. Angka terkumpul akan terbarui otomatis."); },
        onPending: ()=>{ alert("Pembayaran menunggu penyelesaian. Selesaikan sesuai petunjuk Midtrans ya."); },
        onError:   ()=>{ alert("Pembayaran gagal. Silakan coba lagi."); },
      });
    } catch(e) { alert("Maaf, donasi belum bisa diproses: " + e.message); }
  };
}

function pasangVideo(setMap){
  const panel = document.getElementById("panelVideo");
  if (!panel) return;
  const sumber = setMap.video_sumber || "";
  const tombol = '<button class="tombol-putar" aria-label="Putar video"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button>';
  if (sumber === "file" && setMap.video_file) {
    panel.innerHTML = (setMap.video_poster ? '<img class="sampul-video" src="'+setMap.video_poster+'" alt="Sampul video SAPA Sesama">' : "") + tombol;
    panel.querySelector(".tombol-putar").onclick = () => {
      panel.innerHTML = '<video controls autoplay playsinline src="'+setMap.video_file+'"></video>';
    };
  } else if (sumber === "youtube" && setMap.video_url) {
    const m = String(setMap.video_url).match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
    if (!m) return;
    const id = m[1];
    panel.innerHTML = '<img class="sampul-video" src="https://i.ytimg.com/vi/'+id+'/hqdefault.jpg" alt="Sampul video SAPA Sesama">' + tombol;
    panel.querySelector(".tombol-putar").onclick = () => {
      panel.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0" title="Video SAPA Sesama" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
    };
  }
}
