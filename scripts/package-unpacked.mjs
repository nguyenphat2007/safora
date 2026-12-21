import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(await readFile(join(root, 'dist/manifest.json'), 'utf8'));
assert.equal(manifest.manifest_version, 3);
const release = join(root, 'release');
await mkdir(release, { recursive: true });
const file = `Safora-${manifest.version}-unpacked.zip`;
async function payloadTree(directory, prefix = '') {
  const entries = [];
  for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
    if (['_metadata', '.DS_Store', '__MACOSX'].includes(entry.name)) continue;
    const relative = prefix + entry.name;
    if (entry.isDirectory()) entries.push(...await payloadTree(join(directory, entry.name), relative + '/'));
    else if (entry.isFile()) entries.push({ path: relative, sha256: createHash('sha256').update(await readFile(join(directory, entry.name))).digest('hex') });
  }
  return entries;
}
const payloadFiles = await payloadTree(join(root, 'dist'));
payloadFiles.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const payloadTreeSha256 = createHash('sha256').update(JSON.stringify(payloadFiles)).digest('hex');
const instructions = `SAFORA ${manifest.version} — HƯỚNG DẪN CÀI

Đây là bản nạp thử, không phải bản cài một cú bấm của Chrome Web Store.

1. Giải nén toàn bộ ZIP vào một thư mục cố định trên máy, ví dụ Documents/Safora.
2. Mở chrome://extensions (Chrome), edge://extensions (Edge) hoặc brave://extensions (Brave).
3. Bật Developer mode / Chế độ dành cho nhà phát triển.
4. Chọn Load unpacked / Tải tiện ích đã giải nén.
5. Chọn thư mục vừa giải nén có manifest.json, popup.html và background.js ngay bên trong.
6. Ghim Safora vào thanh công cụ, rồi tải lại các website đang mở.

Giữ nguyên thư mục đã chọn; không xóa hoặc di chuyển khi đang dùng.
Khi nhận bản cập nhật, thay các file trong đúng thư mục đó rồi bấm Tải lại ở trang Tiện ích.
Chỉ khởi động lại Chrome có thể chưa thay worker đang chạy; hãy bấm Tải lại tiện ích rồi tải lại website.
Trước khi thay bản đang dùng, xuất sao lưu trong Cài đặt → Dữ liệu của bạn → Sao lưu và khôi phục. Đổi sang thư mục mới có thể tạo ID tiện ích khác, không tự mang theo dữ liệu cũ.
Nếu cần khôi phục 1.14, thay bằng bộ tệp của gói 1.14 đã lưu trong cùng thư mục, bấm Tải lại và nhập backup v2 nếu cần; lỗi xử lý quy tắc cá nhân đã sửa trong 1.15 sẽ trở lại ở bản cũ.
Nếu nhóm URL độc hại gây lỗi, thử tắt riêng nhóm này trong Bộ lọc. Nếu hạ về 1.13, xuất backup trước khi hạ; bản 1.13 không đọc được nhóm cài đặt mới. Báo cáo kèm gói giải thích cách chuyển backup tương thích.
Không mở popup.html trực tiếp như một trang web để sử dụng: API tiện ích chỉ hoạt động sau khi nạp đúng cách.

Hỗ trợ Chrome/Edge/Brave bản máy tính phù hợp Manifest V3 (manifest yêu cầu Chromium 121 trở lên). Chrome điện thoại không hỗ trợ cách cài này. Máy do cơ quan/trường học quản lý có thể chặn chế độ nhà phát triển. Không phải mọi trình duyệt đều cho nạp tiện ích ngoài cửa hàng.

Quảng cáo/trackers được lọc theo bộ lọc và quyền truy cập; không cam kết chặn 100%. Bạn có thể tạm tắt bảo vệ cho website bị lỗi. Bản nạp thử có số đếm mạng và lịch sử ngày khi Chrome cung cấp debug feedback; lịch sử mới bắt đầu từ khi bạn cài, không có số liệu mẫu.

Không cần tài khoản Safora. Dữ liệu cài đặt nằm trên thiết bị; nhật ký chẩn đoán tắt mặc định. Tiện ích tải bộ sửa lỗi mạng/CSS từ GitHub qua HTTPS. Giấy phép trong licenses/; mã nguồn dự án, lockfile và script build cùng ZIP này ở source/Safora-source.zip. Dự án dùng các thành phần AdGuard GPL, là tiện ích độc lập.
Badware và URLhaus được đóng gói theo bản phát hành, không tự làm mới hàng ngày. Đây không phải phần mềm diệt virus hoặc cam kết chặn mọi URL độc hại.
`;
execFileSync('python3', ['-c', `
import sys, pathlib, zipfile, io, json, hashlib
root, output = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
instructions = sys.argv[3]
skip = {'_metadata', '.DS_Store', '__MACOSX'}
source = io.BytesIO()
with zipfile.ZipFile(source, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for p in sorted(root.rglob('*')):
        parts = p.relative_to(root).parts
        if {'node_modules','dist','dist.previous','release','test-results','.git','.DS_Store','__MACOSX'}.intersection(parts) or any(part.startswith('.build-staging-') for part in parts): continue
        if p.is_file() and (parts[0] in {'src','public','scripts','tests','licenses'} or (p.parent == root and (p.suffix == '.md' or p.name in {'package.json','package-lock.json','tsconfig.json','.nvmrc','.oxlintrc.json','.gitignore','LICENSE'}))):
            z.write(p, 'Safora/' + p.relative_to(root).as_posix())
with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for p in sorted((root/'dist').rglob('*')):
        if p.is_file() and not skip.intersection(p.relative_to(root/'dist').parts): z.write(p, p.relative_to(root/'dist').as_posix())
    z.writestr('HUONG-DAN-CAI.txt', instructions)
    z.writestr('source/Safora-source.zip', source.getvalue())
    validation = root/'test-results/release-validation.json'
    if validation.exists():
        evidence = json.loads(validation.read_text())
        manifest = json.loads((root/'dist/manifest.json').read_text())
        assert evidence['version'] == manifest['version'] and evidence['validated'] is True
        z.write(validation, 'verification/release-validation.json')
        for name in evidence['evidenceFiles']:
            assert pathlib.PurePosixPath(name).name == name
            z.write(root/'test-results'/name, 'verification/' + name)
        release_report = 'SAFORA-' + '.'.join(manifest['version'].split('.')[:2]) + '.md'
        z.write(root/release_report, 'BAO-CAO-KIEM-THU.md')
        for name in evidence.get('documentationFiles', []):
            assert pathlib.PurePosixPath(name).name == name and name.endswith('.md')
            z.write(root/name, name)
with zipfile.ZipFile(output) as z:
    assert z.testzip() is None
    manifest = json.loads(z.read('manifest.json'))
    assert manifest['manifest_version'] == 3
    assert 'declarativeNetRequestFeedback' in manifest['permissions']
    assert 'HUONG-DAN-CAI.txt' in z.namelist() and 'source/Safora-source.zip' in z.namelist()
    assert all(not n.startswith(('/', '../')) and not skip.intersection(pathlib.PurePosixPath(n).parts) for n in z.namelist())
    for path in [manifest['background']['service_worker'], manifest['action']['default_popup'], manifest['options_ui']['page']]: assert path in z.namelist()
    payload = []
    for name in sorted(z.namelist()):
        if name in {'HUONG-DAN-CAI.txt', 'BAO-CAO-KIEM-THU.md', 'SAFORA-1.16.md', 'VERIFICATION.md', 'DEPENDENCY-AUDIT.md'} or name.startswith('source/') or name.startswith('verification/'): continue
        payload.append({'path': name, 'sha256': hashlib.sha256(z.read(name)).hexdigest()})
    assert hashlib.sha256(json.dumps(payload, separators=(',', ':')).encode()).hexdigest() == sys.argv[4], 'Unpacked payload hash does not match dist'
    with zipfile.ZipFile(io.BytesIO(z.read('source/Safora-source.zip'))) as s:
        assert s.testzip() is None
        assert all(n in s.namelist() for n in ['Safora/LICENSE','Safora/package-lock.json','Safora/src/background.ts','Safora/scripts/build.mjs'])
`, root, join(release, file), instructions, payloadTreeSha256]);
const bytes = await readFile(join(release, file));
const report = { file, version: manifest.version, bytes: bytes.byteLength, sha256: createHash('sha256').update(bytes).digest('hex'), payloadTreeSha256, manifestAtRoot: true, sourceIncluded: true, generatedBrowserMetadataExcluded: true, installMethod: 'Desktop Chromium Load unpacked after extracting; not one-click or store-signed' };
await writeFile(join(release, 'unpacked-package-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
