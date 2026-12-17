import type { FileType } from '../types.js';

export interface DefaultBucketDefinition {
  name: string;
  description: string;
  folders: string[];
}

export interface DemoFileDefinition {
  bucket: string;
  folder: string;
  fileName: string;
  type: FileType;
  title: string;
  detail: string;
}

export const DEFAULT_BUCKETS: DefaultBucketDefinition[] = [
  {
    name: 'bucket-akademik',
    description: 'Penyimpanan data mahasiswa.',
    folders: ['Data_Mahasiswa', 'Data_Nilai', 'Kartu_Rencana_Studi', 'Transkrip_Nilai'],
  },
  {
    name: 'bucket-dosen',
    description: 'Penyimpanan data dosen.',
    folders: ['Data_Dosen', 'RPS', 'Materi_Pengajaran'],
  },
  {
    name: 'bucket-materi',
    description: 'Penyimpanan materi perkuliahan.',
    folders: ['Materi_Kuliah', 'Modul_Pembelajaran', 'Presentasi', 'Video_Pembelajaran'],
  },
  {
    name: 'bucket-administrasi',
    description: 'Dokumen administrasi.',
    folders: ['Surat_Menyurat', 'Dokumen_Keuangan', 'Data_Administrasi', 'Laporan'],
  },
  {
    name: 'bucket-arsip',
    description: 'Penyimpanan arsip akademik.',
    folders: ['Arsip_Akademik', 'Arsip_Mahasiswa', 'Arsip_Dosen', 'Arsip_Lama'],
  },
];

export const DEMO_FILES: DemoFileDefinition[] = [
  {
    bucket: 'bucket-akademik',
    folder: 'Data_Mahasiswa',
    fileName: 'Data_Mahasiswa_2026.pdf',
    type: 'pdf',
    title: 'Data Mahasiswa Tahun Akademik 2026',
    detail: 'Rekap data induk mahasiswa aktif program studi Sistem Informasi dan Teknik Informatika.',
  },
  {
    bucket: 'bucket-akademik',
    folder: 'Data_Nilai',
    fileName: 'Rekap_Nilai_Mahasiswa.xlsx',
    type: 'xlsx',
    title: 'Rekap Nilai Mahasiswa Semester Ganjil',
    detail: 'Contoh rekap nilai akhir mahasiswa untuk mata kuliah Cloud Computing.',
  },
  {
    bucket: 'bucket-akademik',
    folder: 'Kartu_Rencana_Studi',
    fileName: 'KRS_Semester_Ganjil.pdf',
    type: 'pdf',
    title: 'Kartu Rencana Studi Semester Ganjil',
    detail: 'Contoh KRS mahasiswa dengan 20 satuan kredit semester.',
  },
  {
    bucket: 'bucket-dosen',
    folder: 'Data_Dosen',
    fileName: 'Data_Dosen_2026.docx',
    type: 'docx',
    title: 'Data Dosen Tetap Program Studi',
    detail: 'Daftar dosen tetap beserta bidang keahlian dan beban mengajar.',
  },
  {
    bucket: 'bucket-dosen',
    folder: 'RPS',
    fileName: 'RPS_Sistem_Informasi.pdf',
    type: 'pdf',
    title: 'Rencana Pembelajaran Semester Sistem Informasi',
    detail: 'Dokumen RPS untuk mata kuliah Sistem Informasi semester ganjil.',
  },
  {
    bucket: 'bucket-dosen',
    folder: 'Materi_Pengajaran',
    fileName: 'Materi_Pengajaran_Cloud.docx',
    type: 'docx',
    title: 'Materi Pengajaran Cloud Computing',
    detail: 'Ringkasan materi perkuliahan pertemuan 1 sampai 8.',
  },
  {
    bucket: 'bucket-materi',
    folder: 'Modul_Pembelajaran',
    fileName: 'Modul_Cloud_Computing.pdf',
    type: 'pdf',
    title: 'Modul Pembelajaran Cloud Computing',
    detail: 'Modul praktikum konsep cloud storage, bucket, dan keamanan data.',
  },
  {
    bucket: 'bucket-materi',
    folder: 'Presentasi',
    fileName: 'Presentasi_Virtualisasi.pdf',
    type: 'pdf',
    title: 'Presentasi Virtualisasi dan Cloud Storage',
    detail: 'Slide ringkas tentang virtual machine, container, dan object storage.',
  },
  {
    bucket: 'bucket-materi',
    folder: 'Video_Pembelajaran',
    fileName: 'Panduan_Video_Pembelajaran.pdf',
    type: 'pdf',
    title: 'Panduan Video Pembelajaran',
    detail: 'Lembar panduan untuk rekaman video praktikum Cloud Computing.',
  },
  {
    bucket: 'bucket-administrasi',
    folder: 'Data_Administrasi',
    fileName: 'Laporan_Administrasi.docx',
    type: 'docx',
    title: 'Laporan Administrasi Akademik',
    detail: 'Laporan kegiatan administrasi akademik triwulan pertama.',
  },
  {
    bucket: 'bucket-administrasi',
    folder: 'Dokumen_Keuangan',
    fileName: 'Laporan_Keuangan.xlsx',
    type: 'xlsx',
    title: 'Laporan Keuangan Kegiatan Akademik',
    detail: 'Rincian pemasukan dan pengeluaran kegiatan akademik.',
  },
  {
    bucket: 'bucket-administrasi',
    folder: 'Surat_Menyurat',
    fileName: 'Surat_Undangan_Rapat.pdf',
    type: 'pdf',
    title: 'Surat Undangan Rapat Koordinasi',
    detail: 'Contoh surat undangan rapat koordinasi akademik.',
  },
  {
    bucket: 'bucket-arsip',
    folder: 'Arsip_Akademik',
    fileName: 'Arsip_Akademik_2025.pdf',
    type: 'pdf',
    title: 'Arsip Akademik Tahun 2025',
    detail: 'Dokumen arsip kegiatan akademik tahun 2025.',
  },
  {
    bucket: 'bucket-arsip',
    folder: 'Arsip_Mahasiswa',
    fileName: 'Arsip_Mahasiswa_2024.pdf',
    type: 'pdf',
    title: 'Arsip Mahasiswa Tahun 2024',
    detail: 'Rekap arsip data mahasiswa angkatan 2024.',
  },
  {
    bucket: 'bucket-arsip',
    folder: 'Arsip_Dosen',
    fileName: 'Arsip_Dosen_2023.docx',
    type: 'docx',
    title: 'Arsip Data Dosen Tahun 2023',
    detail: 'Dokumen arsip data dosen tahun 2023.',
  },
  {
    bucket: 'bucket-arsip',
    folder: 'Arsip_Lama',
    fileName: 'Scan_Arsip_Lama.jpg',
    type: 'jpg',
    title: 'Scan Arsip Lama',
    detail: 'Contoh hasil pemindaian dokumen arsip lama.',
  },
];
