async function muatPengaturan(){
  const { data } = await sb.from("settings").select("*");
  const m = {}; (data||[]).forEach(r=>m[r.kunci]=r.nilai);
  if (m.dana_tersalurkan !== undefined) document.getElementById("sTersalurkan").value = m.dana_tersalurkan;
  const isi=(id,nilai)=>{ if(nilai) document.getElementById(id).value=nilai; };
  isi("sPixelMeta",m.pixel_meta); isi("sTagGoogle",m.tag_google); isi("sMotto",m.motto); isi("sWhatsapp",m.kontak_whatsapp); isi("sEmail",m.kontak_email);
  isi("sFacebook",m.sosial_facebook); isi("sInstagram",m.sosial_instagram);
  isi("sTiktok",m.sosial_tiktok); isi("sYoutube",m.sosial_youtube);
  isi("sPengumuman",m.pengumuman); isi("sPengumumanAktif",m.pengumuman_aktif);
  isi("sLogoUrl",m.logo_url); isi("sSlogan",m.slogan_yayasan); isi("sAlamat",m.alamat_yayasan);
  isi("sSejarah",m.tentang_sejarah); isi("sVisi",m.tentang_visi);
  isi("sMisi",m.tentang_misi); isi("sLegalitas",m.tentang_legalitas);
  isi("sStatTerkumpul",m.stat_terkumpul_manual); isi("sStatCampaign",m.stat_campaign_manual); isi("sStatDonatur",m.stat_donatur_manual); isi("sStatTerbantu",m.stat_terbantu); isi("sStatProgram",m.stat_program);
  isi("sTampilVideo",m.tampil_video); isi("sTampilCara",m.tampil_cara);
  isi("sTampilLaporan",m.tampil_laporan); isi("sTampilProfil",m.tampil_profil);
  window.kataKabar=m;
  isi("sKabarCairJudul",m.kabar_cair_judul); isi("sKabarCairIsi",m.kabar_cair_isi);
  isi("sKabarOptimasiJudul",m.kabar_optimasi_judul); isi("sKabarOptimasiIsi",m.kabar_optimasi_isi);
  isi("sKabarIklanJudul",m.kabar_iklan_judul); isi("sKabarIklanIsi",m.kabar_iklan_isi);
  isi("sKabarBerakhirJudul",m.kabar_berakhir_judul); isi("sKabarBerakhirIsi",m.kabar_berakhir_isi);
  gambarDaftarVideo(String(m.video_daftar || m.video_url || "").split(/\n+/).filter(Boolean));
  gambarDaftarGambarUnggulan(String(m.unggulan_segera_gambar || "").split(/\n+/).filter(Boolean));
  gambarDaftarGambarMedia(String(m.media_informasi_gambar || "").split(/\n+/).filter(Boolean));
  gambarDaftarGambarKegiatan(String(m.kegiatan_relawan_gambar || "").split(/\n+/).filter(Boolean));
  let kabarRelawan=[]; try{ kabarRelawan=JSON.parse(m.kabar_relawan||"[]")||[]; }catch(e){}
  gambarDaftarKabarRelawan(kabarRelawan);
  isi("sTerimaKasihJudul",m.terima_kasih_judul); isi("sTerimaKasihIsi",m.terima_kasih_isi);
  isi("sKegiatanBergerak",m.kegiatan_relawan_bergerak); isi("sKabarBergerak",m.kabar_relawan_bergerak);
  isi("sBatasUnggulan",m.unggulan_batas);
  await muatBagianBeranda(m);
  const va = document.getElementById("videoAktif");
  if (va) va.textContent = m.video_sumber === "file" ? "Video aktif: unggahan manual." :
    m.video_sumber === "youtube" ? "Video aktif: YouTube." : "Video aktif: belum ada (tampil sampul Segera Hadir).";
}
function gambarDaftarVideo(daftar){
  const wadah=document.getElementById("daftarVideo"); if(!wadah) return;
  wadah.innerHTML="";
  (daftar.length?daftar:[""]).forEach(u=>tambahBarisVideo(u));
}
function tambahBarisVideo(nilai){
  const wadah=document.getElementById("daftarVideo"); if(!wadah) return;
  const baris=document.createElement("div");
  baris.style.cssText="display:flex;gap:8px;margin-top:8px";
  baris.innerHTML='<input class="tautan-video" type="url" placeholder="https://www.youtube.com/watch?v=..." style="flex:1"><button class="btn" style="background:#fdecec;color:#b3261e;padding:10px 14px" title="Hapus video ini">Hapus</button>';
  baris.querySelector("input").value=nilai||"";
  baris.querySelector("button").onclick=()=>{ if(wadah.children.length>1) baris.remove(); else baris.querySelector("input").value=""; };
  wadah.appendChild(baris);
}
async function simpanPixel(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const {error}=await sb.from("settings").upsert([
    {kunci:"pixel_meta",nilai:document.getElementById("sPixelMeta").value.trim()},
    {kunci:"tag_google",nilai:document.getElementById("sTagGoogle").value.trim()}]);
  pesan("panelPesan",error?"Gagal disimpan. Coba lagi.":"Pixel iklan tersimpan dan terpasang di website.",!error);
}
async function simpanVideoYoutube(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const url = Array.from(document.querySelectorAll(".tautan-video")).map(i=>i.value.trim()).filter(Boolean).join("\n");
  if (!url) return pesan("panelPesan", "Isi tautan YouTube dulu.", false);
  const { error } = await sb.from("settings").upsert([
    { kunci:"video_daftar", nilai:url }, { kunci:"video_url", nilai:url.split(/\n+/)[0] }, { kunci:"video_sumber", nilai:"youtube" }
  ]);
  pesan("panelPesan", error ? "Gagal disimpan. Coba lagi." : "Video YouTube terpasang di beranda.", !error);
  muatPengaturan();
}
async function simpanVideoFile(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  try {
    const url = await unggahFoto("sVideoFile");
    if (!url) return pesan("panelPesan", "Pilih file video dulu.", false);
    const { error } = await sb.from("settings").upsert([
      { kunci:"video_file", nilai:url }, { kunci:"video_sumber", nilai:"file" }
    ]);
    pesan("panelPesan", error ? "Gagal disimpan. Coba lagi." : "Video unggahan terpasang di beranda.", !error);
    muatPengaturan();
  } catch(e){ pesan("panelPesan", e.message, false); }
}
function gambarDaftarGambarUnggulan(daftar){
  const wadah=document.getElementById("daftarGambarUnggulan"); if(!wadah) return;
  wadah.innerHTML="";
  (daftar.length?daftar:["","",""]).forEach(u=>tambahBarisGambarUnggulan(u));
}
function tambahBarisGambarUnggulan(nilai){
  const wadah=document.getElementById("daftarGambarUnggulan"); if(!wadah) return;
  const baris=document.createElement("div");
  baris.style.cssText="display:flex;gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap";
  baris.innerHTML='<input class="tautan-gambar-unggulan" type="url" placeholder="Alamat gambar (URL), atau unggah di sebelah kanan" style="flex:1;min-width:220px"><input class="file-gambar-unggulan" type="file" accept="image/*" style="max-width:220px"><button class="btn" style="background:#fdecec;color:#b3261e;padding:10px 14px" title="Hapus gambar ini">Hapus</button>';
  baris.querySelector(".tautan-gambar-unggulan").value=nilai||"";
  baris.querySelector("button").onclick=()=>{ if(wadah.children.length>1) baris.remove(); else baris.querySelector(".tautan-gambar-unggulan").value=""; };
  wadah.appendChild(baris);
}
async function simpanGambarUnggulan(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  try{
    const baris=Array.from(document.querySelectorAll("#daftarGambarUnggulan > div"));
    const daftar=[];
    for(const b of baris){
      const berkas=b.querySelector(".file-gambar-unggulan");
      let url=b.querySelector(".tautan-gambar-unggulan").value.trim();
      if(berkas.files[0]){
        const f=await mampatkanFoto(berkas.files[0]);
        if(f.size>1024*1024) throw new Error("Foto "+berkas.files[0].name+" masih lebih dari 1 MB sesudah dimampatkan. Perkecil dulu fotonya, lalu coba lagi.");
        const nama=Date.now()+"-"+f.name.replace(/[^a-zA-Z0-9.]+/g,"-");
        const {error}=await sb.storage.from("media").upload(nama,f,{upsert:true});
        if(error) throw new Error("Unggah gambar gagal: "+"terjadi kesalahan");
        url=sb.storage.from("media").getPublicUrl(nama).data.publicUrl;
      }
      if(url) daftar.push(url);
    }
    const {error}=await sb.from("settings").upsert([{kunci:"unggulan_segera_gambar",nilai:daftar.join("\n")}]);
    pesan("panelPesan",error?"Gagal disimpan. Coba lagi.":(daftar.length?"Gambar Program Unggulan Segera Hadir tersimpan ("+daftar.length+" gambar).":"Gambar dikosongkan, website memakai gambar bawaan."),!error);
    muatPengaturan();
  }catch(e){ pesan("panelPesan",e.message,false); }
}
async function simpanBatasUnggulan(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const nilai=document.getElementById("sBatasUnggulan").value.trim()||"0";
  const {error}=await sb.from("settings").upsert([{kunci:"unggulan_batas",nilai}]);
  pesan("panelPesan",error?"Gagal disimpan. Coba lagi.":"Batas Program Unggulan tersimpan: campaign dengan terkumpul minimal Rp"+Number(nilai).toLocaleString("id-ID")+" tampil di Program Unggulan.",!error);
  muatPengaturan();
}
async function simpanKataKabar(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const ambil=id=>document.getElementById(id).value.trim();
  const { error } = await sb.from("settings").upsert([
    { kunci:"kabar_cair_judul", nilai: ambil("sKabarCairJudul") },
    { kunci:"kabar_cair_isi", nilai: ambil("sKabarCairIsi") },
    { kunci:"kabar_optimasi_judul", nilai: ambil("sKabarOptimasiJudul") },
    { kunci:"kabar_optimasi_isi", nilai: ambil("sKabarOptimasiIsi") },
    { kunci:"kabar_iklan_judul", nilai: ambil("sKabarIklanJudul") },
    { kunci:"kabar_iklan_isi", nilai: ambil("sKabarIklanIsi") },
    { kunci:"kabar_berakhir_judul", nilai: ambil("sKabarBerakhirJudul") },
    { kunci:"kabar_berakhir_isi", nilai: ambil("sKabarBerakhirIsi") }
  ]);
  pesan("panelPesan", error ? "Gagal disimpan. Coba lagi." : "Kata-kata pemberitahuan campaign tersimpan.", !error);
  muatPengaturan();
}
async function simpanPengaturan(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const ambil=id=>document.getElementById(id).value.trim();
  const { error } = await sb.from("settings").upsert([
    { kunci:"dana_tersalurkan", nilai: document.getElementById("sTersalurkan").value || "0" },
    { kunci:"motto", nilai: ambil("sMotto") },
    { kunci:"kontak_whatsapp", nilai: ambil("sWhatsapp") },
    { kunci:"kontak_email", nilai: ambil("sEmail") },
    { kunci:"sosial_facebook", nilai: ambil("sFacebook") },
    { kunci:"sosial_instagram", nilai: ambil("sInstagram") },
    { kunci:"sosial_tiktok", nilai: ambil("sTiktok") },
    { kunci:"sosial_youtube", nilai: ambil("sYoutube") },
    { kunci:"pengumuman", nilai: ambil("sPengumuman") },
    { kunci:"pengumuman_aktif", nilai: ambil("sPengumumanAktif") },
    { kunci:"logo_url", nilai: (await unggahFoto("sLogoFile")) || ambil("sLogoUrl") },
    { kunci:"slogan_yayasan", nilai: ambil("sSlogan") },
    { kunci:"alamat_yayasan", nilai: ambil("sAlamat") },
    { kunci:"tentang_sejarah", nilai: ambil("sSejarah") },
    { kunci:"tentang_visi", nilai: ambil("sVisi") },
    { kunci:"tentang_misi", nilai: ambil("sMisi") },
    { kunci:"tentang_legalitas", nilai: ambil("sLegalitas") },
    { kunci:"stat_terkumpul_manual", nilai: ambil("sStatTerkumpul") },
    { kunci:"stat_campaign_manual", nilai: ambil("sStatCampaign") },
    { kunci:"stat_donatur_manual", nilai: ambil("sStatDonatur") },
    { kunci:"stat_terbantu", nilai: ambil("sStatTerbantu") },
    { kunci:"stat_program", nilai: ambil("sStatProgram") },
    { kunci:"tampil_video", nilai: ambil("sTampilVideo") },
    { kunci:"tampil_cara", nilai: ambil("sTampilCara") },
    { kunci:"tampil_laporan", nilai: ambil("sTampilLaporan") },
    { kunci:"kabar_cair_judul", nilai: ambil("sKabarCairJudul") },
    { kunci:"kabar_cair_isi", nilai: ambil("sKabarCairIsi") },
    { kunci:"kabar_optimasi_judul", nilai: ambil("sKabarOptimasiJudul") },
    { kunci:"kabar_optimasi_isi", nilai: ambil("sKabarOptimasiIsi") },
    { kunci:"kabar_iklan_judul", nilai: ambil("sKabarIklanJudul") },
    { kunci:"kabar_iklan_isi", nilai: ambil("sKabarIklanIsi") },
    { kunci:"kabar_berakhir_judul", nilai: ambil("sKabarBerakhirJudul") },
    { kunci:"kabar_berakhir_isi", nilai: ambil("sKabarBerakhirIsi") },
    { kunci:"tampil_profil", nilai: ambil("sTampilProfil") },
  ]);
  pesan("panelPesan", error ? "Gagal disimpan. Coba lagi." : "Pengaturan tersimpan.", !error);
}

(async()=>{ const { data } = await sb.auth.getSession(); if (data.session) tampilPanel(); })();
let semuaPengguna=[];
async function muatPengguna(){
  const {data,error}=await sb.rpc("profil_semua_admin");
  if(data) data.sort((a,b)=>new Date(b.dibuat||0)-new Date(a.dibuat||0));
  const el=document.getElementById("daftarPengguna");
  if(error){ el.textContent="Gagal memuat. Coba lagi."; return; }
  const {data:pengajuan}=await sb.from("pengajuan").select("email");
  const {data:campaigns}=await sb.from("campaigns").select("email_pengaju");
  const penggalang=new Set([...(pengajuan||[]).map(x=>x.email),...(campaigns||[]).map(x=>x.email_pengaju)].filter(Boolean));
  const {data:donasi}=await sb.from("donations").select("email").eq("status","berhasil");
  const donatur=new Set((donasi||[]).map(x=>x.email).filter(Boolean));
  const {data:admins}=await sb.from("admin_peran").select("email,jabatan");
  const petaAdmin=Object.fromEntries((admins||[]).map(a=>[a.email,a.jabatan]));
  semuaPengguna=(data||[]).filter(u=>!petaAdmin[u.email]).map(u=>({...u,pernahDonasi:donatur.has(u.email),pernahGalang:penggalang.has(u.email),status:penggalang.has(u.email)?"Penggalang Dana":(donatur.has(u.email)?"Donatur":"Calon Donatur")}));
  saringPengguna("semua");
}
async function ubahJenisPengguna(email,jenis){
  const kuota=jenis==="pribadi"?1:999;
  const {error}=await sb.from("profil_penggalang").update({jenis,kuota}).eq("email",email);
  if(error) alert("Gagal. Coba lagi, atau hubungi Founder bila masih gagal.");
  muatPengguna();
}
async function kunciProfil(email,terkunci){
  if(!confirm((terkunci?"Kunci profil ":"Buka akses perbaikan profil ")+email+"?")) return;
  const {error}=await sb.from("profil_penggalang").update({profil_terkunci:terkunci}).eq("email",email);
  if(error) alert("Gagal. Coba lagi.");
  muatPengguna();
}
async function naikkanRelawan(email){
  if(!confirm("Naikkan "+email+" menjadi relawan? Kuota campaign-nya menjadi bebas.")) return;
  const {error}=await sb.from("profil_penggalang").update({jenis:"relawan individu",kuota:999}).eq("email",email);
  if(error) alert("Gagal. Coba lagi, atau hubungi Founder bila masih gagal.");
  muatPengguna();
}
let penggunaDiedit=null;
async function bolehKelolaPengguna(){
  const {data:sesi}=await sb.auth.getSession();
  if(!sesi.session) return false;
  const {data}=await sb.from("admin_peran").select("tingkat").eq("email",sesi.session.user.email).maybeSingle();
  return !!data && data.tingkat<=2;
}
async function editPengguna(email){
  if(!await bolehKelolaPengguna()){ alert("Hanya admin kontrol penuh yang dapat mengubah data pengguna."); return; }
  const u=semuaPengguna.find(x=>x.email===email);
  if(!u) return;
  penggunaDiedit=email;
  const el=document.getElementById("daftarPengguna");
  const kolom=(label,id,nilai)=>"<label style='display:grid;gap:3px;font-size:13px;font-weight:600'>"+label+"<input id='"+id+"' value='"+String(nilai||"").replace(/'/g,"&#39;")+"' style='padding:8px 10px;border:1px solid #cfdde6;border-radius:8px'></label>";
  el.innerHTML="<div style='display:grid;gap:7px'>"
    +"<b>Ubah Data Pengguna</b>"
    +((u.jenis==="lembaga"||u.jenis==="komunitas")
      ? kolom("Nama lembaga/komunitas","epNamaLembaga",u.nama_lembaga||u.nama_tampil)
        +kolom("Nomor SK/Akta pendirian","epNomorSk",u.nomor_sk)
        +"<b style='margin-top:6px'>Penanggung jawab</b>"
        +kolom("Nama lengkap penanggung jawab","epNama",u.nama_penanggung_jawab||u.nama)
      : kolom("Nama lengkap","epNama",u.nama))
    +kolom("Nama tampil publik","epNamaTampil",u.nama_tampil)
    +kolom("Email","epEmail",u.email)
    +kolom("Nomor telepon / WhatsApp","epWa",u.whatsapp)
    +kolom("NIK","epNik",u.nik)
    +kolom("Alamat lengkap","epAlamat",u.alamat||u.alamat_lengkap)
    +kolom("Wilayah","epWilayah",u.wilayah)
    +kolom("Bio singkat","epBio",u.bio)
    +"<label style='display:grid;gap:3px;font-size:13px;font-weight:600'>Jenis pengaju<select id='epJenis' style='padding:8px 10px;border:1px solid #cfdde6;border-radius:8px'>"
    +["pribadi","lembaga","komunitas","relawan individu"].map(j=>"<option value='"+j+"'"+((u.jenis||"pribadi")===j?" selected":"")+">"+j+"</option>").join("")
    +"</select></label>"
    +"<p id='epPesan' style='margin:0;font-size:14px'></p>"
    +"<div style='display:flex;gap:8px;flex-wrap:wrap'><button class='tombol' onclick='simpanPengguna()'>Simpan Perubahan</button>"
    +"<button class='tombol tombol-abu' onclick='muatPengguna()'>Batal</button></div></div>";
  window.scrollTo({top:0,behavior:"smooth"});
}
async function simpanPengguna(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const pesanEl=document.getElementById("epPesan");
  const ambil=id=>document.getElementById(id).value.trim();
  const nama=ambil("epNama"), emailBaru=ambil("epEmail").toLowerCase();
  if(!nama||!emailBaru){ pesanEl.style.color="#8a5a12"; pesanEl.textContent="Belum bisa disimpan: nama lengkap dan email wajib diisi."; return; }
  const nik=ambil("epNik");
  if(nik&&!/^\d{16}$/.test(nik)){ pesanEl.style.color="#8a5a12"; pesanEl.textContent="Belum bisa disimpan: NIK harus 16 digit angka sesuai KTP."; return; }
  const jenis=document.getElementById("epJenis").value;
  const lembaga=jenis==="lembaga"||jenis==="komunitas";
  const isi={nama,nama_lembaga:lembaga?(ambil("epNamaLembaga")||null):null,nomor_sk:lembaga?(ambil("epNomorSk")||null):null,nama_penanggung_jawab:lembaga?nama:null,nama_tampil:lembaga?(ambil("epNamaLembaga")||null):(ambil("epNamaTampil")||null),whatsapp:ambil("epWa")||null,nik:nik||null,alamat:ambil("epAlamat")||null,alamat_lengkap:ambil("epAlamat")||null,wilayah:ambil("epWilayah")||null,bio:ambil("epBio")||null,jenis,kuota:jenis==="pribadi"?1:999};
  if(emailBaru!==penggunaDiedit) isi.email=emailBaru;
  let {error}=await sb.from("profil_penggalang").update(isi).eq("email",penggunaDiedit);
  if(error){
    const isi2={...isi}; delete isi2.alamat_lengkap;
    ({error}=await sb.from("profil_penggalang").update(isi2).eq("email",penggunaDiedit));
  }
  if(error){ pesanEl.style.color="#9c1f1f"; pesanEl.textContent=error.code==="23505"||/nomor whatsapp sudah terdaftar/i.test(error.message||"")?"Belum bisa disimpan: nomor telepon/WhatsApp ini sudah terdaftar pada akun lain. Pakai nomor lain.":"Data pengguna gagal disimpan. Coba lagi, atau periksa apakah email baru sudah dipakai pengguna lain."; return; }
  penggunaDiedit=null;
  await muatPengguna();
}
async function hapusPengguna(email){
  if(!await bolehKelolaPengguna()){ alert("Hanya admin kontrol penuh yang dapat menghapus pengguna."); return; }
  if(!confirm("Hapus pengguna "+email+"? Data profilnya hilang dari Pengguna Terdaftar. Galang dana dan donasi yang sudah ada tidak ikut terhapus.")) return;
  const {error}=await sb.from("profil_penggalang").delete().eq("email",email);
  if(error){ alert("Pengguna gagal dihapus. Coba lagi."); return; }
  await muatPengguna();
}
function saringPengguna(f){
  const el=document.getElementById("daftarPengguna");
  let daftar=semuaPengguna;
  if(f==="donatur") daftar=daftar.filter(u=>u.pernahDonasi);
  if(f==="calon") daftar=daftar.filter(u=>!u.pernahDonasi&&!u.pernahGalang);
  if(f==="pribadi") daftar=daftar.filter(u=>u.pernahGalang&&((u.jenis||"pribadi")==="pribadi"));
  if(f==="lembaga") daftar=daftar.filter(u=>u.pernahGalang&&(u.jenis==="lembaga"||u.jenis==="komunitas"));
  if(f==="relawan") daftar=daftar.filter(u=>u.pernahGalang&&(u.jenis||"").includes("relawan"));
  if(f==="relawan-bergabung") daftar=daftar.filter(u=>!u.pernahGalang&&(u.jenis||"").includes("relawan"));
  el.innerHTML=daftar.length?daftar.map(u=>"<div style='padding:12px 0;border-bottom:1px solid #e3edf3'><b>"+(u.nama||"-")+"</b> · "+u.email+" <span style='background:#e8f2f7;color:#0a5a84;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:700'>"+u.status+"</span> <span style='background:#eef7f1;color:#1faa6b;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:700'>"+(u.jenis||"pribadi")+"</span><br><span style='color:#5a7184'>WhatsApp: "+(u.whatsapp||"-")+" · NIK: "+(u.nik||"belum diisi")+"<br>Alamat: "+(u.alamat||u.alamat_lengkap||"belum diisi")+"</span> <span style='display:inline-flex;gap:6px;vertical-align:middle'><button style='padding:2px 10px;font-size:12px;border:1px solid #cfdde6;border-radius:99px;background:#fff;color:#0a5a84;cursor:pointer' onclick=\"editPengguna('"+u.email+"')\">Ubah Data</button><button style='padding:2px 10px;font-size:12px;border:1px solid #f0c9c9;border-radius:99px;background:#fff;color:#9c1f1f;cursor:pointer' onclick=\"hapusPengguna('"+u.email+"')\">Hapus Pengguna</button><button style='padding:2px 10px;font-size:12px;border:1px solid #f0d9a0;border-radius:99px;background:#fff8e6;color:#8a6d1a;cursor:pointer' onclick=\"kunciProfil('"+u.email+"',"+(!u.profil_terkunci)+")\">"+(u.profil_terkunci?"Buka Akses Perbaikan Profil":"Kunci Profil")+"</button>"+(u.profil_terkunci?" <span style='background:#fff8e6;color:#8a6d1a;padding:2px 10px;border-radius:99px;font-size:12px;font-weight:700'>Profil Terkunci</span>":"")+"</span></div>").join(""):"Tidak ada pengguna pada saringan ini.";
}
gambarEditorRincian();

function gambarDaftarGambarMedia(daftar){
  const wadah=document.getElementById("daftarGambarMedia"); if(!wadah) return;
  wadah.innerHTML="";
  (daftar.length?daftar:[""]).forEach(u=>tambahBarisGambarMedia(u));
}
function tambahBarisGambarMedia(nilai){
  const wadah=document.getElementById("daftarGambarMedia"); if(!wadah) return;
  const baris=document.createElement("div");
  baris.style.cssText="display:flex;gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap";
  baris.innerHTML='<input class="tautan-gambar-media" type="url" placeholder="Alamat gambar (URL), atau unggah di sebelah kanan" style="flex:1;min-width:220px"><input class="file-gambar-media" type="file" accept="image/*" style="max-width:220px"><button class="btn" style="background:#fdecec;color:#b3261e;padding:10px 14px" title="Hapus gambar ini">Hapus</button>';
  baris.querySelector(".tautan-gambar-media").value=nilai||"";
  baris.querySelector("button").onclick=()=>{ if(wadah.children.length>1) baris.remove(); else baris.querySelector(".tautan-gambar-media").value=""; };
  wadah.appendChild(baris);
}
async function simpanGambarMedia(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  try{
    const baris=Array.from(document.querySelectorAll("#daftarGambarMedia > div"));
    const daftar=[];
    for(const b of baris){
      const berkas=b.querySelector(".file-gambar-media");
      let url=b.querySelector(".tautan-gambar-media").value.trim();
      if(berkas.files[0]){
        const f=await mampatkanFoto(berkas.files[0]);
        const nama=Date.now()+"-"+f.name.replace(/[^a-zA-Z0-9.]+/g,"-");
        const {error}=await sb.storage.from("media").upload(nama,f,{upsert:true});
        if(error) throw new Error("Unggah gambar gagal: "+"terjadi kesalahan");
        url=sb.storage.from("media").getPublicUrl(nama).data.publicUrl;
      }
      if(url) daftar.push(url);
    }
    const {error}=await sb.from("settings").upsert([{kunci:"media_informasi_gambar",nilai:daftar.join("\n")}]);
    pesan("panelPesan",error?"Gagal disimpan. Coba lagi.":(daftar.length?"Gambar Media Informasi Beranda tersimpan ("+daftar.length+" gambar).":"Gambar dikosongkan, website memakai gambar Cara Berdonasi bawaan."),!error);
    muatPengaturan();
  }catch(e){ pesan("panelPesan",e.message,false); }
}

function gambarDaftarGambarKegiatan(daftar){
  const wadah=document.getElementById("daftarGambarKegiatan"); if(!wadah) return;
  wadah.innerHTML="";
  (daftar.length?daftar:[""]).forEach(u=>tambahBarisGambarKegiatan(u));
}
function tambahBarisGambarKegiatan(nilai){
  const wadah=document.getElementById("daftarGambarKegiatan"); if(!wadah) return;
  const baris=document.createElement("div");
  baris.style.cssText="display:flex;gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap";
  baris.innerHTML='<input class="tautan-gambar-kegiatan" type="url" placeholder="Alamat foto (URL), atau unggah di sebelah kanan" style="flex:1;min-width:220px"><input class="file-gambar-kegiatan" type="file" accept="image/*" style="max-width:220px"><button class="btn" style="background:#fdecec;color:#b3261e;padding:10px 14px" title="Hapus foto ini">Hapus</button>';
  baris.querySelector(".tautan-gambar-kegiatan").value=nilai||"";
  baris.querySelector("button").onclick=()=>{ if(wadah.children.length>1) baris.remove(); else baris.querySelector(".tautan-gambar-kegiatan").value=""; };
  wadah.appendChild(baris);
}
async function simpanGambarKegiatan(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  try{
    const baris=Array.from(document.querySelectorAll("#daftarGambarKegiatan > div"));
    const daftar=[];
    for(const b of baris){
      const berkas=b.querySelector(".file-gambar-kegiatan");
      let url=b.querySelector(".tautan-gambar-kegiatan").value.trim();
      if(berkas.files[0]){
        const f=await mampatkanFoto(berkas.files[0]);
        const nama=Date.now()+"-"+f.name.replace(/[^a-zA-Z0-9.]+/g,"-");
        const {error}=await sb.storage.from("media").upload(nama,f,{upsert:true});
        if(error) throw new Error("Unggah foto gagal: "+"terjadi kesalahan");
        url=sb.storage.from("media").getPublicUrl(nama).data.publicUrl;
      }
      if(url) daftar.push(url);
    }
    const bergerak=document.getElementById("sKegiatanBergerak").value;
    const {error}=await sb.from("settings").upsert([
      {kunci:"kegiatan_relawan_gambar",nilai:daftar.join("\n")},
      {kunci:"kegiatan_relawan_bergerak",nilai:bergerak}
    ]);
    pesan("panelPesan",error?"Gagal disimpan. Coba lagi.":(daftar.length?"Foto Kegiatan Relawan tersimpan ("+daftar.length+" foto).":"Foto dikosongkan, bagian Kegiatan Relawan disembunyikan."),!error);
    muatPengaturan();
  }catch(e){ pesan("panelPesan",e.message,false); }
}

function gambarDaftarKabarRelawan(daftar){
  const wadah=document.getElementById("daftarKabarRelawan"); if(!wadah) return;
  wadah.innerHTML="";
  (daftar.length?daftar:[{}]).forEach(k=>tambahBarisKabarRelawan(k));
}
function tambahBarisKabarRelawan(k){
  const wadah=document.getElementById("daftarKabarRelawan"); if(!wadah) return;
  k=k||{};
  const baris=document.createElement("div");
  baris.style.cssText="border:1px solid #e0edf1;border-radius:12px;padding:14px;margin-top:12px";
  baris.innerHTML='<label>Judul kabar</label><input class="kr-judul" placeholder="mis. Kunjungan ke Rumah Penerima Manfaat">'
    +'<label>Tanggal</label><input class="kr-tanggal" placeholder="mis. 13 Des 2026">'
    +'<label>Isi kabar</label><textarea class="kr-isi" style="min-height:90px"></textarea>'
    +'<label>Foto (maksimal 1 MB, dimampatkan otomatis)</label>'
    +'<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><input class="kr-foto-url" type="url" placeholder="Alamat foto (URL), atau unggah di sebelah kanan" style="flex:1;min-width:220px"><input class="kr-foto-file" type="file" accept="image/*" style="max-width:220px"></div>'
    +'<button class="btn" style="background:#fdecec;color:#b3261e;padding:10px 14px;margin-top:12px" title="Hapus kabar ini">Hapus Kabar</button>';
  baris.querySelector(".kr-judul").value=k.judul||"";
  baris.querySelector(".kr-tanggal").value=k.tanggal||"";
  baris.querySelector(".kr-isi").value=k.isi||"";
  baris.querySelector(".kr-foto-url").value=k.foto||"";
  baris.querySelector("button").onclick=()=>{ if(wadah.children.length>1) baris.remove();
    else baris.querySelectorAll("input,textarea").forEach(el=>el.value=""); };
  wadah.appendChild(baris);
}
async function simpanKabarRelawan(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  try{
    const baris=Array.from(document.querySelectorAll("#daftarKabarRelawan > div"));
    const daftar=[];
    for(const b of baris){
      const judul=b.querySelector(".kr-judul").value.trim();
      const tanggal=b.querySelector(".kr-tanggal").value.trim();
      const isi=b.querySelector(".kr-isi").value.trim();
      let foto=b.querySelector(".kr-foto-url").value.trim();
      const berkas=b.querySelector(".kr-foto-file");
      if(berkas.files[0]){
        const f=await mampatkanFoto(berkas.files[0]);
        if(f.size>1024*1024) throw new Error("Foto "+berkas.files[0].name+" masih lebih dari 1 MB sesudah dimampatkan. Perkecil dulu fotonya, lalu coba lagi.");
        const nama="kabar-relawan-"+Date.now()+"-"+f.name.replace(/[^a-zA-Z0-9.]+/g,"-");
        const {error}=await sb.storage.from("media").upload(nama,f,{upsert:true});
        if(error) throw new Error("Unggah foto gagal: "+"terjadi kesalahan");
        foto=sb.storage.from("media").getPublicUrl(nama).data.publicUrl;
      }
      if(judul||isi||foto) daftar.push({judul,tanggal,isi,foto});
    }
    const bergerak=document.getElementById("sKabarBergerak").value;
    const {error}=await sb.from("settings").upsert([
      {kunci:"kabar_relawan",nilai:JSON.stringify(daftar)},
      {kunci:"kabar_relawan_bergerak",nilai:bergerak}
    ]);
    pesan("panelPesan",error?"Gagal disimpan. Coba lagi.":(daftar.length?"Kabar Relawan tersimpan ("+daftar.length+" kabar).":"Kabar Relawan dikosongkan, bagian Kabar Relawan disembunyikan."),!error);
    muatPengaturan();
  }catch(e){ pesan("panelPesan",e.message,false); }
}
async function simpanTerimaKasih(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  try{
    const judul=document.getElementById("sTerimaKasihJudul").value.trim();
    const isi=document.getElementById("sTerimaKasihIsi").value.trim();
    const {error}=await sb.from("settings").upsert([
      {kunci:"terima_kasih_judul",nilai:judul},
      {kunci:"terima_kasih_isi",nilai:isi}
    ]);
    pesan("panelPesan",error?"Gagal disimpan. Coba lagi.":"Ucapan terima kasih tersimpan.",!error);
    muatPengaturan();
  }catch(e){ pesan("panelPesan",e.message,false); }
}

let pilihanProgramSapaManual=[];
let campaignProgramSapaManual=[];
async function muatPilihanProgramSapaManual(nilai){
  pilihanProgramSapaManual=String(nilai||"").split(",").map(x=>x.trim()).filter(Boolean);
  const {data}=await sb.from("campaigns").select("id,judul,slug,penggalang,status").eq("penggalang","SAPA Sesama").eq("status","aktif").order("id");
  campaignProgramSapaManual=data||[];
  gambarPilihanProgramSapaManual();
}
function gambarPilihanProgramSapaManual(){
  const wadah=document.getElementById("daftarProgramSapaManual"); if(!wadah) return;
  const cari=(document.getElementById("cariProgramSapaManual")?.value||"").toLowerCase();
  const aman=s=>String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const daftar=campaignProgramSapaManual.filter(c=>!cari||(c.judul+" "+(c.slug||"")).toLowerCase().includes(cari));
  wadah.innerHTML=daftar.length?daftar.map(c=>'<label style="display:flex;gap:10px;align-items:flex-start;padding:8px 4px;border-bottom:1px solid #eef3f6;font-weight:400"><input type="checkbox" class="pilihan-program-sapa-manual" value="'+aman(c.slug||c.id)+'" '+(pilihanProgramSapaManual.includes(String(c.slug||c.id))?"checked":"")+' onchange="ubahPilihanProgramSapaManual(this)" style="margin-top:3px"><span><b>'+aman(c.judul)+'</b><br><small style="color:#5a7182">/'+aman(c.slug||c.id)+'</small></span></label>').join(""):"Tidak ada campaign yang cocok.";
  const jumlah=document.getElementById("jumlahProgramSapaManual");
  if(jumlah) jumlah.textContent=pilihanProgramSapaManual.length?pilihanProgramSapaManual.length+" campaign dipilih manual.":"Belum ada pilihan manual: beranda memakai otomatis semua campaign SAPA Sesama.";
}
function ubahPilihanProgramSapaManual(el){
  if(el.checked && !pilihanProgramSapaManual.includes(el.value)) pilihanProgramSapaManual.push(el.value);
  if(!el.checked) pilihanProgramSapaManual=pilihanProgramSapaManual.filter(x=>x!==el.value);
  gambarPilihanProgramSapaManual();
}
async function simpanProgramSapaManual(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const nilai=pilihanProgramSapaManual.join(",");
  const {error}=await sb.from("settings").upsert([{kunci:"program_sapa_manual",nilai}]);
  pesan("panelPesan",error?"Gagal disimpan. Coba lagi.":(nilai?"Pilihan manual Program SAPA Sesama tersimpan ("+pilihanProgramSapaManual.length+" campaign).":"Pilihan manual kosong, beranda memakai otomatis semua campaign SAPA Sesama."),!error);
  muatPengaturan();
}
async function kosongkanProgramSapaManual(){
  pilihanProgramSapaManual=[];
  gambarPilihanProgramSapaManual();
  await simpanProgramSapaManual();
}

const BAGIAN_BERANDA=[
 {kunci:"prioritas",nama:"Program Prioritas"},
 {kunci:"sapa",nama:"Program SAPA Sesama"},
 {kunci:"unggulan",nama:"Program Unggulan"},
 {kunci:"panjang",nama:"Program Jangka Panjang"}
];
let aturBagianBeranda={urutan:["prioritas","sapa","unggulan","panjang"]};
let campaignBagianBeranda=[];
async function muatBagianBeranda(m){
  aturBagianBeranda={urutan:String(m.beranda_urutan||"prioritas,sapa,unggulan,panjang").split(",").map(x=>x.trim()).filter(x=>BAGIAN_BERANDA.some(b=>b.kunci===x))};
  BAGIAN_BERANDA.forEach(b=>{ if(!aturBagianBeranda.urutan.includes(b.kunci)) aturBagianBeranda.urutan.push(b.kunci);
    aturBagianBeranda[b.kunci]={mode:m["beranda_"+b.kunci+"_mode"]||"otomatis",manual:String(m["beranda_"+b.kunci+"_manual"]||(b.kunci==="sapa"?m.program_sapa_manual||"":"")).split(",").map(x=>x.trim()).filter(Boolean),cari:""};
  });
  const {data}=await sb.from("campaigns").select("id,judul,slug,penggalang,status").eq("status","aktif").order("id");
  campaignBagianBeranda=data||[];
  gambarBagianBeranda();
}
function amanBagian(s){return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function gambarBagianBeranda(){
  const wadahUrutan=document.getElementById("urutanBagianBeranda");
  if(wadahUrutan) wadahUrutan.innerHTML=aturBagianBeranda.urutan.map((k,i)=>{
    const b=BAGIAN_BERANDA.find(x=>x.kunci===k);
    return '<div style="display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid #eef3f6"><b style="flex:1">'+(i+1)+'. '+b.nama+'</b><button class="btn btn-kecil" onclick="geserUrutanBagianBeranda('+i+',-1)">Naik</button><button class="btn btn-kecil" onclick="geserUrutanBagianBeranda('+i+',1)">Turun</button></div>';
  }).join("");
  const wadah=document.getElementById("pengaturanBagianBeranda"); if(!wadah) return;
  wadah.innerHTML=BAGIAN_BERANDA.map(b=>{
    const atur=aturBagianBeranda[b.kunci];
    const sumber=b.kunci==="sapa"?campaignBagianBeranda.filter(c=>c.penggalang==="SAPA Sesama"):campaignBagianBeranda;
    const daftar=sumber.filter(c=>!atur.cari||(c.judul+" "+(c.slug||"")).toLowerCase().includes(atur.cari.toLowerCase()));
    const terpilih=atur.manual.map(k=>campaignBagianBeranda.find(c=>String(c.slug||c.id)===k)).filter(Boolean);
    return '<div style="border:1px solid #e0edf1;border-radius:12px;padding:14px;margin-top:16px">'
      +'<h4 style="margin-top:0">'+b.nama+'</h4>'
      +'<label>Mode tampil</label><select onchange="aturBagianBeranda.'+b.kunci+'.mode=this.value;gambarBagianBeranda()">'
      +[["otomatis","Otomatis"],["manual","Manual"],["nonaktif","Nonaktif"]].map(o=>'<option value="'+o[0]+'"'+(atur.mode===o[0]?" selected":"")+'>'+o[1]+'</option>').join("")+'</select>'
      +(atur.mode==="manual"
        ? '<label>Cari campaign</label><input value="'+amanBagian(atur.cari)+'" placeholder="Ketik judul atau link campaign" oninput="aturBagianBeranda.'+b.kunci+'.cari=this.value;gambarBagianBeranda()">'
          +'<p style="font-size:13px;color:#5a7182">'+(terpilih.length?terpilih.length+" campaign dipilih manual. Urutan tampil sesuai urutan terpilih di bawah.":"Belum ada pilihan manual: tampil otomatis.")+'</p>'
          +(terpilih.length?'<div style="margin:10px 0">'+terpilih.map((c,i)=>'<div style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid #eef3f6"><span style="flex:1"><b>'+(i+1)+'.</b> '+amanBagian(c.judul)+'</span><button class="btn btn-kecil" onclick="geserManualBagianBeranda(\''+b.kunci+'\','+i+',-1)">Naik</button><button class="btn btn-kecil" onclick="geserManualBagianBeranda(\''+b.kunci+'\','+i+',1)">Turun</button></div>').join("")+'</div>':"")
          +'<div style="max-height:280px;overflow:auto;border:1px solid #e0edf1;border-radius:12px;padding:10px">'
          +(daftar.length?daftar.map(c=>'<label style="display:flex;gap:10px;align-items:flex-start;padding:8px 4px;border-bottom:1px solid #eef3f6;font-weight:400"><input type="checkbox" value="'+amanBagian(c.slug||c.id)+'" '+(atur.manual.includes(String(c.slug||c.id))?"checked":"")+' onchange="ubahManualBagianBeranda(\''+b.kunci+'\',this)" style="margin-top:3px"><span><b>'+amanBagian(c.judul)+'</b><br><small style="color:#5a7182">/'+amanBagian(c.slug||c.id)+' · '+amanBagian(c.penggalang)+'</small></span></label>').join(""):"Tidak ada campaign yang cocok.")
          +'</div>'
        : '<p style="font-size:13px;color:#5a7182">'+(atur.mode==="nonaktif"?"Bagian ini tidak tampil di beranda.":"Bagian ini tampil otomatis sesuai aturan beranda.")+'</p>')
      +'</div>';
  }).join("");
}
function geserUrutanBagianBeranda(i,arah){
  const j=i+arah; if(j<0||j>=aturBagianBeranda.urutan.length) return;
  [aturBagianBeranda.urutan[i],aturBagianBeranda.urutan[j]]=[aturBagianBeranda.urutan[j],aturBagianBeranda.urutan[i]];
  gambarBagianBeranda();
}
function ubahManualBagianBeranda(kunci,el){
  const manual=aturBagianBeranda[kunci].manual;
  if(el.checked&&!manual.includes(el.value)) manual.push(el.value);
  if(!el.checked) aturBagianBeranda[kunci].manual=manual.filter(x=>x!==el.value);
  gambarBagianBeranda();
}
function geserManualBagianBeranda(kunci,i,arah){
  const manual=aturBagianBeranda[kunci].manual,j=i+arah;
  if(j<0||j>=manual.length) return;
  [manual[i],manual[j]]=[manual[j],manual[i]];
  gambarBagianBeranda();
}
async function simpanBagianBeranda(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const baris=[{kunci:"beranda_urutan",nilai:aturBagianBeranda.urutan.join(",")}];
  BAGIAN_BERANDA.forEach(b=>{
    baris.push({kunci:"beranda_"+b.kunci+"_mode",nilai:aturBagianBeranda[b.kunci].mode});
    baris.push({kunci:"beranda_"+b.kunci+"_manual",nilai:aturBagianBeranda[b.kunci].manual.join(",")});
  });
  baris.push({kunci:"program_sapa_manual",nilai:aturBagianBeranda.sapa.manual.join(",")});
  const {error}=await sb.from("settings").upsert(baris);
  pesan("panelPesan",error?"Gagal disimpan. Coba lagi.":"Pengaturan bagian beranda tersimpan.",!error);
  muatPengaturan();
}
