const VERSION_BD_TOTALES = "1.1.1";

const firebaseConfig = { 
    apiKey: "AIzaSyAE81KpvWVRKAc3l1mop6EEgCCeExq5wlo", 
    authDomain: "cifrasmac.firebaseapp.com", 
    databaseURL: "https://cifrasmac-default-rtdb.firebaseio.com", 
    projectId: "cifrasmac" 
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const database = firebase.database();

let datosGlobalesBd = []; 
let datosEnPantalla = []; 
let columnaOrdenActual = 'REMESA'; 
let ordenAscendente = false; 
let idmacEdicionActual = null;

function actualizarVersionPiePagina() {
    const elVersion = document.getElementById("versionPiePagina") || document.querySelector("[data-version-bdtotales]");
    if (elVersion) {
        elVersion.innerText = `v${VERSION_BD_TOTALES}`;
    }
    const footer = document.querySelector("footer");
    if (footer && !elVersion && !footer.innerText.includes(VERSION_BD_TOTALES)) {
        footer.innerHTML += ` <span class="badge bg-secondary ms-1">v${VERSION_BD_TOTALES}</span>`;
    }
}

database.ref(".info/connected").on("value", (snap) => {
    let sem = document.getElementById("semaforoConexion");
    if(!sem) return;
    if (snap.val() === true) {
        sem.className = "badge bg-success text-white ms-auto";
        sem.innerHTML = '<i class="bi bi-check-circle"></i> ONLINE';
    } else {
        sem.className = "badge bg-danger text-white ms-auto";
        sem.innerHTML = '<i class="bi bi-x-circle"></i> OFFLINE';
    }
});

function aNum(val) {
    if (val === undefined || val === null) return 0;
    const limpio = String(val).replace(/,/g, "").trim();
    const num = parseFloat(limpio);
    return isNaN(num) ? 0 : num;
}

function getProp(obj, key) {
    if (!obj || !key) return '';
    let foundKey = Object.keys(obj).find(k => k && k.toUpperCase().trim() === key.toUpperCase().trim());
    return foundKey !== undefined ? obj[foundKey] : '';
}

// Mapeo de variantes/duplicados a una clave única para el cuestionario y tabla
const ALIAS_CAMPO_UNICO = {
    'CPV_DEVUELA_ENTREGA': 'CPV_DEVUELTA_ENTREGA',
    'REPOSICION_IMPRESIONES': 'REPOSICION_REIMPRESIONES',
    'REPOSISION_REIMPRESIONES': 'REPOSICION_REIMPRESIONES',
    'DUPLICADO': 'DUPLICADOS',
    'SRIPT_EJECUTADO': 'SCRIPT_EJECUTADO',
    'TOTAL_DE_ANEXO_DE_RECHAZO': 'TOTAL_DE_ANEXOS_POR_RECHAZO'
};

function canonizarCampo(k) {
    const limpia = String(k || '').toUpperCase().trim();
    if (!limpia || limpia === 'UNDEFINED') return '';
    return ALIAS_CAMPO_UNICO[limpia] || limpia;
}

function huellaVisualCampo(col) {
    return canonizarCampo(col).replace(/[^A-Z0-9]/g, '');
}

function normalizarRegistroTotales(item) {
    if (!item || typeof item !== 'object') return item;
    const copia = { ...item };
    delete copia.undefined;

    // Rescatar cualquier valor en CPV_DEVUELA_ENTREGA hacia CPV_DEVUELTA_ENTREGA y eliminar la mal escrita
    const cpvMal = getProp(copia, 'CPV_DEVUELA_ENTREGA');
    const cpvBien = getProp(copia, 'CPV_DEVUELTA_ENTREGA');
    if ((cpvBien === '' || cpvBien === undefined || cpvBien === null) && cpvMal !== '' && cpvMal !== undefined && cpvMal !== null) {
        copia.CPV_DEVUELTA_ENTREGA = cpvMal;
    }
    Object.keys(copia).forEach(k => {
        if (String(k || '').toUpperCase().trim() === 'CPV_DEVUELA_ENTREGA') {
            delete copia[k];
        }
    });

    const repo = aNum(getProp(copia, 'REPOSICION'));
    const reimp = aNum(getProp(copia, 'REIMPRESION'));
    const sumaRepoReimp = String(repo + reimp);

    copia.REPOSICION_REIMPRESIONES = sumaRepoReimp;
    delete copia.REPOSICION_IMPRESIONES;
    delete copia.REPOSISION_REIMPRESIONES;

    const tramites = getProp(copia, 'TOTAL_DE_TRAMITES');
    if (tramites !== '' && tramites !== undefined && tramites !== null) {
        copia.TOTAL_DE_MOVIMIENTOS = String(aNum(tramites));
    }

    return copia;
}

function generarIdMac(remesa, modulo) {
    let modStr = String(modulo || '').replace(/\D/g, ''); 
    let modDigits = modStr.length >= 2 ? modStr.slice(-2) : modStr.padStart(2, '0');
    if (!modDigits) modDigits = '00';
    let remStr = String(remesa || '').trim(); 
    let remMatch = remStr.match(/(\d+)\s*(-?\s*bis\d*)?/i);
    let numPart = '0000'; 
    let suffix = '';
    if (remMatch) { 
        numPart = remMatch[1].length >= 4 ? remMatch[1].slice(-4) : remMatch[1].padStart(4, '0'); 
        if (remMatch[2]) { 
            suffix = remMatch[2].replace(/\s+/g, ''); 
            if (!suffix.startsWith('-')) suffix = '-' + suffix; 
        } 
    }
    return `${modDigits}${numPart}${suffix}`;
}

// Lista ordenada sin duplicados ni columnas mal escritas
const ordenDeseado = [
    'IDMAC', 'REMESA', 'DTTO', 'MODULO',
    'INICIAL', 'FINAL', 'TOTAL_DE_FOLIOS', 'NO_UTILIZADOS',
    'INSCRIPCIONES', 'CORRECCION_DE_DATOS_PERSONALES', 'CAMBIO_DE_DOMICILIO',
    'REPOSICION', 'REIMPRESION', 'REPOSICION_REIMPRESIONES',
    'CORR_DE_DATOS_DIRECCION', 'REINCORPORACION', 'REEMPLAZO',
    'TOTAL_DE_TRAMITES', 'RECHAZOS_DE_MAC_34', 'RECHAZOS_DE_MAC_35', 'CANCELADOS',
    'TOTAL_DE_MOVIMIENTOS', 'CIF-05',
    'SOLICITUD_EXPEDICION_ORDINARIA', 'SOLICITUD_DE_RECTIFICACION', 'DEMANDA_DE_JUICIO',
    'INICIALES_A', 'INICIALES_C', 'INICIALES_S',
    'RECIBIDAS', 'ACTUALIZACION', 'RECIBIDAS_DE_OTROS_TIPOS',
    'IMPORTADAS', 'EXPORTADAS', 'ENTREGADAS', 'ANEXAS_A_FUAR',
    'RESGUARDO', 'SOLICITUD_DE_REIMPRESION', 'ROBO_Y_O_EXTRAVIO', 'RETIRADAS_POR_CAUSA',
    'SOBRANTES', 'DUPLICADOS', 'DISPONIBLES_TOTAL', 'DISPONIBLES_AL_DIA_ANTERIOR',
    'REIMPRE_FUERA_DEL_SISTEMA', 'CREDEN_DEVUELTAS_POR_TERCEROS',
    'CRED_PRODUCTO_DE_REGISTRO_DUPLICADO', 'CRED_PROD_CANJE_POR_NUEVA',
    'DIAS_TRABAJADOS', 'CONFIGURACION', 'FICHAS_ENTREGADAS', 'FICHAS_ATENDIDAS',
    'DISPONIBLES_DE_SOL_DE_EXP', 'DATOS_ERRONEOS', 'FOTO_MAL_IMPRESA',
    'SOLICITUD_EXPEDICION_REPATRIADOS', '34_IMAGEN_INCONSISTENTE', '35_MOVIMIENTO_POSTERIOR',
    'ENT', 'SCRIPT_EJECUTADO', 'FOLIO_NEC', 'CARTOGRAFIA', 'LOTES_DE_CREDENCIALES',
    'REGISTRADAS_POR_DIA', 'FALTANTES', 'OBSERVACIONES', 'MAC_QUE_RECIBE', 'MAC_QUE_ENTREGA',
    'MAL_IMPRESA', 'ERROR_EN_CARTOGRAFIA', 'DEFUNCION', 'SUSPENSION',
    'ERROR_EN_NUM_DE_EMISION', 'PERDIDA_DE_VIGENCIA', 'MOV_POST',
    'ANEXAS_A_SOLICITUD', 'OTRAS_BAJAS', 'TOTAL_DE_ANEXOS_POR_RECHAZO',
    'DIA', 'FECHA', 'HORAS_TRABAJADAS', 'SEDES', 'RETIRADA_POR_REIMPRESION',
    'NUMERO_DE_ARCHIVOS_DE_TRANSACCION_ACEPTADOS', 'NUMERO_DE_FICHAS_REQUISITADAS',
    'NUMERO_DE_TRAMITES_APLICADOS',
    'TOTAL_DE_ARCHIVOS_DE_TRANSACCION_PROCESADOS', 'CPV_DEVUELTA_ENTREGA',
    'CREDENCIALES_INCONSISTENTES', 'CREDENCIALES_TOTALES_EN_SIIRFE_DISPONIBLES_PARA_ENTREGA',
    'CREDENCIAL_POR_CANJE', 'TOTAL_DE_CREDENCIALES_ENTREGADAS', 'TOTAL_DE_CREDENCIALES_SOLICITADAS'
];

function obtenerIndiceOrden(k) { 
    let idx = ordenDeseado.indexOf(canonizarCampo(k)); 
    return idx !== -1 ? idx : 9999; 
}

function obtenerTodasLasColumnas() {
    let colSet = new Set(ordenDeseado.map(c => canonizarCampo(c)).filter(Boolean));
    datosGlobalesBd.forEach(i => {
        if (!i || typeof i !== 'object') return;
        Object.keys(i).forEach(k => {
            const canon = canonizarCampo(k);
            if (canon) {
                colSet.add(canon);
            }
        });
    });

    const ordenadas = Array.from(colSet).sort((a, b) => obtenerIndiceOrden(a) - obtenerIndiceOrden(b));
    const huellasVistas = new Set();
    const unicas = [];

    ordenadas.forEach(col => {
        const h = huellaVisualCampo(col);
        if (!huellasVistas.has(h)) {
            huellasVistas.add(h);
            unicas.push(col);
        }
    });

    return unicas;
}

function leerValorCanonico(registro, campoCanonico) {
    let val = getProp(registro, campoCanonico);
    if (val !== '' && val !== undefined && val !== null) return val;

    for (const [alias, destino] of Object.entries(ALIAS_CAMPO_UNICO)) {
        if (destino === campoCanonico) {
            const vAlias = getProp(registro, alias);
            if (vAlias !== '' && vAlias !== undefined && vAlias !== null) return vAlias;
        }
    }
    return '';
}

database.ref('bdtotales').on('value', (snap) => {
    let datos = snap.val(); 
    let arr = datos ? (Array.isArray(datos) ? datos : Object.values(datos)) : [];
    datosGlobalesBd = arr.filter(Boolean).map(normalizarRegistroTotales);
    ejecutarOrdenamiento(datosGlobalesBd);
});

document.addEventListener('DOMContentLoaded', () => {
    actualizarVersionPiePagina();

    const b = document.getElementById('buscadorBdTotales');
    if(b) b.addEventListener('input', e => {
        let t = e.target.value.toLowerCase().trim();
        if(t === '') { ejecutarOrdenamiento(datosGlobalesBd); return; }
        
        let filtrados = datosGlobalesBd.filter(i => {
            let rem = getProp(i, 'REMESA');
            let mod = getProp(i, 'MODULO');
            let idMacGen = generarIdMac(rem, mod);
            let registroConId = { ...i, IDMAC: getProp(i, 'IDMAC') || idMacGen };
            return Object.values(registroConId).some(val => String(val || '').toLowerCase().includes(t));
        });
        ejecutarOrdenamiento(filtrados);
    });
});

function ejecutarOrdenamiento(arr) {
    if(!arr || arr.length === 0) { dibujarTabla([]); return; }
    let o = [...arr];

    const prioridadModulos = {
        '050351': 1, '50351': 1,
        '050353': 2, '50353': 2,
        '050354': 3, '50354': 3
    };

    o.sort((a, b) => {
        let rAStr = String(getProp(a, 'REMESA')).trim();
        let rBStr = String(getProp(b, 'REMESA')).trim();
        
        let numA = parseInt(rAStr, 10) || 0;
        let numB = parseInt(rBStr, 10) || 0;
        
        if (numA !== numB) {
            return numB - numA; 
        }

        if (rAStr !== rBStr) {
            return rBStr.localeCompare(rAStr);
        }

        let mA = String(getProp(a, 'MODULO')).trim();
        let mB = String(getProp(b, 'MODULO')).trim();
        let prioA = prioridadModulos[mA] || 99;
        let prioB = prioridadModulos[mB] || 99;

        if (prioA !== prioB) {
            return prioA - prioB;
        }

        return mA.localeCompare(mB, undefined, {numeric: true});
    });

    dibujarTabla(o);
}

window.cambiarOrden = function(col) { 
    if (columnaOrdenActual === col) ordenAscendente = !ordenAscendente; 
    else { columnaOrdenActual = col; ordenAscendente = false; } 
    ejecutarOrdenamiento(datosEnPantalla); 
};

function dibujarTabla(arr) {
    datosEnPantalla = arr;
    const thead = document.getElementById('cabeceraBdTotales'); 
    const tbody = document.getElementById('cuerpoBdTotales');
    if(!thead || !tbody) return; 
    thead.innerHTML = ''; 
    tbody.innerHTML = '';
    if(arr.length === 0) return;
    
    let columnas = obtenerTodasLasColumnas();
    
    let trH = '<tr><th class="text-white text-center">ACCIONES</th>';
    columnas.forEach(col => { 
        trH += `<th class="text-white" onclick="cambiarOrden('${col}')">${col.replace(/_/g, ' ')}</th>`; 
    });
    trH += '</tr>'; 
    thead.innerHTML = trH;
    
    let htmlB = '';
    arr.forEach(fila => {
        let idMacFila = getProp(fila, 'IDMAC') || generarIdMac(getProp(fila, 'REMESA'), getProp(fila, 'MODULO'));
        htmlB += `<tr><td class="text-center align-middle" style="white:nowrap;"><button class="btn btn-sm btn-warning py-0 px-1 me-1" onclick="editarRegistro('${idMacFila}')"><i class="bi bi-pencil-square"></i></button><button class="btn btn-sm btn-danger py-0 px-1" onclick="borrarRegistro('${idMacFila}')"><i class="bi bi-trash"></i></button></td>`;
        
        columnas.forEach(col => {
            let val = leerValorCanonico(fila, col);
            if (val === undefined || val === null) val = '';
            if(typeof val === 'string' && val.includes('T00:00:00')) val = val.split('T')[0];
            htmlB += `<td>${val}</td>`;
        });
        htmlB += '</tr>';
    });
    tbody.innerHTML = htmlB;
}

// Reparar INICIALES_S y REPOSICION_REIMPRESIONES en bdtotales usando bd_madre
window.repararInicialesSBdtotales = async function() {
    if (!confirm("¿Deseas actualizar INICIALES_S y REPOSICION_REIMPRESIONES en bdtotales a partir de bd_madre?")) return;

    try {
        const [snapMadre, snapTotales] = await Promise.all([
            database.ref('bd_madre').once('value'),
            database.ref('bdtotales').once('value')
        ]);

        if (!snapMadre.exists() || !snapTotales.exists()) {
            alert("No hay datos suficientes en bd_madre o bdtotales para reparar.");
            return;
        }

        const rawMadre = snapMadre.val();
        const listaMadre = Array.isArray(rawMadre) ? rawMadre.filter(Boolean) : Object.values(rawMadre || {});

        const rawTotales = snapTotales.val();
        const esArreglo = Array.isArray(rawTotales);
        const listaTotales = esArreglo ? rawTotales : Object.values(rawTotales || {});
        const llavesTotales = esArreglo ? null : Object.keys(rawTotales || {});

        const grupos = {};
        listaMadre.forEach(reg => {
            const mod = String(getProp(reg, 'MODULO') || '').trim();
            const rem = String(getProp(reg, 'REMESA') || '').trim();
            if (!mod || !rem) return;
            const clave = `${mod}__${rem}`;
            if (!grupos[clave]) grupos[clave] = [];
            grupos[clave].push(reg);
        });

        let corregidos = 0;

        const actualizados = listaTotales.map(item => {
            if (!item) return item;
            const base = normalizarRegistroTotales(item);
            const mod = String(getProp(base, 'MODULO') || '').trim();
            const rem = String(getProp(base, 'REMESA') || '').trim();
            const clave = `${mod}__${rem}`;
            const filasDia = grupos[clave] || [];

            let nuevoInicialesS = getProp(base, 'INICIALES_S') || "0";

            if (filasDia.length > 0) {
                let primerValor = "0";
                let encontrado = false;
                let valorCorrecto = null;

                for (const fila of filasDia) {
                    const rawDisp = getProp(fila, 'DISPONIBLES_AL_DIA_ANTERIOR');
                    const txt = rawDisp !== undefined && rawDisp !== null ? String(rawDisp).trim() : "";
                    if (!encontrado && txt !== "") {
                        primerValor = txt;
                        encontrado = true;
                    }
                    if (aNum(txt) > 0) {
                        valorCorrecto = txt;
                        break;
                    }
                }
                nuevoInicialesS = valorCorrecto !== null ? valorCorrecto : (primerValor || "0");
            }

            if (String(base.INICIALES_S ?? "") !== String(nuevoInicialesS)) {
                corregidos++;
            }

            return {
                ...base,
                INICIALES_S: nuevoInicialesS
            };
        });

        if (esArreglo) {
            await database.ref('bdtotales').set(actualizados);
        } else {
            const objAct = {};
            llavesTotales.forEach((k, idx) => {
                objAct[k] = actualizados[idx];
            });
            await database.ref('bdtotales').set(objAct);
        }

        alert(`¡Listo! Se revisó bdtotales y se corrigieron ${corregidos} registro(s) de INICIALES_S.`);
    } catch (err) {
        console.error("Error al reparar INICIALES_S:", err);
        alert("Hubo un error al actualizar INICIALES_S en bdtotales.");
    }
};

window.editarRegistro = function(id) {
    let registroOriginal = datosGlobalesBd.find(i => {
        let r = getProp(i, 'REMESA');
        let m = getProp(i, 'MODULO');
        let computedId = getProp(i, 'IDMAC') || generarIdMac(r, m);
        return String(computedId) === String(id);
    });

    if (!registroOriginal) { alert("No se encontró el registro para editar."); return; }

    idmacEdicionActual = id;
    const contenedor = document.getElementById('contenedorInputsEdicion');
    if (!contenedor) return;
    contenedor.innerHTML = '';

    let columnas = obtenerTodasLasColumnas();

    columnas.forEach(col => {
        let valorValido = leerValorCanonico(registroOriginal, col);
        let esLectura = (col === 'IDMAC'); 

        let divCol = document.createElement('div');
        divCol.className = 'col-md-4';
        divCol.innerHTML = `
            <label class="form-label fw-bold text-secondary" style="font-size: 11px;">${col.replace(/_/g, ' ')}</label>
            <input type="text" class="form-control form-control-sm input-editable-campo" data-campo="${col}" value="${valorValido}" ${esLectura ? 'readonly bg-light' : ''}>
        `;
        contenedor.appendChild(divCol);
    });

    const modalEl = document.getElementById('modalEditarBdTotales');
    if (modalEl) { new bootstrap.Modal(modalEl).show(); }
};

window.guardarEdicionBdTotales = function() {
    if (!idmacEdicionActual) return;
    const inputs = document.querySelectorAll('.input-editable-campo');
    
    let indexRegistro = datosGlobalesBd.findIndex(i => {
        let r = getProp(i, 'REMESA');
        let m = getProp(i, 'MODULO');
        let computedId = getProp(i, 'IDMAC') || generarIdMac(r, m);
        return String(computedId) === String(idmacEdicionActual);
    });
    
    if (indexRegistro === -1) { alert("Error: No se localizó el índice del registro."); return; }

    inputs.forEach(inp => {
        let campo = inp.getAttribute('data-campo');
        let valor = inp.value.trim();
        datosGlobalesBd[indexRegistro][campo] = valor;
    });

    let remActualizada = getProp(datosGlobalesBd[indexRegistro], 'REMESA');
    let modActualizada = getProp(datosGlobalesBd[indexRegistro], 'MODULO');
    datosGlobalesBd[indexRegistro]['IDMAC'] = generarIdMac(remActualizada, modActualizada);
    datosGlobalesBd[indexRegistro] = normalizarRegistroTotales(datosGlobalesBd[indexRegistro]);

    database.ref('bdtotales').set(datosGlobalesBd)
        .then(() => {
            alert("¡Registro actualizado y guardado correctamente en la nube!");
            const modalEl = document.getElementById('modalEditarBdTotales');
            let modalBootstrap = bootstrap.Modal.getInstance(modalEl);
            if (modalBootstrap) modalBootstrap.hide();
            ejecutarOrdenamiento(datosGlobalesBd);
        })
        .catch((error) => {
            console.error("Error al actualizar en Firebase:", error);
            alert("Hubo un error al guardar los cambios en Firebase.");
        });
};

window.abrirModalNuevoRegistro = function() {
    const contenedor = document.getElementById('contenedorInputsNuevo');
    if (!contenedor) return;
    contenedor.innerHTML = '';

    let columnas = obtenerTodasLasColumnas();

    columnas.forEach(col => {
        let esLectura = (col === 'IDMAC');
        let divCol = document.createElement('div');
        divCol.className = 'col-md-4';
        divCol.innerHTML = `
            <label class="form-label fw-bold text-success" style="font-size: 11px;">${col.replace(/_/g, ' ')}</label>
            <input type="text" class="form-control form-control-sm input-nuevo-campo" data-campo="${col}" value="" ${esLectura ? 'readonly bg-light placeholder="Se genera automático"' : ''}>
        `;
        contenedor.appendChild(divCol);
    });

    const modalEl = document.getElementById('modalNuevoBdTotales');
    if (modalEl) { new bootstrap.Modal(modalEl).show(); }
};

window.guardarNuevoRegistroManual = function() {
    const inputs = document.querySelectorAll('.input-nuevo-campo');
    let nuevoObj = {};

    inputs.forEach(inp => {
        let campo = inp.getAttribute('data-campo');
        let valor = inp.value.trim();
        nuevoObj[campo] = valor;
    });

    let remNueva = getProp(nuevoObj, 'REMESA');
    let modNuevo = getProp(nuevoObj, 'MODULO');

    if (!remNueva || !modNuevo) {
        alert("Atención: Los campos 'REMESA' y 'MODULO' son obligatorios para crear el registro.");
        return;
    }

    nuevoObj['IDMAC'] = generarIdMac(remNueva, modNuevo);
    nuevoObj = normalizarRegistroTotales(nuevoObj);
    datosGlobalesBd.push(nuevoObj);

    database.ref('bdtotales').set(datosGlobalesBd)
        .then(() => {
            alert("¡Nuevo registro creado y guardado con éxito en Firebase!");
            const modalEl = document.getElementById('modalNuevoBdTotales');
            let modalBootstrap = bootstrap.Modal.getInstance(modalEl);
            if (modalBootstrap) modalBootstrap.hide();
            ejecutarOrdenamiento(datosGlobalesBd);
        })
        .catch((error) => {
            console.error("Error al guardar nuevo registro en Firebase:", error);
            alert("Hubo un error al crear el registro en la nube.");
        });
};

window.subirRespaldoTotalesJSON = function(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const contenido = JSON.parse(e.target.result);
            const datosNuevos = (Array.isArray(contenido) ? contenido : Object.values(contenido))
                .filter(Boolean)
                .map(normalizarRegistroTotales);
            if(confirm(`¿Deseas fusionar/subir ${datosNuevos.length} registros a la BD Totales en Firebase?`)) {
                database.ref('bdtotales').set(datosNuevos)
                .then(() => {
                    alert("¡Respaldo JSON subido y cargado con éxito en Firebase!");
                    document.getElementById('inputSubirJson').value = '';
                })
                .catch(() => alert("Error al subir el archivo a Firebase."));
            } else {
                document.getElementById('inputSubirJson').value = '';
            }
        } catch(err) {
            alert("El archivo JSON no es válido.");
            document.getElementById('inputSubirJson').value = '';
        }
    };
    reader.readAsText(file);
};

window.vaciarBdTotales = function() {
    if(confirm("⚠️ ¿Estás COMPLETAMENTE SEGURO de vaciar toda la Base de Datos Totales? Esta acción borrará todos los registros en la nube.")) {
        database.ref('bdtotales').remove()
        .then(() => alert("La base de datos ha sido vaciada."))
        .catch(() => alert("Error al intentar vaciar la base de datos."));
    }
};

window.borrarRegistro = function(id) {
    if(confirm(`¿Estás seguro de eliminar el registro con ID ${id}?`)) {
        database.ref('bdtotales').set(datosGlobalesBd.filter(i => {
            let r = getProp(i, 'REMESA');
            let m = getProp(i, 'MODULO');
            let computedId = getProp(i, 'IDMAC') || generarIdMac(r, m);
            return String(computedId) !== String(id);
        }))
        .then(() => alert("Registro eliminado correctamente."))
        .catch(() => alert("Error al eliminar el registro."));
    }
};

window.descargarRespaldoTotalesJSON = function() {
    const jsonString = JSON.stringify(datosGlobalesBd, null, 2);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); 
    a.href = url; 
    a.download = `bdtotales_respaldo.json`;
    document.body.appendChild(a); 
    a.click(); 
    document.body.removeChild(a); 
    URL.revokeObjectURL(url);
};
