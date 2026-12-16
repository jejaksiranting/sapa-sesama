// Kanal Admin sebagai halaman terpisah: akun saya, kinerja, notifikasi, instruksi, akun admin & peran.
let akunSaya=null;
function inisial(nama){ return String(nama||"?").trim().charAt(0).toUpperCase()||"?"; }
function fotoBulat(url,nama,ukuran){
  const u=ukuran||44;
  return urlAman(url)
    ? `<img src="${urlAman(url)}" alt="" style="width:${u}px;height:${u}px;border-radius:50%;object-fit:cover;flex:none">`
    : `<span style="display:inline-flex;width:${u}px;height:${u}px;border-radius:50%;background:#0a5a84;color:#fff;align-items:center;justify-content:center;font-weight:800;font-size:${Math.round(u*0.42)}px;flex:none">${esc(inisial(nama))}</span>`;
}
async function tampilPanel(){
  const {data:sesi,error:errSesi}=await sb.auth.getSession();
  if(errSesi){ pesan("loginPesan","Gagal memeriksa sesi masuk. Muat ulang halaman.",false); return; }
  if(!sesi.session) return;
  const email=sesi.session.user.email;
  const {data:peranData,error:errPeran}=await satuRpcAdmin("admin_peran_saya",{},async()=>{
    const r=await sb.from("admin_peran").select("*").eq("email",email).maybeSingle();
    return {data:r.data?[r.data]:null,error:r.error};
  });
  if(errPeran){ pesan("loginPesan","Gagal memeriksa hak admin. Periksa koneksi lalu coba lagi.",false); return; }
  if(!peranData){
    await sb.auth.signOut();
    pesan("loginPesan","Kanal Admin hanya untuk pengurus SAPA Sesama. Penggalang dana masuk melalui menu Akun di website.",false);
    return;
  }
  akunSaya=peranData;
  window.peranAdmin=peranData.peran; window.jabatanAdmin=peranData.jabatan; window.tingkatAdmin=peranData.tingkat;
  window.jobdeskAdmin=String(peranData.jobdesk||peranData.peran||"").split(",").map(s=>s.trim()).filter(Boolean);
  document.getElementById("layarLogin").classList.add("sembunyi");
  document.getElementById("layarPanel").classList.remove("sembunyi");
  document.getElementById("btnKeluar").classList.remove("sembunyi");
  document.getElementById("btnSandi").classList.remove("sembunyi");
  document.getElementById("namaSaya").textContent=(peranData.nama||peranData.id_pekerja||email)+" · "+(peranData.jabatan||"");
  gambarAkunSaya();
  const {data:campaigns,error:errCampaign}=await bacaRpcAdmin("campaign_admin_ringkas",{},()=>
    sb.from("campaigns").select("id,judul,slug,status,terkumpul,donatur,penggalang,tanggal_berakhir"));
  if(errCampaign) pesan("akunPesan","Daftar campaign gagal dimuat, sebagian angka kinerja mungkin tidak sesuai. Muat ulang halaman.",false);
  daftarCampaign=campaigns||[];
  await muatKanalAdmin();
  if((window.tingkatAdmin??4)<=2){ document.getElementById("tab-peran").classList.remove("sembunyi"); muatPeran(); }
}
function gambarAkunSaya(){
  const a=akunSaya; if(!a) return;
  const jobdesk=String(a.jobdesk||a.peran||"").split(",").map(j=>NAMA_JOBDESK[j.trim()]||j.trim()).join(", ");
  document.getElementById("kartuAkunSaya").innerHTML=`
    <div style="display:flex;gap:14px;align-items:center;border:1px solid #dbe7ee;border-radius:12px;padding:14px">
      ${fotoBulat(a.foto_profil,a.nama||a.id_pekerja,64)}
      <div>
        <div style="font-size:18px;font-weight:800;color:#0a5a84">${esc(a.nama||"Nama belum diisi")}</div>
        <div style="font-size:13.5px;color:#5a7182">${esc(a.jabatan||"-")}${a.id_pekerja?" · ID "+esc(a.id_pekerja):""} · ${esc(jobdesk)}</div>
        <div style="font-size:13px;color:#5a7182">${esc(String(a.email||"").endsWith("@staf.sapasesama.local")?"Masuk dengan ID pekerja":a.email)}</div>
      </div>
    </div>`;
  const kurang=[];
  if(!a.foto_profil) kurang.push("foto profil");
  if(!a.nama) kurang.push("nama lengkap");
  if(!a.nik) kurang.push("NIK");
  if(!a.whatsapp) kurang.push("nomor WhatsApp");
  if(!a.alamat) kurang.push("alamat");
  document.getElementById("peringatanAkun").innerHTML=kurang.length
    ? `<div class="pesan err" style="margin-top:12px">Data akunmu belum lengkap: ${esc(kurang.join(", "))}. Lengkapi di bawah ini supaya jelas siapa yang mengoperasikan panel.</div>` : "";
  document.getElementById("akunNama").value=a.nama||"";
  document.getElementById("akunNik").value=a.nik||"";
  document.getElementById("akunWa").value=a.whatsapp||"";
  document.getElementById("akunAlamat").value=a.alamat||"";
  document.getElementById("akunId").value=a.id_pekerja||"Belum ada ID pekerja";
  document.getElementById("akunJabatan").value=a.jabatan||"";
  document.getElementById("akunJobdesk").value=jobdesk;
}
function mampatkanFotoProfil(file){
  return new Promise((selesai,gagal)=>{
    const img=new Image();
    img.onload=()=>{
      const sisi=Math.min(img.width,img.height), ukuran=Math.min(512,sisi);
      const kanvas=document.createElement("canvas"); kanvas.width=ukuran; kanvas.height=ukuran;
      kanvas.getContext("2d").drawImage(img,(img.width-sisi)/2,(img.height-sisi)/2,sisi,sisi,0,0,ukuran,ukuran);
      let kualitas=0.85, hasil=kanvas.toDataURL("image/jpeg",kualitas);
      while(hasil.length>1024*1024&&kualitas>0.3){ kualitas-=0.1; hasil=kanvas.toDataURL("image/jpeg",kualitas); }
      selesai(hasil);
    };
    img.onerror=gagal;
    img.src=URL.createObjectURL(file);
  });
}
async function simpanAkunSaya(){
  if(!akunSaya) return pesan("akunPesan","Sesi masuk sudah berakhir. Masuk lagi dulu.",false);
  const nama=document.getElementById("akunNama").value.trim();
  const nik=document.getElementById("akunNik").value.trim();
  const whatsapp=document.getElementById("akunWa").value.trim();
  const alamat=document.getElementById("akunAlamat").value.trim();
  if(!nama) return pesan("akunPesan","Nama lengkap wajib diisi.",false);
  if(nik&&!/^\d{16}$/.test(nik)) return pesan("akunPesan","NIK harus 16 digit angka.",false);
  if(whatsapp&&!/^(\+?62|0)8\d{7,13}$/.test(whatsapp.replace(/[\s-]/g,""))) return pesan("akunPesan","Nomor WhatsApp belum benar. Pakai format 08xxxxxxxxxx.",false);
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  if(!mulaiAksi("simpanAkunSaya")){ pesan("akunPesan","Data akun sedang disimpan. Tunggu sampai selesai.",false); return; }
  try{ await simpanAkunSayaDalam(nama,nik,whatsapp,alamat); }
  finally{ selesaiAksi("simpanAkunSaya"); }
}
async function simpanAkunSayaDalam(nama,nik,whatsapp,alamat){
  let foto=akunSaya.foto_profil||null;
  const berkas=document.getElementById("akunFoto").files[0];
  if(berkas){
    try{
      const dataUrl=await mampatkanFotoProfil(berkas);
      const blob=await (await fetch(dataUrl)).blob();
      const namaBerkas="profil/"+Date.now()+"-"+Math.random().toString(36).slice(2,8)+".jpg";
      const {error:errUnggah}=await sb.storage.from("media").upload(namaBerkas,blob,{contentType:"image/jpeg"});
      if(errUnggah) return pesan("akunPesan","Foto gagal diunggah: "+errUnggah.message,false);
      foto=sb.storage.from("media").getPublicUrl(namaBerkas).data.publicUrl;
    }catch(e){ return pesan("akunPesan","Foto tidak bisa dibaca. Coba foto lain.",false); }
  }
  /* Hanya kolom identitas diri yang ditulis; jabatan/tingkat/jobdesk/peran
     tidak pernah ikut dari formulir ini (cegah eskalasi dari klien). */
  const {data:terubah,error}=await sb.from("admin_peran").update({nama,nik:nik||null,whatsapp:whatsapp||null,alamat:alamat||null,foto_profil:foto}).eq("email",akunSaya.email).select("email");
  if(error||!terubah||!terubah.length) return pesan("akunPesan","Gagal menyimpan. Muat ulang halaman lalu coba lagi.",false);
  Object.assign(akunSaya,{nama,nik,whatsapp,alamat,foto_profil:foto});
  gambarAkunSaya();
  document.getElementById("namaSaya").textContent=nama+" · "+(akunSaya.jabatan||"");
  pesan("akunPesan","Data akunmu tersimpan.");
  if((window.tingkatAdmin??4)<=2) muatPeran();
}
function bukaAkunAdmin(){
  if(!pimpinanSaja("membuka Akun Admin & Peran")) return;
  const el=document.getElementById("tab-peran");
  el.classList.remove("sembunyi");
  if(typeof muatPeran==="function") muatPeran();
  el.scrollIntoView({behavior:"smooth"});
}
sb.auth.getSession().then(({data,error})=>{
  if(error){ pesan("loginPesan","Gagal memeriksa sesi masuk. Muat ulang halaman.",false); return; }
  if(data.session) tampilPanel();
});
document.getElementById("btnKeluar").addEventListener("click",async()=>{
  await sb.auth.signOut(); location.reload();
});
