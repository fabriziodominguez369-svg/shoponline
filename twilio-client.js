/**
 * =====================================================
 * TWILIO CLIENTE- integracion CLICK PARA LLAMAR
 * =====================================================
 * Este archivo maneja las llamadas telefónicas usando Twilio
 * Reemplaza los enlaces tel: tradicionales
 */

import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-functions.js";
import { getApps } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";

// Inicializar Firebase Functions
const functions = getFunctions();

/**
 * Inicia una llamada usando Twilio
 * @param {string} toPhoneNumber - Número del cliente (+584121234567)
 * @param {string} orderId - ID del pedido (opcional)
 * @param {string} callerRole - Rol del que llama (vendedor, motorizado, administrador)
 * @returns {Promise<void>}
 */
export async function initiateTwilioCall(toPhoneNumber, orderId = null, callerRole = 'vendedor') {
  try {
    // ✅ Validar número
    if (!toPhoneNumber || !toPhoneNumber.startsWith('+')) {
      showToast('⚠️ Número de teléfono inválido. Usa formato internacional (+58...).', true);
      return;
    }

    // 📞 Llamar a Cloud Function
    const initiateCall = httpsCallable(functions, 'initiateCall');
    
    const result = await initiateCall({
      toPhoneNumber: toPhoneNumber,
      orderId: orderId,
      callerRole: callerRole
    });

    // ✅ Llamada iniciada
    if (result.data.success) {
      showToast(`📞 Llamando a ${formatPhoneNumber(toPhoneNumber)}...`, false, 5000);
      console.log('Llamada iniciada:', result.data.callSid);
      
      // 📝 Registrar en analytics (opcional)
      if (window.gtag) {
        window.gtag('event', 'call_initiated', {
          event_category: 'communication',
          event_label: callerRole,
          value: 1
        });
      }
    } else {
      showToast('❌ No se pudo iniciar la llamada.', true);
    }

  } catch (error) {
    console.error('Error al iniciar llamada:', error);
    
    // 🎯 Manejar errores específicos
    let errorMsg = 'Error al iniciar llamada.';
    
    if (error.code === 'permission-denied') {
      errorMsg = 'No tienes permisos para realizar llamadas.';
    } else if (error.code === 'invalid-argument') {
      errorMsg = 'Número de teléfono inválido.';
    } else if (error.code === 'unauthenticated') {
      errorMsg = 'Debes iniciar sesión para realizar llamadas.';
    }
    
    showToast(errorMsg, true);
  }
}

/**
 * Formatear número de teléfono para mostrar
 * @param {string} phone - Número (+584121234567)
 * @returns {string} - Formato legible
 */
function formatPhoneNumber(phone) {
  if (!phone) return '';
  
  // Eliminar + y espacios
  const clean = phone.replace(/\+|\s/g, '');
  
  // Venezuela: +58 412 123 4567
  if (clean.startsWith('58')) {
    const digits = clean.substring(2);
    if (digits.length === 10) {
      return `(${digits.substring(0, 3)}) ${digits.substring(3, 6)}-${digits.substring(6)}`;
    }
  }
  
  return phone;
}

/**
 * Obtener rol del usuario actual desde Firestore
 * @returns {Promise<string>} - Rol del usuario
 */
export async function getCurrentUserRole() {
  const { getAuth } = await import("https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js");
  const { getFirestore, doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js");
  
  const auth = getAuth();
  const user = auth.currentUser;
  
  if (!user) return 'guest';
  
  try {
    const db = getFirestore();
    const userDoc = await getDoc(doc(db, 'users', user.uid));
    
    if (userDoc.exists()) {
      return userDoc.data().role || 'vendedor';
    }
  } catch (error) {
    console.error('Error obteniendo rol:', error);
  }
  
  return 'vendedor';
}

/**
 * Helper: Mostrar toast notification
 * @param {string} message - Mensaje a mostrar
 * @param {boolean} isError - Si es error (rojo) o éxito (verde)
 * @param {number} duration - Duración en ms (default 3000)
 */
function showToast(message, isError = false, duration = 3000) {
  // Buscar toast existente o crear uno
  let toast = document.getElementById('twilio-toast');
  
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'twilio-toast';
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      border-radius: 8px;
      color: white;
      font-weight: 500;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 9999;
      transform: translateX(400px);
      transition: transform 0.3s ease;
    `;
    document.body.appendChild(toast);
  }
  
  // Estilo según tipo
  toast.style.background = isError ? '#ef4444' : '#10b981';
  toast.textContent = message;
  
  // Mostrar
  setTimeout(() => {
    toast.style.transform = 'translateX(0)';
  }, 100);
  
  // Ocultar después de la duración
  setTimeout(() => {
    toast.style.transform = 'translateX(400px)';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}
/**
 * Envía un mensaje SMS al cliente a través de Twilio
 * @param {string} orderId - ID del pedido para rastreo y obtener datos
 * @param {string} message - Contenido del texto (máx 160 caracteres)
 */
export async function sendSmsToCustomer(orderId, message) {
  try {
    // 1️⃣ Validar que los datos no estén vacíos
    if (!orderId || !message) {
      showToast('⚠️ Datos incompletos para enviar SMS.', true);
      return;
    }

    // 2️⃣ Llamar a la Cloud Function 'sendSms' que desplegamos
    const sendSms = httpsCallable(functions, 'sendSms');
    
    // 3️⃣ Mostrar notificación de proceso
    showToast('📤 Enviando SMS...', false, 2000);

    const result = await sendSms({
      orderId: orderId,
      message: message
    });

    // 4️⃣ Manejar el éxito del envío
    if (result.data.success) {
      showToast('✅ SMS enviado correctamente.', false);
      console.log('SMS enviado SID:', result.data.sid);
    } else {
      throw new Error(result.data.error || 'Fallo en el envío');
    }

  } catch (error) {
    console.error('Error en sendSmsToCustomer:', error);
    showToast(`❌ Error SMS: ${error.message || 'Error desconocido'}`, true);
  }
}

/**
 * Envía un mensaje de WhatsApp al cliente a través de Twilio
 * @param {string} orderId - ID del pedido
 * @param {string} message - Contenido del mensaje (soporta emojis y links)
 */
export async function sendWhatsAppToCustomer(orderId, message) {
  try {
    // 1️⃣ Validar datos básicos
    if (!orderId || !message) {
      showToast('⚠️ Datos incompletos para WhatsApp.', true);
      return;
    }

    // 2️⃣ Llamar a la Cloud Function 'sendWhatsApp'
    const sendWhatsApp = httpsCallable(functions, 'sendWhatsAppMessage');
    
    showToast('📤 Enviando WhatsApp...', false, 2000);

    const result = await sendWhatsApp({
      orderId: orderId,
      message: message
    });

    // 3️⃣ Manejar el éxito
    if (result.data.success) {
      showToast('✅ WhatsApp enviado con éxito.', false);
      console.log('WhatsApp SID:', result.data.sid);
    } else {
      throw new Error(result.data.error || 'Fallo en WhatsApp');
    }

  } catch (error) {
    console.error('Error en sendWhatsAppToCustomer:', error);
    showToast(`❌ Error WhatsApp: ${error.message || 'Error desconocido'}`, true);
  }
}

// ✅ Aseguramos que las funciones sean visibles globalmente para los botones HTML
window.sendSmsToCustomer = sendSmsToCustomer;
window.sendWhatsAppToCustomer = sendWhatsAppToCustomer;
window.initiateTwilioCall = initiateTwilioCall;
window.getCurrentUserRole = getCurrentUserRole;