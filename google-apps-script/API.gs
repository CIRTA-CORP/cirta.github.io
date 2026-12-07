/**
 * API.gs — Backend del formulario de Voluntariado (Google Apps Script).
 *
 * Este archivo NO vive en el repo web (github.io es estático); vive en el
 * proyecto Apps Script vinculado a la hoja de cálculo de Voluntariado.
 * Cópialo dentro de Extensiones > Apps Script y reemplaza el doPost actual
 * (conserva el resto de tus archivos como MenuPanel.gs, Panel.html, etc.).
 *
 * Antes de desplegar:
 * 1. Abre el proyecto Apps Script > Configuración del proyecto (ícono de
 *    engranaje) > "Propiedades del script" y agrega:
 *      TURNSTILE_SECRET_KEY = <Secret Key de Cloudflare Turnstile>
 * 2. Implementar > Gestionar implementaciones > editar > Nueva versión > Implementar.
 */

function doPost(e) {
  try {
    var params = e.parameter;

    // 1) Honeypot: si el campo trampa viene relleno, es un bot.
    //    Respondemos "éxito" para no delatar el filtro, pero no guardamos nada.
    if (params.website) {
      return ContentService.createTextOutput(JSON.stringify({ result: 'success' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 2) Verificación de Turnstile.
    var turnstileError = verifyTurnstile_(params['cf-turnstile-response']);
    if (turnstileError) {
      return ContentService.createTextOutput(JSON.stringify({ result: 'error', message: 'Verificación de seguridad fallida (' + turnstileError + ').' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 3) Revalidación de campos obligatorios en servidor (mismas reglas que
    //    static/js/volunteer-validation.js, pero no confiar solo en el JS del navegador).
    var nombre = (params.nombre || '').trim();
    var email = (params.email || '').trim();
    var disponibilidad = (params.disponibilidad || '').trim();
    var horas = Number(params.horas_semanales);
    // Tipo de participación: solo valores conocidos; por defecto Voluntariado.
    var tipo = ['Voluntariado', 'Práctica', 'Proyecto'].indexOf(params.tipo) >= 0 ? params.tipo : 'Voluntariado';

    if (nombre.length < 4 || nombre.length > 50) {
      return ContentService.createTextOutput(JSON.stringify({ result: 'error', message: 'Nombre inválido.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
      return ContentService.createTextOutput(JSON.stringify({ result: 'error', message: 'Email inválido.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    // Disponibilidad y horas semanales solo se preguntan en Voluntariado
    // (práctica y proyecto tienen sus propias preguntas).
    if (tipo === 'Voluntariado' && (disponibilidad.length < 4 || disponibilidad.length > 150)) {
      return ContentService.createTextOutput(JSON.stringify({ result: 'error', message: 'Disponibilidad inválida.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    if (tipo === 'Voluntariado' && (isNaN(horas) || horas < 1 || horas > 40)) {
      return ContentService.createTextOutput(JSON.stringify({ result: 'error', message: 'Horas semanales inválidas.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // --- Lógica original: guardar la postulación en Sheets y notificar ---
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();

    // Capturar múltiples checkboxes seleccionados
    var intereses = "";
    if (e.parameters.intereses) {
      intereses = e.parameters.intereses.join(", ");
    } else if (params.intereses) {
      intereses = params.intereses;
    }

    // Generar ID unico
    var idUnico = "VOL-" + Math.floor(1000 + Math.random() * 9000);

    // Preparamos la fila
    var rowData = [];
    rowData.push(idUnico);
    rowData.push(new Date());
    rowData.push(nombre);
    rowData.push(email);
    rowData.push(params.ubicacion || "");
    rowData.push(intereses);
    rowData.push(disponibilidad);
    rowData.push(params.horas_semanales || "");
    rowData.push(params.experiencia || "");
    rowData.push(params.habilidades || "");
    rowData.push(params.comentarios || "");
    rowData.push("");
    rowData.push("");
    rowData.push("");
    rowData.push("Pendiente de revisión");
    rowData.push("");
    rowData.push(tipo); // columna Q: tipo de participación (al final para no mover columnas existentes)

    // Columnas nuevas, siempre al final para no mover las existentes (R en adelante).
    // Ver COLUMNAS_NUEVAS más abajo para los encabezados en el mismo orden.
    COLUMNAS_NUEVAS.forEach(function (col) {
      rowData.push(String(params[col.campo] || '').slice(0, 1500));
    });

    sheet.appendRow(rowData);

    // Enviar correo automático a los administradores
    var correoDestino = "contacto@cirta.cl";
    var asunto = "Postulante (" + tipo + "): " + nombre;
    var cuerpo = "Tienes una nueva postulación desde la web:\n\n" +
                 "Nombre: " + nombre + "\n" +
                 "Email: " + email + "\n" +
                 "Tipo de participación: " + tipo + "\n" +
                 "Ubicación: " + (params.ubicacion || "") + "\n" +
                 "Intereses: " + intereses + "\n" +
                 "Disponibilidad: " + disponibilidad + " (" + (params.horas_semanales || "0") + " horas semanales)\n\n" +
                 "Experiencia previa:\n" + (params.experiencia || "No indicó") + "\n\n" +
                 "Habilidades específicas:\n" + (params.habilidades || "No indicó") + "\n\n" +
                 "Comentarios adicionales:\n" + (params.comentarios || "Ninguno") + "\n\n" +
                 detalleColumnasNuevas_(params) +
                 "Todos los datos han sido guardados automáticamente en tu base de datos (Google Sheets).";

    MailApp.sendEmail({
      to: correoDestino,
      subject: asunto,
      body: cuerpo,
      replyTo: email
    });

    return ContentService.createTextOutput(JSON.stringify({ result: "success" }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ result: "error", error: error.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

/**
 * Verifica el token de Turnstile con Cloudflare.
 * Devuelve '' si es válido, o un código con el motivo del rechazo
 * (p. ej. 'falta-TURNSTILE_SECRET_KEY', 'invalid-input-secret').
 * Los códigos no revelan el secreto y sirven para diagnosticar.
 */
function verifyTurnstile_(token) {
  if (!token) return 'sin-token';

  var secret = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET_KEY');
  if (!secret || !secret.trim()) return 'falta-TURNSTILE_SECRET_KEY';

  try {
    var response = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'post',
      payload: {
        secret: secret.trim(),
        response: token
      },
      muteHttpExceptions: true
    });
    var json = JSON.parse(response.getContentText());
    if (json.success === true) return '';
    return (json['error-codes'] || []).join(',') || 'rechazado';
  } catch (err) {
    return 'error-conexion-cloudflare: ' + String(err && err.message || err).slice(0, 150);
  }
}

/**
 * Ejecutar UNA VEZ desde el editor (seleccionar "autorizar" > Ejecutar)
 * para conceder el permiso de conectarse a servicios externos
 * (UrlFetchApp), necesario para verificar Turnstile con Cloudflare.
 * Luego publicar una nueva versión de la implementación.
 */
function autorizar() {
  var r = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'post',
    payload: { secret: 'x', response: 'x' },
    muteHttpExceptions: true
  });
  Logger.log('Conexión con Cloudflare OK (HTTP ' + r.getResponseCode() + ')');
  var secret = PropertiesService.getScriptProperties().getProperty('TURNSTILE_SECRET_KEY');
  Logger.log(secret ? 'TURNSTILE_SECRET_KEY configurada (' + secret.trim().length + ' caracteres)' : 'FALTA TURNSTILE_SECRET_KEY');
}

/**
 * Columnas agregadas a la hoja (R en adelante), en este orden.
 * Al desplegar, escribe estos encabezados en la fila 1 desde la columna R
 * (o ejecuta una vez agregarEncabezadosNuevos desde el editor).
 */
var COLUMNAS_NUEVAS = [
  { campo: 'universidad', titulo: 'Universidad' },
  { campo: 'carrera', titulo: 'Carrera' },
  { campo: 'anio_estudio', titulo: 'Año de estudio' },
  { campo: 'practica_area', titulo: 'Práctica: área tecnológica' },
  { campo: 'practica_horas_totales', titulo: 'Práctica: horas totales' },
  { campo: 'practica_periodo', titulo: 'Práctica: periodo' },
  { campo: 'practica_inicio', titulo: 'Práctica: fecha de inicio' },
  { campo: 'practica_experiencia', titulo: 'Práctica: experiencia' },
  { campo: 'practica_cv', titulo: 'Práctica: CV' },
  { campo: 'proyecto_tipo', titulo: 'Proyecto: tipo' },
  { campo: 'proyecto_tema', titulo: 'Proyecto: ¿tiene tema?' },
  { campo: 'proyecto_descripcion', titulo: 'Proyecto: descripción' },
  { campo: 'proyecto_profesor', titulo: 'Proyecto: profesor/a guía' },
  { campo: 'proyecto_duracion', titulo: 'Proyecto: duración' },
  { campo: 'proyecto_horas_semanales', titulo: 'Proyecto: horas semanales' },
  { campo: 'proyecto_inicio', titulo: 'Proyecto: fecha de inicio' },
  { campo: 'proyecto_compromiso', titulo: 'Proyecto: compromiso esperado de CIRTA' },
  { campo: 'proyecto_experiencia', titulo: 'Proyecto: experiencia' },
  { campo: 'proyecto_cv', titulo: 'Proyecto: CV' }
];

/** Texto con las respuestas nuevas que vinieron, para el correo de aviso. */
function detalleColumnasNuevas_(params) {
  var lineas = COLUMNAS_NUEVAS
    .filter(function (col) { return params[col.campo]; })
    .map(function (col) { return col.titulo + ': ' + params[col.campo]; });
  return lineas.length ? lineas.join('\n') + '\n\n' : '';
}

/**
 * Ejecutar UNA VEZ desde el editor: escribe los encabezados de COLUMNAS_NUEVAS
 * en la fila 1, desde la columna R (18). No toca las columnas A–Q.
 */
function agregarEncabezadosNuevos() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var titulos = COLUMNAS_NUEVAS.map(function (col) { return col.titulo; });
  sheet.getRange(1, 18, 1, titulos.length).setValues([titulos]);
}
