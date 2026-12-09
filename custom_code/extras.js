/* =========================================================
   WEBGIS KULON PROGO - FITUR TAMBAHAN
   Basemap Esri | Popup rapi | Cari fasilitas | Statistik | Tentang | Cetak
   Dibuat oleh Arjuna Oktavian Syabil (2306158301)
   ========================================================= */
(function () {
    if (typeof map === "undefined" || typeof L === "undefined") return;

    // ---- DAFTAR SUMBER DATA (edit di sini bila perlu) ----
    var SOURCES = [
        "Rumah Sakit, Puskesmas, dan Klinik: Geoportal Daerah Istimewa Yogyakarta.",
        "Jaringan jalan dan routing: OpenStreetMap contributors (OSM, OSRM).",
        "Statistik fasilitas per kecamatan: dihitung dari data fasilitas di atas."
    ];
    if (window.WORLDPOP) {
        SOURCES.push("Penduduk: WorldPop (www.worldpop.org), estimasi sebaran penduduk tahun " + WORLDPOP.year + ".");
    }

    function esc(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }
    function has(v) {
        if (v === null || v === undefined) return false;
        var t = String(v).trim();
        return t !== "" && t !== "-" && t.toLowerCase() !== "null";
    }
    function el(tag, id, html) {
        var d = document.createElement(tag);
        if (id) d.id = id;
        if (html) d.innerHTML = html;
        return d;
    }

    // ---- 1. BASEMAP ----
    var BASEMAPS = {
        "Citra Satelit (Esri)": {
            url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            attr: "Citra &copy; Esri, Maxar, Earthstar Geographics", nz: 19
        }
    };
    var baseLayer = layer_GoogleSatelit_0;
    var baseAttr = "";
    function setBasemap(name) {
        var b = BASEMAPS[name];
        if (baseAttr) map.attributionControl.removeAttribution(baseAttr);
        baseAttr = b.attr;
        map.attributionControl.addAttribution(baseAttr);
        baseLayer.options.maxNativeZoom = b.nz;
        baseLayer.setUrl(b.url);
    }

    map.attributionControl.addAttribution("Data faskes &copy; Geoportal DIY");

    // ---- LOGO KABUPATEN DI HEADER (file: images/Kulonprogo.png) ----
    (function () {
        var box = document.querySelector("#app-header .hdr-logo");
        if (!box) return;
        var img = document.createElement("img");
        img.className = "hdr-logo-img";
        img.alt = "Logo Kabupaten Kulon Progo";
        img.onload = function () {
            box.classList.add("has-img");
            box.innerHTML = "";
            box.appendChild(img);
        };
        // bila file tidak ditemukan, ikon bawaan tetap dipakai
        img.src = "images/Kulonprogo.png";
    })();


    // ---- 2. POPUP RAPI ----
    function cleanPopup(layer, titleField, kind, rows) {
        layer.eachLayer(function (l) {
            var p = (l.feature && l.feature.properties) || {};
            var h = '<div class="pp-kind">' + kind + '</div><div class="pp-title">' +
                esc(has(p[titleField]) ? p[titleField] : "(tanpa nama)") + "</div><table>";
            rows.forEach(function (r) {
                if (has(p[r[1]])) h += '<tr><th scope="row">' + r[0] + "</th><td>" + esc(p[r[1]]) + "</td></tr>";
            });
            h += "</table>";
            l.unbindPopup();
            l.bindPopup(h, { maxHeight: 360 });
        });
    }
    cleanPopup(layer_RumahSakit_6, "nama_rs", "RUMAH SAKIT", [
        ["Jenis", "jenis"], ["Kelas", "kelas"], ["Pemilik", "pemilik"], ["Direktur", "direktur"],
        ["Alamat", "alamat"], ["Kab/Kota", "kab_kota"], ["Telepon", "telepon"], ["Email", "email"],
        ["Tenaga medis", "jml_medis"], ["Paramedis", "j_paramedi"]
    ]);
    cleanPopup(layer_Puskesmas_7, "nama_fasya", "PUSKESMAS", [
        ["Kategori", "pkmkat"], ["Kemampuan layanan", "kemampuan"], ["Lokasi", "lokasi"],
        ["Alamat", "alamat"], ["Telepon", "telepon"], ["Tenaga medis", "medis"],
        ["Paramedis", "paramedis"], ["Bidan", "bidan"], ["Kabupaten", "kab"]
    ]);
    cleanPopup(layer_Klinik_5, "nama", "KLINIK", [
        ["Tipe", "tipe"], ["Jenis", "jenis"], ["Kategori", "kategori"],
        ["Alamat", "alamat"], ["Kecamatan", "kec"], ["Kabupaten", "kab"]
    ]);
    cleanPopup(layer_StatistikFasilitasKesehatan_3, "Kecamatan", "STATISTIK KECAMATAN", [
        ["Rumah Sakit", "Jml_RS"], ["Puskesmas", "Jml_Puskesmas"],
        ["Klinik", "Jml_Klinik"], ["Total fasilitas", "Total_Faskes"]
    ]);
    cleanPopup(layer_BatasAdministrasiKecamatan_1, "Kecamatan", "KECAMATAN", [
        ["Kab/Kota", "Kab_Kota"], ["Provinsi", "Provinsi"]
    ]);

    // ---- 3. KELAS "SANGAT RENDAH" PADA PETA STATISTIK ----
    var st = layer_StatistikFasilitasKesehatan_3;
    var origStyle = st.options.style;
    st.options.style = function (f) {
        return origStyle(f) || {
            pane: "pane_StatistikFasilitasKesehatan_3", opacity: 1,
            color: "rgba(128,128,128,1.0)", weight: 1, fill: true,
            fillOpacity: 1, fillColor: "rgba(255,245,240,1.0)", interactive: true
        };
    };
    st.setStyle(st.options.style);

    // ---- 4. TOOLBAR: CARI | BASEMAP | STATISTIK | TENTANG | CETAK ----
    var bar = el("div", "tool-bar",
        '<div class="tb-search"><input id="tb-q" type="search" autocomplete="off" ' +
        'placeholder="Cari nama fasilitas..." aria-label="Cari fasilitas kesehatan">' +
        '<ul id="tb-results" hidden></ul></div>' +
        (window.WORLDPOP ? '<button type="button" id="tb-cov">Cakupan</button>' : "") +
        '<button type="button" id="tb-stat">Statistik</button>' +
        '<button type="button" id="tb-about">Tentang</button>' +
        '<button type="button" id="tb-print">Cetak</button>');
    map.getContainer().appendChild(bar);
    L.DomEvent.disableClickPropagation(bar);
    L.DomEvent.disableScrollPropagation(bar);

    setBasemap("Citra Satelit (Esri)");

    var index = [];
    [["Rumah Sakit", layer_RumahSakit_6, "nama_rs"],
     ["Puskesmas", layer_Puskesmas_7, "nama_fasya"],
     ["Klinik", layer_Klinik_5, "nama"]].forEach(function (d) {
        d[1].eachLayer(function (l) {
            var n = l.feature && l.feature.properties[d[2]];
            if (has(n) && l.getLatLng) index.push({ name: String(n), type: d[0], layer: l });
        });
    });

    var q = document.getElementById("tb-q"), box = document.getElementById("tb-results");
    q.addEventListener("input", function () {
        var t = q.value.trim().toLowerCase();
        box.innerHTML = "";
        if (t.length < 2) { box.hidden = true; return; }
        var hits = index.filter(function (i) { return i.name.toLowerCase().indexOf(t) > -1; }).slice(0, 8);
        if (!hits.length) box.innerHTML = '<li class="tb-empty">Tidak ditemukan</li>';
        hits.forEach(function (h) {
            var li = el("li", null, "<b>" + esc(h.name) + "</b><span>" + h.type + "</span>");
            li.onclick = function () {
                map.flyTo(h.layer.getLatLng(), 17);
                map.once("moveend", function () { h.layer.openPopup(); });
                box.hidden = true; q.value = h.name;
            };
            box.appendChild(li);
        });
        box.hidden = false;
    });
    document.addEventListener("click", function (e) { if (!bar.contains(e.target)) box.hidden = true; });

    // ---- 5. MODAL (STATISTIK & TENTANG) ----
    var modal = el("div", "info-modal");
    modal.hidden = true;
    modal.innerHTML = '<div class="im-card" role="dialog" aria-modal="true"><button type="button" class="im-close" aria-label="Tutup">&times;</button><div id="im-body"></div></div>';
    document.body.appendChild(modal);
    function openModal(html) { document.getElementById("im-body").innerHTML = html; modal.hidden = false; }
    function closeModal() { modal.hidden = true; }
    modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
    modal.querySelector(".im-close").onclick = closeModal;
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

    function count(g) { var n = 0; g.eachLayer(function (l) { if (l.feature) n++; }); return n; }

    var popCache = null, ptKec = null;
    function popByKecamatan() {
        if (!window.WORLDPOP || typeof turf === "undefined") return null;
        if (popCache) return popCache;
        var pts = WORLDPOP.points, kec = new Array(pts.length), res = {};
        st.eachLayer(function (l) { res[l.feature.properties.Kecamatan] = 0; });
        st.eachLayer(function (l) {
            var bb = l.getBounds(), name = l.feature.properties.Kecamatan;
            for (var i = 0; i < pts.length; i++) {
                if (kec[i]) continue;
                var p = pts[i];
                if (bb.contains([p[1], p[0]]) && turf.booleanPointInPolygon([p[0], p[1]], l.feature)) {
                    kec[i] = name;
                    res[name] += p[2];
                }
            }
        });
        ptKec = kec;
        return (popCache = res);
    }

    document.getElementById("tb-stat").onclick = function () {
        var pops = popByKecamatan();
        var fmt = function (n) { return Math.round(n).toLocaleString("id-ID"); };
        var rows = [], totalPop = 0;
        st.eachLayer(function (l) {
            var p = l.feature.properties, pp = pops ? (pops[p.Kecamatan] || 0) : null;
            if (pp) totalPop += pp;
            rows.push({ k: p.Kecamatan, rs: +p.Jml_RS || 0, pk: +p.Jml_Puskesmas || 0, kl: +p.Jml_Klinik || 0, t: +p.Total_Faskes || 0, pop: pp });
        });
        rows.sort(function (a, b) { return b.t - a.t; });
        var max = Math.max.apply(null, rows.map(function (r) { return r.t; }).concat(1));
        var bars = rows.map(function (r) {
            function seg(n, c, nm) { return n ? '<i style="width:' + (n / max * 100) + '%;background:' + c + '" title="' + nm + ": " + n + '"></i>' : ""; }
            return '<div class="sb-row"><span class="sb-name">' + esc(r.k) + '</span><span class="sb-bar">' +
                seg(r.rs, "#e63946", "Rumah Sakit") + seg(r.pk, "#e31a1c", "Puskesmas") + seg(r.kl, "#457b9d", "Klinik") +
                '</span><b>' + r.t + "</b></div>";
        }).join("");

        var ratioHtml = "";
        if (pops) {
            var rr = rows.filter(function (r) { return r.pop > 0; })
                .map(function (r) { return { k: r.k, pop: r.pop, v: r.t / r.pop * 10000 }; })
                .sort(function (a, b) { return a.v - b.v; });
            var rmax = Math.max.apply(null, rr.map(function (r) { return r.v; }).concat(0.1));
            ratioHtml = "<h3>Fasilitas per 10.000 penduduk</h3>" +
                '<p class="im-note" style="margin:0 0 6px">Diurutkan dari yang terendah. Arahkan kursor ke nama kecamatan untuk melihat jumlah penduduk.</p>' +
                rr.map(function (r) {
                    return '<div class="sb-row" style="grid-template-columns:110px 1fr 44px"><span class="sb-name" title="' + fmt(r.pop) + ' jiwa">' + esc(r.k) +
                        '</span><span class="sb-bar"><i style="width:' + (r.v / rmax * 100) + '%;background:#2a9d8f"></i></span><b>' + r.v.toFixed(1) + "</b></div>";
                }).join("");
        }
        var note = pops
            ? "Penduduk dihitung dari estimasi grid WorldPop " + WORLDPOP.year + " (bukan data sensus resmi)."
            : "Statistik ini belum memperhitungkan jumlah penduduk, sehingga belum menggambarkan rasio fasilitas per penduduk.";

        openModal('<h2>Statistik Fasilitas Kesehatan</h2><div class="sb-kpi">' +
            "<div><b>" + count(layer_RumahSakit_6) + "</b>Rumah Sakit</div>" +
            "<div><b>" + count(layer_Puskesmas_7) + "</b>Puskesmas</div>" +
            "<div><b>" + count(layer_Klinik_5) + "</b>Klinik</div>" +
            (pops ? "<div><b>" + fmt(totalPop) + "</b>Penduduk</div>" : "") + "</div>" +
            '<h3>Jumlah fasilitas per kecamatan</h3><div class="sb-legend"><span><i style="background:#e63946"></i>RS</span>' +
            '<span><i style="background:#e31a1c"></i>Puskesmas</span><span><i style="background:#457b9d"></i>Klinik</span></div>' +
            bars + ratioHtml + '<p class="im-note">' + note + "</p>");
    };

    document.getElementById("tb-about").onclick = function () {
        openModal("<h2>Tentang WebGIS</h2>" +
            "<p>WebGIS ini menyajikan sebaran dan jangkauan pelayanan fasilitas kesehatan (rumah sakit, puskesmas, klinik) di Kabupaten Kulon Progo, Daerah Istimewa Yogyakarta.</p>" +
            "<h3>Panduan singkat</h3><ul>" +
            "<li><b>Cari fasilitas</b>: ketik nama pada kolom pencarian di bagian bawah peta.</li>" +
            "<li><b>Layer &amp; legenda</b>: nyalakan, matikan, dan urutkan layer pada panel layer.</li>" +
            "<li><b>Analisis spasial</b>: tombol berikon layer di kiri bawah (Buffer, Service Area, Clip, Routing) dan ekspor hasil ke SHP, KML, GeoJSON, atau GPKG.</li>" +
            "<li><b>Ukur &amp; cetak</b>: alat ukur di kiri atas; tombol Cetak untuk mencetak atau menyimpan sebagai PDF.</li></ul>" +
            "<h3>Metode</h3><ul>" +
            "<li>Buffer: lingkaran radius dari titik fasilitas.</li>" +
            "<li>Service Area: jangkauan menyusuri jaringan jalan OSM sejauh jarak yang dipilih.</li>" +
            "<li>Routing: rute kendaraan bermotor melalui layanan OSRM.</li>" +
            (window.WORLDPOP ? "<li>Cakupan penduduk: penduduk dianggap terjangkau bila jarak menyusuri jalan dari fasilitas (ditambah jarak ke simpul jalan terdekat, maksimum 300 m) tidak melebihi jarak yang dipilih.</li>" : "") + "</ul>" +
            "<h3>Sumber data</h3><ul>" + SOURCES.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul>" +
            "<h3>Batasan</h3><p>Hasil analisis bersifat indikatif. Jarak dan rute merupakan estimasi, dan data fasilitas sesuai kondisi pada saat diunduh dari sumbernya." + (window.WORLDPOP ? " Data penduduk WorldPop merupakan estimasi model berbasis grid, bukan data sensus resmi." : "") + "</p>" +
            '<p class="im-credit">Dibuat oleh <b>Arjuna Oktavian Syabil</b> (2306158301)<br>Geografi, FMIPA Universitas Indonesia</p>');
    };


    // =========================================================
    // 6. ANALISIS PENDUDUK: HOOK BUFFER/SERVICE AREA + CAKUPAN
    // =========================================================
    function fmtN(n) { return Math.round(n).toLocaleString("id-ID"); }
    var CELL = 0.002, SNAP_MAX = 300, FAC_SNAP_MAX = 500;
    var nodeIdxAll = null, nodeIdxMain = null, nodeIdxGraph = null, ptNodeAll = null, ptNodeMain = null, netInfo = null;

    function Heap() { this.a = []; }
    Heap.prototype.push = function (d, k) {
        var a = this.a, i = a.length, t;
        a.push([d, k]);
        while (i > 0) {
            var p = (i - 1) >> 1;
            if (a[p][0] <= a[i][0]) break;
            t = a[p]; a[p] = a[i]; a[i] = t; i = p;
        }
    };
    Heap.prototype.pop = function () {
        var a = this.a;
        if (!a.length) return null;
        var top = a[0], last = a.pop(), t;
        if (a.length) {
            a[0] = last;
            var i = 0, n = a.length;
            for (;;) {
                var l = 2 * i + 1, r = l + 1, m = i;
                if (l < n && a[l][0] < a[m][0]) m = l;
                if (r < n && a[r][0] < a[m][0]) m = r;
                if (m === i) break;
                t = a[m]; a[m] = a[i]; a[i] = t; i = m;
            }
        }
        return top;
    };

    function buildIndex(g, filter) {
        var idx = {};
        g.forEach(function (n, k) {
            if (filter && !filter(k)) return;
            var key = Math.floor(n.coord[0] / CELL) + "," + Math.floor(n.coord[1] / CELL);
            (idx[key] || (idx[key] = [])).push(k);
        });
        return idx;
    }
    // Bagian-bagian jaringan yang saling terputus (celah data jalan)
    function findComponents(g) {
        var comp = new Map(), sizes = [], id = 0;
        g.forEach(function (n, k) {
            if (comp.has(k)) return;
            var size = 0, stack = [k];
            comp.set(k, id);
            while (stack.length) {
                var cur = stack.pop();
                size++;
                g.get(cur).edges.forEach(function (e) {
                    if (!comp.has(e.to)) { comp.set(e.to, id); stack.push(e.to); }
                });
            }
            sizes.push(size);
            id++;
        });
        var main = 0;
        sizes.forEach(function (sz, i) { if (sz > sizes[main]) main = i; });
        return { comp: comp, sizes: sizes, main: main };
    }
    function prepNetwork() {
        var g = window.WebGISGetRoadGraph && window.WebGISGetRoadGraph();
        if (!g || !g.size) return null;
        if (nodeIdxGraph !== g) {
            var c = findComponents(g);
            nodeIdxAll = buildIndex(g, null);
            nodeIdxMain = buildIndex(g, function (k) { return c.comp.get(k) === c.main; });
            netInfo = { nodes: g.size, mainNodes: c.sizes[c.main], parts: c.sizes.length };
            nodeIdxGraph = g;
            ptNodeAll = null;
            ptNodeMain = null;
        }
        return g;
    }
    function nearestNode(g, idx, lon, lat, maxM) {
        var cx = Math.floor(lon / CELL), cy = Math.floor(lat / CELL);
        var kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110540;
        var R = Math.ceil(maxM / (CELL * ky)) + 1, best = null, bd = Infinity;
        for (var dx = -R; dx <= R; dx++) {
            for (var dy = -R; dy <= R; dy++) {
                var arr = idx[(cx + dx) + "," + (cy + dy)];
                if (!arr) continue;
                for (var i = 0; i < arr.length; i++) {
                    var c = g.get(arr[i]).coord;
                    var ex = (c[0] - lon) * kx, ey = (c[1] - lat) * ky;
                    var d = Math.sqrt(ex * ex + ey * ey);
                    if (d < bd) { bd = d; best = arr[i]; }
                }
            }
        }
        return bd <= maxM ? { k: best, d: bd } : null;
    }
    // main = true: hanya jaringan utama (untuk analisis Cakupan);
    // main = false: seluruh simpul (untuk hasil Service Area satu fasilitas)
    function pointNodes(g, main) {
        var cache = main ? ptNodeMain : ptNodeAll;
        if (cache) return cache;
        var idx = main ? nodeIdxMain : nodeIdxAll;
        cache = WORLDPOP.points.map(function (p) { return nearestNode(g, idx, p[0], p[1], SNAP_MAX); });
        if (main) ptNodeMain = cache; else ptNodeAll = cache;
        return cache;
    }
    function multiSource(g, srcs, D) {
        var dist = new Map(), h = new Heap(), cur;
        srcs.forEach(function (s) {
            if (s.d <= D && (!dist.has(s.k) || s.d < dist.get(s.k))) { dist.set(s.k, s.d); h.push(s.d, s.k); }
        });
        while ((cur = h.pop())) {
            var d = cur[0], k = cur[1];
            if (d > dist.get(k)) continue;
            g.get(k).edges.forEach(function (e) {
                var nd = d + e.weight;
                if (nd <= D && nd < (dist.has(e.to) ? dist.get(e.to) : Infinity)) { dist.set(e.to, nd); h.push(nd, e.to); }
            });
        }
        return dist;
    }

    // Hook dari custom.js: tampilkan penduduk pada hasil Buffer & Service Area
    window.WebGISHooks = {
        buffer: function (c) {
            if (!window.WORLDPOP) return;
            var lat0 = c.facility.latlng.lat, lon0 = c.facility.latlng.lng;
            var kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540, sum = 0;
            WORLDPOP.points.forEach(function (p) {
                var dx = (p[0] - lon0) * kx, dy = (p[1] - lat0) * ky;
                if (dx * dx + dy * dy <= c.radius * c.radius) sum += p[2];
            });
            c.info.innerHTML += "<br><b>Penduduk dalam radius: &plusmn;" + fmtN(sum) + " jiwa</b> (" +
                (sum / WORLDPOP.total * 100).toFixed(1) + "% penduduk kabupaten, WorldPop " + WORLDPOP.year + ")";
        },
        service: function (c) {
            if (!window.WORLDPOP) return;
            var g = prepNetwork();
            if (!g) return;
            var pn = pointNodes(g, false), pts = WORLDPOP.points, sum = 0;
            for (var i = 0; i < pts.length; i++) {
                var m = pn[i];
                if (!m) continue;
                var dd = c.distances.get(m.k);
                if (dd !== undefined && dd + m.d <= c.maxDistance) sum += pts[i][2];
            }
            c.info.innerHTML += "<br><b>Penduduk terjangkau: &plusmn;" + fmtN(sum) + " jiwa</b> (" +
                (sum / WORLDPOP.total * 100).toFixed(1) + "% penduduk kabupaten, WorldPop " + WORLDPOP.year + ")";
        }
    };

    // Analisis cakupan seluruh fasilitas
    var covLayer = null;
    function clearCoverage() { if (covLayer) { map.removeLayer(covLayer); covLayer = null; } }

    function runCoverage(types, D) {
        var g = prepNetwork();
        if (!g) return { error: "Jaringan jalan tidak tersedia." };
        var pn = pointNodes(g, true), pts = WORLDPOP.points;
        var srcs = [], used = 0, skipped = 0;
        [["rs", layer_RumahSakit_6], ["pk", layer_Puskesmas_7], ["kl", layer_Klinik_5]].forEach(function (t) {
            if (!types[t[0]]) return;
            t[1].eachLayer(function (l) {
                if (!l.getLatLng) return;
                var ll = l.getLatLng(), nn = nearestNode(g, nodeIdxMain, ll.lng, ll.lat, FAC_SNAP_MAX);
                if (nn) { srcs.push({ k: nn.k, d: nn.d }); used++; } else { skipped++; }
            });
        });
        var dist = multiSource(g, srcs, D);
        popByKecamatan();
        var per = {}, tot = 0, cov = 0, un = [], noRoad = 0, far = 0;
        for (var i = 0; i < pts.length; i++) {
            var m = pn[i], ok = false;
            if (m) { var dd = dist.get(m.k); ok = dd !== undefined && dd + m.d <= D; }
            var name = (ptKec && ptKec[i]) || "(di luar batas)";
            var r = per[name] || (per[name] = { tot: 0, cov: 0 });
            r.tot += pts[i][2]; tot += pts[i][2];
            if (ok) { r.cov += pts[i][2]; cov += pts[i][2]; } else { un.push(i); if (m) far += pts[i][2]; else noRoad += pts[i][2]; }
        }
        // gambar wilayah belum terlayani
        var W = WORLDPOP.grid[0], H = WORLDPOP.grid[1], b = WORLDPOP.bounds;
        var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
        var ctx = cv.getContext("2d"), im = ctx.createImageData(W, H);
        un.forEach(function (i) {
            var p = pts[i];
            var cx = Math.floor((p[0] - b[0][1]) / (b[1][1] - b[0][1]) * W);
            var cy = Math.floor((b[1][0] - p[1]) / (b[1][0] - b[0][0]) * H);
            if (cx < 0 || cy < 0 || cx >= W || cy >= H) return;
            var o = (cy * W + cx) * 4;
            im.data[o] = 225; im.data[o + 1] = 29; im.data[o + 2] = 72;
            im.data[o + 3] = Math.round(110 + 145 * Math.min(1, p[2] / WORLDPOP.vmax));
        });
        ctx.putImageData(im, 0, 0);
        clearCoverage();
        covLayer = L.imageOverlay(cv.toDataURL(), b, { pane: "pane_Coverage", interactive: false, opacity: 0.95 });
        covLayer.on("add", function () { covLayer.getElement().style.imageRendering = "pixelated"; });
        covLayer.addTo(map);
        return { tot: tot, cov: cov, per: per, used: used, skipped: skipped, D: D, noRoad: noRoad, far: far, net: netInfo };
    }
    window.WebGISCoverage = { run: runCoverage };
    if (window.WORLDPOP) {
        map.createPane("pane_Coverage");
        map.getPane("pane_Coverage").style.zIndex = 404;
        map.getPane("pane_Coverage").style.pointerEvents = "none";
    }

    function coverageForm() {
        return "<h2>Analisis Cakupan Layanan</h2>" +
            "<p>Hitung penduduk yang dapat menjangkau fasilitas kesehatan dengan menyusuri jalan, dan temukan wilayah yang belum terlayani.</p>" +
            '<div class="cv-form"><label>Jarak maksimum <select id="cv-d">' +
            '<option value="1000">1 km</option><option value="2000">2 km</option><option value="3000" selected>3 km</option><option value="5000">5 km</option></select></label>' +
            '<label><input type="checkbox" id="cv-rs" checked> Rumah Sakit</label>' +
            '<label><input type="checkbox" id="cv-pk" checked> Puskesmas</label>' +
            '<label><input type="checkbox" id="cv-kl" checked> Klinik</label>' +
            '<button type="button" id="cv-go">Hitung</button><button type="button" id="cv-clear">Hapus hasil</button></div>' +
            '<div id="cv-out"></div>';
    }
    function coverageResult(r) {
        var pct = r.tot ? r.cov / r.tot * 100 : 0;
        var rows = Object.keys(r.per).map(function (k) {
            return { k: k, tot: r.per[k].tot, un: r.per[k].tot - r.per[k].cov, pct: r.per[k].tot ? r.per[k].cov / r.per[k].tot * 100 : 0 };
        }).sort(function (a, b) { return b.un - a.un; });
        return '<div class="sb-kpi"><div><b>' + pct.toFixed(1) + "%</b>Penduduk terlayani</div>" +
            "<div><b>" + fmtN(r.tot - r.cov) + "</b>Belum terlayani (jiwa)</div>" +
            "<div><b>" + fmtN(r.tot) + "</b>Total penduduk</div></div>" +
            '<h3>Per kecamatan (urut jumlah penduduk belum terlayani)</h3>' +
            rows.map(function (x) {
                return '<div class="sb-row" style="grid-template-columns:110px 1fr 120px"><span class="sb-name">' + esc(x.k) +
                    '</span><span class="sb-bar"><i style="width:' + x.pct + '%;background:#2a9d8f"></i></span><b style="font-weight:600">' +
                    x.pct.toFixed(0) + "% &middot; " + fmtN(x.un) + "</b></div>";
            }).join("") +
            '<p class="im-note"><span class="cv-sw"></span> Wilayah belum terlayani ditampilkan di peta (semakin pekat = semakin banyak penduduk). Tutup jendela ini untuk melihatnya.</p>' +
            '<p class="im-note"><b>Penyebab belum terlayani:</b> ' + fmtN(r.far) + " jiwa berada lebih jauh dari batas jarak; " + fmtN(r.noRoad) +
            " jiwa tidak memiliki jalan dalam 300 m. Jaringan jalan: " + (r.net ? Math.round(r.net.mainNodes / r.net.nodes * 100) + "% simpul terhubung dalam satu jaringan utama (" + r.net.parts + " bagian terpisah)." : "-") + "</p>" +
            '<p class="im-note">' + r.used + " fasilitas dipakai" + (r.skipped ? ", " + r.skipped + " dilewati karena berjarak lebih dari 500 m dari jaringan jalan" : "") +
            ". Penduduk yang berjarak lebih dari 300 m dari jalan dianggap belum terlayani. Jarak dihitung menyusuri jaringan jalan OSM dari fasilitas terdekat; penduduk dari WorldPop " + WORLDPOP.year + " (estimasi model).</p>";
    }
    var covBtn = document.getElementById("tb-cov");
    if (covBtn) {
        covBtn.onclick = function () {
            openModal(coverageForm());
            document.getElementById("cv-clear").onclick = function () {
                clearCoverage();
                document.getElementById("cv-out").innerHTML = '<p class="im-note">Hasil dihapus dari peta.</p>';
            };
            document.getElementById("cv-go").onclick = function () {
                var types = {
                    rs: document.getElementById("cv-rs").checked,
                    pk: document.getElementById("cv-pk").checked,
                    kl: document.getElementById("cv-kl").checked
                };
                var out = document.getElementById("cv-out");
                if (!types.rs && !types.pk && !types.kl) { out.innerHTML = '<p class="im-note">Pilih minimal satu jenis fasilitas.</p>'; return; }
                out.innerHTML = '<p class="im-note">Menghitung, mohon tunggu...</p>';
                setTimeout(function () {
                    var r = runCoverage(types, Number(document.getElementById("cv-d").value));
                    out.innerHTML = r.error ? '<p class="im-note">' + esc(r.error) + "</p>" : coverageResult(r);
                }, 40);
            };
        };
    }

    document.getElementById("tb-print").onclick = function () { window.print(); };
})();
