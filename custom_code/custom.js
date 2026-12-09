/* =========================================================
   WEBGIS KULON PROGO
   PANEL ANALISIS SPASIAL
   BUFFER | SERVICE AREA | CLIP | ROUTING
   ========================================================= */

(function () {
    if (typeof map === "undefined" ||
        typeof turf === "undefined" ||
        typeof L === "undefined") {
        console.error("Leaflet, Map, atau Turf.js tidak tersedia.");
        return;
    }

    // DATA LAYER
    var facilityLayers = {
        "Rumah Sakit": {
            layer: layer_RumahSakit_6,
            field: "nama_rs"
        },
        "Puskesmas": {
            layer: layer_Puskesmas_7,
            field: "nama_fasya"
        },
        "Klinik": {
            layer: layer_Klinik_5,
            field: "nama"
        }
    };

    var clipLayers = {
        "Rumah Sakit": layer_RumahSakit_6,
        "Puskesmas": layer_Puskesmas_7,
        "Klinik": layer_Klinik_5,
        "Jaringan Jalan": layer_JaringanJalan_4,
        "Statistik Fasilitas Kesehatan":
            layer_StatistikFasilitasKesehatan_3
    };

    var bufferData = [];

    var bufferResult = L.featureGroup().addTo(map);
    var clipResult = L.featureGroup().addTo(map);
    var serviceAreaResult = L.featureGroup().addTo(map);
    var roadGraphCache = null;

    // DATA ROUTING
    var routeStart = null;
    var routeEnd = null;
    var routePickMode = null;
    var routeLayer = L.featureGroup().addTo(map);
    var routeRequestActive = false;
    var lastRouteFeature = null;

    // PANEL ANALISIS
    var analysisControl = L.control({
        position: "bottomleft"
    });

    analysisControl.onAdd = function () {
        var wrapper = L.DomUtil.create("div", "analysis-wrapper");

        var toggle = L.DomUtil.create("button", "analysis-toggle", wrapper);
        toggle.type = "button";
        toggle.title = "Analisis Spasial";
        toggle.innerHTML =
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
            'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
            '<polygon points="12 2 2 7 12 12 22 7 12 2"/>' +
            '<polyline points="2 17 12 22 22 17"/>' +
            '<polyline points="2 12 12 17 22 12"/></svg>';

        var panel = L.DomUtil.create("div", "analysis-panel", wrapper);
        panel.style.display = "none";

        panel.innerHTML = `
            <div class="ap-header">
                <div>
                    <div class="ap-title">ANALISIS SPASIAL</div>
                    <div class="ap-subtitle">Fasilitas Kesehatan Kulon Progo</div>
                </div>
                <button id="analysis-close" class="ap-close" type="button">×</button>
            </div>

            <div class="ap-body">
                <label class="ap-label">Jenis Analisis</label>
                <select id="analysis-type" class="ap-select">
                    <option value="buffer">Buffer</option>
                    <option value="service-area">Service Area (Jangkauan Jaringan)</option>
                    <option value="clip">Clip</option>
                    <option value="routing">Routing</option>
                </select>

                <div id="buffer-settings" class="ap-section">
                    <span class="ap-section-title">PENGATURAN BUFFER</span>
                    <label class="ap-label">Jenis Fasilitas</label>
                    <select id="buffer-layer" class="ap-select">
                        <option>Rumah Sakit</option>
                        <option>Puskesmas</option>
                        <option>Klinik</option>
                    </select>
                    <label class="ap-label">Nama Fasilitas</label>
                    <select id="buffer-facility" class="ap-select">
                        <option value="">Pilih fasilitas</option>
                    </select>
                    <label class="ap-label">Radius Buffer</label>
                    <select id="buffer-radius" class="ap-select" style="margin-bottom:0;">
                        <option value="500">500 meter</option>
                        <option value="1000">1 kilometer</option>
                        <option value="3000">3 kilometer</option>
                        <option value="5000">5 kilometer</option>
                    </select>
                </div>

                <div id="service-area-settings" class="ap-section" style="display:none;">
                    <span class="ap-section-title">PENGATURAN SERVICE AREA</span>
                    <label class="ap-label">Jenis Fasilitas</label>
                    <select id="service-layer" class="ap-select">
                        <option>Rumah Sakit</option>
                        <option>Puskesmas</option>
                        <option>Klinik</option>
                    </select>
                    <label class="ap-label">Nama Fasilitas</label>
                    <select id="service-facility" class="ap-select">
                        <option value="">Pilih fasilitas</option>
                    </select>
                    <label class="ap-label">Batas Jarak Tempuh Jaringan Jalan</label>
                    <select id="service-distance" class="ap-select">
                        <option value="1000">1 km</option>
                        <option value="3000">3 km</option>
                        <option value="5000" selected>5 km</option>
                        <option value="10000">10 km</option>
                    </select>
                    <p class="ap-hint" style="margin-bottom:0;">
                        Menghitung jangkauan berdasarkan konektivitas dan jarak
                        tempuh pada jaringan jalan. Hasil ditampilkan sebagai
                        ruas jalan yang terhubung.
                    </p>
                </div>

                <div id="clip-settings" class="ap-section" style="display:none;">
                    <span class="ap-section-title">PENGATURAN CLIP</span>
                    <label class="ap-label">Layer yang Dipotong</label>
                    <select id="clip-layer" class="ap-select">
                        <option>Rumah Sakit</option>
                        <option>Puskesmas</option>
                        <option>Klinik</option>
                        <option>Jaringan Jalan</option>
                        <option>Statistik Fasilitas Kesehatan</option>
                    </select>
                    <label class="ap-label">Batas Pemotong</label>
                    <select id="clip-district" class="ap-select">
                        <option value="">Pilih Kecamatan</option>
                    </select>
                    <p class="ap-hint" style="margin-bottom:0;">
                        Pilih layer dan kecamatan untuk membatasi fitur
                        berdasarkan wilayah administrasi.
                    </p>
                </div>

                <div id="routing-settings" class="ap-section" style="display:none;">
                    <span class="ap-section-title">PENGATURAN ROUTING</span>
                    <p class="ap-hint">
                        Tentukan titik asal dan tujuan dengan memilih tombol,
                        lalu klik lokasi pada peta.
                    </p>
                    <button id="route-start-pick" type="button" class="ap-btn ap-btn-start" style="margin-top:0;">
                        Pilih Titik Asal
                    </button>
                    <div id="route-start-label" class="ap-point-label">Titik asal: belum dipilih</div>
                    <button id="route-end-pick" type="button" class="ap-btn ap-btn-end" style="margin-top:0;">
                        Pilih Titik Tujuan
                    </button>
                    <div id="route-end-label" class="ap-point-label">Titik tujuan: belum dipilih</div>
                    <p class="ap-hint" style="margin-bottom:0;">
                        Rute menggunakan layanan OSRM dengan jaringan jalan
                        OpenStreetMap. Koneksi internet diperlukan.
                    </p>
                </div>

                <button id="analysis-run" type="button" class="ap-btn ap-btn-primary">
                    Jalankan Analisis
                </button>
                <button id="analysis-clear" type="button" class="ap-btn ap-btn-secondary">
                    Hapus Hasil
                </button>

                <div class="ap-export">
                    <span class="ap-section-title">EKSPOR HASIL ANALISIS</span>
                    <label class="ap-label">Hasil yang disimpan</label>
                    <select id="export-layer" class="ap-select">
                        <option value="buffer">Buffer</option>
                        <option value="service-area">Service Area</option>
                        <option value="clip">Clip</option>
                        <option value="routing">Routing</option>
                    </select>
                    <label class="ap-label">Format file</label>
                    <select id="export-format" class="ap-select">
                        <option value="geojson">GeoJSON (.geojson)</option>
                        <option value="kml">KML (.kml)</option>
                        <option value="shp">Shapefile (.zip)</option>
                        <option value="gpkg">GeoPackage (.gpkg)</option>
                    </select>
                    <button id="analysis-export" type="button" class="ap-btn ap-btn-export" style="margin-top:0;">
                        Ekspor Hasil
                    </button>
                    <div class="ap-export-note">
                        Ekspor menyimpan hasil analisis yang sudah berhasil dibuat.
                    </div>
                </div>

                <div id="analysis-info">Pilih jenis analisis untuk memulai.</div>
            </div>
        `;

        toggle.onclick = function () {
            panel.style.display =
                panel.style.display === "none" ? "block" : "none";
        };

        panel.querySelector("#analysis-close").onclick = function () {
            panel.style.display = "none";
        };

        L.DomEvent.disableClickPropagation(wrapper);
        L.DomEvent.disableScrollPropagation(wrapper);

        return wrapper;
    };

    analysisControl.addTo(map);

    // ELEMEN PANEL
    var $ = function (id) {
        return document.getElementById(id);
    };

    var info = $("analysis-info");

    // GANTI MENU ANALISIS
    function changeAnalysis() {
        var type = $("analysis-type").value;
        if (type !== "routing" && routePickMode) {
            routePickMode = null;
            map.getContainer().style.cursor = "";
        }

        $("buffer-settings").style.display =
            type === "buffer" ? "block" : "none";

        $("clip-settings").style.display =
            type === "clip" ? "block" : "none";

        $("service-area-settings").style.display =
            type === "service-area" ? "block" : "none";

        $("routing-settings").style.display =
            type === "routing" ? "block" : "none";

        if (type === "buffer") {
            info.textContent = "Pilih fasilitas dan radius buffer melingkar.";
        } else if (type === "service-area") {
            info.textContent = "Pilih fasilitas dan batas jarak tempuh pada jaringan jalan.";
            loadServiceFacilities();
        } else {
            info.textContent = "Atur parameter analisis terlebih dahulu.";
        }
    }

    // MEMUAT DAFTAR FASILITAS
    function loadFacilities() {
        var type = $("buffer-layer").value;
        var config = facilityLayers[type];
        var select = $("buffer-facility");

        bufferData = [];
        select.innerHTML =
            '<option value="">Pilih fasilitas</option>';

        config.layer.eachLayer(function (item) {
            if (!item.feature || !item.getLatLng) return;

            var properties = item.feature.properties || {};
            var name = properties[config.field] ||
                "Fasilitas tanpa nama";

            bufferData.push({
                name: name,
                latlng: item.getLatLng()
            });
        });

        bufferData.forEach(function (item, index) {
            var option = document.createElement("option");
            option.value = index;
            option.textContent = item.name;
            select.appendChild(option);
        });

        info.textContent =
            bufferData.length + " fasilitas ditemukan.";
    }

    function loadServiceFacilities() {
        var type = $("service-layer").value;
        var config = facilityLayers[type];
        var select = $("service-facility");
        select.innerHTML = '<option value="">Pilih fasilitas</option>';
        config.layer.eachLayer(function (item) {
            if (!item.feature || !item.getLatLng) return;
            var properties = item.feature.properties || {};
            var name = properties[config.field] || "Fasilitas tanpa nama";
            var option = document.createElement("option");
            option.value = JSON.stringify({
                name: name,
                lat: item.getLatLng().lat,
                lng: item.getLatLng().lng
            });
            option.textContent = name;
            select.appendChild(option);
        });
    }

    // MEMUAT DAFTAR KECAMATAN
    function loadDistricts() {
        var select = $("clip-district");
        var names = [];

        layer_BatasAdministrasiKecamatan_1.eachLayer(function (item) {
            if (!item.feature) return;

            var name = item.feature.properties.Kecamatan;

            if (name && !names.includes(name)) {
                names.push(name);
            }
        });

        names.sort();

        names.forEach(function (name) {
            var option = document.createElement("option");
            option.value = name;
            option.textContent = name;
            select.appendChild(option);
        });
    }

    // NETWORK SERVICE AREA: JARAK TEMPUH PADA GRAF JARINGAN JALAN
    // Koridor visualisasi dibuat dari ruas jalan yang dapat dicapai.
    function geoDistanceMeters(a, b) {
        var R = 6371000;
        var rad = Math.PI / 180;
        var dLat = (b[1] - a[1]) * rad;
        var dLon = (b[0] - a[0]) * rad;
        var lat1 = a[1] * rad;
        var lat2 = b[1] * rad;
        var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1) * Math.cos(lat2) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    }

    function roadGraphKey(coord) {
        // Pembulatan sekitar 1 meter untuk menyambungkan simpul jalan yang berimpit.
        return coord[0].toFixed(5) + "," + coord[1].toFixed(5);
    }

    function MinHeap() { this.items = []; }
    MinHeap.prototype.push = function (item) {
        var a = this.items; a.push(item); var i = a.length - 1;
        while (i > 0) {
            var p = Math.floor((i - 1) / 2);
            if (a[p].distance <= item.distance) break;
            a[i] = a[p]; i = p;
        }
        a[i] = item;
    };
    MinHeap.prototype.pop = function () {
        var a = this.items;
        if (!a.length) return null;
        var root = a[0], last = a.pop();
        if (a.length) {
            var i = 0;
            while (true) {
                var left = i * 2 + 1, right = left + 1, smallest = i;
                if (left < a.length && a[left].distance < (smallest === i ? last.distance : a[smallest].distance)) smallest = left;
                if (right < a.length && a[right].distance < (smallest === i ? last.distance : a[smallest].distance)) smallest = right;
                if (smallest === i) break;
                a[i] = a[smallest]; i = smallest;
            }
            a[i] = last;
        }
        return root;
    };

    function buildRoadGraph() {
        var graph = new Map();
        var segments = [];
        var grid = new Map();
        var cellSize = 0.001; // sekitar 100 m pada lintang Kulon Progo

        function levelSignature(properties) {
            var p = properties || {};
            var layerValue = p.layer == null ? "" : String(p.layer).trim();
            var bridgeValue = p.bridge == null ? "" : String(p.bridge).toLowerCase().trim();
            var tunnelValue = p.tunnel == null ? "" : String(p.tunnel).toLowerCase().trim();

            // Ruas dengan informasi elevasi berbeda tidak disambungkan.
            return layerValue + "|" + bridgeValue + "|" + tunnelValue;
        }

        function cross(ax, ay, bx, by) {
            return ax * by - ay * bx;
        }

        // Mengembalikan posisi perpotongan pada segmen pertama (t)
        // dan segmen kedua (u). Segmen sejajar/bertumpuk dilewati.
        function segmentIntersection(a, b, c, d) {
            var rx = b[0] - a[0];
            var ry = b[1] - a[1];
            var sx = d[0] - c[0];
            var sy = d[1] - c[1];
            var denominator = cross(rx, ry, sx, sy);

            if (Math.abs(denominator) < 1e-12) return null;

            var qpx = c[0] - a[0];
            var qpy = c[1] - a[1];
            var t = cross(qpx, qpy, sx, sy) / denominator;
            var u = cross(qpx, qpy, rx, ry) / denominator;
            var eps = 1e-9;

            if (t < -eps || t > 1 + eps || u < -eps || u > 1 + eps) {
                return null;
            }

            t = Math.max(0, Math.min(1, t));
            u = Math.max(0, Math.min(1, u));

            return {
                t: t,
                u: u,
                coord: [
                    a[0] + rx * t,
                    a[1] + ry * t
                ]
            };
        }

        function addLineSegments(coords, signature) {
            if (!Array.isArray(coords) || coords.length < 2) return;

            for (var i = 1; i < coords.length; i++) {
                var a = coords[i - 1];
                var b = coords[i];

                if (!a || !b || a.length < 2 || b.length < 2) continue;
                if (geoDistanceMeters(a, b) < 0.05) continue;

                segments.push({
                    a: [Number(a[0]), Number(a[1])],
                    b: [Number(b[0]), Number(b[1])],
                    level: signature,
                    cuts: [
                        { t: 0, coord: [Number(a[0]), Number(a[1])] },
                        { t: 1, coord: [Number(b[0]), Number(b[1])] }
                    ]
                });
            }
        }

        // Ambil seluruh ruas dari LineString dan MultiLineString.
        layer_JaringanJalan_4.eachLayer(function (item) {
            if (!item.feature || !item.feature.geometry) return;

            var geom = item.feature.geometry;
            var signature = levelSignature(item.feature.properties);

            if (geom.type === "LineString") {
                addLineSegments(geom.coordinates, signature);
            } else if (geom.type === "MultiLineString") {
                geom.coordinates.forEach(function (line) {
                    addLineSegments(line, signature);
                });
            }
        });

        // Indeks spasial sederhana agar tidak membandingkan semua ruas
        // dengan semua ruas (yang akan terlalu berat untuk 14 ribu fitur).
        segments.forEach(function (segment, index) {
            var minX = Math.min(segment.a[0], segment.b[0]);
            var maxX = Math.max(segment.a[0], segment.b[0]);
            var minY = Math.min(segment.a[1], segment.b[1]);
            var maxY = Math.max(segment.a[1], segment.b[1]);

            var x0 = Math.floor(minX / cellSize);
            var x1 = Math.floor(maxX / cellSize);
            var y0 = Math.floor(minY / cellSize);
            var y1 = Math.floor(maxY / cellSize);

            for (var x = x0; x <= x1; x++) {
                for (var y = y0; y <= y1; y++) {
                    var cellKey = x + ":" + y;
                    if (!grid.has(cellKey)) grid.set(cellKey, []);
                    grid.get(cellKey).push(index);
                }
            }
        });

        // Uji pasangan ruas yang berada pada sel grid yang sama.
        // Set mencegah pasangan yang muncul di beberapa sel diuji berulang.
        var testedPairs = new Set();

        grid.forEach(function (indices) {
            for (var i = 0; i < indices.length; i++) {
                for (var j = i + 1; j < indices.length; j++) {
                    var ia = indices[i];
                    var ib = indices[j];
                    if (ia === ib) continue;

                    var low = Math.min(ia, ib);
                    var high = Math.max(ia, ib);
                    var pairKey = low + "|" + high;
                    if (testedPairs.has(pairKey)) continue;
                    testedPairs.add(pairKey);

                    var first = segments[ia];
                    var second = segments[ib];

                    // Jangan menyambungkan persilangan beda elevasi.
                    if (first.level !== second.level) continue;

                    var hit = segmentIntersection(
                        first.a, first.b, second.a, second.b
                    );

                    if (!hit) continue;

                    first.cuts.push({ t: hit.t, coord: hit.coord });
                    second.cuts.push({ t: hit.u, coord: hit.coord });
                }
            }
        });

        function addGraphEdge(a, b) {
            var ka = roadGraphKey(a);
            var kb = roadGraphKey(b);
            if (ka === kb) return;

            if (!graph.has(ka)) {
                graph.set(ka, {
                    coord: [
                        Number(ka.split(",")[0]),
                        Number(ka.split(",")[1])
                    ],
                    edges: []
                });
            }

            if (!graph.has(kb)) {
                graph.set(kb, {
                    coord: [
                        Number(kb.split(",")[0]),
                        Number(kb.split(",")[1])
                    ],
                    edges: []
                });
            }

            var weight = geoDistanceMeters(
                graph.get(ka).coord,
                graph.get(kb).coord
            );

            if (!isFinite(weight) || weight <= 0.05) return;

            // Hindari edge ganda.
            var exists = graph.get(ka).edges.some(function (edge) {
                return edge.to === kb;
            });

            if (exists) return;

            graph.get(ka).edges.push({ to: kb, weight: weight });
            graph.get(kb).edges.push({ to: ka, weight: weight });
        }

        // Urutkan titik potong pada setiap ruas, lalu bentuk edge baru.
        segments.forEach(function (segment) {
            segment.cuts.sort(function (a, b) {
                return a.t - b.t;
            });

            var unique = [];
            segment.cuts.forEach(function (cut) {
                if (!unique.length ||
                    roadGraphKey(unique[unique.length - 1].coord) !==
                    roadGraphKey(cut.coord)) {
                    unique.push(cut);
                }
            });

            for (var i = 1; i < unique.length; i++) {
                addGraphEdge(unique[i - 1].coord, unique[i].coord);
            }
        });

        console.log(
            "Service Area network:",
            segments.length, "segmen awal;",
            graph.size, "simpul setelah pemotongan persimpangan."
        );

        return graph;
    }

    // Akses jaringan jalan untuk modul tambahan (extras.js)
    window.WebGISGetRoadGraph = function () {
        if (!roadGraphCache) roadGraphCache = buildRoadGraph();
        return roadGraphCache;
    };

    // ANALISIS BUFFER TITIK FASILITAS (LINGKARAN)
    function runBuffer() {
        var index = $("buffer-facility").value;
        var radius = Number($("buffer-radius").value);
        if (index === "") {
            info.textContent = "Pilih fasilitas terlebih dahulu.";
            return;
        }
        var facility = bufferData[Number(index)];
        if (!facility) {
            info.textContent = "Fasilitas tidak ditemukan.";
            return;
        }
        bufferResult.clearLayers();
        var point = turf.point([facility.latlng.lng, facility.latlng.lat]);
        var result = turf.buffer(point, radius / 1000, {
            units: "kilometers", steps: 32
        });
        var polygon = L.geoJSON(result, {
            style: {
                color: "#e67e22", weight: 2,
                fillColor: "#f39c12", fillOpacity: 0.3,
                interactive: false
            }
        }).addTo(bufferResult);
        map.fitBounds(polygon.getBounds(), { padding: [25, 25] });
        info.innerHTML = "<b>Buffer fasilitas berhasil dibuat.</b><br>" +
            "Fasilitas: " + facility.name + "<br>" +
            "Radius: " + radius.toLocaleString("id-ID") + " meter";
        if (window.WebGISHooks && window.WebGISHooks.buffer) {
            window.WebGISHooks.buffer({ info: info, facility: facility, radius: radius });
        }
    }

    // ANALISIS SERVICE AREA TERPISAH DARI BUFFER
    function runServiceArea() {
        var raw = $("service-facility").value;

        if (!raw) {
            info.textContent = "Pilih fasilitas kesehatan terlebih dahulu.";
            return;
        }

        var selected = JSON.parse(raw);

        var facility = {
            name: selected.name,
            latlng: L.latLng(selected.lat, selected.lng)
        };

        var maxDistance = Number($("service-distance").value);

        runNetworkServiceArea(facility, maxDistance);
    }

    // NETWORK SERVICE AREA BERBASIS JARINGAN JALAN
    function runNetworkServiceArea(facility, maxDistance) {
        info.textContent = "Membangun jaringan jalan dan menghitung jangkauan...";

        if (!roadGraphCache) {
            roadGraphCache = buildRoadGraph();
        }

        var graph = roadGraphCache;

        if (!graph || graph.size === 0) {
            info.textContent = "Jaringan jalan tidak ditemukan.";
            return;
        }

        // MENCARI TITIK JARINGAN JALAN TERDEKAT
        var startKey = null;
        var nearestDistance = Infinity;

        graph.forEach(function (node, key) {
            var distance = geoDistanceMeters(
                [facility.latlng.lng, facility.latlng.lat],
                node.coord
            );

            if (distance < nearestDistance) {
                nearestDistance = distance;
                startKey = key;
            }
        });

        if (startKey === null || nearestDistance >= maxDistance) {
            info.textContent = "Fasilitas terlalu jauh dari jaringan jalan.";
            return;
        }

        // ALGORITMA DIJKSTRA
        var distances = new Map();
        var heap = new MinHeap();

        distances.set(startKey, nearestDistance);
        heap.push({
            key: startKey,
            distance: nearestDistance
        });

        while (heap.items.length > 0) {
            var current = heap.pop();

            if (!current) break;

            if (current.distance !== distances.get(current.key)) {
                continue;
            }

            if (current.distance > maxDistance) {
                continue;
            }

            var node = graph.get(current.key);

            node.edges.forEach(function (edge) {
                var newDistance = current.distance + edge.weight;

                if (newDistance > maxDistance) return;

                var oldDistance = distances.has(edge.to)
                    ? distances.get(edge.to)
                    : Infinity;

                if (newDistance < oldDistance) {
                    distances.set(edge.to, newDistance);

                    heap.push({
                        key: edge.to,
                        distance: newDistance
                    });
                }
            });
        }

        // MEMOTONG RUAS JALAN SESUAI JARAK YANG TERJANGKAU
        var output = [];
        var processed = new Set();

        graph.forEach(function (node, keyA) {
            node.edges.forEach(function (edge) {
                var keyB = edge.to;
                var edgeId = [keyA, keyB].sort().join("|");

                if (processed.has(edgeId)) return;
                processed.add(edgeId);

                var distanceA = distances.has(keyA)
                    ? distances.get(keyA)
                    : Infinity;

                var distanceB = distances.has(keyB)
                    ? distances.get(keyB)
                    : Infinity;

                var a = node.coord;
                var b = graph.get(keyB).coord;
                var length = edge.weight;

                var reachA = Math.max(
                    0,
                    Math.min(1, (maxDistance - distanceA) / length)
                );

                var reachB = Math.max(
                    0,
                    Math.min(1, (maxDistance - distanceB) / length)
                );

                // KEDUA SISI MENJANGKAU SELURUH RUAS
                if (reachA + reachB >= 1) {
                    output.push(turf.lineString([a, b]));
                    return;
                }

                // BAGIAN RUAS DARI TITIK A
                if (reachA > 0) {
                    var endA = [
                        a[0] + (b[0] - a[0]) * reachA,
                        a[1] + (b[1] - a[1]) * reachA
                    ];

                    output.push(turf.lineString([a, endA]));
                }

                // BAGIAN RUAS DARI TITIK B
                if (reachB > 0) {
                    var startB = [
                        b[0] + (a[0] - b[0]) * reachB,
                        b[1] + (a[1] - b[1]) * reachB
                    ];

                    output.push(turf.lineString([b, startB]));
                }
            });
        });

        if (output.length === 0) {
            info.textContent = "Tidak ditemukan ruas jalan yang terjangkau.";
            return;
        }

        // MENAMPILKAN HASIL SERVICE AREA
        serviceAreaResult.clearLayers();

        var roadCollection = turf.featureCollection(output);

        L.geoJSON(roadCollection, {
            style: {
                color: "#ff0000",
                weight: 3,
                opacity: 1
            }
        }).addTo(serviceAreaResult);

        // MENAMPILKAN TITIK FASILITAS
        L.circleMarker(facility.latlng, {
            radius: 7,
            color: "#166534",
            fillColor: "#22c55e",
            fillOpacity: 1,
            weight: 2
        })
        .bindPopup("<b>" + facility.name + "</b>")
        .addTo(serviceAreaResult);

        map.fitBounds(serviceAreaResult.getBounds(), {
            padding: [25, 25]
        });

        info.innerHTML =
            "<b>Service Area berhasil dihitung.</b><br>" +
            "Fasilitas: " + facility.name + "<br>" +
            "Batas jarak: " + (maxDistance / 1000) + " km<br>" +
            "Jarak awal ke jaringan jalan: " +
            nearestDistance.toFixed(0) + " meter<br>" +
            "Ruas jalan terjangkau: " + output.length;
        if (window.WebGISHooks && window.WebGISHooks.service) {
            window.WebGISHooks.service({
                info: info, facility: facility, maxDistance: maxDistance,
                graph: graph, distances: distances
            });
        }
    }

    // MENGAMBIL FITUR DARI LAYER
    function getFeatures(layer) {
        var features = [];

        layer.eachLayer(function (item) {
            if (item.feature) {
                features.push(item.feature);
            }
        });

        return features;
    }

    // CLIP GARIS
    function clipLine(line, mask) {
        var boundary = turf.polygonToLine(mask);
        var split = turf.lineSplit(line, boundary);
        var output = [];

        split.features.forEach(function (segment) {
            var length = turf.length(segment, {
                units: "kilometers"
            });

            if (length <= 0) return;

            var midpoint = turf.along(segment, length / 2, {
                units: "kilometers"
            });

            if (turf.booleanPointInPolygon(midpoint, mask)) {
                output.push(segment);
            }
        });

        return output;
    }

    // CLIP BERDASARKAN TIPE GEOMETRI
    function clipFeature(feature, mask) {
        var type = feature.geometry.type;

        if (type === "Point") {
            return turf.booleanPointInPolygon(feature, mask)
                ? [feature] : [];
        }

        if (type === "MultiPoint") {
            return feature.geometry.coordinates
                .filter(function (coordinate) {
                    return turf.booleanPointInPolygon(
                        turf.point(coordinate), mask
                    );
                })
                .map(function (coordinate) {
                    return turf.point(coordinate, feature.properties);
                });
        }

        if (type === "LineString") {
            return clipLine(feature, mask);
        }

        if (type === "MultiLineString") {
            var lines = [];

            feature.geometry.coordinates.forEach(function (coordinates) {
                var line = turf.lineString(coordinates, feature.properties);
                lines = lines.concat(clipLine(line, mask));
            });

            return lines;
        }

        if (type === "Polygon" || type === "MultiPolygon") {
            var intersection = turf.intersect(feature, mask);
            return intersection ? [intersection] : [];
        }

        return [];
    }

    // ANALISIS CLIP
    function runClip() {
        var layerName = $("clip-layer").value;
        var districtName = $("clip-district").value;

        if (!districtName) {
            info.textContent = "Pilih kecamatan terlebih dahulu.";
            return;
        }

        var targetLayer = clipLayers[layerName];
        var mask = null;

        layer_BatasAdministrasiKecamatan_1.eachLayer(function (item) {
            if (!item.feature) return;

            if (item.feature.properties.Kecamatan === districtName) {
                mask = item.feature;
            }
        });

        if (!mask) {
            info.textContent = "Batas kecamatan tidak ditemukan.";
            return;
        }

        clipResult.clearLayers();

        var features = getFeatures(targetLayer);
        var output = [];

        try {
            features.forEach(function (feature) {
                if (!feature.geometry) return;

                var results = clipFeature(feature, mask);

                results.forEach(function (result) {
                    output.push(result);
                });
            });
        } catch (error) {
            console.error("Clip error:", error);
            info.textContent =
                "Clip gagal. Periksa geometri layer dan konsol browser.";
            return;
        }

        if (output.length === 0) {
            info.textContent =
                "Tidak ada fitur yang ditemukan dalam kecamatan tersebut.";
            return;
        }

        var resultLayer = L.geoJSON(
            turf.featureCollection(output),
            {
                style: {
                    color: "#d62828",
                    weight: 3,
                    fillColor: "#fca311",
                    fillOpacity: 0.35
                },
                pointToLayer: function (feature, latlng) {
                    return L.circleMarker(latlng, {
                        radius: 7,
                        color: "#b91c1c",
                        fillColor: "#f97316",
                        fillOpacity: 0.9,
                        weight: 2
                    });
                }
            }
        );

        resultLayer.addTo(clipResult);

        map.fitBounds(clipResult.getBounds(), {
            padding: [25, 25]
        });

        info.innerHTML =
            "<b>Clip berhasil dijalankan.</b><br>" +
            "Layer: " + layerName + "<br>" +
            "Kecamatan: " + districtName + "<br>" +
            "Jumlah hasil: " + output.length + " fitur";
    }

    // ROUTING: MEMILIH TITIK ASAL/TUJUAN PADA PETA
    function setRoutePickMode(mode) {
        routePickMode = mode;
        info.textContent = mode === "start"
            ? "Klik lokasi titik asal pada peta."
            : "Klik lokasi titik tujuan pada peta.";
        map.getContainer().style.cursor = "crosshair";
    }

    // Tangkap klik pada fase CAPTURE agar klik tetap terbaca meskipun
    // berada tepat di atas poligon administrasi/statistik atau layer lain.
    // Saat mode pemilihan titik aktif, klik popup layer di bawahnya ditahan.
    function handleRouteMapClick(event) {
        // Jika sedang memilih titik routing, prioritaskan klik peta untuk routing.
        // Jika tidak, prioritaskan popup fasilitas ketika titik berada dekat kursor.
        if (!routePickMode) {
            var clickPoint = map.mouseEventToContainerPoint(event);
            var nearestFacility = null;
            var nearestDistance = 18;

            [layer_RumahSakit_6, layer_Puskesmas_7, layer_Klinik_5]
                .forEach(function (group) {
                    if (!group || !map.hasLayer(group) || !group.eachLayer) return;
                    group.eachLayer(function (item) {
                        if (!item.getLatLng) return;
                        var point = map.latLngToContainerPoint(item.getLatLng());
                        var distance = clickPoint.distanceTo(point);
                        if (distance <= nearestDistance) {
                            nearestDistance = distance;
                            nearestFacility = item;
                        }
                    });
                });

            if (nearestFacility && nearestFacility.openPopup) {
                event.preventDefault();
                event.stopPropagation();
                map.closePopup();
                nearestFacility.openPopup();
            }
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        var selectedPoint = map.mouseEventToLatLng(event);

        if (routePickMode === "start") {
            routeStart = selectedPoint;
            $("route-start-label").textContent =
                "Titik asal: " + selectedPoint.lat.toFixed(5) +
                ", " + selectedPoint.lng.toFixed(5);
            L.circleMarker(selectedPoint, {
                radius: 7, color: "#166534", fillColor: "#22c55e",
                fillOpacity: 1, weight: 2, interactive: false
            }).addTo(routeLayer);
        } else {
            routeEnd = selectedPoint;
            $("route-end-label").textContent =
                "Titik tujuan: " + selectedPoint.lat.toFixed(5) +
                ", " + selectedPoint.lng.toFixed(5);
            L.circleMarker(selectedPoint, {
                radius: 7, color: "#991b1b", fillColor: "#ef4444",
                fillOpacity: 1, weight: 2, interactive: false
            }).addTo(routeLayer);
        }

        routePickMode = null;
        map.getContainer().style.cursor = "";
        info.textContent =
            "Titik tersimpan. Pilih titik lainnya atau klik Jalankan Analisis.";
    }

    // Listener DOM fase capture berjalan sebelum event popup Leaflet.
    map.getContainer().addEventListener("click", handleRouteMapClick, true);

    $("route-start-pick").addEventListener("click", function () {
        setRoutePickMode("start");
    });

    $("route-end-pick").addEventListener("click", function () {
        setRoutePickMode("end");
    });

    // MENCARI RUTE DENGAN OSRM + SERVER CADANGAN
    async function runRouting() {
        if (!routeStart || !routeEnd) {
            info.textContent =
                "Tentukan titik asal dan titik tujuan terlebih dahulu.";
            return;
        }

        if (routeRequestActive) return;

        routeRequestActive = true;
        info.textContent = "Sedang mencari rute...";

        var coordinates =
            routeStart.lng + "," + routeStart.lat + ";" +
            routeEnd.lng + "," + routeEnd.lat;

        var servers = [
            "https://router.project-osrm.org/route/v1/driving/",
            "https://routing.openstreetmap.de/routed-car/route/v1/driving/"
        ];

        var data = null;
        var lastError = null;

        try {
            // MENCOBA SERVER UTAMA DAN SERVER CADANGAN
            for (var i = 0; i < servers.length; i++) {
                info.textContent = i === 0
                    ? "Menghubungkan ke server routing utama..."
                    : "Server utama gagal. Mencoba server cadangan...";

                var controller = new AbortController();
                var timeout = setTimeout(function () {
                    controller.abort();
                }, 15000);

                try {
                    var url = servers[i] + coordinates +
                        "?overview=full&geometries=geojson&steps=false";

                    var response = await fetch(url, {
                        signal: controller.signal
                    });

                    if (!response.ok) {
                        throw new Error("HTTP " + response.status);
                    }

                    var result = await response.json();

                    if (
                        result.code !== "Ok" ||
                        !result.routes ||
                        !result.routes.length
                    ) {
                        throw new Error(
                            result.message || "Rute tidak ditemukan."
                        );
                    }

                    data = result;
                    break;

                } catch (error) {
                    lastError = error;
                    console.warn(
                        "Server routing " + (i + 1) + " gagal:",
                        error
                    );
                } finally {
                    clearTimeout(timeout);
                }
            }

            if (!data) {
                throw new Error(
                    "Semua server routing gagal merespons. " +
                    (lastError ? lastError.message : "")
                );
            }

            // MENAMPILKAN RUTE
            routeLayer.clearLayers();

            var route = data.routes[0];

            var routeGeoJSON = {
                type: "Feature",
                properties: {},
                geometry: route.geometry
            };

            lastRouteFeature = routeGeoJSON;

            L.geoJSON(routeGeoJSON, {
                style: {
                    color: "#7c3aed",
                    weight: 5,
                    opacity: 0.9
                }
            }).addTo(routeLayer);

            // TITIK ASAL
            L.circleMarker(routeStart, {
                radius: 7,
                color: "#166534",
                fillColor: "#22c55e",
                fillOpacity: 1,
                weight: 2
            })
            .bindPopup("<b>Titik Asal</b>")
            .addTo(routeLayer);

            // TITIK TUJUAN
            L.circleMarker(routeEnd, {
                radius: 7,
                color: "#991b1b",
                fillColor: "#ef4444",
                fillOpacity: 1,
                weight: 2
            })
            .bindPopup("<b>Titik Tujuan</b>")
            .addTo(routeLayer);

            // INFORMASI JARAK DAN WAKTU
            var distanceKm = route.distance / 1000;
            var durationMin = route.duration / 60;

            map.fitBounds(routeLayer.getBounds(), {
                padding: [35, 35]
            });

            info.innerHTML =
                "<b>Rute berhasil ditemukan.</b><br>" +
                "Jarak: " + distanceKm.toFixed(2) + " km<br>" +
                "Estimasi waktu: " +
                durationMin.toFixed(0) + " menit<br>" +
                "<span style='font-size:10px;color:#777;'>" +
                "Menggunakan jaringan jalan OpenStreetMap.</span>";

        } catch (error) {
            console.error("Routing error:", error);

            info.textContent =
                "Routing gagal: " + error.message;

        } finally {
            routeRequestActive = false;
        }
    }

    // MENJALANKAN ANALISIS
    function runAnalysis() {
        var type = $("analysis-type").value;

        try {
            if (type === "buffer") {
                runBuffer();
            } else if (type === "service-area") {
                runServiceArea();
            } else if (type === "clip") {
                runClip();
            } else if (type === "routing") {
                runRouting();
            }
        } catch (error) {
            console.error("Analysis error:", error);
            info.textContent =
                "Analisis gagal. Periksa konsol browser.";
        }
    }

    // EKSPOR HASIL ANALISIS KE GEOJSON, KML, SHP ZIP, DAN GPKG
    function getExportGeoJSON(type) {
        var group = type === "buffer" ? bufferResult :
            type === "service-area" ? serviceAreaResult :
            type === "clip" ? clipResult : routeLayer;
        var collection = group.toGeoJSON();
        if (!collection || !collection.features || !collection.features.length) {
            throw new Error("Belum ada hasil untuk diekspor. Jalankan analisis terlebih dahulu.");
        }
        collection.features = collection.features.filter(function (feature) {
            return feature && feature.geometry;
        });
        if (!collection.features.length) {
            throw new Error("Hasil tidak memiliki geometri yang dapat diekspor.");
        }
        return collection;
    }

    function downloadBlob(blob, filename) {
        var url = URL.createObjectURL(blob);
        var link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    }

    function geoJSONToKML(collection) {
        function esc(value) {
            return String(value == null ? "" : value).replace(/&/g, "&amp;")
                .replace(/</g, "&lt;").replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;").replace(/'/g, "&apos;");
        }
        function coords(list) {
            return list.map(function (c) { return c[0] + "," + c[1] + (c.length > 2 ? "," + c[2] : ",0"); }).join(" ");
        }
        function geometry(g) {
            if (!g) return "";
            var c = g.coordinates;
            if (g.type === "Point") return "<Point><coordinates>" + coords([c]) + "</coordinates></Point>";
            if (g.type === "LineString") return "<LineString><coordinates>" + coords(c) + "</coordinates></LineString>";
            if (g.type === "Polygon") return "<Polygon>" + c.map(function (ring, i) { return "<" + (i ? "innerBoundaryIs" : "outerBoundaryIs") + "><LinearRing><coordinates>" + coords(ring) + "</coordinates></LinearRing></" + (i ? "innerBoundaryIs" : "outerBoundaryIs") + ">"; }).join("") + "</Polygon>";
            if (g.type === "MultiPoint") return "<MultiGeometry>" + c.map(function (p) { return geometry({ type: "Point", coordinates: p }); }).join("") + "</MultiGeometry>";
            if (g.type === "MultiLineString") return "<MultiGeometry>" + c.map(function (line) { return geometry({ type: "LineString", coordinates: line }); }).join("") + "</MultiGeometry>";
            if (g.type === "MultiPolygon") return "<MultiGeometry>" + c.map(function (poly) { return geometry({ type: "Polygon", coordinates: poly }); }).join("") + "</MultiGeometry>";
            if (g.type === "GeometryCollection") return "<MultiGeometry>" + g.geometries.map(geometry).join("") + "</MultiGeometry>";
            return "";
        }
        var placemarks = collection.features.map(function (f, i) {
            var props = f.properties || {};
            var name = props.name || props.nama || props.nama_rs || props.nama_fasya || "Fitur " + (i + 1);
            var description = Object.keys(props).map(function (key) {
                return "<b>" + esc(key) + "</b>: " + esc(props[key]);
            }).join("<br>");
            return "<Placemark><name>" + esc(name) + "</name><description><![CDATA[" + description + "]]></description>" + geometry(f.geometry) + "</Placemark>";
        }).join("");
        return '<?xml version="1.0" encoding="UTF-8"?>' +
            '<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Hasil Analisis WebGIS Kulon Progo</name>' + placemarks + '</Document></kml>';
    }

    function exportShapefile(collection) {
        if (!window.shpwrite || typeof window.shpwrite.zip !== "function") {
            throw new Error("Library Shapefile belum dimuat. Tambahkan script shp-write pada index.html.");
        }
        var zipData = window.shpwrite.zip(collection, {
            folder: "hasil_analisis",
            filename: "hasil_analisis",
            outputType: "blob",
            types: { point: "titik", polygon: "area", polyline: "garis" }
        });
        if (zipData && typeof zipData.then === "function") {
            return zipData.then(function (data) {
                downloadBlob(data instanceof Blob ? data : new Blob([data], { type: "application/zip" }), "hasil_analisis.zip");
            });
        }
        downloadBlob(zipData instanceof Blob ? zipData : new Blob([zipData], { type: "application/zip" }), "hasil_analisis.zip");
    }

    async function exportGeoPackage(collection, type) {
        if (!window.GeoPackage || !window.GeoPackage.GeoPackageAPI) {
            throw new Error("Library GeoPackage belum dimuat. Tambahkan script GeoPackage pada index.html.");
        }
        var G = window.GeoPackage;
        if (G.setSqljsWasmLocateFile) {
            G.setSqljsWasmLocateFile(function (file) {
                return "https://unpkg.com/@ngageoint/geopackage/dist/" + file;
            });
        }
        var gp = await G.GeoPackageAPI.create();
        var groups = {};
        collection.features.forEach(function (feature) {
            var geomType = feature.geometry && feature.geometry.type;
            if (!geomType) return;
            var table = /Polygon/.test(geomType) ? "area" :
                /Line/.test(geomType) ? "jaringan_jalan" :
                /Point/.test(geomType) ? "titik" : "geometri_lain";
            if (!groups[table]) groups[table] = [];
            groups[table].push(feature);
        });
        var tableNames = Object.keys(groups);
        if (!tableNames.length) throw new Error("Tidak ada geometri untuk GeoPackage.");
        for (var i = 0; i < tableNames.length; i++) {
            var tableName = tableNames[i];
            gp.createFeatureTableFromProperties(tableName, []);
            await gp.addGeoJSONFeaturesToGeoPackage(groups[tableName], tableName, true, 500);
        }
        var bytes = await gp.export();
        downloadBlob(new Blob([bytes], { type: "application/geopackage+sqlite3" }),
            "hasil_analisis_" + type + ".gpkg");
    }

    async function exportAnalysis() {
        var type = $("export-layer").value;
        var format = $("export-format").value;
        try {
            var collection = getExportGeoJSON(type);
            var filename = "hasil_" + type.replace(/-/g, "_");
            if (format === "geojson") {
                downloadBlob(new Blob([JSON.stringify(collection, null, 2)],
                    { type: "application/geo+json;charset=utf-8" }), filename + ".geojson");
            } else if (format === "kml") {
                downloadBlob(new Blob([geoJSONToKML(collection)],
                    { type: "application/vnd.google-earth.kml+xml;charset=utf-8" }), filename + ".kml");
            } else if (format === "shp") {
                await exportShapefile(collection);
            } else if (format === "gpkg") {
                await exportGeoPackage(collection, type);
            }
            info.textContent = "Ekspor " + format.toUpperCase() + " berhasil disiapkan.";
        } catch (error) {
            console.error("Export error:", error);
            info.textContent = "Ekspor gagal: " + error.message;
        }
    }

    // MENGHAPUS HASIL
    function clearResults() {
        bufferResult.clearLayers();
        clipResult.clearLayers();
        serviceAreaResult.clearLayers();
        routeLayer.clearLayers();
        lastRouteFeature = null;

        routeStart = null;
        routeEnd = null;
        routePickMode = null;
        map.getContainer().style.cursor = "";

        $("route-start-label").textContent =
            "Titik asal: belum dipilih";
        $("route-end-label").textContent =
            "Titik tujuan: belum dipilih";

        info.textContent = "Hasil analisis telah dihapus.";
    }

    // EVENT
    $("analysis-type").addEventListener("change", changeAnalysis);

    $("buffer-layer").addEventListener("change", loadFacilities);
    $("service-layer").addEventListener("change", loadServiceFacilities);

    $("analysis-run").addEventListener("click", runAnalysis);

    $("analysis-clear").addEventListener("click", clearResults);
    $("analysis-export").addEventListener("click", exportAnalysis);

    // PRIORITASKAN TITIK FASILITAS DI ATAS POLIGON ADMINISTRASI/STATISTIK
    function bringFacilityPointsToFront() {
        [layer_RumahSakit_6, layer_Puskesmas_7, layer_Klinik_5]
            .forEach(function (group) {
                if (!group || !group.eachLayer) return;
                group.eachLayer(function (item) {
                    if (item.setZIndexOffset) item.setZIndexOffset(1000);
                    if (item.bringToFront) item.bringToFront();
                });
                if (group.bringToFront) group.bringToFront();
            });
    }

    map.on("overlayadd", function () {
        setTimeout(bringFacilityPointsToFront, 50);
    });

    // =========================================================
    // SIMBOL FASILITAS KESEHATAN  (UBAH SIMBOL DI SINI)
    //   color   : warna pin
    //   glyph   : "hospital" (huruf H) | "cross" (palang medis)
    //             | "clinic" (plus dalam cincin)
    //   width/height : ukuran ikon di peta (piksel)
    //   iconUrl : isi path gambar sendiri (png/svg), misalnya
    //             "legend/rs_baru.png". Kosongkan "" untuk simbol bawaan.
    //             Kalau diisi, simbol di peta DAN di legenda ikut berubah.
    // =========================================================
    var facilitySymbols = {
        "Rumah Sakit": {
            layer: layer_RumahSakit_6, legendKey: "RumahSakit_6",
            color: "#dc2626", glyph: "hospital",
            width: 34, height: 44, iconUrl: ""
        },
        "Puskesmas": {
            layer: layer_Puskesmas_7, legendKey: "Puskesmas_7",
            color: "#16a34a", glyph: "cross",
            width: 30, height: 40, iconUrl: ""
        },
        "Klinik": {
            layer: layer_Klinik_5, legendKey: "Klinik_5",
            color: "#2563eb", glyph: "clinic",
            width: 28, height: 37, iconUrl: ""
        }
    };

    function pinSVG(sym, w, h) {
        var glyphs = {
            hospital: '<text x="16" y="21" text-anchor="middle" ' +
                'font-family="Arial,sans-serif" font-size="15" ' +
                'font-weight="700" fill="#fff">H</text>',
            cross: '<path d="M13.5 8h5v4.5H23v5h-4.5V22h-5v-4.5H9v-5h4.5z" fill="#fff"/>',
            clinic: '<circle cx="16" cy="15" r="7.5" fill="none" stroke="#fff" stroke-width="1.8"/>' +
                '<path d="M14.8 11h2.4v3.8H21v2.4h-3.8V21h-2.4v-3.8H11v-2.4h3.8z" fill="#fff"/>'
        };
        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 42" ' +
            'width="' + w + '" height="' + h + '">' +
            '<path d="M16 1C8 1 2 7 2 15c0 10 14 26 14 26s14-16 14-26C30 7 24 1 16 1z" ' +
            'fill="' + sym.color + '" stroke="#fff" stroke-width="2"/>' +
            (glyphs[sym.glyph] || glyphs.cross) + '</svg>';
    }

    function makeFacilityIcon(sym) {
        var w = sym.width, h = sym.height;
        if (sym.iconUrl) {
            return L.icon({
                iconUrl: sym.iconUrl,
                iconSize: [w, h],
                iconAnchor: [w / 2, h],
                popupAnchor: [0, -h + 6]
            });
        }
        return L.divIcon({
            className: "facility-pin",
            html: pinSVG(sym, w, h),
            iconSize: [w, h],
            iconAnchor: [w / 2, h],
            popupAnchor: [0, -h + 6]
        });
    }

    // Ganti titik lingkaran bawaan dengan marker ikon
    Object.keys(facilitySymbols).forEach(function (name) {
        var sym = facilitySymbols[name];
        var group = sym.layer;
        var icon = makeFacilityIcon(sym);
        var field = facilityLayers[name].field;
        var olds = [];

        group.eachLayer(function (item) {
            if (item.feature && item.getLatLng && !item._facilityMarker) olds.push(item);
        });

        olds.forEach(function (old) {
            var props = old.feature.properties || {};
            var marker = L.marker(old.getLatLng(), {
                icon: icon,
                pane: group.options.pane,
                title: props[field] || name,
                riseOnHover: true
            });
            marker.feature = old.feature;
            marker._facilityMarker = true;

            var popup = old.getPopup && old.getPopup();
            if (popup) {
                marker.bindPopup(popup.getContent(), { maxHeight: 400 });
            }

            group.removeLayer(old);
            group.addLayer(marker);
        });
    });

    // =========================================================
    // LAYER & LEGENDA  (satu panel: nyala/mati + legenda + urutan)
    // Baris paling atas = tampil paling depan di peta.
    // =========================================================
    (function buildLayerPanel() {
        var panes = [
            "pane_Puskesmas_7", "pane_RumahSakit_6", "pane_Klinik_5",
            "pane_JaringanJalan_4", "pane_StatistikFasilitasKesehatan_3",
            "pane_GarisBatasKecamatan_2", "pane_BatasAdministrasiKecamatan_1",
            "pane_GoogleSatelit_0"
        ];
        // entri dengan properti "pane" sendiri (mis. WorldPop) tidak memakai daftar bawaan
        var paneIdx = 0;
        var items = overlaysTree.map(function (entry) {
            return { pane: entry.pane || panes[paneIdx++], label: entry.label, layer: entry.layer };
        });
        var STORAGE_KEY = "webgis_kulonprogo_layer_order_v3";

        // pulihkan urutan terakhir yang disimpan (jika ada)
        try {
            var saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
            if (Array.isArray(saved) && saved.length === items.length) {
                var byPane = {};
                items.forEach(function (it) { byPane[it.pane] = it; });
                var restored = saved.map(function (p) { return byPane[p]; });
                if (restored.every(Boolean)) items = restored;
            }
        } catch (error) { /* abaikan */ }

        function apply() {
            items.forEach(function (it, i) {
                var pane = map.getPane(it.pane);
                if (pane) pane.style.zIndex = 400 + (items.length - 1 - i);
            });
        }

        function save() {
            try {
                localStorage.setItem(STORAGE_KEY,
                    JSON.stringify(items.map(function (it) { return it.pane; })));
            } catch (error) { /* abaikan */ }
        }

        function fixLegendIcons(root) {
            root.querySelectorAll("img").forEach(function (img) {
                var src = img.getAttribute("src") || "";
                Object.keys(facilitySymbols).forEach(function (name) {
                    var sym = facilitySymbols[name];
                    if (src.indexOf(sym.legendKey + ".png") === -1) return;
                    img.src = sym.iconUrl ||
                        "data:image/svg+xml;charset=utf-8," +
                        encodeURIComponent(pinSVG(sym, 18, 24));
                    img.style.width = "18px";
                    img.style.height = "24px";
                });
            });
        }

        // sembunyikan kontrol layer bawaan qgis2web (diganti panel ini)
        try { lay.getContainer().style.display = "none"; } catch (error) { /* abaikan */ }

        var control = L.control({ position: "topright" });
        var ul = null;
        var dragFrom = null;

        function move(from, to) {
            if (to < 0 || to >= items.length || from === to) return;
            var moved = items.splice(from, 1)[0];
            items.splice(to, 0, moved);
            apply();
            save();
            render();
        }

        function render() {
            ul.innerHTML = "";
            items.forEach(function (it, i) {
                var li = document.createElement("li");
                li.draggable = true;
                li.innerHTML =
                    '<span class="lp-grip" title="Seret untuk mengurutkan">⋮⋮</span>' +
                    '<label class="lp-main">' +
                    '<input type="checkbox">' +
                    '<span class="lp-content">' + it.label + '</span>' +
                    '</label>' +
                    '<span class="lp-btns">' +
                    '<button type="button" class="lp-up" title="Naikkan"' +
                    (i === 0 ? " disabled" : "") + '>▲</button>' +
                    '<button type="button" class="lp-down" title="Turunkan"' +
                    (i === items.length - 1 ? " disabled" : "") + '>▼</button>' +
                    '</span>';

                var checkbox = li.querySelector("input");
                checkbox.checked = map.hasLayer(it.layer);
                checkbox.addEventListener("change", function () {
                    if (checkbox.checked) {
                        map.addLayer(it.layer);
                    } else {
                        map.removeLayer(it.layer);
                    }
                });

                li.querySelector(".lp-up").onclick = function () { move(i, i - 1); };
                li.querySelector(".lp-down").onclick = function () { move(i, i + 1); };

                li.addEventListener("dragstart", function (e) {
                    dragFrom = i;
                    li.classList.add("dragging");
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(i));
                });
                li.addEventListener("dragover", function (e) {
                    e.preventDefault();
                    li.classList.add("over");
                });
                li.addEventListener("dragleave", function () {
                    li.classList.remove("over");
                });
                li.addEventListener("drop", function (e) {
                    e.preventDefault();
                    li.classList.remove("over");
                    if (dragFrom !== null) move(dragFrom, i);
                    dragFrom = null;
                });
                li.addEventListener("dragend", function () {
                    li.classList.remove("dragging");
                    dragFrom = null;
                });

                fixLegendIcons(li);
                ul.appendChild(li);
            });
        }

        control.onAdd = function () {
            var wrapper = L.DomUtil.create("div", "layer-panel-wrapper");
            if (window.innerWidth < 650) wrapper.classList.add("collapsed");

            wrapper.innerHTML =
                '<button class="lp-toggle" type="button" title="Layer dan Legenda">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
                'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/>' +
                '<line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r="1"/>' +
                '<circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>' +
                '</button>' +
                '<div class="lp-panel">' +
                '<div class="lp-header"><div>' +
                '<div class="lp-title">LAYER &amp; LEGENDA</div>' +
                '<div class="lp-subtitle">Nyalakan, urutkan, dan lihat simbol</div>' +
                '</div><button class="lp-close" type="button">×</button></div>' +
                '<div class="lp-body">' +
                '<div class="lp-hint">Seret baris atau pakai tombol ▲ ▼ untuk mengatur ' +
                'urutan. Paling atas = tampil paling depan.</div>' +
                '<ul class="lp-list"></ul></div></div>';

            ul = wrapper.querySelector(".lp-list");

            wrapper.querySelector(".lp-toggle").onclick = function () {
                wrapper.classList.toggle("collapsed");
            };
            wrapper.querySelector(".lp-close").onclick = function () {
                wrapper.classList.add("collapsed");
            };

            L.DomEvent.disableClickPropagation(wrapper);
            L.DomEvent.disableScrollPropagation(wrapper);

            render();
            return wrapper;
        };

        control.addTo(map);
        apply();
    })();

    // PERBAIKI STYLE GARIS (sebelumnya jatuh ke warna biru bawaan Leaflet
    // karena layer dibuat tanpa opsi "style")
    try {
        layer_JaringanJalan_4.options.style = style_JaringanJalan_4_0;
        layer_JaringanJalan_4.setStyle(style_JaringanJalan_4_0);

        layer_GarisBatasKecamatan_2.options.style = style_GarisBatasKecamatan_2_0;
        layer_GarisBatasKecamatan_2.setStyle(style_GarisBatasKecamatan_2_0);
    } catch (error) {
        console.warn("Gagal menerapkan style garis:", error);
    }

    // HEADER APLIKASI (JUDUL DI TENGAH + RINGKASAN JUMLAH FASILITAS)
    function countLayer(group) {
        var n = 0;
        group.eachLayer(function (item) { if (item.feature) n++; });
        return n;
    }

    var header = document.createElement("div");
    header.id = "app-header";
    header.innerHTML =
        '<div class="hdr-brand">' +
            '<div class="hdr-logo">' +
                '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" ' +
                'stroke-linecap="round" stroke-linejoin="round">' +
                '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/>' +
                '<path d="M12 7v5M9.5 9.5h5"/></svg>' +
            '</div>' +
            '<div class="hdr-brand-text"><b>WEBGIS</b><span>Kulon Progo</span></div>' +
        '</div>' +
        '<div class="hdr-title">' +
            '<h1>Sebaran dan Jangkauan Pelayanan Fasilitas Kesehatan</h1>' +
            '<p>KABUPATEN KULON PROGO, DAERAH ISTIMEWA YOGYAKARTA</p>' +
        '</div>' +
        '<div class="hdr-stats">' +
            '<div class="hdr-chip"><i style="background:#e63946"></i>Rumah Sakit <b>' +
                countLayer(layer_RumahSakit_6) + '</b></div>' +
            '<div class="hdr-chip"><i style="background:#e31a1c"></i>Puskesmas <b>' +
                countLayer(layer_Puskesmas_7) + '</b></div>' +
            '<div class="hdr-chip"><i style="background:#457b9d"></i>Klinik <b>' +
                countLayer(layer_Klinik_5) + '</b></div>' +
        '</div>';
    map.getContainer().appendChild(header);
    L.DomEvent.disableClickPropagation(header);
    L.DomEvent.disableScrollPropagation(header);

    // SKALA PETA
    L.control.scale({
        position: "bottomright",
        imperial: false,
        metric: true
    }).addTo(map);

    // KOORDINAT KURSOR
    var coordControl = L.control({ position: "bottomright" });
    coordControl.onAdd = function () {
        var div = L.DomUtil.create("div", "map-coords");
        div.innerHTML = "Lat: - &nbsp;|&nbsp; Lng: -";
        return div;
    };
    coordControl.addTo(map);

    map.on("mousemove", function (e) {
        var el = document.querySelector(".map-coords");
        if (el) {
            el.innerHTML = "Lat: " + e.latlng.lat.toFixed(5) +
                " &nbsp;|&nbsp; Lng: " + e.latlng.lng.toFixed(5);
        }
    });

    // KREDIT PEMBUAT & ATRIBUSI DATA
    map.attributionControl.addAttribution(
        'Data jalan &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap contributors</a>' +
        ' &middot; Dibuat oleh <b>Arjuna Oktavian Syabil (2306158301)</b>'
    );

    var credit = document.createElement("div");
    credit.id = "author-credit";
    credit.innerHTML =
        'Dibuat oleh <b>Arjuna Oktavian Syabil</b> (2306158301)' +
        ' &middot; Geografi FMIPA Universitas Indonesia';
    map.getContainer().appendChild(credit);
    L.DomEvent.disableClickPropagation(credit);

    // INISIALISASI
    loadFacilities();
    loadServiceFacilities();
    loadDistricts();
    changeAnalysis();
    bringFacilityPointsToFront();

})();