// ====== ISI DUA BARIS INI SETELAH PROYEK SUPABASE DIBUAT ======
const SUPABASE_URL = "https://ltnzgftbhkhnxokbqyem.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_kJN92pUB20UKvT4pCFbInQ_YTm4YRKC";
// ==============================================================
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const POHON_KATEGORI = {
  "Kesehatan": ["Pengobatan Bayi & Anak","Pengobatan Remaja & Dewasa","Pengobatan Lansia","Ibu & Persalinan","Alat Bantu Medis","Operasi","Rawat Inap","Pengobatan Kanker","Cuci Darah","Kesehatan Jiwa"],
  "Peduli Lansia": ["Lansia Sebatang Kara","Lansia Pejuang Nafkah","Perawatan & Pengobatan Lansia","Rumah Layak Lansia"],
  "Anak & Yatim": ["Santunan Yatim Piatu","Beasiswa Anak Yatim","Gizi & Perlengkapan Sekolah","Anak Terlantar","Anak Sebatang Kara","Anak Pejuang","Yatim","Piatu","Yatim Piatu"],
  "Pendidikan": ["Beasiswa Pendidikan","Sarana Belajar","Guru Honorer","Bangunan Sekolah","Pesantren & Madrasah"],
  "Bencana & Kemanusiaan": ["Tanggap Darurat","Pemulihan Pasca Bencana","Rumah Layak Huni","Kebakaran","Banjir","Kekeringan & Air Bersih Darurat"],
  "Ekonomi & UMKM": ["Modal Usaha","Pelatihan & Pendampingan","Petani & Nelayan","Gerobak & Alat Usaha"],
  "Fasilitas Umum": ["Air Bersih","Masjid & Mushola","Jembatan & Jalan","Sumur & MCK","Penerangan Jalan"],
  "Keagamaan": ["Wakaf","Zakat","Sarana Dakwah","Pembangunan Masjid","Al-Qur'an & Kitab"],
  "Lingkungan": ["Penghijauan","Pengelolaan Sampah","Konservasi Air"],
  "Difabel": ["Alat Bantu & Aksesibilitas","Pendampingan & Pelatihan Difabel","Kursi Roda & Kaki Palsu","Difabel Produktif","Difabel Pejuang Nafkah"],
  "Inovasi Anak Bangsa": ["Robotik","Energi Terbarukan","Alat Tepat Guna","Karya Rumahan"],
  "Kelestarian Budaya": ["Seni Tradisional","Musik & Tari Daerah","Kerajinan Tradisional","Bahasa Daerah","Situs & Bangunan Bersejarah","Festival Budaya"],
  "Hewan & Satwa": ["Penyelamatan Satwa","Pakan & Perawatan Hewan Terlantar","Konservasi Satwa Langka"],
  "Olahraga & Kepemudaan": ["Atlet Berprestasi","Sarana Olahraga Kampung","Pembinaan Pemuda"],
  "Teknologi & Digital": ["Akses Internet Desa","Perangkat Belajar Digital","Literasi Digital"]
};
function indukKategori(k){
  if(POHON_KATEGORI[k]) return k;
  for(const induk in POHON_KATEGORI) if(POHON_KATEGORI[induk].includes(k)) return induk;
  return k;
}
function cocokKategori(c, aktif){
  return aktif==="Semua" || c.kategori===aktif || indukKategori(c.kategori)===aktif;
}
const rupiah = n => "Rp" + Number(n||0).toLocaleString("id-ID");
let daftarCampaign = [];

function pesan(el, teks, ok=true){ document.getElementById(el).innerHTML = teks ? `<div class="pesan ${ok?'ok':'err'}">${teks}</div>` : ""; }
function slugify(t){ return t.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,60); }

async function masuk(){
  let email = document.getElementById("loginEmail").value.trim();
  const sandi = document.getElementById("loginSandi").value;
  if(email && !email.includes("@")){
    const {data,error} = await sb.rpc("email_dari_id_pekerja",{p_id:email});
    if(error||!data) return pesan("loginPesan","ID pekerja tidak ditemukan. Periksa kembali ID-nya, atau masuk dengan email.",false);
    email=data;
  }
  const { error } = await sb.auth.signInWithPassword({ email, password: sandi });
  if (error) return pesan("loginPesan", "Gagal masuk: email atau kata sandi tidak sesuai.", false);
  tampilPanel();
}
const TAB_JOBDESK={campaign:["beranda","campaign","pengajuan","pengguna","program-sapa"],keuangan:["beranda","pencairan","donasi"],tampilan:["banner-utama","video","statistik","relawan","atur","pemberitahuan"],kabar:["laporan"],sapa:["program-sapa","campaign","laporan"]};
const NAMA_JOBDESK={pusat:"Pusat (kontrol penuh)",campaign:"Campaign",keuangan:"Keuangan",tampilan:"Tampilan",kabar:"Kabar Terbaru",sapa:"Program SAPA Sesama"};
function jobdeskSaya(){ return window.jobdeskAdmin||[window.peranAdmin]; }
function punyaJobdesk(j){ const d=jobdeskSaya(); return d.includes("pusat")||d.includes(j); }
function terapkanPeran(){
  const d=jobdeskSaya();
  if(d.includes("pusat")) return;
  const boleh=[...new Set(d.flatMap(j=>TAB_JOBDESK[j]||[]))];
  document.querySelectorAll("button[data-tab]").forEach(b=>{ if(!boleh.includes(b.dataset.tab)) b.style.display="none"; });
  const adaKerja=d.some(j=>["campaign","keuangan","kabar"].includes(j));
  const adaSapa=boleh.includes("program-sapa");
  const adaTampilan=boleh.some(t=>["banner-utama","video","statistik","relawan","atur","pemberitahuan"].includes(t));
  if(!adaKerja) document.getElementById("kelompokKerja").style.display="none";
  if(!adaSapa) document.getElementById("kelompokSapa").style.display="none";
  if(!adaTampilan) document.getElementById("kelompokTampilan").style.display="none";
  if(!adaKerja&&adaTampilan) pindahKelompok("tampilan");
}
let daftarPeranCache=[];
async function muatPeran(){
  const {data,error}=await sb.from("admin_peran").select("*").order("tingkat");
  const el=document.getElementById("listPeran");
  if(error){ el.textContent="Gagal memuat. Coba lagi."; return; }
  daftarPeranCache=data||[];
  const nama={pusat:"Admin Pusat",campaign:"Admin Campaign",keuangan:"Admin Keuangan",tampilan:"Admin Tampilan"};
  const jab=["Founder","Ketua Umum","Wakil Ketua","Sekretaris","Bendahara","Pengawas","Admin Campaign","Admin Keuangan","Admin Tampilan","Staf"];
  const peranNama={pusat:"Admin Pusat",campaign:"Admin Campaign",keuangan:"Admin Keuangan",tampilan:"Admin Tampilan"};
  el.innerHTML=(data||[]).map(a=>`<div style="padding:12px 0;border-bottom:1px solid #e3edf3">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <div><b>${a.nama?a.nama+" · ":""}${a.email}</b><div style="color:#5a7182;font-size:13px">${a.jabatan||"-"} · ${String(a.jobdesk||a.peran||"").split(",").map(j=>NAMA_JOBDESK[j]||j).join(", ")}${a.id_pekerja?" · ID "+a.id_pekerja:""}${a.nip?" · NIP "+a.nip:""}</div></div>
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <select onchange="ubahJabatan('${a.email}',this.value)" style="width:auto;padding:7px 10px">${jab.map(j=>`<option ${j===a.jabatan?"selected":""}>${j}</option>`).join("")}</select>
        ${["pusat","campaign","keuangan","tampilan","kabar","sapa"].map(j=>`<label style="display:flex;gap:4px;align-items:center;font-size:13px"><input type="checkbox" ${String(a.jobdesk||a.peran||"").split(",").includes(j)?"checked":""} onchange="ubahJobdesk('${a.email}','${j}',this.checked)"> ${NAMA_JOBDESK[j]}</label>`).join("")}
        <button class="btn btn-kecil" style="background:#e8f2f7;color:#0a5a84" onclick="editIdentitasAdmin('${a.email}')">Edit Identitas</button>
        <button class="btn btn-kecil" style="background:#e8f2f7;color:#0a5a84" onclick="ubahIdPekerja('${a.email}','${a.id_pekerja||""}')">ID Pekerja</button>
        <button class="btn btn-kecil" style="background:#e8f2f7;color:#0a5a84" onclick="aturUlangSandiStaf('${a.email}','${a.id_pekerja||""}','${(a.nama||"").replace(/'/g,"")}')">Atur Ulang Kata Sandi</button>
        <button class="btn btn-kecil" style="background:#fdecec;color:#b3261e" onclick="hapusPeran('${a.email}')">Hapus</button>
      </div>
    </div>
    <div id="ident-${a.email.replace(/[^a-z0-9]/gi,'_')}" class="sembunyi" style="margin-top:10px">
      <div class="grid2"><div><label>Nama lengkap</label><input id="nama-${a.email.replace(/[^a-z0-9]/gi,'_')}" value="${a.nama||""}"></div>
      <div><label>NIK</label><input id="nik-${a.email.replace(/[^a-z0-9]/gi,'_')}" value="${a.nik||""}" inputmode="numeric"></div></div>
      <div class="grid2" style="margin-top:8px"><div><label>NIP</label><input id="nip-${a.email.replace(/[^a-z0-9]/gi,'_')}" value="${a.nip||""}"></div>
      <div><label>Jabatan</label><input value="${a.jabatan||""}" disabled></div></div>
      <button class="btn btn-kecil" style="margin-top:10px" onclick="simpanIdentitasAdmin('${a.email}')">Simpan Identitas</button>
    </div></div>`).join("")||"Belum ada akun admin.";
}
const TINGKAT_JABATAN={"Founder":0,"Ketua Umum":1,"Wakil Ketua":2,"Sekretaris":2,"Bendahara":2,"Pengawas":2,"Admin Campaign":3,"Admin Keuangan":3,"Admin Tampilan":3,"Staf":4};
async function tingkatSaya(){ const {data:sesi}=await sb.auth.getSession(); const {data}=await sb.from("admin_peran").select("tingkat").eq("email",sesi.session.user.email).maybeSingle(); return data?data.tingkat:4; }
async function bolehUbah(email){
  const saya=await tingkatSaya();
  const {data:lama}=await sb.from("admin_peran").select("tingkat").eq("email",email).maybeSingle();
  if(lama && lama.tingkat<=saya){ pesan("peranPesan","Tidak bisa mengubah admin setingkat atau lebih tinggi dari jabatanmu.",false); muatPeran(); return false; }
  return true;
}
async function ubahJabatan(email,jabatan){
  const {data:lama0}=await sb.from("admin_peran").select("tingkat").eq("email",email).maybeSingle();
  if(lama0 && lama0.tingkat===0 && jabatan!=="Founder"){
    const saya0=await tingkatSaya();
    const {data:semua}=await sb.from("admin_peran").select("email").eq("tingkat",0);
    if(saya0!==0){ pesan("peranPesan","Ketua ke bawah tidak bisa menurunkan Founder.",false); muatPeran(); return; }
    if((semua||[]).length<3){ pesan("peranPesan","Founder baru bisa diturunkan Founder lain bila jumlah Founder minimal 3.",false); muatPeran(); return; }
  } else if(!await bolehUbah(email)) return;
  const tingkat=TINGKAT_JABATAN[jabatan]??4;
  const saya=await tingkatSaya();
  if(tingkat<saya||(tingkat===saya&&saya!==0)){ pesan("peranPesan","Tidak bisa memberi jabatan setingkat atau lebih tinggi dari jabatanmu, kecuali Founder mengangkat Founder.",false); muatPeran(); return; }
  const {error}=await sb.from("admin_peran").update({jabatan,tingkat}).eq("email",email);
  pesan("peranPesan",error?("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."):("Jabatan "+email+" menjadi "+jabatan+"."),!error); muatPeran();
}
async function ubahJobdesk(email,jobdesk,aktif){
  if(!await bolehUbah(email)) return;
  const {data:lama}=await sb.from("admin_peran").select("peran,jobdesk").eq("email",email).maybeSingle();
  let daftar=String((lama&&lama.jobdesk)||(lama&&lama.peran)||"").split(",").map(s=>s.trim()).filter(Boolean);
  if(aktif&&!daftar.includes(jobdesk)) daftar.push(jobdesk);
  if(!aktif) daftar=daftar.filter(j=>j!==jobdesk);
  if(!daftar.length){ pesan("peranPesan","Admin harus punya minimal satu jobdesk.",false); muatPeran(); return; }
  const peran=daftar.includes("pusat")?"pusat":daftar[0];
  const {error}=await sb.from("admin_peran").update({jobdesk:daftar.join(","),peran}).eq("email",email);
  pesan("peranPesan",error?("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."):("Jobdesk "+email+": "+daftar.map(j=>NAMA_JOBDESK[j]||j).join(", ")+"."),!error); muatPeran();
}

async function aturUlangSandiStaf(email,idPekerja,nama){
  if(!await bolehUbah(email)) return;
  if(!idPekerja){ pesan("peranPesan","Admin ini belum punya ID pekerja. Isi dulu lewat tombol ID Pekerja.",false); return; }
  const sandi=prompt("Kata sandi baru untuk "+(nama||email)+" ("+idPekerja+"), minimal 6 karakter:");
  if(sandi===null) return;
  if(sandi.length<6){ pesan("peranPesan","Kata sandi minimal 6 karakter.",false); return; }
  const {data,error}=await sb.functions.invoke("buat-akun-staf",{body:{email,id_pekerja:idPekerja,kata_sandi:sandi,nama:nama||null,atur_ulang:true,
    jabatan:(daftarPeranCache.find(x=>x.email===email)||{}).jabatan||"Staf",
    tingkat:(daftarPeranCache.find(x=>x.email===email)||{}).tingkat??4,
    peran:(daftarPeranCache.find(x=>x.email===email)||{}).peran||"campaign",
    jobdesk:(daftarPeranCache.find(x=>x.email===email)||{}).jobdesk||"campaign"}});
  let sebab=data?.error||"";
  if(!sebab&&error?.context){ try{ sebab=(await error.context.json())?.error||""; }catch(e){} }
  pesan("peranPesan",(error||data?.error)?("Gagal: "+(sebab||"coba lagi")):("Kata sandi "+idPekerja+" sudah diganti. Beri tahu staf kata sandi barunya."),!(error||data?.error));
  muatPeran();
}
async function ubahIdPekerja(email,lama){
  if(!await bolehUbah(email)) return;
  const baru=prompt("ID pekerja untuk "+email+" (kosongkan untuk menghapus):",lama||"");
  if(baru===null) return;
  const id=baru.trim().toUpperCase()||null;
  const {error}=await sb.from("admin_peran").update({id_pekerja:id}).eq("email",email);
  pesan("peranPesan",error?("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."):("ID pekerja "+email+(id?" menjadi "+id:" dihapus")+"."),!error); muatPeran();
}
function editIdentitasAdmin(email){ document.getElementById("ident-"+email.replace(/[^a-z0-9]/gi,"_")).classList.toggle("sembunyi"); }
async function simpanIdentitasAdmin(email){
  if(!await bolehUbah(email)) return;
  const k=email.replace(/[^a-z0-9]/gi,"_");
  const nama=document.getElementById("nama-"+k).value.trim();
  const nik=document.getElementById("nik-"+k).value.trim();
  const nip=document.getElementById("nip-"+k).value.trim();
  const {error}=await sb.from("admin_peran").update({nama,nik,nip}).eq("email",email);
  pesan("peranPesan",error?("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."):("Identitas "+email+" tersimpan."),!error); muatPeran();
}
async function simpanPeran(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const email=document.getElementById("peranEmail").value.trim().toLowerCase();
  const daftar=Array.from(document.querySelectorAll(".jobdeskBaru:checked")).map(x=>x.value);
  if(!daftar.length) return pesan("peranPesan","Centang minimal satu jobdesk.",false);
  const peran=daftar.includes("pusat")?"pusat":daftar[0]; const jabatan=document.getElementById("peranJabatan").value;
  const idPekerja=document.getElementById("peranIdPekerja").value.trim().toUpperCase();
  const sandi=document.getElementById("peranSandi").value;
  if(!email&&!idPekerja) return pesan("peranPesan","Isi email admin atau ID pekerja dulu.",false);
  if(!email&&sandi.length<6) return pesan("peranPesan","Untuk akun staf tanpa email, buatkan kata sandi awal minimal 6 karakter.",false);
  const tingkat=TINGKAT_JABATAN[jabatan]??4;
  const saya=await tingkatSaya();
  const {data:lama}=await sb.from("admin_peran").select("tingkat").eq("email",email).maybeSingle();
  if(lama && lama.tingkat<=saya) return pesan("peranPesan","Tidak bisa mengubah admin setingkat atau lebih tinggi dari jabatanmu.",false);
  if(tingkat<saya||(tingkat===saya&&saya!==0)) return pesan("peranPesan","Tidak bisa memberi jabatan setingkat atau lebih tinggi dari jabatanmu, kecuali Founder mengangkat Founder.",false);
  if(sandi){
    const {data,error}=await sb.functions.invoke("buat-akun-staf",{body:{email:email||null,id_pekerja:idPekerja,kata_sandi:sandi,nama:document.getElementById("peranNama").value.trim(),jabatan,tingkat,peran,jobdesk:daftar.join(",")}});
    if(error||data?.error){
      let sebab=data?.error||"";
      if(!sebab&&error?.context){ try{ sebab=(await error.context.json())?.error||""; }catch(e){} }
      return pesan("peranPesan","Gagal: "+(sebab||"coba lagi"),false);
    }
    pesan("peranPesan","Akun staf "+idPekerja+" tersimpan. Ia masuk panel ini dengan ID pekerja "+idPekerja+" dan kata sandi yang asep buatkan, lalu bisa mengubah kata sandinya sendiri.");
    document.getElementById("peranSandi").value=""; muatPeran(); return;
  }
  const {error}=await sb.from("admin_peran").upsert({email,peran,jobdesk:daftar.join(","),jabatan,tingkat,id_pekerja:(idPekerja||null),nama:document.getElementById("peranNama").value.trim()||null});
  pesan("peranPesan",error?("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."):("Peran "+email+" tersimpan. Ia bisa masuk panel ini dengan email tersebut (daftar/masuk Google atau kata sandi)."),!error);
  muatPeran();
}
async function hapusPeran(email){
  const saya=await tingkatSaya();
  if(saya>2){ pesan("peranPesan","Hanya Founder sampai Pengawas yang bisa menghapus akun admin.",false); return; }
  const {data:lama}=await sb.from("admin_peran").select("tingkat").eq("email",email).maybeSingle();
  if(lama && lama.tingkat===0){
    const {data:semua}=await sb.from("admin_peran").select("email").eq("tingkat",0);
    if(saya!==0){ pesan("peranPesan","Ketua ke bawah tidak bisa menghapus Founder.",false); return; }
    if((semua||[]).length<3){ pesan("peranPesan","Founder baru bisa diturunkan/dihapus Founder lain bila jumlah Founder minimal 3.",false); return; }
  } else if(lama && lama.tingkat<=saya){ pesan("peranPesan","Tidak bisa menghapus admin setingkat atau lebih tinggi dari jabatanmu.",false); return; }
  if(!confirm("Hapus hak admin "+email+"? Akunnya tetap ada sebagai pengguna biasa.")) return;
  const {error}=await sb.from("admin_peran").delete().eq("email",email);
  pesan("peranPesan",error?("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."):("Hak admin "+email+" dihapus."),!error);
  muatPeran();
}
async function gantiSandiAdmin(){ const s=prompt("Buat kata sandi baru untuk akun admin (minimal 6 karakter):"); if(!s)return; if(s.length<6){alert("Kata sandi minimal 6 karakter.");return;} const {error}=await sb.auth.updateUser({password:s}); alert(error?("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."):"Kata sandi admin berhasil dibuat. Berikutnya bisa masuk dengan email dan kata sandi ini."); }
async function masukGoogleAdmin(){ const {error}=await sb.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}}); if(error) pesan("loginPesan","Gagal masuk Google. Coba lagi.",false); }
async function keluar(){ await sb.auth.signOut(); location.reload(); }
document.getElementById("btnKeluar").onclick = keluar;

async function tampilPanel(){
  const {data:sesi}=await sb.auth.getSession();
  if(!sesi.session){ return; }
  const {data:peranData}=await sb.from("admin_peran").select("peran,jabatan,tingkat,jobdesk,nama,id_pekerja,foto_profil").eq("email",sesi.session.user.email).maybeSingle();
  if(!peranData){
    await sb.auth.signOut();
    pesan("loginPesan","Panel ini hanya untuk Admin SAPA Sesama. Penggalang dana masuk melalui menu Akun di website.",false);
    return;
  }
  window.peranAdmin=peranData.peran; window.jabatanAdmin=peranData.jabatan; window.tingkatAdmin=peranData.tingkat;
  window.jobdeskAdmin=String(peranData.jobdesk||peranData.peran||"").split(",").map(s=>s.trim()).filter(Boolean);
  window.namaAdmin=peranData.nama||""; window.idPekerjaAdmin=peranData.id_pekerja||"";
  const tombolAkun=document.getElementById("btnAkunAdmin");
  if(tombolAkun){
    document.getElementById("namaSaya").textContent=(peranData.nama||peranData.id_pekerja||sesi.session.user.email)+" · "+(peranData.jabatan||"");
    document.getElementById("fotoSayaKecil").innerHTML=peranData.foto_profil
      ? `<img src="${peranData.foto_profil}" alt="" style="width:26px;height:26px;border-radius:50%;object-fit:cover">`
      : `<span style="display:inline-flex;width:26px;height:26px;border-radius:50%;background:#0a5a84;color:#fff;align-items:center;justify-content:center;font-weight:800;font-size:13px">${(peranData.nama||peranData.id_pekerja||"?").trim().charAt(0).toUpperCase()}</span>`;
  }
  terapkanPeran();
  document.getElementById("layarLogin").classList.add("sembunyi");
  document.getElementById("layarPanel").classList.remove("sembunyi");
  document.getElementById("btnKeluar").classList.remove("sembunyi"); document.getElementById("btnSandi").classList.remove("sembunyi"); document.getElementById("btnAkunAdmin").classList.remove("sembunyi"); document.getElementById("menuKelompok").style.display="flex";
  const sel = document.getElementById("cKategori");
  document.getElementById("cSubkategori").innerHTML = Object.entries(POHON_KATEGORI).map(([induk,subs])=>
    `<optgroup label="${induk}">` + subs.map(k=>`<option value="${k}">${k}</option>`).join("") + `</optgroup>`).join("");
  sel.innerHTML = Object.entries(POHON_KATEGORI).map(([induk,subs])=>
    `<optgroup label="${induk}"><option value="${induk}">${induk} (umum)</option>` +
    subs.map(k=>`<option value="${k}">${k}</option>`).join("") + `</optgroup>`).join("");
  await muatCampaign(); await terbitkanKabarBerakhirOtomatis(); await muatBeranda(); await muatBanner(); await muatPengajuan(); await muatPencairan(); await muatDonasi(); await muatLaporan(); await muatPengaturan();
}

function atributBerkas(nilai){
  const v=String(nilai||"");
  return v.startsWith("pribadi:") ? `href="#" data-berkas-pribadi="${v.slice(8)}"` : `href="${v}"`;
}
async function selesaikanBerkasPribadi(akar){
  const daftar=(akar||document).querySelectorAll("[data-berkas-pribadi]");
  for(const el of daftar){
    const {data}=await sb.storage.from("berkas-pribadi").createSignedUrl(el.dataset.berkasPribadi,600);
    if(data&&data.signedUrl){ el.href=data.signedUrl; const img=el.querySelector("img"); if(img) img.src=data.signedUrl; }
    else el.textContent="Berkas tidak bisa dibuka";
  }
}
async function muatBeranda(){
  const [pengajuan,pencairan,donasi]=await Promise.all([
    sb.from("pengajuan").select("id",{count:"exact",head:true}).eq("status","menunggu"),
    sb.from("pencairan").select("id",{count:"exact",head:true}).eq("status","menunggu"),
    sb.from("donations").select("id",{count:"exact",head:true}),
  ]);
  const selesai=daftarCampaign.filter(c=>c.status==="selesai").length;
  const kartu=(angka,label,tab)=>`<button onclick="pindahTab('${tab}')" style="text-align:left;border:1px solid #d7e5ec;background:#f4fafc;border-radius:14px;padding:16px;cursor:pointer">
    <div style="font-size:28px;font-weight:800;color:var(--biru-gelap)">${angka}</div>
    <div style="color:#5a7182;font-weight:600">${label}</div></button>`;
  document.getElementById("ringkasanAdmin").innerHTML=
    kartu(pengajuan.count||0,"Review pengajuan menunggu","pengajuan")+
    kartu(pencairan.count||0,"Pencairan menunggu","pencairan")+
    kartu(daftarCampaign.length,"Campaign terdaftar","beranda")+
    kartu(donasi.count||0,"Donasi masuk tercatat","donasi")+
    kartu(selesai,"Campaign selesai","campaign");
  const tandai=(tab,n,label)=>{ const b=document.querySelector(`button[data-tab="${tab}"]`); if(b) b.textContent=label+(n?" ("+n+")":""); };
  tandai("pengajuan",pengajuan.count||0,"Review Pengajuan");
  tandai("pencairan",pencairan.count||0,"Pencairan");
  gambarKelola();
}
let saringanKelola="semua";
function saringKelola(jenis){ saringanKelola=jenis; gambarKelola(); }
function gambarKelola(){
  gambarKolomUnduh();
  const kata=(document.getElementById("cariKelola")?.value||"").trim().toLowerCase();
  let daftar=daftarCampaign;
  if(saringanKelola==="prioritas") daftar=daftar.filter(c=>c.prioritas);
  if(saringanKelola==="optimasi") daftar=daftar.filter(c=>c.terverifikasi);
  if(saringanKelola==="publik") daftar=daftar.filter(c=>c.email_pengaju && c.penggalang!=="SAPA Tasikmalaya" && c.penggalang!=="SAPA Sesama");
  if(saringanKelola==="yayasan") daftar=daftar.filter(c=>c.penggalang==="SAPA Tasikmalaya");
  if(saringanKelola==="sapa-sesama") daftar=daftar.filter(c=>c.penggalang==="SAPA Sesama");
  if(kata) daftar=daftar.filter(c=>(c.judul+" "+c.kategori+" "+(c.penggalang||"")).toLowerCase().includes(kata));
  document.getElementById("listKelola").innerHTML=daftar.map(c=>`
    <div style="display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:10px 0;border-top:1px solid #e6f0f4">
      <label style="display:flex;align-items:center"><input type="checkbox" class="pilihUnduh" value="${c.id}"></label>
      ${c.foto?`<img src="${c.foto}" alt="" style="width:84px;height:56px;object-fit:cover;border-radius:8px;flex:none">`:""}
      <div style="flex:1;min-width:0"><b>${c.judul}</b><br><small style="color:#6b7f8d">${c.kategori} · ${c.status} · terkumpul ${rupiah(c.terkumpul||0)} · dicairkan ${rupiah(c.dicairkan||0)}</small></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;width:100%">
        <button class="btn btn-kecil" onclick="kelolaCampaign(${c.id},'ubah')">Ubah &amp; Rincian</button>
        <button class="btn btn-kecil" onclick="kelolaCampaign(${c.id},'pencairan')">Pencairan</button>
        <button class="btn btn-kecil" onclick="kelolaCampaign(${c.id},'laporan')">Kabar Terbaru</button>
        <button class="btn btn-kecil" onclick="kelolaCampaign(${c.id},'donasi')">Donasi Masuk</button>
        <a class="btn btn-kecil btn-abu" style="text-decoration:none" href="https://sapasesama.github.io/${c.slug||c.id}" target="_blank">Lihat di Website</a>
        <button class="btn btn-abu btn-kecil" onclick="beriAksesCampaign(${c.id},'data')">Akses Perbaikan Data</button>
        <button class="btn btn-abu btn-kecil" onclick="beriAksesCampaign(${c.id},'berkas')">Akses Perbaikan Berkas</button>
        <button class="btn btn-abu btn-kecil" onclick="beriAksesCampaign(${c.id},'keduanya')">Akses Data &amp; Berkas</button>
      </div>
    </div>`).join("");
}

const KOLOM_UNDUH=[
 ["judul","Judul campaign",c=>c.judul],
 ["link","Link campaign",c=>"https://sapasesama.github.io/"+(c.slug||c.id)],
 ["kategori","Kategori",c=>c.kategori],
 ["status","Status",c=>c.status],
 ["tingkat","Tingkat verifikasi",c=>c.tingkat_verifikasi||""],
 ["target","Target",c=>c.target||0],
 ["terkumpul","Terkumpul",c=>c.terkumpul||0],
 ["dicairkan","Dicairkan",c=>c.dicairkan||0],
 ["sisa_hari","Sisa hari",c=>c.sisa_hari??""],
 ["jenis_pengaju","Jenis pengaju",c=>c.jenis_pengaju||""],
 ["penggalang","Nama penggalang",c=>c.nama_lembaga||c.nama_penggalang||c.penggalang||""],
 ["email","Email pengaju",c=>c.email_pengaju||""],
 ["telepon","No telepon/WhatsApp penggalang",c=>c.telepon_penggalang||""],
 ["nik_penggalang","NIK penggalang",c=>c.nik_penggalang||""],
 ["alamat_penggalang","Alamat penggalang",c=>c.alamat_penggalang||""],
 ["penerima","Nama penerima manfaat/program",c=>c.nama_penerima||""],
 ["wilayah","Wilayah tampil",c=>c.wilayah_tampil||""],
 ["nik_penerima","NIK penerima",c=>c.nik_penerima||""],
 ["alamat_penerima","Alamat penerima",c=>c.alamat_penerima||""]
];
function gambarKolomUnduh(){
  const el=document.getElementById("kolomUnduh"); if(!el||el.children.length) return;
  el.innerHTML=KOLOM_UNDUH.map(([k,nama])=>`<label style="display:flex;gap:5px;align-items:center;font-size:13.5px"><input type="checkbox" class="kolomUnduhPilih" value="${k}" ${["judul","link","penggalang","email","telepon","nik_penggalang"].includes(k)?"checked":""}> ${nama}</label>`).join("");
}
function presetUnduh(jenis){
  const pilih={ringkas:["judul","link","penggalang","terkumpul"],
    kontak:["judul","link","penggalang","jenis_pengaju","email","telepon","nik_penggalang","alamat_penggalang"],
    lengkap:KOLOM_UNDUH.map(k=>k[0])}[jenis]||[];
  document.querySelectorAll(".kolomUnduhPilih").forEach(x=>x.checked=pilih.includes(x.value));
}
function daftarUnduh(){
  const dipilih=Array.from(document.querySelectorAll(".pilihUnduh:checked")).map(x=>Number(x.value));
  if(dipilih.length) return daftarCampaign.filter(c=>dipilih.includes(c.id));
  const kata=(document.getElementById("cariKelola")?.value||"").trim().toLowerCase();
  let daftar=daftarCampaign;
  if(saringanKelola==="prioritas") daftar=daftar.filter(c=>c.prioritas);
  if(saringanKelola==="optimasi") daftar=daftar.filter(c=>c.terverifikasi);
  if(saringanKelola==="publik") daftar=daftar.filter(c=>c.email_pengaju && c.penggalang!=="SAPA Tasikmalaya" && c.penggalang!=="SAPA Sesama");
  if(saringanKelola==="yayasan") daftar=daftar.filter(c=>c.penggalang==="SAPA Tasikmalaya");
  if(saringanKelola==="sapa-sesama") daftar=daftar.filter(c=>c.penggalang==="SAPA Sesama");
  if(kata) daftar=daftar.filter(c=>(c.judul+" "+c.kategori+" "+(c.penggalang||"")).toLowerCase().includes(kata));
  return daftar;
}
function unduhCampaignCustom(format){
  gambarKolomUnduh();
  const kolom=KOLOM_UNDUH.filter(([k])=>document.querySelector('.kolomUnduhPilih[value="'+k+'"]')?.checked);
  if(!kolom.length){ alert("Centang minimal satu kolom yang mau diunduh."); return; }
  const daftar=daftarUnduh();
  if(!daftar.length){ alert("Tidak ada campaign pada saringan ini."); return; }
  const tanggal=new Date().toISOString().slice(0,10);
  if(format==="csv"){
    const kutip=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
    const isi=[kolom.map(k=>kutip(k[1])).join(";")].concat(daftar.map(c=>kolom.map(k=>kutip(k[2](c))).join(";"))).join("\n");
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob(["\ufeff"+isi],{type:"text/csv;charset=utf-8"}));
    a.download="data-campaign-sapa-sesama-"+tanggal+".csv"; a.click();
    URL.revokeObjectURL(a.href);
  } else {
    const w=window.open("","_blank");
    w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Data-Campaign-SAPA-Sesama-${tanggal}</title>
    <style>body{font-family:Arial,sans-serif;margin:28px;color:#17303f}h1{font-size:19px;margin:0 0 4px}table{border-collapse:collapse;width:100%;margin-top:12px}td,th{border:1px solid #cfe0ea;padding:6px 8px;font-size:12px;text-align:left;vertical-align:top}</style></head><body>
    <h1>Data Campaign SAPA Sesama</h1><p>${daftar.length} campaign · dicetak ${new Date().toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}<br><small>Khusus admin. Berkas ini dapat memuat NIK, alamat, dan nomor telepon; simpan dengan aman.</small></p>
    <table><tr>${kolom.map(k=>"<th>"+k[1]+"</th>").join("")}</tr>
    ${daftar.map(c=>"<tr>"+kolom.map(k=>"<td>"+String(k[2](c)??"").replace(/</g,"&lt;")+"</td>").join("")+"</tr>").join("")}
    </table><script>window.print()<\/script></body></html>`);
    w.document.close();
  }
}
let campaignDikerjakan=null;
function barisTombolCampaign(id){
  const c=daftarCampaign.find(x=>x.id===id); if(!c) return "";
  return `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:10px 0">
    <button class="btn btn-kecil" onclick="kelolaCampaign(${id},'ubah')">Ubah &amp; Rincian</button>
    <button class="btn btn-kecil" onclick="kelolaCampaign(${id},'pencairan')">Pencairan</button>
    <button class="btn btn-kecil" onclick="kelolaCampaign(${id},'laporan')">Kabar Terbaru</button>
    <button class="btn btn-kecil" onclick="kelolaCampaign(${id},'donasi')">Donasi Masuk</button>
    <a class="btn btn-kecil btn-abu" style="text-decoration:none" href="https://sapasesama.github.io/${c.slug||c.id}" target="_blank">Lihat di Website</a>
    <button class="btn btn-abu btn-kecil" onclick="beriAksesCampaign(${id},'data')">Akses Perbaikan Data</button>
    <button class="btn btn-abu btn-kecil" onclick="beriAksesCampaign(${id},'berkas')">Akses Perbaikan Berkas</button>
    <button class="btn btn-abu btn-kecil" onclick="beriAksesCampaign(${id},'keduanya')">Akses Data &amp; Berkas</button>
  </div>`;
}
function gambarTombolSamping(){
  const html=campaignDikerjakan?barisTombolCampaign(campaignDikerjakan):"";
  ["tombolSampingCampaign","tombolSampingKabar"].forEach(id=>{ const el=document.getElementById(id); if(el) el.innerHTML=html; });
}
function kelolaCampaign(id,tujuan){
  campaignDikerjakan=id; gambarTombolSamping();
  document.getElementById("navKerja").classList.remove("sembunyi");
  document.getElementById("navSapa").classList.add("sembunyi");
  document.getElementById("navTampilan").classList.add("sembunyi");
  const c=daftarCampaign.find(x=>x.id===id);
  if(tujuan==="ubah"){ pindahTab("campaign"); ubahCampaign(id); }
  else if(tujuan==="pencairan"){ pindahTab("pencairan"); const el=document.getElementById("pcCampaign"); if(el) el.value=id;
    if(c){ document.getElementById("cariPcCampaign").value=(c.nama_penerima?c.nama_penerima+" — ":"")+c.judul+" #"+(c.slug||c.id); sesuaikanPosPencairan(c); }
    window.scrollTo({top:0,behavior:"smooth"}); }
  else if(tujuan==="laporan"){ pindahTab("laporan"); resetFormKabar();
    if(c){ document.getElementById("lCampaignCari").value=(c.nama_penerima?c.nama_penerima+" — ":"")+c.judul+" #"+(c.slug||c.id); pilihCampaignKabar(); }
    window.scrollTo({top:0,behavior:"smooth"}); }
  else if(tujuan==="donasi"){ pindahTab("donasi");
    const cari=document.getElementById("cariDonasi"); if(cari) cari.value="";
    const sel=document.getElementById("saringDonasiCampaign"); if(sel) sel.value=String(id);
    if(typeof gambarDonasi==="function") gambarDonasi();
    window.scrollTo({top:0,behavior:"smooth"}); }
}


function pindahKelompok(kelompok){
  document.getElementById("navKerja").classList.toggle("sembunyi",kelompok!=="kerja");
  document.getElementById("navSapa").classList.toggle("sembunyi",kelompok!=="sapa");
  document.getElementById("navTampilan").classList.toggle("sembunyi",kelompok!=="tampilan");
  [["kelompokKerja","kerja"],["kelompokSapa","sapa"],["kelompokTampilan","tampilan"]].forEach(([id,k])=>{
    const b=document.getElementById(id), aktif=kelompok===k;
    b.style.background=aktif?"#fff":"transparent"; b.style.color=aktif?"#0a5a84":"#fff"; b.style.border=aktif?"0":"1.5px solid rgba(255,255,255,.7)";
  });
  pindahTab(kelompok==="kerja"?"beranda":kelompok==="sapa"?"program-sapa":"banner-utama");
  if(kelompok==="sapa") gambarProgramSapa();
}
function gambarProgramSapa(){
  const kata=(document.getElementById("cariProgramSapa")?.value||"").trim().toLowerCase();
  let daftar=daftarCampaign.filter(c=>c.penggalang==="SAPA Sesama");
  if(kata) daftar=daftar.filter(c=>(c.judul+" "+c.kategori+" #"+(c.slug||"")).toLowerCase().includes(kata));
  document.getElementById("listProgramSapa").innerHTML=daftar.length?daftar.map(c=>`
    <div style="display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;padding:10px 0;border-top:1px solid #e6f0f4">
      ${c.foto?`<img src="${c.foto}" alt="" style="width:84px;height:56px;object-fit:cover;border-radius:8px;flex:none">`:""}
      <div style="flex:1;min-width:0"><b>${c.judul}</b><br><small style="color:#6b7f8d">${c.kategori} · ${c.status} · terkumpul ${rupiah(c.terkumpul||0)} · dicairkan ${rupiah(c.dicairkan||0)}</small></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;width:100%">
        <button class="btn btn-kecil" onclick="kelolaCampaign(${c.id},'ubah')">Ubah &amp; Rincian</button>
        <button class="btn btn-kecil" onclick="kelolaCampaign(${c.id},'pencairan')">Ajukan Pencairan</button>
        <button class="btn btn-kecil" onclick="kelolaCampaign(${c.id},'laporan')">Kabar Terbaru</button>
        <button class="btn btn-kecil" onclick="kelolaCampaign(${c.id},'donasi')">Donasi Masuk</button>
        <a class="btn btn-kecil btn-abu" style="text-decoration:none" href="https://sapasesama.github.io/${c.slug||c.id}" target="_blank">Lihat di Website</a>
      </div>
    </div>`).join(""):(kata?"Tidak ada campaign SAPA Sesama yang cocok dengan pencarian.":"Belum ada campaign SAPA Sesama.");
}

function pindahTab(tab){
  document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("aktif", b.dataset.tab===tab));
  ["beranda","campaign","pengajuan","pengguna","peran","kanal","pencairan","donasi","laporan","program-sapa","banner-utama","video","statistik","atur","pemberitahuan"].forEach(t=>document.getElementById("tab-"+t).classList.toggle("sembunyi", t!==tab));
}

function hitungJudul(input){
  const n=input.value.length, el=document.getElementById("hitungJudul");
  el.textContent=n+" / 80 karakter"+(n>=60&&n<=80?" — ideal":n>80?" — kepanjangan":"");
  el.style.color=(n>=60&&n<=80)?"#1faa6b":"#6b7f8d";
}
function pratinjauFoto(input){
  const img=document.getElementById("pratinjauSampul");
  if(input.files && input.files[0]){ img.src=URL.createObjectURL(input.files[0]); img.classList.remove("sembunyi"); }
}
function pratinjauFotoUrl(url){
  const img=document.getElementById("pratinjauSampul");
  if(url && /^https?:\/\//.test(url)){ img.src=url; img.classList.remove("sembunyi"); }
}
async function mampatkanFoto(f){
  if(!f.type.startsWith("image/") || f.type==="image/svg+xml") return f;
  try{
    const bmp = await createImageBitmap(f);
    const maksLebar = 1200;
    const skala = Math.min(1, maksLebar / bmp.width);
    const kanvas = document.createElement("canvas");
    kanvas.width = Math.round(bmp.width * skala);
    kanvas.height = Math.round(bmp.height * skala);
    kanvas.getContext("2d").drawImage(bmp, 0, 0, kanvas.width, kanvas.height);
    let kualitas = 0.85, blob = null;
    do{
      blob = await new Promise(r => kanvas.toBlob(r, "image/jpeg", kualitas));
      kualitas -= 0.1;
    }while(blob && blob.size > 1024*1024 && kualitas >= 0.4);
    if(blob && blob.size < f.size) return new File([blob], f.name.replace(/\.[^.]+$/, "") + ".jpg", {type:"image/jpeg"});
  }catch(e){}
  return f;
}
async function unggahFoto(fileInputId){
  let f = document.getElementById(fileInputId).files[0];
  if (!f) return null;
  f = await mampatkanFoto(f);
  const nama = Date.now() + "-" + f.name.replace(/[^a-zA-Z0-9.]+/g,"-");
  const { error } = await sb.storage.from("media").upload(nama, f, { upsert: true });
  if (error) throw new Error("Unggah foto gagal: " + "terjadi kesalahan");
  return sb.storage.from("media").getPublicUrl(nama).data.publicUrl;
}
async function fotoDariForm(fileId, urlId){
  const up = await unggahFoto(fileId);
  return up || document.getElementById(urlId).value.trim() || null;
}
function pilihPcCampaign(){
  const kata=document.getElementById("cariPcCampaign").value.trim().toLowerCase();
  const c=daftarCampaign.find(x=>(((x.nama_penerima||"")+" — "+x.judul+" #"+(x.slug||x.id)).toLowerCase()===kata))
       || daftarCampaign.find(x=>((x.nama_penerima||"")+" "+x.judul+" #"+(x.slug||x.id)).toLowerCase().includes(kata));
  if(c){ document.getElementById("pcCampaign").value=c.id; sesuaikanPosPencairan(c); }
}
function posUntukCampaign(c){
  const daftar=Array.isArray(c.rincian)?c.rincian:[];
  const kesehatan=String(c.kategori||"").toLowerCase().includes("kesehatan")||daftar.some(r=>["Biaya Rumah Sakit","Operasional Pengobatan","Kebutuhan Penunjang Pengobatan"].includes(r[0]));
  const pribadi=String(c.jenis_pengaju||"").toLowerCase()==="pribadi";
  const baku=kesehatan
    ? ["Biaya Rumah Sakit","Operasional Pengobatan","Kebutuhan Penunjang Pengobatan","Kebutuhan Lainnya","Subsidi Silang Program","Operasional Lembaga/Relawan Pendamping"]
    : ["Kebutuhan Utama Program","Kebutuhan Lainnya","Subsidi Silang Program","Operasional Lembaga/Relawan Pendamping"];
  return baku.filter(nama=>!(pribadi&&nama==="Operasional Lembaga/Relawan Pendamping"));
}
function sesuaikanPosPencairan(c){
  const wadah=document.getElementById("pcDaftarPos"); if(!wadah||!c) return;
  const pos=posUntukCampaign(c);
  const nominal={}; (Array.isArray(c.rincian)?c.rincian:[]).forEach(r=>{ nominal[r[0]]=Number(r[1])||0; });
  wadah.innerHTML=pos.map(nama=>`<div style="border:1px solid #e3edf3;border-radius:10px;padding:10px 12px">
    <div style="display:flex;justify-content:space-between;gap:10px;align-items:center">
      <span style="font-size:14px"><b>${nama}</b><br><small style="color:#5a7182">rencana ${rupiah(nominal[nama]||0)}${nominal[nama]?"":" (Rp0, tidak bisa dicairkan)"}</small></span>
      <b data-total-pos="${nama}" style="white-space:nowrap">Rp0</b>
    </div>
    <div data-sub-pos="${nama}" style="display:grid;gap:6px;margin-top:8px"></div>
    ${nominal[nama]?`<button type="button" class="btn btn-abu" style="margin-top:8px;padding:7px 12px" onclick="tambahSubCair(this)">+ Tambah Sub Rincian</button>`:""}
  </div>`).join("");
  wadah.querySelectorAll("[data-sub-pos]").forEach(w=>{ if(w.nextElementSibling) tambahSubCair(w.nextElementSibling,true); });
  hitungTotalPos();
  const bersih=Math.max(0,(c.terkumpul||0)-(c.iklan_terpakai||0)-(c.admin_bank_terpotong||0));
  const sisa=Math.max(0,bersih-Math.round(bersih*0.10)-Math.round(bersih*0.05)-(c.dicairkan||0));
  document.getElementById("pcInfoPos").textContent=c.judul+" · terkumpul "+rupiah(c.terkumpul||0)+" · sudah dicairkan "+rupiah(c.dicairkan||0)+" · sisa dana bersih "+rupiah(sisa);
}
function tambahSubCair(tombol,awal){
  const wadah=tombol.previousElementSibling; if(!wadah) return;
  const baris=document.createElement("div");
  baris.style.cssText="display:grid;grid-template-columns:1fr 160px auto;gap:8px;align-items:center";
  baris.innerHTML=`<input placeholder="Nama sub rincian, mis. Pembayaran tindakan operasi" style="padding:9px;border:1px solid #cfdde6;border-radius:9px">
    <input type="number" min="0" value="0" oninput="hitungTotalPos()" style="padding:9px;border:1px solid #cfdde6;border-radius:9px">
    <button type="button" class="btn btn-abu" style="padding:7px 10px" onclick="this.parentElement.remove();hitungTotalPos()">Hapus</button>`;
  wadah.appendChild(baris);
  if(!awal) baris.querySelector("input").focus();
}
function bacaPosPencairan(){
  return [...document.querySelectorAll("#pcDaftarPos [data-sub-pos]")].map(wadah=>{
    const sub=[...wadah.children].map(baris=>{
      const isi=baris.querySelectorAll("input");
      return [isi[0].value.trim(),Number(isi[1].value||0)];
    }).filter(r=>r[1]>0);
    return [wadah.dataset.subPos,sub.reduce((a,r)=>a+r[1],0),sub];
  }).filter(r=>r[1]>0);
}
function hitungTotalPos(){
  const daftar=bacaPosPencairan();
  document.querySelectorAll("#pcDaftarPos [data-total-pos]").forEach(el=>{
    const r=daftar.find(x=>x[0]===el.dataset.totalPos);
    el.textContent=rupiah(r?r[1]:0);
  });
  const total=daftar.reduce((a,r)=>a+r[1],0);
  const el=document.getElementById("pcTotalPos"); if(el) el.textContent=rupiah(total);
  return total;
}
function isiPilihanCampaign(){
  const pc=document.getElementById("pcCampaign");
  if(pc) pc.innerHTML=daftarCampaign.map(c=>`<option value="${c.id}">${c.judul}</option>`).join("");
  const dl=document.getElementById("daftarPcCampaign");
  if(dl) dl.innerHTML=daftarCampaign.map(c=>`<option value="${(c.nama_penerima?c.nama_penerima+" — ":"")+c.judul+" #"+(c.slug||c.id)}"></option>`).join("");
  const opsi = `<option value="">— tidak terkait —</option>` + daftarCampaign.map(c=>`<option value="${c.id}">${c.judul}</option>`).join("");
  document.getElementById("bDaftarCampaign").innerHTML = daftarCampaign.map(c=>`<option value="${c.judul.replace(/"/g,"&quot;")} · #${c.slug||c.id} · ${c.penggalang||""}"></option>`).join("");
  const dlK=document.getElementById("daftarLCampaign");
  if(dlK) dlK.innerHTML=daftarCampaign.map(c=>`<option value="${(c.nama_penerima?c.nama_penerima+" — ":"")+c.judul+" #"+(c.slug||c.id)}"></option>`).join("");
}

function formatCerita(depan,belakang){
  document.getElementById("cCerita").focus();
  if(depan==="**") document.execCommand("bold");
  else if(depan==="*") document.execCommand("italic");
  else if(depan==="## ") document.execCommand("formatBlock",false,"h3");
  else if(depan==="- ") document.execCommand("insertUnorderedList");
  else if(depan==="> ") document.execCommand("formatBlock",false,"blockquote");
}
function sisipLinkCerita(){
  const dipilih=window.getSelection().toString();
  if(!dipilih){ alert("Blok dulu kata yang mau dijadikan link, misalnya: Sumber: Kemensos"); return; }
  const url=prompt('Alamat link untuk "'+dipilih+'":',"https://");
  if(url) document.execCommand("createLink",false,url);
}
async function sisipFotoCerita(){
  const status=document.getElementById("cFotoSisipStatus");
  const ed=document.getElementById("cCerita");
  if(ed.querySelectorAll("img").length>=15){ status.textContent="Maksimal 15 foto dalam satu cerita."; document.getElementById("cFotoSisipFile").value=""; return; }
  status.textContent="Mengunggah...";
  try{
    const url=await unggahFoto("cFotoSisipFile");
    if(!url){ status.textContent="Pilih foto dulu."; return; }
    ed.focus();
    document.execCommand("insertHTML",false,'<img src="'+url+'" style="max-width:100%;border-radius:12px;margin:14px auto;display:block"><p><br></p>');
    status.textContent="Foto tersisip ("+ed.querySelectorAll("img").length+"/15).";
  }catch(e){ status.textContent=e.message; }
  document.getElementById("cFotoSisipFile").value="";
}
function ceritaKeTeks(){
  const N=String.fromCharCode(10);
  const klon=document.getElementById("cCerita").cloneNode(true);
  klon.querySelectorAll("img").forEach(img=>img.replaceWith(document.createTextNode(N+N+"[[foto:"+img.src+"]]"+N+N)));
  klon.querySelectorAll("a").forEach(a=>a.replaceWith(document.createTextNode("["+a.textContent+"]("+a.href+")")));
  klon.querySelectorAll("b,strong").forEach(b=>b.replaceWith(document.createTextNode("**"+b.textContent+"**")));
  klon.querySelectorAll("i,em").forEach(i=>i.replaceWith(document.createTextNode("*"+i.textContent+"*")));
  klon.querySelectorAll("h3").forEach(h=>h.replaceWith(document.createTextNode(N+N+"## "+h.textContent+N+N)));
  klon.querySelectorAll("blockquote").forEach(q=>q.replaceWith(document.createTextNode(N+N+"> "+q.textContent+N+N)));
  klon.querySelectorAll("li").forEach(li=>li.replaceWith(document.createTextNode(N+"- "+li.textContent)));
  klon.querySelectorAll("br").forEach(br=>br.replaceWith(document.createTextNode(N)));
  klon.querySelectorAll("p,div").forEach(d=>d.appendChild(document.createTextNode(N+N)));
  return klon.textContent.split(N).map(x=>x.trimEnd()).join(N).replace(new RegExp(N+"{3,}","g"),N+N).trim();
}
function teksKeCerita(teks){
  const ed=document.getElementById("cCerita");
  // Cerita yang tersimpan sebagai HTML editor dibuka apa adanya (dibersihkan
  // dari script/atribut on*), bukan ditampilkan sebagai kode mentah.
  if(/<(div|p|img|br|a|b|strong|h3|blockquote|li)[\s>]/i.test(teks||"")){
    ed.innerHTML=String(teks).replace(/<script[\s\S]*?<\/script>/gi,"")
      .replace(/\son\w+="[^"]*"/gi,"").replace(/\son\w+='[^']*'/gi,"")
      .replace(/!\[[^\]]*\]\((https?:[^)\s]+)\)/g,'<img src="$1" style="max-width:100%;border-radius:12px;margin:14px auto;display:block">')
      .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g,'<a href="$2">$1</a>');
    return;
  }
  ed.innerHTML=(teks||"").replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/!\[[^\]]*\]\((https?:[^)\s]+)\)/g,'<img src="$1" style="max-width:100%;border-radius:12px;margin:14px auto;display:block">')
    .replace(/\[\[foto:((?:https?:\/\/|assets\/)[^\]]+)\]\]/g,'<img src="$1" style="max-width:100%;border-radius:12px;margin:14px auto;display:block">')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g,'<a href="$2">$1</a>')
    .replace(/^## (.+)$/gm,'<h3>$1</h3>').replace(/^&gt; (.+)$/gm,'<blockquote>$1</blockquote>')
    .replace(/^- (.+)$/gm,'<li>$1</li>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\*([^*]+)\*/g,'<i>$1</i>')
     .replace(/\n/g,'<br>');
}

/* ---------- Campaign ---------- */
async function muatCampaign(){
  const { data, error } = await sb.from("campaigns").select("*").order("id", { ascending:false });
  if (error) return pesan("panelPesan", "terjadi kesalahan", false);
  daftarCampaign = data || [];
  gambarKelola();
  isiPilihanCampaign();
}

let saringanCampaign="semua";

const POS_BAKU=["Biaya Rumah Sakit","Operasional Pengobatan","Kebutuhan Penunjang Pengobatan","Kebutuhan Utama Program","Kebutuhan Lainnya","Subsidi Silang Program","Operasional Lembaga/Relawan Pendamping","Operasional Yayasan SAPA Tasikmalaya (maks 10%)","Pengembangan & Pemeliharaan Platform SAPA Sesama (5%)","Estimasi Biaya Optimasi/Iklan"];
let rincianAdmin=[];
let asalReview=false;
function rincianBaku(terisi){
  const program=document.getElementById("cJenisCampaign")&&document.getElementById("cJenisCampaign").value==="program";
  const pos=program?POS_BAKU.filter(n=>!["Biaya Rumah Sakit","Operasional Pengobatan","Kebutuhan Penunjang Pengobatan"].includes(n)):POS_BAKU;
  const peta={}; (terisi||[]).forEach(x=>{ peta[x[0]]=[x[0],x[1],Array.isArray(x[2])?x[2].map(y=>[y[0],y[1]]):[]]; });
  const hasil=pos.map(nama=>peta[nama]||[nama,0,[]]);
  (terisi||[]).forEach(x=>{ if(!POS_BAKU.includes(x[0])) hasil.push(peta[x[0]]); });
  return hasil;
}
const INFO_POS={
"Biaya Rumah Sakit":"Hanya untuk penerima manfaat yang TIDAK memiliki BPJS. Isi biaya perawatan di rumah sakit: rawat inap, tindakan/operasi, obat dari RS, dan pemeriksaan penunjang. Klik + Tambah Rincian untuk tiap kebutuhan, lalu isi nama dan nominalnya. Jika penerima punya BPJS, pos ini dikosongkan saja.",
"Operasional Pengobatan":"Biaya pendukung selama pengobatan di luar biaya rumah sakit: transport ke RS, makan dan penginapan pendamping, serta kebutuhan harian selama perawatan. Klik + Tambah Rincian untuk tiap kebutuhan, lalu isi nama dan nominalnya.",
"Kebutuhan Penunjang Pengobatan":"Kebutuhan penunjang di luar rumah sakit, misalnya obat, susu khusus, popok, atau alat bantu. WAJIB berdasarkan resep/rekomendasi dokter. Pencairan dengan sistem reimburse wajib melampirkan kwitansi resmi. Klik + Tambah Rincian untuk tiap kebutuhan, lalu isi nama dan nominalnya.",
"Kebutuhan Utama Program":"Kebutuhan inti program penerima manfaat: barang, bantuan, atau kegiatan utama yang menjadi tujuan campaign. Klik + Tambah Rincian untuk tiap kebutuhan, lalu isi nama dan nominalnya.",
"Kebutuhan Lainnya":"Kebutuhan tambahan di luar pos utama. WAJIB diberi penjelasan pada nama sub rinciannya agar donatur paham peruntukannya. Kosongkan bila tidak ada. Klik + Tambah Rincian untuk tiap kebutuhan, lalu isi nama dan nominalnya.",
"Subsidi Silang Program":"Bagian dana yang dialokasikan untuk membantu program lain yang lebih mendesak. Pos ini dan pengajuannya terpisah; isi hanya bila memang direncanakan. Klik + Tambah Rincian, lalu isi nama dan nominalnya.",
"Operasional Lembaga/Relawan Pendamping":"Hanya untuk pengaju lembaga, relawan, atau komunitas (bukan pribadi). Berisi biaya pendampingan dan penyaluran, diisi manual sebagai sub rincian. Relawan/komunitas kecil maksimal 5% kecuali nominal wajar disetujui admin; lembaga tanpa batas persen tetapi tidak melebihi total kebutuhan penerima manfaat. Tidak ada penolakan otomatis, dinilai admin saat verifikasi. Klik + Tambah Rincian untuk tiap kebutuhan, lalu isi nama dan nominalnya.",
"Operasional Yayasan SAPA Tasikmalaya (maks 10%)":"Biaya operasional yayasan, maksimal 10% dari dana bersih setelah biaya iklan dan admin bank. Berlaku sama untuk semua campaign termasuk zakat dan wakaf, kecuali ada kesepakatan dengan penerima manfaat. Isi nominalnya sebagai sub rincian.",
"Pengembangan & Pemeliharaan Platform SAPA Sesama (5%)":"Biaya pengembangan dan pemeliharaan platform SAPA Sesama, 5% dari dana bersih setelah biaya iklan dan admin bank. Isi nominalnya sebagai sub rincian.",
"Estimasi Biaya Optimasi/Iklan":"Perkiraan biaya iklan/optimasi penggalangan. Pos ini selalu tampil; isi Rp0 bila campaign tidak diiklankan. Klik + Tambah Rincian, lalu isi nama dan nominalnya."
};
function infoPos(nama){
  let latar=document.getElementById("modalInfoPos");
  if(!latar){
    latar=document.createElement("div");
    latar.id="modalInfoPos";
    latar.style.cssText="position:fixed;inset:0;background:rgba(10,40,60,.55);display:flex;align-items:center;justify-content:center;padding:18px;z-index:9999";
    latar.innerHTML=`<div style="background:#fff;border-radius:16px;max-width:480px;width:100%;padding:24px;box-shadow:0 18px 50px rgba(0,0,0,.25)">
      <div style="display:flex;align-items:center;gap:12px">
        <span style="width:38px;height:38px;border-radius:50%;background:#0a5a84;color:#fff;font-weight:700;font-size:22px;display:flex;align-items:center;justify-content:center;flex:none">!</span>
        <div><div style="font-size:19px;font-weight:700;color:#0a5a84">Mohon Diperhatikan</div>
        <div id="modalInfoPosJudul" style="color:#5a7182;font-size:14px"></div></div>
      </div>
      <p id="modalInfoPosIsi" style="margin:16px 0 20px;line-height:1.7;color:#17303f"></p>
      <button type="button" class="btn" style="width:100%" onclick="document.getElementById('modalInfoPos').style.display='none'">Mengerti</button>
    </div>`;
    latar.addEventListener("click",e=>{ if(e.target===latar) latar.style.display="none"; });
    document.body.appendChild(latar);
  }
  document.getElementById("modalInfoPosJudul").textContent=nama;
  document.getElementById("modalInfoPosIsi").textContent=INFO_POS[nama]||"Klik + Tambah Rincian untuk menambahkan kebutuhan, lalu isi nama dan nominalnya.";
  latar.style.display="flex";
}
function gambarEditorRincian(){
  const el=document.getElementById("editorRincian"); if(!el) return;
  if(!rincianAdmin.length) rincianAdmin=rincianBaku([]);
  el.innerHTML=rincianAdmin.map((pos,i)=>`
    <div style="border:1px solid #d7e5ec;border-radius:12px;padding:12px;margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;gap:10px;align-items:center">
        <b>${i+1}. ${pos[0]} <button type="button" title="Cara pengisian" aria-label="Cara pengisian ${pos[0]}" onclick="infoPos('${pos[0].replace(/'/g,"\\'")}')" style="width:20px;height:20px;border-radius:50%;border:none;background:#0a5a84;color:#fff;font-weight:700;font-size:13px;line-height:20px;cursor:pointer;vertical-align:middle">!</button></b>
        <span style="white-space:nowrap"><b>${rupiah(pos[2].length?pos[2].reduce((a,x)=>a+x[1],0):pos[1])}</b>
        ${POS_BAKU.includes(pos[0])?"":`<button type="button" class="btn btn-kecil" onclick="this.nextElementSibling.style.display='inline-flex';this.style.display='none'">Ubah</button><span style="display:none;gap:6px"><button type="button" class="btn btn-merah btn-kecil" onclick="hapusPosRincian(${i})">Hapus</button><button type="button" class="btn btn-kecil" onclick="gambarEditorRincian()">Batal</button></span>`}</span>
      </div>
      <div style="display:grid;gap:8px;margin-top:10px">
      ${pos[2].map((sub,j)=>`<div style="display:flex;gap:8px">
        <input value="${sub[0].replace(/"/g,"&quot;")}" placeholder="Nama sub rincian" style="flex:1" oninput="rincianAdmin[${i}][2][${j}][0]=this.value">
        <input type="number" min="0" value="${sub[1]}" placeholder="Nominal (Rp)" style="width:170px" oninput="rincianAdmin[${i}][2][${j}][1]=Number(this.value||0);hitungTotalRincianAdmin()">
        <button type="button" class="btn btn-merah btn-kecil" onclick="rincianAdmin[${i}][2].splice(${j},1);gambarEditorRincian()">×</button>
      </div>`).join("")}
      </div>
      <button type="button" class="btn btn-kecil" style="margin-top:10px" onclick="rincianAdmin[${i}][2].push(['',0]);gambarEditorRincian()">+ Tambah Rincian</button>
    </div>`).join("") || '<p style="color:#6b7f8d">Belum ada pos. Tambahkan pos dari pilihan di bawah.</p>';
  hitungTotalRincianAdmin();
}
function hitungTotalRincianAdmin(){
  const total=rincianAdmin.reduce((a,pos)=>a+(pos[2].length?pos[2].reduce((x,y)=>x+y[1],0):pos[1]),0);
  const el=document.getElementById("totalRincianAdmin");
  if(el) el.textContent="Total rincian: "+rupiah(total);
  document.querySelectorAll("#editorRincian > div").forEach((blok,i)=>{
    const pos=rincianAdmin[i]; if(!pos) return;
    const b=blok.querySelector("span b"); if(b) b.textContent=rupiah(pos[2].length?pos[2].reduce((a,x)=>a+x[1],0):pos[1]);
  });
}
function tambahPosRincian(){
  const nama=document.getElementById("posBaru").value;
  if(rincianAdmin.some(p=>p[0]===nama)){ alert("Pos itu sudah ada."); return; }
  rincianAdmin.push([nama,0,[]]); gambarEditorRincian();
}
function hapusPosRincian(i){ rincianAdmin.splice(i,1); gambarEditorRincian(); }
function rincianDariEditor(){
  return rincianAdmin.map(pos=>{
    const sub=pos[2].filter(x=>x[0].trim());
    return [pos[0], sub.length?sub.reduce((a,x)=>a+x[1],0):pos[1], sub];
  });
}

function unduhInstrumen(){
  const v=id=>{ const el=document.getElementById(id); return el?el.value.trim():""; };
  const baris=(label,nilai)=> nilai?`<tr><td style="width:260px;color:#5a7182">${label}</td><td><b>${nilai}</b></td></tr>`:"";
  const rincian=rincianDariEditor();
  const totalRincian=rincian.reduce((a,p)=>a+p[1],0);
  const slug=v("cSlug")||"campaign";
  const w=window.open("","_blank");
  w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Instrumen-${slug}</title>
  <style>body{font-family:Arial,sans-serif;margin:32px;color:#17303f}h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 8px;color:#0a5a84}table{border-collapse:collapse;width:100%}td,th{border:1px solid #cfe0ea;padding:7px 9px;font-size:13.5px;text-align:left;vertical-align:top}.kanan{text-align:right}</style></head><body>
  <h1>Instrumen Penggalangan Dana SAPA Sesama</h1>
  <p>Arsip lembaga · Dicetak ${new Date().toLocaleString("id-ID")}</p>
  <h2>Data Campaign</h2><table>
  ${baris("Judul campaign",v("cJudul"))}
  ${baris("Link campaign","sapasesama.github.io/"+slug)}
  ${baris("Kategori",v("cKategori"))}
  ${baris("Penggalang dana (tampil)",v("cPenggalang"))}
  ${baris("Target / harapan capaian",v("cTarget")?rupiah(Number(v("cTarget"))):"")}
  ${baris("Sisa hari",v("cSisa"))}
  ${baris("Status",v("cStatus"))}
  ${baris("Tingkat verifikasi",v("cTerverifikasi"))}
  ${baris("Biaya iklan terpakai",rupiah(Number(v("cIklanTerpakai")||0)))}
  ${baris("Biaya admin bank manual di luar potongan Midtrans",rupiah(Number(v("cAdminBank")||0)))}
  ${baris("Dana sudah dicairkan",rupiah(Number(v("cDicairkan")||0)))}
  </table>
  <h2>Data Pengajuan</h2><table>
  ${baris("Jenis pengaju",v("cJenisPengaju"))}
  ${baris("Jenis campaign",v("cJenisCampaign"))}
  ${baris("Nama lembaga/komunitas",v("cNamaLembaga"))}
  </table>
  <h2>Penerima Manfaat</h2><table>
  ${baris("Nama penerima manfaat / program",v("cNamaPenerima"))}
  ${baris("NIK penerima manfaat",v("cNikPenerima"))}
  ${baris("Alamat lengkap penerima",v("cAlamatPenerima"))}
  ${baris("No telepon/WhatsApp penerima",v("cTeleponPenerima"))}
  ${baris("Wilayah yang ditampilkan",v("cWilayah"))}
  ${baris("Hasil diagnosis",v("cDiagnosis"))}
  ${baris("Usia penerima manfaat",v("cUsia"))}
  </table>
  <h2>Penggalang Dana</h2><table>
  ${baris("Nama penggalang (sesuai KTP)",v("cNamaPenggalang"))}
  ${baris("NIK penggalang",v("cNikPenggalang"))}
  ${baris("Alamat lengkap penggalang",v("cAlamatPenggalang"))}
  ${baris("No telepon/WhatsApp penggalang",v("cTeleponPenggalang"))}
  ${baris("Hubungan penggalang dengan penerima",v("cHubungan")||v("cHubunganPilih"))}
  </table>
  <h2>Rincian Penggunaan Dana</h2>
  <table><tr><th>Pos / Sub rincian</th><th class="kanan">Nominal</th></tr>
  ${rincian.map((pos,i)=>`<tr><td><b>${i+1}. ${pos[0]}</b></td><td class="kanan"><b>${rupiah(pos[1])}</b></td></tr>`+
    pos[2].map((sub,j)=>`<tr><td style="padding-left:28px">${String.fromCharCode(97+j)}. ${sub[0]}</td><td class="kanan">${rupiah(sub[1])}</td></tr>`).join("")).join("")}
  <tr><td><b>Total rincian</b></td><td class="kanan"><b>${rupiah(totalRincian)}</b></td></tr></table>
  <h2>Cerita &amp; Latar Belakang Program</h2>
  <div style="font-size:13.5px;line-height:1.7">${document.getElementById("cCerita").innerHTML}</div>
  <script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}
function sesuaikanJenisCampaignAdmin(){
  const program=document.getElementById("cJenisCampaign").value==="program";
  ["cNikPenerima","cAlamatPenerima","cTeleponPenerima","cDiagnosis","cBpjsStatus","cBpjsKelas","cBpjsNomor","cBpjsIuran","cUsia"].forEach(id=>{
    const el=document.getElementById(id);
    if(el&&el.parentElement) el.parentElement.style.display=program?"none":"";
  });
  if(program){ document.getElementById("cJenisPengaju").value="platform"; }
  ["cNamaPenggalang","cNikPenggalang","cAlamatPenggalang","cTeleponPenggalang","cHubungan","cNamaLembaga","cSamaPenggalang"].forEach(id=>{
    const el=document.getElementById(id);
    if(el&&el.parentElement) el.parentElement.style.display=program?"none":"";
  });
}
async function simpanDraftAdmin(){
  const isi={judul:document.getElementById("cJudul").value,slug:document.getElementById("cSlug").value,kategori:document.getElementById("cKategori").value,subkategori:document.getElementById("cSubkategori").value,jenis_campaign:document.getElementById("cJenisCampaign").value,cerita:document.getElementById("cCerita").innerHTML,ajakan:document.getElementById("cAjakan").value,rincian:rincianAdmin,disimpan:new Date().toISOString()};
  try{ localStorage.setItem("draftAdminSapa",JSON.stringify(isi)); }catch(e){}
  alert("Draft campaign tersimpan. Belum tampil publik, lanjutkan nanti lalu Terbitkan bila sudah lengkap.");
}
async function simpanCampaign(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  try{
    const id = document.getElementById("cId").value;
    const judul = document.getElementById("cJudul").value.trim();
    if (!judul) return pesan("panelPesan", "Judul campaign wajib diisi.", false);
    const foto = await fotoDariForm("cFotoFile","cFotoUrl");
    const lamaAwal = id ? daftarCampaign.find(x=>x.id==id) : null;
    const sudahIklan = lamaAwal && (lamaAwal.tingkat_verifikasi==="optimasi" || (lamaAwal.iklan_terpakai||0)>0);
    const data = {
      judul: (sudahIklan && !punyaJobdesk("campaign")) ? lamaAwal.judul : judul,
      slug: (sudahIklan && !punyaJobdesk("campaign") && lamaAwal.slug) ? lamaAwal.slug : (document.getElementById("cSlug").value.trim() || slugify(judul) + "-" + (id || Date.now())),
      kategori: document.getElementById("cKategori").value,
      penggalang: document.getElementById("cPenggalang").value.trim() || "SAPA Tasikmalaya",
      target: Number(document.getElementById("cTarget").value||0),
      sisa_hari: Math.max(0,Math.round((new Date((document.getElementById("cBerakhir").value||new Date(Date.now()+90*86400000).toISOString().slice(0,10))+"T00:00:00")-new Date(new Date().toDateString()))/86400000)),
      tanggal_berakhir: document.getElementById("cBerakhir").value||new Date(Date.now()+90*86400000).toISOString().slice(0,10),
      status: document.getElementById("cStatus").value,
      prioritas: document.getElementById("cPrioritas").value === "true",
      terverifikasi: document.getElementById("cTerverifikasi").value === "optimasi", tingkat_verifikasi: document.getElementById("cTerverifikasi").value,
      iklan_terpakai: Number(document.getElementById("cIklanTerpakai").value||0),
      admin_bank_manual: Number(document.getElementById("cAdminBank").value||0),
      dicairkan: Number(document.getElementById("cDicairkan").value||0),
      galeri: (daftarCampaign.find(x=>x.id==document.getElementById("cId").value)||{}).galeri||[],
      rincian: rincianDariEditor(),
      cerita: ceritaKeTeks(),
      jenis_campaign: document.getElementById("cJenisCampaign").value,
      nama_penerima: document.getElementById("cNamaPenerima").value.trim()||null,
      nik_penerima: document.getElementById("cNikPenerima").value.trim()||null,
      nomor_kk_penerima: document.getElementById("cKkPenerima").value.trim()||null,
      alamat_penerima: document.getElementById("cAlamatPenerima").value.trim()||null,
      wilayah_tampil: document.getElementById("cWilayah").value.trim()||null,
      diagnosis: document.getElementById("cDiagnosis").value.trim()||null,
      diagnosa: document.getElementById("cDiagnosis").value.trim()||null,
      subkategori: document.getElementById("cSubkategori").value||null,
      bpjs_status: document.getElementById("cBpjsStatus").value||null,
      bpjs_kelas: document.getElementById("cBpjsKelas").value.trim()||null,
      bpjs_nomor: document.getElementById("cBpjsNomor").value.trim()||null,
      bpjs_iuran: Number(document.getElementById("cBpjsIuran").value)||0,
      pixel_meta: document.getElementById("cPixelMeta").value.trim()||null,
      tag_google: document.getElementById("cTagGoogle").value.trim()||null,
      ajakan_singkat: document.getElementById("cAjakan").value.trim()||null,
      usia_penerima: document.getElementById("cUsia").value.trim()||null,
      hubungan_penggalang: (document.getElementById("cHubunganPilih").value==="Lainnya"?document.getElementById("cHubungan").value.trim():document.getElementById("cHubunganPilih").value)||null,
      jenis_pengaju: document.getElementById("cJenisPengaju").value,
      telepon_penerima: document.getElementById("cTeleponPenerima").value.trim()||null,
      telepon_penggalang: document.getElementById("cTeleponPenggalang").value.trim()||null,
      nama_lembaga: document.getElementById("cNamaLembaga").value.trim()||null,
      nama_penggalang: document.getElementById("cNamaPenggalang").value.trim()||null,
      nik_penggalang: document.getElementById("cNikPenggalang").value.trim()||null,
      alamat_penggalang: document.getElementById("cAlamatPenggalang").value.trim()||null,
    };
    if (foto) data.foto = foto;
    const lamaC = id ? daftarCampaign.find(x=>x.id==id) : null;
    if (data.status === "selesai" && lamaC) {
      const bersih = Math.max(0,(lamaC.terkumpul||0)-data.iklan_terpakai-((lamaC.admin_bank_terpotong||0)-(lamaC.admin_bank_manual||0)+data.admin_bank_manual));
      data.kunci_yayasan = Math.round(bersih*0.10);
      data.kunci_platform = Math.round(bersih*0.05);
    } else { data.kunci_yayasan = null; data.kunci_platform = null; }
    const hasil = id ? await sb.from("campaigns").update(data).eq("id", id) : await sb.from("campaigns").insert(data);
    if (hasil.error) throw new Error("terjadi kesalahan");
    if(id&&lamaC){
      if(data.tingkat_verifikasi==="optimasi"&&lamaC.tingkat_verifikasi!=="optimasi") await kabarOtomatisSapa(Number(id),"optimasi");
      else if(data.tingkat_verifikasi!=="optimasi"&&lamaC.tingkat_verifikasi==="optimasi"&&data.status!=="selesai") await kabarOtomatisSapa(Number(id),"iklanBerakhir");
      if(data.status==="selesai"&&lamaC.status!=="selesai") await kabarOtomatisSapa(Number(id),"berakhir");
    }
    resetFormCampaign(true); pesan("panelPesan", "Berhasil diterbitkan dan tersimpan."); muatCampaign();
    if(asalReview){ asalReview=false; muatPengajuan(); pindahTab("pengajuan"); }
  }catch(e){ pesan("panelPesan", e.message, false); }
}
function salinPenggalang(){
  const sama=document.getElementById("cSamaPenggalang").checked;
  const pasangan=[["cNamaPenerima","cNamaPenggalang"],["cNikPenerima","cNikPenggalang"],["cAlamatPenerima","cAlamatPenggalang"],["cTeleponPenerima","cTeleponPenggalang"]];
  pasangan.forEach(([a,b])=>{ const el=document.getElementById(b); if(sama) el.value=document.getElementById(a).value; el.disabled=sama; });
  if(sama) document.getElementById("cHubunganPilih").value="Diri sendiri";
  ikutiNamaPenggalang();
}
function ikutiNamaPenggalang(){
  const lembaga=document.getElementById("cNamaLembaga").value.trim();
  const nama=document.getElementById("cNamaPenggalang").value.trim();
  const tampil=document.getElementById("cPenggalang");
  if(lembaga) tampil.value=lembaga;
  else if(nama) tampil.value=nama;
}
function sesuaikanPengaju(){
  const jenis=document.getElementById("cJenisPengaju").value;
  const lembaga=jenis==="lembaga", komunitas=jenis==="komunitas";
  document.getElementById("barisNamaLembaga").classList.toggle("sembunyi",!(lembaga||komunitas));
  document.getElementById("labelNamaLembaga").textContent=lembaga?"Nama lembaga":"Nama komunitas";
  document.getElementById("labelNamaPenggalang").textContent=(lembaga||komunitas)?"Nama penanggung jawab (sesuai KTP)":"Nama penggalang (sesuai KTP)";
  document.getElementById("labelNikPenggalang").textContent=(lembaga||komunitas)?"NIK penanggung jawab (hanya admin)":"NIK penggalang (hanya admin)";
  document.getElementById("labelAlamatPenggalang").textContent=lembaga?"Alamat lembaga (hanya admin)":komunitas?"Alamat komunitas (hanya admin)":"Alamat lengkap penggalang (hanya admin)";
  ikutiNamaPenggalang();
  if(lembaga) document.getElementById("cHubunganPilih").value="Lembaga/Yayasan";
  if(komunitas) document.getElementById("cHubunganPilih").value="Komunitas";
}
function gambarHasilPerubahan(){
  const kata=(document.getElementById("cariPerubahan")?.value||"").trim().toLowerCase();
  const el=document.getElementById("hasilPerubahan");
  if(!kata){ el.innerHTML=""; return; }
  const daftar=daftarCampaign.filter(c=>(c.judul+" "+(c.nama_penerima||"")+" "+(c.slug||"")+" "+(c.penggalang||"")).toLowerCase().includes(kata)).slice(0,10);
  el.innerHTML=daftar.length?daftar.map(c=>`<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #e6f0f4"><div><b>${c.judul}</b><br><small style="color:#6b7f8d">${c.nama_penerima||c.penggalang||""} · ${c.kategori}</small></div><span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end"><button class="btn btn-kecil" onclick="ubahCampaign(${c.id})">Pilih &amp; Ubah</button><button class="btn btn-abu btn-kecil" onclick="beriAksesCampaign(${c.id},'data')">Akses Perbaikan Data</button><button class="btn btn-abu btn-kecil" onclick="beriAksesCampaign(${c.id},'berkas')">Akses Perbaikan Berkas</button><button class="btn btn-abu btn-kecil" onclick="beriAksesCampaign(${c.id},'keduanya')">Akses Data &amp; Berkas</button></span></div>`).join(""):"Tidak ditemukan. Coba kata kunci lain.";
}
async function beriAksesCampaign(campaignId,akses){
  const c=daftarCampaign.find(x=>x.id===campaignId); if(!c) return;
  const isi=prompt("Tuliskan data/berkas yang salah dan harus diperbaiki penggalang dana:","");
  if(isi===null) return;
  if(!isi.trim()){ alert("Keterangan perbaikan wajib ditulis agar penggalang dana tahu yang harus diperbaiki."); return; }
  const {data:ada}=await sb.from("pengajuan").select("id").eq("campaign_id",campaignId).order("id",{ascending:false}).limit(1);
  let error=null;
  if(ada&&ada.length){
    ({error}=await sb.from("pengajuan").update({akses_perbaikan:akses,catatan_admin:isi.trim(),status:"menunggu"}).eq("id",ada[0].id));
  } else {
    ({error}=await sb.from("pengajuan").insert({campaign_id:campaignId,email:c.email_pengaju,nama_pengaju:c.nama_penggalang||c.penggalang,whatsapp:c.telepon_penggalang,judul:c.judul,kategori:c.kategori,target:c.target,cerita:c.cerita,rincian:c.rincian,status:"menunggu",akses_perbaikan:akses,catatan_admin:isi.trim()}));
  }
  if(error){ alert("Gagal membuka akses perbaikan. Coba lagi, atau hubungi Founder bila masih gagal."); return; }
  alert("Akses perbaikan "+(akses==="data"?"data":akses==="berkas"?"berkas":"data dan berkas")+" sudah dibuka untuk penggalang dana. Akses tertutup kembali sesudah perbaikan dikirim.");
  await tawarkanNotifikasiPenggalang({email:c.email_pengaju,whatsapp:c.telepon_penggalang,nama:c.nama_penggalang||c.penggalang,
    judul:"Akses Perbaikan Galang Dana Dibuka — SAPA Sesama",campaignId:campaignId,slug:c.slug||String(campaignId),
    pesan:"Admin membuka akses perbaikan "+(akses==="data"?"data":akses==="berkas"?"berkas":"data dan berkas")+" untuk galang dana \""+c.judul+"\".\n\nYang perlu diperbaiki:\n"+isi.trim()+"\n\nBuka akunmu, masuk Galang Dana Saya, lalu Kelola Galang Dana. Sesudah perbaikan dikirim, akses tertutup kembali dan admin mereview ulang."});
}
function ubahCampaign(id){
  const c = daftarCampaign.find(x=>x.id===id); if(!c) return;
  document.getElementById("judulFormCampaign").textContent = "Perubahan Program: " + c.judul;
  document.getElementById("cId").value = c.id;
  document.getElementById("cJudul").value = c.judul; document.getElementById("cSlug").value = c.slug || "";
  const sudahIklan = c.tingkat_verifikasi==="optimasi" || (c.iklan_terpakai||0)>0;
  const kontrolPenuh = punyaJobdesk("campaign");
  document.getElementById("cSlug").disabled = sudahIklan && !kontrolPenuh;
  document.getElementById("cSlugKunci").textContent = !sudahIklan
    ? "Link masih dapat diganti sebelum diiklankan."
    : kontrolPenuh ? "Sudah diiklankan: hanya admin kontrol penuh dan admin campaign yang dapat mengganti link."
    : "Link terkunci: sudah diiklankan.";
  document.getElementById("cJudul").disabled = sudahIklan && !kontrolPenuh;
  document.getElementById("hitungJudul").textContent = sudahIklan ? (kontrolPenuh ? "Sudah diiklankan: hanya admin kontrol penuh dan admin campaign yang dapat mengganti nama." : "Nama campaign terkunci: sudah diiklankan, tidak dapat diganti.") : "";
  document.getElementById("cKategori").value = c.kategori;
  document.getElementById("cPenggalang").value = c.penggalang;
  document.getElementById("cTarget").value = c.target;
  document.getElementById("cSisa").value = c.sisa_hari; document.getElementById("cBerakhir").value = c.tanggal_berakhir || new Date(Date.now()+(c.sisa_hari||90)*86400000).toISOString().slice(0,10);
  document.getElementById("cStatus").value = c.status;
  document.getElementById("cPrioritas").value = String(c.prioritas);
  document.getElementById("cTerverifikasi").value = c.tingkat_verifikasi || (c.terverifikasi?"optimasi":"belum");
  document.getElementById("cIklanTerpakai").value = c.iklan_terpakai||0;
  document.getElementById("cAdminBank").value = c.admin_bank_manual||0;
  document.getElementById("cDicairkan").value = c.dicairkan||0;
  document.getElementById("cFotoUrl").value = c.foto || ""; pratinjauFotoUrl(c.foto || "");
  document.getElementById("cJenisCampaign").value = c.jenis_campaign || "program"; sesuaikanJenisCampaignAdmin();
  rincianAdmin=rincianBaku(c.rincian||[]);
  gambarEditorRincian();
  teksKeCerita(c.cerita || "");
  document.getElementById("cNamaPenerima").value = c.nama_penerima || "";
  document.getElementById("cNikPenerima").value = c.nik_penerima || "";
  document.getElementById("cKkPenerima").value = c.nomor_kk_penerima || "";
  document.getElementById("cAlamatPenerima").value = c.alamat_penerima || "";
  document.getElementById("cWilayah").value = c.wilayah_tampil || "";
  document.getElementById("cDiagnosis").value = c.diagnosis || c.diagnosa || "";
  document.getElementById("cSubkategori").value = c.subkategori || c.kategori || "";
  document.getElementById("cBpjsStatus").value = c.bpjs_status || "";
  document.getElementById("cBpjsKelas").value = c.bpjs_kelas || "";
  document.getElementById("cBpjsNomor").value = c.bpjs_nomor || "";
  document.getElementById("cBpjsIuran").value = c.bpjs_iuran || 0;
  document.getElementById("cPixelMeta").value = c.pixel_meta || "";
  document.getElementById("cTagGoogle").value = c.tag_google || "";
  document.getElementById("cAjakan").value = c.ajakan_singkat || "";
  document.getElementById("cUsia").value = c.usia_penerima || "";
  const hub=c.hubungan_penggalang||""; const opsiHub=["Diri sendiri","Keluarga","Tetangga","Relawan","Lembaga/Yayasan","Komunitas"];
  document.getElementById("cHubunganPilih").value=opsiHub.includes(hub)?hub:"Lainnya";
  document.getElementById("cHubungan").value=opsiHub.includes(hub)?"":hub;
  document.getElementById("cHubungan").classList.toggle("sembunyi",opsiHub.includes(hub));
  document.getElementById("cJenisPengaju").value=(c.jenis_campaign==="program"?"platform":(c.jenis_pengaju||"pribadi")); sesuaikanPengaju(); sesuaikanJenisCampaignAdmin();
  document.getElementById("cTeleponPenerima").value=c.telepon_penerima||"";
  document.getElementById("cTeleponPenggalang").value=c.telepon_penggalang||"";
  document.getElementById("cNamaLembaga").value=c.nama_lembaga||"";
  document.getElementById("cSamaPenggalang").checked=false; salinPenggalang();
  document.getElementById("cNamaPenggalang").value = c.nama_penggalang || "";
  ikutiNamaPenggalang();
  document.getElementById("cNikPenggalang").value = c.nik_penggalang || "";
  document.getElementById("cAlamatPenggalang").value = c.alamat_penggalang || "";
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function bukaKanalAdmin(){
  ["navKerja","navSapa","navTampilan"].forEach(id=>document.getElementById(id).classList.add("sembunyi"));
  pindahTab("kanal");
  muatKanalAdmin();
}
function bukaAkunAdmin(){
  ["navKerja","navSapa","navTampilan"].forEach(id=>document.getElementById(id).classList.add("sembunyi"));
  pindahTab("peran");
  if(typeof muatPeran==="function") muatPeran();
  window.scrollTo({top:0,behavior:"smooth"});
}
async function muatKanalAdmin(){
  const pimpinan=(window.tingkatAdmin??4)<=2;
  document.getElementById("formInstruksi").style.display=pimpinan?"grid":"none";
  const tombolAkun=document.getElementById("tombolAkunAdmin");
  if(tombolAkun) tombolAkun.style.display=pimpinan?"":"none";
  await gambarKinerjaWebsite();
  try{
    const {data:peran}=await sb.from("admin_peran").select("email,nama,jabatan").order("tingkat");
    const sel=document.getElementById("instruksiUntuk");
    if(sel&&peran&&peran.length&&!sel.dataset.orang){
      sel.dataset.orang="1";
      peran.filter(a=>a.email).forEach(a=>{
        const o=document.createElement("option");
        o.value=a.email; o.textContent=(a.nama||a.email)+" ("+(a.jabatan||"admin")+")";
        sel.appendChild(o);
      });
    }
  }catch(e){}
  const {data,error}=await sb.from("kanal_admin").select("*").order("id",{ascending:false}).limit(100);
  const el=document.getElementById("listKanalAdmin"), elI=document.getElementById("listInstruksi");
  if(error){ el.textContent="Belum bisa dimuat: "+"terjadi kesalahan"; elI.textContent=""; return; }
  const semua=data||[];
  const notif=semua.filter(k=>k.jenis!=="Instruksi");
  const instruksi=semua.filter(k=>k.jenis==="Instruksi");
  el.innerHTML=notif.length?notif.map(k=>`<div style="border:1px solid #dbe7ee;border-radius:12px;padding:12px;margin-bottom:10px;${k.dibaca?"opacity:.65":""}">
    <b>${k.jenis}</b> <span style="color:#5a7182">(${k.status})</span><br>
    <span style="font-size:13px;color:#5a7182">Dari ${k.dari_email||"-"} · ${k.dibuat?new Date(k.dibuat).toLocaleString("id-ID"):""}</span>
    <p style="font-size:13.5px;margin:8px 0">${String(k.isi).replace(/</g,"&lt;")}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
    ${k.status==="menunggu"&&pimpinan?`<button class="btn btn-kecil" onclick="putuskanKanalAdmin(${k.id},'disetujui')">Setujui</button><button class="btn btn-abu btn-kecil" onclick="putuskanKanalAdmin(${k.id},'ditolak')">Tolak</button>`:""}
    ${!k.dibaca?`<button class="btn btn-abu btn-kecil" onclick="tandaiKanalAdmin(${k.id},{dibaca:true})">Tandai Sudah Dibaca</button>`:""}
    </div>
  </div>`).join(""):"Belum ada notifikasi.";
  elI.innerHTML=instruksi.length?instruksi.map(k=>`<div style="border:1px solid #dbe7ee;border-radius:12px;padding:12px;margin-bottom:10px;${k.status==="selesai"?"opacity:.65":""}">
    <b>Instruksi untuk ${{semua:"semua admin",campaign:"Admin Campaign",keuangan:"Admin Keuangan",tampilan:"Admin Tampilan"}[k.untuk]||k.untuk||"-"}</b> <span style="color:#5a7182">(${k.status})</span><br>
    <span style="font-size:13px;color:#5a7182">Dari ${k.dari_email||"-"} · ${k.dibuat?new Date(k.dibuat).toLocaleString("id-ID"):""}</span>
    <p style="font-size:13.5px;margin:8px 0">${String(k.isi).replace(/</g,"&lt;")}</p>
    ${k.balasan?`<p style="font-size:13.5px;margin:8px 0;background:#f4f9fb;border-radius:8px;padding:8px 10px"><b>Balasan:</b> ${String(k.balasan).replace(/</g,"&lt;")}</p>`:""}
    <div style="display:flex;gap:8px;flex-wrap:wrap">
    ${!k.dibaca&&k.status!=="selesai"?`<button class="btn btn-abu btn-kecil" onclick="tandaiKanalAdmin(${k.id},{dibaca:true})">Sudah Dibaca</button>`:""}
    ${k.status!=="selesai"?`<button class="btn btn-kecil" onclick="tandaiKanalAdmin(${k.id},{status:'selesai',dibaca:true})">Selesai</button>
    <button class="btn btn-abu btn-kecil" onclick="balasInstruksi(${k.id})">Balas</button>`:""}
    </div>
  </div>`).join(""):"Belum ada instruksi.";
}
async function tandaiKanalAdmin(id,ubah){
  const {error}=await sb.from("kanal_admin").update(ubah).eq("id",id);
  if(error){ alert("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."); return; }
  muatKanalAdmin();
}
async function balasInstruksi(id){
  const balasan=prompt("Balasan untuk instruksi ini (misalnya kendala yang dihadapi):","");
  if(balasan===null||!balasan.trim()) return;
  await tandaiKanalAdmin(id,{balasan:balasan.trim(),dibaca:true});
}
async function kirimInstruksi(){
  const isi=document.getElementById("instruksiIsi").value.trim();
  if(!isi){ alert("Tulis instruksinya dulu."); return; }
  const {data:sesi}=await sb.auth.getSession();
  const {error}=await sb.from("kanal_admin").insert({jenis:"Instruksi",isi:isi,untuk:document.getElementById("instruksiUntuk").value,dari_email:sesi.session.user.email,status:"menunggu"});
  if(error){ alert("Gagal mengirim instruksi. Coba lagi."); return; }
  document.getElementById("instruksiIsi").value="";
  muatKanalAdmin();
}
async function gambarKinerjaWebsite(){
  const el=document.getElementById("kinerjaWebsite"); if(!el) return;
  const awalHari=new Date(); awalHari.setHours(0,0,0,0);
  const awalBulan=new Date(awalHari.getFullYear(),awalHari.getMonth(),1);
  const [pengajuan,pencairan,donasi]=await Promise.all([
    sb.from("pengajuan").select("id",{count:"exact",head:true}).eq("status","menunggu"),
    sb.from("pencairan").select("id",{count:"exact",head:true}).eq("status","menunggu"),
    sb.from("donations").select("jumlah,status,dibuat_pada").eq("status","sukses").gte("dibuat_pada",awalBulan.toISOString())
  ]);
  const aktif=daftarCampaign.filter(c=>c.status==="aktif").length;
  const donasiBulan=(donasi.data||[]).reduce((x,d)=>x+(d.jumlah||0),0);
  const donasiHari=(donasi.data||[]).filter(d=>new Date(d.dibuat_pada)>=awalHari).reduce((x,d)=>x+(d.jumlah||0),0);
  const kartu=(judul,nilai)=>`<div style="border:1px solid #dbe7ee;border-radius:12px;padding:12px"><div style="font-size:20px;font-weight:800;color:#0a5a84">${nilai}</div><div style="font-size:13px;color:#5a7182">${judul}</div></div>`;
  const segeraBerakhir=daftarCampaign.filter(c=>c.status==="aktif"&&c.tanggal_berakhir&&(new Date(c.tanggal_berakhir)-new Date())<7*86400000&&(new Date(c.tanggal_berakhir)-new Date())>=0).length;
  const peringatan=[];
  if((pengajuan.count||0)>0) peringatan.push(pengajuan.count+" pengajuan galang dana menunggu review.");
  if((pencairan.count||0)>0) peringatan.push(pencairan.count+" pengajuan pencairan menunggu pemeriksaan.");
  if(segeraBerakhir>0) peringatan.push(segeraBerakhir+" campaign berakhir dalam 7 hari ke depan.");
  el.innerHTML=(peringatan.length?`<div style="background:#fdf3e7;border:1px solid #f0d9b5;border-radius:12px;padding:12px 14px;margin-bottom:12px;font-size:14px"><b>Perlu perhatian:</b><br>${peringatan.join("<br>")}</div>`:"")
    +`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">
    ${kartu("Campaign aktif",aktif)}
    ${kartu("Pengajuan menunggu review",pengajuan.count||0)}
    ${kartu("Pencairan menunggu",pencairan.count||0)}
    ${kartu("Donasi masuk hari ini",rupiah(donasiHari))}
    ${kartu("Donasi masuk bulan ini",rupiah(donasiBulan))}
  </div>`;
}
async function putuskanKanalAdmin(id,status){
  const {data:baris}=await sb.from("kanal_admin").select("*").eq("id",id).single();
  if(status==="disetujui"&&baris&&baris.campaign_id&&/hapus/i.test(baris.jenis||"")){
    if(!confirm("Setujui dan hapus campaign ini secara permanen sekarang? Tindakan ini tidak bisa dibatalkan.")) return;
    await sb.from("pengajuan").delete().eq("campaign_id",baris.campaign_id);
    const {error:errHapus}=await sb.from("campaigns").delete().eq("id",baris.campaign_id);
    if(errHapus){ alert("Penghapusan gagal. Coba lagi, atau hubungi Founder bila masih gagal."); return; }
  }
  const {error}=await sb.from("kanal_admin").update({status:status}).eq("id",id);
  if(error){ alert("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."); return; }
  alert(status==="disetujui"?"Permintaan disetujui dan sudah dilaksanakan.":"Permintaan ditolak.");
  muatKanalAdmin();
}
async function mintaHapusPermanen(jenis,isi,campaignId){
  const {data:sesi}=await sb.auth.getSession();
  const {error}=await sb.from("kanal_admin").insert({jenis:jenis,isi:isi,dari_email:sesi.session.user.email,status:"menunggu",campaign_id:campaignId||null});
  if(error){ alert("Gagal mengirim permintaan ke Kanal Admin. Coba lagi."); return false; }
  alert("Penghapusan permanen tidak dilakukan langsung. Permintaan sudah dikirim ke Kanal Admin untuk diputuskan Founder sampai Pengawas.");
  return true;
}
async function hapusCampaign(id){
  const c=daftarCampaign.find(x=>x.id===id);
  if((window.tingkatAdmin??4)>2){
    if(!confirm("Minta penghapusan permanen campaign ini ke Kanal Admin?")) return;
    await mintaHapusPermanen("Hapus campaign","Campaign #"+id+" — "+(c?c.judul:"")+" (link #"+(c?(c.slug||c.id):id)+")",id);
    return;
  }
  if (!confirm("Hapus campaign ini secara permanen? Tindakan ini tidak bisa dibatalkan.")) return;
  const { error } = await sb.from("campaigns").delete().eq("id", id);
  if (error) return pesan("panelPesan", "terjadi kesalahan", false);
  pesan("panelPesan", "Campaign dihapus."); muatCampaign();
}
function resetFormCampaign(tanpaTanya){
  if(!tanpaTanya && document.getElementById("cJudul").value.trim() && !confirm("Kosongkan formulir untuk Pengajuan Program Baru? Isian yang belum disimpan akan hilang.")) return;
  document.getElementById("judulFormCampaign").textContent = "Pengajuan Program Baru";
  ["cId","cJudul","cTarget","cFotoUrl","cNamaPenerima","cNikPenerima","cKkPenerima","cAlamatPenerima","cTeleponPenerima","cWilayah","cDiagnosis","cSubkategori","cAjakan","cUsia","cHubungan","cNamaPenggalang","cNikPenggalang","cAlamatPenggalang","cTeleponPenggalang","cariPerubahan"].forEach(i=>{const el=document.getElementById(i); if(el) el.value="";});
  document.getElementById("hasilPerubahan").innerHTML=""; document.getElementById("cCerita").innerHTML="";
  document.getElementById("pratinjauSampul").classList.add("sembunyi");
  document.getElementById("cFotoFile").value=""; document.getElementById("cSisa").value=90; document.getElementById("cBerakhir").value=new Date(Date.now()+90*86400000).toISOString().slice(0,10);
  document.getElementById("cPenggalang").value="SAPA Tasikmalaya";
  const slugEl=document.getElementById("cSlug"); slugEl.value=""; slugEl.disabled=false;
  document.getElementById("cJudul").disabled=false; document.getElementById("hitungJudul").textContent="";
  document.getElementById("cSlugKunci").textContent="Link ditetapkan saat pendaftaran dan tidak dapat diganti.";
  rincianAdmin=rincianBaku([]); gambarEditorRincian();
}

/* ---------- Banner ---------- */
async function muatBanner(){
  const { data, error } = await sb.from("banners").select("*, campaigns(judul)").order("urutan");
  if (error) return;
  const maks=(data||[]).reduce((m,b)=>Math.max(m,b.urutan||0),0);
  document.getElementById("bDaftarUrutan").innerHTML=Array.from({length:maks+3},(_,i)=>`<option value="${i}"></option>`).join("");
  document.getElementById("bUrutan").value=maks+1;
  document.getElementById("listBanner").innerHTML = (data&&data.length) ? `<table><tr><th>Gambar</th><th>Tujuan Klik</th><th>Urutan</th><th>Aktif</th><th></th></tr>${
    data.map(b=>`<tr><td><img class="thumb" style="width:120px;height:56px" src="${b.foto}"></td><td>${b.campaigns?.judul||"—"}</td><td>${b.urutan}</td><td>${b.aktif?"Ya":"Tidak"}</td><td><button class="btn btn-merah btn-kecil" onclick="hapusBanner(${b.id})">Hapus</button></td></tr>`).join("")}</table>` : "Belum ada banner. Selama kosong, beranda menampilkan banner bawaan (Wahyu).";
}

function pilihBannerCampaign(){
  const teks=document.getElementById("bCariCampaign").value.trim().toLowerCase();
  const c=daftarCampaign.find(x=>teks===((x.judul+" · #"+(x.slug||x.id)+" · "+(x.penggalang||"")).toLowerCase()))
    || daftarCampaign.find(x=>teks && (x.judul+" #"+(x.slug||"")+" "+(x.penggalang||"")).toLowerCase().includes(teks));
  document.getElementById("bCampaign").value=c?c.id:"";
  document.getElementById("bCampaignTerpilih").textContent=c?("Terkait: "+c.judul+" · #"+(c.slug||c.id)+" · "+(c.penggalang||"")):"Belum terkait campaign.";
}
async function simpanBanner(){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  try{
    const foto = await fotoDariForm("bFotoFile","bFotoUrl");
    if (!foto) return pesan("panelPesan", "Banner wajib punya gambar.", false);
    const { error } = await sb.from("banners").insert({
      foto, campaign_id: document.getElementById("bCampaign").value || null,
      urutan: Number(document.getElementById("bUrutan").value||0), aktif: true,
    });
    if (error) throw new Error("terjadi kesalahan");
    pesan("panelPesan", "Banner tersimpan."); muatBanner();
  }catch(e){ pesan("panelPesan", e.message, false); }
}
async function hapusBanner(id){
  if (!confirm("Hapus banner ini?")) return;
  await sb.from("banners").delete().eq("id", id); muatBanner();
}

/* ---------- Donasi ---------- */

let semuaPengajuan=[];
function nomorWaInternasional(nomor){
  let n=String(nomor||"").replace(/\D/g,"");
  if(n.startsWith("62")) return n;
  if(n.startsWith("0")) return "62"+n.slice(1);
  if(n.startsWith("8")) return "62"+n;
  return n;
}
async function tawarkanNotifikasiPenggalang({email,whatsapp,nama,judul,pesan,campaignId,slug}){
  const sapaan=nama?("Halo "+nama+","):"Halo Sahabat SAPA,";
  const isi=sapaan+"\n\n"+pesan+"\n\nTerima kasih.\nAdmin SAPA Sesama\nMari Peduli, Mari Berbagi! Dari Kita untuk Sesama!";
  const wa=nomorWaInternasional(whatsapp);
  const kanal=wa?"whatsapp":"email";
  const tujuan=wa||email||"";
  if(!tujuan) return;
  let catatanId=null;
  try{
    const {data}=await sb.from("notifikasi_penggalang").insert({email:email||null,whatsapp:whatsapp||null,kanal:kanal,tujuan:tujuan,judul:judul,pesan:isi,status:"siap_dikirim",campaign_id:campaignId||null,slug:slug||null}).select("id").single();
    if(data) catatanId=data.id;
  }catch(e){}
  const mau=confirm("Kirim pemberitahuan ini ke penggalang dana sekarang lewat "+(wa?"WhatsApp":"email")+"?\n\n"+isi);
  if(!mau) return;
  if(wa) window.open("https://wa.me/"+wa+"?text="+encodeURIComponent(isi),"_blank");
  else window.open("mailto:"+encodeURIComponent(email)+"?subject="+encodeURIComponent(judul)+"&body="+encodeURIComponent(isi),"_blank");
  if(catatanId) await sb.from("notifikasi_penggalang").update({status:"dibuka_admin",dibuka_pada:new Date().toISOString()}).eq("id",catatanId);
}
async function notifikasiDariCampaign(campaignId,judul,pesan){
  const c=daftarCampaign.find(x=>x.id===campaignId);
  let email=c?c.email_pengaju:null, whatsapp=c?c.telepon_penggalang:null, nama=c?c.penggalang:null;
  if(email&&!whatsapp){
    const {data:profil}=await sb.from("profil_penggalang").select("nama,whatsapp").eq("email",email).maybeSingle();
    if(profil){ whatsapp=profil.whatsapp; nama=nama||profil.nama; }
  }
  await tawarkanNotifikasiPenggalang({email,whatsapp,nama,judul,pesan,campaignId,slug:c?c.slug:null});
}
async function muatPengajuan(){
  const el=document.getElementById("listPengajuan");
  const {data,error}=await sb.from("pengajuan").select("*").order("dibuat",{ascending:false});
  if(error){ el.innerHTML="Belum bisa dimuat: "+"terjadi kesalahan"; return; }
  semuaPengajuan=data||[];
  gambarPengajuan();
}
function gambarPengajuan(){
  const el=document.getElementById("listPengajuan");
  const kata=(document.getElementById("cariPengajuan").value||"").trim().toLowerCase();
  let data=semuaPengajuan;
  if(kata) data=data.filter(p=>((p.nama_pengaju||"")+" "+(p.judul||"")+" #"+(p.campaign_id||"")+" "+(p.email||"")).toLowerCase().includes(kata));
  if(!data.length){ el.innerHTML=kata?"Tidak ditemukan. Coba kata kunci lain.":"Belum ada pengajuan menunggu review."; return; }
  el.innerHTML=data.slice(0,20).map(p=>`<div style="border:1px solid #dbe7ee;border-radius:12px;padding:12px;margin-bottom:10px">
    <b>${p.judul}</b> <span style="color:#5a7182">(${p.status})</span><br>
    <span style="font-size:13px;color:#5a7182">${p.nama_pengaju} · WA ${p.whatsapp} · ${p.kategori} · target Rp${Number(p.target).toLocaleString("id-ID")}</span>
    <details style="margin:8px 0"><summary style="cursor:pointer;font-weight:700;color:#0a5a84">Lihat detail pengajuan</summary>
    <div style="font-size:13.5px;margin-top:8px;line-height:1.6">
    <b>Data Pengajuan</b><br>
    Jenis pengaju: ${p.jenis_pengaju||"-"} · Jenis campaign: ${p.jenis_campaign||"-"}<br>
    Penerima manfaat: ${p.nama_penerima||"-"} · NIK: ${p.nik_penerima||"-"} · Nomor KK: ${p.nomor_kk_penerima||"-"}<br>
    Alamat penerima: ${p.alamat_penerima||"-"} · Wilayah tampil: ${p.wilayah_tampil||"-"}<br>
    Penggalang: ${p.nama_pengaju} · NIK: ${p.nik_penggalang||"-"} · Nomor KK: ${p.nomor_kk_penggalang||"-"} · Alamat: ${p.alamat_penggalang||"-"}<br>
    ${p.nama_penanggung_jawab?"Penanggung jawab: "+p.nama_penanggung_jawab+" · ":""}${p.nomor_sk_akta?"Nomor SK/Akta: "+p.nomor_sk_akta+" · ":""}${p.tempat_lahir_penggalang||p.tanggal_lahir_penggalang?"Tempat, tanggal lahir: "+(p.tempat_lahir_penggalang||"-")+", "+(p.tanggal_lahir_penggalang?new Date(p.tanggal_lahir_penggalang).toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"}):"-")+"<br>":""}
    Hubungan: ${p.hubungan_penggalang||"-"} · Email: ${p.email} · WA: ${p.whatsapp}<br>
    Kategori: ${p.kategori}${p.subkategori?" — "+p.subkategori:""} · Target: Rp${Number(p.target).toLocaleString("id-ID")}<br>
    ${p.diagnosa?"Diagnosa: "+String(p.diagnosa).replace(/</g,"&lt;")+"<br>":""}
    ${p.ajakan_singkat?"Ajakan singkat: "+String(p.ajakan_singkat).replace(/</g,"&lt;")+"<br>":""}
    ${p.berkas_admin?(()=>{ const b=p.berkas_admin, nama={ktp_penggalang:"KTP penggalang/penanggung jawab",kk_penggalang:"KK penggalang/penanggung jawab",ktp_penerima:"KTP penerima manfaat",kk_penerima:"KK penerima manfaat",diagnosa:"File diagnosa"};
      const tautan=Object.keys(nama).filter(k=>b[k]).map(k=>`<a ${atributBerkas(b[k])} download target="_blank" rel="noopener">Unduh ${nama[k]}</a>`);
      const pelengkap=(b.pelengkap_data||[]).map((x,i)=>`<a ${atributBerkas(x.url)} download target="_blank" rel="noopener">Unduh pelengkap data ${i+1}${x.keterangan?" ("+String(x.keterangan).replace(/</g,"&lt;")+")":""}</a>`);
      const semua=[...tautan,...pelengkap];
      return semua.length?"<b>Berkas admin:</b><br>"+semua.join("<br>")+"<br>":""; })():""}
    <b>Rincian:</b><br>${(p.rincian||[]).map(pos=>pos[0]+": Rp"+Number(pos[1]).toLocaleString("id-ID")+(Array.isArray(pos[2])?"<br>"+pos[2].map(sub=>"&nbsp;&nbsp;- "+sub[0]+": Rp"+Number(sub[1]).toLocaleString("id-ID")).join("<br>"):"")).join("<br>")||"-"}<br>
    <b>Cerita &amp; Latar Belakang Program:</b>
    <p style="white-space:pre-line;margin:6px 0">${(p.cerita||"").replace(/</g,"&lt;")}</p>
    </div></details>
    ${p.foto?`<a href="${p.foto}" target="_blank">Foto</a> `:''}${p.dokumen?`<a href="${p.dokumen}" target="_blank">Dokumen</a>`:''}
    ${p.campaign_id?`<div style="margin-top:8px;font-size:13.5px">Link campaign: <a href="https://sapasesama.github.io/${p.campaign_id}" target="_blank">sapasesama.github.io/${p.campaign_id}</a></div>`:''}
    ${p.status!=="ditolak"?`<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">
      ${p.campaign_id?`<button class="btn btn-abu" onclick="asalReview=true;ubahCampaign(${p.campaign_id});pindahTab('campaign')">Edit Campaign</button>`:''}
      ${p.status==="menunggu"?`<button class="btn" onclick="reviewPengajuan(${p.id},'terverifikasi')">Terverifikasi</button>
      <button class="btn" onclick="reviewPengajuan(${p.id},'optimasi')">Terverifikasi &amp; Dioptimasi</button>
      <button class="btn btn-abu" onclick="tolakPengajuan(${p.id})">Tarik Campaign</button>`:""}
      <button class="btn" style="background:#e67e22" onclick="infoKekurangan(${p.id})">Info Kekurangan</button>
      <button class="btn btn-abu" onclick="beriAksesPerbaikan(${p.id},'data')">Beri Akses Perbaikan Data</button>
      <button class="btn btn-abu" onclick="beriAksesPerbaikan(${p.id},'berkas')">Beri Akses Perbaikan Berkas</button>
      <button class="btn btn-abu" onclick="beriAksesPerbaikan(${p.id},'keduanya')">Beri Akses Data &amp; Berkas</button>
      ${p.status==="menunggu"?`<button class="btn btn-merah" onclick="tolakHapusPengajuan(${p.id})">Tolak &amp; Hapus</button>`:""}</div>
      ${p.catatan_admin?`<div style="margin-top:10px;background:#fdf3e7;border:1px solid #f0d9b5;border-radius:10px;padding:10px 12px;font-size:13.5px"><b>Info kekurangan untuk pengaju:</b><br>${p.catatan_admin.replace(/</g,"&lt;")}</div>`:''}`:''}
  </div>`).join("");
  selesaikanBerkasPribadi(el);
}
async function kabarOtomatisSapa(campaignId,peristiwa){
  const k=window.kataKabar||{};
  const isi={
    optimasi:[k.kabar_optimasi_judul||"Campaign Ini Sedang Dioptimasi 😊",k.kabar_optimasi_isi||"Halo Sahabat SAPA 😊 Campaign ini sudah terverifikasi dan sedang dioptimasi penggalangannya oleh SAPA Sesama agar semakin banyak orang baik yang tergerak membantu. Terima kasih sudah menjadi bagian dari kebaikan ini. Semoga kebaikannya berlipat ganda Aamiin. Mari Peduli, Mari Berbagi! Dari Kita untuk Sesama!"],
    iklanBerakhir:[k.kabar_iklan_judul||"Masa Optimasi Berakhir 😊",k.kabar_iklan_isi||"Halo Sahabat SAPA 😊 Masa optimasi campaign ini sudah berakhir, tetapi penggalangan dananya masih berjalan dan bantuanmu tetap bisa disalurkan. Terima kasih sudah menjadi bagian dari kebaikan ini. Semoga kebaikannya berlipat ganda Aamiin. Mari Peduli, Mari Berbagi! Dari Kita untuk Sesama!"],
    berakhir:[k.kabar_berakhir_judul||"Penggalangan Dana Berakhir 😊",k.kabar_berakhir_isi||"Halo Sahabat SAPA 😊 Penggalangan dana campaign ini sudah berakhir. Dana yang terkumpul akan disalurkan dan dilaporkan secara terbuka di halaman ini. Terima kasih sudah menjadi bagian dari kebaikan ini. Semoga kebaikannya berlipat ganda Aamiin. Mari Peduli, Mari Berbagi! Dari Kita untuk Sesama!"]
  }[peristiwa];
  if(!isi||!campaignId) return;
  await sb.from("reports").insert({judul:isi[0],kategori:"Laporan Penyaluran",
    tanggal:new Date().toLocaleDateString("id-ID",{month:"short",year:"numeric"}),
    ringkasan:isi[1],campaign_id:campaignId});
}

async function terbitkanKabarBerakhirOtomatis(){
  const hariIni=new Date(); hariIni.setHours(0,0,0,0);
  const lewat=(daftarCampaign||[]).filter(c=>c.status==="aktif"&&c.tanggal_berakhir&&new Date(c.tanggal_berakhir+"T00:00:00")<hariIni);
  for(const c of lewat){
    const {data:sudah}=await sb.from("reports").select("id").eq("campaign_id",c.id).eq("kategori","Laporan Penyaluran").ilike("judul","%Penggalangan Dana Berakhir%").limit(1);
    await sb.from("campaigns").update({status:"selesai"}).eq("id",c.id);
    if(!sudah||!sudah.length) await kabarOtomatisSapa(c.id,"berakhir");
  }
  if(lewat.length) await muatCampaign();
}
async function reviewPengajuan(id,tingkat){
  const {data:p}=await sb.from("pengajuan").select("*").eq("id",id).single();
  if(!p) return;
  if(p.campaign_id){
    const lama=daftarCampaign.find(x=>x.id===p.campaign_id);
    const {error}=await sb.from("campaigns").update({tingkat_verifikasi:tingkat,terverifikasi:tingkat==="optimasi",status:"aktif"}).eq("id",p.campaign_id);
    if(error){ alert("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."); return; }
    if(tingkat==="optimasi"&&(!lama||lama.tingkat_verifikasi!=="optimasi")) await kabarOtomatisSapa(p.campaign_id,"optimasi");
    if(tingkat!=="optimasi"&&lama&&lama.tingkat_verifikasi==="optimasi") await kabarOtomatisSapa(p.campaign_id,"iklanBerakhir");
  } else {
    const {error}=await sb.from("campaigns").insert({judul:p.judul,kategori:p.kategori,penggalang:p.nama_pengaju,target:p.target,terkumpul:0,donatur:0,sisa_hari:90,prioritas:false,foto:p.foto||"",galeri:[],cerita:p.cerita,status:"aktif",email_pengaju:p.email,terverifikasi:tingkat==="optimasi",tingkat_verifikasi:tingkat,rincian:p.rincian||[],jenis_pengaju:p.jenis_pengaju,jenis_campaign:p.jenis_campaign,nama_penerima:p.nama_penerima,nik_penerima:p.nik_penerima,alamat_penerima:p.alamat_penerima,wilayah_tampil:p.wilayah_tampil,nama_penggalang:p.nama_pengaju,nik_penggalang:p.nik_penggalang,alamat_penggalang:p.alamat_penggalang,hubungan_penggalang:p.hubungan_penggalang,telepon_penggalang:p.whatsapp});
    if(error){ alert("Gagal menerbitkan. Coba lagi."); return; }
  }
  await sb.from("pengajuan").update({status:"disetujui"}).eq("id",id);
  alert("Review selesai: campaign "+(tingkat==="optimasi"?"Terverifikasi & Dioptimasi":"Terverifikasi")+".");
  await tawarkanNotifikasiPenggalang({email:p.email,whatsapp:p.whatsapp,nama:p.nama_pengaju,
    judul:"Galang Dana Terverifikasi — SAPA Sesama",campaignId:p.campaign_id,slug:p.campaign_id?String(p.campaign_id):null,
    pesan:"Galang dana \""+p.judul+"\" sudah selesai direview dan tingkat verifikasinya sekarang "+(tingkat==="optimasi"?"Terverifikasi & Dioptimasi":"Terverifikasi SAPA Sesama")+"."+(p.campaign_id?"\n\nLihat galang danamu: https://sapasesama.github.io/"+p.campaign_id:"")});
  await muatPengajuan(); await muatCampaign();
}
async function tolakPengajuan(id){
  const alasan=prompt("Alasan menarik campaign ini (dikirimkan ke penggalang dana):","");
  if(alasan===null) return;
  if(!alasan.trim()){ alert("Alasan wajib ditulis agar penggalang dana tahu sebabnya."); return; }
  if(!confirm("Tarik campaign ini dari website?")) return;
  const {data:p}=await sb.from("pengajuan").select("campaign_id,judul,email,whatsapp,nama_pengaju").eq("id",id).single();
  if(p&&p.campaign_id) await sb.from("campaigns").update({status:"arsip"}).eq("id",p.campaign_id);
  await sb.from("pengajuan").update({status:"ditolak",catatan_admin:alasan.trim()}).eq("id",id);
  await muatPengajuan(); await muatCampaign();
  if(p) await tawarkanNotifikasiPenggalang({email:p.email,whatsapp:p.whatsapp,nama:p.nama_pengaju,
    judul:"Galang Dana Ditarik — SAPA Sesama",campaignId:p.campaign_id,slug:p.campaign_id?String(p.campaign_id):null,
    pesan:"Galang dana \""+p.judul+"\" kami tarik dari website.\n\nAlasan: "+alasan.trim()+"\n\nBila ada yang perlu ditanyakan atau dilengkapi, balas pesan ini ya."});
}



async function infoKekurangan(id){
  const {data:p}=await sb.from("pengajuan").select("catatan_admin,email,whatsapp,nama_pengaju,judul,campaign_id").eq("id",id).single();
  const isi=prompt("Tuliskan kekurangan yang harus dilengkapi pengaju. Catatan ini tampil di akun pengaju (Galang Dana Saya):",(p&&p.catatan_admin)||"");
  if(isi===null) return;
  const {error}=await sb.from("pengajuan").update({catatan_admin:isi.trim()||null}).eq("id",id);
  if(error){ alert("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."); return; }
  alert("Info kekurangan tersimpan dan tampil di akun pengaju.");
  await muatPengajuan();
  if(p&&isi.trim()) await tawarkanNotifikasiPenggalang({email:p.email,whatsapp:p.whatsapp,nama:p.nama_pengaju,
    judul:"Info Kekurangan Galang Dana — SAPA Sesama",campaignId:p.campaign_id,slug:p.campaign_id?String(p.campaign_id):null,
    pesan:"Ada yang perlu dilengkapi pada galang dana \""+p.judul+"\":\n\n"+isi.trim()+"\n\nCatatan ini juga tampil di akunmu pada menu Galang Dana Saya. Mohon dilengkapi ya."});
}
async function beriAksesPerbaikan(id,akses){
  const {data:p}=await sb.from("pengajuan").select("catatan_admin,email,whatsapp,nama_pengaju,judul,campaign_id").eq("id",id).single();
  const isi=prompt("Tuliskan data/berkas yang salah dan harus diperbaiki penggalang dana:",(p&&p.catatan_admin)||"");
  if(isi===null) return;
  if(!isi.trim()){ alert("Keterangan perbaikan wajib ditulis agar penggalang dana tahu yang harus diperbaiki."); return; }
  const {error}=await sb.from("pengajuan").update({akses_perbaikan:akses,catatan_admin:isi.trim(),status:"menunggu"}).eq("id",id);
  if(error){ alert("Gagal membuka akses perbaikan. Coba lagi, atau hubungi Founder bila masih gagal."); return; }
  alert("Akses perbaikan "+(akses==="data"?"data":akses==="berkas"?"berkas":"data dan berkas")+" sudah dibuka untuk penggalang dana. Akses tertutup kembali sesudah perbaikan dikirim.");
  await muatPengajuan();
  if(p) await tawarkanNotifikasiPenggalang({email:p.email,whatsapp:p.whatsapp,nama:p.nama_pengaju,
    judul:"Akses Perbaikan Galang Dana Dibuka — SAPA Sesama",campaignId:p.campaign_id,slug:p.campaign_id?String(p.campaign_id):null,
    pesan:"Admin membuka akses perbaikan "+(akses==="data"?"data":akses==="berkas"?"berkas":"data dan berkas")+" untuk galang dana \""+p.judul+"\".\n\nYang perlu diperbaiki:\n"+isi.trim()+"\n\nBuka akunmu, masuk Galang Dana Saya, lalu Kelola Galang Dana. Sesudah perbaikan dikirim, akses tertutup kembali dan admin mereview ulang."});
}
async function tolakHapusPengajuan(id){
  const alasan=prompt("Alasan penolakan (untuk arsip lembaga):","");
  if(alasan===null) return;
  const {data:p}=await sb.from("pengajuan").select("campaign_id,judul,email,whatsapp,nama_pengaju").eq("id",id).single();
  if((window.tingkatAdmin??4)>2){
    if(p&&p.campaign_id) await sb.from("campaigns").update({status:"arsip"}).eq("id",p.campaign_id);
    await mintaHapusPermanen("Tolak & hapus pengajuan","Pengajuan #"+id+" — "+(p?p.judul:"")+" dari "+(p?p.email:"")+". Campaign sudah ditarik (arsip). Alasan: "+(alasan.trim()||"-"));
    await muatPengajuan(); await muatCampaign();
    return;
  }
  if(!confirm("Tolak dan hapus pengajuan ini? Campaign ditarik dari website dan pengajuannya dihapus. Tindakan ini tidak bisa dibatalkan.")) return;
  if(p&&p.campaign_id) await sb.from("campaigns").update({status:"arsip"}).eq("id",p.campaign_id);
  const {error}=await sb.from("pengajuan").delete().eq("id",id);
  if(error){ alert("Gagal menghapus. Coba lagi."); return; }
  alert("Pengajuan ditolak dan dihapus. Campaign ditarik dari website."+(alasan.trim()?" Alasan: "+alasan.trim():""));
  await muatPengajuan(); await muatCampaign();
  if(p) await tawarkanNotifikasiPenggalang({email:p.email,whatsapp:p.whatsapp,nama:p.nama_pengaju,
    judul:"Pengajuan Galang Dana Ditolak — SAPA Sesama",campaignId:p.campaign_id,slug:p.campaign_id?String(p.campaign_id):null,
    pesan:"Pengajuan galang dana \""+p.judul+"\" belum bisa kami terima dan campaign-nya kami tarik dari website."+(alasan.trim()?"\n\nAlasan: "+alasan.trim():"")+"\n\nBila ada yang perlu ditanyakan, balas pesan ini ya."});
}
function unduhSlipPencairan(id){
  const p=semuaPencairan.find(x=>x.id===id); if(!p) return;
  const c=daftarCampaign.find(x=>x.id===p.campaign_id); if(!c) return;
  const tahap=semuaPencairan.filter(x=>x.campaign_id===c.id&&x.status==="disetujui").sort((a,b)=>a.id-b.id);
  const nomor=tahap.findIndex(x=>x.id===id)+1;
  const bersih=Math.max(0,(c.terkumpul||0)-(c.iklan_terpakai||0)-(c.admin_bank_terpotong||0));
  const yayasan=c.kunci_yayasan!=null?c.kunci_yayasan:Math.round(bersih*0.10);
  const platform=c.kunci_platform!=null?c.kunci_platform:Math.round(bersih*0.05);
  let sisaAwal=bersih-yayasan-platform;
  tahap.slice(0,nomor-1).forEach(x=>{ sisaAwal-=(x.nominal||0)+(x.admin_bank_transfer||0); });
  const sisaAkhir=sisaAwal-(p.nominal||0)-(p.admin_bank_transfer||0);
  const rencana={}; (Array.isArray(c.rincian)?c.rincian:[]).forEach(r=>{ rencana[r[0]]=Number(r[1])||0; });
  const cair={}, subCair={};
  (Array.isArray(p.rincian_pos)&&p.rincian_pos.length?p.rincian_pos:[[p.pos,p.nominal]]).forEach(r=>{
    cair[r[0]]=(cair[r[0]]||0)+(Number(r[1])||0);
    if(Array.isArray(r[2])&&r[2].length) subCair[r[0]]=(subCair[r[0]]||[]).concat(r[2]);
  });
  const pos=posUntukCampaign(c);
  const tanggal=p.tanggal_cair?new Date(p.tanggal_cair+"T00:00:00"):new Date(p.dibuat||Date.now());
  const w=window.open("","_blank");
  w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Slip-Pencairan-Tahap-${nomor}-${c.slug||c.id}</title>
  <style>body{font-family:Arial,sans-serif;margin:32px;color:#17303f}h1{font-size:20px;margin:0 0 4px}table{border-collapse:collapse;width:100%;margin-top:14px}td,th{border:1px solid #cfe0ea;padding:7px 9px;font-size:13.5px;text-align:left}.kanan{text-align:right}.ttd{display:flex;gap:60px;margin-top:48px}.ttd div{flex:1}</style></head><body>
  <h1>Slip Pencairan Dana — Tahap ${nomor}</h1>
  <p><b>${c.judul}</b><br>Link campaign: sapasesama.github.io/${c.slug||c.id}<br>
  Penerima manfaat: ${c.nama_penerima||"-"}<br>Penggalang dana: ${c.penggalang||"-"}<br>
  Tanggal pencairan: ${tanggal.toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}<br>
  Keperluan: ${(p.keperluan||"").replace(/</g,"&lt;")}</p>
  <table><tr><th>Pos kebutuhan</th><th class="kanan">Dicairkan tahap ini</th></tr>
  ${pos.map(nama=>`<tr><td><b>${nama}</b>${(subCair[nama]||[]).map((x,j)=>`<br><span style="padding-left:14px">${String.fromCharCode(97+j)}. ${String(x[0]).replace(/</g,"&lt;")} — ${rupiah(x[1])}</span>`).join("")}</td><td class="kanan">${rupiah(cair[nama]||0)}</td></tr>`).join("")}
  <tr><td><b>Total dicairkan tahap ini</b></td><td class="kanan"><b>${rupiah(p.nominal)}</b></td></tr>
  <tr><td>Biaya admin bank untuk transfer</td><td class="kanan">${rupiah(p.admin_bank_transfer||0)}</td></tr>
  <tr><td>Sisa dana bersih sebelum tahap ini</td><td class="kanan">${rupiah(Math.max(0,sisaAwal))}</td></tr>
  <tr><td><b>Sisa dana bersih sesudah tahap ini</b></td><td class="kanan"><b>${rupiah(Math.max(0,sisaAkhir))}</b></td></tr></table>
  <p style="font-size:12.5px;color:#5a7182">Slip ini sama dengan Realisasi Tahap ${nomor} yang diterbitkan di halaman campaign SAPA Sesama.</p>
  <div class="ttd"><div>Penggalang dana,<br><br><br><br>( ______________________ )</div><div>Admin keuangan SAPA Sesama,<br><br><br><br>( ______________________ )</div></div>
  <script>window.print()<\/script></body></html>`);
  w.document.close();
}
function dataLaporanPencairan(){
  const id=Number(document.getElementById("pcCampaign").value);
  const c=daftarCampaign.find(x=>x.id===id);
  if(!c) return null;
  const tahap=semuaPencairan.filter(p=>p.campaign_id===id&&p.status==="disetujui").sort((a,b)=>a.id-b.id);
  const terkumpul=c.terkumpul||0, iklan=c.iklan_terpakai||0, adminBank=c.admin_bank_terpotong||0;
  const bersih=Math.max(0,terkumpul-iklan-adminBank);
  const yayasan=c.kunci_yayasan!=null?c.kunci_yayasan:Math.round(bersih*0.10);
  const platform=c.kunci_platform!=null?c.kunci_platform:Math.round(bersih*0.05);
  const boleh=bersih-yayasan-platform;
  const dicairkan=tahap.reduce((a,p)=>a+(p.nominal||0)+(p.admin_bank_transfer||0),0);
  return {c,tahap,terkumpul,iklan,adminBank,bersih,yayasan,platform,boleh,dicairkan,sisa:boleh-dicairkan};
}
function unduhLaporanPencairan(){
  const d=dataLaporanPencairan(); if(!d){ alert("Pilih campaign dulu."); return; }
  const c=d.c, slug=c.slug||c.id;
  let sisa=d.boleh;
  const barisTahap=d.tahap.map((p,i)=>{ sisa-=(p.nominal||0)+(p.admin_bank_transfer||0);
    const tanggal=p.tanggal_cair||p.dibuat;
    const rincian=(Array.isArray(p.rincian_pos)?p.rincian_pos:[]).map(r=>"<b>"+r[0]+"</b>: "+rupiah(r[1])+(r[2]||[]).map(s=>"<br>&nbsp;&nbsp;· "+String(s[0]).replace(/</g,"&lt;")+": "+rupiah(s[1])).join("")).join("<br>");
    return `<tr><td>${i+1}</td><td>${tanggal?new Date(tanggal).toLocaleDateString("id-ID"):"-"}</td><td>${rincian||p.pos||"-"}</td><td>${(p.keperluan||"").replace(/</g,"&lt;")}</td><td class="kanan">${rupiah(p.nominal)}</td><td class="kanan">${rupiah(p.admin_bank_transfer||0)}</td><td class="kanan">${rupiah(sisa)}</td></tr>`; }).join("");
  const w=window.open("","_blank");
  w.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Laporan-Pencairan-${slug}</title>
  <style>body{font-family:Arial,sans-serif;margin:32px;color:#17303f}h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 8px;color:#0a5a84}table{border-collapse:collapse;width:100%}td,th{border:1px solid #cfe0ea;padding:7px 9px;font-size:13.5px;text-align:left;vertical-align:top}.kanan{text-align:right}</style></head><body>
  <h1>Laporan Pencairan Dana SAPA Sesama</h1>
  <p><b>${c.judul}</b><br>Link campaign: sapasesama.github.io/${slug}<br>
  ${c.nama_penerima?"Penerima manfaat: <b>"+c.nama_penerima+"</b>"+(c.alamat_penerima?" · "+c.alamat_penerima:"")+"<br>":""}
  Penggalang dana: <b>${c.penggalang||"-"}</b><br>Dicetak ${new Date().toLocaleString("id-ID")}</p>
  <h2>Ringkasan Dana</h2><table>
  <tr><td>Total terkumpul</td><td class="kanan">${rupiah(d.terkumpul)}</td></tr>
  <tr><td>Biaya iklan terpakai</td><td class="kanan">${rupiah(d.iklan)}</td></tr>
  <tr><td>Biaya admin bank terpotong</td><td class="kanan">${rupiah(d.adminBank)}</td></tr>
  <tr><td>Dana bersih</td><td class="kanan"><b>${rupiah(d.bersih)}</b></td></tr>
  <tr><td>Operasional Yayasan SAPA Tasikmalaya (maks 10%)</td><td class="kanan">${rupiah(d.yayasan)}</td></tr>
  <tr><td>Pengembangan &amp; Pemeliharaan Platform SAPA Sesama (5%)</td><td class="kanan">${rupiah(d.platform)}</td></tr>
  <tr><td>Sisa dana bersih yang boleh dicairkan</td><td class="kanan"><b>${rupiah(d.boleh)}</b></td></tr>
  <tr><td>Total sudah dicairkan</td><td class="kanan">${rupiah(d.dicairkan)}</td></tr>
  <tr><td>Sisa belum dicairkan</td><td class="kanan"><b>${rupiah(d.sisa)}</b></td></tr></table>
  <h2>Rincian per Tahap Pencairan</h2>
  <table><tr><th>Tahap</th><th>Tanggal</th><th>Pos tujuan</th><th>Keperluan</th><th class="kanan">Nominal</th><th class="kanan">Admin bank transfer</th><th class="kanan">Sisa setelah tahap</th></tr>
  ${barisTahap||'<tr><td colspan="7">Belum ada pencairan disetujui.</td></tr>'}</table>
  <p style="margin-top:22px;font-size:13.5px">Laporan ini sama dengan yang diterbitkan di halaman campaign dan Kabar Terbaru. Dokumentasi penyaluran diperbarui melalui Kabar Terbaru.</p>
  <table style="margin-top:36px"><tr><td style="border:none;width:50%">Penggalang dana<br><br><br><br>( ______________________ )</td><td style="border:none">Admin keuangan<br><br><br><br>( ______________________ )</td></tr></table>
  <script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}
function unduhLaporanPencairanCSV(){
  const d=dataLaporanPencairan(); if(!d){ alert("Pilih campaign dulu."); return; }
  const c=d.c;
  let sisa=d.boleh;
  const baris=[["Laporan Pencairan Dana SAPA Sesama"],["Campaign",c.judul],["Link campaign","sapasesama.github.io/"+(c.slug||c.id)],
  ["Penerima manfaat",c.nama_penerima||""],["Penggalang dana",c.penggalang||""],[],
  ["Total terkumpul",d.terkumpul],["Biaya iklan terpakai",d.iklan],["Biaya admin bank terpotong",d.adminBank],["Dana bersih",d.bersih],
  ["Operasional Yayasan (maks 10%)",d.yayasan],["Platform SAPA Sesama (5%)",d.platform],["Sisa dana bersih yang boleh dicairkan",d.boleh],
  ["Total sudah dicairkan",d.dicairkan],["Sisa belum dicairkan",d.sisa],[],
  ["Tahap","Tanggal","Pos tujuan","Keperluan","Nominal","Admin bank transfer","Sisa setelah tahap"]];
  d.tahap.forEach((p,i)=>{ sisa-=(p.nominal||0)+(p.admin_bank_transfer||0);
    const tanggal=p.tanggal_cair||p.dibuat;
    baris.push([i+1,tanggal?new Date(tanggal).toLocaleDateString("id-ID"):"",p.pos||"",p.keperluan||"",p.nominal||0,p.admin_bank_transfer||0,sisa]);
    (Array.isArray(p.rincian_pos)?p.rincian_pos:[]).forEach(r=>{
      baris.push(["","","  "+r[0],"",r[1]||0,"",""]);
      (r[2]||[]).forEach(s=>baris.push(["","","    "+s[0],"",s[1]||0,"",""]));
    }); });
  const isi="\ufeff"+baris.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(";")).join("\n");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([isi],{type:"text/csv;charset=utf-8"}));
  a.download="Laporan-Pencairan-"+(c.slug||c.id)+".csv"; a.click(); URL.revokeObjectURL(a.href);
}
async function catatPencairanManual(){
  const campaignId=Number(document.getElementById("pcCampaign").value);
  const rincianPos=bacaPosPencairan();
  const nominal=rincianPos.reduce((a,r)=>a+r[1],0);
  const keperluan=document.getElementById("pcKeperluan").value.trim();
  const pos=rincianPos.length===1?rincianPos[0][0]:rincianPos.map(r=>r[0]).join(", ");
  const tanggalCair=document.getElementById("pcTanggal").value||null;
  const adminTransfer=Number(document.getElementById("pcAdminTransfer").value||0);
  if(!campaignId||!nominal||!keperluan){ alert("Pilih campaign, isi nominal per pos dan keperluan."); return; }
  const c=daftarCampaign.find(x=>x.id===campaignId);
  const bersih=Math.max(0,(c.terkumpul||0)-(c.iklan_terpakai||0)-(c.admin_bank_terpotong||0));
  const sisa=bersih-Math.round(bersih*0.10)-Math.round(bersih*0.05)-(c.dicairkan||0);
  if(nominal+adminTransfer>sisa){ alert("Nominal + admin transfer melebihi sisa dana bersih ("+rupiah(sisa)+")."); return; }
  const {error}=await sb.from("pencairan").insert({campaign_id:campaignId,email:"admin.sapasesama@gmail.com",nominal,keperluan,pos,rincian_pos:rincianPos,tanggal_cair:tanggalCair,admin_bank_transfer:adminTransfer,status:"disetujui"});
  if(error){ alert("Gagal. Coba lagi, atau hubungi Founder bila masih gagal."); return; }
  await sb.from("campaigns").update({dicairkan:(c.dicairkan||0)+nominal+adminTransfer}).eq("id",campaignId);
  const tglCair=(tanggalCair?new Date(tanggalCair+"T00:00:00"):new Date()).toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
  await sb.from("reports").insert({judul:(window.kataKabar&&window.kataKabar.kabar_cair_judul)||"Bantuanmu Sudah Tersalurkan 😊",kategori:"Laporan Penyaluran",
    tanggal:new Date().toLocaleDateString("id-ID",{month:"short",year:"numeric"}),
    ringkasan:((window.kataKabar&&window.kataKabar.kabar_cair_isi)||"Halo Sahabat SAPA 😊 Bantuanmu untuk campaign ini sudah tersalurkan ke Rek penerima manfaat pada {tanggal}. Terima kasih sudah menjadi bagian dari kebaikan ini. Semoga kebaikannya berlipat ganda Aamiin. Mari Peduli, Mari Berbagi! Dari Kita untuk Sesama!").replace("{tanggal}",tglCair),
    campaign_id:campaignId});
  alert("Pencairan tercatat dan realisasi tahapnya terbit di halaman campaign.");
  await muatCampaign(); await muatPencairan(); await muatLaporan();
}

let semuaPencairan=[];
async function muatPencairan(){
  const el=document.getElementById("listPencairan"); if(!el) return;
  const {data,error}=await sb.from("pencairan").select("*").order("id",{ascending:false});
  if(error){ el.innerHTML="Belum bisa dimuat: "+"terjadi kesalahan"; return; }
  semuaPencairan=data||[];
  gambarPencairan();
  muatKwitansi();
}
async function muatKwitansi(){
  const el=document.getElementById("listKwitansi"); if(!el) return;
  const {data,error}=await sb.from("kwitansi_pencairan").select("*").order("id",{ascending:false});
  if(error){ el.innerHTML="Belum bisa dimuat: "+"terjadi kesalahan"; return; }
  if(!data||!data.length){ el.innerHTML="Belum ada laporan kwitansi."; return; }
  el.innerHTML=data.slice(0,30).map(k=>{ const c=daftarCampaign.find(x=>x.id===k.campaign_id);
    const label=k.status==="disetujui"?"Disetujui":k.status==="ditolak"?"Ditolak":"Menunggu pemeriksaan";
    return `<div style="border:1px solid #dbe7ee;border-radius:12px;padding:12px;margin-bottom:10px">
    <b>${c?c.judul:"Campaign #"+k.campaign_id}</b> <span style="color:#5a7182">(${label})</span><br>
    <span style="font-size:13px;color:#5a7182">${k.pos} · ${k.email}${k.dibuat?" · "+new Date(k.dibuat).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}):""}</span>
    <div style="display:flex;gap:12px;align-items:flex-start;margin-top:10px;flex-wrap:wrap">
      <a ${atributBerkas(k.foto)} target="_blank" rel="noopener"><img src="${String(k.foto||"").startsWith("pribadi:")?"":k.foto}" alt="Foto kwitansi" style="width:140px;height:140px;object-fit:cover;border-radius:10px;background:#eef4f7"></a>
      <div style="flex:1;min-width:220px;font-size:13.5px">
        <span>${String(k.deskripsi||"Tanpa deskripsi.").replace(/</g,"&lt;")}</span><br>
        <span style="color:#5a7182">Link campaign: sapasesama.github.io/${c?(c.slug||c.id):k.campaign_id}</span>
        ${k.status==="ditolak"&&k.catatan_admin?`<br><span style="color:#9c1f1f"><b>Alasan penolakan:</b> ${String(k.catatan_admin).replace(/</g,"&lt;")}</span>`:""}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
          <a class="btn btn-abu" ${atributBerkas(k.foto)} download target="_blank" rel="noopener">Unduh Kwitansi</a>
          ${k.status==="menunggu"?`<button class="btn" onclick="setujuiKwitansi(${k.id})">Setujui Kwitansi</button>
          <button class="btn btn-abu" onclick="tolakKwitansi(${k.id})">Tolak Kwitansi</button>`:""}
        </div>
      </div>
    </div>
  </div>`;}).join("");
  selesaikanBerkasPribadi(el);
}
async function setujuiKwitansi(id){
  if(!confirm("Setujui laporan kwitansi ini? Pastikan penggalang dana sudah memperbarui Kabar Terbaru galang dananya.")) return;
  const {error}=await sb.from("kwitansi_pencairan").update({status:"disetujui",catatan_admin:null}).eq("id",id);
  if(error){ alert("Gagal menyetujui kwitansi. Coba lagi."); return; }
  muatKwitansi();
}
async function tolakKwitansi(id){
  const alasan=prompt("Tulis alasan penolakan kwitansi untuk dikirimkan ke penggalang dana:");
  if(alasan===null) return;
  if(!alasan.trim()){ alert("Alasan penolakan wajib ditulis."); return; }
  const {data:k}=await sb.from("kwitansi_pencairan").select("campaign_id,email,pos").eq("id",id).single();
  const {error}=await sb.from("kwitansi_pencairan").update({status:"ditolak",catatan_admin:alasan.trim()}).eq("id",id);
  if(error){ alert("Gagal menolak kwitansi. Coba lagi."); return; }
  muatKwitansi();
  if(k){
    const c=daftarCampaign.find(x=>x.id===k.campaign_id);
    await notifikasiDariCampaign(k.campaign_id,"Laporan Kwitansi Perlu Diperbaiki — SAPA Sesama",
      "Laporan kwitansi"+(k.pos?" pos "+k.pos:"")+" pada galang dana \""+(c?c.judul:"")+"\" belum bisa kami setujui.\n\nAlasan: "+alasan.trim()+"\n\nMohon perbaiki dan kirim ulang laporan kwitansinya dari akunmu pada menu Galang Dana Saya.");
  }
}
function gambarPencairan(){
  const el=document.getElementById("listPencairan"); if(!el) return;
  const kata=(document.getElementById("cariPencairan").value||"").trim().toLowerCase();
  let data=semuaPencairan;
  if(kata) data=data.filter(p=>{ const c=daftarCampaign.find(x=>x.id===p.campaign_id);
    return (((c&&c.judul)||"")+" #"+((c&&c.slug)||p.campaign_id)+" "+(p.email||"")+" "+(p.keperluan||"")).toLowerCase().includes(kata); });
  if(!data.length){ el.innerHTML=kata?"Tidak ditemukan. Coba kata kunci lain.":"Belum ada pengajuan pencairan."; return; }
  el.innerHTML=data.slice(0,20).map(p=>{ const c=daftarCampaign.find(x=>x.id===p.campaign_id);
    const bersih=c?Math.max(0,(c.terkumpul||0)-(c.iklan_terpakai||0)-(c.admin_bank_terpotong||0)):0;
    const sisa=c?bersih-Math.round(bersih*0.10)-Math.round(bersih*0.05)-(c.dicairkan||0):0;
    return `<div style="border:1px solid #dbe7ee;border-radius:12px;padding:12px;margin-bottom:10px">
    <b>${c?c.judul:"Campaign #"+p.campaign_id}</b> <span style="color:#5a7182">(${p.status})</span><br>
    <span style="font-size:13px;color:#5a7182">${p.email} · ${rupiah(p.nominal)}</span>
    <p style="font-size:13.5px;margin:8px 0">${p.keperluan}</p>
    <details style="margin:8px 0"><summary style="cursor:pointer;font-weight:700;color:#0a5a84">Lihat detail pengajuan</summary>
    <div style="font-size:13.5px;margin-top:8px;line-height:1.6;display:grid;gap:8px">
      <span>Link campaign: sapasesama.github.io/${c?(c.slug||c.id):p.campaign_id}<br>
      Penerima manfaat: ${(c&&c.nama_penerima)||"-"} · Penggalang: ${(c&&c.penggalang)||"-"}<br>
      Terkumpul: ${c?rupiah(c.terkumpul):"-"} · Sudah dicairkan: ${c?rupiah(c.dicairkan||0):"-"} · Sisa dana bersih: <b>${rupiah(Math.max(0,sisa))}</b></span>
      ${p.status==="menunggu"&&punyaJobdesk("keuangan")?`
      <span><b>Nominal per pos</b> (mengikuti jenis campaign; sub rincian dapat diganti namanya sesuai kwitansi)</span>
      <div id="editCairDaftarPos${p.id}" style="display:grid;gap:8px">${gambarPosEditCair(p,c)}</div>
      <span>Total nominal: <b id="editCairTotal${p.id}">${rupiah(p.nominal)}</b></span>
      <label>Keperluan<input id="editCairKeperluan${p.id}" value="${(p.keperluan||"").replace(/"/g,"&quot;")}" style="width:100%;padding:10px;border:1px solid #cfdde6;border-radius:9px"></label>
      <label>Tanggal pencairan<input id="editCairTanggal${p.id}" type="date" value="${p.tanggal_cair||""}" style="width:100%;padding:10px;border:1px solid #cfdde6;border-radius:9px"></label>
      <label>Biaya admin bank transfer (Rp)<input id="editCairAdmin${p.id}" type="number" min="0" value="${p.admin_bank_transfer||0}" style="width:100%;padding:10px;border:1px solid #cfdde6;border-radius:9px"></label>`
      :`<span>Pos tujuan: <b>${p.pos||"-"}</b> · Nominal: <b>${rupiah(p.nominal)}</b>${p.tanggal_cair?" · Tanggal pencairan: "+new Date(p.tanggal_cair).toLocaleDateString("id-ID"):""}${p.admin_bank_transfer?" · Admin bank transfer: "+rupiah(p.admin_bank_transfer):""}</span>
      ${(Array.isArray(p.rincian_pos)?p.rincian_pos:[]).map(r=>`<span><b>${r[0]}</b>: ${rupiah(r[1])}${(r[2]||[]).map(s=>"<br>&nbsp;&nbsp;· "+String(s[0]).replace(/</g,"&lt;")+": "+rupiah(s[1])).join("")}</span>`).join("")}
      ${p.status==="menunggu"?"<span style='color:#5a7182'>Isi pengajuan hanya dapat diubah admin kontrol penuh dan admin keuangan. Admin bidang lain dapat menyetujui atau menolak.</span>":""}` }
      ${p.status==="menunggu"&&punyaJobdesk("keuangan")?`<button type="button" class="btn" onclick="simpanEditPencairan(${p.id})">Edit &amp; Simpan Pengajuan</button>`:""}
    </div></details>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
    ${p.status==="menunggu"?`<button class="btn" onclick="setujuiPencairan(${p.id})">Setujui & Cairkan</button>
      <button class="btn btn-abu" onclick="tolakPencairan(${p.id})">Tolak</button>`:""}
    ${p.status==="disetujui"?`<button class="btn btn-abu" onclick="unduhSlipPencairan(${p.id})">Unduh Slip Pencairan</button>`:""}
    </div>
  </div>`;}).join("");
}
function gambarPosEditCair(p,c){
  if(!c) return "";
  const nominal={}; (Array.isArray(c.rincian)?c.rincian:[]).forEach(r=>{ nominal[r[0]]=Number(r[1])||0; });
  const terisi={}; (Array.isArray(p.rincian_pos)?p.rincian_pos:[]).forEach(r=>{ terisi[r[0]]=r[2]||[]; });
  if(!Object.keys(terisi).length&&p.pos&&nominal[p.pos]) terisi[p.pos]=[["",p.nominal||0]];
  return posUntukCampaign(c).map(nama=>{
    const sub=terisi[nama]&&terisi[nama].length?terisi[nama]:(nominal[nama]?[["",0]]:[]);
    return `<div style="border:1px solid #e3edf3;border-radius:10px;padding:10px 12px">
      <span style="font-size:14px"><b>${nama}</b><br><small style="color:#5a7182">rencana ${rupiah(nominal[nama]||0)}${nominal[nama]?"":" (Rp0, tidak bisa dicairkan)"}</small></span>
      <div data-edit-sub-pos="${nama}" style="display:grid;gap:6px;margin-top:8px">${sub.map(s=>`<div style="display:grid;grid-template-columns:1fr 160px auto;gap:8px;align-items:center"><input placeholder="Nama sub rincian" value="${String(s[0]||"").replace(/"/g,"&quot;")}" style="padding:9px;border:1px solid #cfdde6;border-radius:9px"><input type="number" min="0" value="${Number(s[1])||0}" oninput="hitungTotalEditCair(${p.id})" style="padding:9px;border:1px solid #cfdde6;border-radius:9px"><button type="button" class="btn btn-abu" style="padding:7px 10px" onclick="this.parentElement.remove();hitungTotalEditCair(${p.id})">Hapus</button></div>`).join("")}</div>
      ${nominal[nama]?`<button type="button" class="btn btn-abu" style="margin-top:8px;padding:7px 12px" onclick="tambahSubEditCair(this,${p.id})">+ Tambah Sub Rincian</button>`:""}
    </div>`;
  }).join("");
}
function tambahSubEditCair(tombol,id){
  const wadah=tombol.previousElementSibling; if(!wadah) return;
  const baris=document.createElement("div");
  baris.style.cssText="display:grid;grid-template-columns:1fr 160px auto;gap:8px;align-items:center";
  baris.innerHTML=`<input placeholder="Nama sub rincian" style="padding:9px;border:1px solid #cfdde6;border-radius:9px">
    <input type="number" min="0" value="0" oninput="hitungTotalEditCair(${id})" style="padding:9px;border:1px solid #cfdde6;border-radius:9px">
    <button type="button" class="btn btn-abu" style="padding:7px 10px" onclick="this.parentElement.remove();hitungTotalEditCair(${id})">Hapus</button>`;
  wadah.appendChild(baris); baris.querySelector("input").focus();
}
function bacaPosEditCair(id){
  return [...document.querySelectorAll("#editCairDaftarPos"+id+" [data-edit-sub-pos]")].map(wadah=>{
    const sub=[...wadah.children].map(baris=>{
      const isi=baris.querySelectorAll("input");
      return [isi[0].value.trim(),Number(isi[1].value||0)];
    }).filter(r=>r[1]>0);
    return [wadah.dataset.editSubPos,sub.reduce((x,r)=>x+r[1],0),sub];
  }).filter(r=>r[1]>0);
}
function hitungTotalEditCair(id){
  const total=bacaPosEditCair(id).reduce((x,r)=>x+r[1],0);
  const el=document.getElementById("editCairTotal"+id); if(el) el.textContent=rupiah(total);
  return total;
}
async function simpanEditPencairan(id){
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  const rincianPos=bacaPosEditCair(id);
  const nominal=rincianPos.reduce((x,r)=>x+r[1],0);
  const lama=semuaPencairan.find(p=>p.id===id);
  if(lama && nominal!==lama.nominal){
    const c=daftarCampaign.find(x=>x.id===lama.campaign_id);
    const bersih=c?Math.max(0,(c.terkumpul||0)-(c.iklan_terpakai||0)-(c.admin_bank_terpotong||0)):0;
    const sisa=c?Math.max(0,bersih-Math.round(bersih*0.10)-Math.round(bersih*0.05)-(c.dicairkan||0)):0;
    const catatan=prompt("Nominal diubah dari "+rupiah(lama.nominal)+" menjadi "+rupiah(nominal)+". Sisa dana bersih yang tersedia: "+rupiah(sisa)+".\n\nTuliskan informasi untuk penggalang (tampil di akunnya), misalnya dana sebenarnya tidak cukup dan sisa dananya sekian:",
      "Dana yang tersedia sebenarnya tidak cukup untuk nominal yang diajukan. Sisa dana bersih saat ini "+rupiah(sisa)+", sehingga nominal pencairan disesuaikan menjadi "+rupiah(nominal)+".");
    if(catatan===null) return;
    if(catatan.trim()){
      const {data:pj}=await sb.from("pengajuan").select("id,catatan_admin").eq("campaign_id",lama.campaign_id).maybeSingle();
      if(pj) await sb.from("pengajuan").update({catatan_admin:((pj.catatan_admin?pj.catatan_admin+"\n":"")+catatan.trim())}).eq("id",pj.id);
    }
  }
  const keperluan=document.getElementById("editCairKeperluan"+id).value.trim();
  const pos=rincianPos.length===1?rincianPos[0][0]:rincianPos.map(r=>r[0]).join(", ");
  const adminTransfer=Number(document.getElementById("editCairAdmin"+id).value||0);
  const tanggalCair=document.getElementById("editCairTanggal"+id).value||null;
  if(!nominal||nominal<=0){ alert("Nominal harus lebih dari Rp0."); return; }
  if(!keperluan){ alert("Keperluan wajib diisi."); return; }
  const {error}=await sb.from("pencairan").update({nominal:nominal,keperluan:keperluan,pos:pos,rincian_pos:rincianPos,tanggal_cair:tanggalCair,admin_bank_transfer:adminTransfer}).eq("id",id);
  if(error){ alert("Gagal menyimpan. Coba lagi."); return; }
  alert("Perubahan pengajuan pencairan tersimpan.");
  await muatPencairan();
  if(lama&&nominal!==lama.nominal){
    const c=daftarCampaign.find(x=>x.id===lama.campaign_id);
    await notifikasiDariCampaign(lama.campaign_id,"Penyesuaian Nominal Pencairan — SAPA Sesama",
      "Nominal pengajuan pencairan galang dana \""+(c?c.judul:"")+"\" disesuaikan dari "+rupiah(lama.nominal)+" menjadi "+rupiah(nominal)+". Catatan penyesuaiannya tampil di akunmu pada menu Galang Dana Saya.");
  }
}
async function setujuiPencairan(id){
  const {data:p}=await sb.from("pencairan").select("*").eq("id",id).single(); if(!p) return;
  const c=daftarCampaign.find(x=>x.id===p.campaign_id);
  const bersih=Math.max(0,(c.terkumpul||0)-(c.iklan_terpakai||0)-(c.admin_bank_terpotong||0));
  const sisa=bersih-Math.round(bersih*0.10)-Math.round(bersih*0.05)-(c.dicairkan||0);
  if(p.nominal+(p.admin_bank_transfer||0)>sisa){ alert("Nominal + admin transfer melebihi sisa dana bersih ("+rupiah(sisa)+"). Pencairan tidak bisa disetujui."); return; }
  await sb.from("campaigns").update({dicairkan:(c.dicairkan||0)+p.nominal+(p.admin_bank_transfer||0)}).eq("id",p.campaign_id);
  await sb.from("pencairan").update({status:"disetujui",tanggal_cair:p.tanggal_cair||new Date().toISOString().slice(0,10)}).eq("id",id);
  const tglCair=(p.tanggal_cair?new Date(p.tanggal_cair+"T00:00:00"):new Date()).toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"});
  await sb.from("reports").insert({judul:(window.kataKabar&&window.kataKabar.kabar_cair_judul)||"Bantuanmu Sudah Tersalurkan 😊",kategori:"Laporan Penyaluran",
    tanggal:new Date().toLocaleDateString("id-ID",{month:"short",year:"numeric"}),
    ringkasan:((window.kataKabar&&window.kataKabar.kabar_cair_isi)||"Halo Sahabat SAPA 😊 Bantuanmu untuk campaign ini sudah tersalurkan ke Rek penerima manfaat pada {tanggal}. Terima kasih sudah menjadi bagian dari kebaikan ini. Semoga kebaikannya berlipat ganda Aamiin. Mari Peduli, Mari Berbagi! Dari Kita untuk Sesama!").replace("{tanggal}",tglCair),
    campaign_id:p.campaign_id});
  alert("Pencairan disetujui, dana tercatat dicairkan, dan laporan penyaluran diterbitkan di halaman campaign.");
  await muatCampaign(); await muatPencairan(); await muatLaporan();
}
async function tolakPencairan(id){
  const alasan=prompt("Tulis alasan penolakan pencairan untuk dikirimkan ke penggalang dana:");
  if(alasan===null) return;
  if(!alasan.trim()){ alert("Alasan penolakan wajib ditulis."); return; }
  const {data:p}=await sb.from("pencairan").select("campaign_id,email,nominal").eq("id",id).single();
  const {error}=await sb.from("pencairan").update({status:"ditolak",catatan_admin:alasan.trim()}).eq("id",id);
  if(error){ alert("Gagal menolak pencairan. Coba lagi."); return; }
  muatPencairan();
  if(p){
    const c=daftarCampaign.find(x=>x.id===p.campaign_id);
    await notifikasiDariCampaign(p.campaign_id,"Pengajuan Pencairan Ditolak — SAPA Sesama",
      "Pengajuan pencairan sebesar "+rupiah(p.nominal)+" pada galang dana \""+(c?c.judul:"")+"\" belum bisa kami setujui.\n\nAlasan: "+alasan.trim()+"\n\nAlasan ini juga tampil di akunmu pada menu Galang Dana Saya.");
  }
}

let DONASI_SEMUA = [];