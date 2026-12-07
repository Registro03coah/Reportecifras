// ==========================================
// LÓGICA REPORTE J.O.S.A. (REMESAS INICIAL-FINAL, SEMANAL, DIARIO Y DÍA SEMANA)
// ==========================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, get, onValue } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

export const VERSION_JOSA = "1.1.4";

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
let bdTotalesGlobal = [];

const MODULOS_OBJETIVO = ["50351", "50353", "50354"];

const COLUMNAS_CONCEPTO = [
    "INSCRIPCIONES",
    "CORRECCION_DE_DATOS_PERSONALES",
    "CAMBIO_DE_DOMICILIO",
    "REPOSICION_REIMPRESIONES",
    "CORR_DE_DATOS_DIRECCION",
    "REINCORPORACION",
    "REEMPLAZO",
    "TOTAL_DE_TRAMITES",
    "ENTREGADAS",
    "ACTUALIZACION",
    "RETIRADAS_POR_CAUSA",
    "CRED_PROD_CANJE_POR_NUEVA"
];

const COLUMNAS_GENERAL = [
    "INSCRIPCIONES",
    "CORRECCION_DE_DATOS_PERSONALES",
    "CAMBIO_DE_DOMICILIO",
    "REPOSICION_REIMPRESIONES",
    "CORR_DE_DATOS_DIRECCION",
    "REINCORPORACION",
    "REEMPLAZO",
    "TOTAL_DE_TRAMITES",
    "ENTREGADAS",
    "CRED_PROD_CANJE_POR_NUEVA"
];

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

function obtenerDiaSemana(fechaIso) {
    const f = estandarizarFecha(fechaIso);
    const partes = f.split('-');
    if (partes.length !== 3) return "--";
    const anio = parseInt(partes[0], 10);
    const mes = parseInt(partes[1], 10) - 1;
    const dia = parseInt(partes[2], 10);
    const fechaObj = new Date(Date.UTC(anio, mes, dia));
    if (isNaN(fechaObj.getTime())) return "--";
    const dias = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    return dias[fechaObj.getUTCDay()];
}

function obtenerClaveSemanaLunes(fechaIso) {
    const f = estandarizarFecha(fechaIso);
    const partes = f.split('-');
    if (partes.length !== 3) return "Sin fecha";
    const anio = parseInt(partes[0], 10);
    const mes = parseInt(partes[1], 10) - 1;
    const dia = parseInt(partes[2], 10);
    const d = new Date(Date.UTC(anio, mes, dia));
    if (isNaN(d.getTime())) return "Sin fecha";
    const diaSemana = d.getUTCDay();
    const diffLunes = diaSemana === 0 ? -6 : 1 - diaSemana;
    d.setUTCDate(d.getUTCDate() + diffLunes);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function formatearEtiquetaSemana(lunesIso) {
    if (!lunesIso || lunesIso === "Sin fecha") return "Sin fecha";
    const partes = lunesIso.split('-');
    const inicio = new Date(Date.UTC(parseInt(partes[0], 10), parseInt(partes[1], 10) - 1, parseInt(partes[2], 10)));
    const fin = new Date(inicio);
    fin.setUTCDate(inicio.getUTCDate() + 6);
    const finStr = `${fin.getUTCFullYear()}-${String(fin.getUTCMonth() + 1).padStart(2, '0')}-${String(fin.getUTCDate()).padStart(2, '0')}`;
    return `Sem ${lunesIso} al ${finStr}`;
}

function coincideModulo(regModulo, modObjetivo) {
    const limpio = String(regModulo || '').replace(/\D/g, '').trim();
    if (!limpio) return false;
    return limpio === modObjetivo || limpio.endsWith(modObjetivo) || String(regModulo || '').trim().includes(modObjetivo);
}

function cargarDatosJosa() {
    actualizarVersionPieJosa();
    Promise.all([
        get(ref(db, 'bd_madre')),
        get(ref(db, 'bdtotales'))
    ]).then(([snapMadre, snapTotales]) => {
        if (snapMadre.exists()) {
            const dataRaw = snapMadre.val();
            const listaOriginal = Array.isArray(dataRaw) ? dataRaw.filter(Boolean) : Object.values(dataRaw || {});
            bdMadreGlobal = listaOriginal.map(normalizarObjeto);
        } else {
            bdMadreGlobal = [];
        }

        if (snapTotales.exists()) {
            const totRaw = snapTotales.val();
            const totLista = Array.isArray(totRaw) ? totRaw.filter(Boolean) : Object.values(totRaw || {});
            bdTotalesGlobal = totLista.map(normalizarObjeto);
        } else {
            bdTotalesGlobal = [];
        }

        console.log(`✅ Datos cargados. bd_madre: ${bdMadreGlobal.length} | bdtotales: ${bdTotalesGlobal.length} (v${VERSION_JOSA})`);
        inicializarEventosFechas();
    }).catch(err => console.error("❌ Error al cargar datos JOSA:", err));
}

function inicializarEventosFechas() {
    const inputInicio = document.getElementById('inputFechaInicio');
    const inputFin = document.getElementById('inputFechaFin');

    if (inputInicio && inputFin) {
        inputInicio.addEventListener('change', procesarFiltroJosa);
        inputFin.addEventListener('change', procesarFiltroJosa);
        if (inputInicio.value && inputFin.value) {
            procesarFiltroJosa();
        }
    }
}

function obtenerRemesasDeFecha(fechaBuscada) {
    if (!fechaBuscada) return [];
    const fBusq = estandarizarFecha(fechaBuscada);
    const coincidencias = bdMadreGlobal.filter(reg => {
        const fReg = obtenerFechaRegistro(reg);
        return fReg === fBusq && reg['REMESA'] !== undefined && String(reg['REMESA']).trim() !== "";
    });
    return [...new Set(coincidencias.map(r => String(r['REMESA']).trim()))];
}

function buscarRemesaPorFecha(fechaBuscada) {
    if (!fechaBuscada) return "--";
    const remesas = obtenerRemesasDeFecha(fechaBuscada);
    return remesas.length > 0 ? remesas.join(", ") : "No asignada";
}

function remesaDentroDeRango(remesaVal, remIniNum, remFinNum) {
    if (remIniNum === null || remFinNum === null) return false;
    const minR = Math.min(remIniNum, remFinNum);
    const maxR = Math.max(remIniNum, remFinNum);
    const match = String(remesaVal || '').match(/(\d+)/);
    if (!match) return false;
    const n = parseInt(match[1], 10);
    return !isNaN(n) && n >= minR && n <= maxR;
}

function obtenerTotalesEnRango(fechaInicio, fechaFin, registrosMadreRango, remesasIni, remesasFin) {
    const paresEnMadre = new Set();
    const fechaPorParMadre = new Map();

    registrosMadreRango.forEach(reg => {
        const rem = String(reg['REMESA'] || '').trim();
        const modStr = String(reg['MODULO'] || '').trim();
        const fReg = obtenerFechaRegistro(reg);
        MODULOS_OBJETIVO.forEach(modObj => {
            if (coincideModulo(modStr, modObj) && rem) {
                const key = `${modObj}__${rem}`;
                paresEnMadre.add(key);
                if (!fechaPorParMadre.has(key) && fReg) {
                    fechaPorParMadre.set(key, fReg);
                }
            }
        });
    });

    const mIni = remesasIni.length > 0 ? parseInt((String(remesasIni[0]).match(/(\d+)/) || [])[1], 10) : NaN;
    const mFin = remesasFin.length > 0 ? parseInt((String(remesasFin[remesasFin.length - 1]).match(/(\d+)/) || [])[1], 10) : NaN;
    const tieneRangoRemesa = !isNaN(mIni) && !isNaN(mFin);

    return bdTotalesGlobal
        .filter(reg => {
            const rem = String(reg['REMESA'] || '').trim();
            const modStr = String(reg['MODULO'] || '').trim();
            const fTot = obtenerFechaRegistro(reg);

            const coincideModObj = MODULOS_OBJETIVO.some(modObj => coincideModulo(modStr, modObj));
            if (!coincideModObj) return false;

            if (fTot && fTot >= fechaInicio && fTot <= fechaFin) return true;

            if (tieneRangoRemesa && rem && remesaDentroDeRango(rem, mIni, mFin)) return true;

            for (const modObj of MODULOS_OBJETIVO) {
                if (coincideModulo(modStr, modObj) && rem && paresEnMadre.has(`${modObj}__${rem}`)) {
                    return true;
                }
            }
            return false;
        })
        .map(reg => {
            const rem = String(reg['REMESA'] || '').trim();
            const modStr = String(reg['MODULO'] || '').trim();
            let fechaEfectiva = obtenerFechaRegistro(reg);
            if (!fechaEfectiva) {
                for (const modObj of MODULOS_OBJETIVO) {
                    if (coincideModulo(modStr, modObj) && rem && fechaPorParMadre.has(`${modObj}__${rem}`)) {
                        fechaEfectiva = fechaPorParMadre.get(`${modObj}__${rem}`);
                        break;
                    }
                }
            }
            return { ...reg, _FECHA_EFECTIVA: fechaEfectiva };
        });
}

function procesarFiltroJosa() {
    const inputInicio = document.getElementById('inputFechaInicio');
    const inputFin = document.getElementById('inputFechaFin');
    const badgeRemesaInicio = document.getElementById('badgeRemesaInicio');
    const badgeRemesaFin = document.getElementById('badgeRemesaFin');

    const fechaInicio = estandarizarFecha(inputInicio ? inputInicio.value : "");
    const fechaFin = estandarizarFecha(inputFin ? inputFin.value : "");

    const remesasIni = fechaInicio ? obtenerRemesasDeFecha(fechaInicio) : [];
    const remesasFin = fechaFin ? obtenerRemesasDeFecha(fechaFin) : [];

    if (badgeRemesaInicio) {
        badgeRemesaInicio.innerText = fechaInicio ? `Remesa: ${buscarRemesaPorFecha(fechaInicio)}` : "Remesa: --";
    }

    if (badgeRemesaFin) {
        badgeRemesaFin.innerText = fechaFin ? `Remesa: ${buscarRemesaPorFecha(fechaFin)}` : "Remesa: --";
    }

    if (!fechaInicio || !fechaFin) {
        return;
    }

    const registrosMadreRango = bdMadreGlobal.filter(reg => {
        const fReg = obtenerFechaRegistro(reg);
        if (!fReg) return false;
        return fReg >= fechaInicio && fReg <= fechaFin;
    });

    const registrosTotalesRango = obtenerTotalesEnRango(
        fechaInicio,
        fechaFin,
        registrosMadreRango,
        remesasIni,
        remesasFin
    );

    renderTablaGeneral(registrosMadreRango.length > 0 ? registrosMadreRango : registrosTotalesRango);
    renderTablaModulos(registrosMadreRango.length > 0 ? registrosMadreRango : registrosTotalesRango);
    renderDesgloseTotalesRemesas(registrosTotalesRango);
    renderDesgloseSemanalTotales(registrosTotalesRango);
    renderDesgloseDiarioMadre(registrosMadreRango);
}

// TABLA 1: Consolidado Distrital
function renderTablaGeneral(registros) {
    const tbody = document.getElementById('tbodyJosaGeneral');
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!registros || registros.length === 0) {
        tbody.innerHTML = `<tr><td colspan="11" class="text-muted py-3">No hay registros en el rango de fechas seleccionado.</td></tr>`;
        return;
    }

    const tr = document.createElement('tr');
    tr.className = "fila-totales";

    const tdDtto = document.createElement('td');
    tdDtto.innerText = "03";
    tr.appendChild(tdDtto);

    COLUMNAS_GENERAL.forEach(col => {
        const td = document.createElement('td');
        let sumaCol = 0;
        registros.forEach(r => {
            const claveReal = regTieneColumna(r, col);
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

    if (!registros || registros.length === 0) {
        tbody.innerHTML = `<tr><td colspan="13" class="text-muted py-3">No hay registros en el rango de fechas seleccionado.</td></tr>`;
        return;
    }

    const granTotalMod = {};
    COLUMNAS_CONCEPTO.forEach(c => granTotalMod[c] = 0);

    MODULOS_OBJETIVO.forEach(modNombre => {
        const regsMod = registros.filter(r => coincideModulo(r['MODULO'], modNombre));

        const trMod = document.createElement('tr');
        const tdMod = document.createElement('td');
        tdMod.className = "fw-bold text-primary";
        tdMod.innerText = modNombre;
        trMod.appendChild(tdMod);

        COLUMNAS_CONCEPTO.forEach(col => {
            let sumaModCol = 0;
            regsMod.forEach(r => {
                const claveReal = regTieneColumna(r, col);
                sumaModCol += aNumero(r[claveReal]);
            });

            granTotalMod[col] += sumaModCol;

            const td = document.createElement('td');
            td.innerText = sumaModCol;
            trMod.appendChild(td);
        });

        tbody.appendChild(trMod);
    });

    const trTotal = document.createElement('tr');
    trTotal.className = "fila-totales";
    const tdLabel = document.createElement('td');
    tdLabel.innerText = "TOTAL";
    trTotal.appendChild(tdLabel);

    COLUMNAS_CONCEPTO.forEach(col => {
        const td = document.createElement('td');
        td.innerText = granTotalMod[col];
        trTotal.appendChild(td);
    });

    tbody.appendChild(trTotal);
}

// TABLA 3: Desglose por Remesa (bdtotales) por Módulo
function renderDesgloseTotalesRemesas(registrosTotales) {
    const tbody = document.getElementById('tbodyJosaTotalesRemesas') || document.getElementById('tbodyJosaDesglose');
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!registrosTotales || registrosTotales.length === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="text-muted py-3">No hay remesas en bdtotales para el rango seleccionado.</td></tr>`;
        return;
    }

    let filasPintadas = 0;

    MODULOS_OBJETIVO.forEach(modNombre => {
        const regsMod = registrosTotales
            .filter(r => coincideModulo(r['MODULO'], modNombre))
            .sort((a, b) => String(a['REMESA'] || '').localeCompare(String(b['REMESA'] || ''), undefined, { numeric: true }));

        if (regsMod.length === 0) return;

        const trEnc = document.createElement('tr');
        trEnc.className = "table-secondary";
        trEnc.innerHTML = `<td colspan="15" class="text-start fw-bold text-dark py-1"><i class="bi bi-archive-fill text-primary"></i> Módulo ${modNombre} — Desglose por Remesa (${regsMod.length})</td>`;
        tbody.appendChild(trEnc);

        const subtotales = {};
        COLUMNAS_CONCEPTO.forEach(c => subtotales[c] = 0);

        regsMod.forEach(reg => {
            filasPintadas++;
            const remesaTxt = reg['REMESA'] !== undefined && String(reg['REMESA']).trim() !== ""
                ? String(reg['REMESA']).trim()
                : "Sin remesa";
            const idMacTxt = reg['IDMAC'] ? String(reg['IDMAC']).trim() : "--";

            const trFila = document.createElement('tr');

            const tdMod = document.createElement('td');
            tdMod.className = "fw-bold text-primary";
            tdMod.innerText = modNombre;
            trFila.appendChild(tdMod);

            const tdRem = document.createElement('td');
            tdRem.className = "fw-semibold";
            tdRem.innerText = remesaTxt;
            trFila.appendChild(tdRem);

            const tdId = document.createElement('td');
            tdId.innerText = idMacTxt;
            trFila.appendChild(tdId);

            COLUMNAS_CONCEPTO.forEach(col => {
                const claveReal = regTieneColumna(reg, col);
                const valNum = aNumero(reg[claveReal]);
                subtotales[col] += valNum;

                const tdVal = document.createElement('td');
                tdVal.innerText = valNum;
                trFila.appendChild(tdVal);
            });

            tbody.appendChild(trFila);
        });

        const trSub = document.createElement('tr');
        trSub.className = "fila-totales";

        const tdSubLabel = document.createElement('td');
        tdSubLabel.colSpan = 3;
        tdSubLabel.className = "text-end";
        tdSubLabel.innerText = `SUBTOTAL REMESAS MÓDULO ${modNombre}:`;
        trSub.appendChild(tdSubLabel);

        COLUMNAS_CONCEPTO.forEach(col => {
            const tdSubVal = document.createElement('td');
            tdSubVal.innerText = subtotales[col];
            trSub.appendChild(tdSubVal);
        });

        tbody.appendChild(trSub);
    });

    if (filasPintadas === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="text-muted py-3">No hay remesas para los módulos 50351, 50353 o 50354 en el rango seleccionado.</td></tr>`;
    }
}

// TABLA 4: Desglose por Semana (bdtotales) por Módulo
function renderDesgloseSemanalTotales(registrosTotales) {
    const tbody = document.getElementById('tbodyJosaSemanal');
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!registrosTotales || registrosTotales.length === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="text-muted py-3">No hay datos semanales para el rango seleccionado.</td></tr>`;
        return;
    }

    let filasPintadas = 0;

    MODULOS_OBJETIVO.forEach(modNombre => {
        const regsMod = registrosTotales.filter(r => coincideModulo(r['MODULO'], modNombre));
        if (regsMod.length === 0) return;

        const gruposSemana = new Map();

        regsMod.forEach(reg => {
            const fechaRef = reg['_FECHA_EFECTIVA'] || obtenerFechaRegistro(reg);
            const claveSem = obtenerClaveSemanaLunes(fechaRef);
            if (!gruposSemana.has(claveSem)) {
                gruposSemana.set(claveSem, {
                    remesas: new Set(),
                    totales: Object.fromEntries(COLUMNAS_CONCEPTO.map(c => [c, 0]))
                });
            }
            const grupo = gruposSemana.get(claveSem);
            if (reg['REMESA']) grupo.remesas.add(String(reg['REMESA']).trim());

            COLUMNAS_CONCEPTO.forEach(col => {
                const claveReal = regTieneColumna(reg, col);
                grupo.totales[col] += aNumero(reg[claveReal]);
            });
        });

        const semanasOrdenadas = Array.from(gruposSemana.keys()).sort((a, b) => a.localeCompare(b));

        const trEnc = document.createElement('tr');
        trEnc.className = "table-secondary";
        trEnc.innerHTML = `<td colspan="15" class="text-start fw-bold text-dark py-1"><i class="bi bi-calendar-week text-primary"></i> Módulo ${modNombre} — Desglose Semanal</td>`;
        tbody.appendChild(trEnc);

        const subMod = Object.fromEntries(COLUMNAS_CONCEPTO.map(c => [c, 0]));

        semanasOrdenadas.forEach(semKey => {
            filasPintadas++;
            const info = gruposSemana.get(semKey);
            const trFila = document.createElement('tr');

            const tdMod = document.createElement('td');
            tdMod.className = "fw-bold text-primary";
            tdMod.innerText = modNombre;
            trFila.appendChild(tdMod);

            const tdSem = document.createElement('td');
            tdSem.className = "fw-semibold";
            tdSem.innerText = formatearEtiquetaSemana(semKey);
            trFila.appendChild(tdSem);

            const tdRems = document.createElement('td');
            tdRems.innerText = Array.from(info.remesas).join(", ") || "--";
            trFila.appendChild(tdRems);

            COLUMNAS_CONCEPTO.forEach(col => {
                const v = info.totales[col];
                subMod[col] += v;
                const tdVal = document.createElement('td');
                tdVal.innerText = v;
                trFila.appendChild(tdVal);
            });

            tbody.appendChild(trFila);
        });

        const trSub = document.createElement('tr');
        trSub.className = "fila-totales";
        const tdSubLabel = document.createElement('td');
        tdSubLabel.colSpan = 3;
        tdSubLabel.className = "text-end";
        tdSubLabel.innerText = `SUBTOTAL SEMANAL MÓDULO ${modNombre}:`;
        trSub.appendChild(tdSubLabel);

        COLUMNAS_CONCEPTO.forEach(col => {
            const tdSubVal = document.createElement('td');
            tdSubVal.innerText = subMod[col];
            trSub.appendChild(tdSubVal);
        });

        tbody.appendChild(trSub);
    });

    if (filasPintadas === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="text-muted py-3">No hay datos semanales para los módulos 50351, 50353 o 50354 en el rango seleccionado.</td></tr>`;
    }
}

// TABLA 5: Desglose Diario (bd_madre) con Día de la Semana
function renderDesgloseDiarioMadre(registrosMadre) {
    const tbody = document.getElementById('tbodyJosaDiario');
    if (!tbody) return;
    tbody.innerHTML = "";

    if (!registrosMadre || registrosMadre.length === 0) {
        tbody.innerHTML = `<tr><td colspan="16" class="text-muted py-3">No hay registros diarios para el rango seleccionado.</td></tr>`;
        return;
    }

    let filasPintadas = 0;

    MODULOS_OBJETIVO.forEach(modNombre => {
        const regsMod = registrosMadre
            .filter(r => coincideModulo(r['MODULO'], modNombre))
            .sort((a, b) => {
                const fa = obtenerFechaRegistro(a);
                const fb = obtenerFechaRegistro(b);
                if (fa !== fb) return fa.localeCompare(fb);
                return String(a['REMESA'] || '').localeCompare(String(b['REMESA'] || ''), undefined, { numeric: true });
            });

        if (regsMod.length === 0) return;

        const trEnc = document.createElement('tr');
        trEnc.className = "table-secondary";
        trEnc.innerHTML = `<td colspan="16" class="text-start fw-bold text-dark py-1"><i class="bi bi-calendar-day text-primary"></i> Módulo ${modNombre} — Desglose Diario</td>`;
        tbody.appendChild(trEnc);

        const subMod = Object.fromEntries(COLUMNAS_CONCEPTO.map(c => [c, 0]));

        regsMod.forEach(reg => {
            filasPintadas++;
            const fechaTxt = obtenerFechaRegistro(reg) || "--";
            const diaSemTxt = fechaTxt !== "--" ? obtenerDiaSemana(fechaTxt) : "--";
            const remesaTxt = reg['REMESA'] !== undefined && String(reg['REMESA']).trim() !== ""
                ? String(reg['REMESA']).trim()
                : "--";

            const trFila = document.createElement('tr');

            const tdMod = document.createElement('td');
            tdMod.className = "fw-bold text-primary";
            tdMod.innerText = modNombre;
            trFila.appendChild(tdMod);

            const tdFec = document.createElement('td');
            tdFec.innerText = fechaTxt;
            trFila.appendChild(tdFec);

            const tdDia = document.createElement('td');
            tdDia.className = "fw-semibold";
            tdDia.innerText = diaSemTxt;
            trFila.appendChild(tdDia);

            const tdRem = document.createElement('td');
            tdRem.innerText = remesaTxt;
            trFila.appendChild(tdRem);

            COLUMNAS_CONCEPTO.forEach(col => {
                const claveReal = regTieneColumna(reg, col);
                const v = aNumero(reg[claveReal]);
                subMod[col] += v;
                const tdVal = document.createElement('td');
                tdVal.innerText = v;
                trFila.appendChild(tdVal);
            });

            tbody.appendChild(trFila);
        });

        const trSub = document.createElement('tr');
        trSub.className = "fila-totales";
        const tdSubLabel = document.createElement('td');
        tdSubLabel.colSpan = 4;
        tdSubLabel.className = "text-end";
        tdSubLabel.innerText = `SUBTOTAL DIARIO MÓDULO ${modNombre}:`;
        trSub.appendChild(tdSubLabel);

        COLUMNAS_CONCEPTO.forEach(col => {
            const tdSubVal = document.createElement('td');
            tdSubVal.innerText = subMod[col];
            trSub.appendChild(tdSubVal);
        });

        tbody.appendChild(trSub);
    });

    if (filasPintadas === 0) {
        tbody.innerHTML = `<tr><td colspan="16" class="text-muted py-3">No hay registros diarios para los módulos 50351, 50353 o 50354 en el rango seleccionado.</td></tr>`;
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
