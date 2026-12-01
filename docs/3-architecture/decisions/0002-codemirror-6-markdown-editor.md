---
title: "ADR-0002: Pemilihan CodeMirror 6 & Isolasi YAML Frontmatter"
status: done
updated: 2026-11-20
summary: Menggunakan CodeMirror 6 untuk editor Markdown dan memisahkan penyuntingan YAML ke EditorPropertiesPanel.tsx.
---

# ADR-0002: Pemilihan CodeMirror 6 & Isolasi YAML Frontmatter

- **Status:** Accepted / Implemented
- **Tanggal:** 2026-11-20

### Konteks Masalah
Editor textarea biasa tidak mendukung live preview wikilinks/tables/footnotes secara efisien dan pencampuran blok YAML mentah di editor mengganggu penulisan.

### Keputusan yang Diambil
Mengadopsi CodeMirror 6 berbasis extension/compartment di EditorMarkdownView.tsx dan mengisolasi seluruh mutasi properti YAML melalui EditorPropertiesPanel.tsx agar teks Markdown tetap bersih.

### Konsekuensi & Verifikasi
Ukuran bundle tetap ringan dengan performa tinggi di mobile dan desktop; perubahan tema dan tipografi disinkronkan lewat compartment CM6.
