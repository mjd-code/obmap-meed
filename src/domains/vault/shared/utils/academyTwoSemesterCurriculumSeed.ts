import type {
  BlueprintFolderSeed,
  BlueprintNoteSeed,
} from "@/domains/vault/shared/utils/idealWorkingVaultsBlueprint";

export const ACADEMY_TWO_SEMESTER_FOLDERS: BlueprintFolderSeed[] = [
  { key: "f-aca-core", name: "00-Falsafah-dan-Kurikulum-Inti", parentKey: null },
  { key: "f-sem1", name: "01-Semester-1-Fondasi-Pengetahuan-dan-Graf", parentKey: null },
  { key: "f-mk101", name: "MK101-Epistemologi-dan-Arsitektur-Markdown", parentKey: "f-sem1" },
  { key: "f-mk102", name: "MK102-Teori-Graf-Deterministik-dan-Topologi-DAG", parentKey: "f-sem1" },
  { key: "f-sem2", name: "02-Semester-2-Sistem-Kognitif-dan-Kolaborasi-Terfederasi", parentKey: null },
  { key: "f-mk201", name: "MK201-Argument-Mapping-dan-Sintesis-Ilmiah", parentKey: "f-sem2" },
  { key: "f-mk202", name: "MK202-Arsitektur-LMS-Pedagogis-dan-Ekstensi-SDK", parentKey: "f-sem2" },
];

interface CourseRpsSeedInput {
  semester: 1 | 2;
  courseCode: "MK101" | "MK102" | "MK201" | "MK202";
  folderKey: string;
  courseTitle: string;
  sks: number;
  cplSummary: string;
  prevGateNoteName: string;
  silabusName: string;
  silabusQuestion: string;
  silabusOptions: [string, string];
  initialSilabusStatus: "mastered" | "available" | "locked";
  rpsList: Array<{
    week: 1 | 2 | 3 | 4;
    name: string;
    title: string;
    status: "mastered" | "available" | "locked";
    minutes: number;
    coreConcept: string;
    caseStudy: string;
    question: string;
    options: [string, string];
  }>;
  assignment: {
    name: string;
    title: string;
    status: "mastered" | "available" | "locked";
    minutes: number;
    deliverable: string;
    question: string;
    options: [string, string];
  };
}

function buildCourseModuleSeeds(input: CourseRpsSeedInput): BlueprintNoteSeed[] {
  const {
    semester,
    courseCode,
    folderKey,
    courseTitle,
    sks,
    cplSummary,
    prevGateNoteName,
    silabusName,
    silabusQuestion,
    silabusOptions,
    initialSilabusStatus,
    rpsList,
    assignment,
  } = input;

  const firstRps = rpsList[0];
  const silabusSeed: BlueprintNoteSeed = {
    key: `${courseCode.toLowerCase()}-silabus`,
    folderKey,
    name: silabusName,
    tags: ["academy", "silabus", `semester-${semester}`, courseCode.toLowerCase()],
    frontmatter: {
      title: `Silabus ${courseCode}: ${courseTitle} (${sks} SKS)`,
      academy_level: "silabus",
      academy_code: `S${semester} · ${courseCode} · Silabus`,
      semester,
      course_code: courseCode,
      sks,
      lms_status: initialSilabusStatus,
      epistemic_status: initialSilabusStatus === "mastered" ? "mastered" : "evergreen",
      prerequisites: [prevGateNoteName],
      estimated_minutes: 20,
      quiz_question: silabusQuestion,
      quiz_options: [...silabusOptions],
      quiz_answer: 0,
      template: "silabus-matakuliah",
      visibility: "public_listed",
      license: "CC BY-SA 4.0",
    },
    body: `# Silabus ${courseCode}: ${courseTitle} (${sks} SKS · Semester ${semester})

**Prasyarat Masuk:** [[${prevGateNoteName}]]
**Capaian Pembelajaran Mata Kuliah (CPMK):** ${cplSummary}

### Peta Rencana Pembelajaran Semester (RPS) Berurutan
1. **Pertemuan 1:** [[${rpsList[0].name}]] — ${rpsList[0].title}
2. **Pertemuan 2:** [[${rpsList[1].name}]] — ${rpsList[1].title}
3. **Pertemuan 3:** [[${rpsList[2].name}]] — ${rpsList[2].title}
4. **Pertemuan 4:** [[${rpsList[3].name}]] — ${rpsList[3].title}
5. **Evaluasi & Praktikum Akhir:** [[${assignment.name}]] — ${assignment.title}

> **Aturan LMS Sequential Conditioning:** Anda wajib menuntaskan evaluasi pada silabus ini terlebih dahulu untuk membuka [[${firstRps.name}]], lalu menyelesaikan setiap RPS secara berurutan dari RPS 01 hingga RPS 04.`,
  };

  const rpsSeeds: BlueprintNoteSeed[] = rpsList.map((rps, idx) => {
    const prevName = idx === 0 ? silabusName : rpsList[idx - 1].name;
    const nextName = idx < rpsList.length - 1 ? rpsList[idx + 1].name : assignment.name;
    return {
      key: `${courseCode.toLowerCase()}-rps-0${rps.week}`,
      folderKey,
      name: rps.name,
      tags: ["academy", "rps", `semester-${semester}`, courseCode.toLowerCase(), `rps-0${rps.week}`],
      frontmatter: {
        title: `${courseCode} RPS 0${rps.week}: ${rps.title}`,
        academy_level: "rps",
        academy_code: `S${semester} · ${courseCode} · RPS 0${rps.week}`,
        semester,
        course_code: courseCode,
        week: rps.week,
        lms_status: rps.status,
        epistemic_status:
          rps.status === "mastered"
            ? "mastered"
            : rps.status === "available"
              ? "evergreen"
              : "budding",
        prerequisites: [prevName],
        estimated_minutes: rps.minutes,
        quiz_question: rps.question,
        quiz_options: [...rps.options],
        quiz_answer: 0,
        template: "rps-pekanan",
        zen_mode: true,
        visibility: "public_listed",
        license: "CC BY-SA 4.0",
      },
      body: `# ${courseCode} · RPS 0${rps.week} (Minggu ${rps.week}): ${rps.title}

- **Semester / Mata Kuliah:** Semester ${semester} · [[${silabusName}|${courseCode} ${courseTitle}]]
- **Prasyarat Sebelumnya:** [[${prevName}]]
- **Tahap Selanjutnya (Terkunci sebelum RPS ini Mastered):** [[${nextName}]]

### 1. Konsep Inti & Landasan Teori
${rps.coreConcept}

### 2. Studi Kasus & Praktikum Terarah
${rps.caseStudy}

### 3. Checklist Kelulusan RPS 0${rps.week}
- Pelajari relasi konsep ke [[${prevName}]].
- Jawab **Evaluasi Kompetensi** pada panel **LMS Study & Mastery Dock** di atas/bawah editor ini.
- Klik **"Selesaikan RPS Ini & Lanjut ke RPS Berikutnya"** untuk membuka [[${nextName}]].`,
    };
  });

  const lastRpsName = rpsList[rpsList.length - 1].name;
  const assignmentSeed: BlueprintNoteSeed = {
    key: `${courseCode.toLowerCase()}-tugas`,
    folderKey,
    name: assignment.name,
    tags: ["academy", "instruksi", `semester-${semester}`, courseCode.toLowerCase()],
    frontmatter: {
      title: `${courseCode} Evaluasi Akhir: ${assignment.title}`,
      academy_level: "instruksi",
      academy_code: `S${semester} · ${courseCode} · Tugas`,
      semester,
      course_code: courseCode,
      lms_status: assignment.status,
      epistemic_status: "seedling",
      prerequisites: [lastRpsName],
      estimated_minutes: assignment.minutes,
      quiz_question: assignment.question,
      quiz_options: [...assignment.options],
      quiz_answer: 0,
      template: "submission-lab",
      zen_mode: true,
      visibility: "public_listed",
      license: "CC BY-SA 4.0",
    },
    body: `# ${courseCode} · Tugas & Evaluasi Akhir: ${assignment.title}

- **Induk Silabus:** [[${silabusName}]]
- **Prasyarat Wajib:** [[${lastRpsName}]]

### Spesifikasi Deliverable & Living Student Sub-Node
${assignment.deliverable}

1. Tumbuhkan **Living Student Sub-Node** (\`.md\` atau \`.pdf\`) melalui form di **LMS Study & Mastery Dock**.
2. Ajukan karya melalui **Kirim KMR** dan tuntaskan evaluasi kompetensi di bawah untuk membuka mata kuliah atau semester berikutnya.`,
  };

  return [silabusSeed, ...rpsSeeds, assignmentSeed];
}

export const ACADEMY_TWO_SEMESTER_NOTES: BlueprintNoteSeed[] = [
  {
    key: "aca-l1-falsafah",
    folderKey: "f-aca-core",
    name: "01-Falsafah-Kedaulatan-Pengetahuan",
    tags: ["academy", "falsafah", "semester-1"],
    frontmatter: {
      title: "L1 Falsafah: Kedaulatan Pengetahuan & Epistemologi Plaintext",
      academy_level: "falsafah",
      academy_code: "L1 · Falsafah",
      semester: 1,
      course_code: "INTI",
      lms_status: "mastered",
      epistemic_status: "mastered",
      prerequisites: [],
      estimated_minutes: 15,
      quiz_question: "Apa fondasi utama kedaulatan pengetahuan dalam falsafah akademik Sidra?",
      quiz_options: [
        "Arsip Plaintext Markdown (.md) + YAML yang tervalidasi skema terbuka dan bebas kunci vendor",
        "Basis data biner tertutup yang hanya dapat dibaca satu aplikasi",
      ],
      quiz_answer: 0,
      template: "falsafah-akademik",
      visibility: "public_listed",
      license: "CC BY-SA 4.0",
    },
    body: `# L1 Falsafah: Kedaulatan Pengetahuan & Epistemologi Plaintext

Kurikulum perkuliahan ini berpijak pada prinsip bahwa ilmu pengetahuan harus **tahan lintas dekade**, dapat diaudit secara terbuka, dan terhubung dalam **Directed Acyclic Graph (DAG)** kompetensi.

- Lanjutkan ke peta kurikulum induk 2 semester: [[02-Kurikulum-Induk-2-Semester-Arsitektur-Pengetahuan]]`,
  },
  {
    key: "aca-l2-kurikulum",
    folderKey: "f-aca-core",
    name: "02-Kurikulum-Induk-2-Semester-Arsitektur-Pengetahuan",
    tags: ["academy", "kurikulum", "semester-1", "semester-2"],
    frontmatter: {
      title: "L2 Kurikulum Induk (2 Semester · 4 Mata Kuliah · 16 RPS)",
      academy_level: "kurikulum",
      academy_code: "L2 · Kurikulum 2 Sem",
      semester: 1,
      course_code: "INTI",
      lms_status: "mastered",
      epistemic_status: "mastered",
      prerequisites: ["01-Falsafah-Kedaulatan-Pengetahuan"],
      estimated_minutes: 20,
      quiz_question: "Bagaimana syarat kenaikan antarmata-kuliah dan antar-semester pada Kurikulum 2 Semester ini?",
      quiz_options: [
        "Sequential Conditioning: Silabus -> RPS 01..04 -> Tugas harus Mastered sebelum membuka mata kuliah/semester berikutnya",
        "Seluruh ujian akhir dapat langsung diklaim tanpa membaca RPS",
      ],
      quiz_answer: 0,
      template: "kurikulum-induk",
      visibility: "public_listed",
      license: "CC BY-SA 4.0",
    },
    body: `# L2 Kurikulum Induk Perkuliahan 2 Semester: Arsitektur Pengetahuan & Sistem Kognitif

Berakar pada [[01-Falsafah-Kedaulatan-Pengetahuan]], kurikulum ini dibagi menjadi **2 Semester (Total 14 SKS, 4 Mata Kuliah, 16 Pertemuan RPS, dan 4 Evaluasi Praktikum/Capstone)**:

### Semester 1 — Fondasi Pengetahuan & Graf Deterministik
1. **MK101 (3 SKS):** [[MK101-00-Silabus-Epistemologi-dan-Arsitektur-Markdown]] (4 RPS + Tugas Audit)
2. **MK102 (4 SKS):** [[MK102-00-Silabus-Teori-Graf-Deterministik-dan-DAG]] (4 RPS + Tugas Solver)

### Semester 2 — Sistem Kognitif, Sintesis Ilmiah & Ekstensi SDK
3. **MK201 (3 SKS):** [[MK201-00-Silabus-Argument-Mapping-dan-Sintesis-Ilmiah]] (4 RPS + Monograf Riset)
4. **MK202 (4 SKS):** [[MK202-00-Silabus-Arsitektur-LMS-Pedagogis-dan-SDK]] (4 RPS + Capstone Akhir)`,
  },
  ...buildCourseModuleSeeds({
    semester: 1,
    courseCode: "MK101",
    folderKey: "f-mk101",
    courseTitle: "Epistemologi & Arsitektur Markdown",
    sks: 3,
    cplSummary:
      "Menguasai pemodelan pengetahuan berbasis file .md, taksonomi YAML frontmatter, Zettelkasten, dan Essential VCS.",
    prevGateNoteName: "02-Kurikulum-Induk-2-Semester-Arsitektur-Pengetahuan",
    silabusName: "MK101-00-Silabus-Epistemologi-dan-Arsitektur-Markdown",
    silabusQuestion: "Apa fokus utama mata kuliah MK101 pada Semester 1?",
    silabusOptions: [
      "Fondasi arsitektur catatan Markdown, kontrak skema YAML, sitasi, dan kontrol versi pengetahuan",
      "Kompilasi kernel sistem operasi embedded",
    ],
    initialSilabusStatus: "mastered",
    rpsList: [
      {
        week: 1,
        name: "MK101-RPS-01-Ontologi-Plaintext-dan-Kedaulatan-Data",
        title: "Ontologi Plaintext & Kedaulatan Data Lokal-Pertama",
        status: "mastered",
        minutes: 25,
        coreConcept:
          "Membedakan penyimpanan berbasis berkas `.md` lokal-pertama (IndexedDB + File System Access API) terhadap penyimpanan cloud silo.",
        caseStudy:
          "Audit portabilitas vault ketika berpindah perangkat tanpa kehilangan struktur hirarki folder maupun tautan balik.",
        question: "Mengapa format Plaintext Markdown menjamin ketahanan arsip jangka panjang?",
        options: [
          "Dapat dibaca manusia dan mesin lintas dekade tanpa ketergantungan parser proprietari",
          "Karena mengenkripsi teks menjadi blob biner",
        ],
      },
      {
        week: 2,
        name: "MK101-RPS-02-Taksonomi-YAML-Frontmatter-dan-Skema-Ketat",
        title: "Taksonomi YAML Frontmatter & Validasi Skema Ketat",
        status: "available",
        minutes: 30,
        coreConcept:
          "Merancang kontrak properti YAML (`epistemic_status`, `academy_level`, `prerequisites`, `license`) yang disinkronkan dua arah dengan `.sidra/config.json`.",
        caseStudy:
          "Mengaktifkan `strict_frontmatter_validation: true` dan menguji deteksi properti wajib pada panel Properties Editor.",
        question: "Di mana aturan `required_yaml` dan `strict_frontmatter_validation` disimpan secara kanonik?",
        options: [
          "Di dalam blok `schema` pada berkas `.sidra/config.json` vault aktif",
          "Di dalam cookie peramban sementara",
        ],
      },
      {
        week: 3,
        name: "MK101-RPS-03-Zettelkasten-Atomic-Notes-dan-Wikilinks",
        title: "Zettelkasten Atomic Notes & Jaringan Wikilinks Dua Arah",
        status: "locked",
        minutes: 30,
        coreConcept:
          "Prinsip satu gagasan utuh per catatan atomik dan pembentukan jaringan semantik melalui sintaks `[[Nama-Catatan]]`.",
        caseStudy:
          "Memecah dokumen monolitik menjadi 4 catatan atomik yang saling merujuk dengan kepadatan backlink terukur.",
        question: "Apa ciri utama catatan atomik (Atomic Note) dalam metodologi Zettelkasten?",
        options: [
          "Memuat satu klaim/konsep mandiri yang mudah ditautkan ulang ke berbagai konteks",
          "Menggabungkan seluruh bab buku ke dalam satu file tanpa judul",
        ],
      },
      {
        week: 4,
        name: "MK101-RPS-04-Versioning-Pengetahuan-3-Way-Diff-dan-KMR",
        title: "Versioning Pengetahuan, Visual 3-Way Diff & KMR",
        status: "locked",
        minutes: 35,
        coreConcept:
          "Pengelolaan snapshot vault, perhitungan delta baris + delta properti YAML, dan alur review Knowledge Merge Request (KMR).",
        caseStudy:
          "Membuat baseline snapshot, mengubah status epistemik catatan dari `seedling` ke `evergreen`, lalu memeriksa 3-Way Diff.",
        question: "Apa yang dihitung oleh mesin Visual 3-Way Diff pada Sidra?",
        options: [
          "Delta baris teks Markdown beserta perubahan nilai kunci YAML frontmatter terhadap snapshot baseline",
          "Hanya ukuran byte berkas gambar",
        ],
      },
    ],
    assignment: {
      name: "MK101-05-Tugas-Audit-Skema-dan-Sitasi-Vault",
      title: "Praktikum Audit Skema YAML & Sitasi Silang",
      status: "locked",
      minutes: 45,
      deliverable:
        "Susun laporan audit skema YAML dan peta sitasi untuk minimal 5 catatan atomik, lalu kirimkan sebagai Living Student Sub-Node.",
      question: "Syarat apa yang membuka mata kuliah kedua (MK102) pada Semester 1?",
      options: [
        "Menuntaskan seluruh RPS 01-04 MK101 dan meluluskan evaluasi Tugas MK101 ini",
        "Mengganti warna latar kanvas",
      ],
    },
  }),
  ...buildCourseModuleSeeds({
    semester: 1,
    courseCode: "MK102",
    folderKey: "f-mk102",
    courseTitle: "Teori Graf Deterministik & Topologi DAG",
    sks: 4,
    cplSummary:
      "Menguasai algoritma tata letak pohon deterministik, deteksi siklus DAG, Two-Pass Composite Bounding-Box, dan 4 Lensa Deep Explorer.",
    prevGateNoteName: "MK101-05-Tugas-Audit-Skema-dan-Sitasi-Vault",
    silabusName: "MK102-00-Silabus-Teori-Graf-Deterministik-dan-DAG",
    silabusQuestion: "Mengapa solver graf pada mode belajar harus deterministik (bukan free-force acak)?",
    silabusOptions: [
      "Agar posisi setiap semester, silabus, dan RPS konsisten secara spasial dan tidak pernah bertumpuk",
      "Agar simpul terus berputar tanpa henti di layar",
    ],
    initialSilabusStatus: "locked",
    rpsList: [
      {
        week: 1,
        name: "MK102-RPS-01-Struktur-Pohon-vs-Jaringan-dan-Cycle-Rejection",
        title: "Struktur Pohon vs Jaringan Bebas & Algoritma Cycle Rejection",
        status: "locked",
        minutes: 30,
        coreConcept:
          "Representasi pohon hirarki (`parentId`) bersama jaringan prasyarat (`prerequisites` DAG) serta pencegahan siklus dependensi.",
        caseStudy:
          "Simulasi deteksi siklus `A -> B -> A` agar pohon kompetensi tidak mengalami deadlock penguncian.",
        question: "Apa konsekuensi jika graf prasyarat kurikulum memiliki siklus tertutup?",
        options: [
          "Terjadi deadlock prasyarat sehingga modul di dalam siklus terkunci selamanya",
          "Ukuran font bertambah besar otomatis",
        ],
      },
      {
        week: 2,
        name: "MK102-RPS-02-Algoritma-Two-Pass-AABB-dan-Subtree-Envelope",
        title: "Algoritma Two-Pass AABB & Subtree Envelope Anti-Overlap",
        status: "locked",
        minutes: 35,
        coreConcept:
          "Pass 1 (Bottom-Up) menghitung amplop Axis-Aligned Bounding Box (AABB) tiap subtree; Pass 2 (Top-Down) menempatkan koordinat bebas tabrakan.",
        caseStudy:
          "Menganalisis pemisahan jarak `levelGap` dan `siblingGap` pada pohon kurikulum dengan 26+ simpul.",
        question: "Apa fungsi Pass 1 (Bottom-Up) pada Two-Pass Composite Layout Engine?",
        options: [
          "Mengukur bounding-box utuh setiap cabang anak sebelum induk menentukan jarak antar-cabang",
          "Menghapus seluruh simpul daun",
        ],
      },
      {
        week: 3,
        name: "MK102-RPS-03-Multi-Structure-Solvers-Mindmap-Timeline-Fishbone",
        title: "Hybrid Multi-Structure Solvers: Org-Chart, Mindmap, Timeline & Fishbone",
        status: "locked",
        minutes: 35,
        coreConcept:
          "Mengombinasikan `org-chart` untuk struktur Semester -> Mata Kuliah dengan `timeline` / `brace-map` untuk deretan RPS 01..04.",
        caseStudy:
          "Menerapkan `subtreeLayoutOverrides` pada folder mata kuliah agar deretan RPS tersusun horizontal berurutan.",
        question: "Bagaimana Hybrid XMind Multi-Structure menata pohon kurikulum 2 semester?",
        options: [
          "Induk kurikulum menggunakan Org-Chart/Mindmap sedangkan cabang RPS menggunakan Timeline/Logic Tree terurut",
          "Menumpuk seluruh simpul pada titik koordinat (0,0)",
        ],
      },
      {
        week: 4,
        name: "MK102-RPS-04-Lensa-Deep-Explorer-dan-Transformasi-Topologi",
        title: "4 Lensa Deep Explorer & Reorganisasi Topologi Dinamis",
        status: "locked",
        minutes: 30,
        coreConcept:
          "Proyeksi simultan data vault yang sama ke lensa Graph, Diagram, Table, dan Cards dengan pengelompokan `hierarchy`, `properties`, atau `tags`.",
        caseStudy:
          "Membandingkan matriks penyelesaian RPS lintas semester melalui lensa Table dan Academy Tree.",
        question: "Apakah pergantian lensa di Deep Explorer mengubah isi teks catatan Markdown asli?",
        options: [
          "Tidak, lensa hanya memproyeksikan ulang tampilan visual di atas sumber data .md yang sama",
          "Ya, menghapus seluruh isi catatan",
        ],
      },
    ],
    assignment: {
      name: "MK102-05-Tugas-Perancangan-Solver-Deterministik",
      title: "Ujian Akhir Semester 1: Perancangan Topologi & Solver Deterministik",
      status: "locked",
      minutes: 50,
      deliverable:
        "Dokumentasikan spesifikasi topologi multi-struktur untuk studi kasus kurikulum dan buktikan bebas tumpang tindih AABB.",
      question: "Apa yang terbuka setelah Anda menyelesaikan Ujian Akhir Semester 1 (MK102) ini?",
      options: [
        "Gerbang Semester 2: Silabus MK201 (Argument Mapping & Sintesis Ilmiah)",
        "Mode penghapusan akun",
      ],
    },
  }),
  ...buildCourseModuleSeeds({
    semester: 2,
    courseCode: "MK201",
    folderKey: "f-mk201",
    courseTitle: "Argument Mapping & Sintesis Ilmiah",
    sks: 3,
    cplSummary:
      "Menguasai pemetaan argumen ilmiah (klaim, bukti, sanggahan), audit akar masalah Fishbone, sitasi lintas-vault, dan publikasi monograf.",
    prevGateNoteName: "MK102-05-Tugas-Perancangan-Solver-Deterministik",
    silabusName: "MK201-00-Silabus-Argument-Mapping-dan-Sintesis-Ilmiah",
    silabusQuestion: "Prasyarat apa yang wajib lulus sebelum memulai Semester 2 (MK201)?",
    silabusOptions: [
      "Seluruh rangkaian mata kuliah Semester 1 (MK101 dan MK102 hingga Tugas Akhir MK102)",
      "Tidak ada prasyarat sama sekali",
    ],
    initialSilabusStatus: "locked",
    rpsList: [
      {
        week: 1,
        name: "MK201-RPS-01-Anatomi-Klaim-Bukti-dan-Bantahan",
        title: "Anatomi Klaim, Bukti Empiris & Peta Sanggahan (Argument Map)",
        status: "locked",
        minutes: 30,
        coreConcept:
          "Memodelkan struktur tesis (`thesis`), bukti pendukung (`evidence`), dan keberatan/bantahan (`rebuttal`) dalam graf argumen.",
        caseStudy:
          "Memetakan 3 hipotesis arsitektur pengetahuan beserta bukti kuantitatifnya menggunakan properti `claim_type`.",
        question: "Properti YAML apa yang membedakan peran tesis, bukti, dan bantahan pada mode Atlas?",
        options: [
          "Properti `claim_type` (`thesis`, `evidence`, `rebuttal`) beserta `epistemic_status`",
          "Properti ukuran margin halaman",
        ],
      },
      {
        week: 2,
        name: "MK201-RPS-02-Analisis-Akar-Masalah-Fishbone-dan-Matriks-Risiko",
        title: "Analisis Akar Masalah Ishikawa (Fishbone) & Matriks Risiko",
        status: "locked",
        minutes: 35,
        coreConcept:
          "Dekomposisi efek masalah utama ke tulang rusuk penyebab (Manusia, Proses, Arsitektur, Tata Kelola) dengan solver deterministik Fishbone.",
        caseStudy:
          "Melakukan post-mortem kegagalan sinkronisasi skema database dan memetakan rencana mitigasi.",
        question: "Kapan solver Fishbone paling tepat digunakan dalam riset & rekayasa?",
        options: [
          "Saat mengurai hubungan sebab-akibat berlapis menuju satu efek atau insiden utama",
          "Saat hanya menulis daftar belanja harian",
        ],
      },
      {
        week: 3,
        name: "MK201-RPS-03-Sintesis-Literatur-Lintas-Vault-dan-Peer-Review",
        title: "Sintesis Literatur Lintas-Vault & Sitasi Terfederasi",
        status: "locked",
        minutes: 35,
        coreConcept:
          "Menghubungkan temuan antar-peneliti menggunakan sitasi terfederasi `[[@handle/vault/catatan]]` dengan pelacakan atribusi CC BY-SA 4.0.",
        caseStudy:
          "Menyusun matriks komparasi 3 referensi lintas-vault dan memverifikasi graf konstelasi publik.",
        question: "Format sintaks mana yang digunakan untuk sitasi lintas-vault terfederasi di Sidra?",
        options: [
          "`[[@username/vault-slug/note-slug]]`",
          "`<script src='external'>`",
        ],
      },
      {
        week: 4,
        name: "MK201-RPS-04-Publikasi-Monograf-Editorial-dan-Lisensi-Terbuka",
        title: "Publikasi Monograf Editorial (Mode Studio) & Lisensi Terbuka",
        status: "locked",
        minutes: 35,
        coreConcept:
          "Transformasi graf riset menjadi naskah monograf berurutan waktu (`timeline`) dengan tema baca terang `daylight-paper` dan lisensi terbuka.",
        caseStudy:
          "Menyiapkan rilis naskah publikasi berstatus `public_listed` melalui laci Share · Access · Versions.",
        question: "Lensa presentasi apa yang dipasangkan dengan mode kerja Studio untuk naskah panjang?",
        options: [
          "Presentation Lens `publication` dengan solver urutan `timeline`",
          "Lensa terminal mentah",
        ],
      },
    ],
    assignment: {
      name: "MK201-05-Tugas-Monograf-Riset-Argumentatif",
      title: "Praktikum Monograf Riset Argumentatif & Peer Review",
      status: "locked",
      minutes: 50,
      deliverable:
        "Terbitkan mini-monograf yang memadukan Argument Map dan minimal 2 sitasi terfederasi, lalu ajukan lewat KMR.",
      question: "Mata kuliah puncak apa yang terbuka setelah menyelesaikan Tugas MK201 ini?",
      options: [
        "MK202: Arsitektur LMS Pedagogis & Ekstensi @sidra/sdk",
        "Kembali ke awal Semester 1",
      ],
    },
  }),
  ...buildCourseModuleSeeds({
    semester: 2,
    courseCode: "MK202",
    folderKey: "f-mk202",
    courseTitle: "Arsitektur LMS Pedagogis & Ekstensi SDK",
    sks: 4,
    cplSummary:
      "Merancang sistem LMS berbasis graf pengetahuan, aturan conditioning 3-mode, lingkungan ujian Zen Focus, dan ekstensi @sidra/sdk.",
    prevGateNoteName: "MK201-05-Tugas-Monograf-Riset-Argumentatif",
    silabusName: "MK202-00-Silabus-Arsitektur-LMS-Pedagogis-dan-SDK",
    silabusQuestion: "Apa tujuan puncak dari mata kuliah penutup MK202 pada Semester 2?",
    silabusOptions: [
      "Membangun kurikulum hidup beserta kebijakan LMS conditioning dan ekstensi @sidra/sdk yang aman",
      "Menonaktifkan validasi tipe TypeScript",
    ],
    initialSilabusStatus: "locked",
    rpsList: [
      {
        week: 1,
        name: "MK202-RPS-01-Desain-Living-Skill-Tree-dan-Sequential-Conditioning",
        title: "Desain Living Skill Tree & Mesin Sequential Conditioning 3-Mode",
        status: "locked",
        minutes: 35,
        coreConcept:
          "Arsitektur 3 mode penguncian pembelajaran (`full_guided_gate`, `soft_preview`, `strict_click_block`) di atas struktur folder & YAML.",
        caseStudy:
          "Menguji perilaku transisi otomatis dari RPS N ke RPS N+1 pada ketiga mode conditioning.",
        question: "Apa perbedaan utama antara mode `full_guided_gate` dan `soft_preview`?",
        options: [
          "`full_guided_gate` menyegel isi RPS terkunci dengan kartu prasyarat, sedangkan `soft_preview` mengizinkan baca read-only tanpa kuis/edit",
          "Keduanya menghapus file RPS dari disk",
        ],
      },
      {
        week: 2,
        name: "MK202-RPS-02-Kebijakan-Zen-Focus-dan-Evaluasi-Kompetensi",
        title: "Kebijakan Zen Focus, Time-Window & Rubrik Evaluasi Kompetensi",
        status: "locked",
        minutes: 35,
        coreConcept:
          "Pengaturan batasan pedagogis Lapisan 2 & 3 di `.sidra/config.json`: `max_files_per_submission`, `time_window`, dan `zen_focus_mode`.",
        caseStudy:
          "Mengonfigurasi kebijakan asesmen praktis dengan batas 3 berkas sub-node `.md`/`.pdf` per mahasiswa.",
        question: "Mengapa seluruh kebijakan LMS disimpan di blok `academy` dalam `.sidra/config.json`?",
        options: [
          "Menjaga Single Source of Truth konfigurasi vault tanpa memecah file `lms-policy.json` terpisah",
          "Agar konfigurasi tidak dapat diekspor",
        ],
      },
      {
        week: 3,
        name: "MK202-RPS-03-Pengembangan-Plugin-Sidra-SDK-dan-Sandbox-Keamanan",
        title: "Pengembangan Ekstensi @sidra/sdk & Isolasi Sandbox",
        status: "locked",
        minutes: 40,
        coreConcept:
          "Siklus hidup plugin `SidraPlugin`, registrasi slot UI (`StatusBar`, `Ribbon`, `SidebarDock`), serta isolasi izin capability.",
        caseStudy:
          "Membuat widget pendamping belajar melalui facade `this.app.workspace` dengan nol kebocoran listener saat `onunload`.",
        question: "Prinsip keamanan apa yang wajib dipatuhi setiap ekstensi `@sidra/sdk`?",
        options: [
          "Berjalan melalui domain facades berizin eksplisit dan membersihkan seluruh disposables saat unload",
          "Mengakses token autentikasi mentah secara bebas",
        ],
      },
      {
        week: 4,
        name: "MK202-RPS-04-Tata-Kelola-Komunitas-dan-Portofolio-Akademik",
        title: "Tata Kelola Komunitas, Fork with Preset & Portofolio Akademik",
        status: "locked",
        minutes: 35,
        coreConcept:
          "Distribusi kurikulum sebagai Community Preset yang dapat di-fork lengkap beserta struktur folder, catatan, dan `.sidra/config.json`.",
        caseStudy:
          "Meninjau tampilan profil akademik `/:username` dengan tab Academy Tree dan graf Konstelasi lintas-vault.",
        question: "Apa yang ikut tersalin ketika pengguna melakukan `Fork with Preset` pada vault kurikulum?",
        options: [
          "Seluruh struktur folder, catatan .md, serta konfigurasi `.sidra/config.json` (solver, tema, dan aturan Academy)",
          "Hanya judul vault tanpa isi catatan",
        ],
      },
    ],
    assignment: {
      name: "MK202-05-Capstone-Proyek-Akhir-Kurikulum-Terfederasi",
      title: "Capstone Akhir: Rancang & Publikasikan Vault Kurikulum Terfederasi",
      status: "locked",
      minutes: 60,
      deliverable:
        "Sebagai proyek kelulusan 2 semester, rancang sub-node Capstone yang merangkum sintesis Semester 1 & Semester 2 lalu ajukan via KMR.",
      question: "Selamat! Apa penanda bahwa seluruh Kurikulum Perkuliahan 2 Semester telah tuntas 100%?",
      options: [
        "Seluruh 26 simpul (Falsafah, Kurikulum, 4 Silabus, 16 RPS, dan 4 Tugas/Capstone) berstatus Mastered (100%)",
        "Menghapus seluruh folder semester",
      ],
    },
  }),
];
