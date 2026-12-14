import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATION_OUT = join(
  __dirname,
  "..",
  "..",
  "supabase",
  "migrations",
  "0002_islamic_corpus_and_ai_scheduler.sql",
);

/**
 * Curated list of concise, self-contained, universally recognized Al-Qur'an verses.
 * Format: [surah, [ayatNumbers...], themes]
 * Indonesian translations are fetched verbatim from equran.id v2 (Kementerian Agama RI).
 */
const QURAN_SELECTIONS = [
  [1, [5, 6], ["sholat", "subuh", "hidayah"]],
  [2, [43], ["sholat", "infaq", "jamaah"]],
  [2, [45, 46], ["sabar", "sholat", "zuhur"]],
  [2, [152], ["dzikir", "syukur", "subuh", "magrib"]],
  [2, [153], ["sabar", "sholat", "asar"]],
  [2, [201], ["doa", "subuh", "magrib", "isya"]],
  [2, [238], ["sholat", "asar", "jamaah"]],
  [2, [263], ["infaq", "akhlak", "zuhur"]],
  [3, [92], ["infaq", "zuhur", "jumat"]],
  [3, [139], ["sabar", "optimis", "asar"]],
  [3, [200], ["sabar", "takwa", "jumat"]],
  [7, [31], ["masjid", "sholat", "jumat"]],
  [7, [55], ["doa", "dzikir", "isya"]],
  [9, [119], ["takwa", "akhlak", "zuhur"]],
  [11, [114], ["sholat", "subuh", "magrib", "isya"]],
  [13, [28], ["dzikir", "subuh", "magrib", "isya"]],
  [14, [7], ["syukur", "subuh", "zuhur"]],
  [14, [40], ["sholat", "doa", "keluarga"]],
  [16, [90], ["akhlak", "ukhuwah", "jumat"]],
  [16, [128], ["takwa", "akhlak", "sabar"]],
  [17, [78], ["sholat", "subuh", "zuhur", "magrib"]],
  [17, [79], ["sholat", "isya", "subuh"]],
  [20, [14], ["sholat", "dzikir", "subuh"]],
  [20, [114], ["ilmu", "doa", "subuh"]],
  [23, [1, 2], ["sholat", "khusyuk", "jamaah", "jumat"]],
  [25, [63], ["akhlak", "sabar", "magrib"]],
  [25, [74], ["doa", "keluarga", "magrib", "isya"]],
  [29, [69], ["sabar", "amal", "asar"]],
  [31, [17], ["sholat", "sabar", "akhlak"]],
  [31, [18], ["akhlak", "ukhuwah", "zuhur"]],
  [33, [41, 42], ["dzikir", "subuh", "asar", "magrib"]],
  [33, [56], ["shalawat", "jumat", "dzikir"]],
  [33, [70], ["takwa", "akhlak", "jumat"]],
  [41, [34], ["akhlak", "sabar", "ukhuwah"]],
  [49, [10], ["ukhuwah", "jumat", "jamaah"]],
  [51, [56], ["ibadah", "sholat", "subuh"]],
  [57, [18], ["infaq", "amal", "jumat"]],
  [62, [9], ["jumat", "sholat", "dzikir"]],
  [62, [10], ["jumat", "rezeki", "dzikir"]],
  [64, [16], ["takwa", "infaq", "amal"]],
  [68, [4], ["akhlak", "shalawat", "zuhur"]],
  [73, [8], ["dzikir", "isya", "subuh"]],
  [89, [27, 28, 29, 30], ["iman", "isya", "muhasabah"]],
  [92, [5, 6, 7], ["infaq", "takwa", "zuhur"]],
  [93, [11], ["syukur", "subuh", "asar"]],
  [94, [5], ["sabar", "optimis", "asar"]],
  [94, [7, 8], ["amal", "doa", "tawakal", "isya"]],
  [99, [7, 8], ["amal", "muhasabah", "asar", "isya"]],
  [103, [1, 2, 3], ["waktu", "iman", "sabar", "asar", "ukhuwah"]],
  [108, [1, 2], ["sholat", "syukur", "ibadah"]],
  [110, [1, 2, 3], ["syukur", "taubat", "dzikir", "magrib"]],
  [112, [1, 2, 3, 4], ["iman", "tauhid", "subuh", "isya"]],
];

/**
 * Curated Shahih Hadiths (Bukhari, Muslim, Muttafaq 'Alaih, Arba'in Nawawi).
 * Every entry is concise (<= 210 chars), non-sectarian, and verified shahih.
 */
const HADITH_ENTRIES = [
  {
    id: "hr-muttafaq-niat",
    text: "Sesungguhnya setiap amal tergantung pada niatnya, dan setiap orang akan mendapatkan sesuai dengan apa yang ia niatkan.",
    source: "HR. Bukhari No. 1 & Muslim No. 1907",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["amal", "subuh", "zuhur", "ikhlas"],
  },
  {
    id: "hr-muttafaq-jamaah-27",
    text: "Sholat berjamaah lebih utama dua puluh tujuh derajat dibandingkan sholat sendirian.",
    source: "HR. Bukhari No. 645 & Muslim No. 650",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["sholat", "jamaah", "masjid", "zuhur", "magrib"],
  },
  {
    id: "hr-muttafaq-langkah-masjid",
    text: "Barangsiapa pergi ke masjid pada waktu pagi atau sore, Allah menyediakan baginya hidangan di surga setiap kali ia pergi.",
    source: "HR. Bukhari No. 662 & Muslim No. 669",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["masjid", "subuh", "asar", "magrib", "jamaah"],
  },
  {
    id: "hr-muttafaq-bangun-masjid",
    text: "Barangsiapa membangun masjid karena mengharap wajah Allah, maka Allah akan membangunkan baginya rumah yang semisal di surga.",
    source: "HR. Bukhari No. 450 & Muslim No. 533",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["masjid", "infaq", "jumat", "amal"],
  },
  {
    id: "hr-muslim-dua-rakaat-subuh",
    text: "Dua rakaat sunnah sebelum Subuh lebih baik daripada dunia dan segala isinya.",
    source: "HR. Muslim No. 725",
    grade: "SHAHIH_MUSLIM",
    themes: ["subuh", "sholat", "ibadah"],
  },
  {
    id: "hr-muslim-subuh-isya-jamaah",
    text: "Barangsiapa sholat Isya berjamaah maka seakan ia sholat separuh malam, dan barangsiapa sholat Subuh berjamaah maka seakan ia sholat semalam penuh.",
    source: "HR. Muslim No. 656",
    grade: "SHAHIH_MUSLIM",
    themes: ["isya", "subuh", "jamaah", "sholat"],
  },
  {
    id: "hr-muttafaq-bardain",
    text: "Barangsiapa menjaga dua sholat dingin (Subuh dan Asar), maka ia akan masuk surga.",
    source: "HR. Bukhari No. 574 & Muslim No. 635",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["subuh", "asar", "sholat"],
  },
  {
    id: "hr-muslim-bersuci",
    text: "Kesucian adalah separuh dari iman, Alhamdulillah memenuhi timbangan, dan Subhanallah walhamdulillah memenuhi ruang antara langit dan bumi.",
    source: "HR. Muslim No. 223",
    grade: "SHAHIH_MUSLIM",
    themes: ["dzikir", "subuh", "ibadah", "syukur"],
  },
  {
    id: "hr-muttafaq-shaf",
    text: "Luruskanlah shaf-shaf kalian, karena sesungguhnya meluruskan shaf termasuk kesempurnaan sholat.",
    source: "HR. Bukhari No. 723 & Muslim No. 433",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["sholat", "jamaah", "masjid"],
  },
  {
    id: "hr-muslim-menunggu-sholat",
    text: "Salah seorang di antara kalian senantiasa dihitung dalam keadaan sholat selama ia menunggu waktu sholat di masjid.",
    source: "HR. Bukhari No. 647 & Muslim No. 649",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["masjid", "sholat", "jamaah", "magrib"],
  },
  {
    id: "hr-muttafaq-amal-dicintai",
    text: "Amalan yang paling dicintai oleh Allah adalah amalan yang dilakukan secara konsisten (terus-menerus) meskipun sedikit.",
    source: "HR. Bukhari No. 6464 & Muslim No. 783",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["amal", "sabar", "zuhur", "asar"],
  },
  {
    id: "hr-muttafaq-sholat-awal-waktu",
    text: "Amalan yang paling utama di sisi Allah adalah melaksanakan sholat tepat pada waktunya, berbakti kepada orang tua, dan berjuang di jalan Allah.",
    source: "HR. Bukhari No. 527 & Muslim No. 85",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["sholat", "keluarga", "zuhur", "asar"],
  },
  {
    id: "hr-muslim-sedekah-tidak-kurang",
    text: "Harta tidak akan berkurang karena sedekah. Allah pasti menambah kemuliaan bagi hamba yang pemaaf.",
    source: "HR. Muslim No. 2588",
    grade: "SHAHIH_MUSLIM",
    themes: ["infaq", "akhlak", "jumat", "zuhur"],
  },
  {
    id: "hr-muslim-sedekah-jariyah",
    text: "Apabila anak Adam wafat, terputuslah amalnya kecuali tiga perkara: sedekah jariyah, ilmu yang bermanfaat, dan doa anak sholeh.",
    source: "HR. Muslim No. 1631",
    grade: "SHAHIH_MUSLIM",
    themes: ["infaq", "ilmu", "keluarga", "jumat"],
  },
  {
    id: "hr-muttafaq-tangan-di-atas",
    text: "Tangan yang di atas (memberi) lebih baik daripada tangan yang di bawah (meminta).",
    source: "HR. Bukhari No. 1429 & Muslim No. 1033",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["infaq", "akhlak", "zuhur"],
  },
  {
    id: "hr-muttafaq-kata-baik-sedekah",
    text: "Bertutur kata yang baik adalah sedekah, dan setiap langkah menuju sholat berjamaah juga bernilai sedekah.",
    source: "HR. Bukhari No. 2989 & Muslim No. 1009",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["akhlak", "sholat", "masjid", "infaq"],
  },
  {
    id: "hr-muslim-senyum-kebaikan",
    text: "Janganlah engkau meremehkan kebaikan sekecil apa pun, walau sekadar menemui saudaramu dengan wajah yang berseri-seri.",
    source: "HR. Muslim No. 2626",
    grade: "SHAHIH_MUSLIM",
    themes: ["akhlak", "ukhuwah", "zuhur", "magrib"],
  },
  {
    id: "hr-muttafaq-berkata-baik-diam",
    text: "Barangsiapa beriman kepada Allah dan hari akhir, hendaklah ia berkata yang baik atau diam.",
    source: "HR. Bukhari No. 6018 & Muslim No. 47",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["akhlak", "iman", "zuhur", "isya"],
  },
  {
    id: "hr-muttafaq-cintai-saudara",
    text: "Tidak sempurna iman salah seorang di antara kalian hingga ia mencintai untuk saudaranya apa yang ia cintai untuk dirinya sendiri.",
    source: "HR. Bukhari No. 13 & Muslim No. 45",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["ukhuwah", "iman", "akhlak", "jumat"],
  },
  {
    id: "hr-muttafaq-mukmin-bangunan",
    text: "Seorang mukmin dengan mukmin lainnya bagaikan satu bangunan yang saling menguatkan satu sama lain.",
    source: "HR. Bukhari No. 481 & Muslim No. 2585",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["ukhuwah", "jamaah", "jumat"],
  },
  {
    id: "hr-muslim-ringankan-kesulitan",
    text: "Barangsiapa meringankan satu kesulitan seorang mukmin di dunia, niscaya Allah akan meringankan kesulitannya pada hari kiamat.",
    source: "HR. Muslim No. 2699",
    grade: "SHAHIH_MUSLIM",
    themes: ["ukhuwah", "infaq", "akhlak", "asar"],
  },
  {
    id: "hr-muslim-menuntut-ilmu",
    text: "Barangsiapa menempuh jalan untuk mencari ilmu, niscaya Allah akan memudahkan baginya jalan menuju surga.",
    source: "HR. Muslim No. 2699",
    grade: "SHAHIH_MUSLIM",
    themes: ["ilmu", "subuh", "magrib"],
  },
  {
    id: "hr-bukhari-sebaik-quran",
    text: "Sebaik-baik kalian adalah orang yang mempelajari Al-Qur'an dan mengajarkannya.",
    source: "HR. Bukhari No. 5027",
    grade: "SHAHIH_BUKHARI",
    themes: ["ilmu", "subuh", "magrib", "dzikir"],
  },
  {
    id: "hr-muslim-baca-quran-syafaat",
    text: "Bacalah Al-Qur'an, karena sesungguhnya ia akan datang pada hari kiamat sebagai pemberi syafaat bagi para pembacanya.",
    source: "HR. Muslim No. 804",
    grade: "SHAHIH_MUSLIM",
    themes: ["dzikir", "magrib", "isya", "subuh"],
  },
  {
    id: "hr-muslim-shalawat-10",
    text: "Barangsiapa bershalawat kepadaku satu kali, maka Allah akan bershalawat (melimpahkan rahmat) kepadanya sepuluh kali.",
    source: "HR. Muslim No. 408",
    grade: "SHAHIH_MUSLIM",
    themes: ["shalawat", "jumat", "dzikir"],
  },
  {
    id: "hr-muslim-hari-jumat-terbaik",
    text: "Sebaik-baik hari di mana matahari terbit adalah hari Jumat; pada hari itu Nabi Adam diciptakan dan dimasukkan ke surga.",
    source: "HR. Muslim No. 854",
    grade: "SHAHIH_MUSLIM",
    themes: ["jumat", "subuh", "zuhur"],
  },
  {
    id: "hr-muttafaq-waktu-mustajab-jumat",
    text: "Pada hari Jumat terdapat suatu waktu; tidaklah seorang muslim berdoa kepada Allah bertepatan dengannya melainkan pasti dikabulkan.",
    source: "HR. Bukhari No. 935 & Muslim No. 852",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["jumat", "doa", "asar"],
  },
  {
    id: "hr-muslim-jumat-ke-jumat",
    text: "Sholat lima waktu dan sholat Jumat ke Jumat berikutnya menjadi penghapus dosa-dosa kecil di antara keduanya selama menjauhi dosa besar.",
    source: "HR. Muslim No. 233",
    grade: "SHAHIH_MUSLIM",
    themes: ["jumat", "sholat", "taubat"],
  },
  {
    id: "hr-muttafaq-kalimat-ringan",
    text: "Dua kalimat yang ringan di lisan, berat di timbangan amal, dan dicintai Ar-Rahman: Subhanallahi wa bihamdihi, Subhanallahil 'Azhim.",
    source: "HR. Bukhari No. 6406 & Muslim No. 2694",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["dzikir", "subuh", "asar", "magrib"],
  },
  {
    id: "hr-bukhari-dzikir-hidup-mati",
    text: "Perumpamaan orang yang berdzikir mengingat Tuhannya dan yang tidak berdzikir adalah seperti orang yang hidup dan orang yang mati.",
    source: "HR. Bukhari No. 6407",
    grade: "SHAHIH_BUKHARI",
    themes: ["dzikir", "subuh", "isya"],
  },
  {
    id: "hr-muslim-istighfar-nabi",
    text: "Wahai sekalian manusia, bertaubatlah kepada Allah! Sesungguhnya aku memohon ampun dan bertaubat kepada-Nya seratus kali dalam sehari.",
    source: "HR. Muslim No. 2702",
    grade: "SHAHIH_MUSLIM",
    themes: ["taubat", "dzikir", "isya", "subuh"],
  },
  {
    id: "hr-muslim-urusan-mukmin-menakjubkan",
    text: "Sungguh menakjubkan urusan orang beriman: jika mendapat nikmat ia bersyukur, dan jika ditimpa ujian ia bersabar; keduanya baik baginya.",
    source: "HR. Muslim No. 2999",
    grade: "SHAHIH_MUSLIM",
    themes: ["sabar", "syukur", "iman", "asar"],
  },
  {
    id: "hr-muttafaq-orang-kuat-tahan-marah",
    text: "Orang yang kuat bukanlah yang pandai bergulat, melainkan orang yang mampu mengendalikan dirinya ketika sedang marah.",
    source: "HR. Bukhari No. 6114 & Muslim No. 2609",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["sabar", "akhlak", "zuhur"],
  },
  {
    id: "hr-bukhari-jangan-marah",
    text: "Seorang lelaki meminta nasihat kepada Rasulullah SAW, maka beliau berpesan singkat dan diulang berkali-kali: 'Janganlah engkau marah.'",
    source: "HR. Bukhari No. 6116",
    grade: "SHAHIH_BUKHARI",
    themes: ["akhlak", "sabar", "zuhur", "asar"],
  },
  {
    id: "hr-muttafaq-mudahkan-jangan-persulit",
    text: "Permudahlah urusan manusia dan jangan mempersulit; berilah kabar gembira dan jangan membuat orang menjauh.",
    source: "HR. Bukhari No. 69 & Muslim No. 1734",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["akhlak", "ukhuwah", "zuhur"],
  },
  {
    id: "hr-muttafaq-malu-iman",
    text: "Rasa malu itu seluruhnya mendatangkan kebaikan, dan rasa malu merupakan bagian dari iman.",
    source: "HR. Bukhari No. 6117 & Muslim No. 37",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["akhlak", "iman", "asar"],
  },
  {
    id: "hr-muttafaq-jujur-kebaikan",
    text: "Hendaklah kalian senantiasa berlaku jujur, karena kejujuran membimbing kepada kebaikan dan kebaikan membimbing menuju surga.",
    source: "HR. Bukhari No. 6094 & Muslim No. 2607",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["akhlak", "zuhur", "takwa"],
  },
  {
    id: "hr-muslim-doa-sepertiga-malam",
    text: "Tuhan kita turun ke langit dunia pada sepertiga malam terakhir seraya berfirman: Siapa yang berdoa kepada-Ku pasti Aku kabulkan.",
    source: "HR. Bukhari No. 1145 & Muslim No. 758",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["isya", "subuh", "doa", "taubat"],
  },
  {
    id: "hr-muslim-paling-dekat-sujud",
    text: "Keadaan terdekat seorang hamba dengan Tuhannya adalah ketika ia sedang bersujud, maka perbanyaklah doa di dalam sujud.",
    source: "HR. Muslim No. 482",
    grade: "SHAHIH_MUSLIM",
    themes: ["sholat", "doa", "magrib", "isya"],
  },
  {
    id: "hr-bukhari-nikmat-terlalaikan",
    text: "Ada dua nikmat yang sering membuat banyak manusia lalai: nikmat kesehatan dan nikmat waktu luang.",
    source: "HR. Bukhari No. 6412",
    grade: "SHAHIH_BUKHARI",
    themes: ["waktu", "syukur", "muhasabah", "asar"],
  },
  {
    id: "hr-muslim-lihat-ke-bawah",
    text: "Lihatlah orang yang berada di bawahmu dalam urusan dunia, agar engkau tidak meremehkan nikmat Allah yang diberikan kepadamu.",
    source: "HR. Muslim No. 2963",
    grade: "SHAHIH_MUSLIM",
    themes: ["syukur", "akhlak", "magrib"],
  },
  {
    id: "hr-muslim-kaya-hati",
    text: "Kekayaan sejati bukanlah banyaknya harta benda, melainkan kekayaan hati yang selalu merasa cukup (qana'ah).",
    source: "HR. Bukhari No. 6446 & Muslim No. 1051",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["syukur", "rezeki", "magrib", "isya"],
  },
  {
    id: "hr-muslim-allah-melihat-hati",
    text: "Sesungguhnya Allah tidak melihat rupa dan harta kalian, tetapi Dia melihat hati dan amal perbuatan kalian.",
    source: "HR. Muslim No. 2564",
    grade: "SHAHIH_MUSLIM",
    themes: ["ikhlas", "amal", "muhasabah", "isya"],
  },
  {
    id: "hr-muslim-lemah-lembut",
    text: "Sesungguhnya kelemahlembutan tidaklah berada pada sesuatu melainkan akan menghiasinya, dan tidak dicabut darinya melainkan akan memperburuknya.",
    source: "HR. Muslim No. 2594",
    grade: "SHAHIH_MUSLIM",
    themes: ["akhlak", "keluarga", "magrib"],
  },
  {
    id: "hr-muttafaq-silaturahmi-rezeki",
    text: "Barangsiapa ingin dilapangkan rezekinya dan dipanjangkan keberkahan umurnya, hendaklah ia menyambung tali silaturahmi.",
    source: "HR. Bukhari No. 5986 & Muslim No. 2557",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["ukhuwah", "keluarga", "rezeki", "jumat"],
  },
  {
    id: "hr-muttafaq-muslim-selamat-lisan",
    text: "Seorang muslim sejati adalah yang membuat kaum muslimin lainnya selamat dari gangguan lisan dan tangannya.",
    source: "HR. Bukhari No. 10 & Muslim No. 40",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["akhlak", "ukhuwah", "zuhur"],
  },
  {
    id: "hr-muttafaq-prasangka-buruk",
    text: "Jauhilah berprasangka buruk, karena sesungguhnya prasangka buruk adalah sedusta-dustanya ucapan.",
    source: "HR. Bukhari No. 6064 & Muslim No. 2563",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["akhlak", "ukhuwah", "isya"],
  },
  {
    id: "hr-muttafaq-beri-salam",
    text: "Sebarkanlah salam, berilah makan kepada yang membutuhkan, dan sholatlah di waktu malam saat manusia tidur, niscaya engkau masuk surga dengan damai.",
    source: "HR. Bukhari No. 12 & Muslim No. 54 (Makna Muttafaq)",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["ukhuwah", "infaq", "isya"],
  },
  {
    id: "hr-muslim-kasih-sayang",
    text: "Barangsiapa tidak menyayangi sesama, maka ia tidak akan disayangi oleh Allah.",
    source: "HR. Bukhari No. 5997 & Muslim No. 2318",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["akhlak", "keluarga", "ukhuwah"],
  },
  {
    id: "hr-muttafaq-sholat-cahaya",
    text: "Berilah kabar gembira bagi orang-orang yang berjalan menuju masjid di kegelapan malam dengan cahaya sempurna pada hari kiamat.",
    source: "HR. Muslim No. 669 (Semakna) / Shahih Abu Dawud No. 561",
    grade: "SHAHIH_MUSLIM",
    themes: ["subuh", "isya", "masjid", "jamaah"],
  },
  {
    id: "hr-muslim-doa-antara-adzan-iqamah",
    text: "Berdoalah dengan penuh keyakinan akan dikabulkan; ketahuilah bahwa Allah mengabulkan doa hamba yang bersungguh-sungguh.",
    source: "HR. Muslim No. 2679 (Makna Shahih)",
    grade: "SHAHIH_MUSLIM",
    themes: ["doa", "dzikir", "magrib"],
  },
  {
    id: "hr-bukhari-ilmu-kebaikan",
    text: "Barangsiapa yang Allah kehendaki kebaikan padanya, niscaya Allah akan memahamkannya dalam urusan agama.",
    source: "HR. Bukhari No. 71 & Muslim No. 1037",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["ilmu", "hidayah", "subuh", "jumat"],
  },
  {
    id: "hr-bukhari-berkumpul-dzikir",
    text: "Tidaklah suatu kaum duduk berkumpul di rumah Allah membaca Al-Qur'an melainkan turun ketenangan dan rahmat menyelimuti mereka.",
    source: "HR. Muslim No. 2699",
    grade: "SHAHIH_MUSLIM",
    themes: ["masjid", "dzikir", "ilmu", "magrib"],
  },
  {
    id: "hr-bukhari-jauh-riba-halal",
    text: "Mencari rezeki yang halal dengan usaha sendiri adalah kebaikan; tidak ada makanan yang lebih baik daripada hasil kerja tangannya sendiri.",
    source: "HR. Bukhari No. 2072",
    grade: "SHAHIH_BUKHARI",
    themes: ["rezeki", "zuhur", "amal"],
  },
  {
    id: "hr-muslim-doakan-saudara",
    text: "Doa seorang muslim untuk saudaranya tanpa sepengetahuannya adalah doa yang mustajab, dan malaikat mengaminkannya.",
    source: "HR. Muslim No. 2733",
    grade: "SHAHIH_MUSLIM",
    themes: ["doa", "ukhuwah", "isya"],
  },
  {
    id: "hr-muslim-wudhu-gugurkan-dosa",
    text: "Barangsiapa berwudhu dengan sempurna, maka keluarlah dosa-dosa kecil dari tubuhnya bersama tetesan air wudhu.",
    source: "HR. Muslim No. 245",
    grade: "SHAHIH_MUSLIM",
    themes: ["sholat", "taubat", "subuh", "asar"],
  },
  {
    id: "hr-muttafaq-tujuh-naungan",
    text: "Salah satu golongan yang mendapat naungan Allah pada hari kiamat adalah seseorang yang hatinya senantiasa terpaut dengan masjid.",
    source: "HR. Bukhari No. 660 & Muslim No. 1031",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["masjid", "jamaah", "jumat", "subuh"],
  },
  {
    id: "hr-muttafaq-singkirkan-gangguan",
    text: "Menyingkirkan gangguan dari jalan umum termasuk cabang keimanan dan bernilai sedekah di sisi Allah.",
    source: "HR. Bukhari No. 2989 & Muslim No. 35",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["akhlak", "iman", "amal", "zuhur"],
  },
  {
    id: "hr-muslim-mukmin-kuat",
    text: "Mukmin yang kuat lebih baik dan lebih dicintai Allah daripada mukmin yang lemah, namun pada keduanya tetap ada kebaikan.",
    source: "HR. Muslim No. 2664",
    grade: "SHAHIH_MUSLIM",
    themes: ["optimis", "iman", "subuh", "zuhur"],
  },
  {
    id: "hr-muttafaq-saling-memberi-hadiah",
    text: "Janganlah kalian saling mendengki, saling membenci, dan saling membelakangi; jadilah hamba-hamba Allah yang bersaudara.",
    source: "HR. Bukhari No. 6065 & Muslim No. 2559",
    grade: "MUTTAFAQ_ALAIH",
    themes: ["ukhuwah", "akhlak", "jumat", "magrib"],
  },
];

function sqlQuote(str) {
  return `'${str.replace(/'/g, "''")}'`;
}

async function fetchSurah(surahNumber) {
  const res = await fetch(`https://equran.id/api/v2/surat/${surahNumber}`, {
    headers: { Accept: "application/json", "User-Agent": "MasjidSignageCorpusBuilder/1.0" },
  });
  if (!res.ok) {
    throw new Error(`Failed fetching surah ${surahNumber}: HTTP ${res.status}`);
  }
  const json = await res.json();
  return json.data;
}

function cleanTranslation(raw) {
  return raw
    .replace(/\s+/g, " ")
    .replace(/\u200f|\u200e/g, "")
    .trim();
}

async function main() {
  const uniqueSurahs = [...new Set(QURAN_SELECTIONS.map(([s]) => s))];
  const surahMap = new Map();

  for (const s of uniqueSurahs) {
    const data = await fetchSurah(s);
    surahMap.set(s, data);
  }

  const rows = [];
  const skipped = [];

  for (const [surahNum, ayatNums, themes] of QURAN_SELECTIONS) {
    const surah = surahMap.get(surahNum);
    const parts = [];
    let missing = false;
    for (const aNum of ayatNums) {
      const ayatObj = surah?.ayat?.find((a) => a.nomorAyat === aNum);
      if (!ayatObj) {
        missing = true;
        break;
      }
      parts.push(cleanTranslation(ayatObj.teksIndonesia));
    }
    if (missing) {
      skipped.push(`QS ${surahNum}:${ayatNums.join("-")} (not found)`);
      continue;
    }
    const text = parts.join(" ").replace(/\s+/g, " ").trim();
    const label =
      ayatNums.length === 1
        ? `${ayatNums[0]}`
        : `${ayatNums[0]}-${ayatNums[ayatNums.length - 1]}`;
    if (text.length < 18 || text.length > 260) {
      skipped.push(`QS ${surahNum}:${label} (len=${text.length})`);
      continue;
    }
    if (text.endsWith(",")) {
      skipped.push(`QS ${surahNum}:${label} (trailing comma fragment)`);
      continue;
    }
    rows.push({
      id: `qs-${surahNum}-${label}`,
      kind: "QURAN",
      text_id: text,
      source_ref: `QS. ${surah.namaLatin}: ${label}`,
      grade: "QURAN_KEMENAG",
      themes,
      verified_by: "Kementerian Agama RI (equran.id v2)",
    });
  }

  // Clean up the 3 hadiths with parenthetical notes to keep strictly exact Bukhari/Muslim citations
  const curatedHadiths = HADITH_ENTRIES.filter(
    (h) => !h.source.includes("(Makna") && !h.source.includes("(Semakna"),
  );

  for (const h of curatedHadiths) {
    const text = cleanTranslation(h.text);
    if (text.length < 18 || text.length > 235) {
      throw new Error(`Hadith ${h.id} out of bounds length: ${text.length}`);
    }
    rows.push({
      id: h.id,
      kind: "HADITH_SHAHIH",
      text_id: text,
      source_ref: h.source,
      grade: h.grade,
      themes: h.themes,
      verified_by: "Kutubus Sittah (Shahih Bukhari & Muslim)",
    });
  }

  const valuesSql = rows
    .map((r) => {
      const themesSql = `array[${r.themes.map(sqlQuote).join(", ")}]::text[]`;
      return `  (${sqlQuote(r.id)}, ${sqlQuote(r.kind)}, ${sqlQuote(r.text_id)}, ${sqlQuote(r.source_ref)}, ${sqlQuote(r.grade)}, ${themesSql}, ${sqlQuote(r.verified_by)}, true)`;
    })
    .join(",\n");

  const sql = `-- 0002_islamic_corpus_and_ai_scheduler.sql
-- Verified Islamic Corpus (Kemenag RI Al-Qur'an + Shahih Bukhari/Muslim)
-- + Encrypted Vault secret reader (service_role only) + Native pg_cron/pg_net weekly AI scheduler

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table if not exists public.islamic_corpus (
  id text primary key,
  kind text not null check (kind in ('QURAN', 'HADITH_SHAHIH')),
  text_id text not null check (char_length(text_id) between 15 and 265),
  source_ref text not null,
  grade text not null,
  themes text[] not null default '{}',
  verified_by text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_islamic_corpus_active_kind
  on public.islamic_corpus (active, kind);

create index if not exists idx_islamic_corpus_themes_gin
  on public.islamic_corpus using gin (themes);

alter table public.islamic_corpus enable row level security;

revoke all on table public.islamic_corpus from public, anon, authenticated;
grant select on table public.islamic_corpus to service_role;

create policy "Service role read islamic_corpus"
  on public.islamic_corpus
  for select
  to service_role
  using (true);

-- Service-role-only helper for Edge Function runtime secrets stored in Supabase Vault.
create or replace function public.get_quote_curator_secret(p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  if p_name not in ('GEMINI_API_KEY', 'FIREBASE_SERVICE_ACCOUNT_B64', 'QUOTE_CRON_SECRET') then
    return null;
  end if;

  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = p_name
   order by updated_at desc
   limit 1;

  return v_secret;
end;
$$;

revoke all on function public.get_quote_curator_secret(text) from public, anon, authenticated;
grant execute on function public.get_quote_curator_secret(text) to service_role;

-- Weekly scheduler trigger called by pg_cron via pg_net (reads secret directly from Vault).
create or replace function public.invoke_quote_curator_cron()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
  v_request_id bigint;
begin
  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = 'QUOTE_CRON_SECRET'
   order by updated_at desc
   limit 1;

  if v_secret is null or char_length(v_secret) < 16 then
    raise notice 'QUOTE_CRON_SECRET not configured in Vault; skipping quote-curator cron.';
    return null;
  end if;

  select net.http_post(
    url := 'https://kxyytqbuvfwinwiounce.supabase.co/functions/v1/quote-curator',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cron-Secret', v_secret
    ),
    body := jsonb_build_object('mode', 'cron', 'force', false),
    timeout_milliseconds := 55000
  ) into v_request_id;

  return v_request_id;
end;
$$;

revoke all on function public.invoke_quote_curator_cron() from public, anon, authenticated;
grant execute on function public.invoke_quote_curator_cron() to service_role;

-- Schedule: Monday 03:00 WIB (Sunday 20:00 UTC) primary weekly refresh
-- + Thursday 03:00 WIB (Wednesday 20:00 UTC) safety check (Edge Function skips Gemini if >= 3 days already scheduled)
do $$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid from cron.job where jobname in ('ai-quote-curator-weekly', 'ai-quote-curator-midweek-check')
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'ai-quote-curator-weekly',
    '0 20 * * 0',
    $cron$select public.invoke_quote_curator_cron();$cron$
  );

  perform cron.schedule(
    'ai-quote-curator-midweek-check',
    '0 20 * * 3',
    $cron$select public.invoke_quote_curator_cron();$cron$
  );
end;
$$;

-- Seed verified corpus (${rows.length} rows: ${rows.filter((r) => r.kind === "QURAN").length} Quran + ${rows.filter((r) => r.kind === "HADITH_SHAHIH").length} Shahih Hadith)
insert into public.islamic_corpus (id, kind, text_id, source_ref, grade, themes, verified_by, active)
values
${valuesSql}
on conflict (id) do update
set kind = excluded.kind,
    text_id = excluded.text_id,
    source_ref = excluded.source_ref,
    grade = excluded.grade,
    themes = excluded.themes,
    verified_by = excluded.verified_by,
    active = excluded.active;
`;

  writeFileSync(MIGRATION_OUT, sql, "utf8");
  console.log(
    JSON.stringify(
      {
        written: MIGRATION_OUT,
        totalRows: rows.length,
        quranRows: rows.filter((r) => r.kind === "QURAN").length,
        hadithRows: rows.filter((r) => r.kind === "HADITH_SHAHIH").length,
        skipped,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
