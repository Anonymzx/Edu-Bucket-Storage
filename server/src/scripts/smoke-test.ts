import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Uji integrasi end-to-end terhadap server yang sedang berjalan.
 * Jalankan: npm run smoke --prefix server
 * Kredensial dapat dioverride lewat TEST_EMAIL, TEST_PASSWORD, dan API_BASE.
 */

const API_BASE = (process.env.API_BASE ?? 'http://127.0.0.1:4000/api').replace(/\/+$/, '');
const EMAIL = process.env.TEST_EMAIL ?? 'admin';
const PASSWORD = process.env.TEST_PASSWORD ?? 'admin';

interface ApiResult<T = any> {
  status: number;
  data: T;
  headers: Headers;
  bytes?: Buffer;
}

let passed = 0;
const results: { name: string; ok: boolean; detail: string }[] = [];

function check(name: string, condition: unknown, detail = ''): void {
  const ok = Boolean(condition);
  results.push({ name, ok, detail });
  if (ok) passed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) throw new Error(`Assertion gagal: ${name}${detail ? ` (${detail})` : ''}`);
}

async function request<T = any>(
  method: string,
  route: string,
  options: { token?: string; body?: unknown; form?: FormData; binary?: boolean } = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  let body: any;
  if (options.form) body = options.form;
  else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const response = await fetch(`${API_BASE}${route}`, { method, headers, body });
  const contentType = response.headers.get('content-type') ?? '';
  if (options.binary || !contentType.includes('application/json')) {
    const arrayBuffer = await response.arrayBuffer();
    return { status: response.status, data: undefined as T, headers: response.headers, bytes: Buffer.from(arrayBuffer) };
  }
  const data = (await response.json()) as T;
  return { status: response.status, data, headers: response.headers };
}

async function main(): Promise<void> {
  console.log(`\nEDU CLOUD STORAGE — smoke test\nAPI: ${API_BASE}\n`);
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, '../../demo-assets/Modul_Cloud_Computing.pdf'),
    path.resolve(here, '../demo-assets/Modul_Cloud_Computing.pdf'),
    path.resolve(process.cwd(), 'demo-assets/Modul_Cloud_Computing.pdf'),
  ];
  let pdfPath = '';
  for (const candidate of candidates) {
    try {
      await fs.access(candidate);
      pdfPath = candidate;
      break;
    } catch {
      /* coba kandidat berikutnya */
    }
  }
  if (!pdfPath) throw new Error('Aset demo Modul_Cloud_Computing.pdf tidak ditemukan. Jalankan npm run seed terlebih dahulu.');
  const pdfBuffer = await fs.readFile(pdfPath);

  let token = '';
  let customBucketId: string | null = null;
  const stamp = Date.now().toString(36);
  const bucketName = `bucket-smoke-${stamp}`;

  try {
    // 1. Health
    const health = await request('GET', '/health');
    check('Health check publik', health.status === 200 && health.data.status === 'ok', `mode=${health.data.mode}`);

    // 2. Auth
    const badLogin = await request('POST', '/auth/login', { body: { email: EMAIL, password: 'password-salah' } });
    check('Login dengan password salah ditolak (401)', badLogin.status === 401, `status=${badLogin.status}`);

    const noAuth = await request('GET', '/buckets');
    check('Akses API tanpa token ditolak (401)', noAuth.status === 401, `status=${noAuth.status}`);

    const login = await request('POST', '/auth/login', { body: { email: EMAIL, password: PASSWORD } });
    check('Login administrator berhasil', login.status === 200 && Boolean(login.data.token), `user=${login.data.user?.email ?? '-'}`);
    token = login.data.token as string;

    const me = await request('GET', '/auth/me', { token });
    check('Token dapat diverifikasi (/auth/me)', me.status === 200 && me.data.user.role === 'admin');

    // 3. Data inti
    const bucketsBefore = await request('GET', '/buckets', { token });
    const defaultBuckets = (bucketsBefore.data.items as any[]).filter((bucket) =>
      ['bucket-akademik', 'bucket-dosen', 'bucket-materi', 'bucket-administrasi', 'bucket-arsip'].includes(bucket.name),
    );
    check('Lima bucket inti tersedia', defaultBuckets.length === 5, defaultBuckets.map((bucket) => bucket.name).join(', '));
    check(
      'Bucket inti dilindungi',
      defaultBuckets.every((bucket) => bucket.isProtected === true),
    );
    check(
      'Setiap bucket inti memiliki minimal 3 file dan 3 folder',
      defaultBuckets.every((bucket) => bucket.fileCount >= 3 && bucket.folderCount >= 3),
      defaultBuckets.map((bucket) => `${bucket.name}:${bucket.fileCount}f/${bucket.folderCount}d`).join(' '),
    );

    const statsBefore = await request('GET', '/stats', { token });
    check(
      'Statistik dashboard tersedia',
      statsBefore.status === 200 &&
        typeof statsBefore.data.totalBuckets === 'number' &&
        typeof statsBefore.data.totalFiles === 'number' &&
        Array.isArray(statsBefore.data.bucketOverview),
      `bucket=${statsBefore.data.totalBuckets}, file=${statsBefore.data.totalFiles}, folder=${statsBefore.data.totalFolders}`,
    );
    check('Total file demo minimal 15', statsBefore.data.totalFiles >= 15, `total=${statsBefore.data.totalFiles}`);

    // 4. Buat bucket
    const createBucket = await request('POST', '/buckets', {
      token,
      body: { name: bucketName, description: 'Bucket sementara untuk smoke test otomatis.' },
    });
    check('Membuat bucket baru (201)', createBucket.status === 201 && createBucket.data.name === bucketName, createBucket.data.id);
    customBucketId = createBucket.data.id as string;
    const bucketId = customBucketId;

    const duplicateBucket = await request('POST', '/buckets', { token, body: { name: bucketName, description: 'duplikat' } });
    check('Nama bucket duplikat ditolak (409)', duplicateBucket.status === 409, `status=${duplicateBucket.status}`);

    // 5. Folder & subfolder
    const folder = await request('POST', '/folders', { token, body: { bucketId, parentFolderId: null, name: 'Folder_Uji' } });
    check('Membuat folder (201)', folder.status === 201 && folder.data.name === 'Folder_Uji');
    const folderId = folder.data.id as string;

    const subfolder = await request('POST', '/folders', { token, body: { bucketId, parentFolderId: folderId, name: 'Sub_Uji' } });
    check('Membuat subfolder (201)', subfolder.status === 201 && subfolder.data.parentFolderId === folderId);
    const subfolderId = subfolder.data.id as string;

    const duplicateFolder = await request('POST', '/folders', { token, body: { bucketId, parentFolderId: null, name: 'folder_uji' } });
    check('Nama folder duplikat (case-insensitive) ditolak (409)', duplicateFolder.status === 409, `status=${duplicateFolder.status}`);

    // 6. Upload
    const uploadOne = async (name: string) => {
      const form = new FormData();
      form.append('bucketId', bucketId);
      form.append('folderId', folderId);
      form.append('file', new Blob([pdfBuffer], { type: 'application/pdf' }), name);
      return request('POST', '/files/upload', { token, form });
    };

    const pdfName = `Smoke_Test_${stamp}.pdf`;
    const uploaded = await uploadOne(pdfName);
    check(
      'Upload file PDF nyata (201)',
      uploaded.status === 201 && uploaded.data.file.fileName === pdfName && uploaded.data.file.fileSize === pdfBuffer.length,
      `size=${uploaded.data.file?.fileSize} bytes`,
    );
    const fileId = uploaded.data.file.id as string;
    check('Metadata file memiliki bucket, folder, URL', uploaded.data.file.bucketName === bucketName && uploaded.data.file.folderPath === 'Folder_Uji' && uploaded.data.file.url.includes(fileId));

    const duplicateUpload = await uploadOne(pdfName);
    check(
      'Upload nama sama di folder sama otomatis diberi akhiran (1)',
      duplicateUpload.status === 201 && duplicateUpload.data.file.fileName === `Smoke_Test_${stamp} (1).pdf`,
      duplicateUpload.data.file?.fileName,
    );
    const duplicateFileId = duplicateUpload.data.file.id as string;

    const badForm = new FormData();
    badForm.append('bucketId', bucketId);
    badForm.append('folderId', '');
    badForm.append('file', new Blob(['bukan file yang diizinkan'], { type: 'application/octet-stream' }), 'virus.exe');
    const badUpload = await request('POST', '/files/upload', { token, form: badForm });
    check('Upload format tidak didukung ditolak (400)', badUpload.status === 400, badUpload.data?.error ?? '');

    const fakePdfForm = new FormData();
    fakePdfForm.append('bucketId', bucketId);
    fakePdfForm.append('file', new Blob(['ini teks biasa, bukan PDF'], { type: 'application/pdf' }), 'palsu.pdf');
    const fakePdf = await request('POST', '/files/upload', { token, form: fakePdfForm });
    check('Upload PDF dengan isi palsu ditolak validasi signature (400)', fakePdf.status === 400, fakePdf.data?.error ?? '');

    // 7. Isi folder & breadcrumb
    const contents = await request('GET', `/buckets/${bucketId}/contents?folderId=${folderId}`, { token });
    check(
      'Isi folder dapat dibuka dengan breadcrumb',
      contents.status === 200 && contents.data.files.length === 2 && contents.data.breadcrumbs[0]?.name === 'Folder_Uji' && contents.data.folders.length === 1,
      `files=${contents.data.files?.length}, breadcrumb=${contents.data.breadcrumbs?.map((item: any) => item.name).join('/')}`,
    );

    // 8. Pencarian
    const searchName = await request('GET', `/files?search=${encodeURIComponent(`Smoke_Test_${stamp}`)}&limit=10`, { token });
    check('Pencarian berdasarkan nama file', searchName.status === 200 && searchName.data.total === 2, `total=${searchName.data.total}`);

    const searchFolder = await request('GET', '/files?search=Folder_Uji&limit=10', { token });
    check('Pencarian berdasarkan nama folder', searchFolder.status === 200 && searchFolder.data.total >= 2, `total=${searchFolder.data.total}`);

    const searchExt = await request('GET', '/files?search=docx&limit=100', { token });
    check(
      'Pencarian berdasarkan ekstensi',
      searchExt.status === 200 && searchExt.data.total > 0 && searchExt.data.items.every((item: any) => item.fileType === 'docx'),
      `total=${searchExt.data.total}`,
    );

    const sortSize = await request('GET', '/files?bucketId=' + bucketId + '&sort=size&order=asc&limit=10', { token });
    check(
      'Sorting berdasarkan ukuran (ascending)',
      sortSize.status === 200 && sortSize.data.items.length === 2 && sortSize.data.items[0].fileSize <= sortSize.data.items[1].fileSize,
    );

    const filterType = await request('GET', '/files?type=pdf&bucketId=' + bucketId + '&limit=10', { token });
    check('Filter jenis file PDF', filterType.status === 200 && filterType.data.total === 2);

    // 9. Download / content
    const content = await request('GET', `/files/${fileId}/content?download=1`, { token, binary: true });
    check(
      'Download mengembalikan byte PDF asli',
      content.status === 200 &&
        content.headers.get('content-type') === 'application/pdf' &&
        (content.headers.get('content-disposition') ?? '').startsWith('attachment') &&
        content.bytes?.subarray(0, 5).toString('latin1') === '%PDF-' &&
        content.bytes?.length === pdfBuffer.length,
      `${content.bytes?.length} bytes`,
    );

    // 10. Rename file
    const renameFile = await request('PATCH', `/files/${fileId}`, { token, body: { fileName: `Smoke_Renamed_${stamp}.pdf` } });
    check('Rename file memperbarui metadata', renameFile.status === 200 && renameFile.data.fileName === `Smoke_Renamed_${stamp}.pdf`, renameFile.data.fileName);
    const contentAfterRename = await request('GET', `/files/${fileId}/content`, { token, binary: true });
    check('File tetap dapat diunduh setelah rename (objek storage dipindahkan)', contentAfterRename.status === 200 && contentAfterRename.bytes?.length === pdfBuffer.length);

    const badRename = await request('PATCH', `/files/${fileId}`, { token, body: { fileName: 'Diubah.xlsx' } });
    check('Rename yang mengubah ekstensi ditolak (400)', badRename.status === 400, badRename.data?.error ?? '');

    // 11. Move file
    const moveFile = await request('PATCH', `/files/${fileId}/move`, { token, body: { folderId: subfolderId } });
    check('Move file ke subfolder', moveFile.status === 200 && moveFile.data.folderId === subfolderId && moveFile.data.folderPath === 'Folder_Uji/Sub_Uji', moveFile.data.folderPath);

    // 12. Rename folder (objek storage file di dalamnya ikut pindah)
    const renameFolder = await request('PATCH', `/folders/${folderId}`, { token, body: { name: 'Folder_Uji_Baru' } });
    check('Rename folder', renameFolder.status === 200 && renameFolder.data.name === 'Folder_Uji_Baru');
    const afterFolderRename = await request('GET', `/files?bucketId=${bucketId}&search=${encodeURIComponent(`Smoke_Renamed_${stamp}`)}&limit=10`, { token });
    check(
      'Path file di subfolder ikut diperbarui setelah rename folder induk',
      afterFolderRename.data.items[0]?.folderPath === 'Folder_Uji_Baru/Sub_Uji',
      afterFolderRename.data.items[0]?.folderPath,
    );
    const contentAfterFolderRename = await request('GET', `/files/${fileId}/content`, { token, binary: true });
    check('File tetap dapat diunduh setelah rename folder induk', contentAfterFolderRename.status === 200 && contentAfterFolderRename.bytes?.length === pdfBuffer.length);

    // 13. Hapus file
    const deleteFile = await request('DELETE', `/files/${fileId}`, { token });
    check('Hapus file (200)', deleteFile.status === 200 && deleteFile.data.fileName === `Smoke_Renamed_${stamp}.pdf`);
    const deletedContent = await request('GET', `/files/${fileId}/content`, { token, binary: true });
    check('File terhapus tidak dapat diakses lagi (404)', deletedContent.status === 404, `status=${deletedContent.status}`);

    const trash = await request('GET', '/trash?limit=50', { token });
    check(
      'File terhapus tercatat di riwayat Trash',
      trash.status === 200 && (trash.data.items as any[]).some((item) => item.metadata?.fileId === fileId),
    );

    // 14. Hapus folder (beserta file di dalamnya)
    const deleteFolder = await request('DELETE', `/folders/${folderId}`, { token });
    check('Hapus folder beserta isinya', deleteFolder.status === 200 && deleteFolder.data.deletedFiles >= 1, `deletedFiles=${deleteFolder.data.deletedFiles}`);
    const deletedDuplicate = await request('GET', `/files/${duplicateFileId}/content`, { token, binary: true });
    check('File di dalam folder terhapus juga hilang dari storage', deletedDuplicate.status === 404, `status=${deletedDuplicate.status}`);

    // 15. Proteksi bucket inti
    const protectedBucket = defaultBuckets.find((bucket) => bucket.name === 'bucket-akademik');
    const deleteProtected = await request('DELETE', `/buckets/${protectedBucket.id}`, { token });
    check('Bucket inti tidak dapat dihapus (403)', deleteProtected.status === 403, deleteProtected.data?.error ?? '');

    // 16. Hapus bucket custom
    const deleteBucket = await request('DELETE', `/buckets/${customBucketId}`, { token });
    check('Bucket custom dapat dihapus (200)', deleteBucket.status === 200 && deleteBucket.data.bucketName === bucketName);
    customBucketId = null;
    const bucketsAfter = await request('GET', '/buckets', { token });
    check('Bucket custom sudah tidak ada di daftar', !(bucketsAfter.data.items as any[]).some((bucket) => bucket.name === bucketName));

    // 17. Activity log
    const activity = await request('GET', '/activity?limit=20', { token });
    const actions = new Set((activity.data.items as any[]).map((item) => item.action));
    check(
      'Activity log mencatat aksi utama',
      activity.status === 200 && ['bucket.create', 'folder.create', 'file.upload', 'file.rename', 'file.move', 'file.delete', 'folder.delete', 'bucket.delete'].every((action) => actions.has(action)),
      [...actions].join(', '),
    );

    console.log(`\nSELESAI: ${passed}/${results.length} pemeriksaan lulus.\n`);
  } finally {
    if (customBucketId && token) {
      try {
        await request('DELETE', `/buckets/${customBucketId}`, { token });
        console.log('[cleanup] Bucket sementara smoke test dibersihkan.');
      } catch {
        console.log('[cleanup] Bucket sementara tidak dapat dibersihkan otomatis.');
      }
    }
  }
}

main().catch((error) => {
  console.error(`\nSMOKE TEST GAGAL: ${error instanceof Error ? error.message : error}`);
  console.error(`Pemeriksaan lulus sebelum gagal: ${passed}/${results.length}`);
  process.exit(1);
});
