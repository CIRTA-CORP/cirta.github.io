/**
 * Codigo.gs — Backend del formulario de Contacto (Google Apps Script).
 *
 * Este archivo NO vive en el repo web (github.io es estático); vive en el
 * proyecto Apps Script vinculado a la hoja de cálculo "Contactos".
 * Cópialo dentro de Extensiones > Apps Script y reemplaza el doPost actual.
 *
 * Antes de desplegar:
 * 1. Abre el proyecto Apps Script > Configuración del proyecto (ícono de
 *    engranaje) > "Propiedades del script" y agrega:
 *      TURNSTILE_SECRET_KEY = <Secret Key de Cloudflare Turnstile>
 * 2. Implementar > Gestionar implementaciones > editar > Nueva versión > Implementar.
 */

function doPost(e) {
  var params = e.parameter;

  // 1) Honeypot: si el campo trampa viene relleno, es un bot.
  //    Respondemos "éxito" para no delatar el filtro, pero no guardamos nada.
  if (params.website) {
    return respond_({ result: 'success' });
  }

  // 2) Verificación de Turnstile.
  var turnstileToken = params['cf-turnstile-response'];
  var turnstileError = verifyTurnstile_(turnstileToken);
  if (turnstileError) {
    return respond_({ result: 'error', message: 'Verificación de seguridad fallida (' + turnstileError + ').' });
  }

  // 3) Revalidación de campos en servidor (no confiar solo en el JS del navegador).
  var nombre = (params.nombre || '').trim();
  var email = (params.email || '').trim();
  var telefono = (params.telefono || '').trim();
  var organizacion = (params.organizacion || '').trim();
  var mensaje = (params.mensaje || '').trim();

  if (nombre.length < 2 || nombre.length > 50) {
    return respond_({ result: 'error', message: 'Nombre inválido.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100) {
    return respond_({ result: 'error', message: 'Email inválido.' });
  }
  if (telefono && (telefono.length > 15 || !/^\+?[0-9\s]+$/.test(telefono))) {
    return respond_({ result: 'error', message: 'Teléfono inválido.' });
  }
  if (organizacion && (organizacion.length < 2 || organizacion.length > 80)) {
    return respond_({ result: 'error', message: 'Organización inválida.' });
  }
  if (mensaje.length < 10 || mensaje.length > 500) {
    return respond_({ result: 'error', message: 'Mensaje inválido.' });
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  sheet.appendRow([
    new Date(),
    nombre,
    email,
    telefono,
    organizacion,
    params.motivo || '',
    mensaje
  ]);

  MailApp.sendEmail({
    to: 'contacto@cirta.cl',
    replyTo: email,
    subject: params._subject || 'Nuevo contacto desde web CIRTA',
    body: 'Nombre: ' + nombre + '\n' +
          'Email: ' + email + '\n' +
          'Teléfono: ' + telefono + '\n' +
          'Organización: ' + organizacion + '\n' +
          'Motivo: ' + (params.motivo || '') + '\n\n' +
          mensaje
  });

  return respond_({ result: 'success' });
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

function respond_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Plazo de conservación propuesto (mensajes de contacto: 2 años). Ajústalo según la política de privacidad.
var RETENTION_DAYS = 730;

// ---------------------------------------------------------------------------
// Conservación de datos (Ley 21.719): borra filas más antiguas que RETENTION_DAYS.
// La columna A debe tener la fecha de cada fila. Para activarlo, ejecuta una vez
// instalarLimpiezaDiaria() desde el editor de Apps Script (crea un disparador diario).
// ---------------------------------------------------------------------------
function limpiarDatosAntiguos() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var last = sheet.getLastRow();
  if (last < 2) return;
  var limite = new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);
  var fechas = sheet.getRange(2, 1, last - 1, 1).getValues();
  var borradas = 0;
  for (var i = fechas.length - 1; i >= 0; i--) {
    var f = fechas[i][0];
    if (f instanceof Date && f < limite) {
      sheet.deleteRow(i + 2);
      borradas++;
    }
  }
  console.log('Filas eliminadas por antigüedad: ' + borradas);
}

function instalarLimpiezaDiaria() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'limpiarDatosAntiguos') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('limpiarDatosAntiguos').timeBased().everyDays(1).atHour(3).create();
}
