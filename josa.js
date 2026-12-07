// ==========================================
// LÓGICA REPORTE J.O.S.A. (NORMALIZACIÓN DE FECHAS, REMESAS Y DESGLOSE)
// ==========================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, get, onValue } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

export const VERSION_JOSA = "1.1.2";

const firebaseConfig = { 
    apiKey: "AIzaSyAE81KpvWVRKAc3l1mop6EEgCCeExq5wlo", 
    authDomain: "cifrasmac.firebaseapp.com", 
    databaseURL: "https://cifrasmac-default-rtdb.firebaseio.com", 
    projectId: "cifrasmac", 
    storageBucket: "cifrasmac.firebasestorage.app", 
    messagingSenderId: "916644687837", 
    appId: "1:916644687837:web:03d346cc48a071af1ed034" 
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

let bdMadreGlobal = [];

function actualizarVersionPieJosa() {
    const elVersion = document.getElementById("versionPieJosa") || document.querySelector("[data-version-josa]");
    if (elVersion) {
        elVersion.innerText = `v${VERSION_JOSA}`;
    }
}

onValue(ref(db, ".info/connected"), (s) => {
    let sem = document.getElementById("semaforoConexion");
    if (sem) {
        sem.className = s.val() ? "badge bg-success text-white px-2 py-1" : "badge bg-danger text-white px-2 py-1";
        sem.innerHTML = s.val() ? '<i class="bi bi-wifi"></i> ONLINE' : '<i class="bi bi-wifi-off"></i> OFFLINE';
    }
});

function aNumero(val) {
    if (val === undefined || val === null || val === "") return 0;
    const limpio = String(val).replace(/,/g, "").trim();
    const num = parseFloat(limpio);
    return isNaN(num) ? 0 : num;
}

function normalizarObjeto(item) {
    let limpio = {};
    if (!item || typeof item !== "object") return limpio;
    for (let key in item) {
        let nuevaKey = String(key || "").toUpperCase().trim();
        if (!nuevaKey) continue;
        let val = item[key];
        
        if (nuevaKey.includes('FECHA') || nuevaKey === 'DATE') {
            val = estandarizarFecha(val);
        }
        
        limpio[nuevaKey] = val;
    }
    return limpio;
}

// Función robusta para unificar cualquier formato de fecha a YYYY-MM-DD
function estandarizarFecha(fechaStr) {
    if (!fechaStr) return "";
    let limpio = String(fechaStr).trim().substring(0, 10);
    limpio = limpio.replace(/\//g, '-');
    
    let partes = limpio.split('-');
    if (partes.length === 3) {
        if (partes[0].length === 2 && partes[2].length === 4) {
            return `${partes[2]}-${partes[1].padStart(2, '0')}-${partes[0].padStart(2, '0')}`;
        }
        if (partes[0].length === 4) {
            return `${partes[0]}-${partes[1].padStart(2, '0')}-${partes[2].padStart(2, '0')}`;
        }
    }
    return limpio;
}

function obtenerFechaRegistro(reg) {
    return estandarizarFecha(reg['FECHA'] || reg['FECHA_REGISTRO'] || reg['DATE']);
}

function cargarDatosJosa() {
    actualizarVersionPieJosa();
    get(ref(db, 'bd_madre')).then((snapshot) => {
        if (snapshot.exists()) {
            let dataRaw = snapshot.val();
            let listaOriginal = Array.isArray(dataRaw) ? dataRaw.filter(Boolean) : Object.values(dataRaw || {});
            bdMadreGlobal = listaOriginal.map(normalizarObjeto);
            console.log("✅ BD Madre cargada y fechas normalizadas. Total registros:", bdMadreGlobal.length);
        } else {
            bdMadreGlobal = [];
        }
        inicializarEventosFechas();
    }).catch(err => console.error("❌ Error al cargar bd_madre:", err));
}

function inicializarEventosFechas() {
    const inputInicio = document.getElementById('inputFechaInicio');
    const inputFin = document.getElementById('inputFechaFin');

    if (inputInicio && inputFin) {
        inputInicio.addEventListener('change', procesarFiltroJosa);
        inputFin.addEventListener('change', procesarFiltroJosa);
    }
}

function buscarRemesaPorFecha(fechaBuscada) {
    if (!fechaBuscada) return "--";
    let fBusq = estandarizarFecha(fechaBuscada);
    let coincidencias = bdMadreGlobal.filter(reg => {
        let fReg = obtenerFechaRegistro(reg);
        return fReg === fBusq && reg['REMESA'] !== undefined && String(reg['REMESA']).trim() !== "";
    });

    if (coincidencias.length === 0) return "No asignada";

    const remesas = [...new Set(coincidencias.map(r => String(r['REMESA']).trim()))];
    return remesas.join(", ");
}

function procesarFiltroJosa() {
    const fechaInicioVal = document.getElementById('inputFechaInicio').value;
    const fechaFinVal = document.getElementById('inputFechaFin').value;
    const badgeRemesaInicio = document.getElementById('badgeRemesaInicio');
    const badgeRemesaFin = document.getElementById('badgeRemesaFin');

    let fechaInicio = estandarizarFecha(fechaInicioVal);
    let fechaFin = estandarizarFecha(fechaFinVal);

    if (badgeRemesaInicio) {
        badgeRemesaInicio.innerText = fechaInicio ? `Remesa: ${buscarRemesaPorFecha(fechaInicio)}` : "Remesa: --";
    }

    if (badgeRemesaFin) {
        badgeRemesaFin.innerText = fechaFin ? `Remesa: ${buscarRemesaPorFecha(fechaFin)}` : "Remesa: --";
    }

    if (!fechaInicio || !fechaFin) {
        return;
    }

    let registrosRango = bdMadreGlobal.filter(reg => {
        let fReg = obtenerFechaRegistro(reg);
        if (!fReg) return false;
        return fReg >= fechaInicio && fReg <= fechaFin;
    });

    console.log(`Registros encontrados entre ${fechaInicio} y ${fechaFin}:`, registrosRango.length);

    renderTablaGeneral(registrosRango);
    renderTablaModulos(registrosRango);
    renderDesgloseModulosRemesas(registrosRango);
}

// TABLA 1: Consolidado Distrital
function renderTablaGeneral(registros) {
    const tbody = document.getElementById('tbodyJosaGeneral');
    if (!tbody) return;
    tbody.innerHTML = "";

    if (registros.length === 0) {
        tbody.innerHTML = `<tr><td colspan="11" class="text-muted py-3">No hay registros en el rango de fechas seleccionado.</td></tr>`;
        return;
    }

    const columnasSuma = [
        "INSCRIPCIONES", "CORRECCION_DE_DATOS_PERSONALES", "CAMBIO_DE_DOMICILIO", 
        "REPOSICION_REIMPRESIONES", "CORR__DE_DATOS_DIRECCION", "REINCORPORACION", 
        "REEMPLAZO", "TOTAL_DE_TRAMITES", "ENTREGADAS", "CRED_PROD_CANJE_POR_NUEVA"
    ];

    let tr = document.createElement('tr');
    tr.className = "fila-totales";
    
    let tdDtto = document.createElement('td');
    tdDtto.innerText = "03";
    tr.appendChild(tdDtto);

    columnasSuma.forEach(col => {
        let td = document.createElement('td');
        let sumaCol = 0;
        registros.forEach(r => {
            let claveReal = regTieneColumna(r, col);
            sumaCol += aNumero(r[claveReal]);
        });
        td.innerText = sumaCol;
        tr.appendChild(td);
    });

    tbody.appendChild(tr);
}

// TABLA 2: Consolidado por Módulo
function renderTablaModulos(registros) {
    const tbody = document.getElementById('tbodyJosaModulos');
    if (!tbody) return;
    tbody.innerHTML = "";

    if (registros.length === 0) {
        tbody.innerHTML = `<tr><td colspan="13" class="text-muted py-3">No hay registros en el rango de fechas seleccionado.</td></tr>`;
        return;
    }

    const modulosList = ["50351", "50353", "50354"];
    const columnasMod = [
        "INSCRIPCIONES", "CORRECCION_DE_DATOS_PERSONALES", "CAMBIO_DE_DOMICILIO", 
        "REPOSICION_REIMPRESIONES", "CORR__DE_DATOS_DIRECCION", "REINCORPORACION", 
        "REEMPLAZO", "TOTAL_DE_TRAMITES", "ENTREGADAS", "ACTUALIZACION", 
        "RETIRADAS_POR_CAUSA", "CRED_PROD_CANJE_POR_NUEVA"
    ];

    let granTotalMod = {};
    columnasMod.forEach(c => granTotalMod[c] = 0);

    modulosList.forEach(modNombre => {
        let regsMod = registros.filter(r => {
            let mVal = String(r['MODULO'] || '').trim();
            return mVal.includes(modNombre);
        });
        
        let trMod = document.createElement('tr');
        let tdMod = document.createElement('td');
        tdMod.className = "fw-bold text-primary";
        tdMod.innerText = modNombre;
        trMod.appendChild(tdMod);

        columnasMod.forEach(col => {
            let sumaModCol = 0;
            regsMod.forEach(r => {
                let claveReal = regTieneColumna(r, col);
                sumaModCol += aNumero(r[claveReal]);
            });

            granTotalMod[col] += sumaModCol;

            let td = document.createElement('td');
            td.innerText = sumaModCol;
            trMod.appendChild(td);
        });

        tbody.appendChild(trMod);
    });

    let trTotal = document.createElement('tr');
    trTotal.className = "fila-totales";
    let tdLabel = document.createElement('td');
    tdLabel.innerText = "TOTAL";
    trTotal.appendChild(tdLabel);

    columnasMod.forEach(col => {
        let td = document.createElement('td');
        td.innerText = granTotalMod[col];
        trTotal.appendChild(td);
    });

    tbody.appendChild(trTotal);
}

// TABLA 3: Desglose de remesas y registros por módulo en el rango de fechas
function renderDesgloseModulosRemesas(registros) {
    const tbody = document.getElementById('tbodyJosaDesglose');
    if (!tbody) return;
    tbody.innerHTML = "";

    if (registros.length === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="text-muted py-3">No hay registros de remesas en el rango de fechas seleccionado.</td></tr>`;
        return;
    }

    const modulosList = ["50351", "50353", "50354"];
    const columnasDesglose = [
        "INSCRIPCIONES", "CORRECCION_DE_DATOS_PERSONALES", "CAMBIO_DE_DOMICILIO",
        "REPOSICION_REIMPRESIONES", "CORR__DE_DATOS_DIRECCION", "REINCORPORACION",
        "REEMPLAZO", "TOTAL_DE_TRAMITES", "ENTREGADAS", "ACTUALIZACION",
        "RETIRADAS_POR_CAUSA", "CRED_PROD_CANJE_POR_NUEVA"
    ];

    let totalFilasPintadas = 0;

    modulosList.forEach(modNombre => {
        const regsMod = registros
            .filter(r => String(r['MODULO'] || '').trim().includes(modNombre))
            .sort((a, b) => {
                const fa = obtenerFechaRegistro(a);
                const fb = obtenerFechaRegistro(b);
                if (fa !== fb) return fa.localeCompare(fb);
                return String(a['REMESA'] || '').localeCompare(String(b['REMESA'] || ''), undefined, { numeric: true });
            });

        if (regsMod.length === 0) return;

        // Encabezado de bloque del módulo
        const trEnc = document.createElement('tr');
        trEnc.className = "table-secondary";
        trEnc.innerHTML = `<td colspan="15" class="text-start fw-bold text-dark py-1"><i class="bi bi-layers-fill text-primary"></i> Módulo ${modNombre} (${regsMod.length} registro(s) en rango)</td>`;
        tbody.appendChild(trEnc);

        const subtotales = {};
        columnasDesglose.forEach(c => subtotales[c] = 0);

        regsMod.forEach(reg => {
            totalFilasPintadas++;
            const remesaTxt = reg['REMESA'] !== undefined && String(reg['REMESA']).trim() !== ""
                ? String(reg['REMESA']).trim()
                : "Sin remesa";
            const fechaTxt = obtenerFechaRegistro(reg) || "--";

            const trFila = document.createElement('tr');

            const tdMod = document.createElement('td');
            tdMod.className = "fw-bold text-primary";
            tdMod.innerText = modNombre;
            trFila.appendChild(tdMod);

            const tdRem = document.createElement('td');
            tdRem.className = "fw-semibold";
            tdRem.innerText = remesaTxt;
            trFila.appendChild(tdRem);

            const tdFec = document.createElement('td');
            tdFec.innerText = fechaTxt;
            trFila.appendChild(tdFec);

            columnasDesglose.forEach(col => {
                const claveReal = regTieneColumna(reg, col);
                const valorNum = aNumero(reg[claveReal]);
                subtotales[col] += valorNum;

                const tdVal = document.createElement('td');
                tdVal.innerText = valorNum;
                trFila.appendChild(tdVal);
            });

            tbody.appendChild(trFila);
        });

        // Fila subtotal del módulo
        const trSub = document.createElement('tr');
        trSub.className = "fila-totales";

        const tdSubLabel = document.createElement('td');
        tdSubLabel.colSpan = 3;
        tdSubLabel.className = "text-end";
        tdSubLabel.innerText = `SUBTOTAL MÓDULO ${modNombre}:`;
        trSub.appendChild(tdSubLabel);

        columnasDesglose.forEach(col => {
            const tdSubVal = document.createElement('td');
            tdSubVal.innerText = subtotales[col];
            trSub.appendChild(tdSubVal);
        });

        tbody.appendChild(trSub);
    });

    if (totalFilasPintadas === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="text-muted py-3">No hay registros para los módulos 50351, 50353 o 50354 en el rango seleccionado.</td></tr>`;
    }
}

function limpiarClaveComparacion(k) {
    return String(k || "")
        .toUpperCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^A-Z0-9]/g, "");
}

function regTieneColumna(sampleObj, colKey) {
    if (!sampleObj) return colKey;
    if (sampleObj[colKey] !== undefined) return colKey;

    const alt1 = colKey.replace('CORR__', 'CORR_');
    if (sampleObj[alt1] !== undefined) return alt1;

    const targetLimpio = limpiarClaveComparacion(colKey);
    const llaveExactaLimpia = Object.keys(sampleObj).find(k => limpiarClaveComparacion(k) === targetLimpio);
    if (llaveExactaLimpia !== undefined) return llaveExactaLimpia;

    return colKey;
}

window.copiarTablaExcel = function(idTabla) {
    let tabla = document.getElementById(idTabla);
    if (!tabla) return;
    let rango = document.createRange();
    rango.selectNode(tabla);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(rango);
    try {
        document.execCommand('copy');
        alert("¡Tabla copiada al portapapeles! Ya puedes pegarla en Excel.");
    } catch (err) {
        alert("Error al copiar la tabla.");
    }
    window.getSelection().removeAllRanges();
};

cargarDatosJosa();
