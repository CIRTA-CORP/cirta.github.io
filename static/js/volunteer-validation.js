// =============================================
// VALIDATION FUNCTIONS
// =============================================
const validateName = (nombre) => {
    if (!nombre) return false;    // requeried 
    return nombre.trim().length >= 4 && nombre.trim().length <= 50;
};

const validateEmail = (email) => {
    if (!email) return false;      // requeried 
    let re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email) && email.length <= 100;
};

const validateLocation = (ubicacion) => {
    if (!ubicacion) return true;         // Optional
    return ubicacion.trim().length >= 2 && ubicacion.trim().length <= 80;
};

const validateAvailability = (disp) => {
    if (!disp) return false;            // requeried
    return disp.trim().length >= 4 && disp.trim().length <= 150;
};

const validateHours = (horas) => {
    if (!horas) return false;     // requeried 
    return !isNaN(horas) && Number(horas) >= 1 && Number(horas) <= 40; 
};

// =============================================
// VISUAL CONTROL FUNCTIONS 
// =============================================

const showError = (idInput, mensaje) => {
    const errorElement = document.getElementById(`error-${idInput}`);
    const inputElement = document.getElementById(idInput);
    if (errorElement) {
        errorElement.innerText = mensaje;
        errorElement.style.display = 'block';
    }
    if (inputElement) {
        inputElement.style.border = '2px solid red';
    }
};

const clearErrors = () => {
    const errorMessages = document.querySelectorAll('.error-msg');
    errorMessages.forEach(msg => {
        msg.style.display = 'none';
        msg.innerText = '';
    });
    const inputs = document.querySelectorAll('.form-control, input[type="checkbox"]');
    inputs.forEach(input => {
        input.style.border = ''; 
    });
};

// =============================================
// Validate Form & Dynamic UI
// =============================================

document.addEventListener("DOMContentLoaded", function() {
    
    const form = document.getElementById('formularioVoluntario'); 
    
    // Dynamic logic to show/hide the "Otro" field
    const checkOtro = document.getElementById('check-otro');
    const inputOtro = document.getElementById('interes_otro');
    
    if (checkOtro && inputOtro) {
        checkOtro.addEventListener('change', (e) => {
            if(e.target.checked) {
                inputOtro.style.display = 'block';
                inputOtro.focus();
            } else {
                inputOtro.style.display = 'none';
                inputOtro.value = ''; // Clear the input value when unchecked
            }
        });
    }

    // Secciones por tipo de participación: cada tipo tiene su introducción y sus preguntas
    const selectTipo = document.getElementById('tipo');
    const esPractica = () => selectTipo && selectTipo.value === 'Práctica';
    const esProyecto = () => selectTipo && selectTipo.value === 'Proyecto';
    const esVoluntariado = () => !esPractica() && !esProyecto();
    const ASUNTOS = {
        'Práctica': 'Nueva postulación de Práctica CIRTA',
        'Proyecto': 'Nueva postulación de Proyecto CIRTA',
        'Voluntariado': 'Nuevo registro de Voluntariado CIRTA'
    };
    const mostrar = (el, visible) => {
        if (!el) return;
        el.style.display = visible ? '' : 'none';
        // Deshabilitado = no se valida ni se envía
        el.querySelectorAll('input, textarea, select').forEach(campo => { campo.disabled = !visible; });
    };
    const actualizarSeccionPractica = () => {
        mostrar(document.getElementById('seccion-practica'), esPractica());
        mostrar(document.getElementById('seccion-proyecto'), esProyecto());
        mostrar(document.getElementById('intro-general'), esVoluntariado());
        mostrar(document.getElementById('intro-practica'), esPractica());
        mostrar(document.getElementById('intro-proyecto'), esProyecto());
        document.querySelectorAll('[data-solo-voluntariado]').forEach(grupo => mostrar(grupo, esVoluntariado()));
        const asunto = form && form.querySelector('input[name="_subject"]');
        if (asunto) asunto.value = ASUNTOS[selectTipo.value] || ASUNTOS['Voluntariado'];
    };
    // Fechas de inicio: no permitir fechas pasadas
    const hoy = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    document.querySelectorAll('[data-min-hoy]').forEach(campo => { campo.min = hoy; });

    if (selectTipo) {
        selectTipo.addEventListener('change', actualizarSeccionPractica);
        actualizarSeccionPractica();
    }

    if (form) {
        form.addEventListener("submit", function(event) {
            event.preventDefault();
            clearErrors();

            const nombre = document.getElementById('nombre').value;
            const email = document.getElementById('email').value;
            const ubicacion = document.getElementById('ubicacion').value;
            const disponibilidad = document.getElementById('disponibilidad').value;
            const horasSemanales = document.getElementById('horas_semanales').value;
            const terminos = document.getElementById('terminos').checked;
            const interesesSeleccionados = document.querySelectorAll('input[name="intereses"]:checked');

            // Honeypot: si un bot rellenó este campo oculto, descartamos el envío en silencio
            const honeypot = document.getElementById('website');
            if (honeypot && honeypot.value) {
                return;
            }

            let haveError = false;

            if (typeof turnstile !== 'undefined' && !turnstile.getResponse()) {
                showError('turnstile', 'Por favor completa la verificación de seguridad.');
                haveError = true;
            }

            if (!validateName(nombre)){
                showError('nombre','El nombre debe tener entre 2 y 50 caracteres.');
                haveError=true;
            } 
            if (!validateEmail(email)){
                showError('email','Por favor ingrese un correo electrónico válido.');
                haveError=true;
            } 
            if (!validateLocation(ubicacion)){
                showError('ubicacion','La ubicación ingresada es muy corta o inválida.');
                haveError=true;
            }
            // Universidad, carrera y año: obligatorios en práctica y proyecto, opcionales en voluntariado
            const textoAcademico = [['universidad', 'la universidad o institución'], ['carrera', 'la carrera']];
            textoAcademico.forEach(([id, nombreCampo]) => {
                const valor = document.getElementById(id).value.trim();
                if ((!esVoluntariado() && valor.length < 2) || valor.length > 100 || (valor && valor.length < 2)) {
                    showError(id, `Ingresa ${nombreCampo} (entre 2 y 100 caracteres).`);
                    haveError = true;
                }
            });
            if (!esVoluntariado() && !document.getElementById('anio_estudio').value) {
                showError('anio_estudio', 'Selecciona tu año de estudio.');
                haveError = true;
            }

            if (esVoluntariado() && (!validateAvailability(disponibilidad))) {
                showError('disponibilidad', 'Por favor, detalla tu disponibilidad horaria (ej: fines de semana).');
                haveError = true;
            }

            if (esVoluntariado() && (!validateHours(horasSemanales))) {
                showError('horas_semanales', 'Ingresa una cantidad de horas válida (entre 1 y 40).');
                haveError = true;
            }
            
            if (esPractica()) {
                const area = document.getElementById('practica_area').value.trim();
                const horasTotales = document.getElementById('practica_horas_totales').value;
                const periodo = document.getElementById('practica_periodo').value;
                if (area.length < 5 || area.length > 1000) {
                    showError('practica_area', 'Cuéntanos qué área tecnológica te interesa (entre 5 y 1000 caracteres).');
                    haveError = true;
                }
                if (!horasTotales || isNaN(horasTotales) || Number(horasTotales) < 1 || Number(horasTotales) > 2000) {
                    showError('practica_horas_totales', 'Ingresa las horas totales de tu práctica (entre 1 y 2000).');
                    haveError = true;
                }
                const inicio = document.getElementById('practica_inicio').value;
                const experiencia = document.getElementById('practica_experiencia').value.trim();
                const cv = document.getElementById('practica_cv').value.trim();
                if (!inicio || inicio < hoy) {
                    showError('practica_inicio', 'Indica una fecha de inicio a partir de hoy.');
                    haveError = true;
                }
                if (experiencia.length > 1500) {
                    showError('practica_experiencia', 'Resume tu experiencia en máximo 1500 caracteres.');
                    haveError = true;
                }
                if (!/^https?:\/\/\S+\.\S+/.test(cv) || cv.length > 500) {
                    showError('practica_cv', 'Ingresa un link válido a tu CV (debe comenzar con http:// o https://).');
                    haveError = true;
                }
                if (!periodo) {
                    showError('practica_periodo', 'Indica si la harías en verano o por horas durante el semestre.');
                    haveError = true;
                }
            }

            if (esProyecto()) {
                const val = id => document.getElementById(id).value.trim();
                if (!val('proyecto_tipo')) {
                    showError('proyecto_tipo', 'Selecciona el tipo de proyecto.');
                    haveError = true;
                }
                if (!val('proyecto_tema')) {
                    showError('proyecto_tema', 'Indica si ya tienes un tema.');
                    haveError = true;
                }
                if (val('proyecto_descripcion').length < 10 || val('proyecto_descripcion').length > 1500) {
                    showError('proyecto_descripcion', 'Cuéntanos sobre tu proyecto (entre 10 y 1500 caracteres).');
                    haveError = true;
                }
                if (val('proyecto_profesor').length > 100) {
                    showError('proyecto_profesor', 'Máximo 100 caracteres.');
                    haveError = true;
                }
                if (val('proyecto_duracion').length < 2 || val('proyecto_duracion').length > 100) {
                    showError('proyecto_duracion', 'Indica cuánto dura tu proyecto (ej: 1 semestre).');
                    haveError = true;
                }
                const horas = val('proyecto_horas_semanales');
                if (!horas || isNaN(horas) || Number(horas) < 1 || Number(horas) > 45) {
                    showError('proyecto_horas_semanales', 'Ingresa las horas semanales (entre 1 y 45).');
                    haveError = true;
                }
                if (!val('proyecto_inicio') || val('proyecto_inicio') < hoy) {
                    showError('proyecto_inicio', 'Indica una fecha de inicio a partir de hoy.');
                    haveError = true;
                }
                if (val('proyecto_compromiso').length > 1000) {
                    showError('proyecto_compromiso', 'Máximo 1000 caracteres.');
                    haveError = true;
                }
                if (val('proyecto_experiencia').length > 1500) {
                    showError('proyecto_experiencia', 'Resume tu experiencia en máximo 1500 caracteres.');
                    haveError = true;
                }
                const cv = val('proyecto_cv');
                if (cv && (!/^https?:\/\/\S+\.\S+/.test(cv) || cv.length > 500)) {
                    showError('proyecto_cv', 'Ingresa un link válido (debe comenzar con http:// o https://).');
                    haveError = true;
                }
            }

            // Verify that at least one interest or the "Otro" option is selected 
            if (esVoluntariado() && (interesesSeleccionados.length === 0 && !checkOtro.checked)) {
                showError('intereses','Por favor selecciona al menos un área en la que te gustaría colaborar.');
                haveError=true;
            }

            // Verify that if they selected "Otro", they actually wrote something
            if (esVoluntariado() && (checkOtro.checked && inputOtro.value.trim().length < 3)) {
                showError('intereses','Por favor especifica tu otro interés de forma clara.');
                inputOtro.style.border = '2px solid red';
                haveError=true;
            }

            // Validate that they accepted the terms
            if (!terminos) {
                showError('terminos','Debes aceptar el uso de tus datos para continuar.');
                haveError=true;
            }

            if (haveError) {
                return;
            }

            // If we passed all validations, we show the confirmation modal
            const modalUI = document.getElementById('modalConfirmacion');
            modalUI.querySelector('h3').innerText = '¿Estás seguro?';
            modalUI.querySelector('p').innerText = 'Revisa que todos tus datos sean correctos antes de enviar tu postulación.';
            document.querySelector('.modal-buttons').style.display = 'flex'; 
            
            modalUI.style.display = 'flex';
        });
    }
    // =============================================
    // MODAL CONTROL (Back and Send buttons)
    // =============================================

    const modal = document.getElementById('modalConfirmacion');
    const btnVolver = document.getElementById('btn-volver');
    const btnMandar = document.getElementById('btn-mandar');

    if (btnVolver) {
        btnVolver.addEventListener('click', function() {
            modal.style.display = 'none'; 
        });
    }

    // Confirmación fija en la página (sin redirigir), en el idioma de la página y según el tipo
    const CONFIRMACION = {
        es: { titulo: '¡Postulación enviada!', volver: 'Volver al inicio', inicio: '/',
              Voluntariado: 'Recibimos tu postulación de voluntariado. Te escribiremos a tu correo para conversar sobre cómo puedes participar.',
              'Práctica': 'Recibimos tu postulación de práctica. Te escribiremos a tu correo para conversar y buscar un proyecto alineado a tus intereses.',
              Proyecto: 'Recibimos la información de tu proyecto. Te escribiremos a tu correo para conversar sobre cómo calza con nuestras líneas de trabajo.' },
        en: { titulo: 'Application sent!', volver: 'Back to home', inicio: '/en/',
              Voluntariado: 'We received your volunteer application. We will email you to talk about how you can get involved.',
              'Práctica': 'We received your internship application. We will email you to talk and find a project aligned with your interests.',
              Proyecto: 'We received your project information. We will email you to talk about how it fits our lines of work.' },
        pt: { titulo: 'Candidatura enviada!', volver: 'Voltar ao início', inicio: '/pt/',
              Voluntariado: 'Recebemos sua candidatura de voluntariado. Vamos te escrever por e-mail para conversar sobre como você pode participar.',
              'Práctica': 'Recebemos sua candidatura de estágio. Vamos te escrever por e-mail para conversar e encontrar um projeto alinhado aos seus interesses.',
              Proyecto: 'Recebemos as informações do seu projeto. Vamos te escrever por e-mail para conversar sobre como ele se encaixa nas nossas linhas de trabalho.' }
    };
    const mostrarConfirmacion = () => {
        const idioma = (document.documentElement.lang || 'es').slice(0, 2);
        const t = CONFIRMACION[idioma] || CONFIRMACION.es;
        const tipo = (selectTipo && selectTipo.value) || 'Voluntariado';
        const caja = document.createElement('div');
        caja.id = 'confirmacion-envio';
        caja.setAttribute('role', 'status');
        caja.style.cssText = 'padding: 30px; margin: 20px 0; border: 2px solid #2e7d32; border-radius: 8px; text-align: center;';
        const h = document.createElement('h3'); h.textContent = t.titulo;
        const p = document.createElement('p'); p.textContent = t[tipo] || t.Voluntariado;
        const link = document.createElement('a'); link.href = t.inicio; link.className = 'btn btn-default'; link.textContent = t.volver;
        caja.append(h, p, link);
        modal.style.display = 'none';
        form.style.display = 'none';
        form.parentNode.insertBefore(caja, form);
        caja.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };

    if (btnMandar) {
        btnMandar.addEventListener('click', function() {
            // Modal mode "Enviando..."
            modal.querySelector('h3').innerText = 'Enviando postulación...';
            modal.querySelector('p').innerText = 'Por favor espera un momento.';
            document.querySelector('.modal-buttons').style.display = 'none'; 
            const data = new FormData(form);
            
            // If "Otro" is checked, we append that info to the interests in a clear way
            if (esVoluntariado() && checkOtro.checked && inputOtro.value) {
                data.append('intereses', `Otro: ${inputOtro.value}`);
            }
            
            fetch(form.action, {
                method: form.method,
                body: data,
            }).then(response => response.json()).then(res => {
                // Apps Script siempre responde HTTP 200: el éxito real viene en res.result
                if (res && res.result === 'success') {
                    mostrarConfirmacion();
                } else {
                    modal.querySelector('h3').innerText = 'Hubo un error';
                    modal.querySelector('p').innerText = (res && (res.message || res.error)) || 'No se pudo enviar. Intenta nuevamente.';
                    // El token de Turnstile es de un solo uso: pedir uno nuevo para reintentar
                    if (window.turnstile) { window.turnstile.reset(); }
                    
                    setTimeout(() => { 
                        modal.style.display = 'none'; 
                    }, 3000);
                }
            }).catch(error => {
                modal.querySelector('h3').innerText = 'Error de conexión';
                modal.querySelector('p').innerText = 'Revisa tu internet e intenta nuevamente.';
                
                setTimeout(() => { 
                    modal.style.display = 'none'; 
                }, 3000);
            });
        });
    }
});
// Preselecciona el tipo de participación según ?tipo= (enlaces del menú Participa).
(function () {
    var mapa = { voluntariado: 'Voluntariado', practica: 'Práctica', proyecto: 'Proyecto' };
    var valor = mapa[(new URLSearchParams(window.location.search).get('tipo') || '').toLowerCase()];
    var select = document.getElementById('tipo');
    if (valor && select) {
        select.value = valor;
        select.dispatchEvent(new Event('change'));
    }
})();
