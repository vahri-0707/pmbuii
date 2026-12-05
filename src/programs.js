// Program names, faculties and national accreditation from https://pmb.uii.ac.id/prodi/.
const programsByFaculty = {
  'Fakultas Teknologi Industri': [
    ['informatika', 'Informatika', 'S1', 'Unggul', 'Perangkat lunak, data, dan sistem komputasi.', 'Program ini mencakup pengembangan perangkat lunak, pengolahan data, dan sistem cerdas.'],
    ['teknik-industri', 'Teknik Industri', 'S1', 'Unggul', 'Perancangan sistem dan proses industri.', 'Program ini mencakup perancangan sistem industri, pengelolaan operasi, dan peningkatan proses produksi.'],
    ['teknik-elektro', 'Teknik Elektro', 'S1', 'Unggul', 'Elektronika, energi, dan sistem kendali.', 'Program ini mencakup elektronika, sistem tenaga listrik, dan perancangan sistem kendali.'],
    ['informatika-pjj', 'Informatika (PJJ)', 'S1', 'Baik', 'Pembelajaran jarak jauh di bidang informatika.'],
    ['manajemen-rekayasa', 'Manajemen Rekayasa', 'S1', 'Baik', 'Rekayasa sistem dan pengelolaan teknologi.'],
    ['rekayasa-tekstil', 'Rekayasa Tekstil', 'S1', 'Unggul', 'Teknologi material dan proses produksi tekstil.'],
    ['teknik-kimia', 'Teknik Kimia', 'S1', 'Unggul', 'Perancangan proses industri kimia dan teknologi hijau.'],
    ['teknik-mesin', 'Teknik Mesin', 'S1', 'Unggul', 'Perancangan mesin, energi, dan manufaktur.'],
    ['informatika-s2', 'Informatika', 'S2', 'Unggul', 'Kajian lanjutan sistem komputasi dan teknologi informasi.'],
    ['rekayasa-elektro-s2', 'Rekayasa Elektro', 'S2', 'Baik Sekali', 'Kajian lanjutan rekayasa dan sistem elektro.'],
    ['teknik-industri-s2', 'Teknik Industri', 'S2', 'Unggul', 'Kajian lanjutan sistem industri dan operasi.'],
    ['teknik-kimia-s2', 'Teknik Kimia', 'S2', 'Baik Sekali', 'Kajian lanjutan proses dan teknologi kimia.'],
    ['informatika-s3', 'Informatika', 'S3', 'Pertama', 'Penelitian doktoral di bidang informatika.'],
    ['rekayasa-industri-s3', 'Rekayasa Industri', 'S3', 'Unggul', 'Penelitian doktoral di bidang rekayasa industri.']
  ],
  'Fakultas Bisnis dan Ekonomika': [
    ['akuntansi', 'Akuntansi', 'S1', 'Unggul', 'Pelaporan keuangan, audit, dan teknologi akuntansi.'],
    ['ekonomi-pembangunan', 'Ekonomi Pembangunan', 'S1', 'Unggul', 'Ekonomi, pembangunan, dan analisis data.'],
    ['manajemen', 'Manajemen', 'S1', 'Unggul', 'Strategi bisnis, pemasaran, dan pengelolaan organisasi.'],
    ['akuntansi-s2', 'Akuntansi', 'S2', 'Unggul', 'Kajian lanjutan akuntansi dan pelaporan keuangan.'],
    ['ilmu-ekonomi-s2', 'Ilmu Ekonomi', 'S2', 'Unggul', 'Analisis ekonomi dan kebijakan publik.'],
    ['manajemen-s2', 'Manajemen', 'S2', 'Unggul', 'Kajian lanjutan strategi dan pengelolaan organisasi.'],
    ['ilmu-ekonomi-s3', 'Ilmu Ekonomi', 'S3', 'Baik Sekali', 'Penelitian doktoral di bidang ilmu ekonomi.'],
    ['manajemen-s3', 'Manajemen', 'S3', 'Baik Sekali', 'Penelitian doktoral di bidang manajemen.']
  ],
  'Fakultas Hukum': [
    ['hukum', 'Hukum', 'S1', 'Unggul', 'Dasar ilmu hukum dan penerapannya dalam masyarakat.'],
    ['hukum-bisnis', 'Hukum Bisnis', 'S1', 'Baik', 'Aspek hukum kegiatan bisnis dan transaksi komersial.'],
    ['hukum-s2', 'Hukum', 'S2', 'Unggul', 'Analisis lanjutan teori, praktik, dan kebijakan hukum.'],
    ['kenotariatan-s2', 'Kenotariatan', 'S2', 'Unggul', 'Kajian hukum kenotariatan dan penyusunan akta.'],
    ['hukum-s3', 'Hukum', 'S3', 'Unggul', 'Penelitian doktoral di bidang hukum.']
  ],
  'Fakultas Ilmu Agama Islam': [
    ['ekonomi-islam', 'Ekonomi Islam', 'S1', 'Unggul', 'Ekonomi dan keuangan dengan prinsip syariah.'],
    ['hukum-keluarga', 'Hukum Keluarga', 'S1', 'Unggul', 'Hukum perkawinan, keluarga, dan kewarisan Islam.'],
    ['pendidikan-agama-islam', 'Pendidikan Agama Islam', 'S1', 'Unggul', 'Pembelajaran dan pengembangan pendidikan Islam.'],
    ['hukum-keluarga-islam-s2', 'Hukum Keluarga Islam', 'S2', 'Pertama', 'Kajian lanjutan hukum keluarga Islam.'],
    ['pendidikan-agama-islam-s2', 'Pendidikan Agama Islam', 'S2', 'Unggul', 'Kajian lanjutan pendidikan dan pembelajaran agama Islam.'],
    ['hukum-islam-s3', 'Hukum Islam', 'S3', 'Baik Sekali', 'Penelitian doktoral di bidang hukum Islam.']
  ],
  'Fakultas Ilmu Sosial Budaya': [
    ['hubungan-internasional', 'Hubungan Internasional', 'S1', 'B', 'Diplomasi, politik global, dan kerja sama internasional.'],
    ['ilmu-komunikasi', 'Ilmu Komunikasi', 'S1', 'Unggul', 'Media, komunikasi publik, dan budaya digital.'],
    ['pendidikan-bahasa-inggris', 'Pendidikan Bahasa Inggris', 'S1', 'Unggul', 'Pengajaran bahasa Inggris dan teknologi pembelajaran.'],
    ['ilmu-komunikasi-s2', 'Ilmu Komunikasi', 'S2', 'Pertama', 'Kajian lanjutan media dan komunikasi.']
  ],
  'Fakultas Kedokteran': [
    ['kedokteran', 'Kedokteran', 'S1', 'Unggul', 'Ilmu kedokteran dasar dan kesehatan masyarakat.'],
    ['kesehatan-masyarakat-s2', 'Kesehatan Masyarakat', 'S2', 'Unggul', 'Kajian kesehatan populasi dan layanan masyarakat.']
  ],
  'Fakultas Matematika dan Ilmu Pengetahuan Alam': [
    ['farmasi', 'Farmasi', 'S1', 'Unggul', 'Sediaan obat, ilmu farmasi, dan penggunaan obat.'],
    ['kimia', 'Kimia', 'S1', 'Unggul', 'Analisis bahan, kimia terapan, dan formulasi.'],
    ['pendidikan-kimia', 'Pendidikan Kimia', 'S1', 'Unggul', 'Pengajaran kimia dan pengembangan media pembelajaran.'],
    ['statistika', 'Statistika', 'S1', 'Unggul', 'Analisis statistik, pemodelan, dan sains data.'],
    ['farmasi-s2', 'Farmasi', 'S2', 'Unggul', 'Kajian lanjutan ilmu dan teknologi farmasi.'],
    ['kimia-s2', 'Kimia', 'S2', 'Unggul', 'Kajian lanjutan dan penelitian di bidang kimia.'],
    ['statistika-s2', 'Statistika', 'S2', 'Baik Sekali', 'Pemodelan statistik dan analisis data lanjutan.'],
    ['farmasi-s3', 'Farmasi', 'S3', 'Pertama', 'Penelitian doktoral di bidang farmasi.']
  ],
  'Fakultas Psikologi': [
    ['psikologi', 'Psikologi', 'S1', 'Unggul', 'Perilaku manusia, perkembangan, dan kesehatan mental.'],
    ['psikologi-s2', 'Psikologi', 'S2', 'Pertama', 'Kajian lanjutan dan penelitian di bidang psikologi.']
  ],
  'Fakultas Teknik Desain Inovasi': [
    ['arsitektur', 'Arsitektur', 'S1', 'Unggul', 'Perancangan bangunan dan lingkungan binaan.'],
    ['teknik-lingkungan', 'Teknik Lingkungan', 'S1', 'Unggul', 'Pengelolaan air, limbah, dan kualitas lingkungan.'],
    ['teknik-sipil', 'Teknik Sipil', 'S1', 'Unggul', 'Perancangan struktur, infrastruktur, dan konstruksi.'],
    ['arsitektur-s2', 'Arsitektur', 'S2', 'Baik Sekali', 'Kajian lanjutan desain dan lingkungan binaan.'],
    ['teknik-lingkungan-s2', 'Teknik Lingkungan', 'S2', 'Baik Sekali', 'Kajian lanjutan rekayasa dan pengelolaan lingkungan.'],
    ['teknik-sipil-s2', 'Teknik Sipil', 'S2', 'Unggul', 'Kajian lanjutan struktur dan infrastruktur.'],
    ['teknik-sipil-s3', 'Teknik Sipil', 'S3', 'Baik Sekali', 'Penelitian doktoral di bidang teknik sipil.']
  ]
};

export const faculties = Object.keys(programsByFaculty).sort((a, b) => a.localeCompare(b, 'id'));
export const levelNames = { S1: 'Sarjana', S2: 'Magister', S3: 'Doktor' };
export const programs = Object.fromEntries(Object.entries(programsByFaculty).flatMap(([faculty, rows]) =>
  rows.map(([slug, name, level, accreditation, description, overview]) => [slug, {
    name, level, faculty, accreditation, description, overview: overview ?? description,
    demoAdmission: level === 'S1' && slug !== 'informatika-pjj'
  }])
));
export const demoProgramSlugs = ['informatika', 'teknik-industri', 'teknik-elektro'];

export function enrichProgramCards(frame, programTracks) {
  const discovery = frame[5].find(node => node[1] === 'Program discovery');
  const results = discovery?.[5].find(node => node[1] === 'Program results');
  const template = results?.[5].find(node => node[1] === 'Card / Program studi');
  if (!template) return frame;
  const templateDescription = programs.informatika.description;
  const entries = Object.entries(programs).sort(([, a], [, b]) =>
    a.level.localeCompare(b.level) || a.name.localeCompare(b.name, 'id')
  );
  results[5] = entries.map(([slug, program]) => {
    const card = structuredClone(template);
    const copy = {
      'Informatika': program.name,
      'Fakultas Teknologi Industri': program.faculty,
      [templateDescription]: program.description,
      'Sarjana · S1': `${levelNames[program.level]} · ${program.level}`,
      'Unggul': program.accreditation,
      'Gelombang 2 · PBT': program.demoAdmission ? 'Gelombang 2 · ' + programTracks(slug).join(' / ') : 'Informasi resmi UII',
      'Pendaftaran dibuka': program.demoAdmission ? 'Pendaftaran demo dibuka' : 'Lihat detail pendaftaran'
    };
    function specialize(layer) {
      layer[0] += ':' + slug;
      if (layer[1] === templateDescription) layer[1] = 'Program description';
      if (Object.hasOwn(copy, layer[4].t)) layer[4].t = copy[layer[4].t];
      if (layer[1] === 'Badge / success-' && program.accreditation !== 'Unggul') layer[1] = 'Badge / neutral-';
      layer[5]?.forEach(specialize);
    }
    specialize(card);
    card[4].program = slug;
    return card;
  });
  return frame;
}
