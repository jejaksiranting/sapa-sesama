begin;

update public.campaigns
set
  diagnosis = 'Tumor ganas abdomen (C76.2 – Malignant neoplasm of abdomen), dirujuk ke Bedah Digestif RSUP Dr. Hasan Sadikin Bandung berdasarkan surat rujukan BPJS 17 Desember 2025.',
  diagnosa = 'Tumor ganas abdomen (C76.2 – Malignant neoplasm of abdomen), dirujuk ke Bedah Digestif RSUP Dr. Hasan Sadikin Bandung berdasarkan surat rujukan BPJS 17 Desember 2025.'
where slug = 'pak-usman';

commit;

select slug, diagnosis, diagnosa
from public.campaign_publik
where slug = 'pak-usman';
