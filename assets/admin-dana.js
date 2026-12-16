async function muatDonasi(){
  const { data, error } = await bacaRpcAdmin("donasi_admin_lengkap",{},()=>
    sb.from("donations").select("*, campaigns(judul,slug,nama_penerima,alamat_penerima,wilayah_tampil)").order("id",{ascending:false}).limit(1000));
  if (error){ const el=document.getElementById("listDonasi"); if(el) el.textContent="Daftar donasi belum bisa dimuat. Muat ulang halaman."; return; }
  DONASI_SEMUA = data || [];
  const sel = document.getElementById("saringDonasiCampaign");
  const terpilih = sel.value;
  const perCampaign = {};
  daftarCampaign.forEach(c=>{ perCampaign[c.id] = c.judul + (c.slug ? "  ·  #"+c.slug : ""); });
  DONASI_SEMUA.forEach(d=>{ if(d.campaign_id && !perCampaign[d.campaign_id]) perCampaign[d.campaign_id] = (d.campaigns?.judul || ("Campaign "+d.campaign_id)) + (d.campaigns?.slug ? "  ·  #"+d.campaigns.slug : ""); });
  sel.innerHTML = '<option value="">Semua campaign</option>' + Object.entries(perCampaign)
    .sort((a,b)=>a[1].localeCompare(b[1]))
    .map(([id,judul])=>`<option value="${esc(id)}">${esc(judul)}</option>`).join("");
  sel.value = terpilih;
  gambarDonasi();
}
function donasiTersaring(){
  const id = document.getElementById("saringDonasiCampaign").value;
  const kata = (document.getElementById("cariDonasi").value||"").trim().toLowerCase();
  let data = id ? DONASI_SEMUA.filter(d=>String(d.campaign_id)===id) : DONASI_SEMUA;
  if(kata) data = data.filter(d=>(((d.nama_tampil||"")+" "+((d.campaigns&&d.campaigns.judul)||"")+" #"+((d.campaigns&&d.campaigns.slug)||"")+" "+(d.order_id||"")).toLowerCase().includes(kata)));
  return data;
}
function potonganMidtrans(d){
  if (d.status!=="sukses") return 0;
  if (d.potongan_midtrans!==null && d.potongan_midtrans!==undefined) return Number(d.potongan_midtrans||0);
  const j = Number(d.jumlah||0), m = String(d.metode||"").toLowerCase();
  if (m.includes("qris")) return Math.round(j*0.007);
  if (m.includes("gopay")||m.includes("ovo")||m.includes("dana")||m.includes("shopeepay")||m.includes("linkaja")) return Math.round(j*0.02);
  if (m.includes("bank_transfer")||m.includes("echannel")||m.includes("permata")||m.includes("bca")||m.includes("bni")||m.includes("bri")||m.includes("mandiri")||m.includes("cimb")) return 4000;
  if (m.includes("credit_card")||m.includes("kartu")) return Math.round(j*0.029)+2000;
  if (m.includes("cstore")||m.includes("indomaret")||m.includes("alfamart")) return 5000;
  return 0;
}
function gambarDonasi(){
  const data = donasiTersaring();
  const sukses = data.filter(d=>d.status==="sukses");
  const total = sukses.reduce((a,d)=>a+Number(d.jumlah||0),0);
  const potongan = sukses.reduce((a,d)=>a+potonganMidtrans(d),0);
  document.getElementById("ringkasDonasi").textContent =
    sukses.length + " donasi sukses · kotor " + rupiah(total) + " · potongan " + rupiah(potongan) + " · bersih " + rupiah(total-potongan) + (data.length>sukses.length ? " · " + (data.length-sukses.length) + " belum sukses" : "");
  document.getElementById("listDonasi").innerHTML = data.length ? `<table><tr><th>Waktu</th><th>Nama Tampil</th><th>Campaign</th><th>Jumlah</th><th>Potongan</th><th>Bersih</th><th>Status</th><th>Metode</th><th></th></tr>${
    data.map(d=>{ const p=potonganMidtrans(d); return `<tr><td>${new Date(d.dibuat_pada).toLocaleString("id-ID")}</td><td>${esc(d.nama_tampil)}</td><td>${esc(d.campaigns?.judul||"—")}</td><td>${rupiah(d.jumlah)}</td><td>${p?rupiah(p):"—"}</td><td>${d.status==="sukses"?rupiah(d.jumlah-p):"—"}</td><td>${esc(d.status)}</td><td>${esc(d.metode||"—")}</td><td>${d.status==="pending"?`<button class="btn btn-kecil" onclick="cekStatusDonasi(${Number(d.id)||0})">Cek Status</button> <button class="btn btn-merah btn-kecil" onclick="tandaiGagalDonasi(${Number(d.id)||0})">Tandai Gagal</button>`:""}</td></tr>`; }).join("")}</table>` : "Belum ada donasi tercatat.";
}
async function cekStatusDonasi(id){
  if(!wajibJobdesk(["keuangan"],"memeriksa status donasi")) return;
  const d = DONASI_SEMUA.find(x=>x.id===id);
  if (!d) return;
  if(!mulaiAksi("donasi-"+id)){ alert("Status donasi ini sedang diperiksa. Tunggu sampai selesai."); return; }
  try{
  const { data, error } = await sb.functions.invoke("midtrans-status", { body:{ order_id:d.order_id } });
  if (error || !data || data.error) { alert("Belum bisa memeriksa status ke Midtrans. Coba lagi nanti."); return; }
  if (data.status==="sukses") alert("Donasi ini SUKSES di Midtrans dan sudah tercatat masuk.");
  else if (data.status==="kedaluwarsa") alert("Donasi ini KEDALUWARSA di Midtrans (tidak dibayar sampai batas waktu). Statusnya sudah diperbarui.");
  else if (data.status==="gagal") alert("Donasi ini GAGAL/dibatalkan di Midtrans. Statusnya sudah diperbarui.");
  else alert("Donasi ini masih MENUNGGU pembayaran di Midtrans.");
  await muatDonasi(); await muatCampaign();
  } finally{ selesaiAksi("donasi-"+id); }
}
async function tandaiGagalDonasi(id){
  if(!wajibJobdesk(["keuangan"],"menandai donasi gagal")) return;
  if (!confirm("Tandai donasi pending ini sebagai gagal? Hanya lakukan bila sudah dipastikan tidak dibayar.")) return;
  if(!mulaiAksi("donasi-"+id)){ alert("Donasi ini sedang diproses. Tunggu sampai selesai."); return; }
  try{
    const { data, error } = await sb.from("donations").update({status:"gagal"}).eq("id",id).eq("status","pending").select("id");
    if (error) { alert("Gagal mengubah status. Coba lagi."); return; }
    if (!data||!data.length) { alert("Donasi ini sudah tidak pending (mungkin baru sukses/gagal). Daftar dimuat ulang."); }
    await muatDonasi();
  } finally{ selesaiAksi("donasi-"+id); }
}
function unduhDonasiCSV(){
  const data = donasiTersaring();
  const baris = [["Waktu","Nama Tampil","Campaign","Jumlah Kotor","Potongan Pembayaran","Donasi Bersih","Status","Metode","Doa / Pesan","Order ID"]];
  data.forEach(d=>{ const p=potonganMidtrans(d); baris.push([new Date(d.dibuat_pada).toLocaleString("id-ID"), d.nama_tampil||"", d.campaigns?.judul||"", d.jumlah, p, d.status==="sukses"?d.jumlah-p:"", d.status, d.metode||"", d.pesan||"", d.order_id||""]); });
  const csv = baris.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff"+csv], {type:"text/csv;charset=utf-8"}));
  a.download = "donasi-sapa-sesama.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}
function cetakDonasi(){
  const data = donasiTersaring();
  const sukses = data.filter(d=>d.status==="sukses");
  const total = sukses.reduce((a,d)=>a+Number(d.jumlah||0),0);
  const potongan = sukses.reduce((a,d)=>a+potonganMidtrans(d),0);
  const judulCampaign = data.length && document.getElementById("saringDonasiCampaign").value
    ? (data[0].campaigns?.judul || "") : "Semua Campaign";
  const w = window.open("", "_blank");
  if(!w){ alert("Jendela cetak diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi."); return; }
  w.document.write(`<html><head><title>Data Donasi — SAPA Sesama</title><style>
    body{font-family:Arial,sans-serif;color:#14303f;padding:28px}
    h1{font-size:19px;margin:0 0 4px} p{margin:2px 0;color:#3c4f5e;font-size:13px}
    table{width:100%;border-collapse:collapse;margin-top:16px;font-size:12.5px}
    th,td{border:1px solid #cfe0ea;padding:7px 9px;text-align:left}
    th{background:#eef6fa} td.angka,th.angka{text-align:right}
    tfoot td{font-weight:bold;background:#eef6fa}
    </style></head><body>
    <h1>Data Donasi SAPA Sesama</h1>
    <p><b>Campaign:</b> ${esc(judulCampaign)}</p>
    ${data.length && data[0].campaigns?.slug ? `<p><b>Link campaign:</b> sapasesama.github.io/${esc(data[0].campaigns.slug)}</p>` : ""}
    ${data.length && data[0].campaigns?.nama_penerima ? `<p><b>Penerima manfaat:</b> ${esc(data[0].campaigns.nama_penerima)}</p>` : ""}
    ${data.length && (data[0].campaigns?.alamat_penerima || data[0].campaigns?.wilayah_tampil) ? `<p><b>Alamat:</b> ${esc(data[0].campaigns.alamat_penerima || data[0].campaigns.wilayah_tampil)}</p>` : ""}
    <p>Dicetak ${new Date().toLocaleString("id-ID")} · ${sukses.length} donasi sukses</p>
    <table><tr><th>No</th><th>Waktu</th><th>Nama Tampil</th><th class="angka">Jumlah</th><th class="angka">Potongan</th><th class="angka">Bersih</th><th>Status</th><th>Metode</th></tr>
    ${data.map((d,i)=>{ const p=potonganMidtrans(d); return `<tr><td>${i+1}</td><td>${new Date(d.dibuat_pada).toLocaleString("id-ID")}</td><td>${esc(d.nama_tampil)}</td><td class="angka">${rupiah(d.jumlah)}</td><td class="angka">${p?rupiah(p):"—"}</td><td class="angka">${d.status==="sukses"?rupiah(d.jumlah-p):"—"}</td><td>${esc(d.status)}</td><td>${esc(d.metode||"—")}</td></tr>`; }).join("")}
    <tfoot><tr><td colspan="3">Total donasi sukses</td><td class="angka">${rupiah(total)}</td><td class="angka">${rupiah(potongan)}</td><td class="angka">${rupiah(total-potongan)}</td><td colspan="2"></td></tr></tfoot>
    </table></body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

/* ---------- Laporan ---------- */
let semuaKabar=[];
function pilihCampaignKabar(){
  const kata=document.getElementById("lCampaignCari").value.trim().toLowerCase();
  const wadah=document.getElementById("ringkasCampaignKabar");
  if(!kata){ document.getElementById("lCampaign").value=""; wadah.innerHTML="Kabar umum, tidak terkait campaign."; return; }
  const c=daftarCampaign.find(x=>(((x.nama_penerima||"")+" — "+x.judul+" #"+(x.slug||x.id)).toLowerCase()===kata))
       || daftarCampaign.find(x=>((x.nama_penerima||"")+" "+x.judul+" #"+(x.slug||x.id)).toLowerCase().includes(kata));
  if(!c){ document.getElementById("lCampaign").value=""; wadah.innerHTML="Campaign belum ditemukan, lanjutkan mengetik."; return; }
  document.getElementById("lCampaign").value=c.id;
  wadah.innerHTML="<b>"+esc(c.judul)+"</b> · Penggalang: "+esc(c.penggalang||"-")+" · Terkumpul "+rupiah(c.terkumpul||0)+" · Dicairkan "+rupiah(c.dicairkan||0);
}
function formatKabar(jenis){
  document.getElementById("lIsi").focus();
  document.execCommand(jenis==="**"?"bold":"italic");
}
function sisipFotoKabar(){ document.getElementById("lFotoSisipFile").click(); }
async function unggahFotoKabar(){
  if(!wajibJobdesk(["kabar","sapa"],"mengunggah foto kabar")) return;
  const status=document.getElementById("lFotoSisipStatus");
  status.textContent="Mengunggah...";
  try{
    const url=await unggahFoto("lFotoSisipFile");
    if(!url){ status.textContent="Pilih foto dulu."; return; }
    const ed=document.getElementById("lIsi"); ed.focus();
    if(!urlAman(url)){ status.textContent="Alamat foto tidak aman, foto tidak disisipkan."; return; }
    document.execCommand("insertHTML",false,'<img src="'+urlAman(url)+'" style="max-width:100%;border-radius:12px;margin:14px auto;display:block"><p><br></p>');
    status.textContent="Foto tersisip.";
  }catch(e){ status.textContent=e.message; }
  document.getElementById("lFotoSisipFile").value="";
}
function isiKabarKeTeks(){
  const N=String.fromCharCode(10);
  const klon=document.getElementById("lIsi").cloneNode(true);
  klon.querySelectorAll("img").forEach(img=>img.replaceWith(document.createTextNode(N+N+"[[foto:"+img.src+"]]"+N+N)));
  klon.querySelectorAll("b,strong").forEach(el=>el.replaceWith(document.createTextNode("**"+el.textContent+"**")));
  klon.querySelectorAll("i,em").forEach(el=>el.replaceWith(document.createTextNode("*"+el.textContent+"*")));
  klon.querySelectorAll("br").forEach(br=>br.replaceWith(document.createTextNode(N)));
  klon.querySelectorAll("p,div").forEach(el=>el.appendChild(document.createTextNode(N)));
  return klon.textContent.replace(/\n{3,}/g,N+N).trim();
}
function teksKeIsiKabar(teks){
  const ed=document.getElementById("lIsi");
  ed.innerHTML=esc(teks||"")
    .replace(/\[\[foto:((?:https?:\/\/|assets\/)[^\]\s&quot;]+)\]\]/g,'<img src="$1" style="max-width:100%;border-radius:12px;margin:14px auto;display:block">')
    .replace(/\*\*([^*]+)\*\*/g,"<b>$1</b>").replace(/\*([^*]+)\*/g,"<i>$1</i>")
    .split(/\n{2,}/).map(p=>"<p>"+p.replace(/\n/g,"<br>")+"</p>").join("");
}
function resetFormKabar(){
  ["lId","lCampaign","lCampaignCari","lJudul","lKategoriLainnya"].forEach(id=>document.getElementById(id).value="");
  document.getElementById("lKategori").value="Penyaluran Bantuan";
  document.getElementById("lKategoriLainnya").style.display="none";
  document.getElementById("lTanggal").value=new Date().toISOString().slice(0,10);
  document.getElementById("lIsi").innerHTML="";
  document.getElementById("lFotoFile").value="";
  document.getElementById("lFotoLama").innerHTML="";
  document.getElementById("ringkasCampaignKabar").innerHTML="Kabar umum, tidak terkait campaign.";
  document.getElementById("btnSimpanKabar").textContent="Terbitkan Kabar Terbaru";
  document.getElementById("btnBatalKabar").style.display="none";
  document.getElementById("lJudul").disabled=false;
  document.getElementById("lIsi").contentEditable="true";
}
async function muatLaporan(){
  const { data, error } = await sb.from("reports").select("id,judul,kategori,tanggal,foto,campaign_id,ringkasan").order("id",{ascending:false});
  if (error){ const el=document.getElementById("listLaporan"); if(el) el.textContent="Daftar kabar belum bisa dimuat. Muat ulang halaman."; return; }
  semuaKabar=data||[];
  if(!document.getElementById("lTanggal").value) document.getElementById("lTanggal").value=new Date().toISOString().slice(0,10);
  gambarDaftarKabar();
}
function gambarDaftarKabar(){
  const kata=(document.getElementById("cariKabar").value||"").trim().toLowerCase();
  const jenis=document.getElementById("saringJenisKabar").value;
  let data=semuaKabar;
  if(jenis) data=data.filter(r=>(r.kategori||"")===jenis);
  if(kata) data=data.filter(r=>{
    const c=daftarCampaign.find(x=>x.id===r.campaign_id);
    return ((r.judul||"")+" "+(c?c.judul+" "+(c.nama_penerima||""):"")).toLowerCase().includes(kata);
  });
  document.getElementById("listLaporan").innerHTML=data.length?data.slice(0,30).map(r=>{
    const c=daftarCampaign.find(x=>x.id===r.campaign_id);
    const otomatis=r.kategori==="Laporan Penyaluran";
    return `<div style="display:flex;gap:12px;border:1px solid ${otomatis?"#bfe6d2":"#dbe7ee"};background:${otomatis?"#eaf7f0":"#fff"};border-radius:12px;padding:12px;margin-bottom:10px">
      ${urlAman(String(r.foto||"").split("\n")[0])?`<img class="thumb" src="${urlAman(String(r.foto||"").split("\n")[0])}" alt="" style="width:72px;height:54px;object-fit:cover;border-radius:8px">`:""}
      <div style="flex:1"><b>${esc(r.judul)}</b> ${otomatis?'<span style="background:#1faa6b;color:#fff;border-radius:999px;padding:2px 9px;font-size:11px;font-weight:700">SAPA Sesama</span>':""}<br>
      <small style="color:#5a7182">${esc(otomatis?"Pemberitahuan otomatis":(r.kategori||""))} · ${esc(r.tanggal||"")}${c?" · "+esc(c.judul):" · Umum"}</small></div>
      <div style="display:flex;gap:6px;align-items:flex-start">
        <button class="btn btn-abu btn-kecil" onclick="editKabar(${Number(r.id)||0})">${otomatis?"Tambah Foto":"Edit"}</button>
        <button class="btn btn-merah btn-kecil" onclick="hapusLaporan(${Number(r.id)||0})">Hapus</button>
      </div></div>`;
  }).join(""):"Belum ada kabar terbaru.";
}
function editKabar(id){
  const r=semuaKabar.find(x=>x.id===id); if(!r) return;
  const otomatis=r.kategori==="Laporan Penyaluran";
  resetFormKabar();
  document.getElementById("lId").value=r.id;
  const c=daftarCampaign.find(x=>x.id===r.campaign_id);
  if(c){ document.getElementById("lCampaignCari").value=(c.nama_penerima?c.nama_penerima+" — ":"")+c.judul+" #"+(c.slug||c.id); pilihCampaignKabar(); }
  const baku=["Penyaluran Bantuan","Perkembangan Penerima Manfaat","Kegiatan Program","Pengumuman"];
  if(baku.includes(r.kategori)) document.getElementById("lKategori").value=r.kategori;
  else if(!otomatis){ document.getElementById("lKategori").value="Lainnya"; const lain=document.getElementById("lKategoriLainnya"); lain.style.display=""; lain.value=r.kategori||""; }
  document.getElementById("lJudul").value=r.judul||"";
  teksKeIsiKabar(r.ringkasan||"");
  if(r.foto) document.getElementById("lFotoLama").innerHTML="Foto dokumentasi saat ini: "+r.foto.split("\n").length+" foto. Unggah baru untuk menggantinya.";
  document.getElementById("btnSimpanKabar").textContent=otomatis?"Simpan Foto":"Simpan Perubahan";
  document.getElementById("btnBatalKabar").style.display="";
  if(otomatis){ document.getElementById("lJudul").disabled=true; document.getElementById("lIsi").contentEditable="false"; }
  document.getElementById("lCampaignCari").scrollIntoView({behavior:"smooth",block:"start"});
}
async function simpanLaporan(){
  if(!wajibJobdesk(["kabar","sapa"],"menyimpan kabar terbaru")) return;
  if(!confirm("Apakah perubahan data ini sudah benar?")) return;
  if(!mulaiAksi("simpanLaporan")){ alert("Kabar sedang disimpan. Tunggu sampai selesai."); return; }
  try{
    const id=document.getElementById("lId").value;
    const lama=id?semuaKabar.find(x=>x.id===Number(id)):null;
    const otomatis=lama&&lama.kategori==="Laporan Penyaluran";
    const berkas=Array.from(document.getElementById("lFotoFile").files||[]);
    let foto=lama?lama.foto:null;
    if(berkas.length){
      const urls=[];
      for(const f of berkas){
        const m=await mampatkanFoto(f);
        const nama=Date.now()+"-"+Math.random().toString(36).slice(2,7)+"-"+m.name.replace(/[^a-zA-Z0-9.]+/g,"-");
        const { error }=await sb.storage.from("media").upload(nama,m,{upsert:true});
        if(error) throw new Error("Unggah foto gagal: "+"terjadi kesalahan");
        urls.push(sb.storage.from("media").getPublicUrl(nama).data.publicUrl);
      }
      foto=urls.join("\n");
    }
    const tgl=document.getElementById("lTanggal").value;
    const tanggal=tgl?new Date(tgl+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}):new Date().toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
    const jenis=document.getElementById("lKategori").value;
    const data=otomatis?{foto}:{
      judul:document.getElementById("lJudul").value.trim(),
      kategori:jenis==="Lainnya"?(document.getElementById("lKategoriLainnya").value.trim()||"Lainnya"):jenis,
      tanggal, ringkasan:isiKabarKeTeks(), foto,
      campaign_id:document.getElementById("lCampaign").value||null
    };
    if(!otomatis&&!data.judul){ pesan("panelPesan","Judul kabar terbaru belum diisi.",false); return; }
    const { error }=id?await sb.from("reports").update(data).eq("id",id):await sb.from("reports").insert(data);
    if(error) throw new Error("terjadi kesalahan");
    pesan("panelPesan",id?"Kabar terbaru tersimpan.":"Kabar terbaru diterbitkan.");
    resetFormKabar(); await muatLaporan();
  }catch(e){ pesan("panelPesan", e.message, false); }
  finally{ selesaiAksi("simpanLaporan"); }
}
async function hapusLaporan(id){
  if(!wajibJobdesk(["kabar","sapa"],"menghapus kabar terbaru")) return;
  if (!confirm("Hapus kabar terbaru ini?")) return;
  if(!mulaiAksi("hapusLaporan-"+id)) return;
  try{
    const {data,error}=await sb.from("reports").delete().eq("id", id).select("id");
    if(error){ pesan("panelPesan","Kabar gagal dihapus. Coba lagi.",false); return; }
    if(!data||!data.length){ pesan("panelPesan","Kabar ini sudah tidak ada. Daftar dimuat ulang.",false); }
    else pesan("panelPesan","Kabar terbaru dihapus.");
    await muatLaporan();
  } finally{ selesaiAksi("hapusLaporan-"+id); }
}

/* ---------- Pengaturan ---------- */