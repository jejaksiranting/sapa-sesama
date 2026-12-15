function pasangPixelIklan(daftar){
  const m={}; (daftar||[]).forEach(r=>m[r.kunci]=r.nilai);
  if(m.pixel_meta&&!window.fbq){
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init',m.pixel_meta); fbq('track','PageView');
  }
  if(m.tag_google&&!window.gtag){
    const sc=document.createElement('script'); sc.async=true;
    sc.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(m.tag_google);
    document.head.appendChild(sc);
    window.dataLayer=window.dataLayer||[]; window.gtag=function(){dataLayer.push(arguments);};
    gtag('js',new Date()); gtag('config',m.tag_google);
  }
}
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
    const sb = klienPublik();
    try{
      const {data:videoSetelan}=await sb.from("settings").select("kunci,nilai").in("kunci",["video_daftar","video_url","video_sumber","video_file","video_poster"]);
      const videoMap={}; (videoSetelan||[]).forEach(x=>videoMap[x.kunci]=x.nilai);
      pasangVideo(videoMap);
    }catch(e){}
    const batasWaktu=(janji,ms=8000)=>Promise.race([Promise.resolve(janji),new Promise(r=>setTimeout(()=>r({data:null,error:new Error("timeout")}),ms))]);
    const ambilCampaign=async()=>{
      const hasil=await batasWaktu(sb.from("campaigns").select("*").in("status",["aktif","selesai"]).order("id"),8000);
      if(hasil.data&&hasil.data.length) return hasil;
      const resp=await fetch(SUPABASE_URL+"/rest/v1/campaigns?select=*&status=in.(aktif,selesai)&order=id",{headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+SUPABASE_ANON_KEY}});
      if(!resp.ok) throw new Error("campaign gagal dimuat");
      return {data:await resp.json(),error:null};
    };
    const [cmp, bnr, lap, setelan, don, rel] = await Promise.all([
      ambilCampaign(),
      batasWaktu(sb.from("banners").select("*,campaigns(foto)").eq("aktif",true).order("urutan")),
      batasWaktu(sb.from("reports").select("*").order("id",{ascending:false})),
      batasWaktu(sb.from("settings").select("*")).then(r=>{ try{ pasangPixelIklan(r.data||[]); }catch(e){} return r; }),
      batasWaktu(sb.from("donations").select("id,campaign_id,nama_tampil,jumlah,pesan").eq("status","sukses").order("id",{ascending:false}).limit(300)),
      batasWaktu(sb.from("profil_penggalang").select("jenis").ilike("jenis","%relawan%")),
    ]);
    // Banner dari database dipasang lebih dulu agar tetap bergerak
    // walaupun bagian lain gagal.
    try{ if (bnr.data && bnr.data.length) pasangBannerDB(bnr.data); }catch(e){}
    if (cmp.error || !cmp.data || !cmp.data.length) return; // pakai data bawaan

    const donaturPer = {};
    (don.data||[]).forEach(d=>{
      (donaturPer[d.campaign_id] = donaturPer[d.campaign_id] || []);
      if (donaturPer[d.campaign_id].length < 10)
        donaturPer[d.campaign_id].push([d.nama_tampil, d.jumlah, d.pesan||"", d.id]);
    });

    const emailPenggalang=[...new Set(cmp.data.map(c=>c.email_pengaju).filter(Boolean))];
    const profilPerEmail={};
    if(emailPenggalang.length){
      const {data:profilPenggalang}=await sb.from("profil_penggalang")
        .select("email,nama_tampil,foto_profil").in("email",emailPenggalang);
      (profilPenggalang||[]).forEach(p=>{ profilPerEmail[p.email]=p; });
    }
    CAMPAIGNS.length = 0;
    const hariIni=new Date(); hariIni.setHours(0,0,0,0);
    cmp.data.forEach(c=>{
      let sisaHari=c.sisa_hari, status=c.status;
      if(c.tanggal_berakhir){
        sisaHari=Math.round((new Date(c.tanggal_berakhir+"T00:00:00")-hariIni)/86400000);
        if(status==="aktif" && sisaHari<0){ status="selesai"; sisaHari=0; }
      }
      CAMPAIGNS.push({
      id: c.id, judul: c.judul, kategori: c.kategori, penggalang: c.penggalang,
      target: c.target, terkumpul: c.terkumpul, sisaHari, tanggalBerakhir: c.tanggal_berakhir||"",
      darurat: c.prioritas || [8,9,10,11,12,13].includes(c.id), warna: "linear-gradient(120deg,#0a5a84,#0aa6bd)",
      foto: c.foto || "", slug: c.slug || "", galeri: c.galeri || [], cerita: c.cerita || "",
      donatur: donaturPer[c.id] || [], rincian: c.rincian || [], emailPengaju: c.email_pengaju || null,
      namaTampilPenggalang: (profilPerEmail[c.email_pengaju]||{}).nama_tampil || "",
      fotoPenggalang: (profilPerEmail[c.email_pengaju]||{}).foto_profil || "", terverifikasi: !!c.terverifikasi, tingkatVerifikasi: c.tingkat_verifikasi || (c.terverifikasi?"optimasi":"belum"), statusCampaign: status, dicairkan: c.dicairkan||0, iklanTerpakai: c.iklan_terpakai||0, adminBankTerpotong: c.admin_bank_terpotong||0, kunciYayasan: c.kunci_yayasan, kunciPlatform: c.kunci_platform,
      jenisPengaju: c.jenis_pengaju || "", jenisCampaign: c.jenis_campaign || "", namaPenerima: c.nama_penerima || "", diagnosis: c.diagnosis || c.diagnosa || "", ajakanSingkat: c.ajakan_singkat || "", subkategori: c.subkategori || "", usiaPenerima: c.usia_penerima || "", wilayahTampil: c.wilayah_tampil || "", dibuatPada: c.dibuat_pada || c.created_at || "",
    });});

    if (lap.data && lap.data.length) {
      LAPORAN.length = 0;
      lap.data.forEach(r=>LAPORAN.push({
        judul: r.judul, kategori: r.kategori, tanggal: r.tanggal,
        foto: r.foto || "", campaign: r.campaign_id, ringkas: r.ringkasan || "",
      }));
    }

    (window.PROGRAM_SAPA||[]).forEach(c=>{ if(c.sisaHari>=365) c.tanpaBatas=true; c.donatur=c.donatur||[]; if(!CAMPAIGNS.some(x=>x.judul===c.judul)) CAMPAIGNS.push(c); });
    try{ if(typeof selesaikanRuteAwal==="function") selesaikanRuteAwal(true); }catch(e){}
    // Real-time: donasi sukses baru langsung tampil tanpa reload
    sb.channel("donasi-live")
      .on("postgres_changes", { event:"UPDATE", schema:"public", table:"donations", filter:"status=eq.sukses" }, async (payload)=>{
        const d = payload.new;
        const c = CAMPAIGNS.find(x=>x.id===d.campaign_id);
        if (!c) return;
        const { data: segar } = await sb.from("campaigns").select("terkumpul,donatur").eq("id", d.campaign_id).single();
        if (segar) c.terkumpul = segar.terkumpul;
        c.donatur = c.donatur || [];
        if (!c.donatur.some(x=>x[3]===d.id)) c.donatur.unshift([d.nama_tampil, d.jumlah, d.pesan||"", d.id]);
        renderCampaign(); renderDaftar();
        if (typeof campaignAktif!=="undefined" && campaignAktif && campaignAktif.id===d.campaign_id && typeof bukaCampaign==="function") bukaCampaign(d.campaign_id);
      })
      .subscribe();
    renderKategori(); renderCampaign(); renderDaftar();
    renderSlider(); renderLaporan(); renderProgram();
    const pc=new URLSearchParams(location.search).get("galang dana");
    if(pc) bukaCampaign(Number(pc));

    // Statistik nyata: hilangkan label "(contoh)" & pakai dana tersalurkan dari database
    const setMap = {}; (setelan.data||[]).forEach(s=>setMap[s.kunci]=s.nilai);
    const elTersalur = document.getElementById("stat-tersalurkan");
    if (elTersalur && setMap.dana_tersalurkan !== undefined)
      elTersalur.textContent = rp(Number(setMap.dana_tersalurkan||0));
    // Koreksi manual statistik: kosong = otomatis
    const koreksi=(id,kunci,format)=>{ const el=document.getElementById(id);
      if(el&&setMap[kunci]) el.textContent=format(setMap[kunci]); };
    koreksi("stat-terkumpul","stat_terkumpul_manual",v=>rp(Number(v||0)));
    koreksi("stat-galang dana","stat_campaign_manual",v=>v);
    koreksi("stat-donatur","stat_donatur_manual",v=>v+"+");
    // Otomatis dari data SAPA Sesama; isian manual admin mengoreksinya bila diisi
    const terbantuOtomatis = CAMPAIGNS.filter(c=>(c.dicairkan||0)>0).length;
    const programOtomatis = CAMPAIGNS.length;
    ["stat-terbantu","stat-terbantu-relawan"].forEach(id=>{
      const el=document.getElementById(id);
      if(el) el.textContent = setMap.stat_terbantu ? setMap.stat_terbantu : terbantuOtomatis;
    });
    ["stat-program","stat-program-relawan"].forEach(id=>{
      const el=document.getElementById(id);
      if(el) el.textContent = setMap.stat_program ? setMap.stat_program : programOtomatis;
    });
    ["stat-relawan","stat-relawan-laporan"].forEach(id=>{
      const el=document.getElementById(id);
      if(el) el.textContent=(rel&&rel.data?rel.data.length:0);
    });
    const pasang=(id,nilai)=>{ const el=document.getElementById(id); if(el&&nilai) el.href=nilai; };
    if(setMap.motto){ const el=document.getElementById("mottoSitus"); if(el) el.textContent=setMap.motto; }
    pasang("sosialFacebook",setMap.sosial_facebook);
    pasang("sosialInstagram",setMap.sosial_instagram);
    pasang("sosialTiktok",setMap.sosial_tiktok);
    pasang("sosialYoutube",setMap.sosial_youtube);
    if(setMap.kontak_whatsapp){ const el=document.getElementById("kontakWhatsapp");
      if(el){ const nomor=setMap.kontak_whatsapp.replace(/[^0-9]/g,"").replace(/^0/,"62");
        el.href="https://wa.me/"+nomor; el.textContent=setMap.kontak_whatsapp; } }
    if(setMap.kontak_email){ const el=document.getElementById("kontakEmail");
      if(el){ el.href="mailto:"+setMap.kontak_email; el.textContent=setMap.kontak_email; } }
    const teks=(id,nilai)=>{ const el=document.getElementById(id); if(el&&nilai) el.textContent=nilai; };
    const daftar=(id,nilai)=>{ const el=document.getElementById(id);
      if(el&&nilai) el.innerHTML=nilai.split("\n").filter(Boolean).map(x=>"<li>"+x.replace(/</g,"&lt;")+"</li>").join(""); };
    teks("tentangSejarah",setMap.tentang_sejarah);
    teks("tentangVisi",setMap.tentang_visi);
    daftar("tentangMisi",setMap.tentang_misi);
    daftar("tentangLegalitas",setMap.tentang_legalitas);
    teks("alamatYayasan",setMap.alamat_yayasan);
    if(setMap.slogan_yayasan) teks("sloganYayasan","\u201c"+setMap.slogan_yayasan+"\u201d");
    if(setMap.logo_url) document.querySelectorAll(".logoSitus").forEach(el=>el.src=setMap.logo_url);
    if(setMap.pengumuman_aktif==="ya"&&setMap.pengumuman){
      const el=document.getElementById("pengumumanSitus");
      if(el){ el.textContent=setMap.pengumuman; el.classList.remove("sembunyi"); } }
    [["seksi-video","tampil_video"],["seksi-cara","tampil_cara"],["seksi-laporan","tampil_laporan"],["seksi-profil","tampil_profil"]]
      .forEach(([id,kunci])=>{ if(setMap[kunci]==="tidak"){ const el=document.getElementById(id); if(el) el.style.display="none"; } });
    if (window.sesuaikanStat) sesuaikanStat();
    document.querySelectorAll(".stat small").forEach(sm=>{
      sm.textContent = sm.textContent.replace(" (contoh)", "");
    });

    if(setMap.kegiatan_relawan_gambar){
      const daftarKegiatan=setMap.kegiatan_relawan_gambar.split(/\n+/).map(x=>x.trim()).filter(Boolean);
      if(daftarKegiatan.length) pasangKegiatanRelawan(daftarKegiatan,setMap.kegiatan_relawan_bergerak!=="tidak");
    }
    if(setMap.kabar_relawan){
      let daftarKabar=[]; try{ daftarKabar=JSON.parse(setMap.kabar_relawan)||[]; }catch(e){}
      if(daftarKabar.length){
        const seksi=document.getElementById("seksiKabarRelawan");
        const jalur=document.getElementById("jalurRelawan");
        const aman=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
        if(jalur) jalur.innerHTML=daftarKabar.map(k=>`
   <article class="laporan-kartu" style="cursor:default">
     ${k.foto?`<div class="lap-foto" style="background-image:url('${aman(k.foto)}')">${k.tanggal?`<span class="lap-tgl">${aman(k.tanggal)}</span>`:""}</div>`:""}
     <div class="lap-isi">
       <span class="lap-kat">Kabar Relawan</span>
       <h3>${aman(k.judul)}</h3>
       <p>${aman(k.isi)}</p>
     </div>
   </article>`).join("");
        if(seksi) seksi.classList.remove("sembunyi");
        if(jalur&&setMap.kabar_relawan_bergerak!=="tidak"&&typeof geserOtomatisLaporan==="function") geserOtomatisLaporan(jalur);
      }
    }
    if(setMap.terima_kasih_judul) teks("terimaKasihJudul",setMap.terima_kasih_judul);
    if(setMap.terima_kasih_isi){
      const wadah=document.getElementById("terimaKasihIsi");
      if(wadah) wadah.innerHTML=String(setMap.terima_kasih_isi).split(/\n\s*\n/).filter(Boolean).map(p=>
        '<p style="color:#3c4f5e;max-width:680px;margin:10px auto">'+p.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")+'</p>').join("");
    }
    try{ pasangVideo(setMap); }catch(e){}
    window.berandaAtur={urutan:String(setMap.beranda_urutan||"prioritas,sapa,unggulan,panjang").split(",").map(x=>x.trim()).filter(Boolean)};
    ["prioritas","sapa","unggulan","panjang"].forEach(k=>{
      window.berandaAtur[k]={mode:setMap["beranda_"+k+"_mode"]||"otomatis",manual:String(setMap["beranda_"+k+"_manual"]||(k==="sapa"?setMap.program_sapa_manual||"":"")).split(",").map(x=>x.trim()).filter(Boolean)};
    });
    if(typeof renderSlider==="function") renderSlider();
    if(setMap.unggulan_batas!==undefined&&setMap.unggulan_batas!==""){
      window.batasUnggulan=Number(setMap.unggulan_batas)||0;
      if(typeof renderSlider==="function") renderSlider();
    }
    if(setMap.media_informasi_gambar){
      const daftarMedia=setMap.media_informasi_gambar.split(/\n+/).map(x=>x.trim()).filter(Boolean);
      if(daftarMedia.length) pasangMediaInformasi(daftarMedia);
    }
    if(setMap.unggulan_segera_gambar){
      const daftar=setMap.unggulan_segera_gambar.split(/\n+/).map(x=>x.trim()).filter(Boolean);
      if(daftar.length){
        window.gambarUnggulanSegera=daftar;
        const g=document.getElementById("gambarUnggulanSegera");
        if(g) g.src=daftar[0];
      }
    }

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
    d.style.backgroundImage = `url('${b.campaigns?.foto||b.foto}')`;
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
  const mulai = ()=>{ if (daftar.length > 1 && !timer) timer = setInterval(()=>window.keBannerDB(bi+1), 3000); };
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

/* ===== Donasi Snap per-galang dana (diaktifkan pada langkah pembayaran) =====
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
          email: await (async()=>{ try{ const {data}=await klienPublik().auth.getSession(); return data.session?data.session.user.email:null; }catch(e){ return null; } })(),
        }),
      });
      const hasil = await r.json();
      if (!hasil.token) throw new Error(hasil.error || "Gagal membuat transaksi");
      const idDonasi = campaignAktif.id;
      window.snap.pay(hasil.token, {
        onSuccess: ()=>{
          alert("Terima kasih! Donasi Anda berhasil.");
          setTimeout(()=>location.reload(), 2500);
        },
        onPending: ()=>{ alert("Pembayaran menunggu penyelesaian. Selesaikan sesuai petunjuk Midtrans ya."); },
        onError:   ()=>{ alert("Pembayaran gagal. Silakan coba lagi."); },
      });
    } catch(e) { alert("Maaf, donasi belum bisa diproses: " + e.message); }
  };
}

function pasangVideo(setMap){
  const panel = document.getElementById("panelVideo");
  if (!panel) return;
  const tombol = '<button class="tombol-putar" aria-label="Putar video"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button>';
  const daftar = String(setMap.video_daftar || setMap.video_url || "").split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const ids = daftar.map(u=>{ const m=u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/); return m?m[1]:null; }).filter(Boolean);
  if (setMap.video_sumber === "file" && setMap.video_file) {
    panel.innerHTML = (setMap.video_poster ? '<img class="sampul-video" src="'+setMap.video_poster+'" alt="Sampul video SAPA Sesama">' : "") + tombol;
    panel.querySelector(".tombol-putar").onclick = () => {
      panel.innerHTML = '<video controls autoplay playsinline src="'+setMap.video_file+'"></video>';
    };
    return;
  }
  if (!ids.length) return;
  panel.style.overflow="hidden";
  panel.innerHTML = '<div id="jalurVideo" style="display:flex;height:100%;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none">'
    + ids.map(id=>'<div style="position:relative;min-width:100%;height:100%;scroll-snap-align:start">'
      + '<img class="sampul-video" src="https://i.ytimg.com/vi/'+id+'/maxresdefault.jpg" onerror="this.onerror=null;this.src=\'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg\'" alt="Sampul video SAPA Sesama">'
      + '<button class="tombol-putar" data-video="'+id+'" aria-label="Putar video"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></button></div>').join("")
    + '</div>';
  panel.querySelectorAll(".tombol-putar").forEach(b=>b.onclick=()=>{
    panel.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/'+b.dataset.video+'?autoplay=1&rel=0" title="Video SAPA Sesama" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
  });
  const jalur=document.getElementById("jalurVideo");
  if (jalur && ids.length>1){
    let ditahan=false;
    jalur.addEventListener("pointerdown",()=>ditahan=true);
    ["pointerup","pointercancel","pointerleave"].forEach(ev=>jalur.addEventListener(ev,()=>setTimeout(()=>ditahan=false,3000)));
    setInterval(()=>{
      if(ditahan || !document.getElementById("jalurVideo")) return;
      if(jalur.scrollLeft+jalur.clientWidth>=jalur.scrollWidth-10) jalur.scrollTo({left:0,behavior:"smooth"});
      else jalur.scrollBy({left:jalur.clientWidth,behavior:"smooth"});
    },4000);
  }
}

async function muatTahapPencairan(campaignId){
  const el=document.getElementById("rincianTahap"); if(!el) return;
  const {data,error}=await klienPublik().from("pencairan").select("*").eq("campaign_id",campaignId).eq("status","disetujui").order("id");
  if(error||!data||!data.length){ el.innerHTML='<p style="color:var(--abu);font-size:13.5px;margin:8px 0 0">Belum ada realisasi pencairan. Setiap tahap pencairan akan tampil di sini.</p>'; return; }
  const c=campaignAktif;
  const bersih=Math.max(0,c.terkumpul-(c.iklanTerpakai||0)-(c.adminBankTerpotong||0));
  const terkunci=c.statusCampaign==="selesai";
  const yayasan=(terkunci&&c.kunciYayasan!=null)?c.kunciYayasan:Math.round(bersih*0.10);
  const platform=(terkunci&&c.kunciPlatform!=null)?c.kunciPlatform:Math.round(bersih*0.05);
  let sisa=bersih-yayasan-platform;
  const rencana=rincianCampaign(c).filter(r=>!["Operasional Yayasan SAPA Tasikmalaya (maks 10%)","Pengembangan & Pemeliharaan Platform SAPA Sesama (5%)","Estimasi Biaya Optimasi/Iklan"].includes(r[0]));
  const tebakPos=p=>{ if(p.pos) return p.pos; const k=(p.keperluan||"").toLowerCase();
    if(k.includes("transportasi")||k.includes("akomodasi")) return "Operasional Pengobatan";
    if(k.includes("kaki palsu")||k.includes("penunjang")) return "Kebutuhan Penunjang Pengobatan";
    if(k.includes("pendamping")) return "Operasional Lembaga/Relawan Pendamping";
    if(k.includes("subsidi")) return "Subsidi Silang Program";
    return "Biaya Rumah Sakit"; };
  const blok=data.map((p,i)=>{
    const cair={}, subCair={};
    (Array.isArray(p.rincian_pos)&&p.rincian_pos.length?p.rincian_pos:[[tebakPos(p),p.nominal]]).forEach(r=>{
      cair[r[0]]=(cair[r[0]]||0)+(Number(r[1])||0);
      if(Array.isArray(r[2])&&r[2].length) subCair[r[0]]=(subCair[r[0]]||[]).concat(r[2]);
    });
    const sisaAwal=sisa;
    sisa-=p.nominal+(p.admin_bank_transfer||0);
    const barisPos=rencana.map(r=>`<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid #e6f0f4;font-size:13.5px">
      <span>${r[0]}${(subCair[r[0]]||[]).map((x,j)=>`<br><small style="color:#3c4f5e;padding-left:14px">${String.fromCharCode(97+j)}. ${String(x[0]).replace(/</g,"&lt;")} — ${rp(x[1])}</small>`).join("")}</span>
      <b style="white-space:nowrap">${rp(cair[r[0]]||0)}</b></div>`).join("");
    return `<div class="blok-tahap" style="display:${i===data.length-1?"block":"none"}">
      <h4 style="color:var(--biru-gelap);margin:12px 0 2px;font-size:15px">Realisasi Tahap ${i+1}</h4>
      <div style="color:var(--abu);font-size:12.5px;margin-bottom:4px">${p.keperluan} · ${new Date(p.tanggal_cair?p.tanggal_cair+"T00:00:00":p.dibuat).toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}</div>
      <div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;font-size:13.5px"><span>Sisa dana bersih${i===0?" (dari Total Capaian Program)":" tahap "+i}</span><b style="white-space:nowrap">${rp(Math.max(0,sisaAwal))}</b></div>
      ${barisPos}
      <div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;border-top:1px solid #e6f0f4;font-size:13.5px"><span>Biaya Admin Bank untuk Transfer</span><b style="white-space:nowrap">${rp(p.admin_bank_transfer||0)}</b></div>
      <div style="display:flex;justify-content:space-between;gap:12px;padding:8px 0 2px;font-size:14px"><b>Sisa dana bersih tahap ${i+1}</b><b style="color:var(--biru-gelap);white-space:nowrap">${rp(Math.max(0,sisa))}</b></div>
    </div>`;}).join("");
  el.innerHTML=blok+(data.length>1?`<div style="display:flex;gap:8px;justify-content:center;margin-top:12px">
    ${data.map((_,i)=>`<button onclick="geserTahap(${i})" class="tombol-tahap" style="padding:7px 14px;border-radius:999px;border:1px solid #cfdde6;background:${i===data.length-1?"var(--biru-gelap)":"#fff"};color:${i===data.length-1?"#fff":"var(--biru-gelap)"};font-weight:700;cursor:pointer">Tahap ${i+1}</button>`).join("")}
  </div>`:"");
}
function geserTahap(i){
  document.querySelectorAll(".blok-tahap").forEach((b,j)=>b.style.display=j===i?"block":"none");
  document.querySelectorAll(".tombol-tahap").forEach((b,j)=>{ b.style.background=j===i?"var(--biru-gelap)":"#fff"; b.style.color=j===i?"#fff":"var(--biru-gelap)"; });
}

function renderCerita(teks){
  let t=String(teks||"");
  // Cerita lama tersimpan dalam beberapa format: teks biasa, markdown
  // ([[foto:url]], [teks](url), ![alt](url)), dan HTML dari editor
  // (<p>, <div>, <img>, <a>). Semuanya dinormalkan dulu ke teks+markdown,
  // baru di-escape dan dirender, supaya tidak ada kode mentah yang tampil.
  if(/&lt;(div|p|img|br|a|b|strong|span|h3|blockquote|li)[\s&gt;]/.test(t)){
    t=t.replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,"&");
  }
  t=t.replace(/!\[[^\]]*\]\((https?:[^)\s]+)\)/g,"\n\n[[foto:$1]]\n\n");
  t=t.replace(/<img[^>]*\ssrc=["']([^"']+)["'][^>]*>/gi,"\n\n[[foto:$1]]\n\n");
  t=t.replace(/<a[^>]*\shref=["'](https?:[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,function(m,url,isi){
    const label=isi.replace(/<[^>]+>/g,"").trim()||url;
    return "["+label+"]("+url+")";
  });
  t=t.replace(/<(b|strong)>([\s\S]*?)<\/\1>/gi,"**$2**")
     .replace(/<(i|em)>([\s\S]*?)<\/\1>/gi,"*$2*")
     .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi,"\n\n## $1\n\n")
     .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi,"\n\n> $1\n\n")
     .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi,"\n- $1")
     .replace(/<br\s*\/?>/gi,"\n")
     .replace(/<\/(p|div|ul|ol)>/gi,"\n\n")
     .replace(/<[^>]+>/g,"");
  t=t.replace(/&nbsp;/g," ").replace(/&amp;/g,"&");
  // URL foto telanjang sebaris menjadi gambar; URL lain menjadi tautan.
  // Tautan/foto markdown yang sudah jadi dilindungi dulu agar URL di
  // dalamnya tidak diubah lagi.
  const terlindung=[];
  t=t.replace(/\[\[foto:[^\]]+\]\]|\[[^\]]+\]\(https?:[^)]+\)/g,function(m){
    terlindung.push(m); return "\u0001"+(terlindung.length-1)+"\u0002";
  });
  t=t.replace(/^\s*(https?:\/\/\S+\.(?:jpg|jpeg|png|webp|gif)(?:\?\S*)?)\s*$/gim,"\n\n[[foto:$1]]\n\n");
  t=t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g,function(m,awal,url){
    return awal+"["+url+"]("+url+")";
  });
  t=t.replace(/\u0001(\d+)\u0002/g,function(m,i){ return terlindung[Number(i)]; });
  t=t.replace(/\n{3,}/g,"\n\n").trim();
  return t.replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/\[\[foto:((?:https?:\/\/|assets\/)[^\]]+)\]\]/g,'<img src="$1" alt="Dokumentasi galang dana" loading="lazy" style="max-width:100%;border-radius:12px;margin:14px auto;display:block">')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g,'<a href="$2" target="_blank" rel="noopener" style="color:var(--biru-gelap);font-weight:700;text-decoration:underline">$1</a>')
    .replace(/^## (.+)$/gm,'<span style="display:block;font-size:17px;font-weight:800;color:var(--biru-gelap);margin:14px 0 4px">$1</span>')
    .replace(/^&gt; (.+)$/gm,'<span style="display:block;border-left:4px solid #0aa6bd;background:#f4f8fb;padding:10px 14px;margin:12px 0;font-style:italic">$1</span>')
    .replace(/^- (.+)$/gm,'<span style="display:block;padding-left:18px;text-indent:-12px">• $1</span>')
    .replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\*([^*]+)\*/g,'<i>$1</i>');
}

function pasangKegiatanRelawan(daftar,bergerak){
  pasangFotoKegiatan("seksiKegiatanRelawanHalaman","kegiatanRelawanHalaman","gambarKegiatanRelawanHalaman",daftar,bergerak);
}
function pasangFotoKegiatan(idSeksi,idWadah,idGambar,daftar,bergerak){
  const seksi=document.getElementById(idSeksi);
  const wadah=document.getElementById(idWadah);
  const gambar=document.getElementById(idGambar);
  if(!seksi||!wadah||!gambar||!daftar.length) return;
  seksi.classList.remove("sembunyi");
  let urut=0, jeda=false;
  function tampil(i){
    urut=(i+daftar.length)%daftar.length;
    gambar.style.opacity="0";
    setTimeout(()=>{ gambar.src=daftar[urut]; gambar.style.opacity="1"; },250);
  }
  gambar.src=daftar[0];
  if(daftar.length>1){
    if(bergerak!==false) setInterval(()=>{ if(!jeda) tampil(urut+1); },4000);
    let awalX=null;
    wadah.addEventListener("pointerdown",e=>{ awalX=e.clientX; jeda=true; });
    wadah.addEventListener("pointerup",e=>{
      if(awalX===null) return;
      const geser=e.clientX-awalX; awalX=null;
      if(Math.abs(geser)>40) tampil(urut+(geser<0?1:-1));
      setTimeout(()=>{ jeda=false; },4000);
    });
    wadah.addEventListener("pointerleave",()=>{ awalX=null; setTimeout(()=>{ jeda=false; },4000); });
    gambar.addEventListener("click",()=>{ jeda=true; tampil(urut+1); setTimeout(()=>{ jeda=false; },4000); });
  }
}
function pasangMediaInformasi(daftar){
  const wadah=document.getElementById("mediaInformasi");
  const gambar=document.getElementById("gambarMediaInformasi");
  if(!wadah||!gambar||!daftar.length) return;
  let urut=0, jeda=false;
  function tampil(i){
    urut=(i+daftar.length)%daftar.length;
    gambar.style.opacity="0";
    setTimeout(()=>{ gambar.src=daftar[urut]; gambar.style.opacity="1"; },250);
  }
  gambar.src=daftar[0];
  if(daftar.length>1){
    setInterval(()=>{ if(!jeda) tampil(urut+1); },4000);
    let awalX=null;
    wadah.addEventListener("pointerdown",e=>{ awalX=e.clientX; jeda=true; });
    wadah.addEventListener("pointerup",e=>{
      if(awalX===null) return;
      const geser=e.clientX-awalX; awalX=null;
      if(Math.abs(geser)>40) tampil(urut+(geser<0?1:-1));
      setTimeout(()=>{ jeda=false; },4000);
    });
    wadah.addEventListener("pointerleave",()=>{ awalX=null; setTimeout(()=>{ jeda=false; },4000); });
    gambar.addEventListener("click",()=>{ jeda=true; tampil(urut+1); setTimeout(()=>{ jeda=false; },4000); });
  }
}

/* Foto, kabar, dan ucapan terima kasih halaman Relawan dimuat tersendiri,
   supaya tetap tampil walau pemuatan data galang dana gagal. */
(async function muatHalamanRelawan(){
  try{
    const sb = klienPublik();
    const { data } = await sb.from("settings").select("*")
      .in("kunci",["kegiatan_relawan_gambar","kegiatan_relawan_bergerak","kabar_relawan","kabar_relawan_bergerak","terima_kasih_judul","terima_kasih_isi"]);
    const m={}; (data||[]).forEach(r=>m[r.kunci]=r.nilai);
    if(m.kegiatan_relawan_gambar){
      const daftar=m.kegiatan_relawan_gambar.split(/\n+/).map(x=>x.trim()).filter(Boolean);
      if(daftar.length) pasangKegiatanRelawan(daftar,m.kegiatan_relawan_bergerak!=="tidak");
    }
    if(m.kabar_relawan){
      let daftarKabar=[]; try{ daftarKabar=JSON.parse(m.kabar_relawan)||[]; }catch(e){}
      if(daftarKabar.length){
        const seksi=document.getElementById("seksiKabarRelawan");
        const jalur=document.getElementById("jalurRelawan");
        const aman=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
        if(jalur) jalur.innerHTML=daftarKabar.map(k=>`
   <article class="laporan-kartu" style="cursor:default">
     ${k.foto?`<div class="lap-foto" style="background-image:url('${aman(k.foto)}')">${k.tanggal?`<span class="lap-tgl">${aman(k.tanggal)}</span>`:""}</div>`:""}
     <div class="lap-isi">
       <span class="lap-kat">Kabar Relawan</span>
       <h3>${aman(k.judul)}</h3>
       <p>${aman(k.isi)}</p>
     </div>
   </article>`).join("");
        if(seksi) seksi.classList.remove("sembunyi");
        if(jalur&&m.kabar_relawan_bergerak!=="tidak"&&typeof geserOtomatisLaporan==="function") geserOtomatisLaporan(jalur);
      }
    }
    if(m.terima_kasih_judul){ const el=document.getElementById("terimaKasihJudul"); if(el) el.textContent=m.terima_kasih_judul; }
    if(m.terima_kasih_isi){
      const wadah=document.getElementById("terimaKasihIsi");
      if(wadah) wadah.innerHTML=String(m.terima_kasih_isi).split(/\n\s*\n/).filter(Boolean).map(p=>
        '<p style="color:#3c4f5e;max-width:680px;margin:10px auto">'+p.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")+'</p>').join("");
    }
  }catch(e){}
})();
