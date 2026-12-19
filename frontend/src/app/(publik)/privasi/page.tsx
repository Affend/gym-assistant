import type { Metadata } from "next";

import { EMAIL_KONTAK } from "@/lib/situs";

export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description: "Data apa yang disimpan Gym Assistant, untuk apa, siapa yang bisa melihatnya, dan cara menghapusnya.",
};

// Ubah tanggal ini setiap kali isinya berubah. Isinya harus sesuai dengan yang benar-benar dilakukan aplikasi:
// kalau menambah data atau layanan baru (mis. analytics, pembayaran), perbarui halaman ini juga.
const BERLAKU = "19 Desember 2026";

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">{judul}</h2>
      {children}
    </section>
  );
}

function Daftar({ isi }: { isi: [string, string][] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-neon">
      {isi.map(([judul, teks]) => (
        <li key={judul}>
          <strong className="font-semibold text-foreground">{judul}:</strong> {teks}
        </li>
      ))}
    </ul>
  );
}

function Kontak() {
  return EMAIL_KONTAK ? (
    <a href={`mailto:${EMAIL_KONTAK}`} className="break-all text-neon underline underline-offset-4">
      {EMAIL_KONTAK}
    </a>
  ) : (
    <>pengelola atau admin Gym Assistant yang memberimu akses</>
  );
}

export default function PrivasiPage() {
  return (
    <article className="mx-auto max-w-2xl space-y-10 py-12 leading-relaxed text-muted-foreground">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Kebijakan Privasi</h1>
        <p className="text-sm">Berlaku sejak {BERLAKU}</p>
        <p>
          Halaman ini menjelaskan data apa yang disimpan Gym Assistant, untuk apa, siapa yang bisa melihatnya, dan
          bagaimana kamu bisa mengubah atau menghapusnya. Kami tidak menjual data kamu dan tidak memasang iklan maupun
          pelacak pihak ketiga.
        </p>
      </header>

      <Bagian judul="Data yang kami simpan">
        <Daftar
          isi={[
            ["Akun", "nama, alamat email, dan password. Password disimpan dalam bentuk hash, jadi kami tidak bisa membacanya."],
            ["Profil tubuh", "jenis kelamin, tanggal lahir, tinggi, riwayat berat badan, tingkat aktivitas, program latihan, dan zona waktu."],
            ["Latihan", "sesi latihan, set, rep, beban, durasi, hasil tes awal, quest, XP, level, dan streak."],
            ["Obrolan dengan AI Buddy", "pesan yang kamu kirim dan jawabannya, supaya percakapan bisa dilanjutkan."],
            ["Langganan", "paket yang kamu pilih, nomor pesanan, jumlah, cara bayar (mis. QRIS), status, dan masa aktif. Data kartu, rekening, atau e-wallet tidak pernah sampai ke kami — semuanya diisi di halaman Midtrans."],
            ["Data teknis", "catatan server seperti alamat IP, waktu, dan halaman yang diakses, serta hitungan percobaan masuk untuk mencegah penyalahgunaan. Di hitungan itu, email dan IP disimpan dalam bentuk kode acak."],
          ]}
        />
      </Bagian>

      <Bagian judul="Kalau kamu masuk dengan Google">
        <p>
          Kami menerima nama, alamat email, dan ID akun Google kamu. Data ini hanya dipakai untuk membuat akun, mengenali
          kamu saat masuk, dan menampilkan nama serta email di profilmu. Kami tidak meminta akses ke Gmail, Drive,
          Kalender, atau kontak, dan tidak menyimpan token akses Google. Data dari Google tidak dijual, tidak dipakai
          untuk iklan, dan tidak dipakai untuk melatih AI.
        </p>
        <p>
          Kamu bisa mencabut izinnya kapan saja di{" "}
          <a
            href="https://myaccount.google.com/connections"
            className="text-neon underline underline-offset-4"
            rel="noreferrer"
          >
            pengaturan akun Google
          </a>
          . Akun Gym Assistant kamu tetap ada sampai kamu meminta dihapus.
        </p>
      </Bagian>

      <Bagian judul="Kamera">
        <p>
          Kamera hanya menyala kalau kamu menekan tombolnya. Gambar diproses langsung di perangkatmu untuk menghitung rep
          dan memeriksa posisi. Video tidak direkam dan tidak dikirim ke server; yang tersimpan hanya angka hasil latihan
          yang kamu catat.
        </p>
      </Bagian>

      <Bagian judul="Untuk apa datanya dipakai">
        <p>
          Untuk menghitung target kalori dan protein, menyarankan program, menyusun jadwal dan quest, menampilkan
          perkembanganmu, menjawab pertanyaan lewat AI Buddy, serta menjaga keamanan akun. Obrolanmu tidak dipakai untuk
          melatih AI.
        </p>
        <p>
          Data tubuh termasuk data yang sensitif. Dengan mengisinya, kamu setuju data itu dipakai untuk keperluan di atas.
        </p>
      </Bagian>

      <Bagian judul="Siapa yang bisa melihatnya">
        <Daftar
          isi={[
            ["Admin Gym Assistant", "lewat halaman admin bisa melihat nama, email, profil tubuh, level, dan aktivitas latihanmu. Isi obrolan dan password tidak ditampilkan di sana. Pengelola teknis bisa mengakses database bila diperlukan untuk perbaikan atau permintaan hapus data."],
            ["Supabase", "menyimpan database, servernya di Tokyo, Jepang."],
            ["Vercel", "menjalankan situs dan server aplikasi."],
            ["Cloudflare", "menjadi jalur terenkripsi antara server aplikasi dan komputer AI."],
            ["Google", "hanya kalau kamu memilih masuk dengan Google."],
            ["Midtrans", "memproses pembayaran kalau kamu berlangganan. Kami hanya mengirim nomor pesanan, nama paket, dan jumlahnya — tidak mengirim nama, email, atau data tubuhmu."],
          ]}
        />
        <p>
          AI Buddy berjalan di komputer milik pengelola, bukan layanan AI perusahaan lain. Saat kamu mengobrol, pesanmu
          serta ringkasan profil dan latihanmu dikirim ke sana untuk menyusun jawaban. Sebagian layanan di atas berada di
          luar Indonesia, jadi datamu bisa diproses di luar negeri. Kami tidak membagikan data ke pihak lain kecuali
          diwajibkan hukum.
        </p>
      </Bagian>

      <Bagian judul="Cookie dan penyimpanan di browser">
        <p>
          Kami memakai cookie hanya untuk menjaga kamu tetap masuk (paling lama 7 hari) dan, sebentar saja, saat proses
          masuk dengan Google. Isi keranjang Toko, pilihan suara, dan percakapan Buddy yang sedang dibuka diingat di
          browser kamu sendiri.
        </p>
      </Bagian>

      <Bagian judul="Keamanan">
        <p>
          Sambungan ke situs dienkripsi, database tertutup dari akses umum, dan percobaan masuk dibatasi. Tidak ada sistem
          yang sepenuhnya aman. Kalau terjadi kebocoran yang menyangkut datamu, kami akan memberi tahu kamu.
        </p>
      </Bagian>

      <Bagian judul="Lama penyimpanan dan hak kamu">
        <p>
          Data disimpan selama akunmu ada. Kamu bisa mengubah profil tubuh dan password di halaman Profil, serta menghapus
          percakapan Buddy satu per satu. Untuk meminta salinan data, memperbaiki nama atau email, menarik persetujuan,
          atau menghapus akun beserta semua isinya, hubungi <Kontak />. Permintaan kami proses paling lama 30 hari.
        </p>
      </Bagian>

      <Bagian judul="Usia">
        <p>
          Gym Assistant untuk pengguna berusia 13 tahun ke atas. Kalau kamu di bawah 18 tahun, minta izin orang tua atau
          wali dulu.
        </p>
      </Bagian>

      <Bagian judul="Perubahan dan kontak">
        <p>
          Kalau kebijakan ini berubah, tanggal di atas ikut diperbarui. Untuk pertanyaan soal privasi,
          hubungi <Kontak />.
        </p>
      </Bagian>
    </article>
  );
}
