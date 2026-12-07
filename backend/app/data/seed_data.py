"""
=========================================================================
 SEED DATA GYM — data awal makanan, latihan, program, dan FAQ
=========================================================================
Dipakai untuk dua hal:
  1. Isi awal database (python -m scripts.init_db)
  2. Cadangan offline kalau DATABASE_URL di backend/.env kosong

Setelah database terisi, DATABASE adalah sumber utama. Tambah/ubah data
lewat Supabase (Table Editor). init_db hanya menambahkan entri yang belum
ada dan tidak pernah menimpa data yang sudah ada di database.
=========================================================================
"""

# =========================================================================
# 1. DATASET MAKANAN
# =========================================================================

FOODS = {
    "dada_ayam":        {"kategori": "protein", "protein": 31,  "karbo": 0,   "lemak": 3.6, "kalori": 165, "unit": "100g"},
    "telur_utuh":       {"kategori": "protein", "protein": 6,   "karbo": 0.6, "lemak": 5,   "kalori": 78,  "unit": "1 butir"},
    "putih_telur":      {"kategori": "protein", "protein": 3.6, "karbo": 0.2, "lemak": 0,   "kalori": 17,  "unit": "1 butir"},
    "ikan_salmon":      {"kategori": "protein", "protein": 20,  "karbo": 0,   "lemak": 13,  "kalori": 208, "unit": "100g"},
    "ikan_tuna":        {"kategori": "protein", "protein": 26,  "karbo": 0,   "lemak": 1,   "kalori": 116, "unit": "100g"},
    "ikan_lele":        {"kategori": "protein", "protein": 18,  "karbo": 0,   "lemak": 5,   "kalori": 116, "unit": "100g"},
    "daging_sapi_lean": {"kategori": "protein", "protein": 26,  "karbo": 0,   "lemak": 10,  "kalori": 217, "unit": "100g"},
    "udang":            {"kategori": "protein", "protein": 24,  "karbo": 0.2, "lemak": 0.3, "kalori": 99,  "unit": "100g"},
    "susu_sapi":        {"kategori": "protein", "protein": 3.4, "karbo": 5,   "lemak": 1,   "kalori": 42,  "unit": "100ml"},
    "whey_protein":     {"kategori": "protein", "protein": 24,  "karbo": 3,   "lemak": 1.5, "kalori": 120, "unit": "1 scoop"},
    "greek_yogurt":     {"kategori": "protein", "protein": 10,  "karbo": 4,   "lemak": 0.4, "kalori": 59,  "unit": "100g"},
    "dada_kalkun":      {"kategori": "protein", "protein": 29,  "karbo": 0,   "lemak": 1,   "kalori": 135, "unit": "100g"},
    "ikan_kembung":     {"kategori": "protein", "protein": 22,  "karbo": 0,   "lemak": 10,  "kalori": 190, "unit": "100g"},
    "cottage_cheese":   {"kategori": "protein", "protein": 11,  "karbo": 3.4, "lemak": 4.3, "kalori": 98,  "unit": "100g"},
    "tahu":             {"kategori": "protein", "protein": 8,   "karbo": 2,   "lemak": 4.8, "kalori": 76,  "unit": "100g"},
    "tempe":            {"kategori": "protein", "protein": 19,  "karbo": 9,   "lemak": 11,  "kalori": 193, "unit": "100g"},
    "kacang_almond":    {"kategori": "protein", "protein": 21,  "karbo": 22,  "lemak": 49,  "kalori": 579, "unit": "100g"},
    "edamame":          {"kategori": "protein", "protein": 11,  "karbo": 10,  "lemak": 5,   "kalori": 121, "unit": "100g"},
    "kacang_merah":     {"kategori": "protein", "protein": 9,   "karbo": 23,  "lemak": 0.5, "kalori": 127, "unit": "100g"},
    "nasi_putih":       {"kategori": "karbo",   "protein": 2.7, "karbo": 28,  "lemak": 0.3, "kalori": 130, "unit": "100g"},
    "nasi_merah":       {"kategori": "karbo",   "protein": 2.6, "karbo": 23,  "lemak": 0.9, "kalori": 111, "unit": "100g"},
    "ubi_jalar":        {"kategori": "karbo",   "protein": 1.6, "karbo": 20,  "lemak": 0.1, "kalori": 86,  "unit": "100g"},
    "kentang":          {"kategori": "karbo",   "protein": 2,   "karbo": 17,  "lemak": 0.1, "kalori": 77,  "unit": "100g"},
    "oatmeal":          {"kategori": "karbo",   "protein": 13,  "karbo": 68,  "lemak": 7,   "kalori": 389, "unit": "100g"},
    "roti_gandum":      {"kategori": "karbo",   "protein": 13,  "karbo": 41,  "lemak": 4.2, "kalori": 247, "unit": "100g"},
    "pisang":           {"kategori": "karbo",   "protein": 1.1, "karbo": 23,  "lemak": 0.3, "kalori": 89,  "unit": "1 buah"},
    "quinoa":           {"kategori": "karbo",   "protein": 4.4, "karbo": 21,  "lemak": 1.9, "kalori": 120, "unit": "100g"},
    "jagung":           {"kategori": "karbo",   "protein": 3.3, "karbo": 19,  "lemak": 1.4, "kalori": 96,  "unit": "100g"},
    "alpukat":          {"kategori": "lemak",   "protein": 2,   "karbo": 9,   "lemak": 15,  "kalori": 160, "unit": "100g"},
    "minyak_zaitun":    {"kategori": "lemak",   "protein": 0,   "karbo": 0,   "lemak": 14,  "kalori": 119, "unit": "1 sdm"},
    "kacang_mete":      {"kategori": "lemak",   "protein": 18,  "karbo": 30,  "lemak": 44,  "kalori": 553, "unit": "100g"},
    "brokoli":          {"kategori": "sayur",   "protein": 2.8, "karbo": 7,   "lemak": 0.4, "kalori": 34,  "unit": "100g"},
    "bayam":            {"kategori": "sayur",   "protein": 2.9, "karbo": 3.6, "lemak": 0.4, "kalori": 23,  "unit": "100g"},
    "buncis":           {"kategori": "sayur",   "protein": 1.8, "karbo": 7,   "lemak": 0.1, "kalori": 31,  "unit": "100g"},
    "wortel":           {"kategori": "sayur",   "protein": 0.9, "karbo": 10,  "lemak": 0.2, "kalori": 41,  "unit": "100g"},
    "kembang_kol":      {"kategori": "sayur",   "protein": 1.9, "karbo": 5,   "lemak": 0.3, "kalori": 25,  "unit": "100g"},
    "timun":            {"kategori": "sayur",   "protein": 0.7, "karbo": 3.6, "lemak": 0.1, "kalori": 15,  "unit": "100g"},
    "selada":           {"kategori": "sayur",   "protein": 1.4, "karbo": 2.9, "lemak": 0.2, "kalori": 15,  "unit": "100g"},
    "tomat":            {"kategori": "sayur",   "protein": 0.9, "karbo": 3.9, "lemak": 0.2, "kalori": 18,  "unit": "100g"},
}


# =========================================================================
# 2. DATASET LATIHAN
# =========================================================================

EXERCISES = {
    "dada":     [{"nama": "Bench Press", "set": 4, "rep": "8-10"}, {"nama": "Incline Dumbbell Press", "set": 3, "rep": "10-12"}, {"nama": "Chest Fly", "set": 3, "rep": "12-15"}, {"nama": "Push Up", "set": 3, "rep": "max"}],
    "punggung": [{"nama": "Deadlift", "set": 4, "rep": "6-8"}, {"nama": "Lat Pulldown", "set": 3, "rep": "10-12"}, {"nama": "Barbell Row", "set": 3, "rep": "8-10"}, {"nama": "Pull Up", "set": 3, "rep": "max"}],
    "kaki":     [{"nama": "Squat", "set": 4, "rep": "8-10"}, {"nama": "Leg Press", "set": 3, "rep": "10-12"}, {"nama": "Lunges", "set": 3, "rep": "12 per kaki"}, {"nama": "Leg Curl", "set": 3, "rep": "12-15"}],
    "bahu":     [{"nama": "Overhead Press", "set": 4, "rep": "8-10"}, {"nama": "Lateral Raise", "set": 3, "rep": "12-15"}, {"nama": "Front Raise", "set": 3, "rep": "12-15"}, {"nama": "Shrug", "set": 3, "rep": "12-15"}],
    "lengan":   [{"nama": "Barbell Curl", "set": 3, "rep": "10-12"}, {"nama": "Tricep Pushdown", "set": 3, "rep": "10-12"}, {"nama": "Hammer Curl", "set": 3, "rep": "10-12"}, {"nama": "Dips", "set": 3, "rep": "10-12"}],
    "perut":    [{"nama": "Plank", "set": 3, "rep": "60 detik"}, {"nama": "Hanging Leg Raise", "set": 3, "rep": "12-15"}, {"nama": "Cable Crunch", "set": 3, "rep": "15-20"}, {"nama": "Russian Twist", "set": 3, "rep": "20"}],
    "kardio":   [{"nama": "Treadmill Incline Walk", "set": 1, "rep": "20-30 menit"}, {"nama": "Cycling", "set": 1, "rep": "20-30 menit"}, {"nama": "HIIT Sprint", "set": 1, "rep": "15 menit"}, {"nama": "Jump Rope", "set": 1, "rep": "10 menit"}],
}

# Teknik tiap gerakan (kolom exercises.teknik) — dipakai Buddy supaya tips form tidak dikarang.
# Urutan isi: posisi awal, gerakan, napas, lalu kesalahan umum.
TEKNIK = {
    # --- dada ---
    "Bench Press": (
        "Dorong barbel ke atas sambil berbaring telentang di bench datar; melatih dada, bahu depan, dan trisep. "
        "Berbaring dengan mata tepat di bawah bar, kaki menapak rata di lantai. Tarik kedua bahu ke belakang dan ke "
        "bawah sampai dada membusung; bokong dan punggung atas tetap menempel bench. Genggam bar sedikit "
        "lebih lebar dari bahu, pergelangan lurus. Tarik napas, turunkan bar pelan dan terkendali ke dada bawah (sekitar "
        "garis puting) dengan siku 45-70 derajat dari badan, lalu dorong naik sambil buang napas sampai lengan lurus. "
        "Kesalahan umum: bar dipantulkan di dada, bokong terangkat, siku melebar 90 derajat, beban berat tanpa spotter."
    ),
    "Incline Dumbbell Press": (
        "Dorong dumbbell ke atas sambil bersandar di bench miring; menekankan dada atas, bahu depan, dan trisep. "
        "Atur sandaran bench 30-45 derajat. Bersandar dengan dumbbell di samping dada atas, bahu ditarik ke belakang, "
        "kaki menapak lantai. Dorong dumbbell ke atas dada atas sambil buang napas, lalu turunkan pelan sambil tarik "
        "napas sampai siku sedikit di bawah bench, siku sekitar 45 derajat dari badan. Kesalahan umum: sandaran terlalu "
        "tegak (jadi latihan bahu), punggung melengkung berlebihan, dumbbell dibenturkan di atas, turun terlalu cepat."
    ),
    "Chest Fly": (
        "Gerakan membuka-menutup lengan seperti memeluk; mengisolasi otot dada. "
        "Bisa dengan dumbbell di bench datar atau dengan cable. Mulai dengan lengan di depan/atas dada, siku sedikit "
        "ditekuk dan sudutnya dikunci sepanjang gerakan. Buka lengan ke samping membentuk busur lebar sambil tarik napas "
        "sampai dada terasa meregang (tangan kira-kira sejajar dada), lalu rapatkan lagi seperti memeluk pohon sambil "
        "buang napas. Kesalahan umum: siku ditekuk-diluruskan sehingga jadi gerakan press, turun terlalu dalam sampai "
        "bahu sakit, beban terlalu berat."
    ),
    "Push Up": (
        "Mendorong badan dari lantai dengan tangan tanpa alat; melatih dada, bahu, trisep, dan otot inti. "
        "Tangan sedikit lebih lebar dari bahu, badan lurus dari kepala sampai tumit dengan perut dan bokong dikencangkan. "
        "Turunkan badan sambil tarik napas sampai dada hampir menyentuh lantai, siku sekitar 45 derajat dari badan, "
        "lalu dorong naik sambil buang napas sampai lengan lurus. Kesalahan umum: pinggul turun atau menungging, kepala "
        "menunduk duluan, siku melebar 90 derajat, gerakan setengah-setengah. Masih terlalu berat? Mulai dari push up "
        "lutut atau tangan bertumpu di bangku."
    ),
    # --- punggung ---
    "Deadlift": (
        "Angkat barbel dari lantai sampai berdiri tegak; melatih punggung bawah, bokong, paha belakang, dan genggaman. "
        "Berdiri dengan bar di atas tengah telapak kaki, kaki selebar pinggul. Tekuk pinggul dan lutut, genggam bar tepat "
        "di luar lutut. Punggung netral (tidak membungkuk), dada naik, tarik napas dalam dan kencangkan perut. Dorong "
        "lantai dengan kaki sambil meluruskan pinggul dan lutut bersamaan, bar tetap menempel tulang kering dan paha. "
        "Di atas berdiri tegak tanpa melengkung ke belakang, lalu turunkan dengan mendorong pinggul ke belakang. "
        "Kesalahan umum: punggung membulat, bar menjauh dari badan, bar disentak dari lantai, pinggul naik duluan."
    ),
    "Lat Pulldown": (
        "Tarik bar dari atas ke dada di mesin cable sambil duduk; melatih otot punggung lebar (lats) dan bisep. "
        "Duduk dengan paha terkunci di bawah bantalan, genggam bar sedikit lebih lebar dari bahu, dada sedikit dibusungkan "
        "dan badan condong ke belakang sedikit saja. Tarik bar ke dada atas sambil buang napas — bayangkan menarik siku ke "
        "bawah dan ke samping badan sampai tulang belikat turun dan merapat. Naikkan pelan sambil tarik napas sampai lengan "
        "hampir lurus. Kesalahan umum: menarik bar ke belakang leher, mengayun badan, menarik hanya pakai lengan."
    ),
    "Barbell Row": (
        "Tarik barbel ke perut dengan badan membungkuk; melatih punggung tengah, lats, dan bisep. "
        "Genggam bar selebar bahu, lutut sedikit ditekuk, condongkan badan dari pinggul sampai sekitar 45 derajat atau "
        "lebih rendah dengan punggung netral. Tarik bar ke perut bawah sambil buang napas, siku diarahkan ke belakang "
        "dan tulang belikat dirapatkan. Turunkan pelan dan terkendali sambil tarik napas sampai lengan lurus. Kesalahan umum: "
        "punggung membulat, badan naik-turun mengayun, menarik ke dada dengan siku melebar."
    ),
    "Pull Up": (
        "Menarik badan sendiri ke atas sambil bergantung di palang; melatih punggung lebar (lats), bisep, dan genggaman. "
        "Gantung di bar dengan genggaman overhand (telapak menghadap depan) sedikit lebih lebar dari bahu, lengan lurus. "
        "Tekan tulang belikat ke bawah, kencangkan perut, lalu tarik badan sampai dagu melewati bar sambil buang napas. "
        "Turun pelan sampai lengan hampir lurus lagi. Kesalahan umum: mengayun badan, setengah gerakan, dagu dijulurkan "
        "supaya lewat bar. Belum kuat? Pakai band bantuan, mesin assisted pull up, atau latihan negatif (turun pelan "
        "3-5 detik)."
    ),
    # --- kaki ---
    "Squat": (
        "Jongkok lalu berdiri lagi dengan barbel di punggung; melatih paha depan, bokong, dan paha belakang. "
        "Kaki selebar bahu atau sedikit lebih, ujung kaki agak serong ke luar, bar di punggung atas (bukan di leher). "
        "Tarik napas dan kencangkan perut, lalu turun dengan mendorong pinggul ke belakang dan menekuk lutut bersamaan. "
        "Lutut searah ujung kaki, tumit tetap menempel lantai, dada tegak, punggung netral. Turun sampai paha minimal "
        "sejajar lantai kalau mobilitas memungkinkan, lalu dorong naik lewat seluruh telapak kaki sambil buang napas. "
        "Kesalahan umum: lutut masuk ke dalam, tumit terangkat, punggung bawah membulat di bawah."
    ),
    "Leg Press": (
        "Mendorong platform beban dengan kaki sambil duduk di mesin; melatih paha depan dan bokong. "
        "Duduk dengan punggung dan bokong menempel sandaran, kaki di tengah platform selebar bahu. Lepas pengaman, "
        "turunkan platform pelan sambil tarik napas sampai lutut sekitar 90 derajat tanpa bokong terangkat dari sandaran. "
        "Dorong lewat tumit dan tengah telapak kaki sambil buang napas sampai kaki hampir lurus. Kesalahan umum: lutut "
        "dikunci lurus di atas, turun terlalu dalam sampai punggung bawah terangkat, lutut masuk ke dalam."
    ),
    "Lunges": (
        "Melangkah ke depan lalu menurunkan badan, kaki bergantian; melatih paha, bokong, dan keseimbangan. "
        "Berdiri tegak lalu langkahkan satu kaki ke depan cukup jauh. Turunkan badan lurus ke bawah sampai kedua lutut "
        "sekitar 90 derajat dan lutut belakang hampir menyentuh lantai. Lutut depan searah ujung kaki, badan tetap tegak. "
        "Dorong lewat tumit kaki depan untuk kembali, lalu ganti kaki. Kesalahan umum: langkah terlalu pendek sampai tumit "
        "depan terangkat, badan condong jauh ke depan, lutut depan masuk ke dalam."
    ),
    "Leg Curl": (
        "Menekuk lutut melawan beban di mesin; mengisolasi paha belakang (hamstring). "
        "Atur mesin supaya lutut sejajar poros mesin dan bantalan berada tepat di atas pergelangan kaki. Tekuk lutut, "
        "tarik bantalan ke arah bokong sambil buang napas, tahan sebentar, lalu turunkan pelan sambil tarik napas sampai "
        "kaki hampir lurus. Pinggul tetap menempel bantalan. Kesalahan umum: pinggul terangkat, beban disentak, fase "
        "turun terlalu cepat."
    ),
    # --- bahu ---
    "Overhead Press": (
        "Dorong barbel dari depan bahu lurus ke atas kepala sambil berdiri; melatih bahu, trisep, dan otot inti. "
        "Berdiri dengan kaki selebar pinggul, bar di depan bahu, genggaman sedikit lebih lebar dari bahu, siku sedikit "
        "di depan bar. Kencangkan perut dan bokong supaya punggung tidak melengkung. Dorong bar lurus ke atas sambil "
        "buang napas — tarik kepala sedikit ke belakang supaya bar lewat, lalu majukan kepala lagi saat bar di atas. "
        "Di puncak lengan lurus dan bar sejajar telinga, lalu turunkan pelan ke bahu. Kesalahan umum: punggung "
        "bawah melengkung ke belakang, dibantu dorongan lutut, bar melengkung jauh ke depan."
    ),
    "Lateral Raise": (
        "Angkat dumbbell ke samping badan; mengisolasi bahu samping supaya bahu terlihat lebar. "
        "Berdiri tegak, dumbbell di samping badan, siku sedikit ditekuk. Angkat dumbbell ke samping sambil buang napas "
        "sampai lengan sejajar bahu — pimpin dengan siku, bukan tangan. Turunkan pelan 2-3 detik. Pakai beban ringan. "
        "Kesalahan umum: mengayun badan, bahu ikut terangkat ke arah telinga, mengangkat lebih tinggi dari bahu."
    ),
    "Front Raise": (
        "Angkat beban lurus ke depan badan; melatih bahu depan. "
        "Berdiri tegak dengan dumbbell atau plate di depan paha, siku sedikit ditekuk. Angkat lurus ke depan sambil buang "
        "napas sampai setinggi bahu, tahan sebentar, lalu turunkan pelan. Perut tetap kencang. Kesalahan umum: badan "
        "mengayun ke belakang, beban terlalu berat, mengangkat terlalu tinggi."
    ),
    "Shrug": (
        "Angkat bahu ke arah telinga sambil memegang beban; melatih trapezius (otot leher dan bahu atas). "
        "Berdiri tegak memegang dumbbell atau barbell, lengan lurus. Angkat bahu lurus ke atas mendekati telinga, tahan "
        "1-2 detik, lalu turunkan pelan sampai bahu meregang. Kesalahan umum: bahu diputar (tidak perlu dan membebani "
        "sendi), siku ditekuk, kepala maju ke depan, rentang gerak pendek karena beban terlalu berat."
    ),
    # --- lengan ---
    "Barbell Curl": (
        "Menekuk siku untuk mengangkat barbel ke arah bahu; melatih bisep. "
        "Berdiri tegak, genggam bar underhand (telapak menghadap depan) selebar bahu, siku menempel di samping badan. "
        "Tekuk siku untuk mengangkat bar sambil buang napas sampai bisep berkontraksi penuh, lalu turunkan pelan sampai "
        "lengan hampir lurus. Kesalahan umum: mengayun pinggang, siku bergeser ke depan, turun terlalu cepat."
    ),
    "Tricep Pushdown": (
        "Mendorong rope atau bar cable ke bawah dengan meluruskan siku; mengisolasi trisep (lengan belakang). "
        "Berdiri menghadap mesin cable, genggam rope atau bar, siku menempel di samping badan, badan sedikit condong ke "
        "depan. Dorong ke bawah sambil buang napas sampai lengan lurus (kalau pakai rope, buka sedikit ke samping di "
        "bawah). Naikkan pelan sampai lengan bawah sedikit melewati sejajar lantai; siku tetap diam. Kesalahan umum: "
        "siku ikut maju-mundur, badan menindih beban, beban terlalu berat."
    ),
    "Hammer Curl": (
        "Curl dumbbell dengan genggaman seperti memegang palu; melatih bisep, brachialis, dan lengan bawah. "
        "Berdiri tegak, dumbbell di samping badan dengan telapak tangan saling berhadapan (seperti memegang palu), siku "
        "menempel badan. Angkat dumbbell sambil buang napas sampai mendekati bahu, lalu turunkan pelan. Boleh bergantian "
        "atau bersamaan. Kesalahan umum: mengayun badan, siku bergerak ke depan, pergelangan ikut diputar."
    ),
    "Dips": (
        "Menurunkan dan menaikkan badan dengan bertumpu di dua palang sejajar; melatih trisep, dada bawah, dan bahu depan. "
        "Pegang palang dips dan angkat badan dengan lengan lurus, bahu ditekan ke bawah menjauhi telinga. Turunkan badan "
        "sambil tarik napas sampai lengan atas kira-kira sejajar lantai (siku sekitar 90 derajat), lalu dorong naik "
        "sambil buang napas. Badan tegak = fokus trisep, condong ke depan = lebih kena dada. Kesalahan umum: turun "
        "terlalu dalam sampai bahu sakit, bahu naik ke telinga, siku melebar. Belum kuat? Pakai mesin assisted dips "
        "atau bench dips."
    ),
    # --- perut ---
    "Plank": (
        "Menahan badan lurus bertumpu di lengan bawah dan ujung kaki; melatih otot inti dan perut secara statis. "
        "Bertumpu pada lengan bawah dengan siku tepat di bawah bahu, kaki lurus ke belakang. Badan lurus dari kepala "
        "sampai tumit: kencangkan perut, bokong, dan paha. Pandangan ke lantai, leher netral, napas tetap normal "
        "(jangan ditahan). Kesalahan umum: pinggul turun sampai punggung bawah melengkung, pinggul terlalu tinggi, "
        "menahan napas. Lebih baik 30 detik dengan form rapi daripada 60 detik asal-asalan."
    ),
    "Hanging Leg Raise": (
        "Angkat kaki sambil bergantung di palang; melatih perut bagian bawah dan otot pinggul. "
        "Gantung di bar dengan genggaman selebar bahu, bahu aktif (tidak lunglai). Angkat kaki — lurus, atau ditekuk "
        "untuk versi lebih mudah — sampai paha minimal sejajar lantai sambil buang napas, dan gulung panggul sedikit "
        "ke atas supaya perut bawah bekerja. Turunkan pelan tanpa mengayun. Kesalahan umum: mengayun badan pakai "
        "momentum, hanya mengangkat kaki tanpa menggulung panggul, turun terlalu cepat."
    ),
    "Cable Crunch": (
        "Menggulung badan ke bawah sambil berlutut menarik cable; melatih otot perut (six pack) dengan beban. "
        "Berlutut menghadap mesin cable, pegang rope di samping kepala, pinggul tetap diam. Gulung badan ke bawah dengan "
        "mendekatkan rusuk ke panggul sambil buang napas, siku menuju paha, lalu kembali pelan sampai perut meregang. "
        "Kesalahan umum: menarik pakai lengan, pinggul ikut maju-mundur (jadi gerakan pinggul, bukan perut), beban "
        "terlalu berat."
    ),
    "Russian Twist": (
        "Memutar badan ke kiri dan kanan sambil duduk condong ke belakang; melatih perut samping (obliques). "
        "Duduk dengan lutut ditekuk, badan condong ke belakang sekitar 45 derajat dengan punggung lurus. Tangan dirapatkan "
        "atau memegang beban di depan dada. Putar badan dari rusuk ke kiri dan kanan bergantian — bahu ikut berputar, "
        "bukan hanya tangan. Kaki menapak lantai lebih mudah, kaki diangkat lebih sulit. Kesalahan umum: punggung "
        "membulat, hanya mengayun tangan, gerakan terlalu cepat."
    ),
    # --- kardio ---
    "Treadmill Incline Walk": (
        "Jalan kaki di treadmill yang dibuat menanjak; kardio intensitas rendah-sedang yang ramah sendi untuk membakar kalori. "
        "Atur kemiringan 5-12% dan kecepatan jalan sekitar 4,5-6 km/jam sesuai kemampuan. Berjalan tegak dengan langkah "
        "alami dan lengan berayun. Usahakan tidak berpegangan ke pegangan treadmill karena mengurangi kerja kaki dan "
        "merusak postur. Targetnya napas agak cepat tapi masih bisa ngobrol. Kesalahan umum: berpegangan sambil condong "
        "ke belakang, kemiringan terlalu tinggi sampai harus berpegangan."
    ),
    "Cycling": (
        "Bersepeda di sepeda statis; kardio ramah sendi untuk jantung dan kaki. "
        "Atur tinggi sadel supaya lutut masih sedikit ditekuk saat pedal di posisi paling bawah. Punggung netral, bahu "
        "rileks, pegangan tidak dicengkeram kuat. Kayuh dengan irama stabil sekitar 80-100 putaran per menit dan "
        "resistensi sedang — napas agak cepat tapi masih bisa ngobrol. Kesalahan umum: sadel terlalu rendah (lutut "
        "cepat sakit), pinggul bergoyang karena sadel terlalu tinggi, resistensi terlalu ringan."
    ),
    "HIIT Sprint": (
        "Lari cepat diselingi jalan atau jogging (interval intensitas tinggi); kardio singkat yang membakar banyak kalori. "
        "Pemanasan dulu 3-5 menit jalan atau jogging ringan. Lalu ulangi: sprint 20-30 detik dengan usaha hampir "
        "maksimal, diikuti 60-90 detik jalan atau jogging pelan untuk pulih. Akhiri dengan 3-5 menit pendinginan. "
        "Saat sprint badan sedikit condong ke depan, lengan berayun kuat, mendarat di bagian depan telapak kaki. "
        "Kesalahan umum: tanpa pemanasan, istirahat terlalu singkat sampai sprint berikutnya lemah, terlalu sering "
        "(cukup 1-3x seminggu)."
    ),
    "Jump Rope": (
        "Lompat tali (skipping); kardio untuk jantung, betis, dan koordinasi. "
        "Pegang gagang di samping pinggul dengan siku dekat badan. Putar tali dengan pergelangan tangan, bukan seluruh "
        "lengan. Lompat rendah (2-3 cm) dengan bagian depan telapak kaki, lutut sedikit ditekuk untuk meredam. Pemula "
        "bisa mulai dengan interval 30 detik lompat, 30 detik istirahat. Kesalahan umum: lompat terlalu tinggi, "
        "mendarat dengan tumit, memutar tali dengan bahu, panjang tali tidak pas (saat tali diinjak di tengah, "
        "gagangnya sebaiknya sampai sekitar ketiak)."
    ),
}


# =========================================================================
# 3. DATASET PROGRAM
# =========================================================================

PROGRAMS = {
    "bulking": {
        "deskripsi": "Program penambahan massa otot dengan surplus kalori",
        "alias": ["bulking", "nambah massa", "tambah otot", "massa otot"],
        "kalori_multiplier": 1.15,
        "protein_per_kg": 2.0,
        "karbo_persen": 0.50,
        "lemak_persen": 0.25,
        "meals_per_day": 5,
        "split_latihan": ["dada", "punggung", "kaki", "bahu", "lengan", "perut", None],
    },
    "cutting": {
        "deskripsi": "Program penurunan lemak sambil mempertahankan otot",
        "alias": ["cutting", "turun lemak", "bakar lemak", "kurus"],
        "kalori_multiplier": 0.80,
        "protein_per_kg": 2.2,
        "karbo_persen": 0.35,
        "lemak_persen": 0.30,
        "meals_per_day": 4,
        "split_latihan": ["dada", "punggung", "kardio", "kaki", "bahu", "kardio", None],
    },
    "diet_extreme": {
        "deskripsi": "Defisit kalori agresif untuk penurunan berat badan cepat (jangka pendek)",
        "alias": ["diet extreme", "diet ketat", "turun cepat", "defisit besar"],
        "kalori_multiplier": 0.65,
        "protein_per_kg": 2.4,
        "karbo_persen": 0.25,
        "lemak_persen": 0.30,
        "meals_per_day": 4,
        "split_latihan": ["kardio", "punggung", "kardio", "kaki", "kardio", "perut", None],
    },
    "diet_body_contest": {
        "deskripsi": "Program persiapan kompetisi/kontes body, fokus definisi otot maksimal",
        # PERBAIKAN: alias diperluas supaya mudah ditemukan dengan berbagai cara tanya
        "alias": [
            "diet body contest", "body contest", "kontes binaraga",
            "kompetisi body", "persiapan kontes", "contest prep",
            "body competition", "definisi otot maksimal",
        ],
        "kalori_multiplier": 0.75,
        "protein_per_kg": 2.6,
        "karbo_persen": 0.30,
        "lemak_persen": 0.25,
        "meals_per_day": 6,
        "split_latihan": ["dada", "punggung", "kaki", "bahu", "lengan", "kardio", "perut"],
    },
    "bulking_contest_prep": {
        "deskripsi": (
            "Program HYBRID: bulking bersih + definisi ala body contest. "
            "Surplus kalori kecil supaya lemak tidak menumpuk, protein tinggi "
            "dan kardio rutin supaya otot tetap terlihat definisi."
        ),
        # PERBAIKAN: alias diperluas untuk semua variasi cara tanya user
        "alias": [
            "bulking contest prep", "bulking body contest",
            "bulking sambil body contest", "lean bulk", "clean bulk",
            "bulking sambil definisi", "nambah otot sambil definisi",
            "bulking contest", "hybrid bulking",
        ],
        "kalori_multiplier": 1.07,
        "protein_per_kg": 2.4,
        "karbo_persen": 0.42,
        "lemak_persen": 0.25,
        "meals_per_day": 6,
        "split_latihan": ["dada", "punggung", "kardio", "kaki", "bahu", "lengan", "perut"],
    },
}


# =========================================================================
# 4. FAQ / KNOWLEDGE BASE
# =========================================================================

FAQ_DATA = [
    {
        "tags": ["protein", "berapa banyak", "kebutuhan protein"],
        "jawaban": "Kebutuhan protein harian umumnya 1.6-2.2 g/kg berat badan untuk yang aktif latihan beban. Program cutting atau body contest butuh lebih tinggi, sekitar 2.2-2.6 g/kg.",
    },
    {
        "tags": ["bulking", "nambah otot", "massa otot", "tambah massa"],
        "jawaban": "Bulking adalah fase nambah massa otot dengan surplus kalori (makan lebih dari TDEE), biasanya 10-20% di atas, dikombinasikan latihan beban progresif.",
    },
    {
        "tags": ["cutting", "turun lemak", "bakar lemak"],
        "jawaban": "Cutting adalah fase nurunin lemak dengan defisit kalori (makan kurang dari TDEE), biasanya 15-25% di bawah, sambil jaga protein tinggi biar otot tidak banyak hilang.",
    },
    {
        "tags": ["diet extreme", "diet ketat", "turun cepat", "defisit besar"],
        "jawaban": "Diet extreme pakai defisit kalori agresif sekitar 30-35% di bawah TDEE. Sebaiknya hanya jangka pendek karena risiko kehilangan otot dan kelelahan lebih tinggi.",
    },
    {
        # PERBAIKAN: tag lebih lengkap & spesifik, tidak ada kata "diet" sendirian
        # supaya tidak bertabrakan dengan tag cutting
        "tags": [
            "diet body contest", "body contest", "kontes binaraga",
            "kompetisi body", "persiapan kontes", "contest prep",
        ],
        "jawaban": (
            "Diet body contest adalah program persiapan kompetisi binaraga — "
            "fokus pada definisi otot maksimal dengan protein sangat tinggi (2.4-2.8 g/kg), "
            "defisit kalori terkontrol (~25% di bawah TDEE), makan 6x sehari, "
            "dan latihan intensif hampir setiap hari termasuk kardio rutin."
        ),
    },
    {
        # PERBAIKAN: entri khusus untuk program hybrid — tag sangat spesifik
        "tags": [
            "bulking contest prep", "bulking body contest",
            "bulking sambil body contest", "lean bulk", "clean bulk",
            "bulking sambil definisi", "nambah otot sambil definisi",
            "hybrid bulking",
        ],
        "jawaban": (
            "Program bulking_contest_prep adalah HYBRID antara bulking dan body contest. "
            "Surplus kalori kecil (7%) supaya lemak tidak menumpuk, "
            "protein tinggi 2.4 g/kg seperti standar body contest, "
            "ditambah kardio 2x seminggu. "
            "Cocok untuk yang mau nambah otot tapi tetap terlihat definisi — "
            "bukan bulking 'kotor' yang bikin perut buncit."
        ),
    },
    {
        "tags": ["tdee", "kalori harian", "kebutuhan kalori"],
        "jawaban": "TDEE adalah total kalori yang dibakar tubuh sehari, dihitung dari BMR dikali tingkat aktivitas. Pakai rumus Mifflin-St Jeor untuk estimasinya.",
    },
    {
        "tags": ["rest day", "hari istirahat", "libur latihan"],
        "jawaban": "Rest day penting untuk pemulihan otot. Minimal 1 hari penuh istirahat per minggu supaya otot bisa repair dan mencegah overtraining.",
    },
    {
        "tags": ["protein nabati", "vegetarian", "non daging"],
        "jawaban": "Sumber protein nabati bagus: tahu, tempe, kacang almond, edamame, kacang merah. Kombinasi beberapa sumber membantu lengkapi profil asam amino.",
    },
    {
        "tags": ["kapan makan", "jadwal makan", "frekuensi makan"],
        "jawaban": "Makan 4-6x sehari dengan porsi lebih kecil membantu jaga energi stabil dan distribusi protein merata sepanjang hari.",
    },
    {
        "tags": ["pre workout", "makan sebelum gym", "makan sebelum latihan"],
        "jawaban": "Karbo kompleks seperti oatmeal, nasi merah, atau ubi jalar 1-2 jam sebelum latihan membantu sediakan energi stabil selama sesi gym.",
    },
    {
        "tags": ["kardio", "cardio", "lari", "bakar lemak"],
        "jawaban": "Kardio efektif untuk membakar kalori tambahan. LISS (jalan incline 30 menit) bagus untuk cutting. HIIT lebih efisien waktu tapi lebih melelahkan.",
    },
    {
        "tags": ["suplemen", "whey", "creatine"],
        "jawaban": "Whey protein berguna kalau susah capai target protein dari makanan biasa. Creatine terbukti ilmiah meningkatkan performa dan kekuatan latihan beban.",
    },
]

