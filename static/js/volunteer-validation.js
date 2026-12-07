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

    // Sección de práctica: visible solo cuando el tipo es "Práctica"
    const selectTipo = document.getElementById('tipo');
    const seccionPractica = document.getElementById('seccion-practica');
    const esPractica = () => selectTipo && selectTipo.value === 'Práctica';
    const actualizarSeccionPractica = () => {
        if (!seccionPractica) return;
        seccionPractica.style.display = esPractica() ? 'block' : 'none';
        // Deshabilitado = no se envía cuando no aplica
        seccionPractica.disabled = !esPractica();
        // Preguntas generales que la sección de práctica reemplaza
        document.querySelectorAll('[data-no-practica]').forEach(grupo => {
            grupo.style.display = esPractica() ? 'none' : '';
            grupo.querySelectorAll('input, textarea, select').forEach(el => { el.disabled = esPractica(); });
        });
    };
    // Campo "Otra" área tecnológica
    const checkAreaOtra = document.getElementById('check-area-otra');
    const inputAreaOtra = document.getElementById('practica_area_otra');
    if (checkAreaOtra && inputAreaOtra) {
        checkAreaOtra.addEventListener('change', (e) => {
            inputAreaOtra.style.display = e.target.checked ? 'block' : 'none';
            if (e.target.checked) inputAreaOtra.focus(); else inputAreaOtra.value = '';
        });
    }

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
            // Universidad, carrera y año: obligatorios en práctica, opcionales en el resto
            const textoAcademico = [['universidad', 'la universidad o institución'], ['carrera', 'la carrera']];
            textoAcademico.forEach(([id, nombreCampo]) => {
                const valor = document.getElementById(id).value.trim();
                if ((esPractica() && valor.length < 2) || valor.length > 100 || (valor && valor.length < 2)) {
                    showError(id, `Ingresa ${nombreCampo} (entre 2 y 100 caracteres).`);
                    haveError = true;
                }
            });
            if (esPractica() && !document.getElementById('anio_estudio').value) {
                showError('anio_estudio', 'Selecciona tu año de estudio.');
                haveError = true;
            }

            if (!esPractica() && (!validateAvailability(disponibilidad))) {
                showError('disponibilidad', 'Por favor, detalla tu disponibilidad horaria (ej: fines de semana).');
                haveError = true;
            }

            if (!esPractica() && (!validateHours(horasSemanales))) {
                showError('horas_semanales', 'Ingresa una cantidad de horas válida (entre 1 y 40).');
                haveError = true;
            }
            
            if (esPractica()) {
                const areas = document.querySelectorAll('input[name="practica_areas"]:checked');
                const checkAreaOtra = document.getElementById('check-area-otra');
                const areaOtra = document.getElementById('practica_area_otra').value.trim();
                const horasTotales = document.getElementById('practica_horas_totales').value;
                const periodo = document.getElementById('practica_periodo').value;
                if (areas.length === 0 && !checkAreaOtra.checked) {
                    showError('practica_areas', 'Selecciona al menos un área tecnológica.');
                    haveError = true;
                } else if (checkAreaOtra.checked && areaOtra.length < 3) {
                    showError('practica_areas', 'Especifica la otra área tecnológica.');
                    document.getElementById('practica_area_otra').style.border = '2px solid red';
                    haveError = true;
                }
                if (!horasTotales || isNaN(horasTotales) || Number(horasTotales) < 1 || Number(horasTotales) > 2000) {
                    showError('practica_horas_totales', 'Ingresa las horas totales de tu práctica (entre 1 y 2000).');
                    haveError = true;
                }
                const inicio = document.getElementById('practica_inicio').value;
                const experiencia = document.getElementById('practica_experiencia').value.trim();
                const cv = document.getElementById('practica_cv').value.trim();
                if (!inicio) {
                    showError('practica_inicio', 'Indica cuándo deberías comenzar tu práctica.');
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

            // Verify that at least one interest or the "Otro" option is selected 
            if (!esPractica() && (interesesSeleccionados.length === 0 && !checkOtro.checked)) {
                showError('intereses','Por favor selecciona al menos un área en la que te gustaría colaborar.');
                haveError=true;
            }

            // Verify that if they selected "Otro", they actually wrote something
            if (!esPractica() && (checkOtro.checked && inputOtro.value.trim().length < 3)) {
                showError('intereses','Por favor especifica tu otro interés de forma clara.');
                inputOtro.style.border = '2px solid red';
                haveError=true;
            }

            // Validate that they accepted the terms
            if (!terminos) {
                showError('terminos','Debes aceptar las condiciones de voluntariado y uso de datos para continuar.');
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

    if (btnMandar) {
        btnMandar.addEventListener('click', function() {
            // Modal mode "Enviando..."
            modal.querySelector('h3').innerText = 'Enviando postulación...';
            modal.querySelector('p').innerText = 'Por favor espera un momento.';
            document.querySelector('.modal-buttons').style.display = 'none'; 
            const data = new FormData(form);
            
            // If "Otro" is checked, we append that info to the interests in a clear way
            if (!esPractica() && checkOtro.checked && inputOtro.value) {
                data.append('intereses', `Otro: ${inputOtro.value}`);
            }
            
            fetch(form.action, {
                method: form.method,
                body: data,
            }).then(response => response.json()).then(res => {
                // Apps Script siempre responde HTTP 200: el éxito real viene en res.result
                if (res && res.result === 'success') {
                    modal.querySelector('h3').innerText = '¡Postulación enviada con éxito!';
                    modal.querySelector('p').innerText = 'Nos pondremos en contacto contigo pronto. Serás redirigido...';
                    
                    setTimeout(() => {
                        form.reset();
                        window.location.href = "/";
                    }, 3000); 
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
